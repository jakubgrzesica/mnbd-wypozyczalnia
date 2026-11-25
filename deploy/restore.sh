#!/usr/bin/env bash
# Odtwarzanie kopii zrobionej przez backup.sh (na serwerze, jako root).
#   sudo bash deploy/restore.sh --test <plik>   przywraca do baz tymczasowych, porównuje liczby, usuwa je
#   sudo bash deploy/restore.sh <plik>          podmienia bazy rental i auth (pyta o potwierdzenie)
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/wypozyczalnia}"
mode=restore
if [ "${1:-}" = "--test" ]; then mode=test; shift; fi
file="${1:?użycie: restore.sh [--test] <plik kopii>}"
[ -f "$file" ] || { echo "Brak pliku $file" >&2; exit 1; }

cd "$APP_DIR"
# hasło roota: na serwerze z .env, lokalnie domyślne deweloperskie; do kontenera idzie samą nazwą
# zmiennej (docker exec -e NAZWA), więc hasło nie pojawia się na liście procesów
if [ -f .env ]; then set -a; . ./.env; set +a; fi
export MONGO_ROOT_USER="${MONGO_ROOT_USER:-root}" MONGO_ROOT_PASSWORD="${MONGO_ROOT_PASSWORD:-dev-root-pass}"
compose() { ${COMPOSE:-docker compose -f docker-compose.yml -f docker-compose.prod.yml} "$@"; }
# narzędzia działają w kontenerze mongo jako root (apostrofy celowo – zmienne rozwija sh w kontenerze)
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
# całe archiwum: mongorestore nie pozwala łączyć --oplogReplay z --nsInclude,
# a bez odtworzenia oplogu kopia z --oplog nie byłaby spójna
restore --archive --gzip --drop --oplogReplay < "$file"
echo "Odtworzono z $file."
