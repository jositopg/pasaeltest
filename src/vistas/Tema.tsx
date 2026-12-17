import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { pedir } from '../api.ts'
import { crearSesion, estaFallada, type EstadoPregunta, type Sesion } from '../logica.ts'
import { cuenta, LIMITES, letra, type Oposicion, type Pregunta, type Tema } from '../modelo.ts'
import { instruccionModelo, leerPegado } from '../pegar.ts'
import { Icono } from './Icono.tsx'
import { Marca, mensaje } from './Marca.tsx'

type Detalle = Omit<Tema, 'preguntas'> & { oposicion: Oposicion; preguntas: Pregunta[] }
type Alta = { anadidas: number; duplicadas: number; rechazadas: { enunciado: string; motivo: string }[] }

export function TemaVista({
  id,
  clave,
  creador,
  estados,
  arrancar,
}: {
  id: string
  clave: string
  creador: boolean
  estados: readonly EstadoPregunta[]
  arrancar: (sesion: Sesion) => void
}) {
  const [datos, setDatos] = useState<Detalle | null>(null)
  const [error, setError] = useState('')
  const [modo, setModo] = useState<'pegar' | 'una'>('pegar')

  function recargar() {
    return pedir<Detalle>(`/api/temas/${id}`).then(setDatos)
  }

  useEffect(() => {
    let vivo = true
    pedir<Detalle>(`/api/temas/${id}`)
      .then((siguiente) => {
        if (vivo) setDatos(siguiente)
      })
      .catch((fallo: unknown) => {
        if (vivo) setError(mensaje(fallo))
      })
    return () => {
      vivo = false
    }
  }, [id])

  const mapa = useMemo(() => new Map(estados.map((estado) => [estado.preguntaId, estado])), [estados])
  const falladas = datos ? datos.preguntas.filter((pregunta) => estaFallada(mapa.get(pregunta.id))).length : 0

  function practicar(soloFalladas: boolean) {
    if (!datos) return
    const sesion = crearSesion(datos.preguntas, {
      modo: 'estudio',
      filtro: soloFalladas ? 'falladas' : 'todas',
      oposicionId: datos.oposicionId,
      oposicionNombre: datos.oposicion.nombre,
      malasPorBuena: datos.oposicion.malasPorBuena,
      oficial: null,
      temaIds: [id],
      cantidad: soloFalladas ? 50 : 10,
      ahora: Date.now(),
      estados,
    })
    if (sesion) arrancar(sesion)
  }

  async function quitar(preguntaId: string) {
    if (!confirm('¿Quitas esta pregunta del banco?')) return
    setError('')
    try {
      await pedir(`/api/preguntas/${preguntaId}`, { method: 'DELETE', clave })
      await recargar()
    } catch (fallo) {
      setError(mensaje(fallo))
    }
  }

  return (
    <>
      <Marca
        accion={
          datos ? (
            <a href={`#/o/${datos.oposicionId}`}>
              <Icono nombre="volver" />
              {datos.oposicion.nombre}
            </a>
          ) : (
            <a href="#/">
              <Icono nombre="volver" />
              Volver
            </a>
          )
        }
      />
      {datos === null && !error ? <p className="suave">Cargando…</p> : null}
      {datos ? (
        <>
          <h1>{datos.nombre}</h1>
          <p className="suave">{cuenta(datos.preguntas.length, 'pregunta', 'preguntas')} en el banco.</p>
          {datos.preguntas.length > 0 ? (
            <div className="fila">
              <button className="boton primario" type="button" onClick={() => practicar(false)}>
                Practicar este tema
              </button>
              {falladas > 0 ? (
                <button className="boton" type="button" onClick={() => practicar(true)}>
                  Repasar {cuenta(falladas, 'fallada', 'falladas')}
                </button>
              ) : null}
            </div>
          ) : null}

          <h2 className="seccion">Añadir preguntas</h2>
          <p className="suave">
            Lo que añades lo ve todo el mundo. Sin datos personales ni textos protegidos de academias.{' '}
            <a className="enlace" href="#/legal/aviso">
              Condiciones
            </a>
          </p>
          <div className="chips">
            <button className={modo === 'pegar' ? 'chip on' : 'chip'} type="button" onClick={() => setModo('pegar')}>
              Pegar texto
            </button>
            <button className={modo === 'una' ? 'chip on' : 'chip'} type="button" onClick={() => setModo('una')}>
              Una a una
            </button>
          </div>
          {modo === 'pegar' ? (
            <PegarPreguntas temaId={id} tema={datos.nombre} numOpciones={datos.oposicion.numOpciones} alGuardar={() => void recargar()} />
          ) : (
            <UnaPregunta temaId={id} numOpciones={datos.oposicion.numOpciones} alGuardar={() => void recargar()} />
          )}

          {datos.preguntas.length > 0 ? (
            <details className="banco">
              <summary>Ver {cuenta(datos.preguntas.length, 'pregunta', 'preguntas')} del tema</summary>
              <div className="lista">
                {datos.preguntas.map((pregunta) => (
                  <article className="tarjeta" key={pregunta.id}>
                    <p>{pregunta.enunciado}</p>
                    <p className="bien-texto">
                      {letra(pregunta.correcta)}) {pregunta.opciones[pregunta.correcta]}
                    </p>
                    {creador ? (
                      <button className="boton texto peligro" type="button" onClick={() => void quitar(pregunta.id)}>
                        Quitar
                      </button>
                    ) : null}
                  </article>
                ))}
              </div>
            </details>
          ) : null}

          {creador ? <GestionTema datos={datos} clave={clave} alGuardar={() => void recargar()} alError={setError} /> : null}
        </>
      ) : null}
      {error ? <p className="error">{error}</p> : null}
    </>
  )
}

const EJEMPLO = `1. ¿En qué año se aprobó la Constitución?
a) 1977
b) 1978 *
c) 1979
d) 1980
Explicación: Se ratificó en referéndum el 6 de diciembre de 1978.
Referencia: CE

2. Siguiente pregunta…`

function PegarPreguntas({
  temaId,
  tema,
  numOpciones,
  alGuardar,
}: {
  temaId: string
  tema: string
  numOpciones: number
  alGuardar: () => void
}) {
  const [texto, setTexto] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [aviso, setAviso] = useState('')
  const [error, setError] = useState('')
  const leido = useMemo(() => leerPegado(texto, numOpciones), [texto, numOpciones])
  const demasiadas = leido.validas.length > LIMITES.pegadoMax

  async function guardar() {
    setOcupado(true)
    setError('')
    setAviso('')
    try {
      const alta = await pedir<Alta>(`/api/temas/${temaId}/preguntas`, { cuerpo: { preguntas: leido.validas } })
      const partes = [`${alta.anadidas === 1 ? 'Guardada 1 pregunta' : `Guardadas ${alta.anadidas} preguntas`}.`]
      if (alta.duplicadas > 0) partes.push(`${cuenta(alta.duplicadas, 'ya estaba', 'ya estaban')} en el tema.`)
      setAviso(partes.join(' '))
      setTexto(leido.fallos.length > 0 ? texto : '')
      alGuardar()
    } catch (fallo) {
      setError(mensaje(fallo))
    } finally {
      setOcupado(false)
    }
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(instruccionModelo(numOpciones, tema))
      setAviso('Copiado. Pégalo en ChatGPT, Claude o el que uses, añade el temario al final y pega aquí lo que te devuelva.')
    } catch {
      setAviso('No he podido copiar. Pide al modelo el formato del ejemplo.')
    }
  }

  return (
    <div className="pila">
      <p className="suave">
        Pega preguntas de un PDF, de un examen oficial o de una IA. Marca la correcta con <code>*</code> al final, añade «Respuesta: b»
        debajo o pon la plantilla de soluciones al final (<code>Soluciones: 1-b 2-c…</code>).
      </p>
      <textarea
        value={texto}
        onChange={(evento) => {
          setTexto(evento.target.value)
          setAviso('')
        }}
        placeholder={EJEMPLO}
        aria-label="Preguntas pegadas"
      />
      {texto.trim() ? (
        <div className="tarjeta pila">
          <p>
            <strong>{cuenta(leido.validas.length, 'pregunta lista', 'preguntas listas')}</strong> para guardar
            {leido.fallos.length > 0 ? `, ${cuenta(leido.fallos.length, 'con un problema', 'con problemas')}` : ''}.
          </p>
          {leido.fallos.slice(0, 8).map((fallo) => (
            <p className="error" key={`${fallo.numero}-${fallo.enunciado}`}>
              Pregunta {fallo.numero}
              {fallo.enunciado ? ` («${fallo.enunciado}»)` : ''}: {fallo.motivo}
            </p>
          ))}
          {leido.fallos.length > 8 ? <p className="suave">Y {leido.fallos.length - 8} más.</p> : null}
          {leido.validas[0] ? (
            <details>
              <summary>Ver cómo queda la primera</summary>
              <p>{leido.validas[0].enunciado}</p>
              {leido.validas[0].opciones.map((opcion, indice) => (
                <p key={indice} className={indice === leido.validas[0]?.correcta ? 'bien-texto' : ''}>
                  {letra(indice)}) {opcion}
                </p>
              ))}
            </details>
          ) : null}
          {demasiadas ? <p className="error">Como máximo {LIMITES.pegadoMax} de una vez. Pega el resto después.</p> : null}
        </div>
      ) : null}
      {aviso ? <p className="aviso">{aviso}</p> : null}
      {error ? <p className="error">{error}</p> : null}
      <button
        className="boton primario ancho"
        type="button"
        disabled={ocupado || leido.validas.length === 0 || demasiadas}
        onClick={() => void guardar()}
      >
        {leido.validas.length > 0 ? `Guardar ${cuenta(leido.validas.length, 'pregunta', 'preguntas')}` : 'Guardar'}
      </button>
      <button className="boton ancho" type="button" onClick={() => void copiar()}>
        Copiar instrucción para una IA
      </button>
    </div>
  )
}

function UnaPregunta({ temaId, numOpciones, alGuardar }: { temaId: string; numOpciones: number; alGuardar: () => void }) {
  const vacias = () => Array.from({ length: numOpciones }, () => '')
  const [enunciado, setEnunciado] = useState('')
  const [opciones, setOpciones] = useState<string[]>(vacias)
  const [correcta, setCorrecta] = useState(0)
  const [explicacion, setExplicacion] = useState('')
  const [referencia, setReferencia] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [aviso, setAviso] = useState('')
  const [error, setError] = useState('')

  async function anadir(evento: FormEvent) {
    evento.preventDefault()
    setOcupado(true)
    setError('')
    setAviso('')
    try {
      await pedir('/api/preguntas', { cuerpo: { temaId, enunciado, opciones, correcta, explicacion, referencia } })
      setEnunciado('')
      setOpciones(vacias())
      setCorrecta(0)
      setExplicacion('')
      setAviso('Pregunta guardada.')
      alGuardar()
    } catch (fallo) {
      setError(mensaje(fallo))
    } finally {
      setOcupado(false)
    }
  }

  return (
    <form className="pila" onSubmit={(evento) => void anadir(evento)}>
      <label className="campo">
        <span>Enunciado</span>
        <textarea className="baja" value={enunciado} onChange={(evento) => setEnunciado(evento.target.value)} required />
      </label>
      <fieldset className="pila">
        <legend>Opciones. Marca la correcta.</legend>
        {opciones.map((opcion, indice) => (
          <div className="opcion-editar" key={indice}>
            <input
              type="radio"
              name="correcta"
              checked={correcta === indice}
              onChange={() => setCorrecta(indice)}
              aria-label={`La correcta es la ${letra(indice)}`}
            />
            <input
              value={opcion}
              onChange={(evento) => setOpciones((actuales) => actuales.map((item, i) => (i === indice ? evento.target.value : item)))}
              aria-label={`Opción ${letra(indice)}`}
              placeholder={letra(indice)}
              required
            />
          </div>
        ))}
      </fieldset>
      <label className="campo">
        <span>Explicación, si la sabes</span>
        <textarea className="baja" value={explicacion} onChange={(evento) => setExplicacion(evento.target.value)} />
      </label>
      <label className="campo">
        <span>Referencia</span>
        <input value={referencia} onChange={(evento) => setReferencia(evento.target.value)} placeholder="Artículo, ley, tema…" />
      </label>
      {aviso ? <p className="aviso">{aviso}</p> : null}
      {error ? <p className="error">{error}</p> : null}
      <button className="boton primario ancho" type="submit" disabled={ocupado}>
        Guardar pregunta
      </button>
    </form>
  )
}

function GestionTema({
  datos,
  clave,
  alGuardar,
  alError,
}: {
  datos: Detalle
  clave: string
  alGuardar: () => void
  alError: (texto: string) => void
}) {
  const [nombre, setNombre] = useState(datos.nombre)

  async function renombrar(evento: FormEvent) {
    evento.preventDefault()
    alError('')
    try {
      await pedir(`/api/temas/${datos.id}`, { method: 'PATCH', clave, cuerpo: { nombre } })
      alGuardar()
    } catch (fallo) {
      alError(mensaje(fallo))
    }
  }

  async function borrar() {
    if (!confirm(`¿Borras el tema «${datos.nombre}» y sus preguntas?`)) return
    try {
      await pedir(`/api/temas/${datos.id}`, { method: 'DELETE', clave })
      window.location.hash = `#/o/${datos.oposicionId}`
    } catch (fallo) {
      alError(mensaje(fallo))
    }
  }

  return (
    <details>
      <summary>Cambiar o borrar el tema</summary>
      <form className="pila" onSubmit={(evento) => void renombrar(evento)}>
        <label className="campo">
          <span>Nombre del tema</span>
          <input value={nombre} onChange={(evento) => setNombre(evento.target.value)} required />
        </label>
        <button className="boton ancho" type="submit">
          Renombrar
        </button>
        <button className="boton texto peligro" type="button" onClick={() => void borrar()}>
          Borrar tema
        </button>
      </form>
    </details>
  )
}
