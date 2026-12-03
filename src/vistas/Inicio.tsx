import { useEffect, useState } from 'react'
import { pedir } from '../api.ts'
import { cuenta, textoReglas, type Oposicion } from '../modelo.ts'
import type { Sesion } from '../logica.ts'
import { Marca, mensaje } from './Marca.tsx'

type Resumen = Oposicion & { temas: number; preguntas: number }

export function Inicio({ sesion, creador }: { sesion: Sesion | null; creador: boolean }) {
  const [oposiciones, setOposiciones] = useState<Resumen[] | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let vivo = true
    pedir<Resumen[]>('/api/oposiciones')
      .then((datos) => {
        if (vivo) setOposiciones(datos)
      })
      .catch((fallo: unknown) => {
        if (vivo) setError(mensaje(fallo))
      })
    return () => {
      vivo = false
    }
  }, [])

  return (
    <>
      <Marca />
      <h1>Elige oposición</h1>
      {sesion ? (
        <p className="aviso">
          Tienes un test a medias.{' '}
          <a className="enlace" href="#/test">
            Seguir
          </a>
        </p>
      ) : null}
      {error ? <p className="error">{error}</p> : null}
      {oposiciones === null && !error ? <p className="suave">Cargando…</p> : null}
      {oposiciones && oposiciones.length === 0 ? (
        <div className="pila">
          <p>Todavía no hay ninguna. El creador da de alta la oposición y los temas. Quien tenga esta app añade preguntas y se examina.</p>
          {creador ? (
            <a className="boton primario ancho" href="#/nueva">
              Nueva oposición
            </a>
          ) : (
            <p className="suave">Si eres el creador, entra con tu clave para dar de alta la primera.</p>
          )}
        </div>
      ) : null}
      <div className="lista">
        {oposiciones?.map((oposicion) => (
          <a className="tarjeta bloque" key={oposicion.id} href={`#/o/${oposicion.id}`}>
            <strong>{oposicion.nombre}</strong>
            <p className="suave">
              {cuenta(oposicion.temas, 'tema', 'temas')} · {cuenta(oposicion.preguntas, 'pregunta', 'preguntas')}
            </p>
            <p>{textoReglas(oposicion)}</p>
          </a>
        ))}
      </div>
      {creador && oposiciones && oposiciones.length > 0 ? (
        <p>
          <a className="enlace" href="#/nueva">
            Nueva oposición
          </a>
        </p>
      ) : null}
    </>
  )
}
