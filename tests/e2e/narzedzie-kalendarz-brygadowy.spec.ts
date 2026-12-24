import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import jsQR from 'jsqr';
import { adresNarzedzia } from '../../src/data/narzedzia';
import { SYSTEMY, odczytajStan, systemZId } from '../../src/lib/narzedzia/brygady';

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
  await page.getByLabel('nocka, 3. z 4').check({ force: true });
  await expect(w(page, 'dzis')).toHaveText(/^Nocka\s22:00–6:00$/);
  await expect(w(page, 'jutro')).toHaveText(/^Jutro\s\(piątek\):\snocka\s22:00–6:00\.$/);
  await expect(w(page, 'wolne')).toHaveText(/^Najbliższe\swolne:\ssobota\s26\sgrudnia,\s2\sdni\.$/);
  await expect(page.locator('.miesiac')).toHaveCount(12);
  await expect(page.locator('[data-dzien="2027-01-01"]')).toHaveAttribute('aria-label', /piątek\s1\sstycznia:\swolne,\sNowy\sRok/);
  // Liczby z niezależnego rachunku (raporty/grafik/rachunek.py, ten sam cykl i początek 12 grudnia 2026 r.).
  await expect(w(page, 'kafle')).toContainText('273');
  await expect(w(page, 'kafle')).toContainText('2184');
  // Art. 147 Kp: 114 dni wolnych w 2027 r., w cyklu 92.
  await expect(w(page, 'wymiar')).toContainText(/92\swolne\sdni.*114.*ok\.\s22\sdni/);
  await expect(w(page, 'swieta-blisko').locator('li')).toHaveText([/Wigilia, czwartek\s24\sgrudnia: nocka od\s22:00/, /Boże Narodzenie, piątek\s25\sgrudnia: nocka od\s22:00/, /sobota\s26\sgrudnia: wolne/]);
  expect(new URL(page.url()).hash).toBe('#s=4a&d=2026-12-12&r=2027');
});

test('adres pamięta grafik: ta sama strona po otwarciu linku, a zły adres to zwykły początek', async ({ page }) => {
  await page.goto(`${ADRES}#s=12b&d=2026-12-22&g=0700&r=2027&z=270103U`);
  await expect(w(page, 'dzis')).toHaveText(/^Nocka\s19:00–7:00$/);
  // Z zakładki od razu „Dziś”: ustawienia są zwinięte, a po otwarciu odpowiadają grafikowi.
  await expect(w(page, 'pola')).toBeHidden();
  await expect(page.locator('#wynik-tytul')).toBeInViewport();
  await page.getByRole('button', { name: 'Zmień cykl albo miejsce w cyklu' }).click();
  await expect(page.locator('#kalkulator-tytul')).toBeFocused();
  await expect(page.getByLabel('Zmiany 12 h', { exact: true })).toBeChecked();
  await expect(page.locator('[data-dzien="2027-01-03"]')).toHaveAttribute('aria-label', /urlop.*wpisane\sręcznie/);
  await page.goto('about:blank');
  await page.goto(`${ADRES}#s=<img src=x onerror=alert(1)>&d=2026-12-22`);
  await expect(w(page, 'dzis')).toHaveText('Wskaż swoje miejsce w cyklu');
});

test('link dla brygady: odbiorca wybiera tylko brygadę i ma swój kalendarz', async ({ page }) => {
  await page.goto(ADRES);
  await page.getByLabel('nocka, 3. z 4').check({ force: true });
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
  // Brygada z wolnym dniem jest opisana tak, żeby też się znalazła.
  await expect(page.locator('.brygada')).toHaveText([/dziś\snocka/, /dziś\srano/, /dziś\swolne,\sjutro\spopołudnie/, /dziś\spopołudnie/]);
  // Pomyłka: „Wstecz” wraca do wyboru brygady.
  await page.locator('.brygada').first().click();
  await expect(w(page, 'dzis')).toHaveText(/^Nocka/);
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Wybierz swoją brygadę' })).toBeVisible();
  // Druga brygada jest w cyklu 4 dni dalej: nocka 3. z 4 → 1. dzień rannych.
  await page.getByRole('button', { name: /Brygada\sZielona.*dziś\srano/ }).click();
  await expect(w(page, 'dzis')).toHaveText(/^Rano\s6:00–14:00$/);
  await expect(page.locator('#wynik-tytul')).toBeFocused();
  await expect(w(page, 'pola')).toBeHidden();
  expect(new URL(page.url()).hash).toContain('i=1');
  // Poprawka miejsca w cyklu wskazuje inną brygadę z tego samego grafiku, a nie przesuwa wszystkich.
  await page.getByRole('button', { name: 'Zmień cykl albo miejsce w cyklu' }).click();
  await expect(page.getByLabel('rano, 1. z 4')).toBeChecked();
  await page.getByLabel('popołudnie, 4. z 4').check({ force: true });
  expect(new URL(page.url()).hash).toMatch(/d=2026-12-12.*i=3/);
  await expect(page.locator('[data-nazwa="1"]')).toHaveValue('Zielona');
  // Miejsca, w którym nie ma dziś żadnej brygady, nie da się wskazać ani palcem, ani strzałką.
  await expect(page.getByLabel('rano, 2. z 4')).toBeDisabled();
  await expect(w(page, 'tylko-brygady')).toBeVisible();
  await page.getByLabel('popołudnie, 4. z 4').press('ArrowRight');
  expect(new URL(page.url()).hash).toMatch(/d=2026-12-12.*n=A\.Zielona.*i=\d/);
  await page.getByRole('button', { name: 'Ułóż własny grafik' }).click();
  await expect(page.getByLabel('rano, 2. z 4')).toBeEnabled();
  await page.goBack();
  await expect(w(page, 'dzis')).toHaveText(/^(?:Nocka|Rano|Popołudnie|Wolne)/);
});

test('zmiana dnia: dodatkowe wolne liczy się w miesiącu, a L4 nie wychodzi w wysłanym linku', async ({ page }) => {
  await page.goto(`${ADRES}#s=4a&d=2026-12-12&r=2027`);
  const styczen = page.locator('.miesiac').first();
  await expect(styczen).toContainText(/184\sh,\s8\snocek/);
  await page.locator('[data-dzien="2027-01-07"]').click();
  await expect(page.locator('[data-okno="dzien"]')).toContainText(/Z\scyklu:\snocka\s22:00–6:00/);
  await page.getByRole('button', { name: 'wolne', exact: true }).click();
  await expect(styczen).toContainText(/176\sh,\s7\snocek/);
  await expect(page.locator('[data-dzien="2027-01-07"]')).toBeFocused();
  await page.locator('[data-dzien="2027-01-08"]').click();
  await page.locator('[data-kod="L"]').click();
  await expect(w(page, 'kafle')).toContainText('Dni L4');
  expect(page.url()).toContain('270108L');
  await page.locator('[data-akcja="wyslij"]').click();
  expect(await skopiowane(page)).toContain('z=270107W2');
  // L4 w dniu wolnym z cyklu nie zostawia w wysłanym linku żadnego śladu.
  await page.locator('[data-dzien="2027-01-01"]').click();
  await page.locator('[data-kod="L"]').click();
  expect(page.url()).toContain('270101L');
  await page.locator('[data-akcja="wyslij"]').click();
  expect(await skopiowane(page)).toContain('z=270107W2');
  expect(await skopiowane(page)).not.toContain('270101');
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
  // 12 serii na 2027 r. i 6 na ostatni tydzień grudnia, z rokiem w identyfikatorze: plik z 2026 r. się nie zdubluje.
  expect(tresc.match(/UID:zmiana-4a-\d+-2027-/g)).toHaveLength(12);
  expect(tresc.match(/UID:zmiana-4a-\d+-2026-/g)).toHaveLength(6);
  expect(tresc).toContain('DTSTART:20261224T220000');
  await expect(w(page, 'komunikat')).toContainText(/od\sdziś\sdo\skońca\s2027/);
});

test('praca tygodniami i własny cykl', async ({ page }) => {
  await page.goto(ADRES);
  await page.getByLabel('Tygodniami').check();
  await expect(w(page, 'miejsce-tytul')).toContainText(/Którą\szmianę\smasz\sw\stym\stygodniu/);
  await page.locator('.miejsce', { hasText: 'popołudnie' }).click();
  await expect(page.locator('#k-nazwa-0').locator('xpath=preceding-sibling::label')).toHaveText(/^Moja:\sw\stym\stygodniu\spopołudnie$/);
  // Wigilia jest wolna, a następny dzień roboczy to poniedziałek 28 grudnia: tydzień nocny.
  await expect(w(page, 'dzis')).toHaveText('Wolne');
  await expect(w(page, 'wolne')).toHaveText(/^Wolne\sdo\sniedzieli\s27\sgrudnia\swłącznie\.\sPotem\sw\sponiedziałek\snocka\sod\s22:00\.$/);
  // Święta w sobotę (1 maja i 25 grudnia 2027 r.): inny dzień wolny, a nie porównanie z „pracą od poniedziałku do piątku”.
  await expect(w(page, 'wymiar')).toHaveText(/^W\s2027\sroku\s2\sświęta\swypadają\sw\ssobotę\s\(1\smaja,\s25\sgrudnia\)/);
  await page.locator('[data-w="rok"]').selectOption('2026');
  await expect(page.locator('[data-dzien="2026-12-23"]')).toHaveAttribute('aria-label', /popołudnie/);
  await expect(page.locator('[data-dzien="2026-12-28"]')).toHaveAttribute('aria-label', /nocka\s22:00–6:00/);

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
  expect(page.url()).toContain('s=x8-RRWN&');
  // Pomyłka w środku cyklu: dotknięcie litery zmienia ją na następną.
  await page.getByRole('button', { name: 'Dzień 2: rano. Zmień' }).click();
  await expect(page.getByRole('button', { name: 'Dzień 2: popołudnie. Zmień' })).toBeFocused();
});

test('własny cykl dla kilku brygad ma link i kartkę jak gotowy system', async ({ page }) => {
  await page.goto(ADRES);
  await page.getByLabel('Własny cykl').check();
  for (const k of 'RRRRWPPPPWNNNNWW') await page.locator(`[data-dodaj="${k}"]`).click();
  await page.getByLabel('Ile brygad pracuje tym cyklem?').selectOption('4');
  await page.getByLabel('nocka, 3. z 4').check({ force: true });
  await expect(page.getByRole('heading', { name: 'Cała brygada i kartka na tablicę' })).toBeVisible();
  await page.locator('form [data-akcja="brygada"]').click();
  expect(await skopiowane(page)).toContain('s=x8-RRRRWPPPPWNNNNWW-4&d=2026-12-12&r=2027&b=1');
});

test('nad ranem na nocce: jedno dotknięcie wskazuje wczorajszy dzień, a grafik się nie przesuwa', async ({ page }) => {
  // 5:40 w czwartek: trwa trzecia nocka, która zaczęła się w środę 23 grudnia.
  await page.clock.setFixedTime(new Date('2026-12-24T04:40:00Z'));
  await page.goto(ADRES);
  await expect(w(page, 'miejsce-tytul')).toHaveText(/Którą\szmianę\szaczynasz\sdziś,\sw\sczwartek\s24\sgrudnia\?$/);
  await page.getByRole('button', { name: /wskażę\szmianę\sze\sśrody/ }).click();
  await expect(w(page, 'miejsce-tytul')).toHaveText(/Jaka\sto\szmiana,\sta\sze\sśrody\s23\sgrudnia\?$/);
  await page.getByLabel('nocka, 3. z 4').check({ force: true });
  await expect(w(page, 'teraz')).toHaveText(/^Teraz:\snocka\sze\sśrody,\sdo\s6:00\.$/);
  await expect(w(page, 'wolne')).toHaveText(/^Najbliższe\swolne:\sjutro,\s2\sdni\.$/);
  // Po końcu nocki, bez odświeżania.
  await page.clock.setFixedTime(new Date('2026-12-24T05:10:00Z'));
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(w(page, 'teraz')).toHaveText('');
});

test('przypadkowe dotknięcie innego cyklu niczego nie kasuje, a wpisane dni przechodzą do nowego', async ({ page }) => {
  const adres = `${ADRES}#s=4a&d=2026-12-12&r=2027&n=Zielona.B.C.D&z=270107W.270705U3`;
  await page.goto(adres);
  const pelny = page.url();
  await page.getByRole('button', { name: 'Zmień cykl albo miejsce w cyklu' }).click();
  await page.locator('[name="system"][value="4b"]').check();
  await expect(w(page, 'dzis')).toHaveText('Wskaż swoje miejsce w cyklu');
  await expect(w(page, 'po-zmianie')).toBeVisible();
  await page.evaluate(() => (location.hash = 'tresc'));
  await expect(page).toHaveURL(pelny);
  await page.locator('[name="system"][value="4a"]').check();
  await expect(w(page, 'dzis')).toHaveText(/^Nocka/);
  expect(page.url()).toBe(pelny);
  await page.locator('[name="system"][value="4b"]').check();
  await page.getByLabel('nocka, 3. z 4').check({ force: true });
  expect(page.url()).toMatch(/s=4b.*z=.*2707\d\dU/);
});

test('urlop od–do jednym wpisem: tylko dni ze zmianą, z licznikiem i przypomnieniem o zakładce', async ({ page }) => {
  await page.goto(`${ADRES}#s=4a&d=2026-12-12&r=2027`);
  await page.locator('[data-dzien="2027-07-05"]').click();
  await page.locator('#k-do').fill('2027-07-01');
  await page.locator('[data-kod="U"]').click();
  await expect(page.locator('#k-do-blad')).toContainText(/Wpisz\sdzień\sod\s5\slipca\s2027/);
  await page.locator('#k-do').fill('2027-07-18');
  await page.locator('[data-kod="U"]').click();
  await expect(w(page, 'komunikat-dnia')).toContainText(/Od\s5\slipca\sdo\s18\slipca:\surlop\s\(10\szmian\).*Dodaj\sją\sjeszcze\sraz/);
  await expect(page.locator('.kafle > div', { hasText: 'Zmiany na urlopie' }).locator('dd')).toHaveText('10');
  await expect(page.locator('[data-dzien="2027-07-05"]')).toBeFocused();
  await expect(page.locator('.dzien[tabindex="0"]')).toHaveCount(1);
  await page.locator('[data-dzien="2027-07-05"]').click();
  await page.locator('#k-do').fill('2027-07-18');
  await page.getByRole('button', { name: 'Wróć do cyklu' }).click();
  expect(page.url()).not.toContain('z=');
});

test('adres po „Przejdź do treści”, zakładka z zeszłego roku i brak internetu przy kodzie QR', async ({ page }) => {
  await page.goto(`${ADRES}#s=4a&d=2026-12-12&r=2027`);
  await page.evaluate(() => (location.hash = 'tresc'));
  await expect(page).toHaveURL(/#s=4a&d=2026-12-12&r=2027$/);
  // Moduł kodu QR niedostępny: komunikat zamiast ciszy.
  await page.goto('about:blank');
  await page.route('**/_astro/*.js', (r) => (r.request().resourceType() === 'script' && r.request().frame().url().includes('#') && gotowe ? r.abort() : r.continue()));
  let gotowe = false;
  await page.goto(`${ADRES}#s=4a&d=2026-12-12&r=2027`);
  await expect(w(page, 'dzis')).toHaveText(/^Nocka/);
  gotowe = true;
  await page.locator('[data-akcja="kod"]').click();
  await expect(w(page, 'komunikat-brygady')).toContainText(/Kod\sQR\ssię\snie\swczytał/);
  await page.unroute('**/_astro/*.js');
  // Rok z zakładki już minął: kalendarz idzie dalej tym samym cyklem.
  await page.goto('about:blank');
  await page.clock.setFixedTime(new Date('2028-01-05T11:00:00Z'));
  await page.goto(`${ADRES}#s=4a&d=2026-12-12&r=2027`);
  await expect(page.locator('[data-dzien="2028-01-05"]')).toHaveAttribute('aria-current', 'date');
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
  await expect(w(page, 'dzis')).toHaveText(/^Nocka/);
  await page.clock.setFixedTime(new Date('2026-12-26T06:00:00Z'));
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(w(page, 'dzis')).toHaveText('Wolne');
  await expect(w(page, 'wolne')).toHaveText(/^Wolne\sdo\sniedzieli\s27\sgrudnia\swłącznie\.\sPotem\sw\sponiedziałek\srano\sod\s6:00\.$/);
});

test('złe dane: komunikat przy dacie i godzinie, kalendarz zostaje', async ({ page }) => {
  await page.goto(`${ADRES}#s=4a&d=2026-12-12&r=2027`);
  await page.getByRole('button', { name: 'Zmień cykl albo miejsce w cyklu' }).click();
  await page.getByText(/Zmiany\sod\s6:00,\s14:00\si\s22:00/).click();
  // Od 8:00 nocka zaczynałaby się po północy, czyli następnego dnia.
  await page.locator('#k-pierwsza').fill('08:00');
  await expect(page.locator('#k-blad')).toContainText(/najpóźniej\s7:59/);
  await expect(page.locator('#k-pierwsza')).toHaveAttribute('aria-invalid', 'true');
  await page.locator('#k-pierwsza').fill('05:45');
  await page.locator('#k-pierwsza').blur();
  await expect(page.locator('#k-blad')).toBeHidden();
  await expect(w(page, 'dzis')).toHaveText(/^Nocka\s21:45–5:45$/);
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
  for (const x of [...SYSTEMY, systemZId('x8-RRPPNN-6')!, systemZId('x8-RRPPNNWWWW-5')!]) {
    await page.goto('about:blank');
    await page.goto(`${ADRES}#s=${x.id}&d=2026-12-21&r=2027`);
    await expect(page.locator('.miesiac')).toHaveCount(12);
    expect(await strony(), `${x.id}: osoba`).toBe(1);
    await page.locator('[data-akcja="druk-brygady"]').first().click();
    await expect(page.locator('.kartka-brygad .kartka-kod svg')).toBeAttached();
    expect(await page.evaluate(() => (window as unknown as { wydruki: number }).wydruki)).toBe(1);
    await expect(page.locator('.kartka-tytul')).toHaveText('Grafik brygad 2027');
    expect(await strony(), `${x.id}: brygady`).toBe(1);
    // Kartka brygad zostaje po zgłoszeniu końca druku (telefon robi to przed podglądem), a po dotknięciu strony druk z menu
    // przeglądarki znów daje grafik osoby.
    await expect(page.locator('.kartka-tytul')).toHaveText('Grafik brygad 2027');
    await page.locator('#rok-tytul').click();
    await strony();
    await expect(page.locator('.kartka-tytul')).toHaveText('Mój grafik 2027');
  }
});

test('strona główna prowadzi do kalendarza', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: /Kalendarz\sbrygadowy\s20\d\d/ }).first().click();
  await expect(page).toHaveURL(new RegExp(`${ADRES}$`));
});
