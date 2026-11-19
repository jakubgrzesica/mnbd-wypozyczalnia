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
mongo() { ${COMPOSE:-docker compose -f docker-compose.yml -f docker-compose.prod.yml} exec -T mongo "$@"; }
counts='["rental","auth"].forEach(d => { const x = db.getSiblingDB(PREFIX + d);
  print(d + ": " + x.getCollectionNames().sort().map(c => c + "=" + x[c].countDocuments()).join(", ")) })'

if [ "$mode" = test ]; then
  mongo mongorestore --archive --gzip --quiet --nsInclude='rental.*' --nsInclude='auth.*' \
    --nsFrom='$db$.$coll$' --nsTo='restoretest_$db$.$coll$' < "$file"
  echo "--- kopia ($file):";   mongo mongosh --quiet --eval "const PREFIX='restoretest_'; $counts"
  echo "--- baza produkcyjna:"; mongo mongosh --quiet --eval "const PREFIX=''; $counts"
  mongo mongosh --quiet --eval 'db.getSiblingDB("restoretest_rental").dropDatabase(); db.getSiblingDB("restoretest_auth").dropDatabase()' >/dev/null
  echo "Test odtworzenia OK – tymczasowe bazy usunięte."
  exit 0
fi

read -r -p "Zastąpić bazy rental i auth danymi z $file? [t/N] " answer
[ "$answer" = t ] || { echo "Anulowano."; exit 1; }
# whole archive: mongorestore refuses --oplogReplay together with --nsInclude,
# and without the oplog replay the --oplog backup would not be point-in-time consistent
mongo mongorestore --archive --gzip --drop --oplogReplay < "$file"
echo "Odtworzono z $file."
