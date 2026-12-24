import { describe, expect, it } from 'vitest';
import { LICZBA_WIERSZY, bladNieobecnosci, najwyzszaKara, obnizkaPensji, opisNieobecnosci, type DaneNieobecnosci } from './nieobecnosc';

// Wartości oczekiwane z niezależnego rachunku raporty/luki2/rachunek_nieobecnosc.py (własny kalendarz świąt, Decimal).
const DZIS = '2026-12-24';
const D: DaneNieobecnosci = { sytuacja: 'nieobecnosc', od: '2026-12-10', do: '2026-12-10', dni: 1, zmiana: 8, minuty: 15, pensja: 6000, etat: 1, godzinyMiesiaca: null, okres: '1m' };
const opis = (z: Partial<DaneNieobecnosci>, dzis = DZIS) => {
  const o = opisNieobecnosci({ ...D, ...z }, dzis);
  return { ...o, w: Object.fromEntries(o.wiersze) };
};

describe('obniżka pensji i kara pieniężna', () => {
  it.each<[string, Partial<DaneNieobecnosci>, number, number]>([
    ['6000 zł, 1 dzień w grudniu: kara jak dzień ekwiwalentu', {}, 300, 286.85],
    ['5 dni: kara tylko do 90% płacy minimalnej na rękę', { do: '2026-12-16', dni: 5 }, 1500, 152.31],
    ['płaca minimalna, 1 dzień', { pensja: 4806 }, 240.3, 196.89],
    ['płaca minimalna, 3 dni: bez kary', { pensja: 4806, do: '2026-12-14', dni: 3 }, 720.9, 0],
    ['styczeń 2027, 2 × 12 h: granica 1/10', { od: '2027-01-11', do: '2027-01-12', dni: 2, zmiana: 12 }, 947.37, 377.45],
    ['pół etatu', { od: '2027-01-11', do: '2027-01-11', pensja: 3000, etat: 0.5, zmiana: 4 }, 157.89, 223.17],
    ['godziny z grafiku', { zmiana: 12, godzinyMiesiaca: 180 }, 400, 286.85],
  ])('%s', (_, z, obnizka, kara) => expect(najwyzszaKara({ ...D, ...z })).toMatchObject({ obnizka, kara }));
  it('rok bez danych o płacy minimalnej: zasada zamiast kwoty', () => {
    expect(najwyzszaKara({ ...D, od: '2010-03-01', do: '2010-03-01' }).kara).toBeNull();
    expect(opis({ od: '2010-03-01', do: '2010-03-01' }).w['Kara pieniężna']).toContain('1/10 wypłaty');
  });
  it('spóźnienie i cały miesiąc', () => {
    expect(obnizkaPensji(6000, 160, 0.25)).toBe(9.38);
    expect(obnizkaPensji(5000, 152, 100 / 60)).toBe(54.82);
    expect(obnizkaPensji(6000, 160, 160)).toBe(6000);
    expect(najwyzszaKara({ ...D, dni: 20 })).toMatchObject({ obnizka: 6000, doWyplaty: 0, kara: 0 });
  });
});

describe('opis', () => {
  it('jeden dzień: terminy pracodawcy i zawiadomienie', () => {
    const { w, glowna, podpis } = opis({});
    expect(glowna).toMatch(/^300,00\szł$/);
    expect(podpis).toBe('Tyle pensji brutto przepada: 8 h z 160 h do przepracowania w grudniu 2026 r.');
    expect(w['Zwolnienie dyscyplinarne']).toBe('możliwe do 10 stycznia 2027 r., jeśli pracodawca wiedział w ostatnim dniu nieobecności');
    expect(w['Termin na ukaranie']).toMatch(/^do 24 grudnia 2026 r\., jeśli/);
    expect(w['Zawiadomienie pracodawcy']).toBe('od razu, termin minął 11 grudnia 2026 r.');
    expect(w['Urlop']).toMatch(/^bez zmian/);
  });
  it('koniec miesiąca i termin, który minął', () => {
    expect(opis({ od: '2027-01-31', do: '2027-01-31' }).w['Zwolnienie dyscyplinarne']).toMatch(/^możliwe do 28 lutego 2027 r\./);
    expect(opis({ od: '2026-11-02', do: '2026-11-02' }).w['Zwolnienie dyscyplinarne']).toMatch(/^termin minął 2 grudnia 2026 r\., jeśli/);
    expect(opis({ od: '2026-11-24', do: '2026-11-24' }).w['Zwolnienie dyscyplinarne']).toMatch(/^możliwe do 24 grudnia/);
  });
  it('nieobecność trwa, dwa miesiące, urlop po miesiącu', () => {
    const t = opis({ do: '' });
    expect(t.w['Zwolnienie dyscyplinarne']).toContain('przez cały czas nieobecności');
    expect(t.w['Termin na ukaranie']).toContain('3 miesiące od naruszenia');
    const dwa = opis({ od: '2026-11-20', do: '2026-12-19', dni: 20 });
    expect(dwa.glowna).toBe('policz miesiące osobno');
    expect(dwa.w['Urlop']).toMatch(/^może być mniejszy/);
    expect(opis({ od: '2026-11-20', do: '2026-12-18', dni: 20 }).w['Urlop']).toMatch(/^bez zmian/);
  });
  it('spóźnienie', () => {
    const s = opis({ sytuacja: 'spoznienie' });
    expect(s.glowna).toMatch(/^9,38\szł$/);
    expect(s.podpis).toContain('15 min z 160 h');
  });
  it('odejście: odszkodowanie i koniec zwykłego wypowiedzenia', () => {
    const o = opis({ sytuacja: 'odejscie' });
    expect(o.glowna).toMatch(/^6000,00\szł$/);
    expect(o.w['Zwykłe wypowiedzenie tego dnia']).toBe('koniec umowy 31 stycznia 2027 r.');
    expect(o.w['Roszczenie przedawnia się']).toMatch(/10 grudnia 2029 r\.$/);
    expect(opis({ sytuacja: 'odejscie', okres: '2t' }).glowna).toMatch(/^3000,00/);
    expect(opis({ sytuacja: 'odejscie', okres: '2t' }).w['Zwykłe wypowiedzenie tego dnia']).toBe('koniec umowy 26 grudnia 2026 r.');
    expect(opis({ sytuacja: 'odejscie', okres: '3m' }).glowna).toMatch(/^18\s?000,00/);
  });
  it('każda sytuacja ma tyle samo wierszy i żadnej podwójnej kropki', () => {
    for (const z of [{}, { do: '' }, { sytuacja: 'spoznienie' as const }, { sytuacja: 'odejscie' as const }, { od: '2026-11-20', do: '2026-12-19' }]) {
      const o = opis(z);
      expect(o.wiersze).toHaveLength(LICZBA_WIERSZY);
      expect(JSON.stringify(o)).not.toMatch(/\.\.|undefined|NaN/);
    }
  });
});

describe('błędne dane', () => {
  it.each<[Partial<DaneNieobecnosci>, string | null]>([
    [{}, null],
    [{ od: '' }, 'data'],
    [{ od: '2026-02-30' }, 'data'],
    [{ do: '1999-01-01' }, 'data'],
    [{ do: '2026-12-09' }, 'zakres'],
    [{ pensja: NaN }, 'pensja'],
    [{ pensja: 0 }, 'pensja'],
    [{ dni: 0 }, 'dni'],
    [{ dni: 1.5 }, 'dni'],
    [{ dni: 2 }, 'dni'],
    [{ do: '', dni: 15 }, null],
    [{ do: '', dni: 16 }, 'dni'],
    [{ zmiana: 25 }, 'zmiana'],
    [{ od: '2027-06-01', do: '' }, 'przyszlosc'],
    [{ sytuacja: 'spoznienie', minuty: 720, godzinyMiesiaca: 4 }, 'zaDuzo'],
    [{ godzinyMiesiaca: 0 }, 'godziny'],
    [{ godzinyMiesiaca: 6 }, 'zaDuzo'],
    [{ sytuacja: 'spoznienie', minuty: 0 }, 'minuty'],
    [{ sytuacja: 'spoznienie', minuty: 15, dni: NaN, zmiana: NaN }, null],
    [{ sytuacja: 'odejscie', dni: NaN, zmiana: NaN, minuty: NaN }, null],
  ])('%j → %s', (z, blad) => expect(bladNieobecnosci({ ...D, ...z }, DZIS)).toBe(blad));
});
