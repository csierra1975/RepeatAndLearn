#!/bin/sh
# Replaces the whole database with a copy made by backup.sh. Stop the application first.
set -eu
[ $# -eq 1 ] && [ -f "$1" ] || { echo "Uso: npm run restore -- backups/fichero.dump" >&2; exit 1; }
file="$(cd "$(dirname "$1")" && pwd)/$(basename "$1")"
cd "$(dirname "$0")/.."
printf 'Se van a sustituir todas las cuentas y libros por los de la copia. Escribe SI para seguir: '
read -r answer
[ "$answer" = "SI" ] || { echo "No se ha cambiado nada."; exit 1; }
docker compose exec -T db pg_restore -U repeat -d repeat --clean --if-exists --single-transaction < "$file"
echo "Base de datos restaurada."
