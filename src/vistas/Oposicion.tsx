import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { pedir } from '../api.ts'
import { crearSesion, estaFallada, type EstadoPregunta, type Filtro, type Modo, type Sesion } from '../logica.ts'
import { cuenta, textoReglas, type Oposicion, type Pregunta, type Tema } from '../modelo.ts'
import { Icono } from './Icono.tsx'
import { Marca, mensaje } from './Marca.tsx'

type Detalle = Oposicion & { preguntas: number; temas: Tema[] }

export function OposicionVista({
  id,
  clave,
  creador,
  estados,
  arrancar,
  ir,
}: {
  id: string
  clave: string
  creador: boolean
  estados: readonly EstadoPregunta[]
  arrancar: (sesion: Sesion) => void
  ir: (destino: string) => void
}) {
  const [datos, setDatos] = useState<Detalle | null>(null)
  const [banco, setBanco] = useState<Pregunta[] | null>(null)
  const [error, setError] = useState('')
  const [tema, setTema] = useState('')
  const [ocupado, setOcupado] = useState(false)

  function recargar() {
    return pedir<Detalle>(`/api/oposiciones/${id}`)
      .then(setDatos)
      .catch((fallo: unknown) => setError(mensaje(fallo)))
  }

  useEffect(() => {
    let vivo = true
    Promise.all([pedir<Detalle>(`/api/oposiciones/${id}`), pedir<Pregunta[]>(`/api/oposiciones/${id}/preguntas`)])
      .then(([siguiente, preguntas]) => {
        if (!vivo) return
        setDatos(siguiente)
        setBanco(preguntas)
      })
      .catch((fallo: unknown) => {
        if (vivo) setError(mensaje(fallo))
      })
    return () => {
      vivo = false
    }
  }, [id])

  const mapa = useMemo(() => new Map(estados.map((estado) => [estado.preguntaId, estado])), [estados])
  const resumen = useMemo(() => {
    const porTema = new Map<string, number>()
    let vistas = 0
    let falladas = 0
    for (const pregunta of banco ?? []) {
      const estado = mapa.get(pregunta.id)
      if (estado && estado.vistas > 0) vistas += 1
      if (estaFallada(estado)) {
        falladas += 1
        porTema.set(pregunta.temaId, (porTema.get(pregunta.temaId) ?? 0) + 1)
      }
    }
    return { vistas, falladas, porTema }
  }, [banco, mapa])

  function empezar(modo: Modo, filtro: Filtro, cantidad: number) {
    if (!datos || !banco) return
    setError('')
    const sesion = crearSesion(banco, {
      modo,
      filtro,
      oposicionId: datos.id,
      oposicionNombre: datos.nombre,
      malasPorBuena: datos.malasPorBuena,
      oficial: modo === 'examen' ? datos.preguntasExamen : null,
      temaIds: datos.temas.map((item) => item.id),
      cantidad,
      ahora: Date.now(),
      estados,
    })
    if (!sesion) {
      setError(filtro === 'falladas' ? 'No tienes fallos pendientes.' : 'Todavía no hay preguntas.')
      return
    }
    arrancar(sesion)
  }

  async function crearTema(evento: FormEvent) {
    evento.preventDefault()
    setOcupado(true)
    setError('')
    try {
      await pedir('/api/temas', { clave, cuerpo: { oposicionId: id, nombre: tema } })
      setTema('')
      await recargar()
    } catch (fallo) {
      setError(mensaje(fallo))
    } finally {
      setOcupado(false)
    }
  }

  async function borrar() {
    if (!datos || !confirm(`¿Borras «${datos.nombre}» con sus temas y preguntas?`)) return
    try {
      await pedir(`/api/oposiciones/${id}`, { method: 'DELETE', clave })
      ir('#/')
    } catch (fallo) {
      setError(mensaje(fallo))
    }
  }

  return (
    <>
      <Marca accion={<a href="#/"><Icono nombre="volver" />Oposiciones</a>} />
      {datos === null && !error ? <p className="suave">Cargando…</p> : null}
      {datos ? (
        <>
          <h1>{datos.nombre}</h1>
          <p className="entradilla">{textoReglas(datos)}</p>
          {datos.preguntas > 0 ? (
            <div className="tarjeta pila tarjeta-progreso">
              <p>
                Has visto <strong>{resumen.vistas}</strong> de {cuenta(datos.preguntas, 'pregunta', 'preguntas')}
                {resumen.falladas > 0 ? (
                  <>
                    {' '}y te quedan <strong>{cuenta(resumen.falladas, 'fallada', 'falladas')}</strong> por repasar.
                  </>
                ) : (
                  '.'
                )}
              </p>
              <div className="progreso" aria-hidden="true">
                <span style={{ width: `${(resumen.vistas / datos.preguntas) * 100}%` }} />
              </div>
            </div>
          ) : (
            <p className="aviso">Todavía no hay preguntas. Entra en un tema y pega las primeras.</p>
          )}
          <div className="pila">
            <button
              className="boton primario ancho"
              type="button"
              disabled={!banco || datos.preguntas === 0}
              onClick={() => empezar('examen', 'todas', datos.preguntasExamen)}
            >
              <Icono nombre="diana" />
              Hacer examen · {Math.min(datos.preguntasExamen, datos.preguntas)} preguntas
            </button>
            <div className="fila">
              <button className="boton" type="button" disabled={!banco || datos.preguntas === 0} onClick={() => empezar('estudio', 'todas', 10)}>
                <Icono nombre="libro" />
                Practicar 10
              </button>
              <button className="boton" type="button" disabled={!banco || resumen.falladas === 0} onClick={() => empezar('estudio', 'falladas', 50)}>
                <Icono nombre="repaso" />
                Repasar falladas{resumen.falladas > 0 ? ` · ${resumen.falladas}` : ''}
              </button>
            </div>
            {datos.preguntas > 0 ? (
              <a className="enlace" href={`#/practicar/${id}`}>
                Práctica a medida: elige temas y cuántas <Icono nombre="flecha" />
              </a>
            ) : null}
          </div>
          <h2>Temas</h2>
          {datos.temas.length === 0 ? <p className="suave">Esta oposición todavía no tiene temas.</p> : null}
          <div className="lista">
            {datos.temas.map((item, indice) => (
              <a className={`tarjeta linea-dato tarjeta-tema${item.preguntas === 0 ? ' vacio' : ''}`} key={item.id} href={`#/t/${item.id}`}>
                <span className="tema-numero" aria-hidden="true">{indice + 1}</span>
                <span className="tarjeta-tema-texto">
                  <span className="tarjeta-tema-nombre">{item.nombre}</span>
                  <span className="suave">
                    {cuenta(item.preguntas, 'pregunta', 'preguntas')}
                    {resumen.porTema.get(item.id) ? <span className="pildora pildora-mal">{resumen.porTema.get(item.id)} por repasar</span> : null}
                  </span>
                </span>
                <Icono nombre="flecha" className="tarjeta-flecha" />
              </a>
            ))}
          </div>
          {creador ? (
            <>
              <form className="pila" onSubmit={(evento) => void crearTema(evento)}>
                <label className="campo">
                  <span>Nuevo tema</span>
                  <input value={tema} onChange={(evento) => setTema(evento.target.value)} required />
                </label>
                <button className="boton ancho" type="submit" disabled={ocupado}>
                  Añadir tema
                </button>
              </form>
              <Reglas datos={datos} clave={clave} alGuardar={() => void recargar()} />
              <button className="boton texto peligro" type="button" onClick={() => void borrar()}>
                Borrar oposición
              </button>
            </>
          ) : null}
        </>
      ) : null}
      {error ? <p className="error">{error}</p> : null}
    </>
  )
}

function Reglas({ datos, clave, alGuardar }: { datos: Detalle; clave: string; alGuardar: () => void }) {
  const [nombre, setNombre] = useState(datos.nombre)
  const [preguntasExamen, setPreguntas] = useState(String(datos.preguntasExamen))
  const [numOpciones, setOpciones] = useState(String(datos.numOpciones))
  const [malasPorBuena, setMalas] = useState(String(datos.malasPorBuena))
  const [error, setError] = useState('')
  const bloqueadas = datos.preguntas > 0

  async function guardar(evento: FormEvent) {
    evento.preventDefault()
    setError('')
    try {
      await pedir(`/api/oposiciones/${datos.id}`, {
        method: 'PATCH',
        clave,
        cuerpo: {
          nombre,
          preguntasExamen: Number(preguntasExamen),
          numOpciones: Number(numOpciones),
          malasPorBuena: Number(malasPorBuena),
        },
      })
      alGuardar()
    } catch (fallo) {
      setError(mensaje(fallo))
    }
  }

  return (
    <details>
      <summary>Cambiar las reglas del examen</summary>
      <form className="pila" onSubmit={(evento) => void guardar(evento)}>
        <label className="campo">
          <span>Nombre</span>
          <input value={nombre} onChange={(evento) => setNombre(evento.target.value)} required />
        </label>
        <label className="campo">
          <span>Preguntas del examen</span>
          <input inputMode="numeric" value={preguntasExamen} onChange={(evento) => setPreguntas(evento.target.value)} required />
        </label>
        <label className="campo">
          <span>Opciones de cada pregunta</span>
          <input
            inputMode="numeric"
            value={numOpciones}
            onChange={(evento) => setOpciones(evento.target.value)}
            required
            disabled={bloqueadas}
          />
          {bloqueadas ? <small className="suave">Con preguntas ya guardadas, las opciones se quedan fijas.</small> : null}
        </label>
        <label className="campo">
          <span>Fallos que restan un acierto</span>
          <input inputMode="numeric" value={malasPorBuena} onChange={(evento) => setMalas(evento.target.value)} required />
        </label>
        {error ? <p className="error">{error}</p> : null}
        <button className="boton ancho" type="submit">
          Guardar reglas
        </button>
      </form>
    </details>
  )
}
