/**
 * Convierte el Word oficial de la base de preguntas (con las rectificaciones de 26/5/2023)
 * en oposiciones/tag-cabildo-tenerife/preguntas.json, listo para importar.
 *
 *   node scripts/oposiciones/extraer-tag-tenerife.ts "<ruta al .docx>" [respuestas.json]
 *
 * respuestas.json (opcional) trae respuestas propuestas para las preguntas sin respuesta oficial:
 *   { "1": { "correcta": "C", "explicacion": "…", "referencia": "art. 8 Ley 8/2015" }, … }
 * Una respuesta oficial nunca se sustituye.
 *
 * Valida y para con error si algo no cuadra: 500 preguntas, 3 opciones cada una, opciones
 * distintas, sin textos vacíos ni caracteres raros, temas que cubren la base entera.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { leerParrafos } from './docx.ts'
import { ERRATAS, OPOSICION, ORDEN_EN_EXAMEN, PLANTILLA_OFICIAL, TEMAS } from './tag-tenerife.ts'

export type PreguntaImportable = {
  numero: number
  enunciado: string
  opciones: string[]
  /** Índice desde 0, o null si no hay respuesta. */
  correcta: number | null
  respuesta: 'oficial' | 'propuesta' | null
  explicacion: string
  referencia: string
}

export type Importable = {
  oposicion: typeof OPOSICION
  temas: { nombre: string; preguntas: PreguntaImportable[] }[]
}

const TOTAL = 500
const LETRAS = ['A', 'B', 'C']

const [rutaDocx, rutaRespuestas] = process.argv.slice(2)
if (!rutaDocx) {
  console.error('Uso: node scripts/oposiciones/extraer-tag-tenerife.ts "<ruta al .docx>" [respuestas.json]')
  process.exit(1)
}

const propuestas = rutaRespuestas ? leerPropuestas(rutaRespuestas) : new Map<number, Propuesta>()
const errores: string[] = []
const brutas = agrupar(leerParrafos(rutaDocx))
if (brutas.length !== TOTAL) errores.push(`Salen ${brutas.length} preguntas y la base oficial tiene ${TOTAL}.`)

const preguntas: PreguntaImportable[] = brutas.map((bruta, indice) => {
  const numero = indice + 1
  let enunciado = limpiar(bruta.enunciado)
  let opciones = bruta.opciones.map((opcion) => limpiar(opcion.replace(/^\s*[A-C]\)\s*/, ''))).filter(conTexto)
  for (const errata of ERRATAS.filter((item) => item.numero === numero)) {
    const antes = enunciado + opciones.join('\n')
    enunciado = enunciado.replace(errata.antes, errata.despues)
    opciones = opciones.map((opcion) => opcion.replace(errata.antes, errata.despues))
    if (antes === enunciado + opciones.join('\n')) errores.push(`${numero}: no encuentro la errata «${errata.antes}».`)
  }
  return { numero, enunciado, opciones, ...respuesta(numero, opciones) }
})

for (const pregunta of preguntas) validar(pregunta)
validarTemas()
if (errores.length > 0) {
  console.error(`No se genera el archivo. ${errores.length} problemas:\n- ${errores.join('\n- ')}`)
  process.exit(1)
}

const salida: Importable = {
  oposicion: OPOSICION,
  temas: TEMAS.map((tema) => ({
    nombre: tema.nombre,
    preguntas: preguntas.filter((pregunta) => pregunta.numero >= tema.desde && pregunta.numero <= tema.hasta),
  })),
}
const destino = resolve(import.meta.dirname, '../../oposiciones/tag-cabildo-tenerife/preguntas.json')
writeFileSync(destino, `${JSON.stringify(salida, null, 2)}\n`)

const oficiales = preguntas.filter((pregunta) => pregunta.respuesta === 'oficial').length
const conPropuesta = preguntas.filter((pregunta) => pregunta.respuesta === 'propuesta').length
console.log(`Escrito ${destino}`)
console.log(`${preguntas.length} preguntas: ${oficiales} con respuesta oficial, ${conPropuesta} con respuesta propuesta, ${preguntas.length - oficiales - conPropuesta} sin respuesta.`)
for (const [indice, tema] of salida.temas.entries()) {
  const listas = tema.preguntas.filter((pregunta) => pregunta.correcta !== null).length
  console.log(`${String(indice + 1).padStart(2)}. ${tema.nombre}: ${tema.preguntas.length} (${listas} con respuesta)`)
}

type Propuesta = { correcta: number; explicacion: string; referencia: string }

function respuesta(numero: number, opciones: string[]): Pick<PreguntaImportable, 'correcta' | 'respuesta' | 'explicacion' | 'referencia'> {
  const base = `Base oficial de preguntas, n.º ${numero}.`
  const oficial = PLANTILLA_OFICIAL[numero]
  if (oficial) {
    const orden = ORDEN_EN_EXAMEN.indexOf(numero) + 1
    return {
      correcta: LETRAS.indexOf(oficial),
      respuesta: 'oficial',
      explicacion: `Respuesta oficial: plantilla del Tribunal Calificador, examen del 13/7/2023 (pregunta ${orden}).`,
      referencia: base,
    }
  }
  const propuesta = propuestas.get(numero)
  if (propuesta) {
    if (propuesta.correcta >= opciones.length) errores.push(`${numero}: la respuesta propuesta no existe.`)
    return {
      correcta: propuesta.correcta,
      respuesta: 'propuesta',
      explicacion: `Respuesta propuesta, no oficial (el Cabildo no publicó la solución de esta pregunta). ${propuesta.explicacion}`.trim(),
      referencia: [propuesta.referencia, base].filter(Boolean).join(' · '),
    }
  }
  return { correcta: null, respuesta: null, explicacion: '', referencia: base }
}

function leerPropuestas(ruta: string): Map<number, Propuesta> {
  const crudo = JSON.parse(readFileSync(ruta, 'utf8')) as Record<string, { correcta?: unknown; explicacion?: unknown; referencia?: unknown }>
  const mapa = new Map<number, Propuesta>()
  for (const [clave, valor] of Object.entries(crudo)) {
    const numero = Number(clave)
    const letra = typeof valor.correcta === 'string' ? valor.correcta.trim().toUpperCase() : ''
    if (!Number.isInteger(numero) || !LETRAS.includes(letra)) throw new Error(`Respuesta propuesta mal formada: ${clave}`)
    mapa.set(numero, {
      correcta: LETRAS.indexOf(letra),
      explicacion: typeof valor.explicacion === 'string' ? limpiar(valor.explicacion) : '',
      referencia: typeof valor.referencia === 'string' ? limpiar(valor.referencia) : '',
    })
  }
  return mapa
}

/** En el Word, cada enunciado va en negrita y le siguen sus opciones en redonda. */
function agrupar(parrafos: { texto: string; negrita: boolean }[]): { enunciado: string; opciones: string[] }[] {
  const inicio = parrafos.findIndex((parrafo) => parrafo.texto.startsWith('BASE DE DATOS DE PREGUNTAS'))
  const grupos: { enunciado: string; opciones: string[] }[] = []
  for (const parrafo of parrafos.slice(inicio + 1)) {
    if (parrafo.negrita) grupos.push({ enunciado: parrafo.texto, opciones: [] })
    else if (grupos.length > 0) grupos[grupos.length - 1]?.opciones.push(parrafo.texto)
    else errores.push(`Texto suelto antes de la primera pregunta: «${parrafo.texto.slice(0, 60)}»`)
  }
  return grupos
}

function limpiar(texto: string): string {
  return texto
    .normalize('NFC')
    .replace(/[  -​ \t]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:?)])/g, '$1')
    .replace(/([¿(])\s+/g, '$1')
    .trim()
}

/** Descarta restos sin letras, como un «º» suelto en una línea. */
function conTexto(texto: string): boolean {
  return /\p{L}{2,}/u.test(texto)
}

function validar(pregunta: PreguntaImportable) {
  const { numero, enunciado, opciones } = pregunta
  if (opciones.length !== OPOSICION.numOpciones) errores.push(`${numero}: tiene ${opciones.length} opciones.`)
  if (enunciado.length < 15) errores.push(`${numero}: enunciado demasiado corto.`)
  if (new Set(opciones.map((opcion) => opcion.toLocaleLowerCase('es'))).size !== opciones.length) {
    errores.push(`${numero}: dos opciones iguales.`)
  }
  for (const texto of [enunciado, ...opciones]) {
    if (/[^\p{L}\p{N}\s.,;:¿?¡!()"'«»“”‘’%ºª/\-–—€]/u.test(texto)) errores.push(`${numero}: carácter raro en «${texto.slice(0, 60)}».`)
    const pegada = texto.match(/\p{Ll}\p{Lu}|\p{L}[,;:]\p{L}/u)
    if (pegada) errores.push(`${numero}: palabras pegadas («${pegada[0]}») en «${texto.slice(0, 60)}».`)
    if (texto.length > 500 && texto !== enunciado) errores.push(`${numero}: opción de más de 500 caracteres.`)
  }
  if (pregunta.correcta !== null && (pregunta.correcta < 0 || pregunta.correcta >= opciones.length)) {
    errores.push(`${numero}: la correcta no es una de sus opciones.`)
  }
}

function validarTemas() {
  let esperado = 1
  for (const tema of TEMAS) {
    if (tema.desde !== esperado || tema.hasta < tema.desde) errores.push(`El tema «${tema.nombre}» no sigue al anterior.`)
    esperado = tema.hasta + 1
  }
  if (esperado !== TOTAL + 1) errores.push('Los temas no cubren las 500 preguntas.')
  const claves = new Set<string>()
  for (const pregunta of preguntas) {
    const clave = `${pregunta.enunciado}|${[...pregunta.opciones].sort().join('|')}`.toLocaleLowerCase('es')
    if (claves.has(clave)) errores.push(`${pregunta.numero}: pregunta repetida.`)
    claves.add(clave)
  }
}
