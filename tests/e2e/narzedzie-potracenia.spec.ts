import { expect, test } from '@playwright/test';
import { adresNarzedzia } from '../../src/data/narzedzia';

// Komornik i potrącenia z wypłaty (art. 87–91 Kp, art. 833 KPC, art. 140–141 ustawy emerytalnej).
// Wartości z raporty/luki2/rachunek_potracenia.txt.
test.beforeEach(async ({ page }) => {
  await page.goto(adresNarzedzia('potracenia-z-wyplaty'));
  await page.getByLabel('Rok wypłaty').selectOption('2026');
});
const w = (k: string) => `[data-w="${k}"]`;

test('6000 zł brutto w 2026 r.: 814,58 zł, zostaje kwota wolna; w 2027 r. 716,50 zł', async ({ page }) => {
  await expect(page.locator(w('glowna'))).toHaveText(/^814,58\szł$/);
  await expect(page.locator(w('zostaje'))).toHaveText(/^3605,85\szł$/);
  await page.getByLabel('Rok wypłaty').selectOption('2027');
  await expect(page.locator(w('glowna'))).toHaveText(/^716,50\szł$/);
  await expect(page.locator(w('wolna'))).toHaveText(/^3703,93\szł$/);
});

test('płaca minimalna: komornik nic, alimenty 3/5', async ({ page }) => {
  await page.getByLabel('Brutto w miesiącu (zł)').fill('4806');
  await expect(page.locator(w('glowna'))).toHaveText(/^0,00\szł$/);
  await expect(page.locator(w('uwaga'))).toContainText(/nie\swolno\sz\sniej\snic\spotrącić/);
  await page.getByRole('checkbox', { name: 'Inne długi: kredyt' }).uncheck();
  await page.getByLabel('Alimenty z tytułu wykonawczego', { exact: true }).check();
  await expect(page.locator(w('glowna'))).toHaveText(/^2163,51\szł$/);
  await expect(page.locator(w('wolna'))).toHaveText(/przy\salimentach\snie\sma/);
});

test('alimenty 500 zł i inne długi przy 10 000 zł; pół etatu', async ({ page }) => {
  await page.getByLabel('Brutto w miesiącu (zł)').fill('10000');
  await page.getByLabel('Alimenty z tytułu wykonawczego', { exact: true }).check();
  await page.locator('#pw-k-alimenty').fill('500');
  await expect(page.locator(w('alimenty'))).toHaveText(/^do\s500,00\szł$/);
  await expect(page.locator(w('inne'))).toHaveText(/^do\s3041,54\szł$/);
  await page.getByLabel('Alimenty z tytułu wykonawczego', { exact: true }).uncheck();
  await page.getByLabel('Brutto w miesiącu (zł)').fill('3000');
  await page.getByLabel('Etat (1 = cały)').fill('0,5');
  await expect(page.locator(w('glowna'))).toHaveText(/^552,79\szł$/);
});

test('zlecenie: z ochroną i bez; zasiłek', async ({ page }) => {
  await page.getByLabel('Skąd pieniądze').selectOption('zlecenie');
  await expect(page.getByLabel('Brutto w miesiącu (zł)')).toBeHidden();
  await page.getByLabel('Na rękę (zł)', { exact: true }).fill('4000');
  await expect(page.locator(w('glowna'))).toHaveText(/^394,15\szł$/);
  await page.getByLabel('Wypłaty się powtarzają').uncheck();
  await expect(page.locator(w('glowna'))).toHaveText(/^4000,00\szł$/);
  await expect(page.locator(w('uwaga'))).toContainText('komornik może zająć całą kwotę');
  await page.getByLabel('Skąd pieniądze').selectOption('zasilek');
  await page.getByLabel('Brutto w miesiącu (zł)').fill('4000');
  await page.getByLabel('Na rękę (zł)', { exact: true }).fill('3520');
  await expect(page.locator(w('glowna'))).toHaveText(/^1000,00\szł$/);
  await expect(page.locator(w('zostaje'))).toHaveText(/^2520,00\szł$/);
});

test('błędne dane: kwota, etat, brak długu', async ({ page }) => {
  await page.getByLabel('Brutto w miesiącu (zł)').fill('abc');
  await expect(page.locator('[data-blad="dane"]')).toContainText('Wpisz kwotę brutto');
  await expect(page.getByLabel('Brutto w miesiącu (zł)')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator(w('glowna'))).toHaveText('—');
  await page.getByLabel('Brutto w miesiącu (zł)').fill('6000');
  await page.getByLabel('Etat (1 = cały)').fill('2');
  await expect(page.locator('[data-blad="dane"]')).toContainText('Wpisz wymiar etatu');
  await page.getByLabel('Etat (1 = cały)').fill('1');
  await page.getByRole('checkbox', { name: 'Inne długi: kredyt' }).uncheck();
  await expect(page.locator('[data-blad="dane"]')).toHaveText(/Zaznacz\sco\snajmniej\sjeden\sdług\./);
});
