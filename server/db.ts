import { mkdirSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { dirname } from 'node:path'
import {
  claveEnunciado,
  type Borrador,
  type Oposicion,
  type Pregunta,
  type Tema,
} from '../src/modelo.ts'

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
  opciones: string
  correcta: number
  explicacion: string
  referencia: string
}

export function abrirBase(archivo: string): DatabaseSync {
  if (archivo !== ':memory:') mkdirSync(dirname(archivo), { recursive: true })
  const db = new DatabaseSync(archivo, { enableForeignKeyConstraints: true, timeout: 5000 })
  db.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS oposiciones (
      id TEXT PRIMARY KEY,
      nombre TEXT NOT NULL,
      preguntas_examen INTEGER NOT NULL,
      num_opciones INTEGER NOT NULL,
      malas_por_buena INTEGER NOT NULL,
      creada INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS temas (
      id TEXT PRIMARY KEY,
      oposicion_id TEXT NOT NULL REFERENCES oposiciones(id) ON DELETE CASCADE,
      nombre TEXT NOT NULL,
      orden INTEGER NOT NULL,
      creado INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS preguntas (
      id TEXT PRIMARY KEY,
      tema_id TEXT NOT NULL REFERENCES temas(id) ON DELETE CASCADE,
      enunciado TEXT NOT NULL,
      opciones TEXT NOT NULL,
      correcta INTEGER NOT NULL,
      explicacion TEXT NOT NULL,
      referencia TEXT NOT NULL,
      origen TEXT NOT NULL,
      creada INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_temas_oposicion ON temas(oposicion_id, orden);
    CREATE INDEX IF NOT EXISTS idx_preguntas_tema ON preguntas(tema_id);
  `)
  return db
}

export function listarOposiciones(db: DatabaseSync): OposicionLista[] {
  const filas = db
    .prepare(
      `SELECT o.id, o.nombre, o.preguntas_examen, o.num_opciones, o.malas_por_buena,
        (SELECT COUNT(*) FROM temas t WHERE t.oposicion_id = o.id) AS temas,
        (SELECT COUNT(*) FROM preguntas p JOIN temas t ON t.id = p.tema_id WHERE t.oposicion_id = o.id) AS preguntas
      FROM oposiciones o
      ORDER BY o.creada`,
    )
    .all() as FilaOposicion[]
  return filas.map(mapearOposicionLista)
}

export function obtenerOposicion(db: DatabaseSync, id: string): (OposicionLista & { temasLista: Tema[] }) | null {
  const fila = db
    .prepare(
      `SELECT o.id, o.nombre, o.preguntas_examen, o.num_opciones, o.malas_por_buena,
        (SELECT COUNT(*) FROM temas t WHERE t.oposicion_id = o.id) AS temas,
        (SELECT COUNT(*) FROM preguntas p JOIN temas t ON t.id = p.tema_id WHERE t.oposicion_id = o.id) AS preguntas
      FROM oposiciones o WHERE o.id = ?`,
    )
    .get(id) as FilaOposicion | undefined
  if (!fila) return null
  return { ...mapearOposicionLista(fila), temasLista: listarTemas(db, id) }
}

export function crearOposicion(
  db: DatabaseSync,
  datos: { nombre: string; preguntasExamen: number; numOpciones: number; malasPorBuena: number },
): Oposicion {
  if (nombreOcupado(db, datos.nombre)) {
    throw new Error('Ya hay una oposición con ese nombre.')
  }
  const id = crypto.randomUUID()
  db.prepare(
    `INSERT INTO oposiciones (id, nombre, preguntas_examen, num_opciones, malas_por_buena, creada)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(id, datos.nombre, datos.preguntasExamen, datos.numOpciones, datos.malasPorBuena, Date.now())
  return {
    id,
    nombre: datos.nombre,
    preguntasExamen: datos.preguntasExamen,
    numOpciones: datos.numOpciones,
    malasPorBuena: datos.malasPorBuena,
  }
}

export function actualizarOposicion(
  db: DatabaseSync,
  id: string,
  datos: { nombre: string; preguntasExamen: number; numOpciones: number; malasPorBuena: number },
): Oposicion | null {
  const actual = obtenerOposicion(db, id)
  if (!actual) return null
  if (nombreOcupado(db, datos.nombre, id)) throw new Error('Ya hay una oposición con ese nombre.')
  if (datos.numOpciones !== actual.numOpciones && actual.preguntas > 0) {
    throw new Error('El número de opciones ya no se puede cambiar: hay preguntas guardadas.')
  }
  db.prepare(
    `UPDATE oposiciones
     SET nombre = ?, preguntas_examen = ?, num_opciones = ?, malas_por_buena = ?
     WHERE id = ?`,
  ).run(datos.nombre, datos.preguntasExamen, datos.numOpciones, datos.malasPorBuena, id)
  return {
    id,
    nombre: datos.nombre,
    preguntasExamen: datos.preguntasExamen,
    numOpciones: datos.numOpciones,
    malasPorBuena: datos.malasPorBuena,
  }
}

export function borrarOposicion(db: DatabaseSync, id: string): boolean {
  const resultado = db.prepare('DELETE FROM oposiciones WHERE id = ?').run(id)
  return Number(resultado.changes) > 0
}

export function listarTemas(db: DatabaseSync, oposicionId: string): Tema[] {
  const filas = db
    .prepare(
      `SELECT t.id, t.oposicion_id, t.nombre,
        (SELECT COUNT(*) FROM preguntas p WHERE p.tema_id = t.id) AS preguntas
      FROM temas t WHERE t.oposicion_id = ? ORDER BY t.orden, t.creado`,
    )
    .all(oposicionId) as FilaTema[]
  return filas.map(mapearTema)
}

export function obtenerTema(db: DatabaseSync, id: string): (Tema & { oposicion: Oposicion }) | null {
  const fila = db
    .prepare(
      `SELECT t.id, t.oposicion_id, t.nombre,
        (SELECT COUNT(*) FROM preguntas p WHERE p.tema_id = t.id) AS preguntas
      FROM temas t WHERE t.id = ?`,
    )
    .get(id) as FilaTema | undefined
  if (!fila) return null
  const oposicion = obtenerOposicion(db, fila.oposicion_id)
  if (!oposicion) return null
  return { ...mapearTema(fila), oposicion }
}

export function crearTema(db: DatabaseSync, oposicionId: string, nombre: string): Tema {
  const oposicion = obtenerOposicion(db, oposicionId)
  if (!oposicion) throw new Error('No encuentro esa oposición.')
  if (oposicion.temasLista.some((tema) => igual(tema.nombre, nombre))) {
    throw new Error('Esa oposición ya tiene un tema con ese nombre.')
  }
  const orden = db.prepare('SELECT COALESCE(MAX(orden), 0) + 1 AS orden FROM temas WHERE oposicion_id = ?').get(oposicionId) as {
    orden: number
  }
  const id = crypto.randomUUID()
  db.prepare('INSERT INTO temas (id, oposicion_id, nombre, orden, creado) VALUES (?, ?, ?, ?, ?)').run(
    id,
    oposicionId,
    nombre,
    orden.orden,
    Date.now(),
  )
  return { id, oposicionId, nombre, preguntas: 0 }
}

export function renombrarTema(db: DatabaseSync, id: string, nombre: string): Tema | null {
  const tema = obtenerTema(db, id)
  if (!tema) return null
  const hermanos = listarTemas(db, tema.oposicionId)
  if (hermanos.some((hermano) => hermano.id !== id && igual(hermano.nombre, nombre))) {
    throw new Error('Esa oposición ya tiene un tema con ese nombre.')
  }
  db.prepare('UPDATE temas SET nombre = ? WHERE id = ?').run(nombre, id)
  return { ...tema, nombre }
}

export function borrarTema(db: DatabaseSync, id: string): boolean {
  const resultado = db.prepare('DELETE FROM temas WHERE id = ?').run(id)
  return Number(resultado.changes) > 0
}

export function listarPreguntas(db: DatabaseSync, filtro: { oposicionId?: string; temaId?: string }): Pregunta[] {
  const donde: string[] = []
  const valores: string[] = []
  if (filtro.temaId) {
    donde.push('p.tema_id = ?')
    valores.push(filtro.temaId)
  }
  if (filtro.oposicionId) {
    donde.push('t.oposicion_id = ?')
    valores.push(filtro.oposicionId)
  }
  const sql = `SELECT p.id, p.tema_id, t.nombre AS tema_nombre, p.enunciado, p.opciones, p.correcta, p.explicacion, p.referencia
    FROM preguntas p JOIN temas t ON t.id = p.tema_id
    ${donde.length ? `WHERE ${donde.join(' AND ')}` : ''}
    ORDER BY p.creada`
  const filas = db.prepare(sql).all(...valores) as FilaPregunta[]
  return filas.map(mapearPregunta)
}

export function anadirPreguntas(
  db: DatabaseSync,
  temaId: string,
  borradores: Borrador[],
  origen: 'web' | 'acceso',
  rechazadasPrevias: { enunciado: string; motivo: string }[] = [],
): ResultadoAlta {
  const tema = obtenerTema(db, temaId)
  if (!tema) throw new Error('No encuentro ese tema.')
  const existentes = new Set(listarPreguntas(db, { temaId }).map((pregunta) => claveEnunciado(pregunta.enunciado)))
  const listas: Borrador[] = []
  let duplicadas = 0
  const rechazadas = [...rechazadasPrevias]
  for (const borrador of borradores) {
    const clave = claveEnunciado(borrador.enunciado)
    if (existentes.has(clave)) {
      duplicadas += 1
      continue
    }
    existentes.add(clave)
    listas.push(borrador)
  }
  const ids: string[] = []
  const insertar = db.prepare(
    `INSERT INTO preguntas (id, tema_id, enunciado, opciones, correcta, explicacion, referencia, origen, creada)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
  const ahora = Date.now()
  db.exec('BEGIN')
  try {
    listas.forEach((borrador, indice) => {
      const id = crypto.randomUUID()
      insertar.run(
        id,
        temaId,
        borrador.enunciado,
        JSON.stringify(borrador.opciones),
        borrador.correcta,
        borrador.explicacion,
        borrador.referencia,
        origen,
        ahora + indice,
      )
      ids.push(id)
    })
    db.exec('COMMIT')
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
  return { anadidas: ids.length, ids, duplicadas, rechazadas }
}

export function borrarPregunta(db: DatabaseSync, id: string): boolean {
  const resultado = db.prepare('DELETE FROM preguntas WHERE id = ?').run(id)
  return Number(resultado.changes) > 0
}

export function buscarTema(db: DatabaseSync, oposicionNombre: string, temaNombre: string): Tema | null {
  const oposicion = listarOposiciones(db).find((item) => igual(item.nombre, oposicionNombre))
  if (!oposicion) return null
  return listarTemas(db, oposicion.id).find((tema) => igual(tema.nombre, temaNombre)) ?? null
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
  return {
    id: fila.id,
    oposicionId: fila.oposicion_id,
    nombre: fila.nombre,
    preguntas: fila.preguntas,
  }
}

function mapearPregunta(fila: FilaPregunta): Pregunta {
  const opciones = JSON.parse(fila.opciones) as unknown
  if (!Array.isArray(opciones) || opciones.some((opcion) => typeof opcion !== 'string')) {
    throw new Error('Una pregunta guardada está rota.')
  }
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

function nombreOcupado(db: DatabaseSync, nombre: string, salvoId?: string): boolean {
  return listarOposiciones(db).some((oposicion) => oposicion.id !== salvoId && igual(oposicion.nombre, nombre))
}

function igual(a: string, b: string): boolean {
  return a.trim().toLocaleLowerCase('es') === b.trim().toLocaleLowerCase('es')
}
