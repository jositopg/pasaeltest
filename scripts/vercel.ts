/**
 * Prepara .vercel/output (Build Output API v3): la web estática y una sola función
 * que atiende /api/* y /acceso. Así no dependemos de cómo Vercel compile TypeScript.
 */
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { build } from 'vite'
import { CABECERAS_SEGURIDAD } from '../server/cabeceras.ts'

const raiz = resolve(import.meta.dirname, '..')
const salida = resolve(raiz, '.vercel/output')
const funcion = resolve(salida, 'functions/api.func')

rmSync(salida, { recursive: true, force: true })

await build({ root: raiz, logLevel: 'warn' })
mkdirSync(salida, { recursive: true })
cpSync(resolve(raiz, 'dist'), resolve(salida, 'static'), { recursive: true })

await build({
  root: raiz,
  configFile: false,
  publicDir: false,
  logLevel: 'warn',
  ssr: { noExternal: true, target: 'node' },
  build: {
    ssr: resolve(raiz, 'server/vercel.ts'),
    outDir: funcion,
    emptyOutDir: true,
    target: 'node22',
    minify: false,
    rollupOptions: { output: { entryFileNames: 'index.mjs', format: 'es' } },
  },
})

writeFileSync(
  resolve(funcion, '.vc-config.json'),
  JSON.stringify({ runtime: 'nodejs22.x', handler: 'index.mjs', launcherType: 'Nodejs', shouldAddHelpers: false, maxDuration: 15, regions: ['fra1'] }, null, 2),
)
writeFileSync(resolve(funcion, 'package.json'), JSON.stringify({ type: 'module' }))

writeFileSync(
  resolve(salida, 'config.json'),
  JSON.stringify(
    {
      version: 3,
      routes: [
        { src: '/(.*)', headers: CABECERAS_SEGURIDAD, continue: true },
        { src: '/assets/(.*)', headers: { 'cache-control': 'public, max-age=31536000, immutable' }, continue: true },
        { handle: 'filesystem' },
        { src: '/(api(?:/.*)?|acceso)', dest: '/api' },
      ],
    },
    null,
    2,
  ),
)

console.log('Listo: .vercel/output')
