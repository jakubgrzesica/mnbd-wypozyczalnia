# Wypożyczalnia wideo

Aplikacja webowa symulująca wypożyczalnię filmów, oparta na MongoDB, w architekturze mikrousług.
Projekt realizowany na przedmioty *Modelowanie Nierelacyjnych Baz Danych* oraz
*Przetwarzanie w chmurach obliczeniowych*.

Autor: Jakub Grzesica

## Architektura

```
przeglądarka ──HTTP──▶ frontend (nginx + React)
                         ├── /api/*  ──▶ api-service  :4000 ──┐
                         └── /auth/* ──▶ auth-service :4001 ──┤
                                api ◀── /internal/* ──▶ auth  │
                                                              ▼
                                         MongoDB 8 (replica set rs0)
                                         bazy: rental, auth
```

| Usługa         | Odpowiedzialność                                                        | Baza     |
| -------------- | ----------------------------------------------------------------------- | -------- |
| `frontend`     | GUI (React + Vite), reverse proxy nginx                                 | –        |
| `auth-service` | rejestracja, logowanie, hashowanie haseł (bcrypt), wydawanie tokenów JWT | `auth`   |
| `api-service`  | filmy, klienci, wypożyczenia, reguły biznesowe                          | `rental` |
| `mongo`        | MongoDB 8 jako jednowęzłowy replica set (transakcje)                    | –        |

Komunikacja między usługami:
- rejestracja: `auth-service` → `POST /internal/customers` w `api-service` (utworzenie profilu klienta),
- usunięcie klienta: `api-service` → `DELETE /internal/users/by-customer/:id` w `auth-service`.

Endpointy `/internal/*` wymagają nagłówka `x-internal-key` i nie są wystawione przez nginx.

## Model danych (MongoDB)

- `rental.movies` – tytuł (unikalny, bez rozróżniania wielkości liter), gatunek, reżyser, czas trwania,
  ocena 1–10, opis, aktorzy (tablica), data dodania.
- `rental.customers` – imię, nazwisko, adres, telefon, data rejestracji.
- `rental.rentals` – osadzony snapshot klienta i filmu, data wypożyczenia, planowanego i faktycznego zwrotu,
  flaga `active`. Indeks unikalny częściowy `{movie._id}` przy `active: true` gwarantuje, że film nie zostanie
  wypożyczony dwa razy jednocześnie.
- `auth.users` – login, hash hasła (bcrypt), rola (`admin`/`user`), powiązanie z klientem.

Wszystkie kolekcje mają walidację `$jsonSchema` (zob. [db/seed/seed.js](db/seed/seed.js)).

## Uruchomienie lokalne

Wymagany Docker Desktop.

```bash
docker compose up -d --build
```

Aplikacja: http://localhost:8080. MongoDB z hosta: `mongodb://localhost:27018/?directConnection=true`.

Konta demonstracyjne tworzone przez seed:

| Login                                                         | Hasło       | Rola  |
| ------------------------------------------------------------- | ----------- | ----- |
| `admin`                                                       | `Admin123!` | admin |
| `anowak`, `pwisniewski`, `kwojcik`, `mkaminski`, `tlewandowski` | `Haslo123!` | user  |

Reset danych: `docker compose down -v && docker compose up -d`.

### Tryb deweloperski (bez budowania obrazów)

```bash
docker compose up -d mongo mongo-seed
cd services/api-service && npm install && npm run dev
cd services/auth-service && npm install && npm run dev
cd services/frontend && npm install && npm run dev   # http://localhost:5173
```

## Testy

```bash
cd services/api-service && npm test
cd services/auth-service && npm test
```

Potok CI (GitHub Actions): testy jednostkowe obu usług → build frontendu → smoke test całego stosu
`docker compose`.

## Plan

- [x] Analiza wymagań, architektura, model danych
- [x] Szkielet mikrousług, docker compose, dane startowe
- [x] Logowanie/rejestracja (bcrypt, JWT), CRUD filmów i klientów w API
- [x] CI: testy jednostkowe, build, smoke test
- [ ] Wypożyczanie i zwroty (transakcje, limit 3 filmów, 2 dni)
- [ ] Pełne GUI administratora i klienta
- [ ] Infrastruktura Azure: Terraform (VM, sieć, NSG), Ansible (Docker, deploy)
- [ ] HTTPS (Caddy + Let's Encrypt)
- [ ] CD: automatyczne wdrożenie z GitHub Actions
- [ ] Testy e2e (Playwright) w potoku
