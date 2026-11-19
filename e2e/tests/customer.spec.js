import { expect, test } from '@playwright/test';
import { ADMIN, fillForm, flash, login, tab, unique } from './helpers.js';

test('rejestracja klienta, wypożyczenie, moje wypożyczenia, brak zwrotu i panelu admina', async ({ page }) => {
  const user = { login: unique('e2e').replace(' ', '.'), password: 'Testowe123' };

  // a fresh movie, so the customer always has something available to rent
  const title = unique('Nowość');
  await login(page, ADMIN);
  await page.getByRole('button', { name: 'Dodaj film' }).click();
  await fillForm(page.locator('.modal'), { title, genre: 'Thriller', director: 'X', durationMin: 95, rating: 8 });
  await page.locator('.modal').getByRole('button', { name: 'Dodaj' }).click();
  await expect(flash(page)).toContainText('Dodano');
  await page.getByRole('button', { name: 'Wyloguj' }).click();

  await page.getByRole('button', { name: 'Nie masz karty? Zarejestruj się' }).click();
  await fillForm(page, { ...user, firstName: 'Jan', lastName: 'E2e', address: 'Katowice, ul. Testowa 1', phone: '+48 500 600 700' });
  await page.getByRole('button', { name: 'Zarejestruj' }).click();
  await expect(page.locator('.who')).toContainText(user.login);
  await expect(page.locator('.badge')).toHaveText('klient');

  await expect(page.locator('nav.tabs button')).toHaveText(['Katalog', 'Moje wypożyczenia']);
  await expect(page.getByRole('button', { name: 'Dodaj film' })).toHaveCount(0);

  await page.locator('tbody tr', { hasText: title }).click();
  await expect(page.locator('.modal select')).toHaveCount(0);
  await page.getByRole('button', { name: 'Wypożycz na 2 dni' }).click();
  await expect(flash(page)).toContainText(`Wypożyczono „${title}”`);

  await tab(page, 'Moje wypożyczenia');
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await expect(page.locator('tbody tr')).toContainText(title);
  await expect(page.getByRole('button', { name: 'Zwrot' })).toHaveCount(0);
});

test('błędne logowanie pokazuje komunikat', async ({ page }) => {
  await page.goto('/');
  await page.locator('input[name=login]').fill('admin');
  await page.locator('input[name=password]').fill('zle-haslo-1');
  await page.getByRole('button', { name: 'Zaloguj' }).click();
  await expect(page.locator('.error')).toHaveText('Nieprawidłowy login lub hasło');
});
