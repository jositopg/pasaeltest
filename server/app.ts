import { timingSafeEqual } from 'node:crypto'
import { resolve } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import {
  LIMITES,
  leerCorrectaExterna,
  leerEntero,
  leerIndice,
  leerNombre,
  validarBorrador,
  type Borrador,
} from '../src/modelo.ts'
import {
  abrirBase,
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
  close(): void
}

const COMO_ANADIR =
  'POST /acceso con temaId (o con oposicion y tema, por nombre) y preguntas. Cada pregunta lleva enunciado, opciones y correcta. correcta es la letra (A, B, C…) o un número desde 1. opciones debe tener exactamente numOpciones textos. Como máximo 40 preguntas por envío.'

export function crearApp(opciones: { archivo: string; clave: string }): App {
  const archivo = opciones.archivo === ':memory:' ? opciones.archivo : resolve(opciones.archivo)
  const db = abrirBase(archivo)
  return {
    fetch: (request) => atender(db, opciones.clave, request),
    close: () => db.close(),
  }
}

async function atender(db: DatabaseSync, clave: string, request: Request): Promise<Response> {
  const url = new URL(request.url)
  const partes = url.pathname.split('/').filter(Boolean)
  try {
    if (partes[0] === 'acceso') return acceso(db, clave, request)
    if (partes[0] !== 'api') return json({ error: 'No encuentro eso.' }, 404)
    return api(db, clave, request, partes.slice(1))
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

async function api(db: DatabaseSync, clave: string, request: Request, partes: string[]): Promise<Response> {
  const [recurso, id, extra] = partes
  if (request.method === 'GET' && recurso === 'oposiciones' && !id) {
    return json(listarOposiciones(db))
  }
  if (request.method === 'GET' && recurso === 'oposiciones' && id && !extra) {
    const oposicion = obtenerOposicion(db, id)
    if (!oposicion) return json({ error: 'No encuentro esa oposición.' }, 404)
    const { temasLista, ...resto } = oposicion
    return json({ ...resto, temas: temasLista })
  }
  if (request.method === 'GET' && recurso === 'oposiciones' && id && extra === 'preguntas') {
    if (!obtenerOposicion(db, id)) return json({ error: 'No encuentro esa oposición.' }, 404)
    return json(listarPreguntas(db, { oposicionId: id }))
  }
  if (request.method === 'GET' && recurso === 'temas' && id && !extra) {
    const tema = obtenerTema(db, id)
    if (!tema) return json({ error: 'No encuentro ese tema.' }, 404)
    const { oposicion, ...resto } = tema
    return json({ ...resto, oposicion, preguntas: listarPreguntas(db, { temaId: id }) })
  }
  if (request.method === 'POST' && recurso === 'creador' && !id) {
    const cuerpo = await leerCuerpo(request)
    const dada = typeof (cuerpo as { clave?: unknown }).clave === 'string' ? (cuerpo as { clave: string }).clave : ''
    if (!claveBuena(dada, clave)) return json({ error: 'La clave no vale.' }, 401)
    return json({ ok: true })
  }

  if (request.method === 'POST' && recurso === 'preguntas' && !id) {
    const cuerpo = (await leerCuerpo(request)) as Record<string, unknown>
    const temaId = typeof cuerpo.temaId === 'string' ? cuerpo.temaId : ''
    const tema = obtenerTema(db, temaId)
    if (!tema) return json({ error: 'No encuentro ese tema.' }, 404)
    const correcta = leerIndice(cuerpo.correcta, tema.oposicion.numOpciones)
    const borrador = validarBorrador(cuerpo, tema.oposicion.numOpciones, correcta)
    if (!borrador.ok) return json({ error: borrador.motivo }, 400)
    const alta = anadirPreguntas(db, temaId, [borrador.valor], 'web')
    if (alta.duplicadas > 0) return json({ error: 'Esa pregunta ya está en el tema.' }, 409)
    const creada = listarPreguntas(db, { temaId }).find((pregunta) => pregunta.id === alta.ids[0])
    return json(creada, 201)
  }

  if (request.method === 'POST' && recurso === 'temas' && id && extra === 'preguntas') {
    const tema = obtenerTema(db, id)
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
    const alta = anadirPreguntas(db, tema.id, validas, 'web', rechazadas)
    return json(alta, alta.anadidas > 0 ? 201 : 200)
  }

  if (!exigeClave(request, clave)) return json({ error: 'Hace falta la clave de creador.' }, 401)

  if (request.method === 'POST' && recurso === 'oposiciones' && !id) {
    const datos = await leerOposicion(request)
    return json(crearOposicion(db, datos), 201)
  }
  if (request.method === 'PATCH' && recurso === 'oposiciones' && id) {
    const datos = await leerOposicion(request)
    const actualizada = actualizarOposicion(db, id, datos)
    if (!actualizada) return json({ error: 'No encuentro esa oposición.' }, 404)
    return json(actualizada)
  }
  if (request.method === 'DELETE' && recurso === 'oposiciones' && id) {
    if (!borrarOposicion(db, id)) return json({ error: 'No encuentro esa oposición.' }, 404)
    return json({ ok: true })
  }
  if (request.method === 'POST' && recurso === 'temas' && !id) {
    const cuerpo = (await leerCuerpo(request)) as Record<string, unknown>
    const oposicionId = typeof cuerpo.oposicionId === 'string' ? cuerpo.oposicionId : ''
    const nombre = leerNombre(cuerpo.nombre, LIMITES.temaMax)
    if (!nombre) return json({ error: 'Pon un nombre de tema.' }, 400)
    return json(crearTema(db, oposicionId, nombre), 201)
  }
  if (request.method === 'PATCH' && recurso === 'temas' && id) {
    const cuerpo = (await leerCuerpo(request)) as Record<string, unknown>
    const nombre = leerNombre(cuerpo.nombre, LIMITES.temaMax)
    if (!nombre) return json({ error: 'Pon un nombre de tema.' }, 400)
    const tema = renombrarTema(db, id, nombre)
    if (!tema) return json({ error: 'No encuentro ese tema.' }, 404)
    return json(tema)
  }
  if (request.method === 'DELETE' && recurso === 'temas' && id) {
    if (!borrarTema(db, id)) return json({ error: 'No encuentro ese tema.' }, 404)
    return json({ ok: true })
  }
  if (request.method === 'DELETE' && recurso === 'preguntas' && id) {
    if (!borrarPregunta(db, id)) return json({ error: 'No encuentro esa pregunta.' }, 404)
    return json({ ok: true })
  }
  return json({ error: 'No encuentro eso.' }, 404)
}

async function acceso(db: DatabaseSync, clave: string, request: Request): Promise<Response> {
  if (!exigeClave(request, clave)) return json({ error: 'Hace falta la clave de creador.' }, 401)
  if (request.method === 'GET') {
    const oposiciones = listarOposiciones(db).map((oposicion) => ({
      ...oposicion,
      temas: listarTemas(db, oposicion.id).map((tema) => ({
        id: tema.id,
        nombre: tema.nombre,
        preguntas: tema.preguntas,
      })),
    }))
    return json({ comoAnadir: COMO_ANADIR, oposiciones })
  }
  if (request.method !== 'POST') return json({ error: 'No encuentro eso.' }, 404)

  const cuerpo = (await leerCuerpo(request)) as Record<string, unknown>
  const temaId = await resolverTema(db, cuerpo)
  const tema = obtenerTema(db, temaId)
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
  const alta = anadirPreguntas(db, tema.id, validas, 'acceso', rechazadas)
  return json(alta, alta.anadidas > 0 ? 201 : 200)
}

async function resolverTema(db: DatabaseSync, cuerpo: Record<string, unknown>): Promise<string> {
  if (typeof cuerpo.temaId === 'string' && cuerpo.temaId) return cuerpo.temaId
  const oposicion = typeof cuerpo.oposicion === 'string' ? cuerpo.oposicion : ''
  const tema = typeof cuerpo.tema === 'string' ? cuerpo.tema : ''
  if (!oposicion || !tema) throw new Error('Indica temaId, o el nombre de la oposición y del tema.')
  const encontrado = buscarTema(db, oposicion, tema)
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

function json(datos: unknown, estado = 200): Response {
  return new Response(JSON.stringify(datos), {
    status: estado,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })
}
