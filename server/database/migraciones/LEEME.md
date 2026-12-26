# Migraciones

Cada cambio de la base de datos, de estructura o de datos, lleva aquí su fichero: `001-lo-que-cambia.sql`, `002-…`. Se ejecutan en ese orden, una sola vez en cada base de datos y cada una entera o nada.

1. Escribe el fichero con el cambio, conservando los datos de las personas. Una vez en `main` no se toca: si algo está mal, se arregla con otra migración.
2. Haz el mismo cambio en `../esquema.sql` (en su tabla) o en los datos: si son situaciones, en `server/content/situations` y luego `npm run bd:escribir-datos`.

Una prueba comprueba que una base de datos nueva y una antigua con las migraciones quedan iguales.
