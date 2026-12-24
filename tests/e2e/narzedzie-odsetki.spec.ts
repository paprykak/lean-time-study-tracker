import { expect, test, type Page } from '@playwright/test';

// Odsetki za spóźnioną wypłatę na stałych datach. Kwoty zgodne z niezależnym rachunkiem raporty/odsetki/rachunek.py.
const ADRES = '/narzedzia/odsetki-za-spozniona-wyplate';
const pole = (page: Page, lista: 'wyplaty' | 'wplaty', nr: number, p: 'kwota' | 'dzien') =>
  page.locator(`[data-lista="${lista}"] [data-pozycja]`).nth(nr).locator(`[data-pole="${p}"]`);
const w = (page: Page, k: string) => page.locator(`[data-w="${k}"]`);

test.beforeEach(async ({ page }) => {
  await page.goto(ADRES);
  await pole(page, 'wyplaty', 0, 'kwota').fill('5000');
  await pole(page, 'wyplaty', 0, 'dzien').fill('2025-12-10');
  await page.locator('#o-do').fill('2026-12-10');
});

test('5000 zł przez rok: dwa okresy stopy (9,5% i 9,25%), razem 465,38 zł', async ({ page }) => {
  // 84 dni × 9,5% = 109,32 zł i 281 dni × 9,25% = 356,06 zł.
  await expect(w(page, 'odsetki')).toHaveText(/^465,38\szł$/);
  await expect(w(page, 'opis')).toHaveText(/^Za\s365\sdni:\sod\s11\sgrudnia\s2025\sr\.\sdo\s10\sgrudnia\s2026\sr\.$/);
  const wiersze = page.locator('.odsetki-tabela tbody tr:has(td)');
  await expect(wiersze).toHaveCount(2);
  await expect(wiersze.nth(0)).toHaveText(/11\.12\.2025\s–\s04\.03\.2026\s*84\sdni\sod\s5000,00\szł\s*9,5%\s*109,32\szł/);
  await expect(wiersze.nth(1)).toHaveText(/05\.03\.2026\s–\s10\.12\.2026\s*281\sdni\sod\s5000,00\szł\s*9,25%\s*356,06\szł/);
  await expect(w(page, 'razem')).toHaveText(/^5465,38\szł$/);
});

test('dzień wypłaty w niedzielę cofa się na piątek, a z pracującą sobotą na sobotę', async ({ page }) => {
  await pole(page, 'wyplaty', 0, 'dzien').fill('2026-05-10');
  await expect(w(page, 'przesuniecia')).toContainText(/08\.05\.2026\szamiast\s10\.05\.2026/);
  await page.getByLabel('Soboty są u mnie dniami pracy').check();
  await expect(w(page, 'przesuniecia')).toContainText(/09\.05\.2026\szamiast\s10\.05\.2026/);
});

test('druga wypłata: dodanie, numeracja, usunięcie i fokus', async ({ page }) => {
  await page.getByRole('button', { name: 'Dodaj kolejną wypłatę' }).click();
  await expect(pole(page, 'wyplaty', 1, 'kwota')).toBeFocused();
  // Pusty nowy wiersz nie psuje wyniku.
  await expect(w(page, 'odsetki')).toHaveText(/^465,38\szł$/);
  await pole(page, 'wyplaty', 1, 'kwota').fill('1000');
  await expect(page.locator('[data-blad="wyplaty"]')).toHaveText(/^Wypłata\s2:/);
  await expect(pole(page, 'wyplaty', 1, 'dzien')).toHaveAttribute('aria-invalid', 'true');
  await pole(page, 'wyplaty', 1, 'dzien').fill('2026-11-10');
  // 1000 zł × 9,25% × 30 : 365 = 7,60 zł.
  await expect(w(page, 'odsetki')).toHaveText(/^472,98\szł$/);
  await expect(w(page, 'opis')).toHaveText(/^Za\s2\swypłaty,\sdo\s10\sgrudnia\s2026\sr\.$/);
  await page.getByRole('button', { name: 'Usuń wypłatę 2' }).click();
  await expect(pole(page, 'wyplaty', 0, 'kwota')).toBeFocused();
  await expect(w(page, 'odsetki')).toHaveText(/^465,38\szł$/);
});

test('wpłata częściowa: niższa kwota od następnego dnia, zaliczanie na odsetki daje więcej', async ({ page }) => {
  await expect(page.getByLabel('Wpłatę zaliczamy')).toBeHidden();
  await page.getByRole('button', { name: 'Dodaj wpłatę' }).click();
  await pole(page, 'wplaty', 0, 'kwota').fill('2000');
  await pole(page, 'wplaty', 0, 'dzien').fill('2026-03-04');
  // 109,32 zł + 3000 zł × 9,25% × 281 : 365 = 213,64 zł.
  await expect(w(page, 'odsetki')).toHaveText(/^322,96\szł$/);
  await expect(w(page, 'zostalo')).toHaveText(/^3000,00\szł\sbrutto$/);
  await page.getByLabel('Wpłatę zaliczamy').selectOption('odsetki');
  // Z 2000 zł 109,32 zł na odsetki, zostaje 3109,32 zł długu: 221,42 zł odsetek od następnego dnia.
  await expect(w(page, 'zostalo')).toHaveText(/^3109,32\szł\sbrutto$/);
  await expect(w(page, 'odsetki')).toHaveText(/^221,42\szł$/);
  await expect(w(page, 'odsetkiZaplacone')).toHaveText(/^109,32\szł$/);
});

test('wypłata przyszła po terminie: tylko odsetki, także w wezwaniu', async ({ page }) => {
  await page.getByLabel('Co z wypłatą').selectOption('spozniona');
  await expect(page.getByLabel('Dzień zapłaty')).toBeVisible();
  await expect(w(page, 'odsetki')).toHaveText(/^465,38\szł$/);
  await expect(w(page, 'zostalo')).toHaveText(/^0,00\szł$/);
  await expect(page.locator('[data-wiersz="dziennie"]')).toBeHidden();
  await expect(w(page, 'wezwanie')).toContainText(/Wzywam\sdo\szapłaty\sodsetek\sustawowych/);
  await expect(w(page, 'wezwanie')).toContainText(/Razem\sdo\szapłaty:\s465,38\szł/);
});

test('błąd danych: komunikat, kreska w wyniku, bez tabeli i wezwania', async ({ page }) => {
  await pole(page, 'wyplaty', 0, 'kwota').fill('abc');
  await expect(page.locator('[data-blad="wyplaty"]')).toBeVisible();
  await expect(pole(page, 'wyplaty', 0, 'kwota')).toHaveAttribute('aria-invalid', 'true');
  await expect(w(page, 'odsetki')).toHaveText('—');
  await expect(page.locator('.odsetki-tabela')).toBeHidden();
  await expect(page.locator('[data-wezwanie]')).toBeHidden();
  await pole(page, 'wyplaty', 0, 'kwota').fill('5000');
  await expect(page.locator('[data-blad="wyplaty"]')).toBeHidden();
  await page.locator('#o-do').fill('');
  await expect(page.locator('[data-blad="dzien"]')).toBeVisible();
});

test('kopiowanie wezwania: tekst z wyniku i komunikat; bez schowka tekst jest zaznaczony', async ({ page }) => {
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t: string) => void ((window as never as { skopiowane: string }).skopiowane = t) } });
  });
  await page.getByRole('button', { name: 'Kopiuj tekst' }).click();
  await expect(w(page, 'skopiowano')).toHaveText('Skopiowano.');
  const tekst = await page.evaluate(() => (window as never as { skopiowane: string }).skopiowane);
  expect(tekst).toContain('- 5000,00 zł brutto, termin wypłaty 10 grudnia 2025 r.');
  expect(tekst).toContain('Odsetki do dnia 10 grudnia 2026 r. wynoszą 465,38 zł.');
  expect(tekst).not.toMatch(/\u00a0/);
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: () => Promise.reject(new Error('brak zgody')) } });
  });
  await page.getByRole('button', { name: 'Kopiuj tekst' }).click();
  await expect(w(page, 'skopiowano')).toContainText(/Zaznaczyliśmy/);
  expect(await page.evaluate(() => getSelection()?.toString())).toContain('Wezwanie do zapłaty');
});

test('strona sprzed Nowego Roku otwarta 15 marca 2027 r.: liczymy do dziś, wypłata sprzed 30 dni', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-03-15T10:00:00+01:00'));
  // Świeże wejście: ponowne otwarcie tego samego adresu przeglądarka traktuje jak odświeżenie i pola zostają.
  await page.goto('/narzedzia');
  await page.goto(ADRES);
  await expect(page.locator('#o-do')).toHaveValue('2027-03-15');
  await expect(pole(page, 'wyplaty', 0, 'dzien')).toHaveValue('2027-02-13');
  await expect(w(page, 'opis')).toContainText(/15\smarca\s2027/);
});

test('powrót „Wstecz” i odświeżenie: wszystkie pola i dodane wiersze zostają, „dziś” jest bieżące', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-31T10:00:00+01:00'));
  // Świeże wejście: ponowne otwarcie tego samego adresu przeglądarka traktuje jak odświeżenie i pola zostają.
  await page.goto('/narzedzia');
  await page.goto(ADRES);
  await pole(page, 'wyplaty', 0, 'kwota').fill('4111');
  await pole(page, 'wyplaty', 0, 'dzien').fill('2026-02-10');
  await page.getByRole('button', { name: 'Dodaj kolejną wypłatę' }).click();
  await pole(page, 'wyplaty', 1, 'kwota').fill('3222');
  await pole(page, 'wyplaty', 1, 'dzien').fill('2026-04-10');
  await page.getByRole('button', { name: 'Dodaj wpłatę' }).click();
  await pole(page, 'wplaty', 0, 'kwota').fill('1333');
  await pole(page, 'wplaty', 0, 'dzien').fill('2026-05-04');
  await page.getByLabel('Wpłatę zaliczamy').selectOption('odsetki');
  await page.getByLabel('Kwoty wpisuję').selectOption('netto');
  const sprawdz = async () => {
    await expect(pole(page, 'wyplaty', 0, 'kwota')).toHaveValue('4111');
    await expect(pole(page, 'wyplaty', 1, 'kwota')).toHaveValue('3222');
    await expect(pole(page, 'wyplaty', 1, 'dzien')).toHaveValue('2026-04-10');
    await expect(pole(page, 'wplaty', 0, 'kwota')).toHaveValue('1333');
    await expect(page.getByLabel('Wpłatę zaliczamy')).toHaveValue('odsetki');
    await expect(w(page, 'zostalo')).toContainText('na rękę');
  };
  await sprawdz();
  const kwota = await w(page, 'odsetki').innerText();
  await page.goto('/narzedzia');
  await page.goBack();
  await sprawdz();
  await expect(w(page, 'odsetki')).toHaveText(kwota);
  await page.clock.setFixedTime(new Date('2027-01-02T10:00:00+01:00'));
  await page.reload();
  await sprawdz();
  await expect(page.locator('#o-do')).toHaveValue('2027-01-02');
});

test('ponad 30 dni po sprawdzeniu stopy: ostrzeżenie o przyjętej stopie', async ({ page }) => {
  await expect(w(page, 'stopa')).toBeHidden();
  await page.locator('#o-do').fill('2099-12-31');
  await expect(w(page, 'stopa')).toContainText(/przyjmujemy\sostatnią\sznaną/);
});
