import { expect } from '@playwright/test';

// demo accounts created by db/seed/seed.js
export const ADMIN = { login: 'admin', password: 'Admin123!' };

export const unique = (prefix) => `${prefix} ${Date.now().toString(36)}`;

export async function login(page, { login, password }) {
  await page.goto('/');
  await page.locator('input[name=login]').fill(login);
  await page.locator('input[name=password]').fill(password);
  await page.getByRole('button', { name: 'Zaloguj' }).click();
  await expect(page.locator('nav.tabs')).toBeVisible();
}

export async function fillForm(scope, values) {
  for (const [name, value] of Object.entries(values)) {
    await scope.locator(`[name=${name}]`).fill(String(value));
  }
}

export const tab = (page, name) => page.locator('nav.tabs').getByRole('button', { name }).click();

export const flash = (page) => page.locator('.flash');
