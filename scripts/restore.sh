#!/bin/sh
# Replaces the whole database with a copy made by backup.sh. Stop the application first. An encrypted copy
# needs the BACKUP_PASSPHRASE it was made with.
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
docker compose exec -T db pg_restore -U repeat -d repeat --clean --if-exists --single-transaction < "$dump"
echo "Base de datos restaurada."
