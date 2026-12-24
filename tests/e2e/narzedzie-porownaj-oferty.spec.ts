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
  await expect(w(page, 'przyklad-tekst')).toHaveText(/zmyślony\sprzykład/);
  await expect(w(page, 'godzina-b')).toHaveText(/^30,89\szł$/);
  await expect(w(page, 'drzwi-a')).toHaveClass(/lepsza/);
  await expect(w(page, 'skad')).toHaveText(/^Etat\spłaci\sza\surlop\si\sdodatek\sza\snoc,\szlecenie\snie\.$/);
  await expect(w(page, 'fakty-b')).toContainText(/Na\szleceniu\swolne\sdni\ssą\sbez\spieniędzy/);
  // Pytania tylko do nowej oferty: o obecnej pracy nie ma już kogo pytać.
  await expect(w(page, 'pytania-blok-a')).toBeHidden();
  await expect(w(page, 'pytania-b').locator('li')).toHaveText([/dodatek/, /cykl\szmian/, /nadgodzin/, /zakład\sczy\sagencja/, /umowę\so\spracę/]);
  // Przykład nie trafia do adresu.
  expect(new URL(page.url()).hash).toBe('');
});

test('przykład nie miesza się ze swoimi danymi: strona mówi, co jest jeszcze z przykładu, i umie to wyczyścić', async ({ page }) => {
  await page.goto(ADRES);
  await page.locator('#a-kwota').fill('5600');
  await expect(w(page, 'przyklad-tekst')).toHaveText(/^Z\sprzykładu\ssą\sjeszcze:\sObecna\spraca:\sdojazd,\skoszt\sdojazdów;\sNowa\soferta:\skwota,\sdojazd,\skoszt\sdojazdów\.$/);
  // Kwota jak za miesiąc sama przestawia wybór obok.
  await page.locator('#b-kwota').fill('6400');
  await expect(page.locator('#b-za')).toHaveValue('mb');
  await page.getByRole('button', { name: 'Wyczyść przykład' }).click();
  await expect(w(page, 'przyklad')).toBeHidden();
  await expect(page.locator('#b-dojazd')).toHaveValue('');
  await expect(page.locator('#a-kwota')).toHaveValue('5600');
  await expect(w(page, 'glowne')).not.toHaveText('—');
  await expect(w(page, 'skad')).toContainText(/Bez\sdojazdu,\sbo\sgo\snie\swpisano:\sObecna\spraca,\sNowa\soferta/);
});

test('swoje dane: etat 6200 brutto na jedną zmianę zgadza się z kalkulatorem netto, link pokazuje od razu wynik', async ({ page }) => {
  await page.goto(ADRES);
  await page.locator('#a-kwota').fill('6200');
  await page.locator('#a-zmiany').selectOption('dzien');
  await page.locator('#a-koszt').fill('');
  await expect(w(page, 'brutto-a')).toHaveText(/^6200\szł$/);
  const reka = Math.round(naReke(6200, 'praca', 'zwykle')).toString();
  await expect(w(page, 'reka-a')).toHaveText(new RegExp(`^${reka}\\szł$`));
  await expect(w(page, 'zostaje-a')).toHaveText(new RegExp(`^${reka}\\szł$`));
  await page.locator('[data-wiecej="b"] summary').click();
  await page.locator('#b-nazwa').fill('Magazyn Zachód');
  await expect(w(page, 'nazwa-b')).toHaveText(/^Magazyn\sZachód$/);
  await w(page, 'wyslij').click();
  const wiadomosc = await page.evaluate(() => (window as unknown as { skopiowane: string }).skopiowane);
  expect(wiadomosc).toMatch(/^.+ na miesiąc\. Na rękę po dojazdach: Obecna praca \d+ zł, Magazyn Zachód \d+ zł\. https?:/);
  const link = wiadomosc.slice(wiadomosc.indexOf('http'));
  expect(odczytajPorownanie(new URL(link).hash)!.oferty[1].nazwa).toBe('Magazyn Zachód');
  const glowne = await w(page, 'glowne').innerText();
  await page.goto('about:blank');
  await page.goto(link);
  await expect(w(page, 'glowne')).toHaveText(glowne);
  await expect(w(page, 'glowne')).toBeInViewport();
  await expect(w(page, 'pola')).toBeHidden();
  await page.getByRole('button', { name: 'Zmień dane' }).click();
  await expect(page.locator('#kalkulator-tytul')).toBeFocused();
  await expect(page.locator('#a-kwota')).toHaveValue('6200');
  await expect(w(page, 'przyklad')).toBeHidden();
});

test('przelew z nockami jako „na rękę”: ta sama odpowiedź co przy pensji brutto', async ({ page }) => {
  await page.goto(ADRES);
  await page.locator('#a-kwota').fill('5600');
  const reka = (await w(page, 'reka-a').innerText()).replace(/\D/g, '');
  const glowne = await w(page, 'glowne').innerText();
  await page.locator('#a-kwota').fill(reka);
  await page.locator('#a-za').selectOption('mn');
  await expect(w(page, 'reke-a')).toBeVisible();
  await expect(w(page, 'reka-a')).toHaveText(new RegExp(`^(?:${reka}|${Number(reka) + 1})\\szł$`));
  const kwota = (t: string) => Number(/o\s(\d+)\szł/.exec(t)?.[1] ?? 0);
  expect(Math.abs(kwota(await w(page, 'glowne').innerText()) - kwota(glowne))).toBeLessThanOrEqual(2);
});

test('„do 38 zł/h” z premią: w głównym wyniku najniższa stawka, obok najlepszy wariant i pytanie o podstawę', async ({ page }) => {
  await page.goto(ADRES);
  await page.locator('#b-kwota').fill('do 38 zł/h');
  await page.locator('[data-wiecej="b"] summary').click();
  await page.locator('#b-premia').fill('2');
  await page.locator('#b-premiaZa').selectOption('h');
  await expect(w(page, 'skad')).toContainText(/podaje\stylko\s„do\s38”,\swięc\sliczymy\snajniższą\sstawkę,\s32,30\szł/);
  await expect(w(page, 'premia-w-kwocie-b')).toBeVisible();
  await expect(w(page, 'najlepiej')).toContainText(/^Z\sgórną\skwotą\si\spremią/);
  await expect(w(page, 'lepiej-b')).toHaveText(/^\d+\szł$/);
  await expect(w(page, 'pytania-b').locator('li').first()).toHaveText(/^Ile\swynosi\ssama\spodstawa\sbrutto,\sbez\spremii\?$/);
  const bez = await w(page, 'brutto-b').innerText();
  await page.locator('[name="b-pewna"]').check();
  await expect(w(page, 'brutto-b')).not.toHaveText(bez);
});

test('złe dane: komunikat przy właściwej ofercie, bez starych liczb; stawka poniżej minimum od razu pod odpowiedzią', async ({ page }) => {
  await page.goto(ADRES);
  await page.locator('#b-kwota').fill('czterdzieści');
  await expect(w(page, 'blad-kwoty-b')).toContainText(/36,50\salbo\s35–38,\salbo\sdo\s38/);
  await expect(page.locator('#b-kwota')).toHaveAttribute('aria-invalid', 'true');
  await expect(w(page, 'blad-kwoty-a')).toBeHidden();
  await expect(w(page, 'glowne')).toHaveText('—');
  await expect(w(page, 'szczegoly')).toBeHidden();
  await page.locator('#b-kwota').fill('31,90');
  await expect(w(page, 'szczegoly')).toBeVisible();
  await expect(w(page, 'uwaga')).toContainText(/Uwaga,\sNowa\soferta:\sto\smniej\sniż\snajniższa\sstawka\sna\szleceniu:\s32,30\szł/);
  // Pole w zwiniętych szczegółach otwiera się razem z błędem.
  await page.locator('[data-wiecej="a"] summary').click();
  await page.locator('#a-tydzien').fill('48');
  await expect(w(page, 'blad-a')).toContainText(/od\s1\sdo\s40\sgodzin/);
});

test('„27 zł na rękę” w polu kwoty: strona sama ustawia, co to za kwota, i pyta o brutto', async ({ page }) => {
  await page.goto(ADRES);
  await page.locator('#b-kwota').fill('27 zł na rękę');
  await expect(page.locator('#b-za')).toHaveValue('hn');
  await expect(w(page, 'pytania-b')).toContainText(/Jaka\skwota\sbrutto\sbędzie\sw\sumowie\?/);
  // Ręczny wybór zostaje, a niezgodny z kwotą dostaje podpowiedź tuż pod polem.
  await page.locator('#b-za').selectOption('mn');
  await expect(w(page, 'blad-kwoty-b')).toHaveText(/To\swygląda\sna\sstawkę\sza\sgodzinę/);
});

test('pisanie klawisz po klawiszu: wybór nie przeskakuje po drodze, dopisek wraca do brutto, ułamki przeżywają odświeżenie', async ({ page }) => {
  await page.goto(ADRES);
  await page.locator('#a-kwota').fill('');
  await page.locator('#a-kwota').pressSequentially('6400', { delay: 60 });
  await expect(w(page, 'brutto-a')).toHaveText(/^67\d\d\szł$/);
  await expect(page.locator('#a-za')).toHaveValue('mb');
  await page.locator('#b-kwota').fill('32 zł na rękę');
  await expect(page.locator('#b-za')).toHaveValue('hn');
  await page.locator('#b-kwota').fill('38 zł');
  await expect(page.locator('#b-za')).toHaveValue('hb');
  // Stawka z kalkulatora z długim ułamkiem.
  await page.locator('#b-kwota').fill('34,5238');
  await expect(page).toHaveURL(/_34\.52_hb_/);
  await page.reload();
  await expect(w(page, 'przyklad')).toBeHidden();
  await expect(w(page, 'zostaje-b')).toHaveText(/^\d+\szł$/);
});

test('ukryte pole dodatku za noc z błędem nie blokuje wyniku', async ({ page }) => {
  await page.goto(ADRES);
  await page.locator('[data-wiecej="b"] summary').click();
  await page.locator('#b-noc').fill('20%');
  await expect(w(page, 'glowne')).toHaveText('—');
  await page.locator('#b-zmiany').selectOption('dzien');
  await expect(w(page, 'glowne')).not.toHaveText('—');
});

test('telefon: nic w fokusie nie chowa się pod paskiem z wynikiem', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 560 });
  await page.goto(ADRES);
  // Na wejściu paska nie ma: pojawia się po pierwszej zmianie.
  await expect(w(page, 'do-wyniku')).toBeHidden();
  await page.locator('#a-kwota').fill('5600');
  await expect(w(page, 'do-wyniku')).toBeVisible();
  for (const d of await page.locator('[data-wiecej] summary').all()) await d.click();
  await page.getByRole('button', { name: 'Wyczyść przykład' }).focus();
  const zasloniete: string[] = [];
  for (let i = 0; i < 45; i++) {
    await page.keyboard.press('Tab');
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const x = await page.evaluate(() => {
      const e = document.activeElement as HTMLElement;
      const pasek = document.querySelector<HTMLElement>('[data-w="do-wyniku"]')!;
      if (!e.closest('[data-w="pola"]') || e === pasek) return e === pasek ? 'koniec' : 'poza';
      const r = (e.matches('.sr-only') ? e.closest('label')! : e).getBoundingClientRect();
      return r.bottom > pasek.getBoundingClientRect().top + 1 ? `${e.id || (e as HTMLInputElement).name || e.textContent}` : '';
    });
    if (x === 'koniec' || x === 'poza') break;
    if (x) zasloniete.push(x);
  }
  expect(zasloniete).toEqual([]);
});

test('telefon: różnica jest stale na dole ekranu i prowadzi do wyniku', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(ADRES);
  await page.locator('#b-kwota').fill('45');
  await expect(w(page, 'pasek')).toHaveText(/^Nowa\soferta:\s\+\d+\szł\sna\smiesiąc$/);
  await expect(w(page, 'do-wyniku')).toBeInViewport();
  await w(page, 'do-wyniku').click();
  await expect(page.locator('#wynik-tytul')).toBeFocused();
  await expect(w(page, 'glowne')).toBeInViewport();
});

test('dwie oferty z ogłoszeń: pytania do obu', async ({ page }) => {
  await page.goto(ADRES);
  await page.getByLabel('drugą ofertą').check();
  await expect(w(page, 'legenda-a')).toHaveText(/^Pierwsza\soferta$/);
  await expect(w(page, 'pytania-blok-a')).toBeVisible();
  expect(new URL(page.url()).hash).toContain('o=zwykle_26_o');
});

test('z kalendarza brygadowego: zmiany obecnej pracy ustawione z cyklu', async ({ page }) => {
  await page.goto(`${adresNarzedzia('kalendarz-brygadowy')}#s=12b&d=2026-12-22&r=2027`);
  await page.getByRole('link', { name: 'Porównaj ją ze swoją pracą' }).click();
  await expect(page.locator('#a-zmiany')).toHaveValue('dn12');
  await expect(w(page, 'nocki-a')).toHaveText(/^\d+(?:,\d)?$/);
});

test('zły adres to przykład, a strona nie ma błędów dostępności i nie przewija się w bok przy 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto(`${ADRES}#o=zwykle_26_p&a=<img src=x onerror=alert(1)>&b=1`);
  await expect(w(page, 'przyklad')).toBeVisible();
  for (const d of await page.locator('[data-wiecej] summary').all()) await d.click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].target}`)).toEqual([]);
});
