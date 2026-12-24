import { describe, expect, it } from 'vitest';
import { przygotuj, szukaj } from '../szukaj-narzedzi';
import { indeksNarzedzi } from '../indeks-narzedzi';

// Pakiet „sluzba-bhp” (2026-12-24): w obie strony. Nowe narzędzie i nowe pytania o urlop są pierwsze dla swoich
// zapytań, a zapytania, na które lepiej odpowiadają inne narzędzia, zostają przy nich.
const p = przygotuj(indeksNarzedzi());
const pierwszy = (q: string) => szukaj(p, q)[0]?.wpis.s;

describe('służba i komisja BHP', () => {
  it.each([
    'służba bhp',
    'służba bhp od ilu pracowników',
    'kiedy trzeba mieć służbę bhp',
    'komisja bhp',
    'komisja bhp od ilu pracowników',
    'komisja bhp skład',
    'behapowiec',
    'bhpowiec',
    'kategoria ryzyka',
    'czy firma musi mieć behapowca',
    'co może behapowiec',
    'inspektor bhp',
    'specjalista bhp',
    'behapowiec na ile pracowników',
    'czy pracodawca może sam pełnić służbę bhp',
    'społeczny inspektor pracy',
    'zgłosić zagrożenie w pracy',
    'ile bhp na ilość pracowników',
    'ile etatów bhp',
    'kiedy bhp musi być na etacie',
  ])('„%s” → sluzba-i-komisja-bhp', (q) => {
    expect(pierwszy(q)).toBe('sluzba-i-komisja-bhp');
  });

  it.each([
    ['szkolenie bhp', 'szkolenie-okresowe-bhp'],
    ['szkolenie bhp okresowe', 'szkolenie-okresowe-bhp'],
    ['szkolenie bhp co ile lat', 'szkolenie-okresowe-bhp'],
    ['szkolenie okresowe', 'szkolenie-okresowe-bhp'],
    ['szkolenie bhp dla pracodawcy', 'szkolenie-okresowe-bhp'],
    ['termin bhp', 'szkolenie-okresowe-bhp'],
    ['toaleta w pracy', 'normy-sanitarne'],
    ['ile toalet na liczbę pracowników', 'normy-sanitarne'],
    ['szatnia', 'normy-sanitarne'],
    ['fundusz socjalny od ilu pracowników', 'fundusz-socjalny'],
    ['zfśs od ilu pracowników', 'fundusz-socjalny'],
    ['skarga do pip', 'sad-pracy-czy-pip'],
    ['inspekcja pracy', 'sad-pracy-czy-pip'],
    ['bhp', 'szkolenie-okresowe-bhp'],
    ['bhp ile ważne', 'szkolenie-okresowe-bhp'],
    ['bhp ile m2 na pracownika w biurze', 'powierzchnia-na-pracownika'],
    ['praca przy maszynie', 'drgania-w-pracy'],
    ['kara za bhp', 'kara-porzadkowa'],
    ['komisja lekarska', 'kalkulator-l4'],
    ['badania kierowcy kategoria', 'badania-kierowcy'],
  ])('„%s” zostaje: %s', (q, slug) => {
    expect(pierwszy(q)).toBe(slug);
  });
});

describe('urlop: odmowa, przesunięcie, wysłanie, 14 dni', () => {
  it.each([
    'czy pracodawca może odmówić urlopu',
    'kiedy pracodawca może odmówić urlopu',
    'czy pracodawca może odmówić urlopu na żądanie',
    'kiedy pracodawca może odmówić urlopu na żądanie',
    'czy pracodawca może przesunąć urlop',
    'czy pracodawca może wysłać na urlop',
    'kiedy pracodawca może wysłać na urlop',
    '14 dni urlopu',
    'urlop 14 dni z rzędu',
    'czy trzeba wziąć 14 dni urlopu',
    'czy muszę wykorzystać urlop',
    'odmówić urlopu',
    'odmówić urlopu rodzicielskiego',
  ])('„%s” → kalkulator-urlopu', (q) => {
    expect(pierwszy(q)).toBe('kalkulator-urlopu');
  });

  it.each([
    ['czy pracodawca może odmówić urlopu bezpłatnego', 'urlop-bezplatny'],
    ['przymusowy urlop w okresie wypowiedzenia', 'urlop-w-okresie-wypowiedzenia'],
    ['czy pracodawca może wysłać na urlop w okresie wypowiedzenia', 'urlop-w-okresie-wypowiedzenia'],
    ['urlop na wypowiedzeniu czy pracodawca może odmówić', 'urlop-w-okresie-wypowiedzenia'],
    ['zaległy urlop do kiedy wykorzystać', 'zalegly-urlop'],
    ['urlop do 30 września', 'zalegly-urlop'],
    ['wysłać na zaległy urlop', 'zalegly-urlop'],
    ['wysłać na badania', 'badania-lekarskie-w-pracy'],
    ['wysłać na szkolenie', 'szkolenie-okresowe-bhp'],
    ['wysłać do domu', 'co-wolno-na-l4'],
    ['14 dni wypowiedzenia', 'okres-wypowiedzenia'],
    ['odmówić urlopu szkoleniowego', 'urlop-szkoleniowy'],
    ['odmowa nadgodzin', 'odmowa-nadgodzin'],
  ])('„%s” zostaje: %s', (q, slug) => {
    expect(pierwszy(q)).toBe(slug);
  });
});
