import { describe, expect, it } from 'vitest'
import { crearLimitador, ipDe } from './limite.ts'

describe('limitador', () => {
  it('cuenta por IP y se reinicia al pasar la ventana', () => {
    let ahora = 0
    const limitador = crearLimitador({ maximo: 2, ventanaMs: 1000, ahora: () => ahora })
    expect(limitador.contar('a')).toBe(true)
    expect(limitador.contar('a')).toBe(true)
    expect(limitador.agotado('a')).toBe(true)
    expect(limitador.contar('a')).toBe(false)
    expect(limitador.contar('b')).toBe(true)
    ahora = 1000
    expect(limitador.agotado('a')).toBe(false)
    expect(limitador.contar('a')).toBe(true)
  })

  it('toma la primera IP de x-forwarded-for', () => {
    const request = new Request('http://x/', { headers: { 'x-forwarded-for': '1.2.3.4, 10.0.0.1' } })
    expect(ipDe(request)).toBe('1.2.3.4')
    expect(ipDe(new Request('http://x/'))).toBe('local')
  })
})
