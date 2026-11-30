# Buduje dokumentację projektu (PDF): strona tytułowa z formularza prowadzącej + rozdziały według ocen.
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
    return f'<p class="label">{title}</p><pre>{html.escape(text)}</pre>'


def proof(name, title=''):
    return pre((PROOF / f'{name}.txt').read_text(encoding='utf-8').strip(), title)


def joined(*parts):
    return '\n\n'.join(section_lines(*p) for p in parts)


def chapter(grade, title):
    # znacznik GRADE:<ocena> pozwala potem znaleźć stronę początku rozdziału w PDF
    return f'<h2 class="chapter"><span class="marker">GRADE:{grade}</span>Ocena {grade} – {title}</h2>'


def sec(title, content):
    # podpunkt w całości na jednej stronie: jeśli się nie mieści, przechodzi na następną
    head = f'<h3>{title}</h3>' if title else ''
    return f'<section class="keep">{head}{content}</section>'


DIAGRAM = '''internet ──HTTPS 443──▶ caddy ──▶ frontend (nginx + React)
         ──HTTP 80───▶ (308 na HTTPS)   ├── /api/*  ──▶ api-service  ──┐
                                         └── /auth/* ──▶ auth-service ──┤
                              api-service ◀── /internal/* ──▶ auth-service
                                                                         ▼
                                              MongoDB 7.0 (replica set), bazy: rental, auth

push ──▶ GitHub Actions: testy ──▶ Ansible ──SSH──▶ maszyna w Azure (Terraform)'''

FLOW = '''rejestracja:   przeglądarka ─▶ auth-service ─POST /internal/customers─▶ api-service ─▶ rental.customers
                                  └─ zapis konta ─▶ auth.users  (błąd ─DELETE─▶ api-service: kompensacja)
usunięcie:     przeglądarka ─▶ api-service ─DELETE /internal/users/by-customer─▶ auth-service ─▶ auth.users
                                  └─ usunięcie profilu ─▶ rental.customers'''

SECTIONS = [
    '<h2>Wprowadzenie</h2>',
    sec('', f'''
<p>Aplikacja do obsługi wypożyczalni filmów (projekt wspólny z przedmiotem Modelowanie Nierelacyjnych Baz Danych):
katalog filmów, klienci, wypożyczenia i zwroty, panel administratora i klienta. Dane w MongoDB, aplikacja podzielona
na mikrousługi w kontenerach Docker, wdrożona na maszynę wirtualną w Microsoft Azure.</p>
<ul>
  <li>Adres aplikacji: https://mnbd-wypozyczalnia.denmarkeast.cloudapp.azure.com</li>
  <li>Repozytorium z kodem: <a href="https://github.com/jakubgrzesica/mnbd-wypozyczalnia">https://github.com/jakubgrzesica/mnbd-wypozyczalnia</a></li>
  <li>Technologie: Node.js 24 (Express), React, MongoDB 7.0, nginx, Caddy, Docker Compose, Terraform, Ansible,
    GitHub Actions, Playwright.</li>
</ul>
<pre class="diagram">{html.escape(DIAGRAM)}</pre>
<p><b>Spełnione kryteria oceny: wszystkie, od dst do bdb.</b> Każdemu kryterium odpowiada osobny rozdział
(strony podane na stronie tytułowej):</p>
<ul>
  <li>dst – aplikacja CRUD z wdrożeniem w chmurze i potokiem CI/CD – <b>spełnione</b></li>
  <li>dst+ – bezpieczeństwo przesyłania (HTTPS) i przechowywania danych (hasła, sekrety) – <b>spełnione</b></li>
  <li>db – wdrożenie jako maszyna wirtualna (Terraform + Ansible) i kontenery (docker compose) – <b>spełnione</b></li>
  <li>db+ – architektura mikrousług: komunikujące się kontenery – <b>spełnione</b></li>
  <li>bdb – testy jednostkowe i e2e w potoku CI/CD – <b>spełnione</b></li>
</ul>'''),

    chapter('dst', 'aplikacja CRUD wdrożona w chmurze z potokiem CI/CD'),
    sec('Aplikacja CRUD', f'''
<ul>
  <li>Filmy: lista z wyszukiwaniem i sortowaniem, szczegóły, dodawanie, edycja, usuwanie (administrator).</li>
  <li>Klienci: lista, dodawanie, edycja, usuwanie (administrator); rejestracja nowego klienta przez formularz.</li>
  <li>Wypożyczenia: wypożyczenie (limit 3 filmy, 2 doby), lista z filtrami i sortowaniem, zwrot (administrator);
    klient widzi tylko swoje wypożyczenia.</li>
  <li>Obsługa błędów: duplikat tytułu, usuwanie wypożyczonego filmu lub klienta z aktywnym wypożyczeniem, limit, brak uprawnień.</li>
</ul>
<div class="two">{img('app-02-katalog-admin', 'Katalog filmów (administrator)')}{img('app-04-wypozyczenia-admin', 'Wypożyczenia ze zwrotami')}</div>
<div class="two">{img('app-05-klienci', 'Klienci – edycja i usuwanie')}{img('app-06-moje-wypozyczenia', 'Widok klienta: moje wypożyczenia')}</div>'''),
    sec('Wdrożenie w chmurze', f'''
<p>Aplikacja działa na maszynie wirtualnej Ubuntu 24.04 (Standard_B2als_v2: 2 vCPU, 4 GB RAM) w regionie Denmark East,
ze statycznym publicznym adresem IP i nazwą DNS przydzieloną przez Azure.</p>
{img('app-00-przegladarka', 'Aplikacja w przeglądarce pod adresem w Azure (połączenie HTTPS)')}
{img('azure-02-vm', 'Maszyna wirtualna w portalu Azure')}'''),
    sec('Potok CI/CD (GitHub Actions)', f'''
<p>Każdy push na gałąź main uruchamia 7 zadań. Wdrożenie (CD) startuje tylko wtedy, gdy wszystkie testy przejdą;
uruchamia playbook Ansible, który wdraża dokładnie ostatni commit i na końcu sprawdza aplikację przez HTTPS.</p>
{pre(section_lines('ci', '$ gh run view'), 'Przebieg potoku:')}
{img('gh-02-przebieg', 'Przebieg CI/CD w GitHub Actions – 7 zadań')}
{img('gh-01-actions', 'Historia przebiegów')}'''),

    chapter('dst+', 'bezpieczeństwo przesyłania i przechowywania danych'),
    sec('Przesyłanie – HTTPS', f'''
<ul>
  <li>Caddy jako jedyny kontener dostępny z internetu: automatycznie pobiera i odnawia certyfikat Let's Encrypt
    dla nazwy DNS z Azure.</li>
  <li>HTTP (port 80) przekierowuje na HTTPS (308); nagłówek HSTS wymusza HTTPS w przeglądarce przez rok.</li>
  <li>nginx dodaje nagłówki X-Content-Type-Options, X-Frame-Options, Referrer-Policy.</li>
</ul>
{pre(joined(('bezpieczenstwo', '$ openssl'), ('bezpieczenstwo', '$ curl -I http:'), ('bezpieczenstwo', '$ curl -I https:')),
     'Certyfikat, przekierowanie i nagłówki (sprawdzone z zewnątrz):')}'''),
    sec('Przechowywanie – hasła i sekrety', f'''
<ul>
  <li>Hasła użytkowników: bcrypt (12 rund, losowa sól); w bazie tylko hash, walidator $jsonSchema odrzuci dokument bez hasha bcrypt.</li>
  <li>MongoDB z uwierzytelnianiem: plik klucza replica set i osobny użytkownik dla każdej usługi z dostępem tylko do jej bazy.</li>
  <li>Sekrety aplikacji (klucz JWT, klucz wewnętrzny, hasła bazy) generowane losowo przez Ansible, tylko w pliku .env
    na serwerze z prawami 600; nie ma ich w kodzie projektu. Klucz wdrożeniowy CI jest zaszyfrowanym sekretem GitHub.</li>
  <li>Kopie zapasowe bazy z prawami 600 w katalogu dostępnym tylko dla roota.</li>
</ul>
{pre(joined(('serwer', '$ mongosh'), ('serwer', '# użytkownicy')), 'Baza na serwerze – dostęp bez hasła i użytkownicy:')}
{img('gh-04-sekrety', 'Sekret wdrożeniowy w GitHub (wartość niewidoczna)')}'''),
    sec('Dostęp i ochrona przed nadużyciami', f'''
<ul>
  <li>Logowanie zwraca token JWT (2 h) z rolą; API sprawdza token i uprawnienia (admin/klient).</li>
  <li>Limit nieudanych logowań: 5 prób na 15 minut dla pary adres IP + login, potem 429.</li>
  <li>Sieć: reguły NSG wpuszczają tylko porty 22, 80, 443; SSH tylko kluczem; baza i usługi bez portów publicznych.</li>
</ul>
{pre(joined(('bezpieczenstwo', '# porty'), ('bezpieczenstwo', '# /internal'), ('bezpieczenstwo', '# API bez'), ('bezpieczenstwo', '# limit')),
     'Sprawdzenie z internetu:')}
{img('azure-03-nsg', 'Reguły ruchu przychodzącego (NSG)')}'''),

    chapter('db', 'maszyna wirtualna (Terraform + Ansible) i kontenery (docker compose)'),
    sec('Terraform – infrastruktura jako kod', f'''
<ul>
  <li>Zasoby: grupa zasobów, sieć wirtualna i podsieć, NSG, statyczny publiczny IP z nazwą DNS, karta sieciowa, maszyna Ubuntu 24.04.</li>
  <li>Stan Terraform w Azure Storage (osobna grupa zasobów, wersjonowanie) – dostępny z każdego komputera, nie do usunięcia przez destroy aplikacji.</li>
  <li>Ograniczenia subskrypcji Azure for Students: 5 dozwolonych regionów, brak rozmiarów B1s/B2s – wybrano Standard_B2als_v2 w Denmark East.</li>
</ul>
{proof('terraform', 'Stan i wyniki Terraform:')}
{img('azure-01-grupa', 'Grupa zasobów rg-mnbd')}
{img('azure-04-stan-tf', 'Stan Terraform w Azure Storage')}'''),
    sec('Ansible – konfiguracja i wdrożenie', f'''
<p>Playbook instaluje Docker z oficjalnego repozytorium pakietów, dodaje klucze SSH, przesyła kod ostatniego commitu,
tworzy sekrety, robi kopię bazy, uruchamia kontenery i sprawdza aplikację. Ansible działa w kontenerze (na Windowsie nie działa
natywnie), dzięki czemu to samo polecenie działa lokalnie i w GitHub Actions.</p>
{pre(section_lines('ci', '# wdrożenie'), 'Zadania playbooka w ostatnim wdrożeniu:')}'''),
    sec('Docker Compose', f'''
<p>docker-compose.yml opisuje cały system (lokalnie i w CI), docker-compose.prod.yml dodaje ustawienia serwera: Caddy, brak portów
bazy i usług, wymagane sekrety z .env, automatyczny restart kontenerów.</p>
{pre(section_lines('serwer', '$ docker compose ps'), 'Kontenery na serwerze:')}'''),

    chapter('db+', 'mikrousługi – komunikujące się kontenery'),
    sec('Kontenery', '''
<ul>
  <li>caddy – HTTPS, jedyny punkt wejścia z internetu.</li>
  <li>frontend – GUI (React) w nginx, przekazuje /api i /auth do usług.</li>
  <li>auth-service – rejestracja, logowanie, bcrypt, JWT, limit logowań; baza auth, użytkownik bazy auth_svc.</li>
  <li>api-service – filmy, klienci, wypożyczenia w transakcjach; baza rental, użytkownik bazy api_svc.</li>
  <li>mongo – MongoDB 7.0, replica set, uwierzytelnianie.</li>
  <li>mongo-seed – jednorazowe dane startowe i walidatory (użytkownik root).</li>
</ul>'''),
    sec('Komunikacja między usługami', f'''
<ul>
  <li>Rejestracja: przeglądarka → auth-service; auth-service wywołuje api-service (POST /internal/customers), które tworzy
    profil klienta; dopiero potem auth-service zapisuje konto. Gdy zapis konta się nie uda, auth-service wycofuje profil
    (DELETE /internal/customers/:id) – kompensacja zamiast wspólnej transakcji.</li>
  <li>Usunięcie klienta: api-service sprawdza aktywne wypożyczenia, wywołuje auth-service (DELETE /internal/users/by-customer/:id),
    potem usuwa profil.</li>
  <li>Autoryzacja: auth-service podpisuje token JWT, api-service sprawdza go wspólnym kluczem – bez zapytania do auth-service.</li>
  <li>Wywołania /internal/* wymagają klucza wewnętrznego i nie są przepuszczane przez nginx (z internetu niedostępne).</li>
  <li>Każda usługa ma własną bazę i własnego użytkownika bazy (database per service).</li>
  <li>nginx rozwiązuje nazwy usług przez DNS Dockera przy każdym żądaniu, więc ponowne utworzenie usługi z nowym adresem IP
    (np. przy wdrożeniu) nie przerywa komunikacji.</li>
</ul>
<pre class="diagram">{html.escape(FLOW)}</pre>'''),

    chapter('bdb', 'testy jednostkowe i e2e w potoku CI/CD'),
    sec('Rodzaje testów', '''
<ul>
  <li>Jednostkowe (node:test, 20): reguły wypożyczeń (termin, limit, przeterminowanie), walidacja danych, bcrypt i sól,
    JWT, limit prób logowania.</li>
  <li>Integracyjne (8): API na prawdziwym MongoDB w trybie replica set – wypożyczenie, limit 3, równoczesne wypożyczenia,
    zwroty i uprawnienia, blokady usuwania, wyszukiwanie.</li>
  <li>Smoke test: cały docker compose w CI – dane startowe, 401 bez tokenu, logowanie.</li>
  <li>E2E (Playwright, 7): przeglądarka klika po aplikacji jak użytkownik – katalog i wyszukiwanie, CRUD filmu z duplikatem,
    wypożyczenie klientowi z blokadami i zwrotem, filtry i sortowanie, wyszukiwanie po id filmu, rejestracja klienta z wypożyczeniem, błędne logowanie.</li>
  <li>Kolejność w potoku: testy jednostkowe, integracyjne, build, walidacja Terraform → smoke + e2e → wdrożenie.
    Błąd testu zatrzymuje wdrożenie; przy błędzie e2e raport Playwright (zrzuty, ślad) jest zapisywany jako artefakt.</li>
</ul>'''),
    sec('Wyniki testów w GitHub Actions', f'''
{pre(section_lines('ci', '# testy e2e'), 'Testy e2e:')}
{pre(section_lines('ci', '# testy integracyjne'), 'Testy integracyjne:')}
{img('gh-03-e2e', 'Krok „Testy e2e” w przebiegu GitHub Actions')}'''),

    '<h2 class="chapter"><span class="marker">GRADE:end</span>Utrzymanie: kopie zapasowe</h2>',
    sec('', f'''
<ul>
  <li>mongodump --oplog (spójna kopia w trakcie pracy aplikacji) codziennie o 3:15 UTC (cron) i przed każdym wdrożeniem; 7 dni.</li>
  <li>restore.sh --test przywraca kopię do baz tymczasowych i porównuje liczby dokumentów, bez ruszania danych produkcyjnych.</li>
</ul>
{pre(joined(('serwer', '$ sudo crontab'), ('serwer', '$ ls -l'), ('serwer', '$ sudo bash deploy/restore.sh')), 'Kopie na serwerze i test odtworzenia:')}'''),
    sec('Problemy i rozwiązania', '''
<ul>
  <li>MongoDB 8.0 przestał startować w CI po aktualizacji runnerów GitHub (jądro Linux 6.19) – przejście na MongoDB 7.0.</li>
  <li>Uczelnia wymaga MFA przy tworzeniu zasobów (AADSTS50076) – logowanie Azure CLI z parametrem claims-challenge.</li>
  <li>Dwa razy AllocationFailed (brak wolnych maszyn) w Sweden Central – przeniesienie do Denmark East jedną zmienną.</li>
  <li>Podsieć nie odtworzyła się przy wymianie sieci – reguła replace_triggered_by; chwilowe błędy 404 nowego regionu – terraform untaint.</li>
  <li>Zmiana kluczy SSH w Terraformie tworzy maszynę od nowa – dodatkowe klucze (CI, laptop) dodaje Ansible.</li>
  <li>Równoczesne wypożyczenia mogły przekroczyć limit – zapis w dokumencie klienta na początku transakcji wymusza konflikt i ponowienie.</li>
  <li>Po wdrożeniu nginx trzymał stare adresy IP usług (502 przez kilka minut) – DNS Dockera w nginx i sprawdzanie /api i /auth po wdrożeniu.</li>
  <li>Włączenie haseł w istniejącej bazie – Ansible tworzy użytkowników, zanim baza zostanie uruchomiona z plikiem klucza.</li>
</ul>'''),
]
BODY = '\n'.join(SECTIONS)

CSS = '''
@page { size: A4; margin: 17mm 19mm 18mm 19mm; }
body { font-family: Calibri, Arial, sans-serif; font-size: 11pt; line-height: 1.3; color: #000; margin: 0; }
h2 { font-size: 13pt; margin: 0 0 6px; }
h2.chapter { break-before: page; break-after: avoid; }
h3 { font-size: 11pt; margin: 12px 0 3px; }
p { margin: 3px 0; } ul { margin: 2px 0 4px 20px; padding: 0; } li { margin: 1px 0; }
section.keep { break-inside: avoid; }
.marker { font-size: 1px; color: #fff; }
pre { font-family: Consolas, monospace; font-size: 7.8pt; line-height: 1.25; margin: 2px 0 6px; white-space: pre-wrap; word-break: break-all; }
pre.diagram { font-size: 8.3pt; }
.label { font-size: 10pt; margin-top: 6px; }
figure { margin: 5px 0 8px; text-align: center; }
figure img { max-width: 100%; max-height: 85mm; }
figcaption { font-size: 9pt; margin-top: 2px; }
.two { display: flex; gap: 8px; } .two figure { flex: 1; }
.missing { padding: 28px 8px; font-size: 9pt; color: #666; border: 1px dashed #999; }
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

    def cover(x0, x1, y, size=11):
        c.setFillColorRGB(1, 1, 1)
        c.rect(x0 - 1, y - 3, x1 - x0 + 2, size + 2, stroke=0, fill=1)
        c.setFillColorRGB(0, 0, 0)

    def field(x0, x1, y, text, size=11):
        # zakrywamy kropki formularza i wpisujemy wartość w to miejsce
        cover(x0, x1, y, size)
        c.setFont(f, size)
        c.drawString(x0, y, text)

    field(152.4, 312, 760.7, 'Jakub Grzesica')
    field(385.4, 409, 760.7, DATE)
    field(150.4, 312, 723.6, 'Wypożyczalnia wideo (MongoDB, Azure)')
    # "na ocenę ……" zakrywamy w całości – zostaje "Projekt zaliczeniowy: Przetwarzanie w chmurach obliczeniowych"
    cover(361.5, 470, 701.1)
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
