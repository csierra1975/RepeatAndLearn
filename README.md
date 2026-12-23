# RepeatAndLearn

Aplicación web para practicar un idioma repitiendo frases. Angular en el navegador, Node (Fastify) en el servidor y PostgreSQL.

## Qué hay hecho (fases 1 a 4)

- Cuentas con correo y contraseña. Cada persona ve solo sus libros.
- Colecciones de libros (General, Restauración, Arte…). Cada libro tiene un nivel y un número que se calcula solo: primero los principiantes, luego medio y avanzado.
- Crear libros escribiendo frases, añadir más, corregirlas, escribir su traducción y borrarlas.
- Importar Excel, CSV, texto o JSON, y exportar en JSON.
- Traducción automática entre español, inglés y alemán con Opus-MT en el propio servidor. Se traduce en segundo plano y nunca pisa lo que hayas corregido.
- Páginas de 10, 25 o 50 frases, con la traducción oculta.
- Escuchar y repetir: play de página y de cada frase, pausa, cinco ritmos y uno personalizado.
- Orden al azar, con todo el libro o una cantidad de frases.
- Voz gratuita con Piper en el propio servidor. Los audios se guardan en `data/audio`.
- Corrección de voz opcional con Whisper en el propio servidor: nota por frase, lo que se ha oído y las palabras que faltan. Las grabaciones no se guardan.
- Progreso por página, páginas superadas y repaso de cada día.

La primera traducción de cada par de idiomas descarga su modelo (unos 110 MB) en `data/models`. En un equipo de 4 núcleos, 750 frases tardan unos 3 minutos y medio.

Las traducciones automáticas se marcan como tales. Conviene revisarlas: con frases hechas o palabras engañosas puede fallar ("Estoy constipado" sale como "I'm constipated").

Todavía no hay: recuperación de contraseña por correo, copias de seguridad ni despliegue.

El micrófono solo funciona en `http://localhost` o con HTTPS, así que desde un móvil hace falta publicar la aplicación con HTTPS.

La corrección de voz solo se ha probado con voces sintéticas. Antes de fiarse de las notas conviene probarla con unas 50 grabaciones reales y ajustar los umbrales (bien desde 80, casi desde 60).

## Mejoras para el futuro

- Usar DeepL, que traduce algo mejor, con una clave gratuita y un cupo por persona. El traductor está detrás de una interfaz (`server/src/translator.ts`), así que solo hay que añadir otra implementación.

## Ficheros que se pueden importar

- `.txt`: una frase por línea.
- `.csv` y `.xlsx` (primera hoja): la frase y, si quieres, su traducción en una segunda columna. Una primera fila con `es`, `en` o `de` indica el idioma de cada columna.
- `.json`: el formato de abajo.

## Arrancar en tu equipo

Necesitas Node 22.22.3 o posterior (recomendado Node 24), Python 3 para la voz, y Docker o un PostgreSQL propio. En Windows, usa WSL.

```sh
docker compose up -d     # base de datos
npm install
npm run voices           # instala la voz y Whisper y descarga sus modelos (unos 700 MB), solo una vez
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
