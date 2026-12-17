import { useEffect, useState } from 'react'
import { ErrorApi, pedir } from './api.ts'
import { cerrarSesion, type Sesion } from './logica.ts'
import { cargarProgreso, cargarSesion, guardarProgreso, guardarSesion, type Progreso } from './progreso.ts'
import { Creador } from './vistas/Creador.tsx'
import { Inicio } from './vistas/Inicio.tsx'
import { Legal, PieLegal } from './vistas/Legal.tsx'
import { Icono, Logo } from './vistas/Icono.tsx'
import { mensaje } from './vistas/Marca.tsx'
import { Notas } from './vistas/Notas.tsx'
import { Nueva } from './vistas/Nueva.tsx'
import { OposicionVista } from './vistas/Oposicion.tsx'
import { Practicar } from './vistas/Practicar.tsx'
import { TemaVista } from './vistas/Tema.tsx'
import { TestVista } from './vistas/Test.tsx'

type Ruta = { nombre: string; id?: string }

function leerRuta(hash: string): Ruta {
  const [camino = ''] = (hash || '#/').replace(/^#\/?/, '').split('?')
  const partes = camino.split('/').filter(Boolean)
  const nombre = partes[0] || 'inicio'
  const id = partes[1] ? decodeURIComponent(partes[1]) : undefined
  return { nombre, id }
}

export default function App() {
  const [progreso, setProgreso] = useState<Progreso>(() => cargarProgreso())
  const [sesion, setSesion] = useState<Sesion | null>(() => cargarSesion())
  const [hash, setHash] = useState(() => window.location.hash || '#/')
  const [creador, setCreador] = useState(false)

  useEffect(() => {
    const alCambiar = () => setHash(window.location.hash || '#/')
    window.addEventListener('hashchange', alCambiar)
    return () => window.removeEventListener('hashchange', alCambiar)
  }, [])

  useEffect(() => {
    if (!progreso.clave) {
      setCreador(false)
      return
    }
    let vivo = true
    pedir('/api/creador', { method: 'POST', cuerpo: { clave: progreso.clave } })
      .then(() => {
        if (vivo) setCreador(true)
      })
      .catch((fallo: unknown) => {
        if (!vivo) return
        setCreador(false)
        // Solo se olvida la clave si el servidor dice que no vale; un fallo de red o un 429 no la borra.
        if (!(fallo instanceof ErrorApi) || fallo.estado !== 401) return
        setProgreso((actual) => {
          if (!actual.clave) return actual
          const siguiente = { ...actual, clave: '' }
          guardarProgreso(siguiente)
          return siguiente
        })
      })
    return () => {
      vivo = false
    }
  }, [progreso.clave])

  function ir(destino: string) {
    if (window.location.hash === destino) setHash(destino)
    else window.location.hash = destino
  }

  function actualizar(siguiente: Progreso) {
    guardarProgreso(siguiente)
    setProgreso(siguiente)
  }

  function cambiarSesion(siguiente: Sesion) {
    guardarSesion(siguiente)
    setSesion(siguiente)
  }

  function arrancar(siguiente: Sesion) {
    cambiarSesion(siguiente)
    ir('#/test')
  }

  function cerrarExamen() {
    if (!sesion) return
    const { intento, estados } = cerrarSesion(sesion, Date.now(), crypto.randomUUID(), progreso.estados)
    actualizar({ ...progreso, estados, intentos: [intento, ...progreso.intentos] })
    guardarSesion(null)
    setSesion(null)
    ir(`#/notas/${intento.id}`)
  }

  function abandonar() {
    if (!confirm('¿Abandonas este test? No se guardará la nota.')) return
    guardarSesion(null)
    setSesion(null)
    ir('#/')
  }

  async function entrar(clave: string) {
    await pedir('/api/creador', { method: 'POST', cuerpo: { clave } })
    actualizar({ ...progreso, clave })
    setCreador(true)
  }

  function salir() {
    actualizar({ ...progreso, clave: '' })
    setCreador(false)
  }

  const ruta = leerRuta(hash)
  const enTest = ruta.nombre === 'test' && sesion !== null
  const vista = elegir(ruta, {
    progreso,
    sesion,
    creador,
    ir,
    arrancar,
    cambiarSesion,
    cerrarExamen,
    abandonar,
    entrar,
    salir,
  })

  return (
    <div className="marco">
      {enTest ? null : (
        <header className="barra">
          <a className="logo" href="#/">
            <Logo />
            <span>Pasa el test</span>
          </a>
          <nav className="nav" aria-label="Principal">
            <a className={ruta.nombre === 'inicio' ? 'activa' : ''} href="#/" aria-current={ruta.nombre === 'inicio' ? 'page' : undefined}>
              <Icono nombre="inicio" />
              Inicio
            </a>
            <a className={ruta.nombre === 'notas' ? 'activa' : ''} href="#/notas" aria-current={ruta.nombre === 'notas' ? 'page' : undefined}>
              <Icono nombre="notas" />
              Notas
            </a>
            <a
              className={ruta.nombre === 'creador' || ruta.nombre === 'nueva' ? 'activa' : ''}
              href="#/creador"
              aria-current={ruta.nombre === 'creador' || ruta.nombre === 'nueva' ? 'page' : undefined}
            >
              <Icono nombre="llave" />
              Creador
            </a>
          </nav>
        </header>
      )}
      <main className={enTest ? 'contenido' : 'contenido con-nav'}>
        {vista}
        {enTest ? null : <PieLegal />}
      </main>
    </div>
  )
}

function elegir(
  ruta: Ruta,
  ctx: {
    progreso: Progreso
    sesion: Sesion | null
    creador: boolean
    ir: (destino: string) => void
    arrancar: (sesion: Sesion) => void
    cambiarSesion: (sesion: Sesion) => void
    cerrarExamen: () => void
    abandonar: () => void
    entrar: (clave: string) => Promise<void>
    salir: () => void
  },
) {
  if (ruta.nombre === 'test') {
    if (!ctx.sesion) {
      return (
        <>
          <h1>No hay un test abierto</h1>
          <a className="boton primario ancho" href="#/">
            Volver
          </a>
        </>
      )
    }
    return <TestVista sesion={ctx.sesion} cambiar={ctx.cambiarSesion} cerrar={ctx.cerrarExamen} abandonar={ctx.abandonar} />
  }
  if (ruta.nombre === 'o' && ruta.id) {
    return (
      <OposicionVista
        key={ruta.id}
        id={ruta.id}
        clave={ctx.progreso.clave}
        creador={ctx.creador}
        estados={ctx.progreso.estados}
        arrancar={ctx.arrancar}
        ir={ctx.ir}
      />
    )
  }
  if (ruta.nombre === 't' && ruta.id) {
    return (
      <TemaVista
        key={ruta.id}
        id={ruta.id}
        clave={ctx.progreso.clave}
        creador={ctx.creador}
        estados={ctx.progreso.estados}
        arrancar={ctx.arrancar}
      />
    )
  }
  if (ruta.nombre === 'practicar' && ruta.id) {
    return <Practicar key={ruta.id} id={ruta.id} estados={ctx.progreso.estados} arrancar={ctx.arrancar} />
  }
  if (ruta.nombre === 'nueva') {
    if (!ctx.creador) {
      return (
        <>
          <h1>Hace falta la clave</h1>
          <p className="error">{mensaje(new Error('Entra como creador para dar de alta una oposición.'))}</p>
          <a className="boton primario ancho" href="#/creador">
            Creador
          </a>
        </>
      )
    }
    return <Nueva clave={ctx.progreso.clave} ir={ctx.ir} />
  }
  if (ruta.nombre === 'legal') return <Legal id={ruta.id} />
  if (ruta.nombre === 'notas') return <Notas intentos={ctx.progreso.intentos} id={ruta.id} />
  if (ruta.nombre === 'creador') return <Creador creador={ctx.creador} alEntrar={ctx.entrar} alSalir={ctx.salir} />
  return <Inicio sesion={ctx.sesion} creador={ctx.creador} />
}
