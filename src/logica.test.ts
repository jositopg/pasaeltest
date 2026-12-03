import { describe, expect, it } from 'vitest'
import { aciertosNetos, notaSobre10, type Pregunta } from './modelo.ts'
import {
  aplicarCierre,
  barajar,
  cerrarSesion,
  crearSesion,
  elegir,
  estaFallada,
  type EstadoPregunta,
} from './logica.ts'

const cero = () => 0

function pregunta(parcial: Pick<Pregunta, 'id' | 'temaId'> & Partial<Pregunta>): Pregunta {
  return {
    temaNombre: 'Tema 1',
    enunciado: `Enunciado de la pregunta ${parcial.id} del banco.`,
    opciones: ['uno', 'dos', 'tres', 'cuatro'],
    correcta: 0,
    explicacion: '',
    referencia: '',
    ...parcial,
  }
}

describe('nota', () => {
  it('pone la nota sobre 10 sin penalizar los blancos', () => {
    expect(notaSobre10(5, 0, 10, 3)).toBe(5)
    expect(notaSobre10(10, 0, 10, 0)).toBe(10)
  })

  it('resta según los fallos que indique la oposición y no baja de cero', () => {
    expect(notaSobre10(7, 3, 10, 3)).toBe(6)
    expect(aciertosNetos(7, 3, 3)).toBe(6)
    expect(notaSobre10(1, 9, 10, 3)).toBe(0)
    expect(notaSobre10(7, 3, 10, 0)).toBe(7)
    expect(notaSobre10(8, 2, 10, 2)).toBe(7)
  })
})

describe('repaso', () => {
  it('una pregunta sale de fallos al segundo acierto seguido', () => {
    let estado = aplicarCierre(undefined, 'p1', false, 1)
    expect(estaFallada(estado)).toBe(true)
    estado = aplicarCierre(estado, 'p1', true, 2)
    expect(estaFallada(estado)).toBe(true)
    estado = aplicarCierre(estado, 'p1', true, 3)
    expect(estaFallada(estado)).toBe(false)
    estado = aplicarCierre(estado, 'p1', false, 4)
    expect(estado.racha).toBe(0)
    expect(estaFallada(estado)).toBe(true)
  })

  it('un blanco no cuenta como fallo ni como acierto', () => {
    const estado = aplicarCierre(undefined, 'p1', null, 1)
    expect(estado.vistas).toBe(1)
    expect(estado.fallos).toBe(0)
    expect(estaFallada(estado)).toBe(false)
  })
})

describe('test', () => {
  it('baraja de forma estable con el mismo azar', () => {
    expect(barajar([0, 1, 2, 3], cero)).toEqual([1, 2, 3, 0])
  })

  it('arma un examen con las opciones de la oposición y cierra la nota', () => {
    const banco = [
      pregunta({ id: 'p1', temaId: 't1', opciones: ['a', 'b', 'c'], correcta: 1 }),
      pregunta({ id: 'p2', temaId: 't1', opciones: ['a', 'b', 'c'], correcta: 0 }),
      pregunta({ id: 'p3', temaId: 't2', opciones: ['a', 'b', 'c'], correcta: 2 }),
    ]
    const sesion = crearSesion(
      banco,
      {
        modo: 'examen',
        filtro: 'todas',
        oposicionId: 'o1',
        oposicionNombre: 'Auxiliar',
        malasPorBuena: 3,
        oficial: 2,
        temaIds: ['t1'],
        cantidad: 2,
        ahora: 1_000,
        estados: [],
      },
      cero,
    )
    expect(sesion?.preguntas).toHaveLength(2)
    expect(sesion?.preguntas.every((item) => item.opciones.length === 3)).toBe(true)
    expect(sesion?.preguntas.some((item) => item.preguntaId === 'p3')).toBe(false)

    const respondida = elegir(sesion!, 0, sesion!.preguntas[0]!.correcta)
    const cerrado = cerrarSesion(respondida, 5_000, 'intento-1', [])
    expect(cerrado.intento.aciertos).toBe(1)
    expect(cerrado.intento.blancos).toBe(1)
    expect(cerrado.intento.nota).toBe(5)
    expect(cerrado.estados).toHaveLength(2)
  })

  it('la práctica de fallos solo saca las que siguen pendientes', () => {
    const banco = [pregunta({ id: 'p1', temaId: 't1' }), pregunta({ id: 'p2', temaId: 't1' })]
    const estados: EstadoPregunta[] = [
      { preguntaId: 'p1', vistas: 1, aciertos: 0, fallos: 1, racha: 0, ultima: 1 },
    ]
    const sesion = crearSesion(
      banco,
      {
        modo: 'estudio',
        filtro: 'falladas',
        oposicionId: 'o1',
        oposicionNombre: 'Auxiliar',
        malasPorBuena: 3,
        oficial: null,
        temaIds: ['t1'],
        cantidad: 10,
        ahora: 1,
        estados,
      },
      cero,
    )
    expect(sesion?.preguntas.map((item) => item.preguntaId)).toEqual(['p1'])
  })
})

describe('dejar en blanco', () => {
  it('en el examen, tocar la opción marcada la desmarca', () => {
    const banco = [pregunta({ id: 'p1', temaId: 't1' })]
    const sesion = crearSesion(banco, {
      modo: 'examen',
      filtro: 'todas',
      oposicionId: 'o1',
      oposicionNombre: 'Prueba',
      malasPorBuena: 3,
      oficial: 1,
      temaIds: ['t1'],
      cantidad: 1,
      ahora: 0,
      estados: [],
    }, cero)
    if (!sesion) throw new Error('Falta la sesión.')
    const marcada = elegir(sesion, 0, 2)
    expect(marcada.elegidas[0]).toBe(2)
    expect(elegir(marcada, 0, 2).elegidas[0]).toBeNull()
    expect(elegir(marcada, 0, 1).elegidas[0]).toBe(1)
  })
})
