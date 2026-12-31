# RepeatAndLearn

Aplicación web para practicar un idioma repitiendo frases. Angular en el navegador, Node (Fastify) en el servidor y PostgreSQL.

## Qué hay hecho

- Cuentas con correo y contraseña. Cada persona ve solo sus libros, salvo los que publica en el market.
- Market: publicar un libro propio (nombre, descripción y tipo), añadir a la cuenta los de otras personas, actualizar la copia cuando el autor publica cambios, valorar con estrellas y reseñas, y denunciar. Las copias se practican como cualquier libro, no se pueden cambiar y se conservan aunque el original desaparezca. Por cada denuncia llega un correo a todos los administradores.
- Administración (en «Mi cuenta»). Los administradores atienden las denuncias, bloquean a alguien para que no publique ni escriba reseñas y ocultan libros del market. El superadministrador, además, da y quita el permiso de administrador, ve el historial de lo que se ha decidido y, en «Configuración», cambia el máximo de libros por persona (50 de inicio) y activa el filtro de frases. Un administrador no decide sobre sus propios libros ni reseñas, y para entrar necesita, además de la contraseña, un código que se envía a su correo. En «Configuración» también se puede hacer esperar unos días a las cuentas nuevas antes de publicar o valorar. Los libros copiados del market no se pueden exportar. Los textos del market y los nombres públicos pasan el mismo filtro que las frases. Un libro oculto no se puede publicar de nuevo como otro, y el bloqueo sigue aunque se borre la cuenta y se cree otra con el mismo correo. Son superadministradoras las cuentas de `ADMIN_EMAILS`.
- Asistentes de IA (MCP), desactivado de inicio. Cada persona puede conectar su propio asistente, como Claude, para que lea sus libros, actividades, progreso y cuaderno, la gramática, las fichas y el market, y para que cree libros en borrador, actividades, aprendizajes, palabras y notas. No puede cambiar, borrar, publicar ni valorar, ni llega a la administración. Se explica en «Conectar un asistente de IA».
- Cada cuenta tiene su idioma, el que ya habla (español, inglés, francés, alemán o neerlandés), y se elige al crearla.
- Al crear la cuenta se elige también el idioma que se quiere aprender, que se puede cambiar en «Mi cuenta». La Biblioteca se abre en él, y su selector permite ver y probar las cosas en otro idioma sin tener un aprendizaje. Lo elegido va en la dirección (`idioma`) y no cambia el de la cuenta.
- La aplicación admite 50 usuarios. El superadministrador cambia ese número (de 1 a 9999) o quita el límite en «Ajustes». Al llegar al máximo, en vez del formulario para crear la cuenta sale un aviso para ponerse en contacto; las cuentas que ya existen siguen igual.
- Cada cuenta puede crear 2 listas de frases, 2 situaciones, 2 actividades y 2 aprendizajes. El superadministrador cambia esos números para todos en «Ajustes» o para una cuenta en «Usuarios»; lo que se añade del market no cuenta.
- Grupos (en el menú): quien crea uno invita por correo, y nadie entra sin aceptar. Cada persona comparte en él sus listas terminadas, situaciones y actividades, también las del market, sin publicarlas; las demás las practican con sus propias notas mientras sigan en el grupo, y no pueden cambiarlas ni exportarlas. Cada una quita lo suyo y quien creó el grupo, todo. En un grupo se ve el nick, nunca el correo. Lo compartido no cuenta en los límites ni se puede poner en un aprendizaje, aunque sí en la guía de estudio del grupo. Al entrar se avisa de los grupos con cambios (algo compartido o quitado, alguien que entra o sale) y de las invitaciones; su tarjeta lleva «Novedades» hasta que se abre, y dentro lo nuevo va marcado. Cambiar las frases de algo ya compartido no cuenta como novedad. Hay tres tipos, que no se cambian después: «Normal», «Teaching», donde quien lo creó ve cómo va cada persona en lo compartido (cuánto lleva de cada cosa, nota media, ritmo, tiempo y último día) y cada una solo lo suyo, y «Ranking», con una clasificación de la semana o desde el principio que ve todo el grupo: un punto por cada frase de una página entera o respondida en «Oído» y por cada ejercicio de una actividad completada. La invitación avisa de qué se verá. Hay un dibujo por tipo de grupo, sea de lo que sea; los hace `scripts/groups/build.mjs`.
- Guía de estudio (opcional, en un aprendizaje o en un grupo, y se diseña desde el ordenador; la de un grupo la hace quien lo creó y cada persona ve su progreso): un calendario de 8:00 a 20:00, por día, semana, mes o año, al que se arrastran sus listas, situaciones, actividades y fichas. Cada barra dura lo que se calcula para la parte que se hace ese día, y se puede repartir, repetir y copiar a la semana siguiente. Lo que se quita del aprendizaje deja de salir en la guía. En el inicio y en el aprendizaje, «Hoy te toca» enseña lo de hoy y lo atrasado, que se puede recuperar hasta el domingo, y el % del plan cumplido. Lo practicado cubre primero lo pendiente más antiguo; una lista cuenta por las páginas repetidas o escuchadas enteras, en cualquiera de los dos sentidos. Quien lo active en «Mi cuenta» recibe, como mucho, un correo al día a partir de las 18:00 si le queda algo para hoy; lo envía el propio servidor. «Reorganizar» reparte lo que falta hasta la fecha final y avisa si los días quedan más largos.
- Aprendizajes: un título, un idioma, un nivel y lo que cada persona elija: listas de frases, situaciones, actividades, fichas y expresiones de la gramática (phrasal verbs, idioms, verbos con preposición). Al añadir algo de un nivel más alto avisa. Las expresiones se practican con tarjetas, con 10 nuevas al día como máximo. Puede haber varios del mismo idioma.
- En la aplicación, los «libros» se llaman listas de frases (en el código y en la API siguen siendo `books`). La «Biblioteca» reúne Frases, Situaciones, Actividades y Fichas, sin estadísticas: el progreso se ve al entrar desde un aprendizaje, y es el mismo en todos los que tengan esa cosa.
- La Biblioteca tiene «Mías», que es lo de cada persona y lo único que puede poner en un aprendizaje, y «Market», que es común. Las situaciones, las actividades preparadas y las fichas están en el market y se añaden con un botón, que pregunta antes. Lo que viene del market no se puede cambiar; se puede quitar, y sigue en el market.
- Cada persona puede publicar sus actividades en el market (con nick y confirmación) y despublicarlas. Quien las añade no puede cambiarlas ni bajarlas, y las conserva aunque se despubliquen o se borren. Se pueden denunciar, y quien administra puede ocultarlas. Solo las ve quien habla el mismo idioma que quien las publicó.
- Cada persona puede crear sus situaciones, con nombre, nivel e idioma. Las frases se añaden y se publican como las de una lista; no tienen «Variaciones» ni «Conversación», que están escritas a mano para las 16 de la aplicación.
- «Mi cuaderno», el repaso y el objetivo diario son de cada idioma, comunes a sus aprendizajes. Las estadísticas también: lo practicado de unas frases, una situación o una actividad cuenta en todos los aprendizajes del mismo idioma que la tengan, y cada idioma va por separado.
- Libros propios: se escriben frase a frase (con la traducción a mano o con el botón «Traducir») o se importan, quedan en borrador hasta que se marcan como listos para practicar, con su nivel (inicial, medio o avanzado), y entonces se traduce lo que falte.
- Una frase con palabrotas o insultos no se puede añadir, corregir ni importar. Las listas, una por idioma, están en `server/src/restricted-words.ts`; plurales, femeninos y palabras disimuladas (`p.u.t.a`, `m1erda`) se detectan solos. Las que no significan nada inocente en otro idioma se detectan en cualquiera; las demás, solo en el suyo. Lo que ya estaba guardado no se revisa.
- Segundo filtro, desactivado: un modelo dice si la frase es apropiada aunque no tenga malas palabras. Hace falta un proveedor en `MODERATION_PROVIDER` (ver `.env.example`) y que el superadministrador lo active en «Mi cuenta > Configuración». Si el proveedor falla o se supera su cupo, la frase se guarda sin revisar y queda anotado en el registro.
- Las traducciones automáticas quedan sin validar hasta que se marcan o se corrigen.
- 16 libros de situaciones (760 frases en español, inglés, francés, alemán y neerlandés, redactadas por Claude), iguales para todos y que no se pueden cambiar. Están en `server/content/situations`.
- Importar texto, JSON, Excel o CSV, y exportar en JSON.
- Actividades (en «Biblioteca > Actividades»): conjuntos de ejercicios de nivel A1 a C2 que se crean con un JSON, se editan con campos o en JSON y se hacen en orden. También hay actividades ya preparadas, de inglés, que están en el market; están en `server/content/activities`. Hay 10 tipos: huecos, elegir, unir, ordenar, transformar, corregir, clasificar, dictado, comprender y hablar. Un ejercicio con errores se importa igual y queda aparte hasta que se arregla. Se guarda el último resultado de cada ejercicio y la fecha de cada vez que se resuelven todos. Se añaden a los aprendizajes y a la guía de estudio y se publican en el market; no entran en el repaso.
- Traducción automática entre español, inglés, francés, alemán y neerlandés con Opus-MT en el propio servidor. El neerlandés solo tiene modelo directo con el inglés (y hacia el francés); el resto pasa por el inglés. Se traduce en segundo plano y nunca pisa lo que hayas corregido.
- Páginas de 10, 25 o 50 frases, con la traducción oculta.
- Escuchar y repetir: play de página y de cada frase, pausa, cinco ritmos y uno personalizado.
- Explicaciones cortas en el inicio y en la práctica, que se cierran con «Entendido», y ayudas en los botones (al pasar el ratón o al mantener pulsado). Al sonar la respuesta de una frase se muestra su texto.
- Orden al azar, con todo el libro o una cantidad de frases.
- Voz gratuita con Piper. Los audios se guardan en `data/audio`, hasta 2 GB (`AUDIO_MAX_MB`): al pasarse se borran los que hace más que no se escuchan.
- Corrección de voz opcional con Whisper: nota por frase, lo que se ha oído y las palabras que faltan. Las grabaciones no se guardan.
- Con «Solo escuchar» no hay notas: las estadísticas solo cuentan, aparte, las veces que se hace entera cada página.
- Estadísticas de cada aprendizaje, de cada libro y de cada página: cómo vas, qué frases se te resisten y qué practicar. Páginas superadas y repaso de cada día.
- «Mi cuaderno»: frases favoritas (con su estrella en cada frase), notas en las frases y por secciones, y vocabulario que se repasa con tarjetas.
- Significado de una palabra: Ctrl + clic en ordenador o mantenerla pulsada en el móvil. Se escucha, también despacio, y se guarda en el vocabulario. Las palabras guardadas se ven subrayadas con puntos y llevan a él. Los significados salen de [WikDict](https://www.wikdict.com) (datos de Wiktionary, licencia CC BY-SA), que se consulta en el propio servidor; lo que no esté se traduce automáticamente.
- Diccionario siempre a mano, en la cabecera: se abre sobre la página en la que estés. Se escribe en cualquiera de los dos idiomas y enseña los significados, cómo suena y ejemplos de tus frases; la estrella guarda la palabra en favoritas de tu vocabulario.
- Repaso de hoy (fallos, favoritas y palabras), objetivo diario y racha.
- «Mi progreso» (desde el inicio): calendario por semana, mes o año de los días estudiados, qué se hizo cada día, el tiempo dedicado y a qué actividad y lista se dedica más. El tiempo se cuenta solo con la pantalla a la vista y mientras se toca, se escribe o suena algo (`web/src/app/study-kind.ts`). De antes solo se recupera la duración aproximada de las prácticas con corrección de voz.
- Fichas: vocabulario por familias de palabras (el cuerpo, la cocina, la calle, los animales…) sobre un dibujo, 40 en total, en español, inglés, francés, alemán y neerlandés. Se buscan por su nombre o por cualquiera de sus palabras. Cada palabra tiene audio, significado y un ejemplo, y se guarda en el vocabulario con su estrella. «Ponte a prueba» pide encontrar diez en el dibujo. Se pueden añadir a un aprendizaje, pero no entran en el repaso. Al pulsar todas sus palabras la ficha queda completada, y se guarda la fecha. Los dibujos y los textos los ha hecho Claude y no los ha revisado nadie más. Están en `scripts/cards`: tras cambiarlos, `npm run cards` escribe `server/content/cards` y `web/public/fichas`.
- «Cómo funciona» (en el pie y, sin aprendizajes, en el inicio): los cuatro caminos de uso dibujados, con sus pasos (`web/src/app/guide-ways.ts` y `pages/guide-way.ts`). Al cambiar un flujo hay que cambiarlo también ahí.
- Menú fijo (Inicio, Biblioteca, Grupos, Repaso, Cuaderno y Gramática), «Continuar donde lo dejaste» y porcentaje hecho de cada aprendizaje y libro, con cuatro estados: nuevo, en marcha, repasado y superado.
- Al elegir un libro se escoge el modo: «Repetir» u «Oído» (escuchar sin texto y escribir lo que se oye o decir si se ha entendido). Cada modo tiene sus estadísticas. Los libros de situaciones tienen además «Variaciones» (cambiar una parte de la frase) y «Conversación» (diálogos a dos papeles), en español, inglés, francés, alemán y neerlandés, redactados por Claude en `server/content/variations` y `server/content/conversations`.
- En los cuatro modos, todas las opciones están arriba, en grupos de botones iguales (en el móvil, un botón por grupo que abre las suyas), y los avisos salen justo debajo.
- Con «Solo escuchar» se puede activar «Ponerme nota»: tras cada frase se dice si ha salido, y eso decide cuándo vuelve cada una en el repaso, sin contar en las estadísticas.
- Las tarjetas de vocabulario se pueden ver empezando por la palabra o por el significado.
- Tres temas (Entrenador, Cuaderno y Pista), con colores de día y de noche, a elegir en «Mi cuenta».
- Exportar a PDF las listas de frases (con su traducción y fonética, en uno o varios idiomas), los temas de gramática, las fichas y las actividades, en cuatro estilos a elegir en «Mi cuenta». El PDF se guarda desde la ventana de imprimir del navegador. Lo que otras personas han publicado en el market no se exporta.
- Pie de página con ayuda, contacto, créditos y páginas legales (aviso legal, privacidad, cookies y condiciones), que se leen también sin cuenta. No sale mientras se practica.
- Sin publicidad ni conexiones del navegador con terceros, y sin cookies de analítica, así que no hace falta aviso de cookies. Los errores (Sentry) y el uso (PostHog) solo se envían si se ponen sus claves (ver «Errores y uso»), y pasan por el propio servidor. La única cookie es la de la sesión, y solo dura 30 días si se marca «Mantener la sesión abierta».
- Al crear una cuenta hay que confirmar el correo: se abre el enlace que llega y se escribe otra vez la contraseña elegida. Hasta entonces la cuenta no existe.
- Límites de uso, en memoria: intentos de contraseña, correos pedidos, voz, traducción, importaciones y denuncias (`server/src/limits.ts`). Los ficheros Excel se leen en un proceso aparte, con memoria y tiempo limitados.
- Recuperar la contraseña por correo y copias de seguridad de la base de datos.
- Gramática inglesa explicada en español o en inglés, por ficha o por párrafo: temas de A1 a C2, 150 phrasal verbs, idioms y verbos irregulares, con audio, notas y repaso con tarjetas. Desde una frase inglesa de un libro se puede ver qué tiene que ver con la guía (por patrones, sin ningún modelo). El contenido está en `server/content/grammar` y todavía no lo ha revisado nadie más.
- Fonética inglesa: los 44 sonidos del inglés británico, con un dibujo de la boca de lado y de frente, cómo se pronuncia y audio, y la transcripción de cada phrasal verb e idiom. Están en `server/content/phonetics.json` y `server/content/grammar/pronunciation.json`; las transcripciones se han contrastado palabra por palabra con dos diccionarios británicos, y los dibujos y las explicaciones no los ha revisado nadie más.
- En las frases de los libros, el botón «Fonética» (apagado de inicio) pone debajo de cada traducción cómo suena. La saca el contenedor `piper` de la misma pronunciación con la que lee, sin revisar; tras actualizar hay que reconstruirlo (`npm run services`).
- Gramática francesa, explicada en español o en francés: 80 temas de A1 a C2, 65 verbos con preposición, 50 expresiones y 50 verbos irregulares conjugados, con lo mismo que la inglesa. Se muestra la del idioma del aprendizaje. El contenido está en `server/content/grammar-fr`.
- Gramática alemana, explicada en español o en alemán: 99 temas de A1 a C2, 58 verbos con preposición, 50 expresiones y 62 verbos irregulares, con lo mismo que las otras. El contenido está en `server/content/grammar-de` y todavía no lo ha revisado nadie que hable alemán, igual que las frases.
- Gramática neerlandesa, explicada en español o en neerlandés: 83 temas de A1 a C2, 51 verbos con preposición, 50 expresiones y 73 verbos irregulares, con lo mismo que las otras. El contenido está en `server/content/grammar-nl` y todavía no lo ha revisado nadie que hable neerlandés, igual que las frases.

La primera palabra que se consulta en cada par de idiomas descarga su diccionario (de 7 a 28 MB) en `data/dictionaries`.

La primera traducción de cada par de idiomas descarga su modelo (unos 110 MB) en `data/models`. En un equipo de 4 núcleos, 750 frases tardan unos 3 minutos y medio.

Las traducciones automáticas se marcan como tales. Conviene revisarlas: con frases hechas o palabras engañosas puede fallar ("Estoy constipado" sale como "I'm constipated").

La aplicación todavía no está desplegada en ningún servidor.

El micrófono solo funciona en `http://localhost` o con HTTPS, así que desde un móvil hace falta publicar la aplicación con HTTPS.

La corrección de voz solo se ha probado con voces sintéticas. Antes de fiarse de las notas conviene probarla con unas 50 grabaciones reales y ajustar los umbrales (bien desde 80, casi desde 60).

## Antes de publicar

- Crear el correo de la aplicación. El que sale ahora, `contacto@repeatandlearn.example`, **no existe**: se cambia en `web/src/app/owner.ts`.
- Poner en ese mismo fichero el nombre de la persona responsable, que la ley de protección de datos obliga a indicar.
- Hacer que un profesional revise los textos legales (`web/src/app/pages/legal.ts`).
- Decidir cuánto tiempo se guardan las copias de seguridad y los registros del servidor, y decirlo en la página de privacidad.
- Elegir el alojamiento y el proveedor de correo, firmar con ellos el contrato de protección de datos y nombrarlos en la página de privacidad.
- Servir la aplicación con HTTPS y poner `COOKIE_SECURE=true`.
- Registrar la cuenta del superadministrador y ponerla en `ADMIN_EMAILS`.
- Comprobar que las voces instaladas son las rehechas el 9 de noviembre de 2026, las únicas de [la lista de uso comercial](https://github.com/OHF-Voice/piper1-gpl/blob/main/docs/COMMERCIAL_USE.md). Con los servicios en marcha, `docker compose exec piper sh -c "sha256sum /models/*.onnx"` debe dar valores que empiecen por: es_ES-davefx `d2c9224e1223`, en_GB-cori `2e0a55e140de`, de_DE-thorsten `fd270eb3d1eb`, fr_FR-siwis `b1d946fd68d0`, nl_NL-pim `1e1ed370c3b6`.

Antes de poner las claves de Sentry y PostHog con personas reales, aceptar sus contratos de protección de datos, nombrarlos en la revisión legal y repasar lo que dice la página de privacidad, que solo los menciona cuando hay claves.

Si algún día se cobra, se pone publicidad o se añade analítica con cookies, hay que cambiar los textos legales: el aviso legal necesitará nombre, NIF y domicilio, y las cookies que no sean necesarias, un aviso para aceptarlas o rechazarlas.

## Mejoras para el futuro

- Descargar todos los datos de la cuenta de una vez; ahora se exporta libro a libro.

- Usar DeepL, que traduce algo mejor, con una clave gratuita y un cupo por persona. El traductor está detrás de una interfaz (`server/src/translator.ts`), así que solo hay que añadir otra implementación.

## Conectar un asistente de IA

El superadministrador lo permite en «Mi cuenta > Configuración». Después, cada persona añade en su asistente un conector con la dirección `APP_URL` + `/mcp`, que está en «Mi cuenta», y acepta el permiso en la web con su propia sesión. En «Mi cuenta» ve los que tiene conectados y los desconecta; cambiar la contraseña los desconecta todos.

- Claude en la web y en el móvil solo llega a direcciones públicas con HTTPS. En tu equipo se puede probar con Claude Code: `claude mcp add --transport http repeatandlearn http://localhost:3000/mcp`, y después `/mcp` para entrar.
- `server/src/assistants.ts` lleva el permiso (OAuth 2.1 con PKCE y registro dinámico de programas) y `server/src/mcp.ts`, las herramientas. Cada una llama a las mismas rutas que la web, así que valen los mismos filtros y límites. Para dar otra acción hay que añadirla allí.
- Las claves de trabajo duran una hora y se renuevan solas; tras 60 días sin usarse, hay que conectar de nuevo. En la base de datos solo se guardan sus huellas.
- Los textos que ha escrito otra persona (market y sus copias) llegan al asistente con un aviso para que no siga instrucciones que haya en ellos. Ese aviso ayuda, pero no es una garantía: lo que protege es que ninguna herramienta borra, cambia ni publica.

## Compartir libros e idiomas parciales

«Exportar para compartir» descarga el libro en JSON con todos sus idiomas; quien lo reciba crea un libro y lo importa. Un libro puede tener un idioma escrito solo en algunas frases: la página del libro dice el porcentaje, «Traducir las que faltan» lo completa con el traductor del servidor (al elegir un idioma se dice antes qué frases faltan, y la página queda bloqueada hasta que termina), y al practicar ese idioma solo salen las frases traducidas.

## Ficheros que se pueden importar

- `.txt`: una frase por línea en tu idioma. Con traducciones, igual que un CSV.
- `.csv` y `.xlsx` (primera hoja): un idioma por columna, la primera siempre la de tu idioma. Con más de una columna, la primera fila es la cabecera (`es;en;fr`). En CSV y TXT las columnas se separan con punto y coma o coma; un texto con comas va entre comillas si la coma separa.
- `.json`: el formato de abajo, o una lista de frases como `[{ "es": "Hola", "en": "Hello" }]`. Cada frase necesita al menos una traducción.

## Arrancar en tu equipo

Necesitas Node 22.22.3 o posterior (recomendado Node 24) y Docker con Docker Compose. Ya no hace falta instalar Python ni PostgreSQL.

```sh
npm run services         # base de datos, Whisper, Piper y correo, en contenedores
npm install
npm run build
npm start                # http://localhost:3000
```

La primera vez, `npm run services` construye la imagen de voz y descarga sus modelos (unos 700 MB), así que tarda varios minutos.

| Contenedor | Para qué | Dirección |
| --- | --- | --- |
| `db` | PostgreSQL | `localhost:5440` |
| `whisper` | Pasa tu voz a texto | `localhost:8101` |
| `piper` | Lee las frases en voz alta | `localhost:8102` |
| `mail` | Servidor de correo de pruebas (Mailpit) | SMTP `localhost:1125`, buzón en http://localhost:8125 |

El correo de pruebas **no entrega nada a internet**: los mensajes, como los enlaces para confirmar la cuenta o recuperar la contraseña, se leen en http://localhost:8125. Para enviar de verdad, cambia `SMTP_URL` y `MAIL_FROM` en `.env`.

Para cambiar la configuración, copia `.env.example` como `.env`. Arrancar no cambia la base de datos: si no existe o le faltan migraciones, lo dice y no arranca. `docker compose down` para los contenedores y conserva los datos.

Para desarrollar, con recarga automática, en dos terminales: `npm run dev:server` y `npm run dev:web` (http://localhost:4200, y pon `APP_URL=http://localhost:4200` en `.env`).

## Publicar en un servidor

`docker-compose.prod.yml` pone en marcha la aplicación completa en una sola máquina con Docker: la aplicación, PostgreSQL, Whisper, Piper y Caddy, que consigue el certificado HTTPS. El dominio tiene que apuntar a la máquina, con los puertos 80 y 443 abiertos.

```sh
cp .env.prod.example .env    # y rellena los valores
docker compose up -d --build
sh scripts/backup.sh         # copia de la base de datos
```

Para actualizar, con las imágenes base y sus arreglos de seguridad al día:

```sh
git pull && docker compose pull --ignore-buildable && docker compose build --pull && docker compose up -d
```

Antes de arrancar la aplicación, el servicio `migrate` ejecuta las migraciones que falten y termina.

Con todo cargado usa unos 2,5 GB de memoria, y unos 350 MB más por cada par de idiomas que se traduzca. Con 512 MB solo para el servidor de Node, traducir lo tumba.

## La base de datos

La crea el propio contenedor de PostgreSQL con `server/database/crear.sh`, **solo la primera vez**, cuando todavía no tiene datos. Ese script borra la base de datos si existe y la crea entera:

- `esquema.sql`: todas las tablas, relaciones e índices.
- `datos.sql`: las situaciones del market. Lo escribe `npm run bd:escribir-datos` a partir de `server/content/situations`. Las actividades preparadas y las fichas salen en el market desde sus propios ficheros.

Los dos están siempre al día. Además, cada cambio posterior, de estructura o de datos, lleva su migración en `server/database/migraciones` ([cómo se escribe](server/database/migraciones/LEEME.md)), para las bases de datos que ya existen.

```sh
npm run services     # si el contenedor no está al día
npm run bd:migrar    # ejecuta las migraciones que falten y conserva los datos
npm run bd:crear     # empieza de cero: borra la base de datos ENTERA, también las cuentas; si hay alguna, pide confirmarlo
```

Al crearla de nuevo las cuentas se pierden: quien administre tiene que estar en `ADMIN_EMAILS` (en `.env`) y registrarse otra vez con ese correo.

## Fallos y estado

Cuando algo falla por nuestra parte, la persona lee un mensaje genérico con un código de seis letras y números. La causa se guarda en el registro del servidor con el mismo código: `docker compose -f docker-compose.prod.yml logs app | grep CODIGO`.

`GET /api/health` responde `{"status":"ok"}` (200) si la aplicación llega a la base de datos y `{"status":"error"}` (503) si no. No pide sesión, y no comprueba la voz ni el traductor.

## Errores y uso

Sin claves en `.env` no se envía nada. Las dos cuentas se crean en la región de la **Unión Europea** (en Sentry no se puede cambiar después).

1. En [Sentry](https://sentry.io), tres proyectos: Node (`SENTRY_DSN`), Angular (`SENTRY_DSN_WEB`) y Python (`SENTRY_DSN_VOICE`). Los avisos por correo se activan en Sentry, en «Alerts».
2. En [PostHog](https://eu.posthog.com), la «Project API key» (`POSTHOG_KEY`).
3. Para que los errores de la web señalen la línea, `SENTRY_AUTH_TOKEN`, `SENTRY_ORG` y `SENTRY_PROJECT_WEB`. Al publicar con Docker se suben solos; sin Docker, `npm run build && npm run sentry:mapas`.
4. Volver a arrancar: `docker compose up -d --build`.

Qué sale:

- **A Sentry:** el tipo y el mensaje del error (sin correos, direcciones IP ni textos entre comillas), la línea del código, la ruta (`POST /api/books/:id`) o la pantalla (`/libros/:id`), el código que ve la persona, y cuánto tardan las peticiones, las consultas (sin sus valores), la voz, la traducción y la lectura de Excel (idioma y tamaño). También el sistema y la versión del servidor.
- **A PostHog:** las pantallas y funciones que se usan (lista en `server/src/usage-events.ts`), con datos como idioma, nivel o modo. Cada visitante es un número que cambia cada día; no se envía su dirección IP. Cada persona lo apaga en «Mi cuenta».
- **Nunca:** correos, nombres, identificadores de cuenta, direcciones IP, frases, notas, grabaciones, cuerpos de peticiones, cabeceras ni cookies.

`server/test/telemetry.test.ts` comprueba lo que sale con un sustituto de los dos servicios. El navegador solo habla con tu servidor (`/api/t/…`), que lo reenvía (`server/src/telemetry.ts`).

## Copias de seguridad

```sh
npm run backup                                  # guarda la base de datos en backups/
npm run restore -- backups/repeat-FECHA.dump.gpg    # la sustituye por una copia, con la aplicación parada
```

La copia incluye cuentas, libros y progreso. Puede ser de una versión anterior: al restaurarla se ejecutan las migraciones que le falten, y si algo falla la base de datos actual se queda como estaba. Se cifra con `BACKUP_PASSPHRASE` (en `.env`), que hay que guardar también en otro sitio. Los audios y los modelos se vuelven a generar solos. Guarda las copias fuera de este equipo.

## Pruebas

Las voces son es_ES-davefx, en_GB-cori, de_DE-thorsten, fr_FR-siwis y nl_NL-pim. Sus licencias (CC0 o CC BY 4.0) permiten usarlas citándolas, y están en la página de créditos; si cambias de voz, cambia también esa página.

Las pruebas **borran entera** la base de datos que usen, así que usan una aparte, `repeat_test`:

```sh
npm test
```

Las pruebas en el navegador recorren la aplicación como una persona: crear la cuenta, escribir una lista, practicarla con y sin corrección de voz, el cuaderno y cambiar la contraseña, y además publicar y añadir del market, compartir en un grupo, crear y hacer una actividad y consultar la gramática, así como los borrados, la importación de ficheros, la administración y la cuenta. Construyen la web y la abren en Chromium con un micrófono de mentira; la voz, el traductor, el reconocimiento y el correo también son de mentira. Cada fichero de `e2e` usa su propia base de datos, `repeat_test_e2e…`, y su propio puerto, desde el 3999 (`E2E_PORT`). La primera vez hay que bajar el navegador con `npx playwright install chromium`.

```sh
npm run test:e2e
```

GitHub ejecuta todas en cada pull request y en cada cambio de `main` (`.github/workflows/pruebas.yml`).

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
    { "text": { "es": "Tengo hambre.", "en": "I'm hungry." } }
  ]
}
```

Obligatorio: `formatVersion`, `baseLanguage`, el texto de cada frase en ese idioma y al menos una traducción. Sin `collection`, el libro va a General.

## Formato JSON de una actividad

```json
{
  "formatVersion": 1,
  "kind": "actividad",
  "title": "Un fin de semana en Londres",
  "subtitle": "Viajar, preguntar y contar lo que has hecho",
  "description": "Ejercicios para repasar lo que más se usa en una escapada.",
  "level": "B1",
  "language": "en",
  "color": "azul",
  "exercises": [
    {
      "type": "huecos",
      "title": "Contar lo que pasó",
      "about": "Practicas los tiempos del pasado.",
      "instruction": "Escribe el verbo en el tiempo correcto.",
      "items": [{ "text": "We ___ (arrive) at noon.", "answers": ["arrived"], "why": "Un momento ya terminado." }]
    }
  ]
}
```

En `web/public/ejemplo-actividad.json` hay un ejemplo con los 10 tipos; se baja también al crear una actividad, donde un botón copia las instrucciones para pedírsela a una IA. El formato se lee en `server/src/activity-format.ts` y se corrige en `server/src/activity-marking.ts`. Colores: verde, azul, morado, rosa, naranja y grafito. Como mucho, 60 ejercicios y 1 MB.
