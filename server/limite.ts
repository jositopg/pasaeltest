/**
 * Límite de peticiones por IP, en memoria. En Vercel cada instancia lleva su cuenta, así que es una
 * defensa básica contra abusos (spam de preguntas, probar claves), no un muro.
 */
export type Limitador = {
  /** Si la IP ya ha gastado su cupo en la ventana actual. */
  agotado(ip: string): boolean
  /** Apunta un uso. Devuelve false si con él se pasa del cupo. */
  contar(ip: string): boolean
}

export function crearLimitador(opciones: { maximo: number; ventanaMs: number; ahora?: () => number }): Limitador {
  const ahora = opciones.ahora ?? Date.now
  const cuentas = new Map<string, { desde: number; usadas: number }>()
  const vigente = (ip: string) => {
    const cuenta = cuentas.get(ip)
    if (!cuenta || ahora() - cuenta.desde >= opciones.ventanaMs) return null
    return cuenta
  }
  return {
    agotado(ip) {
      return (vigente(ip)?.usadas ?? 0) >= opciones.maximo
    },
    contar(ip) {
      const momento = ahora()
      if (cuentas.size > 10_000) {
        for (const [clave, cuenta] of cuentas) if (momento - cuenta.desde >= opciones.ventanaMs) cuentas.delete(clave)
      }
      const cuenta = vigente(ip)
      if (!cuenta) {
        cuentas.set(ip, { desde: momento, usadas: 1 })
        return opciones.maximo >= 1
      }
      cuenta.usadas += 1
      return cuenta.usadas <= opciones.maximo
    },
  }
}

export function ipDe(request: Request): string {
  const reenviada = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  return reenviada || request.headers.get('x-real-ip') || 'local'
}
