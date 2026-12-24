import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { adresNarzedzia } from '../../src/data/narzedzia';
import { naReke, odczytajPorownanie } from '../../src/lib/narzedzia/oferta';

// Porównanie dwóch ofert pracy: przykład, wpisanie swoich danych, adres, przejście z kalendarza, błędy pól i pytania przed
// podpisem. Zegar na 24 grudnia 2026 r., więc liczymy 2027 rok.
const ADRES = adresNarzedzia('porownaj-oferty-pracy');
const w = (page: Page, k: string) => page.locator(`[data-w="${k}"]`);

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-24T11:00:00Z'));
  await page.addInitScript(() => {
    const okno = window as unknown as { skopiowane: string };
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t: string) => void (okno.skopiowane = t) }, configurable: true });
  });
});

test('przykład od razu pokazuje sens: wyższa stawka, a za godzinę z dojazdem mniej', async ({ page }) => {
  await page.goto(ADRES);
  await expect(w(page, 'przyklad')).toBeVisible();
  await expect(w(page, 'glowne')).toHaveText(/^Obecna\spraca:\so\s\d+\szł\swięcej\sna\smiesiąc$/);
  await expect(w(page, 'godzina-b')).toHaveText(/^30,89\szł$/);
  await expect(w(page, 'drzwi-a')).toHaveClass(/lepsza/);
  await expect(w(page, 'pytania-b')).toContainText(/Zlecenie\snie\sdaje\spłatnego\surlopu/);
  // Przykład nie trafia do adresu: wysłany link ma pokazywać cudze dane tylko wtedy, gdy ktoś je wpisał.
  expect(new URL(page.url()).hash).toBe('');
});

test('swoje dane: etat 6200 brutto na jedną zmianę zgadza się z kalkulatorem netto, link pokazuje to samo', async ({ page }) => {
  await page.goto(ADRES);
  await page.locator('#a-kwota').fill('6200');
  await page.locator('#a-zmiany').selectOption('dzien');
  await page.locator('#a-koszt').fill('');
  await expect(w(page, 'przyklad')).toBeHidden();
  await expect(w(page, 'brutto-a')).toHaveText(/^6200\szł$/);
  const reka = Math.round(naReke(6200, 'praca', 'zwykle')).toString();
  await expect(w(page, 'reka-a')).toHaveText(new RegExp(`^${reka}\\szł$`));
  await expect(w(page, 'zostaje-a')).toHaveText(new RegExp(`^${reka}\\szł$`));
  await page.locator('#b-nazwa').fill('Magazyn Zachód');
  await expect(w(page, 'nazwa-b')).toHaveText(/^Magazyn\sZachód$/);
  await w(page, 'wyslij').click();
  const link = await page.evaluate(() => (window as unknown as { skopiowane: string }).skopiowane);
  expect(odczytajPorownanie(new URL(link).hash)!.oferty[1].nazwa).toBe('Magazyn Zachód');
  const glowne = await w(page, 'glowne').innerText();
  await page.goto('about:blank');
  await page.goto(link);
  await expect(w(page, 'glowne')).toHaveText(glowne);
  await expect(page.locator('#a-kwota')).toHaveValue('6200');
  await expect(w(page, 'przyklad')).toBeHidden();
});

test('kwota na rękę: przeliczona na brutto wraca do tej samej wypłaty', async ({ page }) => {
  await page.goto(ADRES);
  await page.locator('#a-kwota').fill('4500');
  await page.locator('#a-za').selectOption('mn');
  await page.locator('#a-zmiany').selectOption('dzien');
  await expect(w(page, 'reka-a')).toHaveText(/^450[01]\szł$/);
  await page.locator('#o-wiek').selectOption('student');
  await expect(w(page, 'reka-a')).toHaveText(/^450[01]\szł$/);
});

test('premia na piśmie wchodzi do wyniku, bez zapisu tylko do pytania', async ({ page }) => {
  await page.goto(ADRES);
  await expect(w(page, 'brutto-b')).toHaveText(/^6000\szł$/);
  await expect(w(page, 'pytania-b')).toContainText(/Premii\s400\szł\sbrutto\snie\sliczymy/);
  await page.locator('[name="b-pewna"]').check();
  await expect(w(page, 'brutto-b')).toHaveText(/^6400\szł$/);
  await expect(w(page, 'pytania-b')).not.toContainText(/nie\sliczymy,\sbo/);
});

test('złe dane: komunikat przy właściwej ofercie, bez starych liczb; stawka poniżej minimum', async ({ page }) => {
  await page.goto(ADRES);
  await page.locator('#b-kwota').fill('');
  await expect(w(page, 'blad-b')).toContainText(/Wpisz\sstawkę\sza\sgodzinę/);
  await expect(page.locator('#b-kwota')).toHaveAttribute('aria-invalid', 'true');
  await expect(w(page, 'blad-a')).toBeHidden();
  await expect(w(page, 'glowne')).toHaveText('—');
  await expect(w(page, 'szczegoly')).toBeHidden();
  await page.locator('#b-kwota').fill('31,90');
  await expect(w(page, 'szczegoly')).toBeVisible();
  await expect(w(page, 'pytania-b')).toContainText(/mniej\sniż\sminimalna\sstawka\sna\szleceniu:\s32,30\szł/);
  // Pole w zwiniętych szczegółach otwiera się razem z błędem.
  await page.locator('[data-wiecej="a"] summary').click();
  await page.locator('#a-tydzien').fill('48');
  await expect(w(page, 'blad-a')).toContainText(/od\s1\sdo\s40\sgodzin/);
});

test('z kalendarza brygadowego: zmiany obecnej pracy ustawione z cyklu', async ({ page }) => {
  await page.goto(`${adresNarzedzia('kalendarz-brygadowy')}#s=12b&d=2026-12-22&r=2027`);
  await page.getByRole('link', { name: 'Porównaj ją ze swoją pracą' }).click();
  await expect(page.locator('#a-zmiany')).toHaveValue('dn12');
  await expect(w(page, 'nocki-a')).toHaveText(/^\d+(?:,\d)?$/);
});

test('zły adres to przykład, a strona nie ma błędów dostępności i nie przewija się w bok przy 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto(`${ADRES}#o=zwykle_26&a=<img src=x onerror=alert(1)>&b=1`);
  await expect(w(page, 'przyklad')).toBeVisible();
  for (const d of await page.locator('[data-wiecej]:not([open]) summary').all()) await d.click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].target}`)).toEqual([]);
});
