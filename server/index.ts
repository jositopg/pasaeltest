import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize, resolve } from 'node:path'
import { crearApp } from './app.ts'
import { CABECERAS_SEGURIDAD } from './cabeceras.ts'
import { cargarEnv } from './env.ts'
import { desdeNodo, escribir } from './nodo.ts'
import { baseLocal } from './local.ts'

cargarEnv()

const dist = resolve('dist')
const { base, donde } = baseLocal(process.env.DATABASE_URL)
const app = crearApp({ base, clave: process.env.CLAVE_CREADOR || '' })
console.log(`Banco de preguntas: ${donde}`)
const puerto = Number(process.env.PORT) || 4173

const tipos: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
}

const servidor = createServer((req, res) => {
  void atender(req, res).catch((error: unknown) => {
    console.error(error)
    if (!res.headersSent) {
      res.statusCode = 500
      res.end('Error interno.')
    }
  })
})

async function atender(req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse) {
  const ruta = (req.url ?? '/').split('?')[0] || '/'
  for (const [nombre, valor] of Object.entries(CABECERAS_SEGURIDAD)) res.setHeader(nombre, valor)
  if (ruta.startsWith('/api') || ruta.startsWith('/acceso')) {
    await escribir(res, await desdeNodo(req, app))
    return
  }
  const relativa = normalize(ruta).replace(/^(\.\.[/\\])+/, '')
  const archivo = join(dist, relativa === '/' ? 'index.html' : relativa)
  const seguro = archivo.startsWith(dist)
  const cuerpo = seguro ? await readFile(archivo).catch(() => null) : null
  const final = cuerpo ?? (await readFile(join(dist, 'index.html')).catch(() => null))
  if (!final) {
    res.statusCode = 404
    res.end('Falta la build. Ejecuta npm run build.')
    return
  }
  const extension = extname(cuerpo ? archivo : 'index.html')
  res.setHeader('content-type', tipos[extension] ?? 'application/octet-stream')
  res.end(final)
}

servidor.listen(puerto, () => {
  console.log(`Oposición en http://localhost:${puerto}`)
})
