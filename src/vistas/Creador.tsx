import { useState, type FormEvent } from 'react'
import { Marca, mensaje } from './Marca.tsx'

export function Creador({
  creador,
  alEntrar,
  alSalir,
}: {
  creador: boolean
  alEntrar: (clave: string) => Promise<void>
  alSalir: () => void
}) {
  const [clave, setClave] = useState('')
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [aviso, setAviso] = useState('')

  async function entrar(evento: FormEvent) {
    evento.preventDefault()
    setError('')
    setOcupado(true)
    try {
      await alEntrar(clave.trim())
      setClave('')
    } catch (fallo) {
      setError(mensaje(fallo))
    } finally {
      setOcupado(false)
    }
  }

  async function copiarPuerta() {
    const origen = window.location.origin
    const texto = [
      'Eres un redactor de preguntas tipo test. No inventes artículos: usa solo el temario que te pase.',
      'Antes de escribir, consulta la estructura con GET /acceso y la cabecera Authorization: Bearer y la clave de creador.',
      'Cuando tengas las preguntas de un tema, envíalas con POST /acceso.',
      'El cuerpo es JSON: temaId, o bien oposicion y tema por nombre, y preguntas.',
      'Cada pregunta lleva enunciado, opciones (tantas como numOpciones de esa oposición), correcta y, si puedes, explicacion y referencia.',
      'correcta es la letra A, B, C… o un número desde 1. Como máximo 40 preguntas por envío.',
      `La base es ${origen}/acceso`,
    ].join(' ')
    try {
      await navigator.clipboard.writeText(texto)
      setAviso('Instrucción copiada. Pégasela a tu modelo junto con la clave y el temario.')
    } catch {
      setAviso('No he podido copiar. La puerta es /acceso, con la clave de creador.')
    }
  }

  return (
    <>
      <Marca />
      <h1>Creador</h1>
      {creador ? (
        <div className="pila">
          <p className="aviso">Estás como creador en este aparato. Puedes dar de alta oposiciones y temas, y retirar preguntas.</p>
          <a className="boton primario ancho" href="#/nueva">
            Nueva oposición
          </a>
          <button className="boton ancho" type="button" onClick={() => void copiarPuerta()}>
            Copiar instrucción para mi modelo
          </button>
          {aviso ? <p className="suave">{aviso}</p> : null}
          <p className="suave">
            La app no redacta preguntas. Tu modelo llama a <code>/acceso</code> con la misma clave y deja las preguntas ya escritas.
          </p>
          <button className="boton texto" type="button" onClick={alSalir}>
            Salir
          </button>
        </div>
      ) : (
        <form className="pila" onSubmit={(evento) => void entrar(evento)}>
          <p>La clave está en el servidor, en el archivo <code>.env</code>, con el nombre <code>CLAVE_CREADOR</code>.</p>
          <label className="campo">
            <span>Clave de creador</span>
            <input type="password" value={clave} onChange={(evento) => setClave(evento.target.value)} autoComplete="current-password" required />
          </label>
          {error ? <p className="error">{error}</p> : null}
          <button className="boton primario ancho" type="submit" disabled={ocupado}>
            Entrar
          </button>
        </form>
      )}
    </>
  )
}
