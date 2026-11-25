# Wypożyczalnia wideo

Aplikacja do obsługi wypożyczalni filmów: katalog, klienci, wypożyczenia i zwroty, panel administratora i klienta.
MongoDB, trzy usługi w kontenerach, wdrożenie na maszynę wirtualną w Azure (Terraform + Ansible) z potokiem CI/CD.

Wersja produkcyjna: https://mnbd-wypozyczalnia.denmarkeast.cloudapp.azure.com

## Architektura

```
internet ──HTTPS──▶ caddy ──▶ frontend (nginx + React)
                                 ├── /api/*  ──▶ api-service  :4000 ──┐
                                 └── /auth/* ──▶ auth-service :4001 ──┤
                         api-service ◀── /internal/* ──▶ auth-service  │
                                                                      ▼
                                                  MongoDB 7.0 (replica set rs0)
                                                  bazy: rental, auth
```

| Kontener       | Zadanie                                                              | Baza / użytkownik       |
| -------------- | -------------------------------------------------------------------- | ----------------------- |
| `caddy`        | HTTPS (Let's Encrypt), przekierowanie HTTP → HTTPS; tylko produkcja  | –                       |
| `frontend`     | GUI (React + Vite) w nginx, reverse proxy do usług                   | –                       |
| `auth-service` | rejestracja, logowanie, bcrypt, JWT, limit prób logowania            | `auth` / `auth_svc`     |
| `api-service`  | filmy, klienci, wypożyczenia (transakcje), reguły biznesowe          | `rental` / `api_svc`    |
| `mongo`        | MongoDB 7.0, jednowęzłowy replica set z plikiem klucza i hasłami     | –                       |
| `mongo-seed`   | jednorazowo zakłada kolekcje z walidacją i wgrywa dane startowe      | `root`                  |

Komunikacja między usługami (REST, nagłówek `x-internal-key`, poza zasięgiem nginx):
- rejestracja: `auth-service` → `POST /internal/customers` (tworzy profil klienta), przy błędzie kompensacja `DELETE`;
- usunięcie klienta: `api-service` → `DELETE /internal/users/by-customer/:id` (usuwa konto).

## Szybki start

Wymagany Docker Desktop.

```bash
docker compose up -d --build
```

- aplikacja: http://localhost:8080
- MongoDB (np. Compass): `mongodb://root:dev-root-pass@localhost:27018/?directConnection=true&authSource=admin`
  (port 27018, żeby nie kolidować z lokalną instalacją MongoDB)
- reset danych: `docker compose down -v && docker compose up -d`

Konta tworzone przez `db/seed/seed.js`:

| Login                                                           | Hasło       | Rola  |
| --------------------------------------------------------------- | ----------- | ----- |
| `admin`                                                         | `Admin123!` | admin |
| `anowak`, `pwisniewski`, `kwojcik`, `mkaminski`, `tlewandowski` | `Haslo123!` | user  |

Praca nad kodem bez budowania obrazów (baza w Dockerze, każda usługa w osobnym terminalu, z katalogu głównego):

```bash
docker compose up -d mongo mongo-seed
cd services/api-service && npm install && npm run dev     # :4000
cd services/auth-service && npm install && npm run dev    # :4001
cd services/frontend && npm install && npm run dev        # http://localhost:5173 (proxy do :4000/:4001)
```

## Zmienne środowiskowe

Usługi (domyślne wartości działają lokalnie):

| Zmienna            | Usługa            | Domyślnie                     | Opis                                         |
| ------------------ | ----------------- | ----------------------------- | -------------------------------------------- |
| `MONGO_URL`        | api, auth         | użytkownik usługi, `:27018`   | adres MongoDB z loginem i hasłem usługi      |
| `MONGO_DB`         | api, auth         | `rental` / `auth`             | nazwa bazy                                   |
| `JWT_SECRET`       | api, auth         | `dev-only-secret`             | klucz podpisu tokenów (musi być ten sam)     |
| `JWT_EXPIRES_IN`   | auth              | `2h`                          | ważność tokenu                               |
| `INTERNAL_KEY`     | api, auth         | `dev-internal-key`            | klucz endpointów `/internal/*`               |
| `API_SERVICE_URL`  | auth              | `http://localhost:4000`       | adres api-service                            |
| `AUTH_SERVICE_URL` | api               | `http://localhost:4001`       | adres auth-service                           |
| `BCRYPT_ROUNDS`    | auth              | `12`                          | koszt hashowania haseł                       |
| `PORT`             | api, auth         | `4000` / `4001`               |                                              |
| `TZ`               | api (Dockerfile)  | `Europe/Warsaw`               | strefa czasowa filtra po dniu wypożyczenia   |

Docker Compose / serwer (`.env`, na serwerze generowany przez Ansible – w `docker-compose.prod.yml` wszystkie są wymagane):

| Zmienna               | Opis                                                    |
| --------------------- | ------------------------------------------------------- |
| `SITE_ADDRESS`        | domena, dla której Caddy pobiera certyfikat             |
| `JWT_SECRET`          | jak wyżej                                               |
| `INTERNAL_KEY`        | jak wyżej                                               |
| `MONGO_ROOT_PASSWORD` | hasło `root` (seed, kopie zapasowe)                     |
| `MONGO_AUTH_PASSWORD` | hasło `auth_svc`                                        |
| `MONGO_API_PASSWORD`  | hasło `api_svc`                                         |
| `MONGO_REPLICA_KEY`   | zawartość pliku klucza replica set                      |

## API

Wszystkie `/api/*` wymagają nagłówka `Authorization: Bearer <token>`.

| Metoda i ścieżka                   | Kto        | Opis                                                                    |
| ---------------------------------- | ---------- | ----------------------------------------------------------------------- |
| `POST /auth/register`              | wszyscy    | konto + profil klienta, zwraca token                                    |
| `POST /auth/login`                 | wszyscy    | token JWT; 5 nieudanych prób / 15 min na IP + login → 429               |
| `GET /auth/me`                     | zalogowani | dane z tokenu                                                           |
| `GET /api/movies`                  | zalogowani | `q`, `genre`, `sort`, `order`, `onlyAvailable`; z polem `available`     |
| `GET /api/movies/:id`              | zalogowani | szczegóły (opis, ocena, obsada)                                         |
| `POST/PUT/DELETE /api/movies[/:id]`| admin      | 409 przy duplikacie tytułu i przy usuwaniu wypożyczonego filmu          |
| `GET /api/customers`               | admin      | `q`; z liczbą aktywnych wypożyczeń                                      |
| `GET /api/customers/me`            | user       | własny profil                                                           |
| `POST/PUT/DELETE /api/customers…`  | admin      | 409 przy usuwaniu klienta z aktywnymi wypożyczeniami                    |
| `GET /api/rentals`                 | zalogowani | admin wszystkie, user swoje; `q`, `movieId`, `title`, `date`, `status`, `sort`, `order` |
| `POST /api/rentals`                | zalogowani | `movieId` lub `title`; admin dodatkowo `customerId` lub `firstName` + `lastName` |
| `POST /api/rentals/:id/return`     | admin      | zwrot; ponowny zwrot → 409                                              |

Reguły: maks. 3 aktywne wypożyczenia na klienta, termin zwrotu = wypożyczenie + 48 h, jeden egzemplarz filmu.

## Model danych

- `rental.movies`, `rental.customers`, `rental.rentals`, `auth.users` – każda kolekcja z walidacją `$jsonSchema` (`db/seed/seed.js`).
- Wypożyczenie przechowuje kopię danych klienta i tytułu filmu (lista wypożyczeń bez złączeń); edycja klienta/filmu
  aktualizuje kopię w aktywnych wypożyczeniach.
- Indeksy (`services/api-service/src/db.js`): unikalny tytuł z collation `pl` (bez wielkości liter), unikalny indeks
  częściowy `movie._id` przy `active: true` (blokada podwójnego wypożyczenia), `customer._id + active`, `rentedAt`.
- Wypożyczenie w transakcji: zapis w dokumencie klienta → liczenie aktywnych → zapis wypożyczenia. Równoległe
  wypożyczenia tego samego klienta wchodzą w konflikt zapisu, MongoDB ponawia jedno i limit 3 jest zachowany.

## Testy

```bash
cd services/api-service && npm test                      # jednostkowe
cd services/auth-service && npm test
cd services/api-service && MONGO_URL="mongodb://localhost:27017/?directConnection=true" npm run test:integration
cd e2e && npm ci && PW_CHANNEL=chrome npx playwright test   # przy działającym docker compose
```

Testy integracyjne potrzebują MongoDB w trybie replica set **bez** haseł (w CI osobny kontener). Testy e2e
(Playwright) korzystają z kont demo i tworzą własne filmy/klientów z unikalnymi nazwami.

## Wdrożenie

```
infra/terraform   maszyna w Azure (sieć, NSG 22/80/443, publiczny IP z DNS, Ubuntu 24.04), stan w Azure Storage
infra/ansible     Docker na maszynie, kod z ostatniego commitu, .env z losowymi sekretami, docker compose, testy HTTPS
deploy/           Caddyfile, backup.sh, restore.sh
.github/workflows CI/CD
```

Infrastruktura (jednorazowo, wymaga `az login`):

```bash
cd infra/terraform
bash bootstrap-state.sh                         # konto Storage na stan + backend.hcl
terraform init -backend-config=backend.hcl
terraform apply
```

Wdrożenie ręczne (zwykle robi to CI/CD): `bash infra/ansible/deploy.sh` – wdraża ostatni **commit**, nie pliki z dysku.

Potok przy każdym pushu na `main`: testy jednostkowe → integracyjne (MongoDB) → build frontendu → walidacja
Terraform → `docker compose` + smoke test + e2e → wdrożenie Ansible z kluczem `DEPLOY_SSH_KEY` (sekret repozytorium).

Kopie zapasowe na serwerze: `mongodump --oplog` codziennie o 3:15 UTC i przed każdym wdrożeniem, 7 dni,
`/var/backups/wypozyczalnia`. Odtworzenie: `sudo bash /opt/wypozyczalnia/deploy/restore.sh [--test] <plik>`.

Dodatkowy klucz SSH (np. laptop): plik `.pub` do `infra/ansible/ssh_keys/` + commit. Nie do `infra/terraform/ssh_keys/` –
zmiana kluczy w Terraformie tworzy maszynę od nowa.

## Znane ograniczenia

- Brak stronicowania list filmów, klientów i wypożyczeń – wszystko idzie w jednej odpowiedzi.
- Wyszukiwanie przez `$regex` nie zawęża indeksu tytułu (indeks ma collation, regex jej nie używa) – baza przechodzi
  wszystkie klucze i dokumenty (`explain()`: 12/12 przy jednym wyniku).
- Tokenów JWT nie da się unieważnić: usunięty klient lub zmieniona rola działa do wygaśnięcia tokenu (2 h).
- Usuwanie klienta obejmuje dwie usługi bez wspólnej transakcji (najpierw konto, potem profil).
- Limit prób logowania jest w pamięci auth-service: restart go zeruje, nie zadziała przy kilku instancjach.
- Jeden węzeł MongoDB i jedna maszyna – brak wysokiej dostępności; kopie zapasowe leżą na tej samej maszynie.
- Każdy film ma jeden egzemplarz.
- Token przechowywany w `sessionStorage` – zamknięcie karty wylogowuje.

Autor: Jakub Grzesica
