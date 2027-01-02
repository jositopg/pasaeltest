export type Oposicion = {
  id: string
  nombre: string
  preguntasExamen: number
  numOpciones: number
  malasPorBuena: number
}

export type Tema = {
  id: string
  oposicionId: string
  nombre: string
  preguntas: number
}

export type Pregunta = {
  id: string
  temaId: string
  temaNombre: string
  enunciado: string
  opciones: string[]
  correcta: number
  explicacion: string
  referencia: string
}

export type Borrador = {
  enunciado: string
  opciones: string[]
  correcta: number
  explicacion: string
  referencia: string
}

export const LIMITES = {
  opcionesMin: 2,
  opcionesMax: 6,
  preguntasExamenMin: 1,
  preguntasExamenMax: 300,
  malasMax: 50,
  nombreMin: 2,
  nombreMax: 120,
  temaMax: 160,
  enunciadoMin: 8,
  enunciadoMax: 2000,
  opcionMax: 500,
  explicacionMax: 4000,
  referenciaMax: 300,
  loteMax: 40,
  pegadoMax: 200,
}

export function cuenta(numero: number, uno: string, varios: string): string {
  return `${numero} ${numero === 1 ? uno : varios}`
}

export function notaSobre10(aciertos: number, fallos: number, total: number, malasPorBuena: number): number {
  if (total <= 0) return 0
  const netos = Math.max(0, aciertos - restaPorFallos(fallos, malasPorBuena))
  return Math.round((netos / total) * 100) / 10
}

export function aciertosNetos(aciertos: number, fallos: number, malasPorBuena: number): number {
  return Math.max(0, Math.round((aciertos - restaPorFallos(fallos, malasPorBuena)) * 10) / 10)
}

export function textoMalas(malasPorBuena: number): string {
  if (malasPorBuena <= 0) return 'Los fallos no restan.'
  if (malasPorBuena === 1) return 'Cada fallo resta un acierto.'
  return `Cada ${malasPorBuena} fallos restan un acierto.`
}

export function textoReglas(oposicion: Pick<Oposicion, 'preguntasExamen' | 'numOpciones' | 'malasPorBuena'>): string {
  const preguntas = cuenta(oposicion.preguntasExamen, 'pregunta', 'preguntas')
  const opciones = cuenta(oposicion.numOpciones, 'opción', 'opciones')
  return `El examen tiene ${preguntas}, cada una con ${opciones}. ${textoMalas(oposicion.malasPorBuena)} En blanco no resta.`
}

export function claveEnunciado(texto: string): string {
  return texto.trim().replace(/\s+/g, ' ').toLocaleLowerCase('es')
}

/**
 * Identifica una pregunta dentro de su tema: el enunciado y sus opciones, sin importar el orden.
 * Las bases oficiales repiten a veces el mismo enunciado con otras opciones, y son preguntas distintas.
 */
export function clavePregunta(enunciado: string, opciones: readonly string[]): string {
  return [claveEnunciado(enunciado), ...opciones.map(claveEnunciado).sort()].join('\u0000')
}

export function letra(indice: number): string {
  return String.fromCharCode(65 + indice)
}

export function leerEntero(valor: unknown, min: number, max: number): number | null {
  const numero = typeof valor === 'string' && valor.trim() !== '' ? Number(valor) : valor
  if (typeof numero !== 'number' || !Number.isInteger(numero)) return null
  if (numero < min || numero > max) return null
  return numero
}

export function leerNombre(valor: unknown, max: number): string | null {
  if (typeof valor !== 'string') return null
  const texto = valor.trim().replace(/\s+/g, ' ')
  if (texto.length < LIMITES.nombreMin || texto.length > max) return null
  return texto
}

/** Índice desde 0. Lo usa el formulario de la web. */
export function leerIndice(valor: unknown, numOpciones: number): number | null {
  if (typeof valor !== 'number' || !Number.isInteger(valor)) return null
  if (valor < 0 || valor >= numOpciones) return null
  return valor
}

/**
 * La puerta externa acepta la letra (A, B, C…) o un número desde 1.
 * El 1 es la primera opción.
 */
export function leerCorrectaExterna(valor: unknown, numOpciones: number): number | null {
  if (typeof valor === 'string') {
    const limpio = valor.trim().toUpperCase()
    if (/^[A-Z]$/.test(limpio)) {
      const indice = limpio.charCodeAt(0) - 65
      return indice >= 0 && indice < numOpciones ? indice : null
    }
    if (!/^\d+$/.test(limpio)) return null
    valor = Number(limpio)
  }
  if (typeof valor === 'number' && Number.isInteger(valor) && valor >= 1 && valor <= numOpciones) {
    return valor - 1
  }
  return null
}

export function validarBorrador(
  entrada: Record<string, unknown>,
  numOpciones: number,
  correcta: number | null,
): { ok: true; valor: Borrador } | { ok: false; motivo: string } {
  if (typeof entrada.enunciado !== 'string') return { ok: false, motivo: 'Falta el enunciado.' }
  const enunciado = entrada.enunciado.trim().replace(/\s+/g, ' ')
  if (enunciado.length < LIMITES.enunciadoMin) {
    return { ok: false, motivo: 'El enunciado es demasiado corto.' }
  }
  if (enunciado.length > LIMITES.enunciadoMax) {
    return { ok: false, motivo: 'El enunciado es demasiado largo.' }
  }
  if (!Array.isArray(entrada.opciones)) return { ok: false, motivo: 'Las opciones tienen que ser una lista.' }
  if (entrada.opciones.length !== numOpciones) {
    return { ok: false, motivo: `Esta oposición tiene ${cuenta(numOpciones, 'opción', 'opciones')} por pregunta.` }
  }
  const opciones: string[] = []
  const vistas = new Set<string>()
  for (const cruda of entrada.opciones) {
    if (typeof cruda !== 'string') return { ok: false, motivo: 'Cada opción tiene que ser un texto.' }
    const opcion = cruda.trim().replace(/\s+/g, ' ')
    if (!opcion) return { ok: false, motivo: 'Hay una opción vacía.' }
    if (opcion.length > LIMITES.opcionMax) return { ok: false, motivo: 'Hay una opción demasiado larga.' }
    const clave = opcion.toLocaleLowerCase('es')
    if (vistas.has(clave)) return { ok: false, motivo: 'Hay dos opciones iguales.' }
    vistas.add(clave)
    opciones.push(opcion)
  }
  if (correcta === null) return { ok: false, motivo: 'No veo cuál es la opción correcta.' }
  const explicacion = leerPieza(entrada.explicacion, LIMITES.explicacionMax)
  if (explicacion === null) return { ok: false, motivo: 'La explicación es demasiado larga.' }
  const referencia = leerPieza(entrada.referencia, LIMITES.referenciaMax)
  if (referencia === null) return { ok: false, motivo: 'La referencia es demasiado larga.' }
  return { ok: true, valor: { enunciado, opciones, correcta, explicacion, referencia } }
}

function restaPorFallos(fallos: number, malasPorBuena: number): number {
  if (malasPorBuena <= 0) return 0
  return fallos / malasPorBuena
}

function leerPieza(valor: unknown, max: number): string | null {
  if (valor === undefined || valor === null) return ''
  if (typeof valor !== 'string') return null
  const texto = valor.trim()
  if (texto.length > max) return null
  return texto
}
