#!/usr/bin/env bash
# Restore a backup made by backup.sh (on the VM, as root).
#   sudo bash deploy/restore.sh --test <file>   restore into temporary databases, compare counts, drop them
#   sudo bash deploy/restore.sh <file>          replace the rental and auth databases (asks for confirmation)
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/wypozyczalnia}"
mode=restore
if [ "${1:-}" = "--test" ]; then mode=test; shift; fi
file="${1:?użycie: restore.sh [--test] <plik kopii>}"
[ -f "$file" ] || { echo "Brak pliku $file" >&2; exit 1; }

cd "$APP_DIR"
# root credentials: from .env on the server, development defaults locally; passed to the container
# by variable name only (docker exec -e NAME), so the password never shows up in the process list
if [ -f .env ]; then set -a; . ./.env; set +a; fi
export MONGO_ROOT_USER="${MONGO_ROOT_USER:-root}" MONGO_ROOT_PASSWORD="${MONGO_ROOT_PASSWORD:-dev-root-pass}"
compose() { ${COMPOSE:-docker compose -f docker-compose.yml -f docker-compose.prod.yml} "$@"; }
# tools run inside the mongo container as root (single-quoted on purpose – expanded by sh in the container)
restore() {
  compose exec -T -e MONGO_ROOT_USER -e MONGO_ROOT_PASSWORD mongo sh -c \
    'mongorestore -u "$MONGO_ROOT_USER" -p "$MONGO_ROOT_PASSWORD" --authenticationDatabase admin "$@"' mongorestore "$@"
}
js() {
  compose exec -T -e MONGO_ROOT_USER -e MONGO_ROOT_PASSWORD mongo sh -c \
    'mongosh -u "$MONGO_ROOT_USER" -p "$MONGO_ROOT_PASSWORD" --authenticationDatabase admin --quiet --eval "$1"' mongosh "$1"
}
counts() {
  js "['rental','auth'].forEach(d => { const x = db.getSiblingDB('$1' + d);
    print(d + ': ' + x.getCollectionNames().sort().map(c => c + '=' + x[c].countDocuments()).join(', ')) })"
}

if [ "$mode" = test ]; then
  restore --archive --gzip --quiet --nsInclude='rental.*' --nsInclude='auth.*' \
    --nsFrom='$db$.$coll$' --nsTo='restoretest_$db$.$coll$' < "$file"
  echo "--- kopia ($file):";   counts restoretest_
  echo "--- baza produkcyjna:"; counts ''
  js "db.getSiblingDB('restoretest_rental').dropDatabase(); db.getSiblingDB('restoretest_auth').dropDatabase()" >/dev/null
  echo "Test odtworzenia OK – tymczasowe bazy usunięte."
  exit 0
fi

read -r -p "Zastąpić bazy rental i auth danymi z $file? [t/N] " answer
[ "$answer" = t ] || { echo "Anulowano."; exit 1; }
# whole archive: mongorestore refuses --oplogReplay together with --nsInclude,
# and without the oplog replay the --oplog backup would not be point-in-time consistent
restore --archive --gzip --drop --oplogReplay < "$file"
echo "Odtworzono z $file."
