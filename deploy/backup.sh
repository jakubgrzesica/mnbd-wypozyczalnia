#!/usr/bin/env bash
# Kopia zapasowa MongoDB na serwerze. Uruchamia ją cron co noc i Ansible przed każdym wdrożeniem.
# Trzyma kopie z ostatnich KEEP_DAYS dni.
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/wypozyczalnia}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/wypozyczalnia}"
KEEP_DAYS="${KEEP_DAYS:-7}"

file="$BACKUP_DIR/mongo-$(date +%Y%m%d-%H%M%S).archive.gz"
install -d -m 700 "$BACKUP_DIR"
trap 'rm -f "$file.tmp"' EXIT

cd "$APP_DIR"
# hasło roota: na serwerze z .env, lokalnie domyślne deweloperskie; do kontenera idzie samą nazwą
# zmiennej (docker exec -e NAZWA), więc hasło nie pojawia się na liście procesów
if [ -f .env ]; then set -a; . ./.env; set +a; fi
export MONGO_ROOT_USER="${MONGO_ROOT_USER:-root}" MONGO_ROOT_PASSWORD="${MONGO_ROOT_PASSWORD:-dev-root-pass}"

# --oplog: spójna kopia z jednej chwili, nawet gdy aplikacja w tym czasie zapisuje dane
${COMPOSE:-docker compose -f docker-compose.yml -f docker-compose.prod.yml} exec -T \
  -e MONGO_ROOT_USER -e MONGO_ROOT_PASSWORD mongo sh -c \
  'mongodump -u "$MONGO_ROOT_USER" -p "$MONGO_ROOT_PASSWORD" --authenticationDatabase admin --archive --gzip --oplog --quiet' \
  > "$file.tmp"
mv "$file.tmp" "$file"
chmod 600 "$file"

find "$BACKUP_DIR" -name 'mongo-*.archive.gz' -mtime +"$KEEP_DAYS" -delete
echo "$(date -Is) kopia OK: $file ($(du -h "$file" | cut -f1))"
