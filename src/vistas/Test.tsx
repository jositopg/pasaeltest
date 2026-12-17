import { useEffect, useRef, useState } from 'react'
import { elegir, mover, type Sesion } from '../logica.ts'
import { cuenta, letra } from '../modelo.ts'
import { Icono } from './Icono.tsx'

function formatoReloj(segundos: number): string {
  const total = Math.max(0, Math.floor(segundos))
  const horas = Math.floor(total / 3600)
  const minutos = Math.floor((total % 3600) / 60)
  const resto = total % 60
  const mm = String(minutos).padStart(2, '0')
  const ss = String(resto).padStart(2, '0')
  return horas > 0 ? `${horas}:${mm}:${ss}` : `${mm}:${ss}`
}

function esCampoDeTexto(objetivo: EventTarget | null): boolean {
  if (!(objetivo instanceof HTMLElement)) return false
  const etiqueta = objetivo.tagName
  return etiqueta === 'INPUT' || etiqueta === 'TEXTAREA' || etiqueta === 'SELECT' || objetivo.isContentEditable
}

export function TestVista({
  sesion,
  cambiar,
  cerrar,
  abandonar,
}: {
  sesion: Sesion
  cambiar: (sesion: Sesion) => void
  cerrar: () => void
  abandonar: () => void
}) {
  const actual = sesion.preguntas[sesion.indice]
  const elegida = sesion.elegidas[sesion.indice] ?? null
  const revelada = sesion.modo === 'estudio' && sesion.revelada
  const ultima = sesion.indice === sesion.preguntas.length - 1
  const total = sesion.preguntas.length
  const sinResponder = sesion.elegidas.filter((opcion) => opcion === null).length
  const respondidas = total - sinResponder

  const [ahora, setAhora] = useState(() => Date.now())
  const [mapaAbierto, setMapaAbierto] = useState(false)
  const explicacionRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const intervalo = window.setInterval(() => setAhora(Date.now()), 1000)
    return () => window.clearInterval(intervalo)
  }, [])

  useEffect(() => {
    if (!revelada) return
    explicacionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [revelada, sesion.indice])

  useEffect(() => {
    function tecla(evento: KeyboardEvent) {
      if (!actual) return
      if (evento.metaKey || evento.ctrlKey || evento.altKey) return
      if (esCampoDeTexto(evento.target)) return

      const clave = evento.key
      let opcion = -1
      if (/^[1-6]$/.test(clave)) opcion = Number(clave) - 1
      else if (/^[a-f]$/i.test(clave)) opcion = clave.toLowerCase().charCodeAt(0) - 97
      if (opcion >= 0) {
        if (opcion < actual.opciones.length && !revelada) {
          evento.preventDefault()
          cambiar(elegir(sesion, sesion.indice, opcion))
        }
        return
      }

      if (clave === 'ArrowRight') {
        if (ultima) return
        if (sesion.modo === 'estudio' && !revelada) return
        evento.preventDefault()
        cambiar(mover(sesion, sesion.indice + 1))
        return
      }
      if (clave === 'ArrowLeft') {
        if (sesion.modo !== 'examen' || sesion.indice === 0) return
        evento.preventDefault()
        cambiar(mover(sesion, sesion.indice - 1))
        return
      }

      if (clave !== 'Enter') return
      // Enter sobre un botón lo pulsa; sobre una opción, avanza como siempre.
      if (evento.target instanceof HTMLButtonElement) {
        if (!evento.target.classList.contains('opcion')) return
        evento.preventDefault()
      }
      if (sesion.modo === 'estudio') {
        if (!revelada) return
        if (ultima) cerrar()
        else cambiar(mover(sesion, sesion.indice + 1))
        return
      }
      if (ultima) entregar()
      else cambiar(mover(sesion, sesion.indice + 1))
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  })

  function entregar() {
    if (sinResponder > 0 && !confirm(`Quedan ${cuenta(sinResponder, 'pregunta sin responder', 'preguntas sin responder')}. Cuentan en blanco.`)) {
      return
    }
    cerrar()
  }

  function irA(indice: number) {
    cambiar(mover(sesion, indice))
    setMapaAbierto(false)
  }

  if (!actual) return null

  function clase(indice: number): string {
    if (revelada && indice === actual?.correcta) return 'opcion bien'
    if (revelada && indice === elegida) return 'opcion mal'
    if (!revelada && indice === elegida) return 'opcion elegida'
    return 'opcion'
  }

  const transcurrido = formatoReloj((ahora - sesion.inicio) / 1000)

  return (
    <div className="pila test">
      <div className="marca test-cabecera">
        <strong>{sesion.modo === 'examen' ? 'Examen' : 'Práctica'}</strong>
        <span className="test-datos">
          <span className="reloj" aria-label={`Tiempo: ${transcurrido}`}>
            <Icono nombre="reloj" />
            {transcurrido}
          </span>
          <span>
            {sesion.indice + 1} de {total}
          </span>
        </span>
      </div>
      <div className="progreso" aria-hidden="true">
        <span style={{ width: `${((sesion.indice + 1) / total) * 100}%` }} />
      </div>
      {sesion.modo === 'examen' ? (
        <div className="test-mapa">
          <button
            className="boton test-mapa-boton"
            type="button"
            aria-expanded={mapaAbierto}
            aria-controls="test-mapa-rejilla"
            onClick={() => setMapaAbierto((abierto) => !abierto)}
          >
            <span>Preguntas</span>
            <span className="suave">
              {respondidas} respondidas · {sinResponder} en blanco
            </span>
          </button>
          {mapaAbierto ? (
            <div className="test-rejilla" id="test-mapa-rejilla">
              {sesion.preguntas.map((_, indice) => {
                const marcada = sesion.elegidas[indice] !== null && sesion.elegidas[indice] !== undefined
                const clases = ['test-numero']
                if (marcada) clases.push('respondida')
                if (indice === sesion.indice) clases.push('actual')
                return (
                  <button
                    key={indice}
                    type="button"
                    className={clases.join(' ')}
                    aria-current={indice === sesion.indice ? 'step' : undefined}
                    aria-label={`Pregunta ${indice + 1}${marcada ? ', respondida' : ', en blanco'}`}
                    onClick={() => irA(indice)}
                  >
                    {indice + 1}
                  </button>
                )
              })}
            </div>
          ) : null}
        </div>
      ) : null}
      <p className="test-tema">{actual.temaNombre}</p>
      <h1 className="enunciado">{actual.enunciado}</h1>
      <div className="pila">
        {actual.opciones.map((opcion, indice) => (
          <button
            className={clase(indice)}
            type="button"
            key={indice}
            disabled={revelada}
            onClick={() => cambiar(elegir(sesion, sesion.indice, indice))}
          >
            <span className="letra">{letra(indice)}</span>
            <span>{opcion}</span>
          </button>
        ))}
      </div>
      {sesion.modo === 'examen' && elegida !== null ? (
        <p className="suave test-pista">Toca otra vez para dejarla en blanco.</p>
      ) : null}
      {revelada ? (
        <div ref={explicacionRef} className={elegida === actual.correcta ? 'explicacion' : 'explicacion mal'}>
          <p className="explicacion-veredicto">
            <Icono nombre={elegida === actual.correcta ? 'bien' : 'mal'} />
            {elegida === null ? 'No la sabías.' : elegida === actual.correcta ? 'Bien.' : 'Fallo.'}
          </p>
          {actual.explicacion ? <p>{actual.explicacion}</p> : null}
          {actual.referencia ? <p className="suave">{actual.referencia}</p> : null}
        </div>
      ) : null}
      <div className="fila test-acciones">
        {sesion.modo === 'examen' && sesion.indice > 0 ? (
          <button className="boton" type="button" onClick={() => cambiar(mover(sesion, sesion.indice - 1))}>
            Anterior
          </button>
        ) : null}
        {sesion.modo === 'estudio' && !revelada ? (
          <button className="boton" type="button" onClick={() => cambiar({ ...sesion, revelada: true })}>
            No la sé
          </button>
        ) : null}
        {sesion.modo === 'estudio' && revelada && !ultima ? (
          <button className="boton primario" type="button" onClick={() => cambiar(mover(sesion, sesion.indice + 1))}>
            Siguiente
          </button>
        ) : null}
        {sesion.modo === 'estudio' && revelada && ultima ? (
          <button className="boton primario" type="button" onClick={cerrar}>
            Ver nota
          </button>
        ) : null}
        {sesion.modo === 'examen' && !ultima ? (
          <button className="boton primario" type="button" onClick={() => cambiar(mover(sesion, sesion.indice + 1))}>
            Siguiente
          </button>
        ) : null}
        {sesion.modo === 'examen' ? (
          <button className={ultima ? 'boton primario' : 'boton'} type="button" onClick={entregar}>
            Entregar
          </button>
        ) : null}
      </div>
      <button className="boton texto" type="button" onClick={abandonar}>
        Abandonar
      </button>
    </div>
  )
}
