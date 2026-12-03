/**
 * Lo mínimo que la app necesita de una base Postgres. Hay dos implementaciones:
 * base-postgres.ts (Supabase, en producción) y base-pglite.ts (en local y en los tests).
 * Los parámetros van como $1, $2…
 */
export type Base = {
  todas<T>(sql: string, parametros?: unknown[]): Promise<T[]>
  una<T>(sql: string, parametros?: unknown[]): Promise<T | undefined>
  /** Devuelve cuántas filas ha cambiado. */
  ejecutar(sql: string, parametros?: unknown[]): Promise<number>
  /** Varias sentencias seguidas, sin parámetros. */
  guion(sql: string): Promise<void>
  transaccion<T>(trabajo: (base: Base) => Promise<T>): Promise<T>
  cerrar(): Promise<void>
}
