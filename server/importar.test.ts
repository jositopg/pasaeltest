import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { importar } from '../scripts/oposiciones/importar.ts'
import { basePglite } from './base-pglite.ts'
import { listarOposiciones, listarPreguntas, listarTemas } from './db.ts'

const ARCHIVO = resolve(import.meta.dirname, '../oposiciones/tag-cabildo-tenerife/preguntas.json')

type Archivo = Parameters<typeof importar>[1]

function leer(): Archivo {
  return JSON.parse(readFileSync(ARCHIVO, 'utf8')) as Archivo
}

describe('importar una oposición desde JSON', () => {
  it('crea la oposición, sus temas en orden y solo las preguntas con respuesta', async () => {
    const db = basePglite()
    const archivo = leer()
    const conRespuesta = archivo.temas.flatMap((tema) => tema.preguntas).filter((pregunta) => pregunta.correcta !== null)
    const informe = await importar(db, archivo)
    expect(informe).toMatchObject({ oposicion: 'creada', temasCreados: archivo.temas.length, anadidas: conRespuesta.length, rechazadas: [] })

    const [oposicion] = await listarOposiciones(db)
    expect(oposicion).toMatchObject({ preguntasExamen: 80, numOpciones: 3, malasPorBuena: 0, preguntas: conRespuesta.length })
    const temas = await listarTemas(db, oposicion?.id ?? '')
    expect(temas.map((tema) => tema.nombre)).toEqual(archivo.temas.map((tema) => tema.nombre))
    await db.cerrar()
  })

  it('es idempotente y actualiza la respuesta si el archivo cambia', async () => {
    const db = basePglite()
    const archivo = leer()
    await importar(db, archivo)
    const otra = await importar(db, archivo)
    expect(otra).toMatchObject({ oposicion: 'actualizada', temasCreados: 0, anadidas: 0, actualizadas: 0 })

    const tema = archivo.temas.find((item) => item.preguntas.some((pregunta) => pregunta.correcta !== null))
    const pregunta = tema?.preguntas.find((item) => item.correcta !== null)
    if (!pregunta || pregunta.correcta === null) throw new Error('Falta una pregunta con respuesta en el archivo.')
    const nueva = (pregunta.correcta + 1) % pregunta.opciones.length
    pregunta.correcta = nueva
    const cambio = await importar(db, archivo)
    expect(cambio).toMatchObject({ anadidas: 0, actualizadas: 1 })

    const guardada = (await listarPreguntas(db, {})).find((item) => item.enunciado === pregunta.enunciado && item.opciones[0] === pregunta.opciones[0])
    expect(guardada?.correcta).toBe(nueva)
    await db.cerrar()
  })
})
