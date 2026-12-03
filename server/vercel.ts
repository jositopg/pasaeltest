import type { IncomingMessage, ServerResponse } from 'node:http'
import { crearApp } from './app.ts'
import { basePostgres } from './base-postgres.ts'
import { desdeNodo, escribir } from './nodo.ts'

// Una app por instancia de la función: la conexión se reutiliza entre peticiones.
const url = process.env.DATABASE_URL
const app = url
  ? crearApp({ base: basePostgres(url), clave: process.env.CLAVE_CREADOR || '' })
  : null

export default async function manejar(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (!app) {
    res.statusCode = 503
    res.setHeader('content-type', 'application/json; charset=utf-8')
    res.end(JSON.stringify({ error: 'Falta DATABASE_URL en Vercel.' }))
    return
  }
  try {
    await escribir(res, await desdeNodo(req, app))
  } catch (error) {
    console.error(error)
    if (!res.headersSent) {
      res.statusCode = 500
      res.setHeader('content-type', 'application/json; charset=utf-8')
      res.end(JSON.stringify({ error: 'Error interno.' }))
    }
  }
}
