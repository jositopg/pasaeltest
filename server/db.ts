import {
  clavePregunta,
  type Borrador,
  type Oposicion,
  type Pregunta,
  type Tema,
} from '../src/modelo.ts'
import type { Base } from './base.ts'

/** Quién dio de alta la pregunta: la web, la puerta /acceso o un script de importación. */
export type Origen = 'web' | 'acceso' | 'importacion'

export type OposicionLista = Oposicion & { temas: number; preguntas: number }

export type ResultadoAlta = {
  anadidas: number
  ids: string[]
  duplicadas: number
  rechazadas: { enunciado: string; motivo: string }[]
}

type FilaOposicion = {
  id: string
  nombre: string
  preguntas_examen: number
  num_opciones: number
  malas_por_buena: number
  temas: number
  preguntas: number
}

type FilaTema = {
  id: string
  oposicion_id: string
  nombre: string
  preguntas: number
}

type FilaPregunta = {
  id: string
  tema_id: string
  tema_nombre: string
  enunciado: string
  opciones: unknown
  correcta: number
  explicacion: string
  referencia: string
}

/** Crea las tablas si no están. Es idempotente: se puede lanzar en cada arranque. */
export const ESQUEMA = `
  CREATE TABLE IF NOT EXISTS oposiciones (
    id TEXT PRIMARY KEY,
    nombre TEXT NOT NULL,
    preguntas_examen INTEGER NOT NULL,
    num_opciones INTEGER NOT NULL,
    malas_por_buena INTEGER NOT NULL,
    creada BIGINT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS temas (
    id TEXT PRIMARY KEY,
    oposicion_id TEXT NOT NULL REFERENCES oposiciones(id) ON DELETE CASCADE,
    nombre TEXT NOT NULL,
    orden INTEGER NOT NULL,
    creado BIGINT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS preguntas (
    id TEXT PRIMARY KEY,
    tema_id TEXT NOT NULL REFERENCES temas(id) ON DELETE CASCADE,
    enunciado TEXT NOT NULL,
    opciones JSONB NOT NULL,
    correcta INTEGER NOT NULL,
    explicacion TEXT NOT NULL,
    referencia TEXT NOT NULL,
    origen TEXT NOT NULL,
    creada BIGINT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_temas_oposicion ON temas(oposicion_id, orden);
  CREATE INDEX IF NOT EXISTS idx_preguntas_tema ON preguntas(tema_id);
`

const COLUMNAS_OPOSICION = `o.id, o.nombre, o.preguntas_examen, o.num_opciones, o.malas_por_buena,
  (SELECT COUNT(*)::int FROM temas t WHERE t.oposicion_id = o.id) AS temas,
  (SELECT COUNT(*)::int FROM preguntas p JOIN temas t ON t.id = p.tema_id WHERE t.oposicion_id = o.id) AS preguntas`

const COLUMNAS_TEMA = `t.id, t.oposicion_id, t.nombre,
  (SELECT COUNT(*)::int FROM preguntas p WHERE p.tema_id = t.id) AS preguntas`

export async function listarOposiciones(db: Base): Promise<OposicionLista[]> {
  const filas = await db.todas<FilaOposicion>(`SELECT ${COLUMNAS_OPOSICION} FROM oposiciones o ORDER BY o.creada`)
  return filas.map(mapearOposicionLista)
}

export async function obtenerOposicion(db: Base, id: string): Promise<(OposicionLista & { temasLista: Tema[] }) | null> {
  const fila = await db.una<FilaOposicion>(`SELECT ${COLUMNAS_OPOSICION} FROM oposiciones o WHERE o.id = $1`, [id])
  if (!fila) return null
  return { ...mapearOposicionLista(fila), temasLista: await listarTemas(db, id) }
}

type DatosOposicion = { nombre: string; preguntasExamen: number; numOpciones: number; malasPorBuena: number }

export async function crearOposicion(db: Base, datos: DatosOposicion): Promise<Oposicion> {
  if (await nombreOcupado(db, datos.nombre)) throw new Error('Ya hay una oposición con ese nombre.')
  const id = crypto.randomUUID()
  await db.ejecutar(
    `INSERT INTO oposiciones (id, nombre, preguntas_examen, num_opciones, malas_por_buena, creada)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [id, datos.nombre, datos.preguntasExamen, datos.numOpciones, datos.malasPorBuena, Date.now()],
  )
  return { id, ...datos }
}

export async function actualizarOposicion(db: Base, id: string, datos: DatosOposicion): Promise<Oposicion | null> {
  const actual = await obtenerOposicion(db, id)
  if (!actual) return null
  if (await nombreOcupado(db, datos.nombre, id)) throw new Error('Ya hay una oposición con ese nombre.')
  if (datos.numOpciones !== actual.numOpciones && actual.preguntas > 0) {
    throw new Error('El número de opciones ya no se puede cambiar: hay preguntas guardadas.')
  }
  await db.ejecutar(
    `UPDATE oposiciones SET nombre = $1, preguntas_examen = $2, num_opciones = $3, malas_por_buena = $4 WHERE id = $5`,
    [datos.nombre, datos.preguntasExamen, datos.numOpciones, datos.malasPorBuena, id],
  )
  return { id, ...datos }
}

export async function borrarOposicion(db: Base, id: string): Promise<boolean> {
  return (await db.ejecutar('DELETE FROM oposiciones WHERE id = $1', [id])) > 0
}

export async function listarTemas(db: Base, oposicionId: string): Promise<Tema[]> {
  const filas = await db.todas<FilaTema>(
    `SELECT ${COLUMNAS_TEMA} FROM temas t WHERE t.oposicion_id = $1 ORDER BY t.orden, t.creado`,
    [oposicionId],
  )
  return filas.map(mapearTema)
}

export async function obtenerTema(db: Base, id: string): Promise<(Tema & { oposicion: Oposicion }) | null> {
  const fila = await db.una<FilaTema>(`SELECT ${COLUMNAS_TEMA} FROM temas t WHERE t.id = $1`, [id])
  if (!fila) return null
  const oposicion = await obtenerOposicion(db, fila.oposicion_id)
  if (!oposicion) return null
  return { ...mapearTema(fila), oposicion }
}

export async function crearTema(db: Base, oposicionId: string, nombre: string): Promise<Tema> {
  const oposicion = await obtenerOposicion(db, oposicionId)
  if (!oposicion) throw new Error('No encuentro esa oposición.')
  if (oposicion.temasLista.some((tema) => igual(tema.nombre, nombre))) {
    throw new Error('Esa oposición ya tiene un tema con ese nombre.')
  }
  const id = crypto.randomUUID()
  await db.ejecutar(
    `INSERT INTO temas (id, oposicion_id, nombre, orden, creado)
     VALUES ($1, $2, $3, (SELECT COALESCE(MAX(orden), 0) + 1 FROM temas WHERE oposicion_id = $2), $4)`,
    [id, oposicionId, nombre, Date.now()],
  )
  return { id, oposicionId, nombre, preguntas: 0 }
}

export async function renombrarTema(db: Base, id: string, nombre: string): Promise<Tema | null> {
  const tema = await obtenerTema(db, id)
  if (!tema) return null
  const hermanos = await listarTemas(db, tema.oposicionId)
  if (hermanos.some((hermano) => hermano.id !== id && igual(hermano.nombre, nombre))) {
    throw new Error('Esa oposición ya tiene un tema con ese nombre.')
  }
  await db.ejecutar('UPDATE temas SET nombre = $1 WHERE id = $2', [nombre, id])
  return { ...tema, nombre }
}

export async function borrarTema(db: Base, id: string): Promise<boolean> {
  return (await db.ejecutar('DELETE FROM temas WHERE id = $1', [id])) > 0
}

export async function listarPreguntas(db: Base, filtro: { oposicionId?: string; temaId?: string }): Promise<Pregunta[]> {
  const donde: string[] = []
  const valores: string[] = []
  if (filtro.temaId) {
    valores.push(filtro.temaId)
    donde.push(`p.tema_id = $${valores.length}`)
  }
  if (filtro.oposicionId) {
    valores.push(filtro.oposicionId)
    donde.push(`t.oposicion_id = $${valores.length}`)
  }
  const filas = await db.todas<FilaPregunta>(
    `SELECT p.id, p.tema_id, t.nombre AS tema_nombre, p.enunciado, p.opciones, p.correcta, p.explicacion, p.referencia
     FROM preguntas p JOIN temas t ON t.id = p.tema_id
     ${donde.length ? `WHERE ${donde.join(' AND ')}` : ''}
     ORDER BY p.creada`,
    valores,
  )
  return filas.map(mapearPregunta)
}

export async function anadirPreguntas(
  db: Base,
  temaId: string,
  borradores: Borrador[],
  origen: Origen,
  rechazadasPrevias: { enunciado: string; motivo: string }[] = [],
): Promise<ResultadoAlta> {
  const tema = await obtenerTema(db, temaId)
  if (!tema) throw new Error('No encuentro ese tema.')
  const existentes = await db.todas<{ enunciado: string; opciones: unknown }>(
    'SELECT enunciado, opciones FROM preguntas WHERE tema_id = $1',
    [temaId],
  )
  const vistas = new Set(existentes.map((fila) => clavePregunta(fila.enunciado, leerOpciones(fila.opciones))))
  const listas: Borrador[] = []
  let duplicadas = 0
  for (const borrador of borradores) {
    const clave = clavePregunta(borrador.enunciado, borrador.opciones)
    if (vistas.has(clave)) {
      duplicadas += 1
      continue
    }
    vistas.add(clave)
    listas.push(borrador)
  }
  const ids = listas.map(() => crypto.randomUUID())
  if (listas.length > 0) {
    // Una sola sentencia para todo el lote: en Vercel cada ida y vuelta a la base cuenta.
    const ahora = Date.now()
    const valores: unknown[] = []
    const filas = listas.map((borrador, indice) => {
      const base = valores.length
      valores.push(
        ids[indice],
        temaId,
        borrador.enunciado,
        JSON.stringify(borrador.opciones),
        borrador.correcta,
        borrador.explicacion,
        borrador.referencia,
        origen,
        ahora + indice,
      )
      const marcas = Array.from({ length: 9 }, (_, i) => `$${base + i + 1}`)
      marcas[3] = `${marcas[3]}::jsonb`
      return `(${marcas.join(', ')})`
    })
    await db.ejecutar(
      `INSERT INTO preguntas (id, tema_id, enunciado, opciones, correcta, explicacion, referencia, origen, creada)
       VALUES ${filas.join(', ')}`,
      valores,
    )
  }
  return { anadidas: ids.length, ids, duplicadas, rechazadas: [...rechazadasPrevias] }
}

export async function borrarPregunta(db: Base, id: string): Promise<boolean> {
  return (await db.ejecutar('DELETE FROM preguntas WHERE id = $1', [id])) > 0
}

export async function buscarTema(db: Base, oposicionNombre: string, temaNombre: string): Promise<Tema | null> {
  const oposicion = (await listarOposiciones(db)).find((item) => igual(item.nombre, oposicionNombre))
  if (!oposicion) return null
  return (await listarTemas(db, oposicion.id)).find((tema) => igual(tema.nombre, temaNombre)) ?? null
}

function mapearOposicionLista(fila: FilaOposicion): OposicionLista {
  return {
    id: fila.id,
    nombre: fila.nombre,
    preguntasExamen: fila.preguntas_examen,
    numOpciones: fila.num_opciones,
    malasPorBuena: fila.malas_por_buena,
    temas: fila.temas,
    preguntas: fila.preguntas,
  }
}

function mapearTema(fila: FilaTema): Tema {
  return { id: fila.id, oposicionId: fila.oposicion_id, nombre: fila.nombre, preguntas: fila.preguntas }
}

export function leerOpciones(valor: unknown): string[] {
  const opciones = typeof valor === 'string' ? (JSON.parse(valor) as unknown) : valor
  if (!Array.isArray(opciones) || opciones.some((opcion) => typeof opcion !== 'string')) {
    throw new Error('Una pregunta guardada está rota.')
  }
  return opciones as string[]
}

function mapearPregunta(fila: FilaPregunta): Pregunta {
  const opciones = leerOpciones(fila.opciones)
  return {
    id: fila.id,
    temaId: fila.tema_id,
    temaNombre: fila.tema_nombre,
    enunciado: fila.enunciado,
    opciones,
    correcta: fila.correcta,
    explicacion: fila.explicacion,
    referencia: fila.referencia,
  }
}

async function nombreOcupado(db: Base, nombre: string, salvoId?: string): Promise<boolean> {
  return (await listarOposiciones(db)).some((oposicion) => oposicion.id !== salvoId && igual(oposicion.nombre, nombre))
}

function igual(a: string, b: string): boolean {
  return a.trim().toLocaleLowerCase('es') === b.trim().toLocaleLowerCase('es')
}
