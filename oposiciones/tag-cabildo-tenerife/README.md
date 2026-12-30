# Técnico/a de Administración General, Rama Jurídica · Cabildo de Tenerife

Base oficial de 500 preguntas tipo test del proceso extraordinario de estabilización adicional de empleo temporal (9 plazas, convocatoria de 23/12/2022, procedimiento SIA 2963539). Es material publicado por el Cabildo Insular de Tenerife en su sede electrónica.

`preguntas.json` se genera con `scripts/oposiciones/extraer-tag-tenerife.ts` a partir del Word de la base con las rectificaciones. No edites el JSON a mano: cambia el script o sus datos (`scripts/oposiciones/tag-tenerife.ts`) y vuelve a generarlo.

```bash
node scripts/oposiciones/extraer-tag-tenerife.ts "<ruta al .docx>" [respuestas-propuestas.json]
node scripts/oposiciones/importar.ts oposiciones/tag-cabildo-tenerife/preguntas.json --comprobar
node scripts/oposiciones/importar.ts oposiciones/tag-cabildo-tenerife/preguntas.json
```

En local, para la app (`npm run dev`) antes de importar: la base embebida de `data/pglite` solo admite un proceso a la vez.

## Reglas del examen

| Dato | Valor | Fuente |
| --- | --- | --- |
| Preguntas | 85: 80 evaluables y 5 de reserva. En la app, 80 | Reglas genéricas, base sexta g); instrucciones del ejercicio |
| Opciones | 3, una sola correcta | Reglas genéricas, base sexta e) |
| Tiempo | 126 minutos | Reglas genéricas, base sexta g) |
| Nota | De 0 a 10; aprueba con 5. Pesa un 60 % del concurso-oposición | Reglas genéricas, base sexta 1 b) |
| Penalización | Ninguna: los fallos no restan | Deducido (ver abajo) |

Las bases y las instrucciones no dicen nada de penalización. Las 62 notas publicadas el 17/7/2023 son todas múltiplos exactos de 0,125 = 10/80, que es lo que sale si cada acierto vale lo mismo y los fallos no restan.

## Respuestas

El Cabildo publicó la base sin soluciones. Solo hay respuesta oficial de las 85 preguntas que cayeron en el examen del 13/7/2023, en la plantilla del Tribunal Calificador. La 95 se anuló por un error de transcripción, así que quedan **84 respuestas oficiales**. Las preguntas sin respuesta llevan `correcta: null` y el importador no las sube.

## Rectificaciones

La resolución de 26/5/2023 rectificó las preguntas 46, 90, 99, 142, 144, 181, 194, 253, 261, 294, 301, 316, 351, 357, 367, 426, 427 y 435 y ratificó el resto de las impugnadas. No anuló ninguna. El Word ya trae la redacción rectificada; el script comprueba que cuadra con el PDF oficial. Además corrige cinco erratas del Word (`ERRATAS` en `tag-tenerife.ts`).

## Temas

La base no trae temas. Los bloques salen del orden de la propia base, que va por materias (`TEMAS` en `tag-tenerife.ts`).

## Fuentes

Todas en la sede electrónica del Cabildo de Tenerife, procedimiento [SIA 2963539](https://sede.tenerife.es/es/tramites-y-servicios/item/9269-convocatoria-publica-para-cobertura-de-nueve-plazas-de-tecnico-a-de-administracion-general-rama-juridica-proceso-extraord-estabilizacion-adicional-de-empleo-temporal-resolucion-de-fecha-23-de-diciembre-de-2022?codigoTramite=2963539) (tablón de anuncios):

- Reglas genéricas de la estabilización adicional, BOP de Santa Cruz de Tenerife n.º 147, 7/12/2022: <https://www.tenerife.es/documents/d/portal/aprobacion-de-las-reglas-genericas-que-regiran-las-bases-especificas-de-las>
- Anuncio 9566 (5/4/2023): base de datos de 500 preguntas.
- Anuncio 9786 (31/5/2023): rectificación de la base (y el Word con las rectificaciones).
- Anuncio 9938 (7/7/2023): instrucciones del único ejercicio.
- Anuncio 9992 (17/7/2023): plantilla de respuestas del cuestionario.
- Anuncio 9993 (17/7/2023): calificaciones y anulación de la pregunta 17 del cuestionario (95 de la base).

Cada anuncio se descarga también desde la API pública de la sede: `https://sede.tenerife.es/api/anuncios/<número>`.
