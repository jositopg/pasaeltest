import { useEffect, useMemo, useState } from 'react'
import { pedir } from '../api.ts'
import { crearSesion, pasaFiltro, type EstadoPregunta, type Filtro, type Sesion } from '../logica.ts'
import { cuenta, type Oposicion, type Pregunta, type Tema } from '../modelo.ts'
import { Icono } from './Icono.tsx'
import { Marca, mensaje } from './Marca.tsx'

type Detalle = Oposicion & { preguntas: number; temas: Tema[] }

const FILTROS: { id: Filtro; texto: string }[] = [
  { id: 'todas', texto: 'Todas' },
  { id: 'falladas', texto: 'Falladas' },
  { id: 'no-vistas', texto: 'Sin ver' },
]

export function Practicar({
  id,
  estados,
  arrancar,
}: {
  id: string
  estados: readonly EstadoPregunta[]
  arrancar: (sesion: Sesion) => void
}) {
  const [datos, setDatos] = useState<Detalle | null>(null)
  const [preguntas, setPreguntas] = useState<Pregunta[] | null>(null)
  const [elegidos, setElegidos] = useState<string[] | null>(null)
  const [cantidad, setCantidad] = useState('10')
  const [filtro, setFiltro] = useState<Filtro>('todas')
  const [error, setError] = useState('')

  useEffect(() => {
    let vivo = true
    Promise.all([pedir<Detalle>(`/api/oposiciones/${id}`), pedir<Pregunta[]>(`/api/oposiciones/${id}/preguntas`)])
      .then(([oposicion, banco]) => {
        if (!vivo) return
        setDatos(oposicion)
        setPreguntas(banco)
      })
      .catch((fallo: unknown) => {
        if (vivo) setError(mensaje(fallo))
      })
    return () => {
      vivo = false
    }
  }, [id])

  const conPreguntas = useMemo(() => datos?.temas.filter((tema) => tema.preguntas > 0).map((tema) => tema.id) ?? [], [datos])
  const temas = elegidos ?? conPreguntas
  const mapa = useMemo(() => new Map(estados.map((estado) => [estado.preguntaId, estado])), [estados])
  const disponibles = useMemo(() => {
    const elegidosSet = new Set(temas)
    return (preguntas ?? []).filter((pregunta) => elegidosSet.has(pregunta.temaId) && pasaFiltro(mapa.get(pregunta.id), filtro)).length
  }, [preguntas, temas, mapa, filtro])

  function alternar(temaId: string) {
    const base = new Set(temas)
    if (base.has(temaId)) base.delete(temaId)
    else base.add(temaId)
    setElegidos([...base])
  }

  function empezar() {
    if (!datos || !preguntas) return
    const pedidas = Number(cantidad)
    if (!Number.isInteger(pedidas) || pedidas < 1) {
      setError('Indica cuántas preguntas quieres.')
      return
    }
    const sesion = crearSesion(preguntas, {
      modo: 'estudio',
      filtro,
      oposicionId: datos.id,
      oposicionNombre: datos.nombre,
      malasPorBuena: datos.malasPorBuena,
      oficial: null,
      temaIds: temas,
      cantidad: pedidas,
      ahora: Date.now(),
      estados,
    })
    if (!sesion) {
      setError(filtro === 'falladas' ? 'No tienes fallos pendientes en esos temas.' : 'No hay preguntas con ese filtro.')
      return
    }
    arrancar(sesion)
  }

  return (
    <>
      <Marca
        accion={
          datos ? (
            <a href={`#/o/${id}`}>
              <Icono nombre="volver" />
              {datos.nombre}
            </a>
          ) : (
            <a href="#/">
              <Icono nombre="volver" />
              Volver
            </a>
          )
        }
      />
      <h1>Practicar</h1>
      <p className="suave">Ves la explicación al responder. La nota usa las mismas reglas que el examen. En blanco no resta.</p>
      {datos === null && !error ? <p className="suave">Cargando…</p> : null}
      {datos ? (
        <div className="pila">
          <div className="temas-cabecera">
            <p className="etiqueta">Temas · {temas.length} de {conPreguntas.length}</p>
            <span className="fila-mini">
              <button className="boton texto" type="button" onClick={() => setElegidos(conPreguntas)} disabled={temas.length === conPreguntas.length}>
                Todos
              </button>
              <button className="boton texto" type="button" onClick={() => setElegidos([])} disabled={temas.length === 0}>
                Ninguno
              </button>
            </span>
          </div>
          <div className="lista-temas" role="group" aria-label="Temas">
            {datos.temas.map((tema, indice) => (
              <label className={tema.preguntas === 0 ? 'tema-check vacio' : 'tema-check'} key={tema.id}>
                <input
                  type="checkbox"
                  checked={temas.includes(tema.id)}
                  disabled={tema.preguntas === 0}
                  onChange={() => alternar(tema.id)}
                />
                <span className="tema-numero">{indice + 1}</span>
                <span className="tema-check-nombre">{tema.nombre}</span>
                <span className="suave tema-check-cuenta">{tema.preguntas}</span>
              </label>
            ))}
          </div>
          <p className="etiqueta">Preguntas</p>
          <div className="chips">
            {FILTROS.map((item) => (
              <button className={filtro === item.id ? 'chip on' : 'chip'} type="button" key={item.id} onClick={() => setFiltro(item.id)}>
                {item.texto}
              </button>
            ))}
          </div>
          <label className="campo">
            <span>Cuántas preguntas</span>
            <input inputMode="numeric" value={cantidad} onChange={(evento) => setCantidad(evento.target.value)} />
            <small className="suave">{cuenta(disponibles, 'pregunta disponible', 'preguntas disponibles')} con esta elección.</small>
          </label>
          <button className="boton primario ancho" type="button" disabled={disponibles === 0} onClick={empezar}>
            Empezar · {Math.min(disponibles, Math.max(0, Math.floor(Number(cantidad)) || 0))} preguntas
          </button>
        </div>
      ) : null}
      {error ? <p className="error">{error}</p> : null}
    </>
  )
}
