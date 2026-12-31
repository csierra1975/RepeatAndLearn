#!/bin/sh
# Deletes the database, if there is one, and makes it again with its schema and what comes with the app.
# PostgreSQL's container runs it by itself the first time it starts, when it has no data yet, and never again.
# To run it by hand: npm run bd:crear
set -eu
cd /database
# With accounts in it, whoever runs it has to say so. PostgreSQL's container never gets here with any.
if [ "$(psql -At -U "$POSTGRES_USER" -d postgres -c "SELECT 1 FROM pg_database WHERE datname = '$POSTGRES_DB'")" = 1 ] &&
  [ "$(psql -At -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "SELECT to_regclass('public.users') IS NOT NULL")" = t ]; then
  accounts="$(psql -At -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c 'SELECT count(*) FROM users')"
  if [ "$accounts" != 0 ]; then
    echo "Se va a borrar la base de datos «$POSTGRES_DB» ENTERA, también las cuentas (hay $accounts). No se puede deshacer."
    printf 'Escribe BORRAR para seguir: '
    answer=
    read -r answer || true
    [ "$answer" = BORRAR ] || { echo; echo "No se ha cambiado nada."; exit 1; }
  fi
fi
psql -q -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d postgres \
  -c "SET client_min_messages = warning" \
  -c "DROP DATABASE IF EXISTS \"$POSTGRES_DB\" WITH (FORCE)" \
  -c "CREATE DATABASE \"$POSTGRES_DB\""
# The schema and the data already have what the migrations change, so they count as run.
{
  cat esquema.sql datos.sql
  for file in migraciones/*.sql; do
    [ -e "$file" ] || continue
    echo "INSERT INTO migrations (name) VALUES ('$(basename "$file" .sql)');"
  done
} | psql -q -v ON_ERROR_STOP=1 -1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"
echo "Hecho. La base de datos «$POSTGRES_DB» está creada, con su esquema y sus datos."
