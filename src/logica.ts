import { aciertosNetos, notaSobre10, type Pregunta } from './modelo.ts'

export type Modo = 'estudio' | 'examen'
export type Filtro = 'todas' | 'falladas' | 'no-vistas'

export type EstadoPregunta = {
  preguntaId: string
  vistas: number
  aciertos: number
  fallos: number
  racha: number
  ultima: number | null
}

export type Respuesta = {
  preguntaId: string
  temaNombre: string
  enunciado: string
  opciones: string[]
  elegida: number | null
  correcta: number
  acierto: boolean | null
  explicacion: string
  referencia: string
}

export type Intento = {
  id: string
  fecha: number
  modo: Modo
  oposicionId: string
  oposicionNombre: string
  malasPorBuena: number
  oficial: number | null
  duracionSeg: number
  total: number
  aciertos: number
  fallos: number
  blancos: number
  nota: number
  respuestas: Respuesta[]
}

export type PreguntaEnCurso = {
  preguntaId: string
  temaNombre: string
  enunciado: string
  opciones: string[]
  correcta: number
  explicacion: string
  referencia: string
}

export type Sesion = {
  modo: Modo
  oposicionId: string
  oposicionNombre: string
  malasPorBuena: number
  oficial: number | null
  inicio: number
  indice: number
  revelada: boolean
  preguntas: PreguntaEnCurso[]
  elegidas: (number | null)[]
}

export function estaFallada(estado: EstadoPregunta | undefined): boolean {
  if (!estado) return false
  return estado.fallos > 0 && estado.racha < 2
}

export function pasaFiltro(estado: EstadoPregunta | undefined, filtro: Filtro): boolean {
  if (filtro === 'todas') return true
  if (filtro === 'falladas') return estaFallada(estado)
  return !estado || estado.vistas === 0
}

export function barajar<T>(items: readonly T[], aleatorio: () => number = Math.random): T[] {
  const copia = [...items]
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(aleatorio() * (i + 1))
    const actual = copia[i]
    copia[i] = copia[j] as T
    copia[j] = actual as T
  }
  return copia
}

export function crearSesion(
  banco: readonly Pregunta[],
  opciones: {
    modo: Modo
    filtro: Filtro
    oposicionId: string
    oposicionNombre: string
    malasPorBuena: number
    oficial: number | null
    temaIds: readonly string[]
    cantidad: number
    ahora: number
    estados: readonly EstadoPregunta[]
  },
  aleatorio: () => number = Math.random,
): Sesion | null {
  const temas = new Set(opciones.temaIds)
  const estados = new Map(opciones.estados.map((estado) => [estado.preguntaId, estado]))
  const candidatas = banco.filter(
    (pregunta) => temas.has(pregunta.temaId) && pasaFiltro(estados.get(pregunta.id), opciones.filtro),
  )
  const elegidas = barajar(candidatas, aleatorio).slice(0, opciones.cantidad)
  if (elegidas.length === 0) return null
  const preguntas = elegidas.map((pregunta) => desordenar(pregunta, aleatorio))
  return {
    modo: opciones.modo,
    oposicionId: opciones.oposicionId,
    oposicionNombre: opciones.oposicionNombre,
    malasPorBuena: opciones.malasPorBuena,
    oficial: opciones.oficial,
    inicio: opciones.ahora,
    indice: 0,
    revelada: false,
    preguntas,
    elegidas: preguntas.map(() => null),
  }
}

export function elegir(sesion: Sesion, indice: number, opcion: number): Sesion {
  if (!sesion.preguntas[indice] || opcion < 0 || opcion >= sesion.preguntas[indice].opciones.length) return sesion
  const elegidas = [...sesion.elegidas]
  // En el examen, tocar otra vez la marcada la deja en blanco: con penalización, dudar cuenta.
  elegidas[indice] = sesion.modo === 'examen' && elegidas[indice] === opcion ? null : opcion
  return { ...sesion, elegidas, revelada: sesion.modo === 'estudio' ? true : sesion.revelada }
}

export function mover(sesion: Sesion, indice: number): Sesion {
  const siguiente = Math.min(Math.max(0, indice), sesion.preguntas.length - 1)
  return { ...sesion, indice: siguiente, revelada: false }
}

export function cerrarSesion(
  sesion: Sesion,
  ahora: number,
  id: string,
  previos: readonly EstadoPregunta[],
): { intento: Intento; estados: EstadoPregunta[] } {
  const mapa = new Map(previos.map((estado) => [estado.preguntaId, estado]))
  const respuestas: Respuesta[] = sesion.preguntas.map((pregunta, indice) => {
    const elegida = sesion.elegidas[indice] ?? null
    const acierto =
      elegida === null ? (sesion.modo === 'estudio' ? false : null) : elegida === pregunta.correcta
    mapa.set(pregunta.preguntaId, aplicarCierre(mapa.get(pregunta.preguntaId), pregunta.preguntaId, acierto, ahora))
    return {
      preguntaId: pregunta.preguntaId,
      temaNombre: pregunta.temaNombre,
      enunciado: pregunta.enunciado,
      opciones: pregunta.opciones,
      elegida,
      correcta: pregunta.correcta,
      acierto,
      explicacion: pregunta.explicacion,
      referencia: pregunta.referencia,
    }
  })
  const aciertos = respuestas.filter((respuesta) => respuesta.acierto === true).length
  const fallos = respuestas.filter((respuesta) => respuesta.acierto === false).length
  const blancos = respuestas.filter((respuesta) => respuesta.acierto === null).length
  const intento: Intento = {
    id,
    fecha: ahora,
    modo: sesion.modo,
    oposicionId: sesion.oposicionId,
    oposicionNombre: sesion.oposicionNombre,
    malasPorBuena: sesion.malasPorBuena,
    oficial: sesion.oficial,
    duracionSeg: Math.max(0, Math.round((ahora - sesion.inicio) / 1000)),
    total: respuestas.length,
    aciertos,
    fallos,
    blancos,
    nota: notaSobre10(aciertos, fallos, respuestas.length, sesion.malasPorBuena),
    respuestas,
  }
  return { intento, estados: [...mapa.values()] }
}

export function aplicarCierre(
  previo: EstadoPregunta | undefined,
  preguntaId: string,
  acierto: boolean | null,
  ahora: number,
): EstadoPregunta {
  const base: EstadoPregunta = previo ?? {
    preguntaId,
    vistas: 0,
    aciertos: 0,
    fallos: 0,
    racha: 0,
    ultima: null,
  }
  if (acierto === null) return { ...base, vistas: base.vistas + 1, ultima: ahora }
  return {
    ...base,
    vistas: base.vistas + 1,
    aciertos: base.aciertos + (acierto ? 1 : 0),
    fallos: base.fallos + (acierto ? 0 : 1),
    racha: acierto ? base.racha + 1 : 0,
    ultima: ahora,
  }
}

export function netosDelIntento(intento: Pick<Intento, 'aciertos' | 'fallos' | 'malasPorBuena'>): number {
  return aciertosNetos(intento.aciertos, intento.fallos, intento.malasPorBuena)
}

export function formatoNota(valor: number): string {
  return valor.toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
}

export function formatoFecha(ms: number): string {
  return new Intl.DateTimeFormat('es-ES', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(ms)
}

export function sanearSesion(valor: unknown): Sesion | null {
  if (!valor || typeof valor !== 'object') return null
  const fila = valor as Record<string, unknown>
  if (fila.modo !== 'estudio' && fila.modo !== 'examen') return null
  if (!Array.isArray(fila.preguntas) || !Array.isArray(fila.elegidas)) return null
  if (fila.preguntas.length === 0 || fila.preguntas.length !== fila.elegidas.length) return null
  const preguntas: PreguntaEnCurso[] = []
  for (const item of fila.preguntas) {
    if (!item || typeof item !== 'object') return null
    const pregunta = item as Record<string, unknown>
    if (typeof pregunta.preguntaId !== 'string' || typeof pregunta.enunciado !== 'string') return null
    if (!Array.isArray(pregunta.opciones) || pregunta.opciones.some((opcion) => typeof opcion !== 'string')) return null
    if (typeof pregunta.correcta !== 'number' || pregunta.correcta < 0 || pregunta.correcta >= pregunta.opciones.length) {
      return null
    }
    preguntas.push({
      preguntaId: pregunta.preguntaId,
      temaNombre: typeof pregunta.temaNombre === 'string' ? pregunta.temaNombre : 'Tema',
      enunciado: pregunta.enunciado,
      opciones: pregunta.opciones as string[],
      correcta: pregunta.correcta,
      explicacion: typeof pregunta.explicacion === 'string' ? pregunta.explicacion : '',
      referencia: typeof pregunta.referencia === 'string' ? pregunta.referencia : '',
    })
  }
  const elegidas = fila.elegidas.map((opcion, indice) => {
    const total = preguntas[indice]?.opciones.length ?? 0
    return typeof opcion === 'number' && opcion >= 0 && opcion < total ? opcion : null
  })
  return {
    modo: fila.modo,
    oposicionId: typeof fila.oposicionId === 'string' ? fila.oposicionId : '',
    oposicionNombre: typeof fila.oposicionNombre === 'string' ? fila.oposicionNombre : 'Oposición',
    malasPorBuena: typeof fila.malasPorBuena === 'number' ? fila.malasPorBuena : 0,
    oficial: typeof fila.oficial === 'number' ? fila.oficial : null,
    inicio: typeof fila.inicio === 'number' ? fila.inicio : Date.now(),
    indice:
      typeof fila.indice === 'number' ? Math.min(Math.max(0, Math.floor(fila.indice)), preguntas.length - 1) : 0,
    revelada: Boolean(fila.revelada),
    preguntas,
    elegidas,
  }
}

function desordenar(pregunta: Pregunta, aleatorio: () => number): PreguntaEnCurso {
  const indices = barajar(pregunta.opciones.map((_, indice) => indice), aleatorio)
  return {
    preguntaId: pregunta.id,
    temaNombre: pregunta.temaNombre,
    enunciado: pregunta.enunciado,
    opciones: indices.map((indice) => pregunta.opciones[indice] as string),
    correcta: indices.indexOf(pregunta.correcta),
    explicacion: pregunta.explicacion,
    referencia: pregunta.referencia,
  }
}
