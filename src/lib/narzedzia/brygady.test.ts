import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  GRUPY, MAKS_CYKL, SYSTEMY, cyklAWymiar, domyslnyRok, dzienCyklu, godzinTygodniowo, godzinyZmiany, kodDnia, kodZCyklu, kodyDoWyboru, najblizszeWolne, nazwyBrygad, oczyscNazwe, odczytajStan,
  opisPozycji, podsumuj, podsumujMiesiac, podsumujRok, pozycjeDnia, startBrygady, startZPozycji, swietaOsoby, systemZId, wlasnySystem, zapiszStan, zegar, type KodDnia, type Osoba, type Stan,
} from './brygady';
import { dodajDni } from './terminy';

const sys = (id: string) => systemZId(id)!;
const dni = (od: string, ile: number) => Array.from({ length: ile }, (_, i) => dodajDni(od, i));

describe('kalendarz brygadowy: cykle', () => {
  it('każda zmiana każdego dnia ma dokładnie jedną brygadę (systemy ciągłe, dwa lata)', () => {
    for (const x of SYSTEMY.filter((y) => !y.tygodniami)) {
      const zmiany = x.dlugosc === 12 ? 'DN' : 'NPR';
      for (const d of dni('2026-12-24', 730)) {
        const obsada = Array.from({ length: x.brygady }, (_, nr) => kodZCyklu(x, startBrygady(x, '2026-12-21', nr), d)).filter((k) => k !== 'W').sort().join('');
        expect(obsada, `${x.id} ${d}`).toBe(zmiany);
      }
    }
  });

  it('praca tygodniami: od poniedziałku do piątku pełna obsada, weekend i święto wolne', () => {
    for (const x of SYSTEMY.filter((y) => y.tygodniami)) {
      for (const d of dni('2026-12-28', 400)) {
        const dt = new Date(`${d}T00:00:00Z`).getUTCDay();
        const kody = Array.from({ length: x.brygady }, (_, nr) => kodZCyklu(x, startBrygady(x, '2026-12-21', nr), d));
        const wolny = dt === 0 || dt === 6 || ['2027-01-01', '2027-01-06', '2027-03-29', '2027-05-03', '2027-05-27', '2027-11-01', '2027-11-11', '2027-12-24'].includes(d);
        if (d <= '2027-12-31') expect(kody.sort().join(''), `${x.id} ${d}`).toBe(wolny ? 'W'.repeat(x.brygady) : x.brygady === 3 ? 'NPR' : 'PR');
      }
    }
  });

  it('średnio 42 godziny tygodniowo w 4 brygadach, 33,6 w 5 brygadach, 40 tygodniami', () => {
    for (const x of SYSTEMY) expect(godzinTygodniowo(x), x.id).toBeCloseTo(x.tygodniami ? 40 : x.brygady === 5 ? 33.6 : 42, 10);
  });

  it('identyfikatory bez powtórzeń, każda grupa ma nazwę', () => {
    expect(new Set(SYSTEMY.map((x) => x.id)).size).toBe(SYSTEMY.length);
    for (const x of SYSTEMY) expect(GRUPY[x.grupa]).toBeTruthy();
  });

  it('własny cykl: tylko dozwolone litery i długość', () => {
    expect(wlasnySystem('rrww', 8)).toMatchObject({ id: 'x8-RRWW', brygady: 1 });
    expect(wlasnySystem('DN WW', 12)?.cykl).toBe('DNWW');
    for (const zly of ['', 'R', 'WWWW', 'RRDD', 'R'.repeat(MAKS_CYKL + 1)]) expect(wlasnySystem(zly, 8), zly).toBeNull();
    expect(wlasnySystem('RPN', 12)).toBeNull();
    expect(systemZId('x8-RRWW')?.cykl).toBe('RRWW');
    for (const zly of ['x8-', 'x9-RR', 'x8-<b>', '__proto__', '4z']) expect(systemZId(zly), zly).toBeNull();
  });
});

describe('kalendarz brygadowy: miejsce w cyklu', () => {
  it('dotknięcie miejsca w cyklu ustawia ten dzień i kolejne', () => {
    const x = sys('4a');
    for (let poz = 0; poz < 16; poz++) {
      const start = startZPozycji(x, '2026-12-24', poz);
      expect(dzienCyklu(x, start, '2026-12-24')).toBe(poz);
      expect(kodZCyklu(x, start, '2026-12-25')).toBe(x.cykl[(poz + 1) % 16]);
    }
  });
  it('opis miejsca: „noc, 3. z 4”, „wolne, 1. z 2”, ciąg przechodzący przez koniec cyklu', () => {
    expect(opisPozycji(sys('4a'), 12)).toBe('noc, 3. z 4');
    expect(opisPozycji(sys('4a'), 14)).toBe('wolne, 1. z 2');
    expect(opisPozycji(sys('4a'), 4)).toBe('wolne');
    expect(opisPozycji(sys('12a'), 1)).toBe('noc');
    expect(opisPozycji(wlasnySystem('RWWR', 8)!, 3)).toBe('rano, 1. z 2');
    expect(opisPozycji(wlasnySystem('RWWR', 8)!, 0)).toBe('rano, 2. z 2');
    expect(opisPozycji(wlasnySystem('RR', 8)!, 1)).toBe('rano');
  });
  it('praca tygodniami: do wyboru tylko tygodnie, z właściwym dniem tygodnia', () => {
    // 24 grudnia 2026 r. to czwartek.
    expect(pozycjeDnia(sys('t3'), '2026-12-24')).toEqual([3, 10, 17]);
    expect(pozycjeDnia(sys('t3'), '2026-12-24').map((p) => opisPozycji(sys('t3'), p))).toEqual(['tydzień: rano', 'tydzień: popołudnie', 'tydzień: noc']);
    expect(startZPozycji(sys('t3'), '2026-12-24', 10)).toBe('2026-12-14');
    expect(pozycjeDnia(sys('4e'), '2026-12-24')).toHaveLength(8);
  });
});

describe('kalendarz brygadowy: godziny zmian', () => {
  it('kolejne zmiany co 8 albo 12 godzin od pierwszej', () => {
    const g = (k: KodDnia, dlugosc: 8 | 12, od: number) => {
      const x = godzinyZmiany(k, { dlugosc }, od);
      return x && `${zegar(x.od)}–${zegar(x.do)}`;
    };
    expect(['R', 'P', 'N'].map((k) => g(k as KodDnia, 8, 360))).toEqual(['6:00–14:00', '14:00–22:00', '22:00–6:00']);
    expect(['R', 'P', 'N'].map((k) => g(k as KodDnia, 8, 345))).toEqual(['5:45–13:45', '13:45–21:45', '21:45–5:45']);
    expect(['D', 'N'].map((k) => g(k as KodDnia, 12, 420))).toEqual(['7:00–19:00', '19:00–7:00']);
    for (const k of ['W', 'U', 'L'] as const) expect(g(k, 8, 360)).toBeNull();
  });
});

const przyklady = JSON.parse(readFileSync(new URL('../../../raporty/grafik/przyklady.json', import.meta.url), 'utf8')) as {
  system: string; start: string; pierwsza: number; rok: number; miesiac: number; zmienione: Record<string, KodDnia>;
  rokiem: object; miesiacem: object; od: string; wolne: object; kody: string;
}[];

describe('kalendarz brygadowy: zgodność z niezależnym rachunkiem w Pythonie (raporty/grafik/rachunek.py)', () => {
  it.each(przyklady.map((p, i) => [i, p.system, p] as const))('przykład %i, system %s', (_, id, p) => {
    const o: Osoba = { sys: sys(id), start: p.start, pierwsza: p.pierwsza, zmienione: new Map(Object.entries(p.zmienione)) };
    expect(dni(`${p.rok}-01-01`, p.kody.length).map((d) => kodDnia(o.sys, o.start, d, o.zmienione)).join('')).toBe(p.kody);
    expect(podsumujRok(o, p.rok)).toEqual(p.rokiem);
    expect(podsumujMiesiac(o, p.rok, p.miesiac)).toEqual(p.miesiacem);
    expect(najblizszeWolne(o, p.od)).toEqual(p.wolne);
  });
});

describe('kalendarz brygadowy: podsumowania', () => {
  const o: Osoba = { sys: sys('4a'), start: '2026-12-21', pierwsza: 360 };
  it('suma miesięcy to rok', () => {
    const suma = Array.from({ length: 12 }, (_, i) => podsumujMiesiac(o, 2027, i + 1)).reduce((a, b) => a + b.godziny, 0);
    expect(suma).toBe(podsumujRok(o, 2027).godziny);
  });
  it('cykl a wymiar: 4 brygady ponad 2008 h w 2027 r., 5 brygad poniżej, ręczne poprawki tego nie zmieniają', () => {
    expect(cyklAWymiar(sys('4a'), '2026-12-21', 2027)).toMatchObject({ wymiar: 2008 });
    expect(cyklAWymiar(sys('4a'), '2026-12-21', 2027).roznica).toBeGreaterThan(160);
    // 36 cykli po 6 zmian i 5 dni z następnego (5 zmian): 221 × 8 h = 1768 h.
    expect(cyklAWymiar(sys('5a'), '2026-12-21', 2027)).toMatchObject({ godziny: 1768, roznica: -240 });
    // Tygodniami: dwa święta w sobotę w 2027 r. (1 maja i 25 grudnia) to 16 godzin mniej wymiaru.
    expect(cyklAWymiar(sys('t3'), '2026-12-21', 2027)).toEqual({ godziny: 2024, wymiar: 2008, roznica: 16 });
  });
  it('święta osoby: Wigilia jest świętem, a przy pracy tygodniami wszystkie są wolne', () => {
    expect(swietaOsoby(o, 2027)).toHaveLength(14);
    expect(swietaOsoby(o, 2027).find((x) => x.data === '2027-12-24')).toBeTruthy();
    expect(swietaOsoby({ ...o, sys: sys('t3') }, 2027).every((x) => x.kod === 'W')).toBe(true);
  });
  it('jedno wolne w środku, pusty zakres, cykl bez wolnego', () => {
    expect(podsumuj(o, '2027-01-02', '2027-01-01').zmiany).toBe(0);
    expect(najblizszeWolne({ ...o, sys: wlasnySystem('RP', 8)! }, '2027-01-01')).toBeNull();
  });
});

describe('kalendarz brygadowy: stan w adresie', () => {
  const stan = (x: Partial<Stan> = {}): Stan => ({ sys: sys('4a'), start: '2026-12-21', moja: 0, nazwy: ['A', 'B', 'C', 'D'], pierwsza: 360, rok: 2027, zmienione: new Map(), dlaBrygady: false, ...x });
  it('zapis i odczyt wracają do tego samego stanu', () => {
    const st = stan({ moja: 2, nazwy: ['Zielona', 'Żółta 2', 'C', 'D-1'], pierwsza: 345, zmienione: new Map<string, KodDnia>([['2027-01-03', 'U'], ['2026-12-24', 'W']]) });
    expect(odczytajStan(`#${zapiszStan(st)}`)).toEqual({ ...st, zmienione: new Map([['2026-12-24', 'W'], ['2027-01-03', 'U']]) });
    for (const x of SYSTEMY) {
      const s1 = stan({ sys: x, nazwy: nazwyBrygad(x) });
      expect(odczytajStan(zapiszStan(s1)), x.id).toEqual(s1);
    }
    const wlasny = stan({ sys: wlasnySystem('RRWNNW', 8)!, nazwy: ['A'] });
    expect(odczytajStan(zapiszStan(wlasny))).toEqual(wlasny);
  });
  it('adres w prostej postaci jest krótki', () => {
    expect(zapiszStan(stan())).toBe('s=4a&d=2026-12-21&r=2027');
  });
  it('link dla brygady nie zawiera moich zmienionych dni ani mojej brygady', () => {
    const t = zapiszStan(stan({ moja: 1, zmienione: new Map([['2027-01-03', 'L']]) }), true);
    expect(t).toBe('s=4a&d=2026-12-21&r=2027&b=1');
    expect(odczytajStan(t)).toMatchObject({ dlaBrygady: true, moja: 0 });
    // Dopisane ręcznie zmienione dni w linku dla brygady są pomijane.
    expect(odczytajStan(`${t}&z=270103L`)!.zmienione.size).toBe(0);
  });
  it('zły albo złośliwy adres daje null albo pomija pole', () => {
    for (const zly of ['', '#', '#szukaj', 's=4a', 's=4a&d=2027-02-30', 's=4a&d=1999-01-01', 's=4a&d=9999-01-01', 's=<img src=x>&d=2026-12-21', 's=4a&d=2026-12-21&g=2500', 's=4a&d=2026-12-21&g=1300', `s=4a&d=2026-12-21&z=${'270103W.'.repeat(900)}`, 's=t3&d=2026-12-24'])
      expect(odczytajStan(zly), zly.slice(0, 60)).toBeNull();
    const st = odczytajStan('s=4a&d=2026-12-21&n=<script>alert(1)</script>.%E0%A4%A.B.C.D.E&i=9&r=1&z=270230W.270103D.270104U.zle&s=4a')!;
    expect(st.nazwy).toEqual(['script alert', 'B', 'B', 'C']);
    expect(st.moja).toBe(0);
    expect(st.rok).toBeNaN();
    expect([...st.zmienione]).toEqual([['2027-01-04', 'U']]);
  });
  it('nazwa brygady: litery, cyfry, spacja i myślnik, do 12 znaków', () => {
    expect(oczyscNazwe('  Brygada „Żółta” nr 1 ')).toBe('Brygada Żółt');
    expect(oczyscNazwe('A.B&C=D')).toBe('A B C D');
  });
  it('kody do wyboru zależą od długości zmiany', () => {
    expect(kodyDoWyboru(sys('4a'))).toEqual(['R', 'P', 'N', 'W', 'U', 'L']);
    expect(kodyDoWyboru(sys('12a'))).toEqual(['N', 'D', 'W', 'U', 'L']);
  });
  it('w grudniu zaczynamy od następnego roku', () => {
    expect(domyslnyRok('2026-12-24')).toBe(2027);
    expect(domyslnyRok('2026-11-30')).toBe(2026);
    expect(domyslnyRok('2027-01-01')).toBe(2027);
  });
});
