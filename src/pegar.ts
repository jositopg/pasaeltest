import { leerCorrectaExterna, validarBorrador, type Borrador } from './modelo.ts'

export type FalloPegado = { numero: number; enunciado: string; motivo: string }
export type Pegado = { validas: Borrador[]; fallos: FalloPegado[] }

type Bloque = {
  numero: number | null
  enunciado: string[]
  opciones: string[]
  marcadas: number[]
  respuesta: string | null
  explicacion: string[]
  referencia: string
}

const NUMERADA = /^(\d{1,3})\s*[.)-]\s*(.+)$/
const OPCION = /^\(?([a-f])\s*[).-]\s*(.*)$/i
const RESPUESTA = /^(?:respuesta(?:\s+correcta)?|soluci[oó]n|correcta)\s*[:.]\s*\(?([a-f]|\d)\)?\s*\.?$/i
const EXPLICACION = /^explicaci[oó]n\s*[:.]\s*(.*)$/i
const REFERENCIA = /^(?:referencia|ref|fuente)\s*[:.]\s*(.*)$/i
const PLANTILLA = /^(?:soluciones|plantilla(?: de respuestas)?|respuestas|clave de respuestas)\s*(?::\s*(.*)|\.?\s*$)/i
const PAR = /(\d{1,3})\s*[-.:)=]?\s*\(?([a-f])\b/gi
const MARCA_FINAL = /\s*(?:\*|\(correcta\)|✓|✔)\s*$/i
const MARCA_INICIAL = /^(?:\*|✓|✔)\s*/

/**
 * Lee preguntas pegadas por una persona. Acepta texto numerado con opciones a), b)…
 * (la correcta con * al final, con «Respuesta: b» debajo o con una plantilla de soluciones
 * al final), o el JSON que devuelve un modelo.
 */
export function leerPegado(texto: string, numOpciones: number): Pegado {
  const limpio = texto.replace(/\r\n?/g, '\n').trim()
  if (!limpio) return { validas: [], fallos: [] }
  if (limpio.startsWith('[') || limpio.startsWith('{')) {
    const json = leerJson(limpio, numOpciones)
    if (json) return json
  }
  return leerTexto(limpio, numOpciones)
}

function leerJson(texto: string, numOpciones: number): Pegado | null {
  let datos: unknown
  try {
    datos = JSON.parse(texto)
  } catch {
    return null
  }
  const lista = Array.isArray(datos)
    ? datos
    : datos && typeof datos === 'object' && Array.isArray((datos as { preguntas?: unknown }).preguntas)
      ? (datos as { preguntas: unknown[] }).preguntas
      : null
  if (!lista) return { validas: [], fallos: [{ numero: 1, enunciado: '', motivo: 'El JSON no trae una lista de preguntas.' }] }
  const resultado: Pegado = { validas: [], fallos: [] }
  lista.forEach((cruda, indice) => {
    const fila = cruda && typeof cruda === 'object' ? (cruda as Record<string, unknown>) : {}
    const correcta = leerCorrectaExterna(fila.correcta, numOpciones)
    anotar(resultado, indice + 1, fila, numOpciones, correcta)
  })
  return resultado
}

function leerTexto(texto: string, numOpciones: number): Pegado {
  const bloques: Bloque[] = []
  const plantilla = new Map<number, string>()
  let actual: Bloque | null = null
  let ultimo: 'enunciado' | 'opcion' | 'explicacion' | null = null
  let blanco = false
  let enPlantilla = false

  const nuevo = (numero: number | null, linea: string) => {
    actual = { numero, enunciado: [linea], opciones: [], marcadas: [], respuesta: null, explicacion: [], referencia: '' }
    bloques.push(actual)
  }

  for (const cruda of texto.split('\n')) {
    const linea = cruda.trim()
    if (!linea) {
      blanco = true
      continue
    }
    const tras = blanco
    blanco = false

    const cabecera = linea.match(PLANTILLA)
    if (cabecera) {
      enPlantilla = true
      leerPares(cabecera[1] ?? '', plantilla)
      continue
    }
    if (enPlantilla) {
      leerPares(linea, plantilla)
      continue
    }

    const bloque = actual as Bloque | null
    const respuesta = linea.match(RESPUESTA)
    if (respuesta && bloque) {
      bloque.respuesta = respuesta[1] ?? null
      ultimo = null
      continue
    }
    const explicacion = linea.match(EXPLICACION)
    if (explicacion && bloque) {
      bloque.explicacion.push(explicacion[1] ?? '')
      ultimo = 'explicacion'
      continue
    }
    const referencia = linea.match(REFERENCIA)
    if (referencia && bloque) {
      bloque.referencia = (referencia[1] ?? '').trim()
      ultimo = null
      continue
    }
    const opcion = linea.match(OPCION)
    if (opcion && bloque && (ultimo === 'enunciado' || ultimo === 'opcion')) {
      let textoOpcion = opcion[2] ?? ''
      if (MARCA_FINAL.test(textoOpcion) || MARCA_INICIAL.test(textoOpcion)) {
        bloque.marcadas.push(bloque.opciones.length)
        textoOpcion = textoOpcion.replace(MARCA_FINAL, '').replace(MARCA_INICIAL, '')
      }
      bloque.opciones.push(textoOpcion)
      ultimo = 'opcion'
      continue
    }
    const numerada = linea.match(NUMERADA)
    if (numerada) {
      nuevo(Number(numerada[1]), numerada[2] ?? '')
      ultimo = 'enunciado'
      continue
    }
    if (!bloque || tras || ultimo === null) {
      nuevo(null, linea)
      ultimo = 'enunciado'
      continue
    }
    if (ultimo === 'enunciado') bloque.enunciado.push(linea)
    else if (ultimo === 'explicacion') bloque.explicacion.push(linea)
    else if (ultimo === 'opcion') {
      const ultima = bloque.opciones.length - 1
      let resto = linea
      if (MARCA_FINAL.test(resto)) {
        bloque.marcadas.push(ultima)
        resto = resto.replace(MARCA_FINAL, '')
      }
      bloque.opciones[ultima] = `${bloque.opciones[ultima] ?? ''} ${resto}`
    }
  }

  const resultado: Pegado = { validas: [], fallos: [] }
  bloques.forEach((bloque, indice) => {
    const posicion = indice + 1
    const enunciado = bloque.enunciado.join(' ')
    const entrada = {
      enunciado,
      opciones: bloque.opciones,
      explicacion: bloque.explicacion.join(' ').trim(),
      referencia: bloque.referencia,
    }
    if (bloque.opciones.length === 0) {
      resultado.fallos.push({ numero: posicion, enunciado: recorte(enunciado), motivo: 'No veo las opciones (a), b), c)…).' })
      return
    }
    if (bloque.marcadas.length > 1) {
      resultado.fallos.push({ numero: posicion, enunciado: recorte(enunciado), motivo: 'Hay más de una opción marcada como correcta.' })
      return
    }
    const desdePlantilla = bloque.numero !== null ? plantilla.get(bloque.numero) : undefined
    const correcta =
      bloque.marcadas.length === 1
        ? (bloque.marcadas[0] ?? null)
        : leerCorrectaExterna(bloque.respuesta ?? desdePlantilla ?? null, numOpciones)
    anotar(resultado, posicion, entrada, numOpciones, correcta)
  })
  return resultado
}

function anotar(
  resultado: Pegado,
  numero: number,
  entrada: Record<string, unknown>,
  numOpciones: number,
  correcta: number | null,
) {
  const borrador = validarBorrador(entrada, numOpciones, correcta)
  if (borrador.ok) {
    resultado.validas.push(borrador.valor)
    return
  }
  const enunciado = typeof entrada.enunciado === 'string' ? entrada.enunciado : ''
  const motivo = correcta === null && borrador.motivo.startsWith('No veo')
    ? 'No sé cuál es la correcta. Márcala con * al final o añade «Respuesta: b».'
    : borrador.motivo
  resultado.fallos.push({ numero, enunciado: recorte(enunciado), motivo })
}

function leerPares(texto: string, plantilla: Map<number, string>) {
  for (const par of texto.matchAll(PAR)) {
    plantilla.set(Number(par[1]), (par[2] ?? '').toUpperCase())
  }
}

function recorte(texto: string): string {
  return texto.length > 120 ? `${texto.slice(0, 117)}…` : texto
}

export function instruccionModelo(numOpciones: number, tema: string): string {
  const letras = 'abcdef'.slice(0, numOpciones).split('')
  const ejemplo = letras.map((l, i) => `${l}) Opción ${l.toUpperCase()}${i === 1 ? ' *' : ''}`).join('\n')
  return [
    `Escribe preguntas tipo test sobre «${tema}» a partir del texto que te pego al final. No inventes nada que no esté en el texto.`,
    `Cada pregunta tiene exactamente ${numOpciones} opciones y una sola correcta, marcada con * al final.`,
    'Responde solo con las preguntas, en este formato y con una línea en blanco entre ellas:',
    '',
    `1. Enunciado de la pregunta\n${ejemplo}\nExplicación: por qué es la correcta\nReferencia: artículo o apartado`,
    '',
    'Texto:',
    '',
  ].join('\n')
}
