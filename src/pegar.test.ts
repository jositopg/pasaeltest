import { describe, expect, it } from 'vitest'
import { leerPegado } from './pegar.ts'

describe('pegar preguntas', () => {
  it('lee preguntas numeradas con la correcta marcada con asterisco', () => {
    const { validas, fallos } = leerPegado(
      `1. ¿Cuántos artículos tiene la Constitución española?
a) 169
b) 169 más disposiciones *
c) 200
d) 100
Explicación: Tiene 169 artículos y varias disposiciones.
Referencia: CE

2. ¿En qué año se aprobó?
a) 1977
b) 1978*
c) 1979
d) 1980`,
      4,
    )
    expect(fallos).toEqual([])
    expect(validas).toHaveLength(2)
    expect(validas[0]).toMatchObject({
      enunciado: '¿Cuántos artículos tiene la Constitución española?',
      opciones: ['169', '169 más disposiciones', '200', '100'],
      correcta: 1,
      explicacion: 'Tiene 169 artículos y varias disposiciones.',
      referencia: 'CE',
    })
    expect(validas[1]?.correcta).toBe(1)
    expect(validas[1]?.opciones[1]).toBe('1978')
  })

  it('acepta «Respuesta: c» debajo de las opciones', () => {
    const { validas } = leerPegado(
      `¿Quién sanciona las leyes?
A) Las Cortes
B) El Gobierno
C) El Rey
D) El Tribunal Constitucional
Respuesta: C`,
      4,
    )
    expect(validas[0]?.correcta).toBe(2)
  })

  it('usa la plantilla de soluciones del final, como en los exámenes oficiales', () => {
    const { validas, fallos } = leerPegado(
      `1. Primera pregunta del examen oficial
a) uno
b) dos
c) tres

2. Segunda pregunta del examen oficial, con un enunciado
que sigue en otra línea
a) uno
b) dos que también
sigue en otra línea
c) tres

Soluciones:
1-c 2-b`,
      3,
    )
    expect(fallos).toEqual([])
    expect(validas.map((p) => p.correcta)).toEqual([2, 1])
    expect(validas[1]?.enunciado).toBe('Segunda pregunta del examen oficial, con un enunciado que sigue en otra línea')
    expect(validas[1]?.opciones[1]).toBe('dos que también sigue en otra línea')
  })

  it('explica qué falla en cada pregunta sin perder las buenas', () => {
    const { validas, fallos } = leerPegado(
      `1. Pregunta sin correcta marcada
a) uno
b) dos

2. Pregunta con opciones de más
a) uno *
b) dos
c) tres

3. Pregunta que está bien escrita
a) uno
b) dos *`,
      2,
    )
    expect(validas).toHaveLength(1)
    expect(fallos.map((f) => f.numero)).toEqual([1, 2])
    expect(fallos[0]?.motivo).toMatch(/correcta/)
    expect(fallos[1]?.motivo).toMatch(/2 opciones/)
  })

  it('acepta el JSON que devuelve un modelo', () => {
    const { validas } = leerPegado(
      JSON.stringify({ preguntas: [{ enunciado: '¿Capital de España?', opciones: ['Madrid', 'Toledo'], correcta: 'A' }] }),
      2,
    )
    expect(validas[0]?.correcta).toBe(0)
  })

  it('no confunde un enunciado que empieza por «Clave» con la plantilla', () => {
    const { validas } = leerPegado(
      `1. Clave del sistema de fuentes del derecho
a) La ley *
b) La costumbre`,
      2,
    )
    expect(validas).toHaveLength(1)
  })
})
