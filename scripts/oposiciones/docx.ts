/**
 * Lectura mínima de un .docx sin dependencias: abre el zip, saca word/document.xml
 * y devuelve sus párrafos con el texto y si van en negrita.
 */
import { readFileSync } from 'node:fs'
import { inflateRawSync } from 'node:zlib'

export type Parrafo = {
  texto: string
  /** Al menos el 60 % de los caracteres visibles van en negrita. */
  negrita: boolean
}

export function leerParrafos(ruta: string): Parrafo[] {
  const xml = leerEntradaZip(readFileSync(ruta), 'word/document.xml').toString('utf8')
  const parrafos: Parrafo[] = []
  for (const [bloque] of xml.matchAll(/<w:p[ >][\s\S]*?<\/w:p>/g)) {
    let texto = ''
    let enNegrita = 0
    for (const [run] of bloque.matchAll(/<w:r[ >][\s\S]*?<\/w:r>/g)) {
      const propiedades = run.match(/<w:rPr>([\s\S]*?)<\/w:rPr>/)?.[1] ?? ''
      const negrita = /<w:b\/>|<w:b w:val="(1|true|on)"\/>/.test(propiedades)
      let trozo = ''
      for (const pieza of run.matchAll(/<w:t(?: [^>]*)?>([\s\S]*?)<\/w:t>|<w:tab\/>/g)) {
        trozo += pieza[1] === undefined ? ' ' : decodificar(pieza[1])
      }
      texto += trozo
      if (negrita) enNegrita += trozo.replace(/\s/g, '').length
    }
    const visibles = texto.replace(/\s/g, '').length
    if (visibles === 0) continue
    parrafos.push({ texto, negrita: enNegrita >= visibles * 0.6 })
  }
  return parrafos
}

function decodificar(texto: string): string {
  return texto
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, numero: string) => String.fromCodePoint(Number(numero)))
    .replace(/&#x([0-9a-f]+);/gi, (_, numero: string) => String.fromCodePoint(parseInt(numero, 16)))
    .replace(/&amp;/g, '&')
}

/** Busca una entrada en el directorio central del zip y la descomprime. */
function leerEntradaZip(zip: Buffer, nombre: string): Buffer {
  let fin = -1
  for (let i = zip.length - 22; i >= Math.max(0, zip.length - 65_557); i--) {
    if (zip.readUInt32LE(i) === 0x06054b50) {
      fin = i
      break
    }
  }
  if (fin < 0) throw new Error('El archivo no parece un .docx (zip) válido.')
  const entradas = zip.readUInt16LE(fin + 10)
  let posicion = zip.readUInt32LE(fin + 16)
  for (let n = 0; n < entradas; n++) {
    if (zip.readUInt32LE(posicion) !== 0x02014b50) throw new Error('Directorio del zip dañado.')
    const metodo = zip.readUInt16LE(posicion + 10)
    const comprimido = zip.readUInt32LE(posicion + 20)
    const largoNombre = zip.readUInt16LE(posicion + 28)
    const largoExtra = zip.readUInt16LE(posicion + 30)
    const largoComentario = zip.readUInt16LE(posicion + 32)
    const local = zip.readUInt32LE(posicion + 42)
    const actual = zip.toString('utf8', posicion + 46, posicion + 46 + largoNombre)
    if (actual === nombre) {
      const inicio = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28)
      const datos = zip.subarray(inicio, inicio + comprimido)
      if (metodo === 0) return Buffer.from(datos)
      if (metodo === 8) return inflateRawSync(datos)
      throw new Error(`Compresión ${metodo} no soportada.`)
    }
    posicion += 46 + largoNombre + largoExtra + largoComentario
  }
  throw new Error(`No encuentro ${nombre} dentro del .docx.`)
}
