# Buduje dokumentację projektu (PDF): strona tytułowa z formularza prowadzącej + rozdziały wg ocen.
# Uruchomienie: python docs/dokumentacja/build.py   (wymaga Chrome, pypdf, reportlab)
import html, os, re, subprocess, sys
from pathlib import Path
import pypdf
from reportlab.lib.pagesizes import A4
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas

sys.stdout.reconfigure(encoding='utf-8')
DIR = Path(__file__).resolve().parent
SHOTS, PROOF = DIR / 'zrzuty', DIR / 'dowody'
TITLE_PDF = DIR / 'strona-tytulowa.pdf'
OUT = DIR / 'Dokumentacja_Przetwarzanie_w_chmurach_Jakub_Grzesica.pdf'
CHROME = r'C:\Program Files\Google\Chrome\Application\chrome.exe'
DATE = os.environ.get('DOC_DATE', '25.11.2026')
GRADES = ['dst', 'dst+', 'db', 'db+', 'bdb']


def img(name, caption):
    path = SHOTS / f'{name}.png'
    if path.exists():
        return f'<figure><img src="zrzuty/{name}.png"><figcaption>{caption}</figcaption></figure>'
    # brakujący zrzut: ramka z nazwą pliku, żeby było widać, co dograć
    return f'<figure><div class="missing">brak zrzutu: zrzuty/{name}.png</div><figcaption>{caption}</figcaption></figure>'


def proof(name, start=None, end=None, title=''):
    lines = (PROOF / f'{name}.txt').read_text(encoding='utf-8').splitlines()
    if start is not None:
        lines = lines[start:end]
    return f'<div class="block"><p class="label">{title}</p><pre>{html.escape(chr(10).join(lines))}</pre></div>'


def chapter(grade, title):
    # znacznik GRADE:<ocena> pozwala potem znaleźć stronę początku rozdziału w PDF
    return f'<h2 class="chapter"><span class="marker">GRADE:{grade}</span>Ocena {grade} – {title}</h2>'


def section_lines(name, header):
    lines = (PROOF / f'{name}.txt').read_text(encoding='utf-8').splitlines()
    out, on = [], False
    for l in lines:
        if l.startswith('# ') or l.startswith('$ '):
            on = l.startswith(header)
        if on:
            out.append(l)
    return '\n'.join(out).strip()


def pre(text, title=''):
    # podpis i listing w jednym bloku, żeby podpis nie został sam na dole strony
    return f'<div class="block"><p class="label">{title}</p><pre>{html.escape(text)}</pre></div>'


BODY = f'''
<h1>Wypożyczalnia wideo – dokumentacja projektu</h1>
<p>Przedmiot: Przetwarzanie w chmurach obliczeniowych · Prowadząca: dr Magdalena Tkacz · Autor: Jakub Grzesica · {DATE}</p>

<h2>Wprowadzenie</h2>
<p>Aplikacja do obsługi wypożyczalni filmów (projekt wspólny z przedmiotem Modelowanie Nierelacyjnych Baz Danych):
katalog filmów, klienci, wypożyczenia i zwroty, panel administratora i klienta. Dane w MongoDB, aplikacja podzielona
na mikrousługi w kontenerach Docker, wdrożona na maszynę wirtualną w Microsoft Azure.</p>
<ul>
  <li>Adres aplikacji: <b>https://mnbd-wypozyczalnia.denmarkeast.cloudapp.azure.com</b></li>
  <li>Repozytorium: github.com/jakubgrzesica/mnbd-wypozyczalnia (prywatne)</li>
  <li>Technologie: Node.js 24 (Express), React, MongoDB 7.0, nginx, Caddy, Docker Compose, Terraform, Ansible,
    GitHub Actions, Playwright.</li>
</ul>
<pre class="diagram">
internet ──HTTPS 443──▶ caddy ──▶ frontend (nginx + React)
         ──HTTP 80───▶ (308 na HTTPS)   ├── /api/*  ──▶ api-service  ──┐
                                         └── /auth/* ──▶ auth-service ──┤
                              api-service ◀── /internal/* ──▶ auth-service
                                                                         ▼
                                              MongoDB 7.0 (replica set), bazy: rental, auth

GitHub (push) ──▶ GitHub Actions: testy ──▶ Ansible ──SSH──▶ maszyna w Azure (Terraform)
</pre>
<p>Kryteria oceny i rozdziały:</p>
<ul>
  <li>dst – aplikacja CRUD z wdrożeniem w chmurze i potokiem CI/CD</li>
  <li>dst+ – bezpieczeństwo przesyłania (HTTPS) i przechowywania danych (hasła, sekrety)</li>
  <li>db – wdrożenie jako maszyna wirtualna (Terraform + Ansible) i kontenery (docker compose)</li>
  <li>db+ – architektura mikrousług: komunikujące się kontenery</li>
  <li>bdb – testy jednostkowe i e2e w potoku CI/CD</li>
</ul>

{chapter('dst', 'aplikacja CRUD wdrożona w chmurze z potokiem CI/CD')}
<h3>Aplikacja CRUD</h3>
<ul>
  <li>Filmy: lista z wyszukiwaniem i sortowaniem, szczegóły, dodawanie, edycja, usuwanie (administrator).</li>
  <li>Klienci: lista, dodawanie, edycja, usuwanie (administrator); rejestracja nowego klienta przez formularz.</li>
  <li>Wypożyczenia: wypożyczenie (limit 3 filmy, 2 doby), lista z filtrami i sortowaniem, zwrot (administrator);
    klient widzi tylko swoje wypożyczenia.</li>
  <li>Obsługa błędów: duplikat tytułu, usuwanie wypożyczonego filmu lub klienta z aktywnym wypożyczeniem, limit, brak uprawnień.</li>
</ul>
<div class="two">{img('app-02-katalog-admin', 'Katalog filmów (administrator) – aplikacja w chmurze')}{img('app-04-wypozyczenia-admin', 'Wypożyczenia ze zwrotami')}</div>
<div class="two">{img('app-05-klienci', 'Klienci – edycja i usuwanie')}{img('app-06-moje-wypozyczenia', 'Widok klienta: moje wypożyczenia')}</div>

<h3>Wdrożenie w chmurze</h3>
<p>Aplikacja działa na maszynie wirtualnej Ubuntu 24.04 (Standard_B2als_v2: 2 vCPU, 4 GB RAM) w regionie Denmark East,
ze statycznym publicznym adresem IP i nazwą DNS przydzieloną przez Azure.</p>
{img('azure-02-vm', 'Maszyna wirtualna w portalu Azure')}

<h3>Potok CI/CD (GitHub Actions)</h3>
<p>Każdy push na gałąź main uruchamia 7 zadań. Wdrożenie (CD) startuje tylko wtedy, gdy wszystkie testy przejdą;
uruchamia playbook Ansible, który wdraża dokładnie ostatni commit i na końcu sprawdza aplikację przez HTTPS.</p>
{pre(section_lines('ci', '$ gh run view'), 'Przebieg potoku (gh run view):')}
{img('gh-02-przebieg', 'Przebieg CI/CD w GitHub Actions – 7 zadań')}
{img('gh-01-actions', 'Historia przebiegów')}

{chapter('dst+', 'bezpieczeństwo przesyłania i przechowywania danych')}
<h3>Przesyłanie – HTTPS</h3>
<ul>
  <li>Caddy jako jedyny kontener dostępny z internetu: automatycznie pobiera i odnawia certyfikat Let's Encrypt
    dla nazwy DNS z Azure.</li>
  <li>HTTP (port 80) przekierowuje na HTTPS (308); nagłówek HSTS wymusza HTTPS w przeglądarce przez rok.</li>
  <li>nginx dodaje nagłówki X-Content-Type-Options, X-Frame-Options, Referrer-Policy.</li>
</ul>
{pre(section_lines('bezpieczenstwo', '$ openssl') + chr(10) + chr(10) + section_lines('bezpieczenstwo', '$ curl -I http:') + chr(10) + chr(10) + section_lines('bezpieczenstwo', '$ curl -I https:'), 'Certyfikat, przekierowanie i nagłówki (z zewnątrz):')}
<h3>Przechowywanie – hasła i sekrety</h3>
<ul>
  <li>Hasła użytkowników: bcrypt (12 rund, losowa sól); w bazie tylko hash, walidator $jsonSchema odrzuci dokument bez hasha bcrypt.</li>
  <li>MongoDB z uwierzytelnianiem: plik klucza replica set i osobny użytkownik dla każdej usługi z dostępem tylko do jej bazy.</li>
  <li>Sekrety aplikacji (klucz JWT, klucz wewnętrzny, hasła bazy) generowane losowo przez Ansible, tylko w pliku .env
    na serwerze z prawami 600; nie ma ich w repozytorium. Klucz wdrożeniowy CI jest sekretem GitHub.</li>
  <li>Kopie zapasowe bazy z prawami 600 w katalogu dostępnym tylko dla roota.</li>
</ul>
{pre(section_lines('serwer', '$ mongosh') + chr(10) + chr(10) + section_lines('serwer', '# użytkownicy'), 'Baza na serwerze: dostęp bez hasła i użytkownicy:')}
{img('gh-04-sekrety', 'Sekret wdrożeniowy w GitHub (wartość niewidoczna)')}
<h3>Dostęp i ochrona przed nadużyciami</h3>
<ul>
  <li>Logowanie zwraca token JWT (2 h) z rolą; API sprawdza token i uprawnienia (admin/klient).</li>
  <li>Limit nieudanych logowań: 5 prób na 15 minut dla pary adres IP + login, potem 429.</li>
  <li>Sieć: reguły NSG wpuszczają tylko porty 22, 80, 443; SSH tylko kluczem; baza i usługi bez portów publicznych.</li>
</ul>
{pre(section_lines('bezpieczenstwo', '# porty') + chr(10) + chr(10) + section_lines('bezpieczenstwo', '# /internal') + chr(10) + chr(10) + section_lines('bezpieczenstwo', '# API bez') + chr(10) + chr(10) + section_lines('bezpieczenstwo', '# limit'), 'Sprawdzenie z internetu:')}
{img('azure-03-nsg', 'Reguły ruchu przychodzącego (NSG)')}

{chapter('db', 'maszyna wirtualna (Terraform + Ansible) i kontenery (docker compose)')}
<h3>Terraform – infrastruktura jako kod (infra/terraform)</h3>
<ul>
  <li>Zasoby: grupa zasobów, sieć wirtualna i podsieć, NSG, statyczny publiczny IP z nazwą DNS, karta sieciowa, maszyna Ubuntu 24.04.</li>
  <li>Stan Terraform w Azure Storage (osobna grupa zasobów, wersjonowanie) – dostępny z każdego komputera, nie do usunięcia przez destroy aplikacji.</li>
  <li>Ograniczenia subskrypcji Azure for Students: 5 dozwolonych regionów, brak rozmiarów B1s/B2s – wybrano Standard_B2als_v2 w Denmark East.</li>
</ul>
{proof('terraform', title='Stan i wyniki Terraform:')}
{img('azure-01-grupa', 'Grupa zasobów rg-mnbd')}
{img('azure-04-stan-tf', 'Stan Terraform w Azure Storage')}
<h3>Ansible – konfiguracja i wdrożenie (infra/ansible)</h3>
<p>Playbook site.yml instaluje Docker z oficjalnego repozytorium, dodaje klucze SSH, przesyła kod ostatniego commitu,
tworzy sekrety, robi kopię bazy, uruchamia kontenery i sprawdza aplikację. Ansible działa w kontenerze (na Windowsie nie działa
natywnie), dzięki czemu to samo polecenie działa lokalnie i w GitHub Actions.</p>
{pre(section_lines('ci', '# wdrożenie'), 'Zadania playbooka w ostatnim wdrożeniu:')}
<h3>Docker Compose</h3>
<p>docker-compose.yml opisuje cały system (lokalnie i w CI), docker-compose.prod.yml dodaje ustawienia serwera: Caddy, brak portów
bazy i usług, wymagane sekrety z .env, automatyczny restart kontenerów.</p>
{pre(section_lines('serwer', '$ docker compose ps'), 'Kontenery na serwerze:')}

{chapter('db+', 'mikrousługi – komunikujące się kontenery')}
<table>
  <tr><th>Kontener</th><th>Zadanie</th><th>Baza / użytkownik bazy</th></tr>
  <tr><td>caddy</td><td>HTTPS, jedyny punkt wejścia z internetu</td><td>–</td></tr>
  <tr><td>frontend</td><td>GUI (React) w nginx, przekazuje /api i /auth do usług</td><td>–</td></tr>
  <tr><td>auth-service</td><td>rejestracja, logowanie, bcrypt, JWT, limit logowań</td><td>auth / auth_svc</td></tr>
  <tr><td>api-service</td><td>filmy, klienci, wypożyczenia w transakcjach</td><td>rental / api_svc</td></tr>
  <tr><td>mongo</td><td>MongoDB 7.0, replica set, uwierzytelnianie</td><td>–</td></tr>
  <tr><td>mongo-seed</td><td>jednorazowe dane startowe i walidatory</td><td>root</td></tr>
</table>
<h3>Komunikacja między usługami</h3>
<ul>
  <li><b>Rejestracja</b>: przeglądarka → auth-service; auth-service wywołuje api-service (POST /internal/customers), które tworzy
    profil klienta; dopiero potem auth-service zapisuje konto. Gdy zapis konta się nie uda, auth-service wycofuje profil
    (DELETE /internal/customers/:id) – kompensacja zamiast wspólnej transakcji.</li>
  <li><b>Usunięcie klienta</b>: api-service sprawdza aktywne wypożyczenia, wywołuje auth-service (DELETE /internal/users/by-customer/:id),
    potem usuwa profil.</li>
  <li><b>Autoryzacja</b>: auth-service podpisuje token JWT, api-service sprawdza go wspólnym kluczem – bez zapytania do auth-service.</li>
  <li>Wywołania /internal/* wymagają klucza wewnętrznego i nie są przepuszczane przez nginx (z internetu niedostępne).</li>
  <li>Każda usługa ma własną bazę i własnego użytkownika bazy (database per service).</li>
</ul>
<pre class="diagram">
rejestracja:   przeglądarka ─▶ auth-service ─POST /internal/customers─▶ api-service ─▶ rental.customers
                                  └─ zapis konta ─▶ auth.users  (błąd ─DELETE─▶ api-service: kompensacja)
usunięcie:     przeglądarka ─▶ api-service ─DELETE /internal/users/by-customer─▶ auth-service ─▶ auth.users
                                  └─ usunięcie profilu ─▶ rental.customers
</pre>
<p>nginx rozwiązuje nazwy usług przez DNS Dockera przy każdym żądaniu, więc ponowne utworzenie usługi z nowym adresem IP
(np. przy wdrożeniu) nie przerywa komunikacji.</p>

{chapter('bdb', 'testy jednostkowe i e2e w potoku CI/CD')}
<ul>
  <li><b>Jednostkowe</b> (node:test, 17): reguły wypożyczeń (termin, limit, przeterminowanie), walidacja danych, bcrypt i sól,
    JWT, limit prób logowania.</li>
  <li><b>Integracyjne</b> (8): API na prawdziwym MongoDB w trybie replica set – wypożyczenie, limit 3, równoczesne wypożyczenia,
    zwroty i uprawnienia, blokady usuwania, wyszukiwanie.</li>
  <li><b>Smoke test</b>: cały docker compose w CI – dane startowe, 401 bez tokenu, logowanie.</li>
  <li><b>E2E</b> (Playwright, 6): przeglądarka klika po aplikacji jak użytkownik – katalog i wyszukiwanie, CRUD filmu z duplikatem,
    wypożyczenie klientowi z blokadami i zwrotem, filtry i sortowanie, rejestracja klienta z wypożyczeniem, błędne logowanie.</li>
  <li>Kolejność w potoku: testy jednostkowe, integracyjne, build, walidacja Terraform → smoke + e2e → wdrożenie.
    Błąd testu zatrzymuje wdrożenie; przy błędzie e2e raport Playwright (zrzuty, ślad) jest zapisywany jako artefakt.</li>
</ul>
{pre(section_lines('ci', '# testy e2e'), 'Testy e2e w GitHub Actions:')}
{pre(section_lines('ci', '# testy integracyjne'), 'Testy integracyjne w GitHub Actions:')}
{img('gh-03-e2e', 'Krok „Testy e2e” w przebiegu GitHub Actions')}

<h2 class="chapter"><span class="marker">GRADE:end</span>Utrzymanie: kopie zapasowe</h2>
<ul>
  <li>mongodump --oplog (spójna kopia w trakcie pracy aplikacji) codziennie o 3:15 UTC (cron) i przed każdym wdrożeniem; 7 dni.</li>
  <li>restore.sh --test przywraca kopię do baz tymczasowych i porównuje liczby dokumentów, bez ruszania danych produkcyjnych.</li>
</ul>
{pre(section_lines('serwer', '$ sudo crontab') + chr(10) + chr(10) + section_lines('serwer', '$ ls -l') + chr(10) + chr(10) + section_lines('serwer', '$ sudo bash deploy/restore.sh'), 'Kopie na serwerze i test odtworzenia:')}

<h2>Problemy i rozwiązania</h2>
<ul>
  <li>MongoDB 8.0 przestał startować w CI po aktualizacji runnerów GitHub (jądro Linux 6.19) – przejście na MongoDB 7.0.</li>
  <li>Uczelnia wymaga MFA przy tworzeniu zasobów (AADSTS50076) – logowanie Azure CLI z parametrem claims-challenge.</li>
  <li>Dwa razy AllocationFailed (brak wolnych maszyn) w Sweden Central – przeniesienie do Denmark East jedną zmienną.</li>
  <li>Podsieć nie odtworzyła się przy wymianie sieci – reguła replace_triggered_by; chwilowe błędy 404 nowego regionu – terraform untaint.</li>
  <li>Zmiana kluczy SSH w Terraformie tworzy maszynę od nowa – dodatkowe klucze (CI) dodaje Ansible.</li>
  <li>Równoczesne wypożyczenia mogły przekroczyć limit – zapis w dokumencie klienta na początku transakcji wymusza konflikt i ponowienie.</li>
  <li>Po wdrożeniu nginx trzymał stare adresy IP usług (502 przez kilka minut) – DNS Dockera w nginx i sprawdzanie /api i /auth po wdrożeniu.</li>
  <li>Włączenie haseł w istniejącej bazie – Ansible tworzy użytkowników, zanim baza zostanie uruchomiona z plikiem klucza.</li>
</ul>
'''

CSS = '''
@page { size: A4; margin: 16mm 17mm 18mm 17mm; }
body { font-family: Calibri, Arial, sans-serif; font-size: 10.5pt; line-height: 1.3; color: #000; margin: 0; }
h1 { font-size: 16pt; margin: 0 0 4px; }
h2 { font-size: 13pt; margin: 14px 0 5px; }
h2.chapter { break-before: page; margin-top: 0; }
h3 { font-size: 11pt; margin: 10px 0 3px; break-after: avoid; }
p { margin: 3px 0; } ul { margin: 2px 0 4px 18px; padding: 0; } li { margin: 1px 0; }
.marker { font-size: 1px; color: #fff; }
pre { font-family: Consolas, monospace; font-size: 7.8pt; line-height: 1.25; border: 1px solid #ccc; padding: 5px 7px;
      margin: 3px 0 6px; white-space: pre-wrap; word-break: break-all; break-inside: avoid; }
pre.diagram { border: none; padding: 0; font-size: 8.3pt; }
.label { font-size: 9pt; margin-top: 6px; }
.block { break-inside: avoid; }
figure { margin: 5px 0 8px; text-align: center; break-inside: avoid; }
figure img { max-width: 100%; max-height: 92mm; border: 1px solid #ccc; }
figcaption { font-size: 8.5pt; margin-top: 2px; }
.two { display: flex; gap: 8px; } .two figure { flex: 1; }
.missing { border: 1px dashed #999; padding: 28px 8px; font-size: 9pt; color: #666; }
table { border-collapse: collapse; width: 100%; font-size: 9.5pt; margin: 4px 0 8px; }
th, td { border: 1px solid #999; padding: 3px 6px; text-align: left; }
'''


def build_body_pdf():
    page = DIR / '_body.html'
    page.write_text(f'<!doctype html><html lang="pl"><head><meta charset="utf-8"><title>Dokumentacja</title>'
                    f'<style>{CSS}</style></head><body>{BODY}</body></html>', encoding='utf-8')
    out = DIR / '_body.pdf'
    subprocess.run([CHROME, '--headless=new', '--disable-gpu', '--no-pdf-header-footer',
                    f'--print-to-pdf={out}', page.as_uri()], check=True, capture_output=True)
    page.unlink()
    return out


def chapter_pages(body):
    # numer strony całego dokumentu (strona tytułowa = 1, więc treść zaczyna się od 2)
    starts = {}
    for i, p in enumerate(pypdf.PdfReader(body).pages):
        # znacznik skleja się z tekstem nagłówka, więc dopasowujemy tylko znane nazwy
        for g in re.findall(r'GRADE:(dst\+|dst|db\+|db|bdb|end)', p.extract_text() or ''):
            starts.setdefault(g, i + 2)
    order = GRADES + ['end']
    return {g: (starts[g], starts[order[k + 1]] - 1) for k, g in enumerate(GRADES)}


def font():
    pdfmetrics.registerFont(TTFont('Calibri', r'C:\Windows\Fonts\calibri.ttf'))
    return 'Calibri'


def title_overlay(ranges):
    path = DIR / '_title_overlay.pdf'
    c = canvas.Canvas(str(path), pagesize=A4)
    f = font()

    def field(x0, x1, y, text, size=11):
        # zakrywamy kropki formularza i wpisujemy wartość w to miejsce
        c.setFillColorRGB(1, 1, 1)
        c.rect(x0 - 1, y - 3, x1 - x0 + 2, size + 2, stroke=0, fill=1)
        c.setFillColorRGB(0, 0, 0)
        c.setFont(f, size)
        c.drawString(x0, y, text)

    field(152.4, 312, 760.7, 'Jakub Grzesica')
    field(385.4, 409, 760.7, DATE)
    field(150.4, 312, 723.6, 'Wypożyczalnia wideo (MongoDB, Azure)')
    field(405.1, 466, 701.1, 'bdb')
    for grade, y in zip(GRADES, [641.7, 627.8, 613.9, 600.0, 586.1]):
        c.setFont(f, 11)
        c.drawCentredString(252, y, str(ranges[grade][0]))
        c.drawCentredString(345, y, str(ranges[grade][1]))
    c.save()
    return path


def page_numbers(count):
    path = DIR / '_numbers.pdf'
    c = canvas.Canvas(str(path), pagesize=A4)
    f = font()
    for n in range(1, count + 1):
        if n > 1:
            c.setFont(f, 9)
            c.drawRightString(A4[0] - 48, 28, f'{n} / {count}')
        c.showPage()
    c.save()
    return path


def main():
    body = build_body_pdf()
    ranges = chapter_pages(body)
    title = pypdf.PdfReader(TITLE_PDF)
    title.pages[0].merge_page(pypdf.PdfReader(title_overlay(ranges)).pages[0])

    w = pypdf.PdfWriter()
    w.add_page(title.pages[0])
    for p in pypdf.PdfReader(body).pages:
        w.add_page(p)
    for page, num in zip(w.pages, pypdf.PdfReader(page_numbers(len(w.pages))).pages):
        page.merge_page(num)
    w.add_metadata({'/Title': 'Wypożyczalnia wideo – dokumentacja projektu', '/Author': 'Jakub Grzesica',
                    '/Subject': 'Przetwarzanie w chmurach obliczeniowych', '/Creator': 'Jakub Grzesica',
                    '/Producer': 'Jakub Grzesica'})
    with open(OUT, 'wb') as fh:
        w.write(fh)
    for tmp in ['_body.pdf', '_title_overlay.pdf', '_numbers.pdf']:
        (DIR / tmp).unlink()

    missing = sorted(set(re.findall(r'brak zrzutu: zrzuty/([\w-]+)\.png', BODY)))
    print(f'{OUT.name}: {len(w.pages)} stron')
    for g in GRADES:
        print(f'  {g:5} strony {ranges[g][0]}–{ranges[g][1]}')
    print('brakujące zrzuty:', ', '.join(missing) if missing else 'brak')


if __name__ == '__main__':
    main()
