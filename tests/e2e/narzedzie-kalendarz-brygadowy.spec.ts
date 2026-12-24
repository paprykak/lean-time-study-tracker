import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import jsQR from 'jsqr';
import { adresNarzedzia } from '../../src/data/narzedzia';
import { SYSTEMY, odczytajStan } from '../../src/lib/narzedzia/brygady';

// Kalendarz brygadowy: od dotknięcia zmiany do kalendarza, linku, kodu QR, pliku i kartki. Zegar ustawiony na czwartek
// 24 grudnia 2026 r. (Wigilia, dzień wolny od pracy), żeby daty w testach się nie starzały.
const ADRES = adresNarzedzia('kalendarz-brygadowy');
const w = (page: Page, k: string) => page.locator(`[data-w="${k}"]`);

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-24T11:00:00Z'));
  // Udostępnianie i schowek zapisują się w oknie: test czyta link, a nie okno systemowe.
  await page.addInitScript(() => {
    const okno = window as unknown as { skopiowane: string; wydruki: number };
    okno.wydruki = 0;
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t: string) => void (okno.skopiowane = t) }, configurable: true });
    window.print = () => void okno.wydruki++;
  });
});
const skopiowane = (page: Page) => page.evaluate(() => (window as unknown as { skopiowane: string }).skopiowane);

test('jedno dotknięcie: dziś, jutro, najbliższe wolne i cały rok', async ({ page }) => {
  await page.goto(ADRES);
  await expect(w(page, 'dzis')).toHaveText('Wskaż swoje miejsce w cyklu');
  await expect(w(page, 'miesiace')).toBeHidden();
  await page.getByLabel('noc, 3. z 4').check({ force: true });
  await expect(w(page, 'dzis')).toHaveText(/^Noc\s22:00–6:00$/);
  await expect(w(page, 'jutro')).toHaveText(/^Jutro\s\(piątek\):\snoc\s22:00–6:00\.$/);
  await expect(w(page, 'wolne')).toHaveText(/za\s2\sdni,\ssobota\s26\sgrudnia\s\(2\sdni\)/);
  await expect(page.locator('.miesiac')).toHaveCount(12);
  await expect(page.locator('[data-dzien="2027-01-01"]')).toHaveAttribute('aria-label', /piątek\s1\sstycznia:\swolne,\sNowy\sRok/);
  // Liczby z niezależnego rachunku (raporty/grafik/rachunek.py, ten sam cykl i początek 12 grudnia 2026 r.).
  await expect(w(page, 'kafle')).toContainText('273');
  await expect(w(page, 'kafle')).toContainText('2184');
  await expect(w(page, 'wymiar')).toContainText(/Różnica\s176\sh\sto\sok\.\s22\szmiany/);
  expect(new URL(page.url()).hash).toBe('#s=4a&d=2026-12-12&r=2027');
});

test('adres pamięta grafik: ta sama strona po otwarciu linku, a zły adres to zwykły początek', async ({ page }) => {
  await page.goto(`${ADRES}#s=12b&d=2026-12-22&g=0700&r=2027&z=270103U`);
  await expect(w(page, 'dzis')).toHaveText(/^Noc\s19:00–7:00$/);
  await expect(page.getByLabel('Zmiany 12 h', { exact: true })).toBeChecked();
  await expect(page.locator('[data-dzien="2027-01-03"]')).toHaveAttribute('aria-label', /urlop.*zmienione/);
  await page.goto('about:blank');
  await page.goto(`${ADRES}#s=<img src=x onerror=alert(1)>&d=2026-12-22`);
  await expect(w(page, 'dzis')).toHaveText('Wskaż swoje miejsce w cyklu');
});

test('link dla brygady: odbiorca wybiera tylko brygadę i ma swój kalendarz', async ({ page }) => {
  await page.goto(ADRES);
  await page.getByLabel('noc, 3. z 4').check({ force: true });
  await page.locator('[data-nazwa="1"]').fill('Zielona');
  await page.locator('[data-dzien="2027-01-04"]').click();
  await page.locator('[data-kod="L"]').click();
  await page.locator('form [data-akcja="brygada"]').click();
  const link = await skopiowane(page);
  expect(link).toContain('b=1');
  expect(link).not.toContain('z=');
  await page.goto('about:blank');
  await page.goto(link);
  await expect(page.getByRole('heading', { name: 'Wybierz swoją brygadę' })).toBeVisible();
  await expect(page.locator('[data-panel="kreator"]')).toBeHidden();
  await expect(page.locator('.brygada')).toHaveCount(4);
  // Druga brygada jest w cyklu 4 dni dalej: noc 3. z 4 → 1. dzień rannych.
  await page.getByRole('button', { name: /Brygada\sZielona.*dziś\srano/ }).click();
  await expect(w(page, 'dzis')).toHaveText(/^Rano\s6:00–14:00$/);
  await expect(page.getByLabel('rano, 1. z 4')).toBeChecked();
  expect(new URL(page.url()).hash).toContain('i=1');
});

test('zmiana dnia: dodatkowe wolne liczy się w miesiącu, a L4 nie wychodzi w wysłanym linku', async ({ page }) => {
  await page.goto(`${ADRES}#s=4a&d=2026-12-12&r=2027`);
  const styczen = page.locator('.miesiac').first();
  await expect(styczen).toContainText(/184\sh,\s8\snocek/);
  await page.locator('[data-dzien="2027-01-07"]').click();
  await expect(page.locator('[data-okno="dzien"]')).toContainText(/Według\scyklu:\snoc\s22:00–6:00/);
  await page.getByRole('button', { name: 'wolne', exact: true }).click();
  await expect(styczen).toContainText(/176\sh,\s7\snocek/);
  await expect(page.locator('[data-dzien="2027-01-07"]')).toBeFocused();
  await page.locator('[data-dzien="2027-01-08"]').click();
  await page.locator('[data-kod="L"]').click();
  await expect(w(page, 'kafle')).toContainText('Dni L4');
  expect(page.url()).toContain('270108L');
  await page.locator('[data-akcja="wyslij"]').click();
  expect(await skopiowane(page)).toContain('z=270107W.270108W');
  await page.locator('[data-dzien="2027-01-07"]').click();
  await page.getByRole('button', { name: 'Wróć do cyklu' }).click();
  expect(page.url()).not.toContain('270107');
});

test('kod QR odczytany dekoderem prowadzi do kalendarza tej samej brygady', async ({ page }) => {
  await page.goto(`${ADRES}#s=5a&d=2026-12-20&r=2027&n=Czerwona.B.C.D.E`);
  await page.locator('[data-akcja="kod"]').click();
  await expect(page.locator('.kod-qr svg')).toBeVisible();
  const obraz = await page.evaluate(async () => {
    const svg = document.querySelector('.kod-qr svg')!;
    const img = new Image();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg).replace('<svg ', '<svg width="600" height="600" '))}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = c.height = 600;
    const k = c.getContext('2d')!;
    k.drawImage(img, 0, 0, 600, 600);
    return [...k.getImageData(0, 0, 600, 600).data];
  });
  const kod = jsQR(new Uint8ClampedArray(obraz), 600, 600);
  const adres = new URL(kod!.data);
  expect(adres.pathname).toBe(ADRES);
  expect(odczytajStan(adres.hash)).toMatchObject({ start: '2026-12-20', dlaBrygady: true, nazwy: ['Czerwona', 'B', 'C', 'D', 'E'], rok: 2027 });
});

test('plik do telefonu: serie zmian od dziś do końca roku', async ({ page }) => {
  await page.goto(`${ADRES}#s=4a&d=2026-12-12&r=2027`);
  const pobranie = page.waitForEvent('download');
  await page.locator('[data-akcja="ics"]').click();
  const plik = await pobranie;
  expect(plik.suggestedFilename()).toBe('moje-zmiany-2027.ics');
  const tresc = await new Response((await plik.createReadStream()) as unknown as ReadableStream).text();
  expect(tresc.match(/BEGIN:VEVENT/g)).toHaveLength(12);
  expect(tresc).toContain('DTSTART:20261224T220000');
  await expect(w(page, 'komunikat')).toContainText(/od\sdziś\sdo\skońca\s2027/);
});

test('praca tygodniami i własny cykl', async ({ page }) => {
  await page.goto(ADRES);
  await page.getByLabel('Tygodniami').check();
  await expect(w(page, 'miejsce-tytul')).toContainText(/Którą\szmianę\smasz\sw\stym\stygodniu/);
  await page.locator('.miejsce', { hasText: 'popołudnie' }).click();
  // Wigilia jest wolna, a następny dzień roboczy to poniedziałek 28 grudnia: tydzień nocny.
  await expect(w(page, 'dzis')).toHaveText('Wolne');
  await page.locator('[data-w="rok"]').selectOption('2026');
  await expect(page.locator('[data-dzien="2026-12-23"]')).toHaveAttribute('aria-label', /popołudnie/);
  await expect(page.locator('[data-dzien="2026-12-28"]')).toHaveAttribute('aria-label', /noc\s22:00–6:00/);

  await page.getByLabel('Własny cykl').check();
  await expect(page.locator('[data-krok="miejsce"]')).toBeHidden();
  for (const k of ['R', 'R', 'W', 'N', 'W']) await page.locator(`[data-dodaj="${k}"]`).click();
  await expect(w(page, 'wlasny-opis')).toContainText(/Cykl\sma\s5\sdni/);
  await page.locator('[data-usun]').click();
  await expect(w(page, 'wlasny-opis')).toContainText(/Cykl\sma\s4\sdni/);
  await page.getByLabel('rano, 2. z 2').check({ force: true });
  await expect(w(page, 'dzis')).toHaveText(/^Rano/);
  await expect(w(page, 'jutro')).toContainText('wolne');
  await expect(page.getByRole('heading', { name: 'Cała brygada i kartka na tablicę' })).toBeHidden();
  expect(page.url()).toContain('s=x8-RRWN');
});

test('klawiatura: jeden przystanek tabulatora, strzałki po dniach, Enter otwiera dzień', async ({ page }) => {
  await page.goto(`${ADRES}#s=4a&d=2026-12-12&r=2027`);
  await expect(page.locator('.dzien[tabindex="0"]')).toHaveCount(1);
  await page.locator('[data-dzien="2027-01-01"]').focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('[data-dzien="2027-01-09"]')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-okno="dzien"]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-dzien="2027-01-09"]')).toBeFocused();
});

test('po północy „dziś” to następny dzień, bez odświeżania strony', async ({ page }) => {
  await page.goto(`${ADRES}#s=4a&d=2026-12-12&r=2027`);
  await expect(w(page, 'dzis')).toHaveText(/^Noc/);
  await page.clock.setFixedTime(new Date('2026-12-26T06:00:00Z'));
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(w(page, 'dzis')).toHaveText('Wolne');
  await expect(w(page, 'wolne')).toHaveText(/do\skońca\sdnia\sniedziela\s27\sgrudnia/);
});

test('złe dane: komunikat przy dacie i godzinie, kalendarz zostaje', async ({ page }) => {
  await page.goto(`${ADRES}#s=4a&d=2026-12-12&r=2027`);
  await page.getByText('Inny dzień albo inne godziny zmian').click();
  await page.locator('#k-pierwsza').fill('13:00');
  await expect(page.locator('#k-blad')).toContainText(/przed\społudniem/);
  await expect(page.locator('#k-pierwsza')).toHaveAttribute('aria-invalid', 'true');
  await page.locator('#k-pierwsza').fill('05:45');
  await page.locator('#k-pierwsza').blur();
  await expect(page.locator('#k-blad')).toBeHidden();
  await expect(w(page, 'dzis')).toHaveText(/^Noc\s21:45–5:45$/);
});

test('ułożony kalendarz i okna bez błędów dostępności, bez przewijania w bok przy 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto(`${ADRES}#s=4f&d=2026-12-13&r=2027&n=Brygada Żółta`);
  await expect(page.locator('.miesiac')).toHaveCount(12);
  const przewija = () => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  expect(await przewija()).toBe(false);
  const axe = async () => (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].target}`);
  expect(await axe()).toEqual([]);
  await page.locator('[data-dzien="2027-01-05"]').click();
  expect(await axe()).toEqual([]);
  await page.keyboard.press('Escape');
  await page.goto('about:blank');
  await page.goto(`${ADRES}#s=4f&d=2026-12-13&r=2027&b=1`);
  await expect(page.locator('.brygada')).toHaveCount(4);
  expect(await axe()).toEqual([]);
  expect(await przewija()).toBe(false);
});

test('kartki: rok osoby i rok brygad mieszczą się na jednej stronie A4 w każdym systemie', async ({ page, browserName }, info) => {
  test.skip(browserName !== 'chromium' || info.project.name !== 'komputer', 'PDF tworzy tylko Chromium');
  test.setTimeout(60_000);
  const strony = async () => ((await page.pdf({ preferCSSPageSize: true, printBackground: true })).toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length;
  for (const x of SYSTEMY) {
    await page.goto('about:blank');
    await page.goto(`${ADRES}#s=${x.id}&d=2026-12-21&r=2027`);
    await expect(page.locator('.miesiac')).toHaveCount(12);
    expect(await strony(), `${x.id}: osoba`).toBe(1);
    await page.locator('[data-akcja="druk-brygady"]').first().click();
    await expect(page.locator('.kartka-brygad .kartka-kod svg')).toBeAttached();
    expect(await page.evaluate(() => (window as unknown as { wydruki: number }).wydruki)).toBe(1);
    await expect(page.locator('.kartka-tytul')).toHaveText('Grafik brygad 2027');
    expect(await strony(), `${x.id}: brygady`).toBe(1);
    // Po wydruku (zdarzenie afterprint, także przy tworzeniu PDF) kartka wraca do grafiku osoby.
    await expect(page.locator('.kartka-tytul')).toHaveText('Mój grafik 2027');
  }
});

test('strona główna prowadzi do kalendarza', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: /Kalendarz\sbrygadowy\s20\d\d/ }).first().click();
  await expect(page).toHaveURL(new RegExp(`${ADRES}$`));
});
