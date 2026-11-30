import { expect, test } from '@playwright/test';
import { ADMIN, fillForm, flash, login, tab, unique } from './helpers.js';

test.beforeEach(async ({ page }) => {
  await login(page, ADMIN);
});

test('katalog: lista, wyszukiwanie i oznaczenie filmów wypożyczonych', async ({ page }) => {
  await expect(page.locator('tbody tr')).not.toHaveCount(0);
  await expect(page.locator('.stamp.taken').first()).toBeVisible();

  await page.locator('aside').getByLabel('Gatunek').fill('sci');
  await expect(page.locator('tbody tr')).toHaveCount(3);
  await expect(page.locator('tbody')).toContainText('Matrix');

  await page.locator('tbody tr', { hasText: 'Matrix' }).click();
  await expect(page.locator('.modal')).toContainText('Keanu Reeves');
});

test('film: dodanie, duplikat tytułu, edycja, usunięcie', async ({ page }) => {
  const title = unique('Film testowy');
  const movie = { title, genre: 'Dramat', director: 'Reżyser Testowy', durationMin: 101, rating: 7.5, actors: 'Aktor A, Aktor B' };

  await page.getByRole('button', { name: 'Dodaj film' }).click();
  await fillForm(page.locator('.modal'), movie);
  await page.locator('.modal').getByRole('button', { name: 'Dodaj' }).click();
  await expect(flash(page)).toContainText(`Dodano „${title}”`);

  await page.getByRole('button', { name: 'Dodaj film' }).click();
  await fillForm(page.locator('.modal'), { ...movie, title: title.toUpperCase() });
  await page.locator('.modal').getByRole('button', { name: 'Dodaj' }).click();
  await expect(page.locator('.modal .error')).toContainText('już istnieje');
  await page.locator('.vhs-spine button').click();

  await page.locator('tbody tr', { hasText: title }).click();
  await page.locator('.modal').getByRole('button', { name: 'Edytuj' }).click();
  await page.locator('.modal [name=rating]').fill('9.1');
  await page.locator('.modal').getByRole('button', { name: 'Zapisz' }).click();
  await expect(flash(page)).toContainText('Zapisano zmiany');
  await page.locator('tbody tr', { hasText: title }).click();
  await expect(page.locator('.modal')).toContainText('9.1/10');

  page.once('dialog', (d) => d.accept());
  await page.locator('.modal').getByRole('button', { name: 'Usuń' }).click();
  await expect(flash(page)).toContainText(`Usunięto „${title}”`);
  await expect(page.locator('tbody tr', { hasText: title })).toHaveCount(0);
});

test('wypożyczenie klientowi, blokada usunięcia, zwrot', async ({ page }) => {
  // własny film i klient, żeby test nie zależał od danych startowych
  const title = unique('Kaseta');
  await page.getByRole('button', { name: 'Dodaj film' }).click();
  await fillForm(page.locator('.modal'), { title, genre: 'Komedia', director: 'X', durationMin: 90, rating: 6 });
  await page.locator('.modal').getByRole('button', { name: 'Dodaj' }).click();
  await expect(flash(page)).toContainText('Dodano');

  const last = unique('Klientowski').split(' ')[1];
  await tab(page, 'Klienci');
  await page.getByRole('button', { name: 'Dodaj klienta' }).click();
  await fillForm(page.locator('.modal'), { firstName: 'Ewa', lastName: `Test${last}`, address: 'Katowice', phone: '600700800' });
  await page.locator('.modal').getByRole('button', { name: 'Dodaj' }).click();
  await expect(flash(page)).toContainText('Dodano klienta');

  await tab(page, 'Katalog');
  await page.locator('tbody tr', { hasText: title }).click();
  await page.locator('.modal select').selectOption({ label: `Test${last} Ewa (0/3)` });
  await page.getByRole('button', { name: 'Wypożycz na 2 dni' }).click();
  await expect(flash(page)).toContainText(`Wypożyczono „${title}”`);
  await expect(page.locator('tbody tr', { hasText: title }).locator('.stamp.taken')).toBeVisible();

  // wypożyczonego filmu i klienta z aktywnym wypożyczeniem nie da się usunąć
  await page.locator('tbody tr', { hasText: title }).click();
  page.once('dialog', (d) => d.accept());
  await page.locator('.modal').getByRole('button', { name: 'Usuń' }).click();
  await expect(page.locator('.modal .error')).toContainText('aktualnie wypożyczony');
  await page.locator('.vhs-spine button').click();

  await tab(page, 'Klienci');
  page.once('dialog', (d) => d.accept());
  await page.locator('tr', { hasText: `Test${last} Ewa` }).getByRole('button', { name: 'Usuń' }).click();
  await expect(flash(page)).toContainText('aktywne wypożyczenia');

  await tab(page, 'Wypożyczenia');
  await page.locator('aside').getByLabel('Tytuł filmu').fill(title);
  await expect(page.locator('tbody tr')).toHaveCount(1);
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Zwrot' }).click();
  await expect(flash(page)).toContainText('Przyjęto zwrot');
  await expect(page.locator('tbody tr .stamp.free')).toHaveText('zwrócony');
});

test('wypożyczenia: filtr po terminie i sortowanie', async ({ page }) => {
  await tab(page, 'Wypożyczenia');
  await page.locator('aside select').selectOption('overdue');
  await expect(page.locator('tbody tr').first()).toBeVisible();
  for (const stamp of await page.locator('tbody tr .stamp').allTextContents()) expect(stamp).toBe('po terminie');

  // lista odświeża się 250 ms po zmianie filtra – czekamy na nową, a nie czytamy starej
  await page.locator('aside select').selectOption('');
  await expect.poll(() => page.locator('tbody tr').count()).toBeGreaterThan(1);

  await page.getByRole('columnheader', { name: 'Klient' }).click();
  await expect(page.getByRole('columnheader', { name: /Klient ▲/ })).toBeVisible();
  const lastNames = async () =>
    // pierwsza linia komórki to "Imię Nazwisko", pod spodem jest telefon
    (await page.locator('tbody tr td:first-child').evaluateAll((tds) => tds.map((td) => td.innerText.split('\n')[0])))
      .map((name) => name.trim().split(' ').at(-1));
  await expect.poll(lastNames).toEqual([...(await lastNames())].sort((a, b) => a.localeCompare(b, 'pl')));
});

test('wypożyczenia: wyszukiwanie po id filmu', async ({ page }) => {
  await page.locator('tbody tr', { hasText: 'Matrix' }).click();
  const id = (await page.locator('.modal').getByText('id filmu:').textContent()).replace('id filmu:', '').trim();
  expect(id).toMatch(/^[0-9a-f]{24}$/);
  await page.locator('.vhs-spine button').click();

  await tab(page, 'Wypożyczenia');
  await page.locator('aside').getByLabel('Id filmu').fill(id);
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await expect(page.locator('tbody tr')).toContainText('Matrix');
});
