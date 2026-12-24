import { expect, test } from '@playwright/test';
import { adresNarzedzia } from '../../src/data/narzedzia';

// Nieusprawiedliwiona nieobecność, spóźnienie i odejście z dnia na dzień (art. 52, 61¹–61², 80, 87¹, 108–109 Kp).
// Wartości z raporty/luki2/rachunek_nieobecnosc.txt.
test.beforeEach(async ({ page }) => {
  await page.goto(adresNarzedzia('nieobecnosc-nieusprawiedliwiona'));
  await page.getByLabel('Pierwszy dzień').fill('2026-12-10');
  await page.getByLabel('Ostatni dzień', { exact: true }).fill('2026-12-10');
});
const w = (k: string) => `[data-w="${k}"]`;

test('jeden dzień w grudniu przy 6000 zł: 300 zł, kara do 286,85 zł, terminy', async ({ page }) => {
  await expect(page.locator(w('glowna'))).toHaveText(/^300,00\szł$/);
  await expect(page.locator(w('d0'))).toHaveText(/^najwyżej\s286,85\szł$/);
  await expect(page.locator(w('d1'))).toContainText(/10\sstycznia\s2027/);
  await expect(page.locator(w('d3'))).toContainText(/11\sgrudnia\s2026/);
});

test('5 dni: kara 152,31 zł; dwa miesiące: osobno', async ({ page }) => {
  await page.getByLabel('Ostatni dzień', { exact: true }).fill('2026-12-16');
  await page.getByLabel('Opuszczone dni pracy').fill('5');
  await expect(page.locator(w('glowna'))).toHaveText(/^1500,00\szł$/);
  await expect(page.locator(w('d0'))).toHaveText(/^najwyżej\s152,31\szł$/);
  await page.getByLabel('Pierwszy dzień').fill('2026-11-16');
  await expect(page.locator(w('glowna'))).toHaveText('policz miesiące osobno');
  await expect(page.locator(w('d4'))).toContainText(/^może\sbyć\smniejszy/);
});

test('spóźnienie 15 minut: 9,38 zł, bez kary pieniężnej', async ({ page }) => {
  await page.getByLabel('Sytuacja').selectOption('spoznienie');
  await expect(page.getByLabel('Dzień spóźnienia')).toBeVisible();
  await expect(page.getByLabel('Opuszczone dni pracy')).toBeHidden();
  await expect(page.locator(w('glowna'))).toHaveText(/^9,38\szł$/);
  await expect(page.locator(w('d0'))).toContainText(/nie\sza\ssamo\sspóźnienie/);
});

test('odejście od razu: odszkodowanie i koniec zwykłego wypowiedzenia', async ({ page }) => {
  await page.getByLabel('Sytuacja').selectOption('odejscie');
  await expect(page.locator(w('glowna'))).toHaveText(/^6000,00\szł$/);
  await expect(page.locator(w('d0'))).toContainText(/31\sstycznia\s2027/);
  await page.getByLabel('Twój okres wypowiedzenia').selectOption('2t');
  await expect(page.locator(w('glowna'))).toHaveText(/^3000,00\szł$/);
});

test('błędne dane: odwrócone daty, za dużo dni, pensja', async ({ page }) => {
  await page.getByLabel('Ostatni dzień', { exact: true }).fill('2026-12-09');
  await expect(page.locator('[data-blad="dane"]')).toContainText(/nie\smoże\sbyć\sprzed\spierwszym/);
  await expect(page.getByLabel('Ostatni dzień', { exact: true })).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator(w('glowna'))).toHaveText('—');
  await page.getByLabel('Ostatni dzień', { exact: true }).fill('2026-12-10');
  await page.getByLabel('Opuszczone dni pracy').fill('3');
  await expect(page.locator('[data-blad="dane"]')).toContainText('Wpisz liczbę opuszczonych dni pracy');
  await page.getByLabel('Opuszczone dni pracy').fill('1');
  await page.getByLabel('Pensja brutto w miesiącu (zł)').fill('0');
  await expect(page.locator('[data-blad="dane"]')).toContainText('Wpisz pensję brutto');
});
