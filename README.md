# Oposición

Banco común de preguntas tipo test. El creador da de alta cada oposición y sus temas, con las reglas de ese examen. Quien tenga la app añade preguntas a esos temas y se examina.

La nota, los fallos y el repaso se quedan en el navegador de cada persona. Una pregunta fallada sale del repaso cuando se acierta dos veces seguidas. En blanco no resta.

## Arrancar

```bash
cd ~/Proyectos/oposicion
npm install
npm test
npm run dev
```

La app queda en `http://localhost:5173`. El banco es el archivo `data/oposicion.sqlite` de este servidor: quien abra esa dirección ve las mismas oposiciones, temas y preguntas.

La clave de creador está en `.env`, en `CLAVE_CREADOR`. En la app, entra en Creador y pégala en el aparato desde el que vas a dar de alta oposiciones. Si cambias la clave, reinicia el servidor.

Para servir la build:

```bash
npm run build
npm start
```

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

`correcta` es la letra (`A`, `B`, `C`…) o un número desde 1. `opciones` tiene que traer tantas respuestas como indique la oposición. Como máximo, 40 preguntas por envío. Un enunciado repetido en el mismo tema no se vuelve a guardar.

En Creador hay un botón que copia la instrucción para pegársela al modelo, junto con el temario.
