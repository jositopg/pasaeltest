import { sanearSesion, type EstadoPregunta, type Intento, type Sesion } from './logica.ts'

const CLAVE_PROGRESO = 'oposicion.local.v2'
const CLAVE_SESION = 'oposicion.sesion.v2'

export type Progreso = {
  version: 2
  clave: string
  estados: EstadoPregunta[]
  intentos: Intento[]
}

export function progresoVacio(): Progreso {
  return { version: 2, clave: '', estados: [], intentos: [] }
}

export function cargarProgreso(): Progreso {
  olvidarBancoViejo()
  try {
    const texto = localStorage.getItem(CLAVE_PROGRESO)
    if (!texto) return progresoVacio()
    return sanearProgreso(JSON.parse(texto))
  } catch {
    return progresoVacio()
  }
}

export function guardarProgreso(progreso: Progreso): void {
  const texto = JSON.stringify(progreso)
  try {
    localStorage.setItem(CLAVE_PROGRESO, texto)
  } catch {
    localStorage.setItem(CLAVE_PROGRESO, JSON.stringify({ ...progreso, intentos: progreso.intentos.slice(0, 30) }))
  }
}

export function cargarSesion(): Sesion | null {
  try {
    const texto = sessionStorage.getItem(CLAVE_SESION)
    if (!texto) return null
    return sanearSesion(JSON.parse(texto))
  } catch {
    return null
  }
}

export function guardarSesion(sesion: Sesion | null): void {
  if (!sesion) sessionStorage.removeItem(CLAVE_SESION)
  else sessionStorage.setItem(CLAVE_SESION, JSON.stringify(sesion))
}

function sanearProgreso(valor: unknown): Progreso {
  const vacio = progresoVacio()
  if (!valor || typeof valor !== 'object') return vacio
  const fila = valor as Record<string, unknown>
  return {
    version: 2,
    clave: typeof fila.clave === 'string' ? fila.clave : '',
    estados: Array.isArray(fila.estados) ? fila.estados.filter(esEstado) : [],
    intentos: Array.isArray(fila.intentos) ? fila.intentos.filter(esIntento) : [],
  }
}

function esEstado(valor: unknown): valor is EstadoPregunta {
  if (!valor || typeof valor !== 'object') return false
  const fila = valor as Record<string, unknown>
  return typeof fila.preguntaId === 'string' && typeof fila.racha === 'number' && typeof fila.fallos === 'number'
}

function esIntento(valor: unknown): valor is Intento {
  if (!valor || typeof valor !== 'object') return false
  const fila = valor as Record<string, unknown>
  return typeof fila.id === 'string' && typeof fila.nota === 'number' && Array.isArray(fila.respuestas)
}

function olvidarBancoViejo(): void {
  localStorage.removeItem('oposicion.v1')
  sessionStorage.removeItem('oposicion.sesion')
}
