import { describe, expect, it } from 'vitest';
import { GRUPY, KOMUNIKATY_LICZBY, doTrzeciej, mozeSam, musiKomisje, musiSluzbe, opisSluzby, pelneEtaty, wczytajLiczbe, type Dzialalnosc, type Szkolenie } from './sluzba-bhp';

// Wartości z niezależnego rachunku raporty/sluzba-bhp/rachunek.py: [pracownicy, służba, komisja, etaty (minimum,
// ostrożnie), pracodawca sam przy kategorii 3, przy kategorii 4].
const OCZEKIWANE: [number, boolean, boolean, [number, number] | null, boolean, boolean][] = [
  [1, false, false, null, true, true],
  [10, false, false, null, true, true],
  [11, false, false, null, true, false],
  [50, false, false, null, true, false],
  [51, false, false, null, false, false],
  [99, false, false, null, false, false],
  [100, false, false, null, false, false],
  [101, true, false, null, false, false],
  [250, true, false, null, false, false],
  [251, true, true, null, false, false],
  [599, true, true, null, false, false],
  [600, true, true, null, false, false],
  [601, true, true, [1, 2], false, false],
  [1000, true, true, [1, 2], false, false],
  [1199, true, true, [1, 2], false, false],
  [1200, true, true, [2, 2], false, false],
  [1201, true, true, [2, 3], false, false],
  [1800, true, true, [3, 3], false, false],
  [6001, true, true, [10, 11], false, false],
];

describe('służba BHP: progi', () => {
  it.each(OCZEKIWANE)('%i pracowników', (n, sluzba, komisja, etaty, sam3, sam4) => {
    expect(musiSluzbe(n)).toBe(sluzba);
    expect(musiKomisje(n)).toBe(komisja);
    expect(pelneEtaty(n)).toEqual(etaty && { minimum: etaty[0], ostroznie: etaty[1] });
    expect(mozeSam(n, 'tak', 'inna-do-3') === 'tak').toBe(sam3);
    expect(mozeSam(n, 'tak', 'inna-od-4') === 'tak').toBe(sam4);
  });

  it('pracodawca sam: szkolenie i brak danych', () => {
    const przypadki: [number, Szkolenie, Dzialalnosc, string][] = [
      [10, 'nie', 'magazyn', 'po-szkoleniu'],
      [10, 'nie-wiem', 'magazyn', 'zalezy'],
      [10, 'tak', 'nie-wiem', 'tak'],
      [30, 'tak', 'nie-wiem', 'zalezy'],
      [30, 'nie', 'nie-wiem', 'zalezy'],
      [30, 'nie', 'hurt', 'po-szkoleniu'],
      [30, 'tak', 'magazyn', 'nie'],
      [51, 'tak', 'hurt', 'nie'],
    ];
    for (const [n, s, d, w] of przypadki) expect(mozeSam(n, s, d), `${n} ${s} ${d}`).toBe(w);
  });

  // Przepisane z załącznika nr 2 (t.j. Dz.U. 2025 poz. 1874), niezależnie od GRUPY.
  it('kategorie ryzyka z załącznika nr 2', () => {
    const zalacznik: Record<string, number> = { 'H-52': 4, 'H-53': 4, 'H-49': 3, 'G-46': 3, 'G-47': 3, 'C-10': 4, 'C-16': 6, 'C-22': 5, 'C-25': 5, 'C-27': 4, 'C-28': 5, 'C-29': 4, 'C-31': 4 };
    expect(Object.fromEntries(Object.values(GRUPY).map((g) => [g.kod, g.kategoria]))).toEqual(zalacznik);
    expect(doTrzeciej('transport')).toBe(true);
    expect(doTrzeciej('magazyn')).toBe(false);
    expect(doTrzeciej('nie-wiem')).toBeNull();
  });
});

describe('służba BHP: teksty wyniku', () => {
  it('100 i 101: próg z Kodeksu, uwaga o rozbieżności tylko przy 100', () => {
    const sto = opisSluzby(100, 'tak', 'magazyn');
    expect(sto.werdykt).toBe('Służba BHP nie jest obowiązkowa');
    expect(sto.uwagi.join(' ')).toContain('od 100 do 600');
    const wiecej = opisSluzby(101, 'tak', 'magazyn');
    expect(wiecej.werdykt).toBe('Musi mieć służbę BHP');
    expect(wiecej.uwagi.join(' ')).not.toContain('od 100 do 600');
    expect(wiecej.wymiar).toContain('także na część etatu');
    expect(opisSluzby(99, 'tak', 'magazyn').uwagi.join(' ')).not.toContain('od 100 do 600');
  });

  it('250 i 251: komisja i przedstawiciel pracowników', () => {
    expect(opisSluzby(250, 'tak', 'magazyn').komisja).toBe('Nie jest obowiązkowa');
    expect(opisSluzby(250, 'tak', 'magazyn').zagrozenie).not.toContain('z komisji BHP');
    expect(opisSluzby(250, 'tak', 'magazyn').komisjaOpis).toContain('od 251');
    expect(opisSluzby(251, 'tak', 'magazyn').komisja).toBe('Musi być');
    expect(opisSluzby(251, 'tak', 'magazyn').zagrozenie).toContain('z komisji BHP');
  });

  it('600, 601 i 1200: pełne etaty z odmianą', () => {
    expect(opisSluzby(600, 'tak', 'magazyn').wymiar).toContain('także na część etatu');
    expect(opisSluzby(601, 'tak', 'magazyn').wymiar).toMatch(/1 osoba na pełny etat.*rozpoczęte 600: 2 osoby/);
    const pelne = opisSluzby(1200, 'tak', 'magazyn');
    expect(pelne.wymiar).toContain('2 osoby na pełny etat');
    expect(pelne.wymiar).not.toContain('rozpoczęte');
    expect(opisSluzby(3000, 'tak', 'magazyn').wymiar).toContain('5 osób');
  });

  it('kto wykonuje zadania w małej firmie', () => {
    expect(opisSluzby(10, 'tak', 'magazyn').kto).toContain('może też robić to sam');
    expect(opisSluzby(11, 'tak', 'magazyn').kto).toContain('ma wyższą');
    expect(opisSluzby(11, 'nie', 'hurt').kto).toContain('dopiero po szkoleniu');
    expect(opisSluzby(51, 'tak', 'hurt').kto).toContain('więcej niż 50');
    expect(opisSluzby(101, 'tak', 'hurt').kto).toContain('VII Ka 1053/17');
  });

  it('nieznana kategoria: tekst uwzględnia odpowiedź o szkoleniu', () => {
    expect(opisSluzby(30, 'tak', 'nie-wiem').kto).toContain('Pracodawca ma szkolenie, więc może robić to sam, jeśli');
    expect(opisSluzby(30, 'nie', 'nie-wiem').kto).toMatch(/dopiero po szkoleniu.*musi mieć kategorię ryzyka najwyżej 3/);
    expect(opisSluzby(30, 'tak', 'hurt').kto).toContain('pozwala na to kategoria ryzyka tej działalności');
  });

  it('skrót dla czytnika ekranu podaje to, co zmieniają listy i próg 600', () => {
    expect(opisSluzby(30, 'tak', 'hurt').glos).toContain('sam wykonuje zadania służby: tak');
    expect(opisSluzby(30, 'tak', 'magazyn').glos).toContain('sam wykonuje zadania służby: nie');
    expect(opisSluzby(600, 'tak', 'hurt').glos).toContain('część etatu');
    expect(opisSluzby(601, 'tak', 'hurt').glos).toContain('1 osoba na pełny etat');
  });
});

describe('liczba pracowników', () => {
  it.each([
    ['120', 120],
    [' 1 200 ', 1200],
    ['1\u00a0200', 1200],
    ['500000', 500000],
  ])('„%s” → %i', (t, n) => {
    expect(wczytajLiczbe(t)).toEqual({ liczba: n });
  });
  it.each([
    ['', 'pusta'],
    ['0', 'zero'],
    ['12,5', 'ulamek'],
    ['1.200', 'ulamek'],
    ['-5', 'nie-liczba'],
    ['sto', 'nie-liczba'],
    ['12 5', 'nie-liczba'],
    ['500001', 'za-duzo'],
  ] as const)('„%s” → błąd %s', (t, b) => {
    expect(wczytajLiczbe(t)).toEqual({ blad: b });
    expect(KOMUNIKATY_LICZBY[b]).toMatch(/\.$/);
  });
});
