// Pakiet „odsetki” (2026-12-24): zapytania o niezapłaconą pensję trafiają w kalkulator odsetek, a termin wypłaty,
// przedawnienie i wybór między PIP a sądem zostają przy swoich narzędziach.
import { describe, expect, it } from 'vitest';
import { przygotuj, szukaj } from '../szukaj-narzedzi';
import { indeksNarzedzi } from '../indeks-narzedzi';

const p = przygotuj(indeksNarzedzi());
const pierwszy = (q: string) => szukaj(p, q)[0]?.wpis.s;

describe('odsetki: swoje zapytania', () => {
  it.each([
    'odsetki', 'odsetki za spóźnioną wypłatę', 'odsetki ustawowe za opóźnienie', 'odsetki ustawowe 2027', 'kalkulator odsetek',
    'odsetki od zaległej pensji', 'odsetki od pensji brutto czy netto', 'odsetki za nieterminową wypłatę wynagrodzenia',
    'wezwanie do zapłaty', 'wezwanie do zapłaty wynagrodzenia', 'wezwanie do zapłaty wzór',
    'pracodawca nie płaci', 'szef nie płaci', 'pracodawca nie wypłacił pensji', 'nie dostałem wypłaty', 'nie dostałam pensji',
    'brak wypłaty', 'brak wypłaty co robić', 'niewypłacone wynagrodzenie', 'opóźnienie w wypłacie wynagrodzenia',
    'rozwiązanie umowy z winy pracodawcy', 'fundusz gwarantowanych świadczeń pracowniczych', 'fgśp', 'upadłość pracodawcy',
  ])('„%s”', (q) => {
    expect(pierwszy(q)).toBe('odsetki-za-spozniona-wyplate');
  });
});

describe('odsetki: inne sprawy zostają przy swoich narzędziach', () => {
  it.each([
    ['spóźniona wypłata', 'termin-wyplaty-wynagrodzenia'],
    ['termin wypłaty', 'termin-wyplaty-wynagrodzenia'],
    ['do kiedy pracodawca musi wypłacić pensję', 'termin-wyplaty-wynagrodzenia'],
    ['wypłata do 10', 'termin-wyplaty-wynagrodzenia'],
    ['wypłata po terminie', 'termin-wyplaty-wynagrodzenia'],
    ['zaległa wypłata', 'przedawnienie-wynagrodzenia'],
    ['zaległe wynagrodzenie', 'przedawnienie-wynagrodzenia'],
    ['przedawnienie wynagrodzenia', 'przedawnienie-wynagrodzenia'],
    ['pozew o zapłatę wynagrodzenia', 'przedawnienie-wynagrodzenia'],
    ['niezapłacone nadgodziny', 'przedawnienie-wynagrodzenia'],
    ['pip czy sąd', 'sad-pracy-czy-pip'],
    ['skarga do pip', 'sad-pracy-czy-pip'],
    ['skarga pip brak wypłaty', 'sad-pracy-czy-pip'],
    ['gdzie zgłosić pracodawcę który nie płaci', 'sad-pracy-czy-pip'],
    ['szef nie płaci za nadgodziny', 'kalkulator-nadgodzin'],
    ['fundusz socjalny', 'fundusz-socjalny'],
    ['wypłata', 'wyplata-z-nadgodzinami'],
    ['pensja', 'brutto-netto'],
    ['zaplacic podatek', 'zwrot-podatku-pit-37'],
    ['odejście z pracy', 'okres-wypowiedzenia'],
    ['odszkodowanie za zwolnienie', 'odszkodowanie-za-zwolnienie'],
  ])('„%s” → %s', (q, slug) => {
    expect(pierwszy(q)).toBe(slug);
  });
});
