import { timingSafeEqual } from 'node:crypto'
import {
  LIMITES,
  leerCorrectaExterna,
  leerEntero,
  leerIndice,
  leerNombre,
  validarBorrador,
  type Borrador,
} from '../src/modelo.ts'
import type { Base } from './base.ts'
import { crearLimitador, ipDe, type Limitador } from './limite.ts'
import {
  ESQUEMA,
  actualizarOposicion,
  anadirPreguntas,
  borrarOposicion,
  borrarPregunta,
  borrarTema,
  buscarTema,
  crearOposicion,
  crearTema,
  listarOposiciones,
  listarPreguntas,
  listarTemas,
  obtenerOposicion,
  obtenerTema,
  renombrarTema,
} from './db.ts'

export type App = {
  fetch(request: Request): Promise<Response>
  close(): Promise<void>
}

const COMO_ANADIR =
  'POST /acceso con temaId (o con oposicion y tema, por nombre) y preguntas. Cada pregunta lleva enunciado, opciones y correcta. correcta es la letra (A, B, C…) o un número desde 1. opciones debe tener exactamente numOpciones textos. Como máximo 40 preguntas por envío.'

type Limites = { altas: Limitador; claves: Limitador }

/** Por IP y cada 10 minutos: envíos de preguntas sin clave e intentos con una clave que no vale. */
export const LIMITE_PETICIONES = { altas: 30, claves: 10, ventanaMs: 10 * 60_000 }

export function crearApp(opciones: { base: Base; clave: string; limites?: Partial<typeof LIMITE_PETICIONES> }): App {
  const db = opciones.base
  const config = { ...LIMITE_PETICIONES, ...opciones.limites }
  const limites: Limites = {
    altas: crearLimitador({ maximo: config.altas, ventanaMs: config.ventanaMs }),
    claves: crearLimitador({ maximo: config.claves, ventanaMs: config.ventanaMs }),
  }
  // Se crea una vez por instancia. Si falla (p. ej. la base no responde), se reintenta en la siguiente petición.
  let listo: Promise<void> | null = null
  const preparar = () => {
    listo ??= db.guion(ESQUEMA).catch((error: unknown) => {
      listo = null
      throw error
    })
    return listo
  }
  return {
    async fetch(request) {
      try {
        await preparar()
      } catch (error) {
        console.error(error)
        return json({ error: 'La base de datos no responde. Prueba en un momento.' }, 503)
      }
      return atender(db, opciones.clave, limites, request)
    },
    close: () => db.cerrar(),
  }
}

async function atender(db: Base, clave: string, limites: Limites, request: Request): Promise<Response> {
  const url = new URL(request.url)
  const partes = url.pathname.split('/').filter(Boolean)
  const ip = ipDe(request)
  const [primera, recurso, id, extra] = partes
  const conClave = claveBuena(clavePedida(request), clave)
  const pruebaClave = Boolean(clavePedida(request)) || (request.method === 'POST' && primera === 'api' && recurso === 'creador')
  // Quien ha fallado la clave demasiadas veces espera, aunque ahora traiga la buena.
  if (pruebaClave && limites.claves.agotado(ip)) return demasiadas()
  if (clavePedida(request) && !conClave) limites.claves.contar(ip)
  const alta = request.method === 'POST' && primera === 'api' &&
    ((recurso === 'preguntas' && !id) || (recurso === 'temas' && Boolean(id) && extra === 'preguntas'))
  if (alta && !conClave && !limites.altas.contar(ip)) return demasiadas()
  try {
    // En Vercel, /acceso llega también como /api/acceso.
    if (partes[0] === 'acceso' || (partes[0] === 'api' && partes[1] === 'acceso')) return await acceso(db, clave, request)
    if (partes[0] !== 'api') return json({ error: 'No encuentro eso.' }, 404)
    return await api(db, clave, limites, ip, request, partes.slice(1))
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : ''
    const estado = estadoDeRegla(mensaje)
    if (estado === null) {
      console.error(error)
      return json({ error: 'Error interno.' }, 500)
    }
    return json({ error: mensaje }, estado)
  }
}

async function api(db: Base, clave: string, limites: Limites, ip: string, request: Request, partes: string[]): Promise<Response> {
  const [recurso, id, extra] = partes
  if (request.method === 'GET' && recurso === 'oposiciones' && !id) {
    return json(await listarOposiciones(db))
  }
  if (request.method === 'GET' && recurso === 'oposiciones' && id && !extra) {
    const oposicion = await obtenerOposicion(db, id)
    if (!oposicion) return json({ error: 'No encuentro esa oposición.' }, 404)
    const { temasLista, ...resto } = oposicion
    return json({ ...resto, temas: temasLista })
  }
  if (request.method === 'GET' && recurso === 'oposiciones' && id && extra === 'preguntas') {
    if (!await obtenerOposicion(db, id)) return json({ error: 'No encuentro esa oposición.' }, 404)
    return json(await listarPreguntas(db, { oposicionId: id }))
  }
  if (request.method === 'GET' && recurso === 'temas' && id && !extra) {
    const tema = await obtenerTema(db, id)
    if (!tema) return json({ error: 'No encuentro ese tema.' }, 404)
    const { oposicion, ...resto } = tema
    return json({ ...resto, oposicion, preguntas: await listarPreguntas(db, { temaId: id }) })
  }
  if (request.method === 'POST' && recurso === 'creador' && !id) {
    const cuerpo = await leerCuerpo(request)
    const dada = typeof (cuerpo as { clave?: unknown }).clave === 'string' ? (cuerpo as { clave: string }).clave : ''
    if (!claveBuena(dada, clave)) {
      limites.claves.contar(ip)
      return json({ error: 'La clave no vale.' }, 401)
    }
    return json({ ok: true })
  }

  if (request.method === 'POST' && recurso === 'preguntas' && !id) {
    const cuerpo = (await leerCuerpo(request)) as Record<string, unknown>
    const temaId = typeof cuerpo.temaId === 'string' ? cuerpo.temaId : ''
    const tema = await obtenerTema(db, temaId)
    if (!tema) return json({ error: 'No encuentro ese tema.' }, 404)
    const correcta = leerIndice(cuerpo.correcta, tema.oposicion.numOpciones)
    const borrador = validarBorrador(cuerpo, tema.oposicion.numOpciones, correcta)
    if (!borrador.ok) return json({ error: borrador.motivo }, 400)
    const alta = await anadirPreguntas(db, temaId, [borrador.valor], 'web')
    if (alta.duplicadas > 0) return json({ error: 'Esa pregunta ya está en el tema.' }, 409)
    const creada = (await listarPreguntas(db, { temaId })).find((pregunta) => pregunta.id === alta.ids[0])
    return json(creada, 201)
  }

  if (request.method === 'POST' && recurso === 'temas' && id && extra === 'preguntas') {
    const tema = await obtenerTema(db, id)
    if (!tema) return json({ error: 'No encuentro ese tema.' }, 404)
    const cuerpo = (await leerCuerpo(request)) as Record<string, unknown>
    if (!Array.isArray(cuerpo.preguntas)) return json({ error: 'Las preguntas tienen que ser una lista.' }, 400)
    if (cuerpo.preguntas.length === 0) return json({ error: 'No viene ninguna pregunta.' }, 400)
    if (cuerpo.preguntas.length > LIMITES.pegadoMax) {
      return json({ error: `Como máximo ${LIMITES.pegadoMax} preguntas de una vez.` }, 400)
    }
    const validas: Borrador[] = []
    const rechazadas: { enunciado: string; motivo: string }[] = []
    for (const cruda of cuerpo.preguntas) {
      const fila = cruda && typeof cruda === 'object' ? (cruda as Record<string, unknown>) : {}
      const correcta = leerIndice(fila.correcta, tema.oposicion.numOpciones)
      const borrador = validarBorrador(fila, tema.oposicion.numOpciones, correcta)
      if (borrador.ok) validas.push(borrador.valor)
      else rechazadas.push({ enunciado: String(fila.enunciado ?? '').slice(0, 180), motivo: borrador.motivo })
    }
    const alta = await anadirPreguntas(db, tema.id, validas, 'web', rechazadas)
    return json(alta, alta.anadidas > 0 ? 201 : 200)
  }

  if (!exigeClave(request, clave)) return json({ error: 'Hace falta la clave de creador.' }, 401)

  if (request.method === 'POST' && recurso === 'oposiciones' && !id) {
    const datos = await leerOposicion(request)
    return json(await crearOposicion(db, datos), 201)
  }
  if (request.method === 'PATCH' && recurso === 'oposiciones' && id) {
    const datos = await leerOposicion(request)
    const actualizada = await actualizarOposicion(db, id, datos)
    if (!actualizada) return json({ error: 'No encuentro esa oposición.' }, 404)
    return json(actualizada)
  }
  if (request.method === 'DELETE' && recurso === 'oposiciones' && id) {
    if (!await borrarOposicion(db, id)) return json({ error: 'No encuentro esa oposición.' }, 404)
    return json({ ok: true })
  }
  if (request.method === 'POST' && recurso === 'temas' && !id) {
    const cuerpo = (await leerCuerpo(request)) as Record<string, unknown>
    const oposicionId = typeof cuerpo.oposicionId === 'string' ? cuerpo.oposicionId : ''
    const nombre = leerNombre(cuerpo.nombre, LIMITES.temaMax)
    if (!nombre) return json({ error: 'Pon un nombre de tema.' }, 400)
    return json(await crearTema(db, oposicionId, nombre), 201)
  }
  if (request.method === 'PATCH' && recurso === 'temas' && id) {
    const cuerpo = (await leerCuerpo(request)) as Record<string, unknown>
    const nombre = leerNombre(cuerpo.nombre, LIMITES.temaMax)
    if (!nombre) return json({ error: 'Pon un nombre de tema.' }, 400)
    const tema = await renombrarTema(db, id, nombre)
    if (!tema) return json({ error: 'No encuentro ese tema.' }, 404)
    return json(tema)
  }
  if (request.method === 'DELETE' && recurso === 'temas' && id) {
    if (!await borrarTema(db, id)) return json({ error: 'No encuentro ese tema.' }, 404)
    return json({ ok: true })
  }
  if (request.method === 'DELETE' && recurso === 'preguntas' && id) {
    if (!await borrarPregunta(db, id)) return json({ error: 'No encuentro esa pregunta.' }, 404)
    return json({ ok: true })
  }
  return json({ error: 'No encuentro eso.' }, 404)
}

async function acceso(db: Base, clave: string, request: Request): Promise<Response> {
  if (!exigeClave(request, clave)) return json({ error: 'Hace falta la clave de creador.' }, 401)
  if (request.method === 'GET') {
    const oposiciones = await Promise.all(
      (await listarOposiciones(db)).map(async (oposicion) => ({
        ...oposicion,
        temas: (await listarTemas(db, oposicion.id)).map((tema) => ({
          id: tema.id,
          nombre: tema.nombre,
          preguntas: tema.preguntas,
        })),
      })),
    )
    return json({ comoAnadir: COMO_ANADIR, oposiciones })
  }
  if (request.method !== 'POST') return json({ error: 'No encuentro eso.' }, 404)

  const cuerpo = (await leerCuerpo(request)) as Record<string, unknown>
  const temaId = await resolverTema(db, cuerpo)
  const tema = await obtenerTema(db, temaId)
  if (!tema) return json({ error: 'No encuentro ese tema.' }, 404)
  if (!Array.isArray(cuerpo.preguntas)) return json({ error: 'Las preguntas tienen que ser una lista.' }, 400)
  if (cuerpo.preguntas.length === 0) return json({ error: 'No viene ninguna pregunta.' }, 400)
  if (cuerpo.preguntas.length > LIMITES.loteMax) {
    return json({ error: `Como máximo ${LIMITES.loteMax} preguntas por envío.` }, 400)
  }

  const validas: Borrador[] = []
  const rechazadas: { enunciado: string; motivo: string }[] = []
  cuerpo.preguntas.forEach((cruda, indice) => {
    const fila = cruda && typeof cruda === 'object' ? (cruda as Record<string, unknown>) : {}
    const enunciado = typeof fila.enunciado === 'string' ? fila.enunciado : `Pregunta ${indice + 1}`
    const correcta = leerCorrectaExterna(fila.correcta, tema.oposicion.numOpciones)
    const borrador = validarBorrador(fila, tema.oposicion.numOpciones, correcta)
    if (!borrador.ok) rechazadas.push({ enunciado: enunciado.slice(0, 180), motivo: borrador.motivo })
    else validas.push(borrador.valor)
  })
  const alta = await anadirPreguntas(db, tema.id, validas, 'acceso', rechazadas)
  return json(alta, alta.anadidas > 0 ? 201 : 200)
}

async function resolverTema(db: Base, cuerpo: Record<string, unknown>): Promise<string> {
  if (typeof cuerpo.temaId === 'string' && cuerpo.temaId) return cuerpo.temaId
  const oposicion = typeof cuerpo.oposicion === 'string' ? cuerpo.oposicion : ''
  const tema = typeof cuerpo.tema === 'string' ? cuerpo.tema : ''
  if (!oposicion || !tema) throw new Error('Indica temaId, o el nombre de la oposición y del tema.')
  const encontrado = await buscarTema(db, oposicion, tema)
  if (!encontrado) throw new Error('No encuentro ese tema. Pide GET /acceso para ver los identificadores.')
  return encontrado.id
}

async function leerOposicion(request: Request) {
  const cuerpo = (await leerCuerpo(request)) as Record<string, unknown>
  const nombre = leerNombre(cuerpo.nombre, LIMITES.nombreMax)
  const preguntasExamen = leerEntero(cuerpo.preguntasExamen, LIMITES.preguntasExamenMin, LIMITES.preguntasExamenMax)
  const numOpciones = leerEntero(cuerpo.numOpciones, LIMITES.opcionesMin, LIMITES.opcionesMax)
  const malasPorBuena = leerEntero(cuerpo.malasPorBuena, 0, LIMITES.malasMax)
  if (!nombre) throw new Error('Pon el nombre de la oposición.')
  if (preguntasExamen === null) {
    throw new Error(`Las preguntas del examen tienen que ser un número entre ${LIMITES.preguntasExamenMin} y ${LIMITES.preguntasExamenMax}.`)
  }
  if (numOpciones === null) {
    throw new Error(`Las opciones por pregunta tienen que ser un número entre ${LIMITES.opcionesMin} y ${LIMITES.opcionesMax}.`)
  }
  if (malasPorBuena === null) throw new Error('Indica cuántos fallos restan un acierto. Pon 0 si los fallos no restan.')
  return { nombre, preguntasExamen, numOpciones, malasPorBuena }
}

function exigeClave(request: Request, clave: string): boolean {
  return claveBuena(clavePedida(request), clave)
}

function clavePedida(request: Request): string {
  const directa = request.headers.get('x-clave')
  if (directa) return directa
  const autorizacion = request.headers.get('authorization') ?? ''
  const bearer = autorizacion.match(/^Bearer\s+(.+)$/i)
  return bearer?.[1]?.trim() ?? ''
}

function claveBuena(dada: string, esperada: string): boolean {
  if (!esperada || !dada) return false
  const a = Buffer.from(dada)
  const b = Buffer.from(esperada)
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}

async function leerCuerpo(request: Request): Promise<unknown> {
  const texto = await request.text()
  if (texto.length > 500_000) throw new Error('El envío es demasiado grande.')
  if (!texto.trim()) return {}
  try {
    return JSON.parse(texto) as unknown
  } catch {
    throw new Error('El cuerpo no es JSON.')
  }
}

function estadoDeRegla(mensaje: string): number | null {
  if (mensaje === 'No encuentro esa oposición.' || mensaje === 'No encuentro ese tema.') return 404
  if (
    mensaje.startsWith('Ya hay') ||
    mensaje.startsWith('Esa oposición') ||
    mensaje.startsWith('El número de opciones')
  ) {
    return 409
  }
  if (
    mensaje.startsWith('Pon ') ||
    mensaje.startsWith('Las ') ||
    mensaje.startsWith('Indica ') ||
    mensaje.startsWith('El cuerpo') ||
    mensaje.startsWith('El envío') ||
    mensaje.startsWith('El enunciado') ||
    mensaje.startsWith('Como máximo') ||
    mensaje.startsWith('No viene') ||
    mensaje.startsWith('No veo') ||
    mensaje.startsWith('Hay ') ||
    mensaje.startsWith('Cada ') ||
    mensaje.startsWith('Esta oposición') ||
    mensaje.startsWith('Las opciones') ||
    mensaje.startsWith('Las preguntas') ||
    mensaje.startsWith('Falta ') ||
    mensaje.startsWith('La explicación') ||
    mensaje.startsWith('La referencia') ||
    mensaje.startsWith('Una pregunta')
  ) {
    return 400
  }
  return null
}

function demasiadas(): Response {
  const respuesta = json({ error: 'Demasiados envíos seguidos. Espera unos minutos y vuelve a probar.' }, 429)
  respuesta.headers.set('retry-after', String(LIMITE_PETICIONES.ventanaMs / 1000))
  return respuesta
}

function json(datos: unknown, estado = 200): Response {
  return new Response(JSON.stringify(datos), {
    status: estado,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })
}
