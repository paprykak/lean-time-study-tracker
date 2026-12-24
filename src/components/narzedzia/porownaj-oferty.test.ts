import { describe, expect, it } from 'vitest';
import { policzOferte, type Kandydat, type Oferta, type Wiek } from '../../lib/narzedzia/oferta';
import { fakty, ostrzezenie, pytania, tylkoDo } from './porownaj-oferty';

// Zdania o ofercie: każde ma być prawdziwe dla danych, przy których się pojawia (weryfikacja 2026-12-24).
const oferta = (x: Partial<Oferta> = {}): Oferta => ({
  nazwa: 'Nowa oferta', umowa: 'praca', od: 5500, do: null, za: 'mb', zmiany: 'dzien', tydzien: 40, noc: null, premia: 0, premiaZa: 'm', premiaPewna: false, inne: 0, dojazd: 0, koszt: 0, kosztZa: 'm', przerwa: 0, ...x,
});
const zdania = (x: Partial<Oferta>, wiek: Wiek = 'zwykle') => {
  const o = oferta(x);
  const k: Kandydat = { wiek, urlop: 20 };
  const w = policzOferte(o, k, 2027);
  const zwykle = (t: string) => t.replace(/\u00a0/g, ' ');
  return { f: fakty(o, w, k, 2027).map(zwykle).join('\n'), p: pytania(o, w).map(zwykle).join('\n'), u: zwykle(ostrzezenie(o, w, 2027)), d: zwykle(tylkoDo(o, w)) };
};

describe('porównanie ofert: zdania pod wynikiem', () => {
  it('zwykły etat na jedną zmianę: bez ostrzeżeń, z pytaniami o weekendy, nadgodziny i umowę', () => {
    const z = zdania({});
    expect(z.f).toBe('');
    expect(z.u).toBe('');
    expect(z.p.split('\n')).toHaveLength(3);
  });
  it('„do 34 zł na rękę”: w pytaniu górna kwota przeliczona na brutto, wyższa niż na rękę', () => {
    const z = zdania({ od: null, do: 34, za: 'hn', umowa: 'zlecenie' });
    const brutto = Number(/ok\. (\d+,\d\d) zł za godzinę/.exec(z.p)![1].replace(',', '.'));
    expect(brutto).toBeGreaterThan(34);
    expect(z.f).toContain('34 zł na rękę to u Ciebie ok.');
    expect(z.d).toBe('Nowa oferta: ogłoszenie podaje tylko „do 34”, więc liczymy najniższą stawkę, 32,30 zł brutto za godzinę.');
  });
  it('minimum: etat z wyrównaniem, zlecenie z ostrzeżeniem, przelew z prośbą o sprawdzenie', () => {
    expect(zdania({ od: 4806 }).u).toBe('Nowa oferta: w 2027 roku musi być co najmniej 4950,00 zł brutto na miesiąc, więc tyle liczymy.');
    expect(zdania({ od: 27, za: 'hn', umowa: 'zlecenie' }, 'student').u).toContain('mniej niż najniższa stawka na zleceniu: 32,30 zł');
    expect(zdania({ od: 3800, za: 'mn', zmiany: 'trzy' }).u).toMatch(/Sprawdź kwotę brutto w umowie\. Przelew bywa niższy przez PPK/);
    expect(zdania({ od: 3800, za: 'mn', zmiany: 'trzy' }).u).not.toContain('Uwaga');
  });
  it('dodatek za noc: zarzut dopiero poniżej najniższego miesięcznego minimum (5,63 zł w 2027 r.)', () => {
    expect(zdania({ zmiany: 'trzy', noc: 5.5 }).f).toContain('jest niższy niż najniższy z Kodeksu pracy');
    expect(zdania({ zmiany: 'trzy', noc: 5.89 }).f).not.toContain('niższy');
    expect(zdania({ zmiany: 'trzy' }).f).toContain('średnio 5,94 zł');
    expect(zdania({ zmiany: 'trzy', umowa: 'zlecenie', od: 38, za: 'hb' }).f).toContain('Na zleceniu jest tylko wtedy');
  });
  it('podatki: do 26 lat zaliczka do odzyskania, drugi próg wliczony w wynik', () => {
    expect(zdania({ od: 8300 }, 'do26').f).toContain('często do odzyskania');
    expect(zdania({ od: 14_000 }).f).toContain('Wynik to uwzględnia');
  });
  it('przerwa dłuższa niż godzina na etacie i premia bez zapisu', () => {
    expect(zdania({ przerwa: 90 }).f).toContain('najwyżej 60 minut (art. 141');
    const z = zdania({ premia: 400 });
    expect(z.f).toContain('nie masz jej na piśmie');
    expect(z.p).toMatch(/^Ile wynosi sama podstawa brutto, bez premii\?\nOd czego zależy premia/);
  });
});
