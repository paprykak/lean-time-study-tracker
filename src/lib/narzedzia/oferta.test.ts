import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { zmianyZCyklu } from './brygady';
import { bladOferty, bruttoZNaReke, dodatekUstawowy, godzinyRoku, naReke, oczyscNazweOferty, odczytajPorownanie, policzOferte, porownaj, zapiszPorownanie, ZMIANY, type Kandydat, type Oferta, type Umowa, type Wiek, type Zmiany } from './oferta';

const K: Kandydat = { wiek: 'zwykle', urlop: 20 };
const oferta = (x: Partial<Oferta> = {}): Oferta => ({ nazwa: 'A', umowa: 'praca', kwota: 5500, za: 'mb', zmiany: 'dzien', tydzien: 40, noc: null, premia: 0, premiaPewna: false, dojazd: 0, koszt: 0, przerwa: 0, ...x });
const przyklady = JSON.parse(readFileSync(new URL('../../../raporty/oferta/przyklady.json', import.meta.url), 'utf8')) as {
  rok: number; wiek: Wiek; urlop: 20 | 26; oferta: Omit<Oferta, 'nazwa'>; wynik: Record<'brutto' | 'naReke' | 'zaGodzinePracy' | 'odDrzwi' | 'nocki' | 'godzinPozaDomem', number> & { naRekeZPremia: number | null };
}[];

describe('porównanie ofert: niezależny rachunek w Pythonie (raporty/oferta/rachunek.py)', () => {
  it.each(przyklady.map((p, i) => [i, p] as const))('oferta %i', (_, p) => {
    const w = policzOferte({ nazwa: 'x', ...p.oferta }, { wiek: p.wiek, urlop: p.urlop }, p.rok);
    // Grosz różnicy w brutto może przesunąć zaokrąglenie zaliczki o złotówkę; porównujemy kwoty bez tolerancji ponad to.
    expect(w.brutto).toBeCloseTo(p.wynik.brutto, 2);
    expect(w.naReke).toBeCloseTo(p.wynik.naReke, 2);
    expect(w.naRekeZPremia === null).toBe(p.wynik.naRekeZPremia === null);
    if (w.naRekeZPremia !== null) expect(w.naRekeZPremia).toBeCloseTo(p.wynik.naRekeZPremia!, 2);
    expect(w.zaGodzinePracy).toBeCloseTo(p.wynik.zaGodzinePracy, 2);
    expect(w.odDrzwi).toBeCloseTo(p.wynik.odDrzwi, 2);
    expect(w.nocki).toBeCloseTo(p.wynik.nocki, 5);
    expect(w.godzinPozaDomem).toBeCloseTo(p.wynik.godzinPozaDomem, 5);
  });
});

describe('porównanie ofert: własności', () => {
  const umowy: Umowa[] = ['praca', 'zlecenie'];
  const wieki: Wiek[] = ['zwykle', 'do26', 'student'];
  it('wyższa stawka nie obniża wyniku (poza złotówką z zaokrąglenia podatku)', () => {
    for (const umowa of umowy) for (const wiek of wieki) {
      let poprzedni = 0;
      for (let kwota = 25; kwota <= 80; kwota += 0.5) {
        const w = policzOferte(oferta({ umowa, kwota, za: 'hb', zmiany: 'trzy' }), { wiek, urlop: 26 }, 2027).naReke;
        expect(w).toBeGreaterThan(poprzedni);
        poprzedni = w;
      }
    }
  });
  it('dłuższy dojazd, droższy bilet i niepłatna przerwa obniżają godzinę od drzwi do drzwi, a nie wypłatę', () => {
    const a = policzOferte(oferta(), K, 2027);
    for (const x of [{ dojazd: 40 }, { koszt: 250 }, { przerwa: 30 }]) {
      const b = policzOferte(oferta(x), K, 2027);
      expect(b.odDrzwi).toBeLessThan(a.odDrzwi);
      expect(b.naReke).toBe(a.naReke);
    }
  });
  it('bez dojazdu i przerw obie godziny są równe', () => {
    for (const zmiany of Object.keys(ZMIANY) as Zmiany[]) {
      const w = policzOferte(oferta({ zmiany }), K, 2027);
      expect(w.odDrzwi).toBe(w.zaGodzinePracy);
    }
  });
  it('kwota na rękę przeliczona na brutto wraca do tej samej kwoty', () => {
    for (const umowa of umowy) for (const wiek of wieki) for (let cel = 900; cel < 12_000; cel += 137.31) {
      const wraca = naReke(bruttoZNaReke(cel, umowa, wiek), umowa, wiek);
      expect(wraca).toBeGreaterThanOrEqual(cel - 0.005);
      expect(wraca - cel, `${umowa} ${wiek} ${cel}`).toBeLessThanOrEqual(1);
    }
  });
  it('ta sama stawka na zleceniu daje w roku mniej niż na etacie, bo urlop jest bezpłatny', () => {
    const etat = policzOferte(oferta({ kwota: 35, za: 'hb' }), { wiek: 'do26', urlop: 26 }, 2027);
    const zlecenie = policzOferte(oferta({ kwota: 35, za: 'hb', umowa: 'zlecenie' }), { wiek: 'do26', urlop: 26 }, 2027);
    expect(zlecenie.brutto).toBeLessThan(etat.brutto);
    expect(zlecenie.brutto / etat.brutto).toBeCloseTo((2008 - 208) / 2008, 4);
  });
});

describe('porównanie ofert: liczby i uwagi', () => {
  it('płaca minimalna 2027 r. na pełnym etacie zgadza się z kalkulatorem brutto–netto', () => {
    expect(godzinyRoku(2027)).toBe(2008);
    const w = policzOferte(oferta({ kwota: 4950 }), K, 2027);
    expect(w.brutto).toBe(4950);
    expect(w.naReke).toBe(naReke(4950, 'praca', 'zwykle'));
    expect(w.uwagi).toEqual([]);
    expect(policzOferte(oferta({ kwota: 4806 }), K, 2026).naReke).toBe(3605.85);
  });
  it('dodatek za noc: na etacie co najmniej ustawowy, na zleceniu tylko z ogłoszenia', () => {
    const ustawowy = dodatekUstawowy(2027);
    expect(ustawowy).toBeGreaterThan(5.8);
    expect(ustawowy).toBeLessThan(6.1);
    // Trzy zmiany: jedna trzecia godzin w nocy.
    expect(policzOferte(oferta({ zmiany: 'trzy' }), K, 2027).dodatekNocny).toBeCloseTo((ustawowy * 2008) / 3 / 12, 1);
    expect(policzOferte(oferta({ zmiany: 'trzy', noc: 2 }), K, 2027)).toMatchObject({ uwagi: ['nocPonizej'] });
    const zl = policzOferte(oferta({ zmiany: 'trzy', umowa: 'zlecenie' }), K, 2027);
    expect(zl.dodatekNocny).toBe(0);
    expect(zl.uwagi).toContain('noc');
  });
  it('poniżej minimum: premia ratuje etat tylko wtedy, gdy jest wypłacona', () => {
    expect(policzOferte(oferta({ kwota: 4500 }), K, 2027).uwagi).toContain('ponizejMinimum');
    expect(policzOferte(oferta({ kwota: 4500, premia: 600 }), K, 2027).uwagi).toEqual(['minimumZPremia', 'premia']);
    expect(policzOferte(oferta({ kwota: 4500, premia: 600, premiaPewna: true }), K, 2027).uwagi).toEqual([]);
    expect(policzOferte(oferta({ kwota: 2475, tydzien: 20 }), K, 2027).uwagi).toEqual([]);
    expect(policzOferte(oferta({ kwota: 32.29, za: 'hb', umowa: 'zlecenie' }), K, 2027).uwagi).toContain('ponizejMinimum');
    expect(policzOferte(oferta({ kwota: 32.3, za: 'hb', umowa: 'zlecenie' }), K, 2027).uwagi).not.toContain('ponizejMinimum');
  });
  it('wysokie kwoty: próg podatkowy i limit ulgi dla młodych', () => {
    expect(policzOferte(oferta({ kwota: 13_000 }), K, 2027).uwagi).toContain('prog');
    expect(policzOferte(oferta({ kwota: 8000 }), { wiek: 'do26', urlop: 20 }, 2027).uwagi).toContain('limitUlgi');
    expect(policzOferte(oferta({ kwota: 8000, umowa: 'zlecenie' }), { wiek: 'student', urlop: 20 }, 2027).uwagi).toEqual(expect.arrayContaining(['student', 'limitUlgi']));
  });
});

describe('porównanie ofert: zdanie z odpowiedzią', () => {
  const N = ['Obecna praca', 'Nowa oferta'] as const;
  const p = (a: [number, number], b: [number, number]) => porownaj({ zostaje: a[0], odDrzwi: a[1] }, { zostaje: b[0], odDrzwi: b[1] }, N);
  it('te same dane to remis, różnica groszowa też', () => {
    const w = policzOferte(oferta(), K, 2027);
    expect(porownaj(w, w, N).glowne).toBe('Wychodzi tyle samo');
    expect(p([4000, 20], [4000.5, 20.01]).glowne).toBe('Wychodzi tyle samo');
  });
  it('ta sama oferta lepsza dwa razy, dwie różne, remis w jednej z liczb', () => {
    expect(p([4000, 20], [4412, 22.1])).toEqual({ glowne: 'Nowa oferta: o 412 zł więcej na miesiąc', dalej: 'Także za godzinę od wyjścia z domu do powrotu wychodzi więcej: o 2,10 zł.' });
    expect(p([4000, 22], [4412, 20.8]).dalej).toBe('Ale za godzinę od wyjścia z domu do powrotu więcej daje druga: Obecna praca, o 1,20 zł.');
    expect(p([4412, 20], [4000, 20]).glowne).toBe('Obecna praca: o 412 zł więcej na miesiąc');
    expect(p([4000, 20], [4000, 21]).glowne).toBe('Nowa oferta: więcej za godzinę');
  });
});

describe('porównanie ofert: przejście z kalendarza brygadowego', () => {
  it('rodzaj zmian z cyklu', () => {
    const t: [string, 8 | 12, Zmiany][] = [['RRRRWPPPPWNNNNWW', 8, 'trzy'], ['RRRRRWWPPPPPWW', 8, 'dwie'], ['RRRRRWW', 8, 'dzien'], ['NNNNNWW', 8, 'n8'], ['DNWW', 12, 'dn12'], ['DDWW', 12, 'd12'], ['NNWW', 12, 'n12']];
    for (const [cykl, dl, zmiany] of t) expect(zmianyZCyklu(cykl, dl), cykl).toBe(zmiany);
  });
});

describe('porównanie ofert: stan w adresie', () => {
  const p = { kandydat: { wiek: 'do26' as const, urlop: 26 as const }, oferty: [oferta({ nazwa: 'Obecna praca', noc: 7.5, premia: 300, premiaPewna: true, dojazd: 20, koszt: 150 }), oferta({ nazwa: 'Żółty magazyn 2', umowa: 'zlecenie', kwota: 38.5, za: 'hn', zmiany: 'dn12', tydzien: 48, przerwa: 30 })] as [Oferta, Oferta] };
  it('zapis i odczyt wracają do tego samego', () => {
    expect(odczytajPorownanie(`#${zapiszPorownanie(p)}`)).toEqual(p);
  });
  it('zły albo złośliwy adres daje null', () => {
    const dobry = zapiszPorownanie(p);
    for (const zly of ['', '#', 'o=zwykle_20', dobry.replace('do26', 'admin'), dobry.replace('_38.5_', '_-38_'), dobry.replace('_38.5_', '_1e9_'), dobry.replace('_dn12_', '_toString_'), dobry.replace('_hn_', '___proto__'), `${dobry}${'x'.repeat(1300)}`, dobry.replace('_48_', '_61_')])
      expect(odczytajPorownanie(zly), zly.slice(0, 80)).toBeNull();
    expect(odczytajPorownanie(dobry.replace('Obecna%20praca', '%3Cimg%20src%3Dx%3E'))!.oferty[0].nazwa).toBe('img src x');
    expect(odczytajPorownanie(dobry.replace('Obecna%20praca', '%E0%A4%A'))!.oferty[0].nazwa).toBe('Obecna praca');
  });
  it('nazwa oferty: do 24 znaków, bez znaków spoza liter, cyfr, kropki i myślnika', () => {
    expect(oczyscNazweOferty('  Magazyn „Zachód” S.A. nr 12, hala B ')).toBe('Magazyn Zachód S.A. nr 1');
  });
  it('zakresy pól: na etacie do 40 godzin na tydzień', () => {
    expect(bladOferty(oferta())).toBeNull();
    expect(bladOferty(oferta({ tydzien: 48 }))).toBe('tydzien');
    expect(bladOferty(oferta({ tydzien: 48, umowa: 'zlecenie' }))).toBeNull();
    expect(bladOferty(oferta({ kwota: Number.NaN }))).toBe('kwota');
    expect(bladOferty(oferta({ kwota: 32, za: 'mb' }))).toBe('kwota');
    expect(bladOferty(oferta({ noc: Number.NaN }))).toBe('noc');
  });
});
