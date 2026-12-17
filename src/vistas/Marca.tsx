import type { ReactNode } from 'react'

/** Miga de pan encima del título: enlace para volver. La marca vive en la cabecera de la app. */
export function Marca({ accion }: { accion?: ReactNode }) {
  if (!accion) return null
  return <div className="marca">{accion}</div>
}

export function mensaje(error: unknown): string {
  return error instanceof Error ? error.message : 'No se ha podido completar.'
}
