import { afterEach, describe, expect, it } from 'vitest'
import { crearApp, type App } from './app.ts'
import { basePglite } from './base-pglite.ts'

const CLAVE = 'clave-de-prueba'

let app: App | null = null

afterEach(async () => {
  await app?.close()
  app = null
})

function banco(): App {
  app = crearApp({ base: basePglite(), clave: CLAVE })
  return app
}

async function pedir(
  ruta: string,
  opciones: { method?: string; cuerpo?: unknown; clave?: string } = {},
): Promise<{ estado: number; datos: Record<string, unknown> }> {
  const headers = new Headers()
  if (opciones.cuerpo !== undefined) headers.set('content-type', 'application/json')
  if (opciones.clave) headers.set('authorization', `Bearer ${opciones.clave}`)
  const respuesta = await bancoUsado().fetch(
    new Request(`http://local${ruta}`, {
      method: opciones.method ?? (opciones.cuerpo !== undefined ? 'POST' : 'GET'),
      headers,
      body: opciones.cuerpo !== undefined ? JSON.stringify(opciones.cuerpo) : undefined,
    }),
  )
  return { estado: respuesta.status, datos: (await respuesta.json()) as Record<string, unknown> }
}

function bancoUsado(): App {
  if (!app) throw new Error('Falta el banco de la prueba.')
  return app
}

async function oposicionDePrueba(preguntasExamen = 2, numOpciones = 4, malasPorBuena = 3) {
  banco()
  const creada = await pedir('/api/oposiciones', {
    clave: CLAVE,
    cuerpo: { nombre: 'Auxiliar de prueba', preguntasExamen, numOpciones, malasPorBuena },
  })
  const tema = await pedir('/api/temas', {
    clave: CLAVE,
    cuerpo: { oposicionId: creada.datos.id, nombre: 'Constitución' },
  })
  return { oposicionId: creada.datos.id as string, temaId: tema.datos.id as string }
}

describe('creador', () => {
  it('solo el creador da de alta la oposición y el tema', async () => {
    banco()
    const sinClave = await pedir('/api/oposiciones', {
      cuerpo: { nombre: 'Auxiliar', preguntasExamen: 10, numOpciones: 4, malasPorBuena: 3 },
    })
    expect(sinClave.estado).toBe(401)

    const creada = await pedir('/api/oposiciones', {
      clave: CLAVE,
      cuerpo: { nombre: 'Auxiliar', preguntasExamen: 100, numOpciones: 4, malasPorBuena: 3 },
    })
    expect(creada.estado).toBe(201)
    expect(creada.datos).toMatchObject({ nombre: 'Auxiliar', preguntasExamen: 100, malasPorBuena: 3 })

    const lista = await pedir('/api/oposiciones')
    expect(lista.estado).toBe(200)
    expect(lista.datos).toHaveLength(1)
  })

  it('guarda las reglas que se indican al crear', async () => {
    banco()
    const creada = await pedir('/api/oposiciones', {
      clave: CLAVE,
      cuerpo: { nombre: 'Gestión', preguntasExamen: 60, numOpciones: 3, malasPorBuena: 0 },
    })
    expect(creada.datos).toMatchObject({ preguntasExamen: 60, numOpciones: 3, malasPorBuena: 0 })
  })
})

describe('preguntas', () => {
  it('cualquiera añade una pregunta al tema y otro la ve', async () => {
    const { temaId, oposicionId } = await oposicionDePrueba()
    const alta = await pedir('/api/preguntas', {
      cuerpo: {
        temaId,
        enunciado: '¿Cuál es la norma suprema del ordenamiento?',
        opciones: ['La ley ordinaria', 'La Constitución', 'El reglamento', 'La orden ministerial'],
        correcta: 1,
        explicacion: 'El artículo 9.1.',
        referencia: 'CE art. 9',
      },
    })
    expect(alta.estado).toBe(201)

    const preguntas = await pedir(`/api/oposiciones/${oposicionId}/preguntas`)
    expect(preguntas.datos).toHaveLength(1)
    expect((preguntas.datos as unknown as { enunciado: string }[])[0]?.enunciado).toContain('norma suprema')
  })

  it('rechaza una pregunta que no trae las opciones de la oposición', async () => {
    const { temaId } = await oposicionDePrueba(10, 4, 3)
    const alta = await pedir('/api/preguntas', {
      cuerpo: {
        temaId,
        enunciado: 'Pregunta con pocas opciones para este examen.',
        opciones: ['Una', 'Dos'],
        correcta: 0,
      },
    })
    expect(alta.estado).toBe(400)
  })

  it('no repite un enunciado en el mismo tema', async () => {
    const { temaId } = await oposicionDePrueba()
    const cuerpo = {
      temaId,
      enunciado: 'El plazo ordinario del ejemplo es de quince días.',
      opciones: ['Diez', 'Quince', 'Veinte', 'Treinta'],
      correcta: 1,
    }
    expect((await pedir('/api/preguntas', { cuerpo })).estado).toBe(201)
    expect((await pedir('/api/preguntas', { cuerpo })).estado).toBe(409)
  })
})

describe('errores de regla', () => {
  it('un nombre repetido da 409 y no un error interno', async () => {
    banco()
    const cuerpo = { nombre: 'Repetida', preguntasExamen: 10, numOpciones: 4, malasPorBuena: 3 }
    expect((await pedir('/api/oposiciones', { clave: CLAVE, cuerpo })).estado).toBe(201)
    expect((await pedir('/api/oposiciones', { clave: CLAVE, cuerpo })).estado).toBe(409)
  })

  it('en Vercel la puerta llega como /api/acceso', async () => {
    banco()
    expect((await pedir('/api/acceso', { clave: CLAVE })).estado).toBe(200)
    expect((await pedir('/api/acceso')).estado).toBe(401)
  })
})

describe('pegar en bloque', () => {
  it('cualquiera guarda varias de golpe, sin clave, y salta las repetidas', async () => {
    const { temaId } = await oposicionDePrueba(10, 2, 0)
    const una = { enunciado: 'Primera pregunta pegada en bloque', opciones: ['sí', 'no'], correcta: 0 }
    const otra = { enunciado: 'Segunda pregunta pegada en bloque', opciones: ['sí', 'no'], correcta: 1 }
    const rota = { enunciado: 'Pregunta con opciones de más', opciones: ['a', 'b', 'c'], correcta: 0 }
    const alta = await pedir(`/api/temas/${temaId}/preguntas`, { cuerpo: { preguntas: [una, otra, una, rota] } })
    expect(alta.estado).toBe(201)
    expect(alta.datos).toMatchObject({ anadidas: 2, duplicadas: 1 })
    expect(alta.datos.rechazadas).toHaveLength(1)

    const tema = await pedir(`/api/temas/${temaId}`)
    expect(tema.datos.preguntas).toHaveLength(2)
  })

  it('un mismo enunciado con otras opciones es otra pregunta; con las mismas en otro orden, no', async () => {
    const { temaId } = await oposicionDePrueba(10, 2, 0)
    const una = { enunciado: 'Son competencias propias, entre otras:', opciones: ['Aguas', 'Puertos'], correcta: 0 }
    const otra = { enunciado: 'Son competencias propias, entre otras:', opciones: ['Pastos', 'Ferias'], correcta: 1 }
    const girada = { enunciado: 'Son competencias propias, entre otras:', opciones: ['Puertos', 'Aguas'], correcta: 1 }
    const alta = await pedir(`/api/temas/${temaId}/preguntas`, { cuerpo: { preguntas: [una, otra, girada] } })
    expect(alta.datos).toMatchObject({ anadidas: 2, duplicadas: 1 })
  })
})

describe('acceso externo', () => {
  it('añade un lote con la letra de la correcta y salta el duplicado', async () => {
    const { temaId } = await oposicionDePrueba()
    await pedir('/api/preguntas', {
      cuerpo: {
        temaId,
        enunciado: 'Esta ya estaba en el tema antes del lote.',
        opciones: ['Una', 'Dos', 'Tres', 'Cuatro'],
        correcta: 0,
      },
    })
    const alta = await pedir('/acceso', {
      clave: CLAVE,
      cuerpo: {
        temaId,
        preguntas: [
          {
            enunciado: 'Esta ya estaba en el tema antes del lote.',
            opciones: ['Una', 'Dos', 'Tres', 'Cuatro'],
            correcta: 'A',
          },
          {
            enunciado: 'La pregunta nueva del modelo entra en el tema.',
            opciones: ['Alfa', 'Beta', 'Gamma', 'Delta'],
            correcta: 2,
            explicacion: 'Beta es la segunda.',
          },
        ],
      },
    })
    expect(alta.estado).toBe(201)
    expect(alta.datos).toMatchObject({ anadidas: 1, duplicadas: 1, rechazadas: [] })

    const sinClave = await pedir('/acceso')
    expect(sinClave.estado).toBe(401)
  })

  it('encuentra el tema por el nombre de la oposición', async () => {
    const { temaId } = await oposicionDePrueba(5, 3, 4)
    const alta = await pedir('/acceso', {
      clave: CLAVE,
      cuerpo: {
        oposicion: 'auxiliar de prueba',
        tema: 'constitución',
        preguntas: [
          {
            enunciado: 'Una pregunta localizada por el nombre del tema.',
            opciones: ['Roja', 'Verde', 'Azul'],
            correcta: 'B',
          },
        ],
      },
    })
    expect(alta.estado).toBe(201)
    expect(alta.datos.anadidas).toBe(1)
    const tema = await pedir(`/api/temas/${temaId}`)
    expect(tema.datos.preguntas).toHaveLength(1)
  })
})

describe('límites contra abusos', () => {
  const pregunta = (temaId: string, n: number) => ({
    temaId,
    enunciado: `Pregunta de prueba número ${n}`,
    opciones: ['a', 'b', 'c', 'd'],
    correcta: 0,
    explicacion: '',
    referencia: '',
  })

  it('frena a quien envía demasiadas preguntas sin clave, pero no al creador', async () => {
    app = crearApp({ base: basePglite(), clave: CLAVE, limites: { altas: 2 } })
    const creada = await pedir('/api/oposiciones', {
      clave: CLAVE,
      cuerpo: { nombre: 'Límite', preguntasExamen: 2, numOpciones: 4, malasPorBuena: 3 },
    })
    const tema = await pedir('/api/temas', { clave: CLAVE, cuerpo: { oposicionId: creada.datos.id, nombre: 'Uno' } })
    const temaId = tema.datos.id as string
    expect((await pedir('/api/preguntas', { cuerpo: pregunta(temaId, 1) })).estado).toBe(201)
    expect((await pedir('/api/preguntas', { cuerpo: pregunta(temaId, 2) })).estado).toBe(201)
    const frenada = await pedir('/api/preguntas', { cuerpo: pregunta(temaId, 3) })
    expect(frenada.estado).toBe(429)
    expect(frenada.datos.error).toMatch(/Espera/)
    expect((await pedir('/api/preguntas', { clave: CLAVE, cuerpo: pregunta(temaId, 4) })).estado).toBe(201)
  })

  it('tras varias claves malas bloquea también la buena durante un rato', async () => {
    app = crearApp({ base: basePglite(), clave: CLAVE, limites: { claves: 2 } })
    expect((await pedir('/api/creador', { cuerpo: { clave: 'mala' } })).estado).toBe(401)
    expect((await pedir('/acceso', { clave: 'otra-mala' })).estado).toBe(401)
    expect((await pedir('/api/creador', { cuerpo: { clave: CLAVE } })).estado).toBe(429)
    expect((await pedir('/acceso', { clave: CLAVE })).estado).toBe(429)
  })

  it('comprobar la clave buena muchas veces no bloquea', async () => {
    app = crearApp({ base: basePglite(), clave: CLAVE, limites: { claves: 2 } })
    for (let vez = 0; vez < 5; vez += 1) {
      expect((await pedir('/api/creador', { cuerpo: { clave: CLAVE } })).estado).toBe(200)
    }
  })
})
