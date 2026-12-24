import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { NARZEDZIE_UDT } from './strony';

// Ważność uprawnień UDT: termin wniosku (3 miesiące przed końcem ważności), przedłużenie od dnia upływu,
// zaświadczenia bez daty (straciły ważność 1 stycznia 2024 r.), plik .ics. Daty dalekie od dziś, żeby test był stabilny.
test.beforeEach(async ({ page }) => {
  await page.goto(NARZEDZIE_UDT);
});

test('wózki (10 lat): ważne do 15.06.2029 → wniosek do 15 marca 2029 r., po przedłużeniu 2039', async ({ page }) => {
  await page.getByLabel('Rodzaj urządzenia').selectOption('o-wozki');
  await page.getByLabel('Zaświadczenie ważne do').fill('2029-06-15');
  await expect(page.locator('[data-w="termin"]')).toHaveText('15 marca 2029 r.');
  await expect(page.locator('[data-w="po-przedluzeniu"]')).toHaveText('15 czerwca 2039 r. (o 10 lat od końca ważności)');
  await expect(page.locator('[data-w="status"]')).toHaveAttribute('data-status', 'w-terminie');
});

test('podesty przejezdne (5 lat): przedłużenie o 5 lat', async ({ page }) => {
  await page.getByLabel('Rodzaj urządzenia').selectOption('o-podesty-przejezdne');
  await expect(page.locator('[data-w=\"rodzaj-opis\"]')).toHaveText(/^Obsługa:\sPodesty\sruchome\sprzejezdne\.\sZaświadczenie\sważne\s5\slat\.$/);
  await page.getByLabel('Zaświadczenie ważne do').fill('2030-08-31');
  await expect(page.locator('[data-w="termin"]')).toHaveText('31 maja 2030 r.');
  await expect(page.locator('[data-w="po-przedluzeniu"]')).toContainText('31 sierpnia 2035 r.');
});

test('zaświadczenie bez daty: straciło ważność 1 stycznia 2024 r.', async ({ page }) => {
  await page.getByLabel('Nie ma daty (wydane przed 1 czerwca 2019 r.)').check();
  await expect(page.getByLabel('Zaświadczenie ważne do')).toBeHidden();
  await expect(page.locator('[data-w="termin"]')).toHaveText('1 stycznia 2024 r.');
  await expect(page.locator('[data-w="uwaga"]')).toContainText('trzeba ponownie zdać egzamin');
});

test('data z przeszłości: wygasło, bez pliku kalendarza', async ({ page }) => {
  await page.getByLabel('Zaświadczenie ważne do').fill('2025-01-10');
  await expect(page.locator('[data-w="status"]')).toContainText('Wygasło');
  await expect(page.getByRole('button', { name: 'Dodaj do kalendarza (.ics)' })).toBeDisabled();
});

test('plik .ics z terminem wniosku', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'Pobieranie plików w WebKit Playwright obsługuje inaczej; logikę pliku sprawdzają testy jednostkowe.');
  await page.getByLabel('Zaświadczenie ważne do').fill('2029-06-15');
  const [pobranie] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Dodaj do kalendarza (.ics)' }).click()]);
  expect(pobranie.suggestedFilename()).toBe('uprawnienia-udt.ics');
  const tresc = readFileSync((await pobranie.path())!, 'utf8');
  expect(tresc).toContain('DTSTART;VALUE=DATE:20290315');
  expect(tresc).toContain('DTSTART;VALUE=DATE:20290615');
});

test.describe('bez JavaScriptu', () => {
  test.use({ javaScriptEnabled: false });
  test('tabele okresów ważności są w HTML', async ({ page }) => {
    await page.goto(NARZEDZIE_UDT);
    await expect(page.locator('#ile-lat ~ .tabela tr', { hasText: 'Układnice' }).first()).toContainText('10 lat');
    await expect(page.locator('#konserwacja ~ .tabela tr', { hasText: 'Wózki jezdniowe podnośnikowe' }).first()).toContainText('5 lat');
    await expect(page.locator('#imienne-zezwolenie ~ .tabela').first()).toContainText(/31\sgrudnia\s2026\sr\./);
  });
});

test('konserwacja: krótka opcja bez przedrostka, w opisie „Konserwacja” i okres ważności', async ({ page }) => {
  await page.getByLabel('Rodzaj urządzenia').selectOption('k-wozki');
  await expect(page.getByLabel('Rodzaj urządzenia').locator('option:checked')).toHaveText('Wózki podnośnikowe');
  await expect(page.locator('[data-w="rodzaj-opis"]')).toHaveText(/^Konserwacja:\sWózki\sjezdniowe\spodnośnikowe.*ważne\s5\slat\.$/);
});

test('opłata za egzamin: po 12 miesiącach od komunikatu GUS strona ostrzega o nowszej kwocie', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-02-09T10:00:00+01:00'));
  await page.goto(NARZEDZIE_UDT);
  await expect(page.locator('[data-gus-nowsza]')).toBeHidden();
  await page.clock.setFixedTime(new Date('2027-02-11T10:00:00+01:00'));
  await page.reload();
  await expect(page.locator('[data-gus-nowsza]')).toBeVisible();
  await expect(page.locator('[data-gus-nowsza]')).toHaveText(/GUS\smógł\sjuż\sogłosić\skwotę\sza\s2026\sr\./);
});

// Imienne zezwolenie na wózek od pracodawcy (§ 18 rozporządzenia BHP o wózkach): status liczy przeglądarka, więc ten sam
// build musi być prawdziwy przed 31 grudnia 2026 r. i po nim.
test.describe('imienne zezwolenie od pracodawcy', () => {
  const wybierz = async (page: Page, dzis: string, wystawiono?: string) => {
    await page.clock.setFixedTime(new Date(`${dzis}T10:00:00+01:00`));
    await page.goto(NARZEDZIE_UDT);
    await page.getByLabel('Imienne zezwolenie na wózek od pracodawcy').check();
    if (wystawiono) await page.getByLabel('Zezwolenie wystawione dnia').fill(wystawiono);
  };
  const w = (page: Page, k: string) => page.locator(`[data-w="${k}"]`);

  for (const [wystawiono, termin, status2612, klasa2612, status2701, klasa2701] of [
    ['2004-12-31', '31 grudnia 2023 r.', /^Straciło\sważność:\s1089\sdni\stemu$/, 'po-terminie', /^Straciło\sważność:\s1098\sdni\stemu$/, 'po-terminie'],
    ['2005-01-01', '31 grudnia 2026 r.', /^Pilne:\skoniec\sważności\sza\s7\sdni$/, 'pilne', /^Straciło\sważność:\s2\sdni\stemu$/, 'po-terminie'],
    ['2014-12-31', '31 grudnia 2026 r.', /^Pilne:\skoniec\sważności\sza\s7\sdni$/, 'pilne', /^Straciło\sważność:\s2\sdni\stemu$/, 'po-terminie'],
    ['2015-01-01', '31 grudnia 2027 r.', /^Ważne:\skoniec\sważności\sza\s372\sdni$/, 'w-terminie', /^Ważne:\skoniec\sważności\sza\s363\sdni$/, 'w-terminie'],
  ] as const) {
    test(`wystawione ${wystawiono}: stan na 24.12.2026 i 2.01.2027`, async ({ page }) => {
      await wybierz(page, '2026-12-24', wystawiono);
      await expect(w(page, 'termin')).toHaveText(termin);
      await expect(w(page, 'status')).toHaveText(status2612);
      await expect(w(page, 'status')).toHaveAttribute('data-status', klasa2612);
      await wybierz(page, '2027-01-02', wystawiono);
      await expect(w(page, 'termin')).toHaveText(termin);
      await expect(w(page, 'status')).toHaveText(status2701);
      await expect(w(page, 'status')).toHaveAttribute('data-status', klasa2701);
    });
  }

  test('co dalej: od kiedy zaświadczenie UDT, egzamin, opłata; pola zaświadczenia ukryte', async ({ page }) => {
    await wybierz(page, '2026-12-24', '2010-06-01');
    await expect(page.getByLabel('Rodzaj urządzenia')).toBeHidden();
    await expect(page.getByLabel('Zaświadczenie ważne do')).toBeHidden();
    await expect(w(page, 'naglowek')).toHaveText(/^Zezwolenie\sważne\snajdłużej\sdo$/);
    await expect(w(page, 'od-kiedy-udt')).toHaveText(/^od\s1\sstycznia\s2027\sr\.,/);
    await expect(w(page, 'uwaga')).toHaveText(/Złóż\swniosek\so\segzamin.*30\sdni\sroboczych.*nie\sprzewiduje\sprzedłużenia/);
    const lista = page.locator('.wynik-lista:visible');
    await expect(lista).toHaveCount(1);
    await expect(lista).toContainText(/ustawa\snie\swymaga\skursu/);
    await expect(lista).toContainText(/333,88\szł/);
    await wybierz(page, '2027-01-02', '2010-06-01');
    await expect(w(page, 'naglowek')).toHaveText(/^Zezwolenie\sbyło\sważne\snajdłużej\sdo$/);
    await expect(w(page, 'uwaga')).toHaveText(/nie\suprawnia\sdo\sobsługi\swózka\spodnośnikowego.*zaświadczenie\sUDT/);
    await expect(page.getByRole('button', { name: 'Dodaj do kalendarza (.ics)' })).toBeDisabled();
  });

  test('data od 10.08.2018: bez podstawy w przepisach; data z przyszłości: błąd; powrót do zaświadczenia czyści wynik', async ({ page }) => {
    await wybierz(page, '2026-12-24', '2018-08-10');
    await expect(w(page, 'termin')).toHaveText(/^Bez\spodstawy\sw\sprzepisach$/);
    await expect(w(page, 'uwaga')).toHaveText(/Od\s10\ssierpnia\s2018\sr\./);
    const pole = page.getByLabel('Zezwolenie wystawione dnia');
    await pole.fill('2027-03-01');
    await expect(page.locator('#udt-wystawiono-blad')).toHaveText(/z\sprzyszłości/);
    await expect(pole).toHaveAttribute('aria-invalid', 'true');
    await expect(w(page, 'termin')).toHaveText('Wpisz datę');
    await pole.fill('2012-05-05');
    await expect(page.locator('#udt-wystawiono-blad')).toBeHidden();
    await expect(pole).not.toHaveAttribute('aria-invalid', 'true');
    await page.getByLabel('Zaświadczenie UDT', { exact: true }).check();
    await expect(pole).toBeHidden();
    await expect(w(page, 'naglowek')).toHaveText(/^Wniosek\so\sprzedłużenie\snajpóźniej$/);
    await expect(w(page, 'termin')).toHaveText('Wpisz datę');
    await expect(w(page, 'status')).toBeHidden();
    await expect(w(page, 'uwaga')).toBeHidden();
  });

  test('plik .ics: ostatni dzień ważności', async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'Pobieranie plików w WebKit Playwright obsługuje inaczej; logikę pliku sprawdzają testy jednostkowe.');
    await wybierz(page, '2026-12-24', '2010-06-01');
    const [pobranie] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Dodaj do kalendarza (.ics)' }).click()]);
    expect(pobranie.suggestedFilename()).toBe('zezwolenie-na-wozek.ics');
    const tresc = readFileSync((await pobranie.path())!, 'utf8');
    expect(tresc).toContain('DTSTART;VALUE=DATE:20261231');
    expect(tresc.match(/BEGIN:VEVENT/g)).toHaveLength(1);
  });

  test('po powrocie „Wstecz” wynik odpowiada wybranemu dokumentowi i dacie', async ({ page }) => {
    await wybierz(page, '2026-12-24', '2010-06-01');
    await page.goto('/narzedzia/czy-potrzebne-uprawnienia-udt');
    await page.goBack();
    await expect(page.getByLabel('Imienne zezwolenie na wózek od pracodawcy')).toBeChecked();
    await expect(page.getByLabel('Zezwolenie wystawione dnia')).toHaveValue('2010-06-01');
    await expect(w(page, 'termin')).toHaveText('31 grudnia 2026 r.');
  });

  test('link z „czy potrzebne uprawnienia UDT” prowadzi do sekcji z tabelą trzech terminów', async ({ page }) => {
    await page.goto('/narzedzia/czy-potrzebne-uprawnienia-udt');
    await page.locator('main a[href="/narzedzia/waznosc-uprawnien-udt#imienne-zezwolenie"]').click();
    await expect(page).toHaveURL(/waznosc-uprawnien-udt#imienne-zezwolenie$/);
    const wiersze = page.locator('#imienne-zezwolenie ~ .tabela').first().locator('tbody tr');
    await expect(wiersze).toHaveCount(3);
    await expect(wiersze.nth(0)).toHaveText(/do\s31\sgrudnia\s2004\sr\.\s*31\sgrudnia\s2023\sr\.\s*§\s18\spkt\s1/);
    await expect(wiersze.nth(1)).toHaveText(/od\s1\sstycznia\s2005\sr\.\sdo\s31\sgrudnia\s2014\sr\.\s*31\sgrudnia\s2026\sr\.\s*§\s18\spkt\s2/);
    await expect(wiersze.nth(2)).toHaveText(/od\s1\sstycznia\s2015\sr\.\s*31\sgrudnia\s2027\sr\.\s*§\s18\spkt\s3/);
  });

  test('dostępność (axe) i klawiatura w trybie zezwolenia', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-12-24T10:00:00+01:00'));
    await page.goto(NARZEDZIE_UDT);
    await page.getByLabel('Zaświadczenie UDT', { exact: true }).focus();
    await page.keyboard.press('ArrowDown');
    await expect(page.getByLabel('Imienne zezwolenie na wózek od pracodawcy')).toBeChecked();
    await page.keyboard.press('Tab');
    await expect(page.getByLabel('Zezwolenie wystawione dnia')).toBeFocused();
    await page.getByLabel('Zezwolenie wystawione dnia').fill('2010-06-01');
    const wynik = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(wynik.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([]);
  });

  test.describe('320 px', () => {
    test.use({ viewport: { width: 320, height: 640 } });
    test('nic nie wystaje w bok', async ({ page }) => {
      await wybierz(page, '2026-12-24', '2010-06-01');
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
      await wybierz(page, '2026-12-24', '2019-06-01');
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
    });
  });
});

test.describe('telefon 320 px', () => {
  test.use({ viewport: { width: 320, height: 640 } });
  test('żadna opcja listy rodzajów nie jest szersza niż pole', async ({ page }) => {
    const uciete = await page.locator('#udt-rodzaj').evaluate(async (el) => {
      const s = el as HTMLSelectElement;
      const styl = getComputedStyle(s);
      const ctx = document.createElement('canvas').getContext('2d')!;
      ctx.font = `${styl.fontWeight} ${styl.fontSize} ${styl.fontFamily}`;
      // Mierzymy fontem strony, nie zastępczym: bez tego wynik zależy od fontów systemu (w CI szersze).
      await document.fonts.load(ctx.font, [...s.options].map((o) => o.text).join(''));
      const miejsce = s.clientWidth - 40;
      return [...s.options].filter((o) => ctx.measureText(o.text).width > miejsce).map((o) => o.text);
    });
    expect(uciete).toEqual([]);
  });
});
