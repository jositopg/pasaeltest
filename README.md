# Pasa el test

Banco común de preguntas tipo test. El creador da de alta cada oposición y sus temas, con las reglas de ese examen. Quien tenga la app añade preguntas a esos temas y se examina.

La nota, los fallos y el repaso se quedan en el navegador de cada persona. Una pregunta fallada sale del repaso cuando se acierta dos veces seguidas. En blanco no resta.

## Arrancar

```bash
cd ~/Proyectos/oposicion
npm install
npm test
npm run dev
```

La app queda en `http://localhost:5173`. En local, el banco es un Postgres embebido en `data/pglite` (no hay que instalar nada). Si pones `DATABASE_URL` en `.env`, usa esa base (por ejemplo, la de Supabase).

La clave de creador está en `.env`, en `CLAVE_CREADOR`. En la app, entra en Creador y pégala en el aparato desde el que vas a dar de alta oposiciones. Si cambias la clave, reinicia el servidor.

## Publicación

La app se publica en Vercel y el banco vive en Supabase (Postgres).

- `npm run build:vercel` genera `.vercel/output`: la web estática y una sola función que atiende `/api/*` y `/acceso`.
- En Vercel hacen falta dos variables: `DATABASE_URL` (cadena del «Transaction pooler» de Supabase, puerto 6543) y `CLAVE_CREADOR`.
- Las tablas se crean solas en la primera petición.
- Cada `git push` a `main` publica una versión nueva.

Para servir la build en un servidor propio: `npm run build && npm start`.

## Reglas de cada oposición

Al crearla se indican:

- cuántas preguntas tiene el examen
- cuántas opciones tiene cada pregunta
- cuántos fallos restan un acierto (0 si los fallos no restan)

El examen usa esas reglas y mezcla los temas. Si todavía no hay bastantes preguntas, sale con las que haya y la nota lo dice. La práctica muestra la explicación al responder y usa la misma penalización.

## Puerta de acceso

La app no redacta preguntas ni llama a ningún modelo. Desde fuera, con la clave, se consulta la estructura y se dejan preguntas ya escritas.

```bash
curl -s -H "Authorization: Bearer $CLAVE_CREADOR" http://localhost:5173/acceso

curl -s -H "Authorization: Bearer $CLAVE_CREADOR" \
  -H "content-type: application/json" \
  -d '{"temaId":"…","preguntas":[{"enunciado":"…","opciones":["a","b","c","d"],"correcta":"A","explicacion":"…","referencia":"art. 1"}]}' \
  http://localhost:5173/acceso
```

`correcta` es la letra (`A`, `B`, `C`…) o un número desde 1. `opciones` tiene que traer tantas respuestas como indique la oposición. Como máximo, 40 preguntas por envío. Una pregunta repetida en el mismo tema (mismo enunciado y mismas opciones, en cualquier orden) no se vuelve a guardar. El mismo enunciado con otras opciones es otra pregunta.

En Creador hay un botón que copia la instrucción para pegársela al modelo, junto con el temario.

## Importar una oposición entera

Para bases oficiales completas hay un importador por script, idempotente (se puede repetir sin duplicar nada):

```bash
node scripts/oposiciones/importar.ts oposiciones/tag-cabildo-tenerife/preguntas.json --comprobar   # simula y deshace
node scripts/oposiciones/importar.ts oposiciones/tag-cabildo-tenerife/preguntas.json
```

Usa `DATABASE_URL` (del entorno o de `.env`); sin ella, la base local de `data/pglite` (con el servidor de desarrollo parado). Crea o actualiza la oposición y sus reglas, crea los temas que falten en su orden, añade las preguntas nuevas y actualiza la respuesta, la explicación o la referencia de las que ya estaban. No borra nada. Cada oposición tiene su carpeta en `oposiciones/` con un README de fuentes.

## Antes de publicar

- **Datos legales.** Están en `src/legal.ts` (titular, domicilio, correo y dominio). Mientras falten, las páginas de aviso legal, privacidad y cookies lo avisan. Están en `#/legal/aviso`, `#/legal/privacidad` y `#/legal/cookies`, enlazadas en el pie.
- **Supabase en la UE.** La política de privacidad dice que la base está en la Unión Europea: crea el proyecto en una región europea (por ejemplo, Frankfurt).
- **Clave de creador.** Larga y aleatoria, por ejemplo `openssl rand -base64 32`.
- **Sin cookies ni analítica.** Si se añade alguna, hace falta banner de consentimiento y actualizar `#/legal/cookies`.

## Límites contra abusos

Por IP y cada 10 minutos: 30 envíos de preguntas sin clave y 10 intentos con una clave equivocada (tras ellos, también la buena espera). Responden 429. La cuenta vive en la memoria de cada instancia: frena a un abusón, no a un ataque distribuido.

En producción todas las respuestas llevan cabeceras de seguridad (`server/cabeceras.ts`): CSP, HSTS, nosniff, sin iframes.
