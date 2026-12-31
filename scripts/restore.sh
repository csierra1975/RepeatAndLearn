#!/bin/sh
# Replaces the whole database with a copy made by backup.sh. Stop the application first. An encrypted copy
# needs the BACKUP_PASSPHRASE it was made with. The copy goes to a database of its own and is brought up to date
# there, so it can be from an older version, and if something fails the current database stays as it is.
set -eu
[ $# -eq 1 ] && [ -f "$1" ] || { echo "Uso: npm run restore -- backups/fichero.dump.gpg" >&2; exit 1; }
file="$(cd "$(dirname "$1")" && pwd)/$(basename "$1")"
cd "$(dirname "$0")/.."
printf 'Se van a sustituir todas las cuentas y libros por los de la copia. Escribe SI para seguir: '
read -r answer
[ "$answer" = "SI" ] || { echo "No se ha cambiado nada."; exit 1; }
dump="$file"
case "$file" in
  *.gpg)
    pass="${BACKUP_PASSPHRASE:-}"
    [ -n "$pass" ] || pass="$(sed -n 's/^BACKUP_PASSPHRASE=//p' .env 2>/dev/null | tail -n 1)"
    [ -n "$pass" ] || { echo "Falta BACKUP_PASSPHRASE." >&2; exit 1; }
    umask 077
    dump="$(mktemp)"
    trap 'rm -f "$dump"' EXIT
    printf '%s' "$pass" | gpg --batch --quiet --yes --pinentry-mode loopback --passphrase-fd 0 --output "$dump" --decrypt "$file"
    ;;
esac
new=repeat_restaurada
sql() { docker compose exec -T db psql -q -v ON_ERROR_STOP=1 -U repeat -d postgres "$@" < /dev/null; }
sql -c 'SET client_min_messages = warning' -c "DROP DATABASE IF EXISTS $new WITH (FORCE)" -c "CREATE DATABASE $new"
docker compose exec -T db pg_restore -U repeat -d "$new" --single-transaction < "$dump"
docker compose exec -T -e POSTGRES_DB="$new" db sh /database/migrar.sh < /dev/null
sql -c 'DROP DATABASE IF EXISTS repeat WITH (FORCE)' -c "ALTER DATABASE $new RENAME TO repeat"
echo "Base de datos restaurada."
