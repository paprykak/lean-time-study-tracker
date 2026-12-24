// Pakiet „pilne-zezwolenia” (2026-12-24): zapytania o zezwolenie na wózek od pracodawcy trafiają do ważności uprawnień UDT
// (w jedną stronę), a zezwolenia na pracę, wózki w innych sprawach i uprawnienia innych narzędzi zostają u siebie (w drugą).
import { describe, expect, it } from 'vitest';
import { indeksNarzedzi } from '../indeks-narzedzi';
import { przygotuj, szukaj } from '../szukaj-narzedzi';

const p = przygotuj(indeksNarzedzi());
const pierwsze = (q: string) => szukaj(p, q, 3)[0]?.wpis.s;

const ZEZWOLENIA = [
  'zezwolenie na wózek od pracodawcy', 'imienne zezwolenie na wózek', 'imienne zezwolenie', 'zezwolenie imienne', 'zezwolenie na wózek',
  'zezwolenie na wózek widłowy', 'ile kosztuje zezwolenie na wózek widłowy', 'imienne zezwolenie do obsługi wózka na terenie zakładu pracy',
  'imienne zezwolenie na wozek do kiedy wazne', 'zezwolenie pracodawcy na wózek ważność', 'stare uprawnienia na wózek widłowy',
  'czy stare uprawnienia na wózek widłowy są ważne', 'uprawnienia na wózek widłowy ile ważne', 'uprawnienia na wózek',
];
const SASIEDZI: [string, string][] = [
  ['zezwolenie na pracę', 'praca-cudzoziemca'],
  ['zezwolenie', 'praca-cudzoziemca'],
  ['zezwolenie na pracę dla cudzoziemca', 'praca-cudzoziemca'],
  ['zezwolenie na pracę od pracodawcy', 'praca-cudzoziemca'],
  ['wózek paletowy', 'czy-potrzebne-uprawnienia-udt'],
  ['paleciak elektryczny uprawnienia', 'czy-potrzebne-uprawnienia-udt'],
  ['przegląd wózka widłowego', 'badania-udt'],
  ['uszkodzenie wózka', 'odpowiedzialnosc-materialna'],
  ['prędkość wózka na hali', 'drogi-i-przejscia'],
  ['uprawnienia elektryczne', 'waznosc-uprawnien-sep'],
  ['uprawnienia ADR', 'zaswiadczenie-adr'],
];

describe('wyszukiwarka: zezwolenie na wózek w obie strony', () => {
  it.each(ZEZWOLENIA)('„%s” → ważność uprawnień UDT', (q) => expect(pierwsze(q)).toBe('waznosc-uprawnien-udt'));
  it.each(SASIEDZI)('„%s” zostaje w „%s”', (q, s) => expect(pierwsze(q)).toBe(s));
});
