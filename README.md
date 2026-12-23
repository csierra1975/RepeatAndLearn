# RepeatAndLearn

Aplicación web para practicar un idioma repitiendo frases. Angular en el navegador, Node (Fastify) en el servidor y PostgreSQL.

## Qué hay hecho (fases 1 y 3)

- Cuentas con correo y contraseña. Cada persona ve solo sus libros.
- Colecciones de libros (General, Restauración, Arte…). Cada libro tiene un nivel y un número que se calcula solo: primero los principiantes, luego medio y avanzado.
- Crear libros escribiendo frases, añadir más, corregirlas, escribir su traducción y borrarlas.
- Importar y exportar libros en JSON.
- Páginas de 10, 25 o 50 frases, con la traducción oculta.
- Escuchar y repetir: play de página y de cada frase, pausa, cinco ritmos y uno personalizado.
- Orden al azar, con todo el libro o una cantidad de frases.
- Voz gratuita con Piper en el propio servidor. Los audios se guardan en `data/audio`.

Para escuchar una frase hace falta su traducción. Como todavía no hay traductor automático, escríbela a mano o importa un libro que la traiga, por ejemplo `ejemplos/el-dia-a-dia.json`.

Todavía no hay: traductor automático, ficheros Excel, CSV y de texto, corrección de voz, progreso ni recuperación de contraseña por correo.

## Arrancar en tu equipo

Necesitas Node 22.22.3 o posterior (recomendado Node 24), Python 3 para la voz, y Docker o un PostgreSQL propio. En Windows, usa WSL.

```sh
docker compose up -d     # base de datos
npm install
npm run voices           # instala Piper y descarga las voces (unos 200 MB), solo una vez
npm run build
npm start                # http://localhost:3000
```

El servidor lee las variables de `.env.example` del entorno; sin ellas usa los valores del ejemplo. Las tablas se crean solas al arrancar.

Para desarrollar, con recarga automática, en dos terminales: `npm run dev:server` y `npm run dev:web` (http://localhost:4200).

## Pruebas

Las voces son es_ES-davefx, en_GB-cori y de_DE-thorsten. Revisa la licencia de cada una antes de publicar la aplicación.

Las pruebas **borran los usuarios** de la base que usen, así que usa una aparte:

```sh
docker compose exec db createdb -U repeat repeat_test
npm test
```

## Formato JSON de un libro

```json
{
  "formatVersion": 1,
  "collection": "Restauración",
  "title": "En la cocina",
  "level": "principiante",
  "baseLanguage": "es",
  "phrasesPerPage": 25,
  "phrases": [
    { "id": "p0001", "text": { "es": "¿Qué hora es?", "en": "What time is it?" }, "automatic": ["en"] },
    { "text": { "es": "Tengo hambre." } }
  ]
}
```

Obligatorio: `formatVersion`, `baseLanguage` y el texto de cada frase en ese idioma. Sin `collection`, el libro va a General.
