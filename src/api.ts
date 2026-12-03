export class ErrorApi extends Error {
  estado: number

  constructor(mensaje: string, estado: number) {
    super(mensaje)
    this.estado = estado
  }
}

export async function pedir<T>(
  ruta: string,
  opciones: { method?: string; cuerpo?: unknown; clave?: string } = {},
): Promise<T> {
  const headers = new Headers()
  if (opciones.cuerpo !== undefined) headers.set('content-type', 'application/json')
  if (opciones.clave) headers.set('x-clave', opciones.clave)
  const respuesta = await fetch(ruta, {
    method: opciones.method ?? (opciones.cuerpo !== undefined ? 'POST' : 'GET'),
    headers,
    body: opciones.cuerpo !== undefined ? JSON.stringify(opciones.cuerpo) : undefined,
  })
  const texto = await respuesta.text()
  const datos = texto ? (JSON.parse(texto) as T & { error?: string }) : ({} as T & { error?: string })
  if (!respuesta.ok) throw new ErrorApi(datos.error || 'No se ha podido completar.', respuesta.status)
  return datos
}
