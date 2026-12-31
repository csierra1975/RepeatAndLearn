#!/bin/sh
# Runs the migrations this database does not have yet, in order. Each one whole or not at all.
# By hand: npm run bd:migrar. On a server, docker-compose.prod.yml runs it before the app starts.
set -eu
cd /database
query() { psql -q -At -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" "$@"; }
if [ "$(query -c "SELECT to_regclass('migrations') IS NOT NULL")" != t ]; then
  echo "Esta base de datos es de antes de las migraciones. Si tienes una copia de seguridad, restáurala: npm run restore -- backups/FICHERO. Si no, puedes empezar de cero, que borra todo lo que tenga: npm run bd:crear" >&2
  exit 1
fi
count=0
for file in migraciones/*.sql; do
  [ -e "$file" ] || continue
  name="$(basename "$file" .sql)"
  [ -z "$(query -c "SELECT 1 FROM migrations WHERE name = '$name'")" ] || continue
  echo "Migración $name"
  query -1 -f "$file" -c "INSERT INTO migrations (name) VALUES ('$name')"
  count=$((count + 1))
done
if [ "$count" = 0 ]; then echo "La base de datos ya está al día."; else echo "Hecho. Migraciones ejecutadas: $count."; fi
