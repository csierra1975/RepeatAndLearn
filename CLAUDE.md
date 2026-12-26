# Normas del proyecto

## Base de datos

- Cada cambio de la base de datos, de estructura o de datos, lleva su migración en `server/database/migraciones`, que conserva los datos de las personas. Cómo se escribe: `server/database/migraciones/LEEME.md`.
- En el mismo cambio se ponen al día `server/database/esquema.sql` y `server/database/datos.sql`, que siempre crean la base de datos completa.
- La aplicación no cambia el esquema ni carga datos al arrancar.
- Si una migración tiene que borrar datos de las personas, se pregunta antes.
