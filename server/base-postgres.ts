import postgres from 'postgres'
import type { Base } from './base.ts'

type Sql = postgres.Sql | postgres.TransactionSql

/**
 * Conexión a Supabase. Con el «transaction pooler» (puerto 6543) no hay sentencias
 * preparadas, por eso prepare: false. En Vercel cada instancia usa una sola conexión.
 */
export function basePostgres(url: string): Base {
  const sql = postgres(url, { prepare: false, max: 1, idle_timeout: 20, connect_timeout: 10, onnotice: () => {} })
  return envolver(sql, sql, async () => {
    await sql.end({ timeout: 5 })
  })
}

/** raiz es null dentro de una transacción: no se anidan. */
function envolver(sql: Sql, raiz: postgres.Sql | null, cerrar: () => Promise<void>): Base {
  const consulta = (texto: string, parametros: unknown[] = []) =>
    sql.unsafe(texto, parametros as postgres.ParameterOrJSON<never>[])
  return {
    async todas<T>(texto: string, parametros?: unknown[]) {
      return [...(await consulta(texto, parametros))] as T[]
    },
    async una<T>(texto: string, parametros?: unknown[]) {
      return (await consulta(texto, parametros))[0] as T | undefined
    },
    async ejecutar(texto, parametros) {
      return (await consulta(texto, parametros)).count
    },
    async guion(texto) {
      await sql.unsafe(texto)
    },
    async transaccion<T>(trabajo: (base: Base) => Promise<T>) {
      if (!raiz) return trabajo(envolver(sql, null, cerrar))
      return (await raiz.begin((tx) => trabajo(envolver(tx, null, async () => {})))) as T
    },
    cerrar,
  }
}
