import { expect, test, type Page } from '@playwright/test';
import { NARZEDZIA } from '../../src/data/narzedzia';

// Stary wynik przy błędnych danych (audyt jakości 6, D-n4; pokazSzczegoly w src/lib/narzedzia/formularz.ts). Wynik ma
// zależeć tylko od tego, co stoi w polach, a nie od tego, co stało w nich wcześniej. Dlatego każde pole psujemy (puste, -1,
// 999999999) z różnych punktów wyjścia: od wartości domyślnych, od innej wartości któregoś pola i od innej opcji. Pola są
// potem te same, więc tekst wyniku też musi być ten sam; różnica to resztka po poprzednich danych. Po poprawie wynik
// wraca. Pola i liczenie są w jednym zadaniu przeglądarki (liczenie jest synchroniczne), więc nie trzeba czekać na przerwę
// w pisaniu; komunikaty błędów sprawdza formularze.spec.ts. Tylko komputer: logika nie zależy od urządzenia.
const CZESCI = 4;
test.beforeEach(({}, info) => test.skip(info.project.name !== 'komputer', 'logika jest taka sama na każdym urządzeniu'));

/** Narzędzia bez pól tekstowych, liczbowych, dat i godzin (same listy, przyciski i kratki grafiku). */
const BEZ_POL = ['wolne-na-dziecko', 'kontrola-grafiku', 'praca-cudzoziemca', 'zmiany-w-prawie-pracy-2027', 'dni-wolne-od-pracy', 'urlop-okolicznosciowy', 'wymiar-czasu-pracy', 'termin-wyplaty-wynagrodzenia'];

interface Raport {
  sprawdzone: number;
  resztki: string[];
}

const szukajResztek = (page: Page): Promise<Raport> =>
  page.evaluate(() => {
    type Pole = HTMLInputElement | HTMLSelectElement;
    const form = document.querySelector<HTMLElement>('.kalkulator')!;
    const widoczne = (e: Element) => e.getClientRects().length > 0 && !(e as Pole).disabled && !(e as HTMLInputElement).readOnly;
    const zdarzenia = (e: Pole) => ['input', 'change'].forEach((z) => e.dispatchEvent(new Event(z, { bubbles: true })));
    const ustaw = (e: Pole, v: string | boolean) => {
      if (typeof v === 'boolean') (e as HTMLInputElement).checked = v;
      else e.value = v;
      zdarzenia(e);
    };
    const stan = () => JSON.stringify([...form.querySelectorAll<HTMLInputElement>('input, select, textarea')].map((e) => (['radio', 'checkbox'].includes(e.type) ? e.checked : e.value)));
    // Wszystko, co strona pisze poza polami: panel wyniku i elementy z data-w obok formularza (np. wzór pisma).
    const wynik = () =>
      [...document.querySelectorAll<HTMLElement>('main .kalkulator-wynik, main [data-w], main [aria-live]')]
        .filter((e, _, w) => !e.closest('.kalkulator-pola') && !w.some((i) => i !== e && i.contains(e)) && e.getClientRects().length)
        .flatMap((e) => e.innerText.split('\n'))
        .map((l) => l.trim())
        .filter(Boolean);
    const pola = () => [...form.querySelectorAll<HTMLInputElement>('input[type="number"], input[type="text"], input:not([type]), input[type="date"], input[type="time"]')].filter(widoczne);
    const inna = (p: HTMLInputElement) => {
      if (p.type === 'time') return p.value === '07:30' ? '09:15' : '07:30';
      if (p.type === 'date') {
        const d = new Date(`${p.value || '2026-06-15'}T12:00:00Z`);
        d.setUTCDate(d.getUTCDate() - 37);
        return d.toISOString().slice(0, 10);
      }
      const x = Number(p.value.replace(',', '.'));
      return String(Number.isFinite(x) && x > 1 ? Math.round(x / 2) : 3);
    };
    const nazwa = (e: Pole) => e.id || `${e.name}=${e.value}`;

    /** Opcje, które ktoś może przestawić: [opis, zmień, cofnij]. Z długiej listy pierwsza i ostatnia. */
    const przelaczniki = (): [string, () => void, () => void][] =>
      [...form.querySelectorAll<Pole>('input[type="radio"], input[type="checkbox"], select')].flatMap((e): [string, () => void, () => void][] => {
        if (e instanceof HTMLSelectElement) {
          const dom = e.value;
          const opcje = [...e.options].filter((o) => !o.disabled && o.value !== dom).map((o) => o.value);
          return [...new Set(opcje.length > 4 ? [opcje[0], opcje[opcje.length - 1]] : opcje)].map((v) => [`${nazwa(e)} → ${v}`, () => ustaw(e, v), () => ustaw(e, dom)]);
        }
        const byl = (e as HTMLInputElement).checked;
        if (e.type === 'checkbox') return [[nazwa(e), () => ustaw(e, !byl), () => ustaw(e, byl)]];
        const wybrany = [...form.querySelectorAll<HTMLInputElement>('input[type="radio"]')].find((r) => r.name === e.name && r.checked);
        return byl ? [] : [[nazwa(e), () => ustaw(e, true), () => (wybrany ? ustaw(wybrany, true) : ustaw(e, false))]];
      });

    let sprawdzone = 0;
    const resztki: string[] = [];
    const porownaj = (opis: string, oczekiwany: string[], jest: string[]) => {
      sprawdzone++;
      if (oczekiwany.join('\n') === jest.join('\n')) return true;
      const roznica = jest.filter((l) => !oczekiwany.includes(l)).concat(oczekiwany.filter((l) => !jest.includes(l)));
      resztki.push(`${opis}: „${roznica.slice(0, 2).join('”, „')}”`);
      return false;
    };
    const psuj = (p: HTMLInputElement, zmiany: [string, () => void, () => void][]) => {
      const dobra = p.value;
      // Najpierw to samo pole (inna dobra wartość, potem zła), dalej inne pola i opcje.
      const drogi: typeof zmiany = [['tego samego pola', () => ustaw(p, inna(p)), () => {}], ...zmiany];
      const naStarcie = stan();
      const przed = wynik();
      for (const zla of ['date', 'time'].includes(p.type) ? [''] : ['', '-1', '999999999']) {
        ustaw(p, zla);
        const bledny = wynik();
        const stanBledny = stan();
        ustaw(p, dobra);
        if (stan() === naStarcie && !porownaj(`${nazwa(p)}: po poprawie „${zla}”`, przed, wynik())) return;
        for (const [opis, zmien, cofnij] of drogi) {
          zmien();
          ustaw(p, zla);
          cofnij();
          const zgodne = stan() !== stanBledny || porownaj(`${nazwa(p)}=„${zla}” po zmianie ${opis}`, bledny, wynik());
          ustaw(p, dobra);
          if (!zgodne) return;
        }
      }
    };

    const start = pola();
    const zmianyPol = (lista: HTMLInputElement[], bez: HTMLInputElement) =>
      lista.filter((q) => q !== bez).map((q): [string, () => void, () => void] => {
        const dobra = q.value;
        return [nazwa(q), () => ustaw(q, inna(q)), () => ustaw(q, dobra)];
      });
    const opcje = przelaczniki();
    for (const p of start) psuj(p, [...zmianyPol(start, p), ...opcje]);
    // Każda opcja osobno: pola widoczne na starcie psujemy po zmianie ich samych, a pola, które dopiero się pokazały, jak wyżej.
    const znane = new Set<Element>(start);
    for (const [, zmien, cofnij] of opcje) {
      zmien();
      const teraz = pola();
      const nowe = teraz.filter((p) => !znane.has(p));
      for (const p of teraz) psuj(p, nowe.includes(p) ? zmianyPol(nowe, p) : []);
      for (const p of nowe) znane.add(p);
      cofnij();
    }
    return { sprawdzone, resztki };
  });

for (let czesc = 0; czesc < CZESCI; czesc++) {
  test(`błędne dane nie zostawiają starego wyniku: wszystkie narzędzia, część ${czesc + 1} z ${CZESCI}`, async ({ page }) => {
    test.setTimeout(90_000);
    const problemy: string[] = [];
    const bezPol: string[] = [];
    for (const [i, n] of NARZEDZIA.entries()) {
      if (i % CZESCI !== czesc) continue;
      await page.goto(`/narzedzia/${n.slug}`);
      const r = await szukajResztek(page);
      if (!r.sprawdzone) bezPol.push(n.slug);
      problemy.push(...r.resztki.map((x) => `${n.slug}: ${x}`));
    }
    expect(problemy).toEqual([]);
    expect(bezPol.filter((s) => !BEZ_POL.includes(s)), 'żadnego pola do sprawdzenia').toEqual([]);
  });
}

test('szczegóły przy błędzie: „—” zamiast kwot, bez skoku i bez dodatkowych ogłoszeń', async ({ page }) => {
  await page.goto('/narzedzia/kalkulator-l4');
  const panel = page.locator('.kalkulator-wynik');
  const zaDzien = page.locator('[data-w="za-dzien"]');
  // Wysokość treści panelu (sam panel rozciąga się do wysokości pól, gdy pojawia się komunikat błędu).
  const wysokosc = () => panel.evaluate((p) => Math.round(p.querySelector('.meta:last-of-type')!.getBoundingClientRect().bottom - p.getBoundingClientRect().top));
  const przed = { tekst: await panel.innerText(), wysokosc: await wysokosc() };
  // Zmiany w regionie aria-live: przy błędzie i po poprawie ma się w nim zmienić tylko główna kwota.
  await page.evaluate(() => {
    const w = window as unknown as { zmiany: string[] };
    w.zmiany = [];
    new MutationObserver((m) => w.zmiany.push(...m.map((x) => (x.target as Element).textContent ?? ''))).observe(document.querySelector('.kalkulator-wynik [aria-live]')!, { childList: true, characterData: true, attributes: true, subtree: true });
  });
  await page.getByLabel(/^Przeciętne wynagrodzenie/).fill('');
  await expect(page.getByRole('alert').filter({ hasText: 'Wpisz przeciętne wynagrodzenie' })).toBeVisible();
  await expect(page.locator('[data-w="razem"]')).toHaveText('—');
  await expect(page.getByText('Za jeden dzień', { exact: true })).toBeVisible();
  await expect(zaDzien).toBeHidden();
  expect(await zaDzien.evaluate((e) => getComputedStyle(e, '::before').content)).toBe('"—"');
  expect(await panel.innerText()).not.toMatch(/\d,\d\d\szł/);
  expect(await wysokosc()).toBe(przed.wysokosc);
  await page.getByLabel(/^Przeciętne wynagrodzenie/).fill('6000');
  await expect(zaDzien).toBeVisible();
  expect(await panel.innerText()).toBe(przed.tekst);
  expect(await wysokosc()).toBe(przed.wysokosc);
  expect(await page.evaluate(() => (window as unknown as { zmiany: string[] }).zmiany.length)).toBe(2);
});
