#!/bin/sh
# Saves the database (accounts, books and progress) to backups/. Audios and models can be made again.
set -eu
cd "$(dirname "$0")/.."
mkdir -p backups
file="backups/repeat-$(date +%Y%m%d-%H%M%S).dump"
docker compose exec -T db pg_dump -U repeat -Fc repeat > "$file.part"
mv "$file.part" "$file"
echo "Copia guardada en $file"
