// Pakiet „luki2” (2026-12-24): podpowiedzi Google o komorniku i porzuceniu pracy trafiają do nowych narzędzi (w jedną stronę),
// a zapytania sąsiednich narzędzi zostają u nich (w drugą). Dane: raporty/luki2/podpowiedzi-*.json.
import { describe, expect, it } from 'vitest';
import { indeksNarzedzi } from './indeks-narzedzi';
import { przygotuj, szukaj } from './szukaj-narzedzi';

const p = przygotuj(indeksNarzedzi());
const pierwsze = (q: string) => szukaj(p, q, 3)[0]?.wpis.s;

const KOMORNIK = [
  'ile komornik może zabrać z wypłaty', 'ile komornik może zabrać z wypłaty 2026', 'ile komornik może zabrać z wypłaty z najniższej krajowej',
  'komornik umowa zlecenie jedyny dochód 2026', 'komornik umowa zlecenie 2026', 'komornik a zasiłek chorobowy z zus', 'czy komornik zabiera zasiłek chorobowy',
  'kwota wolna od zajęcia komorniczego 2027', 'kwota wolna od potrąceń 2027', 'komornik minimalne wynagrodzenie 2026', 'zajęcie wynagrodzenia kalkulator',
  'komornik pół etatu', 'ile procent alimentów z wypłaty', 'potrącenia z wypłaty', 'ile komornik zabiera z renty', 'komornik na l4',
];
const POLE_NIEOBECNOSCI = [
  'porzucenie pracy konsekwencje', 'porzucenie pracy przez pracownika', 'porzucenie pracy a świadectwo pracy',
  'ile wynosi odszkodowanie za porzucenie pracy', 'nieobecność nieusprawiedliwiona w pracy', 'co grozi za nieprzyjście do pracy', 'nie przyjść do pracy',
  'czy mozna nie przyjsc do pracy', 'jak rzucic prace z dnia na dzien', 'odejście z pracy z dnia na dzień', 'spóźnienie do pracy 15 minut', 'spóźnienie do pracy',
  'nieusprawiedliwiona nieobecność w pracy kara pieniężna', 'spóźniłem się do pracy', 'spozniłam sie do pracy',
];
const SASIEDZI: [string, string][] = [
  ['potrącenie z wypłaty za szkodę', 'odpowiedzialnosc-materialna'],
  ['zgoda na potrącenie z wynagrodzenia', 'odpowiedzialnosc-materialna'],
  ['potrącenie kary pieniężnej', 'kara-porzadkowa'],
  ['kara porządkowa', 'kara-porzadkowa'],
  ['najniższa krajowa na rękę', 'brutto-netto'],
  ['zlecenie netto', 'zlecenie-netto'],
  ['zasiłek chorobowy na zleceniu', 'zasilek-chorobowy-na-zleceniu'],
  ['renta z tytułu niezdolności do pracy', 'renta-z-tytulu-niezdolnosci-do-pracy'],
  ['wypłata do 10 dnia miesiąca', 'termin-wyplaty-wynagrodzenia'],
  ['niedobór w kasie', 'odpowiedzialnosc-materialna'],
  ['świadectwo pracy', 'swiadectwo-pracy'],
  ['porzucenie pracy a zasiłek dla bezrobotnych', 'zasilek-dla-bezrobotnych'],
  ['zasiłek dla bezrobotnych', 'zasilek-dla-bezrobotnych'],
  ['odszkodowanie za zwolnienie', 'odszkodowanie-za-zwolnienie'],
  ['umowa na czas nieobecności pracownika', 'umowa-na-zastepstwo'],
  ['nieobecność w pracy siła wyższa', 'wolne-na-dziecko'],
  ['zgłoszenie L4 pracodawcy', 'l4-wstecz'],
  ['okres wypowiedzenia', 'okres-wypowiedzenia'],
  ['urlop na żądanie', 'kalkulator-urlopu'],
  ['przerwa 15 minut', 'przerwy-w-pracy'],
  ['praca w sobotę', 'praca-w-sobote'],
  ['zmiana grafiku z dnia na dzień', 'kontrola-grafiku'],
  ['czy premia wchodzi do wynagrodzenia minimalnego', 'placa-minimalna'],
];

describe('wyszukiwarka: pakiet luki2 w obie strony', () => {
  it.each(KOMORNIK)('„%s” → potrącenia', (q) => expect(pierwsze(q)).toBe('potracenia-z-wyplaty'));
  it.each(POLE_NIEOBECNOSCI)('„%s” → nieobecność', (q) => expect(pierwsze(q)).toBe('nieobecnosc-nieusprawiedliwiona'));
  it.each(SASIEDZI)('„%s” zostaje w „%s”', (q, s) => expect(pierwsze(q)).toBe(s));
});
