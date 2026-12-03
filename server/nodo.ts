import type { IncomingMessage, ServerResponse } from 'node:http'
import type { App } from './app.ts'

export async function desdeNodo(req: IncomingMessage, app: App): Promise<Response> {
  const trozos: Buffer[] = []
  for await (const trozo of req) trozos.push(trozo as Buffer)
  const cuerpo = Buffer.concat(trozos)
  const host = req.headers.host ?? 'localhost'
  const url = new URL(req.url ?? '/', `http://${host}`)
  const metodo = req.method ?? 'GET'
  const headers = new Headers()
  for (const [clave, valor] of Object.entries(req.headers)) {
    if (valor === undefined) continue
    headers.set(clave, Array.isArray(valor) ? valor.join(', ') : valor)
  }
  return app.fetch(
    new Request(url, {
      method: metodo,
      headers,
      body: metodo === 'GET' || metodo === 'HEAD' ? undefined : cuerpo,
    }),
  )
}

export async function escribir(res: ServerResponse, respuesta: Response): Promise<void> {
  res.statusCode = respuesta.status
  respuesta.headers.forEach((valor, clave) => {
    if (clave === 'content-encoding' || clave === 'transfer-encoding') return
    res.setHeader(clave, valor)
  })
  res.end(Buffer.from(await respuesta.arrayBuffer()))
}
