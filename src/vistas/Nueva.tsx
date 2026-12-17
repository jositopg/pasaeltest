import { useState, type FormEvent } from 'react'
import { pedir } from '../api.ts'
import { LIMITES } from '../modelo.ts'
import { Icono } from './Icono.tsx'
import { Marca, mensaje } from './Marca.tsx'

export function Nueva({ clave, ir }: { clave: string; ir: (destino: string) => void }) {
  const [nombre, setNombre] = useState('')
  const [preguntasExamen, setPreguntas] = useState('')
  const [numOpciones, setOpciones] = useState('')
  const [malasPorBuena, setMalas] = useState('')
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)

  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    setError('')
    setOcupado(true)
    try {
      const creada = await pedir<{ id: string }>('/api/oposiciones', {
        clave,
        cuerpo: {
          nombre,
          preguntasExamen: Number(preguntasExamen),
          numOpciones: Number(numOpciones),
          malasPorBuena: Number(malasPorBuena),
        },
      })
      ir(`#/o/${creada.id}`)
    } catch (fallo) {
      setError(mensaje(fallo))
      setOcupado(false)
    }
  }

  return (
    <>
      <Marca
        accion={
          <a href="#/">
            <Icono nombre="volver" />
            Volver
          </a>
        }
      />
      <h1>Nueva oposición</h1>
      <p className="suave">Estas cifras son las reglas del examen. Las preguntas y los temas se añaden después.</p>
      <form className="pila tarjeta formulario" onSubmit={(evento) => void enviar(evento)}>
        <label className="campo">
          <span>Nombre</span>
          <input value={nombre} onChange={(evento) => setNombre(evento.target.value)} required maxLength={LIMITES.nombreMax} />
        </label>
        <label className="campo">
          <span>Preguntas del examen</span>
          <input
            inputMode="numeric"
            value={preguntasExamen}
            onChange={(evento) => setPreguntas(evento.target.value)}
            required
            placeholder="Por ejemplo, 100"
          />
        </label>
        <label className="campo">
          <span>Opciones de cada pregunta</span>
          <input
            inputMode="numeric"
            value={numOpciones}
            onChange={(evento) => setOpciones(evento.target.value)}
            required
            placeholder={`Entre ${LIMITES.opcionesMin} y ${LIMITES.opcionesMax}`}
          />
        </label>
        <label className="campo">
          <span>Fallos que restan un acierto</span>
          <input
            inputMode="numeric"
            value={malasPorBuena}
            onChange={(evento) => setMalas(evento.target.value)}
            required
            placeholder="3, o 0 si no restan"
          />
          <small className="suave">Pon 0 si un fallo no resta. Pon 3 si cada tres fallos restan un acierto. En blanco no resta.</small>
        </label>
        {error ? <p className="error">{error}</p> : null}
        <button className="boton primario ancho" type="submit" disabled={ocupado}>
          Crear oposición
        </button>
      </form>
    </>
  )
}
