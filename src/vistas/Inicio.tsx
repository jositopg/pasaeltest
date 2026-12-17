import { useEffect, useState } from 'react'
import { pedir } from '../api.ts'
import { cuenta, textoReglas, type Oposicion } from '../modelo.ts'
import type { Sesion } from '../logica.ts'
import { Icono } from './Icono.tsx'
import { mensaje } from './Marca.tsx'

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
      <section className="portada">
        <p className="portada-etiqueta">Tests de oposición · gratis y sin registro</p>
        <p className="portada-titulo">
          Practica, examínate y <span className="subrayado">pasa el test</span>
        </p>
        <ul className="portada-puntos">
          <li>
            <Icono nombre="libro" />
            Por temas
          </li>
          <li>
            <Icono nombre="diana" />
            Penalización real
          </li>
          <li>
            <Icono nombre="repaso" />
            Repaso de fallos
          </li>
        </ul>
      </section>
      {sesion ? (
        <a className="aviso aviso-accion" href="#/test">
          <span>
            <strong>Tienes un test a medias.</strong> Sigue donde lo dejaste.
          </span>
          <span className="enlace">
            Seguir <Icono nombre="flecha" />
          </span>
        </a>
      ) : null}
      <h1>Elige oposición</h1>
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
          <a className="tarjeta bloque tarjeta-oposicion" key={oposicion.id} href={`#/o/${oposicion.id}`}>
            <span className="tarjeta-cabeza">
              <strong>{oposicion.nombre}</strong>
              <Icono nombre="flecha" className="tarjeta-flecha" />
            </span>
            <span className="pildoras">
              <span className="pildora">{cuenta(oposicion.temas, 'tema', 'temas')}</span>
              <span className="pildora">{cuenta(oposicion.preguntas, 'pregunta', 'preguntas')}</span>
            </span>
            <p className="suave">{textoReglas(oposicion)}</p>
          </a>
        ))}
      </div>
      {creador && oposiciones && oposiciones.length > 0 ? (
        <p>
          <a className="boton secundario" href="#/nueva">
            <Icono nombre="mas" />
            Nueva oposición
          </a>
        </p>
      ) : null}
    </>
  )
}
