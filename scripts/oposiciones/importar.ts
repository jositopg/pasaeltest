/**
 * Importa una oposición entera (reglas, temas y preguntas) desde un JSON preparado,
 * por ejemplo oposiciones/tag-cabildo-tenerife/preguntas.json.
 *
 *   node scripts/oposiciones/importar.ts <archivo.json> [--comprobar]
 *
 * Usa DATABASE_URL (del entorno o de .env). Sin ella, la base local de data/pglite.
 * Con --comprobar hace todo dentro de una transacción, enseña el resultado y la deshace.
 *
 * Es idempotente: se puede lanzar las veces que haga falta.
 * - La oposición se busca por nombre; si existe, se le ponen las reglas del archivo.
 * - Los temas se buscan por nombre y se dejan en el orden del archivo.
 * - Una pregunta ya guardada (mismo enunciado y opciones en su tema) no se duplica: si cambió
 *   la correcta, la explicación o la referencia, se actualiza.
 * - Las preguntas sin respuesta (correcta null) no se importan.
 * - No borra nada: lo que haya en la base y no esté en el archivo se queda y se avisa.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { clavePregunta, validarBorrador, type Borrador } from '../../src/modelo.ts'
import type { Base } from '../../server/base.ts'
import {
  ESQUEMA,
  actualizarOposicion,
  anadirPreguntas,
  crearOposicion,
  crearTema,
  leerOpciones,
  listarOposiciones,
  listarTemas,
} from '../../server/db.ts'
import { cargarEnv } from '../../server/env.ts'
import { baseLocal } from '../../server/local.ts'

type Archivo = {
  oposicion: { nombre: string; preguntasExamen: number; numOpciones: number; malasPorBuena: number }
  temas: {
    nombre: string
    preguntas: { numero?: number; enunciado: string; opciones: string[]; correcta: number | null; explicacion?: string; referencia?: string }[]
  }[]
}

export type Informe = {
  oposicion: 'creada' | 'actualizada'
  temasCreados: number
  anadidas: number
  actualizadas: number
  iguales: number
  sinRespuesta: number
  rechazadas: { tema: string; numero?: number; motivo: string }[]
  sobrantes: number
  porTema: { nombre: string; enBase: number }[]
}

class Deshacer extends Error {}

export async function importar(db: Base, archivo: Archivo): Promise<Informe> {
  await db.guion(ESQUEMA)
  return db.transaccion(async (tx) => {
    const informe: Informe = {
      oposicion: 'creada',
      temasCreados: 0,
      anadidas: 0,
      actualizadas: 0,
      iguales: 0,
      sinRespuesta: 0,
      rechazadas: [],
      sobrantes: 0,
      porTema: [],
    }
    const reglas = archivo.oposicion
    const existente = (await listarOposiciones(tx)).find((item) => igual(item.nombre, reglas.nombre))
    let oposicionId: string
    if (existente) {
      oposicionId = existente.id
      await actualizarOposicion(tx, existente.id, reglas)
      informe.oposicion = 'actualizada'
    } else {
      oposicionId = (await crearOposicion(tx, reglas)).id
    }

    for (const [indice, temaArchivo] of archivo.temas.entries()) {
      const temas = await listarTemas(tx, oposicionId)
      let tema = temas.find((item) => igual(item.nombre, temaArchivo.nombre))
      if (!tema) {
        tema = await crearTema(tx, oposicionId, temaArchivo.nombre)
        informe.temasCreados += 1
      }
      await tx.ejecutar('UPDATE temas SET orden = $1 WHERE id = $2', [indice + 1, tema.id])

      const guardadas = await tx.todas<{ id: string; enunciado: string; opciones: unknown; correcta: number; explicacion: string; referencia: string }>(
        'SELECT id, enunciado, opciones, correcta, explicacion, referencia FROM preguntas WHERE tema_id = $1',
        [tema.id],
      )
      const porClave = new Map(guardadas.map((fila) => [clavePregunta(fila.enunciado, leerOpciones(fila.opciones)), fila]))
      const usadas = new Set<string>()
      const nuevas: Borrador[] = []
      for (const cruda of temaArchivo.preguntas) {
        if (cruda.correcta === null) {
          informe.sinRespuesta += 1
          continue
        }
        const validada = validarBorrador({ ...cruda }, reglas.numOpciones, cruda.correcta)
        if (!validada.ok) {
          informe.rechazadas.push({ tema: temaArchivo.nombre, numero: cruda.numero, motivo: validada.motivo })
          continue
        }
        const pregunta = validada.valor
        const clave = clavePregunta(pregunta.enunciado, pregunta.opciones)
        usadas.add(clave)
        const fila = porClave.get(clave)
        if (!fila) {
          nuevas.push(pregunta)
          continue
        }
        // La correcta se guarda como índice de las opciones guardadas, que pueden ir en otro orden.
        const opcionesGuardadas = leerOpciones(fila.opciones)
        const correcta = opcionesGuardadas.indexOf(pregunta.opciones[pregunta.correcta] as string)
        if (correcta === fila.correcta && fila.explicacion === pregunta.explicacion && fila.referencia === pregunta.referencia) {
          informe.iguales += 1
          continue
        }
        await tx.ejecutar('UPDATE preguntas SET correcta = $1, explicacion = $2, referencia = $3 WHERE id = $4', [
          correcta,
          pregunta.explicacion,
          pregunta.referencia,
          fila.id,
        ])
        informe.actualizadas += 1
      }
      if (nuevas.length > 0) {
        const alta = await anadirPreguntas(tx, tema.id, nuevas, 'importacion')
        informe.anadidas += alta.anadidas
      }
      informe.sobrantes += [...porClave.keys()].filter((clave) => !usadas.has(clave)).length
    }

    for (const tema of await listarTemas(tx, oposicionId)) informe.porTema.push({ nombre: tema.nombre, enBase: tema.preguntas })
    return informe
  })
}

function igual(a: string, b: string): boolean {
  return a.trim().toLocaleLowerCase('es') === b.trim().toLocaleLowerCase('es')
}

async function principal() {
  const argumentos = process.argv.slice(2)
  const comprobar = argumentos.includes('--comprobar')
  const ruta = argumentos.find((argumento) => !argumento.startsWith('--'))
  if (!ruta) {
    console.error('Uso: node scripts/oposiciones/importar.ts <archivo.json> [--comprobar]')
    process.exit(1)
  }
  cargarEnv()
  const archivo = JSON.parse(readFileSync(resolve(ruta), 'utf8')) as Archivo
  const { base, donde } = baseLocal(process.env.DATABASE_URL)
  console.log(`Base: ${donde}${comprobar ? ' (solo comprobar: no se guarda nada)' : ''}`)
  let informe: Informe | null = null
  try {
    if (comprobar) {
      await base
        .transaccion(async (tx) => {
          informe = await importar(tx, archivo)
          throw new Deshacer()
        })
        .catch((error: unknown) => {
          if (!(error instanceof Deshacer)) throw error
        })
    } else {
      informe = await importar(base, archivo)
    }
  } finally {
    await base.cerrar()
  }
  if (!informe) return
  const final: Informe = informe
  console.log(`Oposición «${archivo.oposicion.nombre}» ${final.oposicion}.`)
  console.log(
    `Temas nuevos: ${final.temasCreados}. Preguntas añadidas: ${final.anadidas}, actualizadas: ${final.actualizadas}, ya iguales: ${final.iguales}, sin respuesta (no se importan): ${final.sinRespuesta}.`,
  )
  for (const [indice, tema] of final.porTema.entries()) console.log(`${String(indice + 1).padStart(2)}. ${tema.nombre}: ${tema.enBase}`)
  if (final.sobrantes > 0) console.log(`Aviso: ${final.sobrantes} preguntas de la base no están en el archivo (no se tocan).`)
  if (final.rechazadas.length > 0) {
    console.log(`Rechazadas: ${final.rechazadas.length}`)
    for (const item of final.rechazadas) console.log(`- ${item.tema} n.º ${item.numero ?? '?'}: ${item.motivo}`)
    process.exitCode = 1
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await principal()
