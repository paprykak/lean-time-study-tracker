import { expect, test } from '@playwright/test';
import { adresNarzedzia } from '../../src/data/narzedzia';

// Zmiany od stycznia 2027 r. (Dz.U. 2026 poz. 26, 927, 1213, 1541, 1608; M.P. 2026 poz. 1236 i 1251). Zegar przeglądarki
// ustawiony, żeby „za ile dni” nie zależało od dnia uruchomienia testu.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-24T11:00:00Z'));
  await page.goto(adresNarzedzia('zmiany-w-prawie-pracy-2027'));
});

test('bez zaznaczenia cała lista z odliczaniem', async ({ page }) => {
  await expect(page.locator('[data-w="liczba"]')).toHaveText(/^16\szmian$/);
  await expect(page.locator('[data-w="najblizsza"]')).toHaveText(/^Najbliższa\sdata:\s1\sstycznia\s2027\sr\.\s\(za\s8\sdni\)\.$/);
  await expect(page.locator('[data-zmiana]:visible')).toHaveCount(16);
  await expect(page.locator('[data-zmiana="upal"] [data-kiedy]')).toHaveText(/^Od\s11\sstycznia\s2027\sr\.\s\(za\s18\sdni\)$/);
});

test('wybór sytuacji zawęża listę', async ({ page }) => {
  await page.getByLabel('Zlecenie', { exact: true }).check();
  await expect(page.locator('[data-zmiana]:visible')).toHaveCount(4);
  await expect(page.locator('[data-zmiana="stawka-godzinowa"]')).toContainText(/32,30\szł/);
  await page.getByLabel('Roczny PIT', { exact: true }).check();
  await expect(page.locator('[data-w="liczba"]')).toHaveText(/^6\szmian$/);
  await page.getByLabel('Zlecenie', { exact: true }).uncheck();
  await expect(page.locator('[data-zmiana]:visible')).toHaveCount(2);
  await expect(page.locator('[data-zmiana="internet"]')).toBeVisible();
});

test('wózek widłowy: do kiedy są ważne zezwolenia od pracodawcy', async ({ page }) => {
  await page.getByLabel('Wózek widłowy', { exact: true }).check();
  await expect(page.locator('[data-zmiana]:visible')).toHaveCount(1);
  const z = page.locator('[data-zmiana="zezwolenia-wozki"]');
  await expect(z.locator('[data-kiedy]')).toHaveText(/^Od\s1\sstycznia\s2027\sr\.\s\(za\s8\sdni\)$/);
  await expect(z).toContainText(/od\s1\sstycznia\s2005\sr\.\sdo\s31\sgrudnia\s2014\sr\.,\sjest\sważne\snajdłużej\sdo\s31\sgrudnia\s2026\sr\./);
  await expect(z.getByRole('link')).toHaveAttribute('href', '/narzedzia/waznosc-uprawnien-udt');
  await expect(page.locator('main li', { hasText: 'Do 31 grudnia:' })).toContainText(/od\s1\sstycznia\s2015\sr\./);
});

test('po wejściu w życie stan zmienia się bez przebudowy strony', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-20T11:00:00Z'));
  await page.reload();
  await expect(page.locator('[data-zmiana="placa-minimalna"] [data-kiedy]')).toHaveText(/już\sobowiązuje$/);
  await expect(page.locator('[data-zmiana="cysterny"] [data-kiedy]')).toHaveText(/^Nieaktualne:/);
  await expect(page.locator('[data-w="najblizsza"]')).toContainText(/1\slutego\s2027/);
  await expect(page.locator('[data-w="liczba"]')).toHaveText(/^15\szmian$/);
});

test('każda zmiana prowadzi do narzędzia', async ({ page }) => {
  const adresy = await page.locator('[data-zmiana] a').evaluateAll((l) => l.map((a) => a.getAttribute('href')));
  expect(adresy).toHaveLength(16);
  for (const a of new Set(adresy)) {
    const odp = await page.request.get(a!.split('#')[0]);
    expect(odp.status(), a!).toBe(200);
    if (a!.includes('#')) expect(await odp.text(), a!).toContain(`id="${a!.split('#')[1]}"`);
  }
});
