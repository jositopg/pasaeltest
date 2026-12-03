import type { IncomingMessage, ServerResponse } from 'node:http'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { crearApp, type App } from './server/app.ts'
import { baseLocal } from './server/local.ts'
import { desdeNodo, escribir } from './server/nodo.ts'

function apiOposicion(): Plugin {
  return {
    name: 'api-oposicion',
    configureServer(server) {
      montar(server.middlewares, appDe(server.config.mode, server.config.root))
    },
    configurePreviewServer(server) {
      montar(server.middlewares, appDe(server.config.mode, server.config.root))
    },
  }
}

function appDe(mode: string, root: string): App {
  const env = loadEnv(mode, root, '')
  const url = process.env.DATABASE_URL || env.DATABASE_URL || ''
  const clave = process.env.CLAVE_CREADOR || env.CLAVE_CREADOR || ''
  const firma = `${url}\0${clave}`
  const globalApp = globalThis as typeof globalThis & { __oposicion?: { firma: string; app: App } }
  if (globalApp.__oposicion?.firma === firma) return globalApp.__oposicion.app
  void globalApp.__oposicion?.app.close()
  const { base, donde } = baseLocal(url || undefined, root)
  console.log(`Banco de preguntas: ${donde}`)
  const app = crearApp({ base, clave })
  globalApp.__oposicion = { firma, app }
  return app
}

function montar(middlewares: { use: (fn: (req: IncomingMessage, res: ServerResponse, next: () => void) => void) => void }, app: App) {
  middlewares.use((req, res, next) => {
    const ruta = (req.url ?? '').split('?')[0] ?? ''
    if (!ruta.startsWith('/api') && !ruta.startsWith('/acceso')) {
      next()
      return
    }
    void desdeNodo(req, app)
      .then((respuesta) => escribir(res, respuesta))
      .catch((error: unknown) => {
        console.error(error)
        if (!res.headersSent) {
          res.statusCode = 500
          res.setHeader('content-type', 'application/json; charset=utf-8')
          res.end(JSON.stringify({ error: 'Error interno.' }))
        }
      })
  })
}

export default defineConfig({
  plugins: [react(), apiOposicion()],
})
