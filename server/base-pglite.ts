import { mkdirSync } from 'node:fs'
import { PGlite, type Transaction } from '@electric-sql/pglite'
import type { Base } from './base.ts'

/** Postgres dentro de Node, para desarrollar y probar sin Supabase. Sin carpeta, vive en memoria. */
export function basePglite(carpeta?: string): Base {
  if (carpeta) mkdirSync(carpeta, { recursive: true })
  const db = new PGlite(carpeta)
  return envolver(db, () => db.close())
}

function envolver(db: PGlite | Transaction, cerrar: () => Promise<void>): Base {
  return {
    async todas<T>(texto: string, parametros: unknown[] = []) {
      return (await db.query<T>(texto, parametros)).rows
    },
    async una<T>(texto: string, parametros: unknown[] = []) {
      return (await db.query<T>(texto, parametros)).rows[0]
    },
    async ejecutar(texto, parametros = []) {
      return (await db.query(texto, parametros)).affectedRows ?? 0
    },
    async guion(texto) {
      await db.exec(texto)
    },
    async transaccion<T>(trabajo: (base: Base) => Promise<T>) {
      if (!('transaction' in db)) return trabajo(envolver(db, cerrar))
      return db.transaction((tx) => trabajo(envolver(tx, async () => {})))
    },
    cerrar,
  }
}
