import { describe, expect, it } from 'vitest';
import { PLACA_MINIMALNA } from '../../data/prawo';
import { netto } from './netto';
import { TYPOWE, bladPotracen, kwotaWolna, nettoPensji, opisPotracen, potracenia, type DanePotracen } from './potracenia';

// Wartości oczekiwane z niezależnego rachunku raporty/luki2/rachunek_potracenia.py (Decimal, bez kodu serwisu).
const D: DanePotracen = { ...TYPOWE, rodzaj: 'etat', rok: 2026, brutto: 6000, naReke: 3520, etat: 1, chronione: true, alimenty: null, inne: Infinity, zaliczka: null };
const licz = (z: Partial<DanePotracen>) => {
  const { alimenty, inne, zaliczka, zostaje } = potracenia({ ...D, ...z });
  return [alimenty, inne, zaliczka, zostaje];
};

describe('kwota wolna od potrąceń (art. 87¹)', () => {
  it.each([
    [2025, 1, 1, 3510.92], [2026, 1, 1, 3605.85], [2027, 1, 1, 3703.93],
    [2026, 0.75, 1, 2704.39], [2026, 0.5, 1, 1802.93], [2026, 0.25, 1, 901.47],
    [2027, 0.75, 1, 2777.95], [2027, 0.5, 1, 1851.97], [2027, 0.25, 1, 925.99],
    [2026, 1, 0.9, 3245.27], [2026, 1, 0.8, 2884.68], [2026, 1, 0.75, 2704.39],
    [2027, 1, 0.9, 3333.54], [2027, 1, 0.8, 2963.15], [2027, 1, 0.75, 2777.95], [2027, 0.5, 0.75, 1388.98],
  ])('%i, etat %d, część %d: %d zł', (rok, etat, czesc, wynik) => expect(kwotaWolna(rok, etat, czesc)).toBe(wynik));
});

describe('umowa o pracę (art. 87 § 3–4)', () => {
  it.each<[string, Partial<DanePotracen>, number[]]>([
    ['6000 zł, inne długi: zostaje kwota wolna', {}, [0, 814.58, 0, 3605.85]],
    ['6000 zł, alimenty: 3/5 bez kwoty wolnej', { alimenty: Infinity, inne: null }, [2652.25, 0, 0, 1768.18]],
    ['6000 zł, alimenty i inne: na inne nic', { alimenty: Infinity }, [2652.25, 0, 0, 1768.18]],
    ['10 000 zł, inne: kwota wolna przed połową', { brutto: 10000 }, [0, 3541.54, 0, 3605.85]],
    ['10 000 zł, alimenty 500 zł i inne', { brutto: 10000, alimenty: 500 }, [500, 3041.54, 0, 3605.85]],
    ['10 000 zł, trzy długi: inne i zaliczka do połowy', { brutto: 10000, alimenty: 500, zaliczka: Infinity }, [500, 3041.54, 532.15, 3073.7]],
    ['płaca minimalna: komornik nic', { brutto: 4806 }, [0, 0, 0, 3605.85]],
    ['płaca minimalna: alimenty', { brutto: 4806, alimenty: Infinity, inne: null }, [2163.51, 0, 0, 1442.34]],
    ['płaca minimalna: zaliczka do 75%', { brutto: 4806, inne: null, zaliczka: Infinity }, [0, 0, 901.46, 2704.39]],
    ['inne długi i zaliczka', { zaliczka: Infinity }, [0, 814.58, 901.46, 2704.39]],
    ['pół etatu', { brutto: 3000, etat: 0.5 }, [0, 552.79, 0, 1802.93]],
    ['2027', { rok: 2027 }, [0, 716.5, 0, 3703.93]],
    ['PPK', { ppk: true }, [0, 787.7, 0, 3501.73]],
    ['do 26 lat', { mlody: true }, [0, 937.58, 0, 3773.85]],
    ['bez PIT-2, dojazd', { pit2: false, dojazd: true }, [0, 814.58, 0, 3311.85]],
    ['mały dług: tylko tyle, ile zostało', { inne: 100 }, [0, 100, 0, 4320.43]],
  ])('%s', (_, d, wynik) => expect(licz(d)).toEqual(wynik));

  it('przy wysokiej pensji granicą jest połowa', () => {
    const p = potracenia({ ...D, brutto: 15000 });
    expect(p.inne).toBe(Math.floor(p.podstawa * 50) / 100);
    expect(p.zostaje).toBeGreaterThan(p.wolna);
  });

  it('nigdy nie łamie granic, a odliczenie składki zdrowotnej nie zwiększa potrącenia (pensja od minimalnej)', () => {
    for (const rok of [2026, 2027])
      for (let brutto = 500; brutto <= 20000; brutto += 377)
        for (const etat of [0.25, 0.5, 1])
          for (const alimenty of [null, 300, Infinity])
            for (const zaliczka of [null, Infinity]) {
              const p = potracenia({ ...D, rok, brutto, etat, alimenty, zaliczka });
              const N = p.podstawa;
              expect(p.zostaje).toBeGreaterThanOrEqual(0);
              expect(p.inne + p.zaliczka).toBeLessThanOrEqual(N / 2 + 1e-6);
              expect(p.razem).toBeLessThanOrEqual(N * (alimenty === null ? 0.5 : 0.6) + 1e-6);
              if (p.inne > 0) expect(N - p.alimenty - p.inne).toBeGreaterThanOrEqual(p.wolna - 1e-6);
              if (alimenty === null && zaliczka === null && brutto >= PLACA_MINIMALNA[rok].miesiecznie * etat) {
                const n = netto({ brutto });
                const m = netto({ brutto: PLACA_MINIMALNA[rok].miesiecznie });
                const doslownie = Math.max(0, Math.min((n.netto + n.zdrowotna) / 2, n.netto + n.zdrowotna - (m.netto + m.zdrowotna) * etat));
                expect(p.inne).toBeLessThanOrEqual(doslownie + 0.011);
              }
            }
  });
});

describe('zlecenie (art. 833 § 2¹ KPC)', () => {
  it('bez ochrony całość, z ochroną granice z Kodeksu pracy', () => {
    expect(licz({ rodzaj: 'zlecenie', naReke: 4000, chronione: false })).toEqual([0, 4000, 0, 0]);
    expect(licz({ rodzaj: 'zlecenie', naReke: 4000, chronione: true })).toEqual([0, 394.15, 0, 3605.85]);
    expect(licz({ rodzaj: 'zlecenie', naReke: 4000, chronione: true, etat: 0.5, mlody: true })).toEqual([0, 394.15, 0, 3605.85]);
    expect(licz({ rodzaj: 'zlecenie', naReke: 4000, chronione: true, alimenty: Infinity, inne: null })).toEqual([2400, 0, 0, 1600]);
  });
});

describe('zasiłek (art. 140–141 ustawy o emeryturach i rentach z FUS)', () => {
  const Z = { rodzaj: 'zasilek' as const, brutto: 4000, naReke: 3520 };
  it.each<[string, Partial<DanePotracen>, number[]]>([
    ['inne: 25% brutto', Z, [0, 1000, 0, 2520]],
    ['alimenty: 60% brutto', { ...Z, alimenty: Infinity, inne: null }, [2400, 0, 0, 1120]],
    ['oba: razem 60%', { ...Z, alimenty: Infinity }, [2400, 0, 0, 1120]],
    ['alimenty 500 zł i inne', { ...Z, alimenty: 500 }, [500, 1000, 0, 2020]],
    ['niski zasiłek: kwoty wolne', { ...Z, brutto: 1500, naReke: 1400, alimenty: Infinity }, [550.58, 0, 0, 849.42]],
    ['zaliczki nie dotyczy', { ...Z, zaliczka: Infinity }, [0, 1000, 0, 2520]],
  ])('%s', (_, d, wynik) => expect(licz(d)).toEqual(wynik));
});

describe('dane i opis', () => {
  it('błędne dane', () => {
    expect(bladPotracen(D)).toBeNull();
    for (const brutto of [0, -1, NaN, 1_000_000]) expect(bladPotracen({ ...D, brutto })).toBe('kwota');
    for (const etat of [0, 1.1, NaN]) expect(bladPotracen({ ...D, etat })).toBe('etat');
    expect(bladPotracen({ ...D, inne: null })).toBe('brakDlugu');
    expect(bladPotracen({ ...D, inne: NaN })).toBe('dlug');
    expect(bladPotracen({ ...D, inne: 0 })).toBe('dlug');
    expect(bladPotracen({ ...D, rodzaj: 'zasilek', brutto: 3000, naReke: 3001 })).toBe('naReke');
    expect(bladPotracen({ ...D, rodzaj: 'zlecenie', brutto: NaN, etat: NaN, naReke: 100 })).toBeNull();
    expect(bladPotracen({ ...D, rodzaj: 'zlecenie', inne: null, zaliczka: 100 })).toBe('brakDlugu');
  });
  it('teksty wyniku', () => {
    const t = (z: Partial<DanePotracen>) => opisPotracen({ ...D, ...z });
    expect(t({ brutto: 4806 }).uwaga).toContain('nie wolno z niej nic potrącić');
    expect(t({ alimenty: Infinity }).uwaga).toContain('Na inne długi nic nie zostaje');
    expect(t({ alimenty: Infinity }).alimenty).toMatch(/^do 2652,25\szł$/);
    expect(t({ rodzaj: 'zlecenie', chronione: false }).wolna).toBe('nie ma');
    expect(t({ rodzaj: 'zasilek', brutto: 4000, alimenty: 100 }).wolna).toMatch(/^1401,57\szł przy innych długach, 849,42\szł przy alimentach$/);
    expect(t({ alimenty: 100, inne: null }).wolna).toBe('przy alimentach nie ma');
    expect(t({ zaliczka: 100 }).wolna).toMatch(/^3605,85\szł przy innych długach, 2704,39\szł przy zaliczce$/);
    expect(t({}).uwaga).toBe('');
    expect(t({ alimenty: Infinity }).inne).toBe('nic');
    expect(t({ brutto: 2403 }).uwaga).toContain('Sprawdź etat i rok');
    expect(t({ brutto: 2403, etat: 0.5 }).uwaga).toBe('');
    expect(t({ rodzaj: 'zlecenie' }).uwaga).toContain('działa tylko wtedy');
    expect(t({ rodzaj: 'zasilek', brutto: 4000 }).uwaga).toContain('od 1 marca 2026 r.; następna zmiana 1 marca 2027 r. Jeśli');
    expect(nettoPensji(6000, TYPOWE)).toBe(4420.43);
  });
});
