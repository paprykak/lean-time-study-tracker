import { expect, test, type Page } from '@playwright/test';
import { NARZEDZIA } from '../../src/data/narzedzia';

// Odporność na Nowy Rok (audyt jakości 6, partia D): strona zbudowana dziś i czytana po 1 stycznia. Każde narzędzie
// z rejestru z zegarem przeglądarki na 2.01.2027, 1.03.2027 i 2.01.2028 r.: wynik domyślny liczy się bez błędu, lista lat
// ma bieżący rok albo mówi, że danych jeszcze nie ma, a treść nie mówi o minionej dacie w czasie przyszłym.
// Tylko komputer: sprawdzamy dane i teksty, a nie układ. Kilka części na datę, żeby wątki dzieliły pracę (razem poniżej minuty).
const DNI = ['2027-01-02', '2027-03-01', '2028-01-02'] as const;
const CZESCI = 4;
/** Narzędzia, które liczą od daty z kwotami jeszcze nieogłoszonymi: zamiast wyniku mają mówić, czego brakuje. */
const BRAK_KWOT: Record<string, string[]> = {
  '2028-01-02': ['kalkulator-odprawy', 'swiadczenie-rehabilitacyjne', 'zasilek-dla-bezrobotnych'],
};

/** Świadomy przykład z listopada 2026 r., opisany w tekście strony: rok zostaje ten sam (D-11). */
const PRZYKLAD_STALY = ['nadgodziny-sredniotygodniowe', 'rownowazny-czas-pracy'];
/** Lista lat bez akapitu pod nią: o brakującej kwocie mówi uwaga w wyniku (uwagaBrakuKwoty). */
const UWAGA_W_WYNIKU = ['fundusz-socjalny', 'swiadczenie-urlopowe'];

const MIESIACE = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];
const PRZYSZLOSC = /(?:^|\s)(?:będzie|będą|zacznie|zaczną|wejdzie|wejdą|wchodzi w życie|wchodzą w życie|dojdzie|dojdą|zmieni|zmienią|zmienia się|się zmienia|wymieni|poznamy)(?=[\s,.])/i;

/** Zdania w czasie przyszłym z pełną datą, która w dniu `dzis` już minęła. */
function przeszloscJakPrzyszlosc(tekst: string, dzis: string): string[] {
  const zdania = tekst.replace(/\u00a0/g, ' ').split(/\n+|(?<=[^\s\d]\.)\s+(?=[A-ZĄĆĘŁŃÓŚŹŻ„])/);
  return zdania.filter((z) => {
    if (!PRZYSZLOSC.test(z)) return false;
    const daty = [...z.matchAll(/(\d{1,2}) ([a-ząćęłńóśźż]+) (20\d\d)/g)].filter((m) => MIESIACE.includes(m[2]));
    return daty.some((m) => `${m[3]}-${String(MIESIACE.indexOf(m[2]) + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}` <= dzis);
  });
}

async function sprawdz(page: Page, slug: string, dzis: string): Promise<string[]> {
  const uwagi: string[] = [];
  const naBlad = (e: Error) => uwagi.push(`błąd skryptu: ${e.message}`);
  page.on('pageerror', naBlad);
  await page.goto(`/narzedzia/${slug}`);
  const s = await page.evaluate(() => {
    const wyjasnienie = document.querySelector('main') as HTMLElement;
    return {
      tekst: wyjasnienie.innerText,
      glowny: document.querySelector<HTMLElement>('.kalkulator-wynik .wynik-data, .kalkulator-wynik .wynik-kwota')?.innerText.trim() ?? null,
      listy: [...document.querySelectorAll<HTMLSelectElement>('main select')].filter((l) => [...l.options].every((o) => /^20\d\d$/.test(o.value))).map((l) => {
        const opis = document.getElementById(`${l.id}-brak-roku`);
        return {
          id: l.id, wartosc: l.value, znacznik: l.dataset.rokBiezacy ?? '', ostatni: [...l.options].at(-1)?.value,
          opis: opis && !opis.hidden ? opis.textContent : null, wskazany: (l.getAttribute('aria-describedby') ?? '').includes(`${l.id}-brak-roku`),
        };
      }),
    };
  });
  const rok = Number(dzis.slice(0, 4));
  for (const l of s.listy) {
    const cel = String(l.znacznik === 'poprzedni' ? rok - 1 : rok);
    if (l.wartosc === cel || PRZYKLAD_STALY.includes(slug)) continue;
    if (UWAGA_W_WYNIKU.includes(slug)) {
      if (!s.tekst.replace(/\u00a0/g, ' ').includes(`Kwoty na ${cel} r. nie ma jeszcze w kalkulatorze`)) uwagi.push(`${l.id}: rok ${l.wartosc} bez uwagi o ${cel}`);
      continue;
    }
    if (l.wartosc !== l.ostatni || !l.wskazany || !l.opis?.replace(/\u00a0/g, ' ').includes(`Nie mamy jeszcze danych na ${cel} r.: liczymy według ${l.ostatni} r.`))
      uwagi.push(`${l.id}: rok ${l.wartosc} zamiast ${cel} bez wyjaśnienia (${l.opis})`);
  }
  const zly = /NaN|undefined|Invalid Date|Infinity/.exec(s.tekst);
  if (zly) uwagi.push(`„${zly[0]}” w treści`);
  // Wzór z indeksem górnym i dolnym (halas-w-pracy) to nie sklejone słowa.
  // Astro usuwa łamanie wiersza przed {wyrażeniem} i między tagiem a tekstem: „czyli251 dni”, „roboczy.Terminy” (prompty/02-fabryka.md, zasada 11).
  const sklejone = /[a-ząćęłńóśźż]{2,}\d|\d[A-ZĄĆĘŁŃÓŚŹŻ]?[a-ząćęłńóśźż]{4,}|(?:zł|[a-ząćęłńóśźż]{3,})\.[A-ZĄĆĘŁŃÓŚŹŻ][A-Za-ząćęłńóśźżĄĆĘŁŃÓŚŹŻ]{2,}|[a-ząćęłńóśźż]{3,},\d|\dw\s|r\.\./.exec(s.tekst.replace(/10·log10|10poziom\/10/g, ''));
  if (sklejone) uwagi.push(`sklejone słowa: „${sklejone[0]}”`);
  uwagi.push(...przeszloscJakPrzyszlosc(s.tekst, dzis).map((z) => `o przeszłości jak o przyszłości: „${z}”`));
  if ((BRAK_KWOT[dzis] ?? []).includes(slug)) {
    if (!(await page.getByRole('alert').filter({ hasText: /płac[ęy] minimaln|kwot zasiłku/i }).first().waitFor({ timeout: 3000 }).then(() => true, () => false)))
      uwagi.push('brak kwot bez komunikatu');
  } else if (s.glowny === '—') uwagi.push('wynik domyślny pusty');
  page.off('pageerror', naBlad);
  return uwagi;
}

for (const dzis of DNI) {
  for (let czesc = 0; czesc < CZESCI; czesc++) {
    test(`${dzis}: wszystkie narzędzia, część ${czesc + 1} z ${CZESCI}`, async ({ page }, info) => {
      test.skip(info.project.name !== 'komputer', 'dane i teksty są takie same na każdym urządzeniu');
      test.setTimeout(60_000);
      await page.clock.setFixedTime(new Date(`${dzis}T10:00:00+01:00`));
      const problemy: string[] = [];
      for (const [i, n] of NARZEDZIA.entries()) {
        if (i % CZESCI !== czesc) continue;
        for (const u of await sprawdz(page, n.slug, dzis)) problemy.push(`${n.slug}: ${u}`);
      }
      expect(problemy).toEqual([]);
    });
  }
}

test('kwoty na nowy rok: uwaga pod listą lat znika po wybraniu wcześniejszego roku', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2028-01-02T10:00:00+01:00'));
  await page.goto('/narzedzia/placa-minimalna');
  const opis = page.locator('#p-rok-brak-roku');
  await expect(page.locator('#p-rok')).toHaveValue('2027');
  await expect(opis).toHaveText(/^Nie\smamy\sjeszcze\sdanych\sna\s2028\sr\.:\sliczymy\swedług\s2027\sr\.$/);
  await page.locator('#p-rok').selectOption('2026');
  await expect(opis).toBeHidden();
  await page.locator('#p-rok').selectOption('2027');
  await expect(opis).toBeVisible();
});

test('błąd danych czyści cały wynik: świadczenie rehabilitacyjne i zasiłek dla bezrobotnych', async ({ page }) => {
  await page.goto('/narzedzia/swiadczenie-rehabilitacyjne');
  await page.locator('#r-brutto').fill('');
  for (const k of ['pierwsze', 'dalej', 'podstawa', 'wskaznik', 'razem', 'koniec']) await expect(page.locator(`[data-w="${k}"]`)).toHaveText('—');
  await page.goto('/narzedzia/zasilek-dla-bezrobotnych');
  await page.locator('#b-data').fill('');
  for (const k of ['kwota', 'od', 'do', 'dni']) await expect(page.locator(`[data-w="${k}"]`)).toHaveText('—');
  await expect(page.locator('[data-w="uwaga"]')).toBeHidden();
});
