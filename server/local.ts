import { resolve } from 'node:path'
import type { Base } from './base.ts'
import { basePglite } from './base-pglite.ts'
import { basePostgres } from './base-postgres.ts'

/** Con DATABASE_URL usa esa base (Supabase). Sin ella, un Postgres local en data/pglite. */
export function baseLocal(url: string | undefined, raiz = process.cwd()): { base: Base; donde: string } {
  if (url) return { base: basePostgres(url), donde: 'la base de DATABASE_URL' }
  const carpeta = resolve(raiz, 'data/pglite')
  return { base: basePglite(carpeta), donde: carpeta }
}
