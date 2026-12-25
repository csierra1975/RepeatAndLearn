#!/bin/sh
# Saves the database (accounts, books and progress) to backups/, encrypted with BACKUP_PASSPHRASE, from the
# environment or from .env. Audios and models can be made again.
set -eu
umask 077
cd "$(dirname "$0")/.."
pass="${BACKUP_PASSPHRASE:-}"
[ -n "$pass" ] || pass="$(sed -n 's/^BACKUP_PASSPHRASE=//p' .env 2>/dev/null | tail -n 1)"
[ -n "$pass" ] || { echo "Falta BACKUP_PASSPHRASE en .env: sin ella la copia quedaría sin cifrar. Créala con: openssl rand -hex 32" >&2; exit 1; }
mkdir -p backups
file="backups/repeat-$(date +%Y%m%d-%H%M%S).dump.gpg"
plain="$(mktemp)"
trap 'rm -f "$plain" "$file.part"' EXIT
docker compose exec -T db pg_dump -U repeat -Fc repeat > "$plain"
printf '%s' "$pass" | gpg --batch --quiet --pinentry-mode loopback --passphrase-fd 0 --symmetric --cipher-algo AES256 --output "$file.part" "$plain"
mv "$file.part" "$file"
echo "Copia cifrada guardada en $file"
