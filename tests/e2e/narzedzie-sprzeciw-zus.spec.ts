import { expect, test, type Page } from '@playwright/test';

// Sprzeciw od orzeczenia ZUS i odwołanie od decyzji: wartości jak w sprzeciw-zus.test.ts, zegar przeglądarki przed i po Nowym Roku.
const ADRES = '/narzedzia/sprzeciw-od-orzeczenia-zus';
const w = (page: Page, k: string) => page.locator(`[data-w="${k}"]`);
async function otworz(page: Page, dzis: string) {
  await page.clock.setFixedTime(new Date(`${dzis}T10:00:00+01:00`));
  await page.goto(ADRES);
}

test('24 grudnia 2026 r.: orzeczenie z 18 grudnia, dwie daty i komisja lekarska', async ({ page }) => {
  await otworz(page, '2026-12-24');
  await expect(page.getByLabel('Dzień doręczenia pisma')).toHaveValue('2026-12-24');
  await expect(w(page, 'wynik')).toHaveText(/^7\sstycznia\s2027\sr\.$/);
  await page.getByLabel('Dzień doręczenia pisma').fill('2026-12-18');
  await expect(w(page, 'wynik')).toHaveText(/^1\sstycznia\s2027\sr\.$/);
  await expect(w(page, 'drugaData')).toHaveText(/^4\sstycznia\s2027\sr\.$/);
  await expect(w(page, 'praktycznie')).toContainText(/Nowy\sRok/);
  await expect(w(page, 'kroki')).toContainText(/komisja\slekarska/);
});

test('ta sama strona 2 stycznia 2027 r.: inny lekarz orzecznik, bez przebudowy', async ({ page }) => {
  await otworz(page, '2027-01-02');
  await page.getByLabel('Dzień doręczenia pisma').fill('2026-12-18');
  await expect(w(page, 'kroki')).toContainText(/inny\slekarz\sorzecznik/);
  await expect(w(page, 'kroki')).not.toContainText(/komisja\slekarska/);
  await expect(w(page, 'wynik')).toHaveText(/^4\sstycznia\s2027\sr\.$/);
});

test('decyzja bez sprzeciwu: miesiąc, ostrzeżenie, dwa wzory', async ({ page }) => {
  await otworz(page, '2027-01-04');
  await expect(page.getByText('Czy był sprzeciw od orzeczenia')).toBeHidden();
  await page.getByLabel('Decyzja ZUS').check();
  await page.getByLabel('Dzień doręczenia pisma').fill('2026-12-09');
  await expect(w(page, 'wynik')).toHaveText(/^9\sstycznia\s2027\sr\.$/);
  await expect(w(page, 'drugaData')).toHaveText(/^11\sstycznia\s2027\sr\.$/);
  await expect(page.locator('[data-wzor="1"]')).toBeHidden();
  await page.getByLabel('Nie', { exact: true }).check();
  await expect(w(page, 'uwagi')).toContainText(/sąd\sodrzuci/);
  await expect(page.locator('[data-wzor="0"] textarea')).toHaveValue(/PRZYWRÓCENIE TERMINU/);
  await expect(page.locator('[data-wzor="1"] textarea')).toHaveValue(/ODWOŁANIE OD DECYZJI ZUS/);
});

test('pismo po kontroli L4: bez sprzeciwu, bez wzoru', async ({ page }) => {
  await otworz(page, '2027-01-04');
  await page.getByLabel('Zaświadczenie lekarza ZUS po kontroli L4').check();
  await expect(w(page, 'wynik')).toHaveText(/^Nie\sprzysługuje$/);
  await expect(w(page, 'uwagi')).toContainText(/7\sdni/);
  await expect(page.getByLabel('Czego dotyczy')).toBeHidden();
  await expect(page.getByLabel('Dzień doręczenia pisma')).toBeHidden();
  await expect(page.locator('[data-wzor="0"]')).toBeHidden();
});

test('wzór: kopiowanie albo zaznaczenie, data z formularza', async ({ page }) => {
  await otworz(page, '2026-12-24');
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t: string) => { (window as unknown as { schowek: string }).schowek = t; } } }));
  await page.getByRole('button', { name: 'Skopiuj wzór' }).click();
  await expect(page.locator('[data-wzor="0"] [data-skopiowano]')).toContainText('Skopiowano');
  expect(await page.evaluate(() => (window as unknown as { schowek: string }).schowek)).toContain('Orzeczenie doręczono mi 24 grudnia 2026 r.');
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => { throw new Error('brak zgody'); } } }));
  await page.getByRole('button', { name: 'Skopiuj wzór' }).click();
  await expect(page.locator('[data-wzor="0"] [data-skopiowano]')).toContainText('zaznaczony');
});

test('błędna data: komunikat, a po poprawie wynik', async ({ page }) => {
  await otworz(page, '2026-12-24');
  const pole = page.getByLabel('Dzień doręczenia pisma');
  await pole.fill('2026-12-25');
  await expect(page.locator('#s-blad')).toHaveText(/nie\smoże\sbyć\spóźniejszy/);
  await expect(w(page, 'wynik')).toHaveText('—');
  await expect(page.locator('[data-wzor="0"]')).toBeHidden();
  await pole.fill('2026-12-09');
  await expect(page.locator('#s-blad')).toBeHidden();
  await expect(w(page, 'wynik')).toHaveText(/^23\sgrudnia\s2026\sr\.$/);
});

test('linki do narzędzia ze stron o rencie i zmianach 2027', async ({ page }) => {
  for (const a of ['renta-z-tytulu-niezdolnosci-do-pracy', 'swiadczenie-rehabilitacyjne', 'odszkodowanie-za-wypadek-przy-pracy', 'zmiany-w-prawie-pracy-2027']) {
    await page.goto(`/narzedzia/${a}`);
    await expect(page.locator(`main a[href="${ADRES}"]:not(.podobne-link)`).first()).toBeAttached();
  }
});
