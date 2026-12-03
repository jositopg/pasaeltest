import type { ReactNode } from 'react'

export function Marca({ accion }: { accion?: ReactNode }) {
  return (
    <div className="marca">
      <a href="#/">
        <strong>Pasa el test</strong>
      </a>
      {accion ?? <span>Tests</span>}
    </div>
  )
}

export function mensaje(error: unknown): string {
  return error instanceof Error ? error.message : 'No se ha podido completar.'
}
