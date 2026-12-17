import { formatoFecha, formatoNota, netosDelIntento, type Intento } from '../logica.ts'
import { cuenta, letra, textoMalas } from '../modelo.ts'
import { Icono } from './Icono.tsx'
import { Marca } from './Marca.tsx'

export function Notas({ intentos, id }: { intentos: readonly Intento[]; id?: string }) {
  const intento = id ? intentos.find((item) => item.id === id) : null
  if (id) {
    if (!intento) {
      return (
        <>
          <Marca
        accion={
          <a href="#/notas">
            <Icono nombre="volver" />
            Notas
          </a>
        }
      />
          <h1>No encuentro esa nota</h1>
          <p className="suave">Las notas de este aparato no se comparten.</p>
        </>
      )
    }
    return <Detalle intento={intento} />
  }

  return (
    <>
      <h1>Notas</h1>
      <p className="suave">Se quedan en este navegador. Otro aparato no las ve.</p>
      {intentos.length === 0 ? <p>Todavía no hay ninguna.</p> : null}
      <div className="lista">
        {intentos.map((item) => (
          <a className="tarjeta linea-dato" key={item.id} href={`#/notas/${item.id}`}>
            <span>
              <strong>{item.oposicionNombre || 'Oposición'}</strong>
              <span className="suave">
                {' '}
                · {item.modo === 'examen' ? 'Examen' : 'Práctica'} · {formatoFecha(item.fecha)}
              </span>
            </span>
            <span className="nota nota-pastilla">{formatoNota(item.nota)}</span>
          </a>
        ))}
      </div>
    </>
  )
}

function Detalle({ intento }: { intento: Intento }) {
  const corto = intento.oficial !== null && intento.total < intento.oficial
  return (
    <>
      <Marca
        accion={
          <a href="#/notas">
            <Icono nombre="volver" />
            Notas
          </a>
        }
      />
      <p className="etiqueta">Tu nota</p>
      <h1 className="nota-grande">{formatoNota(intento.nota)}</h1>
      <p className="suave">
        {intento.oposicionNombre} · {intento.modo === 'examen' ? 'Examen' : 'Práctica'} · {formatoFecha(intento.fecha)}
      </p>
      <div className="tarjeta pila">
        <p>
          {cuenta(intento.aciertos, 'acierto', 'aciertos')}, {cuenta(intento.fallos, 'fallo', 'fallos')},{' '}
          {cuenta(intento.blancos, 'en blanco', 'en blanco')}.
        </p>
        <p>
          {formatoNota(netosDelIntento(intento))} netos sobre {intento.total}. {textoMalas(intento.malasPorBuena)} En blanco no resta.
        </p>
        {corto ? (
          <p className="suave">
            El examen de esta oposición es de {cuenta(intento.oficial ?? 0, 'pregunta', 'preguntas')}. En el banco había {intento.total}.
          </p>
        ) : null}
      </div>
      <div className="lista">
        {intento.respuestas.map((respuesta, indice) => (
          <article
            className={`tarjeta respuesta ${respuesta.acierto ? 'respuesta-bien' : respuesta.acierto === false ? 'respuesta-mal' : 'respuesta-blanco'}`}
            key={`${respuesta.preguntaId}-${indice}`}
          >
            <p className="suave">{respuesta.temaNombre}</p>
            <p className="respuesta-enunciado">{respuesta.enunciado}</p>
            <p className={respuesta.acierto ? 'bien-texto' : respuesta.acierto === false ? 'error' : 'suave'}>
              {respuesta.acierto === null
                ? 'En blanco'
                : respuesta.acierto
                  ? 'Bien'
                  : respuesta.elegida === null
                    ? `No la sabías. La correcta es la ${letra(respuesta.correcta)}.`
                    : `Elegiste la ${letra(respuesta.elegida)}. La correcta es la ${letra(respuesta.correcta)}.`}
            </p>
            {respuesta.acierto === null ? <p>La correcta es la {letra(respuesta.correcta)}.</p> : null}
            <p>{respuesta.opciones[respuesta.correcta]}</p>
            {respuesta.explicacion ? <p className="suave">{respuesta.explicacion}</p> : null}
            {respuesta.referencia ? <p className="suave">{respuesta.referencia}</p> : null}
          </article>
        ))}
      </div>
    </>
  )
}
