// Oczekiwane wartości: raporty/odsetki/rachunek.py (osobny program w Pythonie, dzień po dniu, ułamki dokładne).
import { describe, expect, it } from 'vitest';
import { AKTY } from '../../data/prawo';
import { DODATEK_PUNKTY, STOPY_ODSETEK, STOPY_SPRAWDZONO, stopaSetne } from '../../data/stopy-odsetek';
import { BladDanych, dzienWyplaty, grupyTabeli, kwotaNaGrosze, odsetkiZaOkres, podzielNaStopy, policzOdsetki, stopaNaDzien, tekstyWyniku, wezwanie, type Wejscie } from './odsetki';
import { dodajDni } from './terminy';

const w = (zl: number, dzien: string) => ({ grosze: Math.round(zl * 100), dzien });
const licz = (x: Partial<Wejscie> & Pick<Wejscie, 'wyplaty' | 'doDnia'>) => policzOdsetki(x);
const blad = (x: Wejscie) => {
  try {
    policzOdsetki(x);
  } catch (e) {
    if (e instanceof BladDanych) return { tekst: e.message, ...e.gdzie };
    throw e;
  }
  return null;
};

describe('stopy odsetek', () => {
  it('daty rosną, ostatnia nie jest z przyszłości względem sprawdzenia', () => {
    const daty = STOPY_ODSETEK.map((s) => s.od);
    expect(daty).toEqual([...new Set(daty)].sort());
    expect(daty.at(-1)! <= STOPY_SPRAWDZONO).toBe(true);
    expect(DODATEK_PUNKTY).toBe(5.5);
  });
  it('wysokość z obwieszczeń w Monitorze Polskim (przepisana z tekstów osobno)', () => {
    expect(STOPY_ODSETEK.slice(0, 24).map((s) => stopaSetne(s) / 100)).toEqual([
      7, 6.5, 6, 5.6, 6, 6.75, 7.25, 7.75, 8.25, 9, 10, 10.75, 11.5, 12, 12.25, 11.5, 11.25, 10.75, 10.5, 10.25, 10, 9.75, 9.5, 9.25,
    ]);
  });
  it('wpis w rejestrze przepisów wskazuje ostatnie ogłoszone obwieszczenie', () => {
    const [rok, poz] = STOPY_ODSETEK.filter((s) => s.mp).at(-1)!.mp!;
    expect(AKTY.odsetkiOpoznienie2026.publikator).toBe(`M.P. ${rok} poz. ${poz}`);
  });
  it('dziś i po Nowym Roku 9,25%', () => {
    expect(stopaNaDzien('2026-12-24')).toBe(925);
    expect(stopaNaDzien('2027-01-01')).toBe(925);
    expect(stopaNaDzien('2026-03-04')).toBe(950);
    expect(stopaNaDzien('2026-03-05')).toBe(925);
  });
  it('dzieli okres na stopy bez dziur i nakładania', () => {
    expect(podzielNaStopy('2020-03-10', '2020-05-29')).toEqual([
      { od: '2020-03-10', do: '2020-03-17', dni: 8, stopa: 700 },
      { od: '2020-03-18', do: '2020-04-08', dni: 22, stopa: 650 },
      { od: '2020-04-09', do: '2020-05-28', dni: 50, stopa: 600 },
      { od: '2020-05-29', do: '2020-05-29', dni: 1, stopa: 560 },
    ]);
  });
});

describe('dzień wypłaty (art. 85 § 3 Kp)', () => {
  it.each([
    ['2026-10-10', true, '2026-10-09'], // sobota
    ['2026-10-10', false, '2026-10-10'], // sobota jest dniem pracy
    ['2027-01-10', true, '2027-01-08'], // niedziela, przed nią sobota
    ['2026-12-27', true, '2026-12-23'], // niedziela, dwa dni świąt i Wigilia
    ['2024-12-24', true, '2024-12-24'], // Wigilia wolna dopiero od 2025 r.
    ['2027-03-29', true, '2027-03-26'], // Poniedziałek Wielkanocny
    ['2018-11-12', true, '2018-11-09'], // jednorazowy dzień wolny
    ['2026-01-01', true, '2025-12-31'],
    ['2026-07-31', true, '2026-07-31'],
  ])('%s (sobota wolna: %s) → %s', (dzien, sobota, oczekiwany) => expect(dzienWyplaty(dzien, sobota)).toBe(oczekiwany));
});

describe('kwota', () => {
  it.each([['5000', 500000], ['5 000,50', 500050], ['4321.5', 432150], ['5000 zł', 500000], ['0,01', 1]])('%s', (t, g) => expect(kwotaNaGrosze(t)).toBe(g));
  it.each(['', '5.000', '5,000.00', '-5', 'abc', '1e5', '12,345'])('odrzuca „%s”', (t) => expect(kwotaNaGrosze(t)).toBeNaN());
  it('zaokrągla pół grosza w górę na liczbach całkowitych', () => {
    expect(odsetkiZaOkres(3650000, 1000, 1)).toBe(1000);
    expect(odsetkiZaOkres(1825, 1000, 1)).toBe(1); // 0,5 gr
    expect(odsetkiZaOkres(1824, 1000, 1)).toBe(0);
  });
});

describe('rachunek', () => {
  it('jedna wypłata, 14 dni: 5000 × 9,25% × 14 / 365', () => {
    const r = licz({ wyplaty: [w(5000, '2026-12-10')], doDnia: '2026-12-24' });
    expect(r.odsetki).toBe(1774);
    expect(r.wyplaty[0].okresy).toEqual([{ od: '2026-12-11', do: '2026-12-24', dni: 14, stopa: 925, podstawa: 500000, odsetki: 1774 }]);
    expect(r.dziennie).toBeCloseTo(126.71, 2);
  });
  it('zapłata nazajutrz to jeden dzień opóźnienia', () => {
    expect(licz({ wyplaty: [w(5000, '2026-12-10')], doDnia: '2026-12-11' }).wyplaty[0].okresy[0].dni).toBe(1);
  });
  it('rok i zmiana stopy w środku', () => {
    const r = licz({ wyplaty: [w(5000, '2025-12-10')], doDnia: '2026-12-24' });
    expect(r.wyplaty[0].okresy.map((o) => [o.dni, o.odsetki])).toEqual([[84, 10932], [295, 37380]]);
    expect(r.odsetki).toBe(48312);
  });
  it('rok przestępny z 29 lutego: 366 dni przez 365', () => {
    const r = licz({ wyplaty: [w(4806, '2023-08-10')], doDnia: '2024-08-10' });
    expect(r.wyplaty[0].okresy.reduce((s, o) => s + o.dni, 0)).toBe(366);
    expect(r.odsetki).toBe(54663);
  });
  it('przez Nowy Rok 2027', () => expect(licz({ wyplaty: [w(1000, '2026-12-10')], doDnia: '2027-01-11' }).odsetki).toBe(811));
  it('cała historia stóp od 2016 r.', () => {
    const r = licz({ wyplaty: [w(5000, '2016-02-10')], doDnia: '2026-12-24' });
    expect(r.wyplaty[0].okresy).toHaveLength(24);
    expect(r.odsetki).toBe(464132);
  });

  const trzy = { wyplaty: [w(4321.55, '2026-11-10'), w(5000, '2026-09-10'), w(5000, '2026-10-10')], wplaty: [w(4000, '2026-11-20'), w(3000, '2026-10-20')], doDnia: '2026-12-24' };
  it('trzy wypłaty i dwie wpłaty: najpierw wypłata, od najstarszej, bez względu na kolejność wpisania', () => {
    const r = licz(trzy);
    expect(r.wyplaty.map((x) => x.zostalo)).toEqual([432155, 0, 300000]);
    expect(r.wyplaty.map((x) => x.okresy.map((o) => [o.podstawa, o.dni, o.odsetki]))).toEqual([
      [[432155, 44, 4819]],
      [[500000, 40, 5068], [200000, 31, 1571]],
      [[500000, 42, 5322], [300000, 34, 2585]],
    ]);
    expect(r.odsetki).toBe(19365);
  });
  it('najpierw odsetki (art. 451 § 1 zd. 2 KC): więcej zostaje wypłaty i odsetek razem', () => {
    const r = licz({ ...trzy, zaliczanie: 'odsetki' });
    expect(r.wyplaty.map((x) => x.zostalo)).toEqual([432155, 0, 312001]);
    expect(r.odsetkiZaplacone).toBe(6679 + 5322);
    expect(r.odsetki).toBe(7507);
    const a = licz(trzy);
    expect(r.zostalo + r.odsetki).toBeGreaterThan(a.zostalo + a.odsetki);
  });
  it('wpłata wyższa od wypłaty pokrywa odsetki', () => {
    const r = licz({ wyplaty: [w(5000, '2026-10-09')], wplaty: [w(5030, '2026-11-20')], doDnia: '2026-12-24' });
    expect([r.zostalo, r.odsetkiZaplacone, r.odsetki, r.dziennie]).toEqual([0, 3000, 2322, 0]);
  });
  it('zapłacona w całości: zostają same odsetki', () => {
    const r = licz({ wyplaty: [w(5000, '2026-12-10')], doDnia: '2026-12-24', zaplacona: true });
    expect([r.zostalo, r.odsetki, r.dziennie]).toEqual([0, 1774, 0]);
  });
  it('każda złotówka się zgadza: wpłaty = spłacona wypłata + spłacone odsetki', () => {
    for (const zaliczanie of ['wyplata', 'odsetki'] as const) {
      const r = licz({ ...trzy, zaliczanie });
      expect(r.wyplaty.reduce((s, x) => s + x.kwota, 0) - r.zostalo + r.odsetkiZaplacone).toBe(700000);
    }
  });
});

describe('błędne dane wskazują pole', () => {
  const ok = { wyplaty: [w(5000, '2026-12-10')], doDnia: '2026-12-24' };
  it.each<[string, Wejscie, object]>([
    ['kwota pusta', { ...ok, wyplaty: [w(Number.NaN, '2026-12-10')] }, { grupa: 'wyplaty', indeks: 0, pole: 'kwota' }],
    ['kwota zero w drugim wierszu', { ...ok, wyplaty: [w(5000, '2026-12-10'), w(0, '2026-12-10')] }, { grupa: 'wyplaty', indeks: 1, pole: 'kwota' }],
    ['brak daty', { ...ok, wyplaty: [w(5000, '')] }, { grupa: 'wyplaty', indeks: 0, pole: 'dzien' }],
    ['przed 2016 r.', { ...ok, wyplaty: [w(5000, '2015-12-10')] }, { grupa: 'wyplaty', indeks: 0, pole: 'dzien' }],
    ['jeszcze nie spóźniona', { ...ok, wyplaty: [w(5000, '2026-12-28')] }, { grupa: 'wyplaty', indeks: 0, pole: 'dzien' }],
    ['w dniu wypłaty', { ...ok, doDnia: '2026-12-10' }, { grupa: 'wyplaty', indeks: 0, pole: 'dzien' }],
    ['zły dzień liczenia', { ...ok, doDnia: '' }, { grupa: 'dzien' }],
    ['wpłata przed terminem', { ...ok, wplaty: [w(100, '2026-12-01')] }, { grupa: 'wplaty', indeks: 0, pole: 'dzien' }],
    ['wpłata po dniu liczenia', { ...ok, wplaty: [w(100, '2026-12-28')] }, { grupa: 'wplaty', indeks: 0, pole: 'dzien' }],
    ['nadpłata', { ...ok, wplaty: [w(6000, '2026-12-20')] }, { grupa: 'wplaty', indeks: 0, pole: 'kwota' }],
  ])('%s', (_, x, gdzie) => expect(blad(x)).toMatchObject(gdzie));
  it('komunikaty bez podwójnej kropki', () => {
    expect(blad({ ...ok, doDnia: '2026-12-10' })!.tekst).toMatch(/2026 r\.$/);
    expect(blad({ ...ok, wplaty: [w(100, '2026-12-28')] })!.tekst).toMatch(/2026 r\.$/);
  });
});

describe('teksty', () => {
  it('przesunięcie, przedawnienie i podstawa', () => {
    const x: Wejscie = { wyplaty: [w(5000, '2023-12-10')], doDnia: '2026-12-24' };
    const t = tekstyWyniku(policzOdsetki(x), x, 'brutto', '2026-12-24');
    expect(t.przesuniecia).toContain('08.12.2023 zamiast 10.12.2023');
    expect(t.przedawnienie).toContain('08.12.2023');
    expect(t.podstawa).toContain('III PZP 18/02');
  });
  it('przedawnienie liczy się na dziś także przy dawnej zapłacie; ostatni dzień 3 lat jeszcze bez ostrzeżenia', () => {
    const x: Wejscie = { wyplaty: [w(5000, '2023-12-08')], doDnia: '2024-01-08', zaplacona: true };
    expect(tekstyWyniku(policzOdsetki(x), x, 'netto', '2026-12-24').przedawnienie).not.toBe('');
    expect(tekstyWyniku(policzOdsetki(x), x, 'netto', '2026-12-08').przedawnienie).toBe('');
  });
  it('wezwanie: kwoty, daty, miejsca do uzupełnienia, bez podwójnych kropek', () => {
    const x: Wejscie = { wyplaty: [w(5000, '2026-10-10'), w(5000, '2026-11-10')], wplaty: [w(5000, '2026-11-20'), w(1000, '2026-12-01')], doDnia: '2026-12-24' };
    const t = wezwanie(policzOdsetki(x), x, 'brutto').replace(/\u00a0/g, ' ');
    expect(t).toContain('- wynagrodzenie 5000,00 zł brutto, termin wypłaty 9 października 2026 r., zapłacone po terminie, zaległe odsetki: 53,22 zł');
    expect(t).toContain('- 4000,00 zł brutto (z 5000,00 zł), termin wypłaty 10 listopada 2026 r.');
    expect(t).toContain('[imię i nazwisko, adres]');
    expect(t).not.toMatch(/\.\.|NaN|undefined/);
  });
  it('wezwanie o same odsetki po zapłacie', () => {
    const x: Wejscie = { wyplaty: [w(5000, '2026-12-10')], doDnia: '2026-12-24', zaplacona: true };
    const t = wezwanie(policzOdsetki(x), x, 'netto').replace(/\u00a0/g, ' ');
    expect(t).toContain('Razem do zapłaty: 17,74 zł');
    expect(t).not.toContain('Za każdy następny dzień');
  });
});

describe('odsetki: poprawki po weryfikacji', () => {
  const w = (x: Partial<Wejscie>): Wejscie => ({ wyplaty: [{ grosze: 500000, dzien: '2025-12-10' }], doDnia: '2026-12-10', ...x });
  const t = (x: Wejscie, dzis = '2026-12-24') => tekstyWyniku(policzOdsetki(x), x, 'brutto', dzis);

  it('zapisy kwot: tysiące z kropką i grosze, PLN, „,-”; „5.000” zostaje niejednoznaczne', () => {
    expect(['5.000,00', '5000 PLN', '5000 zł.', '5000 złotych', '5000,-', '1.234.567,8'].map(kwotaNaGrosze)).toEqual([500000, 500000, 500000, 500000, 500000, 123456780]);
    expect(kwotaNaGrosze('5.000')).toBeNaN();
    expect(() => policzOdsetki(w({ wyplaty: [{ grosze: kwotaNaGrosze('9999999999'), dzien: '2025-12-10' }] }))).toThrow(/za wysoka/);
  });

  it('spłata w całości częściową wpłatą: dni i daty z okresów, a nie do dnia liczenia', () => {
    const x = w({ wplaty: [{ grosze: 500000, dzien: '2026-03-04' }] });
    expect(t(x).opis).toBe('Za 84 dni: od 11 grudnia 2025 r. do 4 marca 2026 r.');
    const wTerminie = w({ wplaty: [{ grosze: 500000, dzien: '2025-12-10' }] });
    expect(t(wTerminie).opis).toBe('Wypłata przyszła w terminie');
    expect(grupyTabeli(policzOdsetki(wTerminie))).toEqual([]);
  });

  it('wezwanie mówi o wpłacie zaliczonej na odsetki', () => {
    const x = w({ wplaty: [{ grosze: 200000, dzien: '2026-03-04' }], zaliczanie: 'odsetki' });
    expect(wezwanie(policzOdsetki(x), x, 'brutto').replace(/\s/g, ' ')).toContain('Z otrzymanych wpłat zaliczam 109,32 zł na zaległe odsetki');
    const y = w({ wplaty: [{ grosze: 200000, dzien: '2026-03-04' }] });
    expect(wezwanie(policzOdsetki(y), y, 'brutto')).not.toContain('zaliczam');
  });

  it('przedawnienie: jedna wypłata, kilka i już zapłacona', () => {
    const stara = { grosze: 500000, dzien: '2020-02-10' };
    const zdanie = (x: Partial<Wejscie>) => t(w(x)).przedawnienie;
    expect(zdanie({ wyplaty: [stara] })).toMatch(/nie zapłacić tej wypłaty ani odsetek od niej\.$/);
    expect(zdanie({ wyplaty: [stara, { grosze: 100, dzien: '2022-02-10' }] })).toMatch(/^Od terminów wypłat .*nie zapłacić tych wypłat ani odsetek od nich\.$/);
    // Zapłacona przed upływem 3 lat od terminu: przepadają tylko najstarsze dni odsetek (uchwała SN III CZP 42/04).
    expect(zdanie({ wyplaty: [{ grosze: 500000, dzien: '2023-11-10' }], doDnia: '2024-10-10', zaplacona: true })).toMatch(/przedawnienie odsetek za dni sprzed ponad 3 lat\.$/);
    // Zapłacona po upływie 3 lat: odsetki przedawniły się razem z wypłatą.
    expect(zdanie({ wyplaty: [stara], doDnia: '2023-03-10', zaplacona: true })).toMatch(/nie zapłacić odsetek od niej\.$/);
    // Zestaw mieszany: starsza spłacona w całości wpłatą, druga nie; każde zdanie ze swoją datą.
    expect(zdanie({ wyplaty: [stara, { grosze: 100000, dzien: '2022-02-10' }], wplaty: [{ grosze: 500000, dzien: '2022-03-10' }] })).toMatch(
      /\(10\.02\.2022\)\..*ani odsetek od niej\. .*\(10\.02\.2020\)\..*sprzed ponad 3 lat\.$/,
    );
  });

  it('dzień wypłaty 1–3 stycznia 2016 r. cofa się na 31 grudnia 2015 r.: odsetki od 1 stycznia 2016 r.', () => {
    const r = policzOdsetki(w({ wyplaty: [{ grosze: 500000, dzien: '2016-01-02' }], doDnia: '2016-01-31' }));
    expect(r.wyplaty[0].termin).toBe('2015-12-31');
    expect(r.wyplaty[0].okresy).toMatchObject([{ od: '2016-01-01', dni: 31, stopa: 700 }]);
    expect(() => policzOdsetki(w({ wyplaty: [{ grosze: 500000, dzien: '2015-12-30' }] }))).toThrow(/od 31 grudnia 2015/);
  });

  it('dzień liczenia przed 2016 r. to błąd tego pola', () => {
    try {
      policzOdsetki(w({ doDnia: '2015-01-01' }));
      expect.unreachable();
    } catch (e) {
      expect((e as BladDanych).gdzie).toEqual({ grupa: 'dzien' });
    }
  });

  it('ostrzeżenie o stopie dopiero ponad 30 dni po sprawdzeniu', () => {
    expect(t(w({ doDnia: dodajDni(STOPY_SPRAWDZONO, 30) })).stopa).toBe('');
    expect(t(w({ doDnia: dodajDni(STOPY_SPRAWDZONO, 31) })).stopa).toMatch(/przyjmujemy ostatnią znaną nam stopę/);
  });
});
