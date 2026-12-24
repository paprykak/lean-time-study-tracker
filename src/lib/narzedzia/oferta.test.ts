import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { zmianyZCyklu } from './brygady';
import { netto } from './netto';
import {
  bladOferty, bruttoZNaReke, coWNajlepszym, dodatekUstawowy, etatAZlecenie, godzinyRoku, kwotaZOgloszenia, naReke, oczyscNazweOferty, odczytajPorownanie, policzOferte, porownaj, roznicaKrotko, zaZKwoty, zapisKwoty, zapiszPorownanie, zdanieNajlepiej, ZMIANY,
  type Kandydat, type Kwoty, type Oferta, type Porownanie, type Umowa, type Wiek, type Za, type Zmiany,
} from './oferta';

const K: Kandydat = { wiek: 'zwykle', urlop: 20 };
const oferta = (x: Partial<Oferta> = {}): Oferta => ({
  nazwa: 'A', umowa: 'praca', od: 5500, do: null, za: 'mb', zmiany: 'dzien', tydzien: 40, noc: null, premia: 0, premiaZa: 'm', premiaPewna: false, inne: 0, dojazd: 0, koszt: 0, kosztZa: 'm', przerwa: 0, ...x,
});
const przyklady = JSON.parse(readFileSync(new URL('../../../raporty/oferta/przyklady.json', import.meta.url), 'utf8')) as {
  rok: number; wiek: Wiek; urlop: 20 | 26; oferta: Omit<Oferta, 'nazwa'>; wynik: Kwoty & { najlepiej: Kwoty | null; dojazdow: number; nocki: number; godzinPozaDomem: number };
}[];
const blisko = (a: Kwoty, b: Kwoty) => {
  for (const k of ['brutto', 'naReke', 'zostaje', 'zaGodzinePracy', 'odDrzwi'] as const) expect(a[k], k).toBeCloseTo(b[k], 2);
};

describe('porównanie ofert: niezależny rachunek w Pythonie (raporty/oferta/rachunek.py)', () => {
  it.each(przyklady.map((p, i) => [i, p] as const))('oferta %i', (_, p) => {
    const w = policzOferte({ nazwa: 'x', ...p.oferta }, { wiek: p.wiek, urlop: p.urlop }, p.rok);
    blisko(w, p.wynik);
    expect(w.najlepiej === null).toBe(p.wynik.najlepiej === null);
    if (w.najlepiej) blisko(w.najlepiej, p.wynik.najlepiej!);
    expect(w.dojazdow).toBeCloseTo(p.wynik.dojazdow, 5);
    expect(w.nocki).toBeCloseTo(p.wynik.nocki, 5);
    expect(w.godzinPozaDomem).toBeCloseTo(p.wynik.godzinPozaDomem, 5);
  });
});

describe('porównanie ofert: własności', () => {
  const umowy: Umowa[] = ['praca', 'zlecenie'];
  const wieki: Wiek[] = ['zwykle', 'do26', 'student'];
  it('wyższa stawka daje wyższy wynik', () => {
    for (const umowa of umowy) for (const wiek of wieki) {
      let poprzedni = 0;
      // Od stawki, przy której etat nie wymaga już wyrównania do płacy minimalnej.
      for (let od = 30; od <= 95; od += 0.5) {
        const w = policzOferte(oferta({ umowa, od, za: 'hb', zmiany: 'trzy' }), { wiek, urlop: 26 }, 2027).naReke;
        expect(w).toBeGreaterThan(poprzedni);
        poprzedni = w;
      }
    }
  });
  it('dłuższy dojazd, droższy bilet i niepłatna przerwa obniżają godzinę od drzwi do drzwi, a nie wypłatę', () => {
    const a = policzOferte(oferta(), K, 2027);
    for (const x of [{ dojazd: 40 }, { koszt: 250 }, { koszt: 12, kosztZa: 'd' as const }, { przerwa: 30 }]) {
      const b = policzOferte(oferta(x), K, 2027);
      expect(b.odDrzwi).toBeLessThan(a.odDrzwi);
      expect(b.naReke).toBe(a.naReke);
    }
  });
  it('przy zmianach 12 h jeździ się rzadziej: koszt za dzień wychodzi niżej', () => {
    const osiem = policzOferte(oferta({ koszt: 20, kosztZa: 'd' }), K, 2027);
    const dwanascie = policzOferte(oferta({ koszt: 20, kosztZa: 'd', zmiany: 'd12' }), K, 2027);
    expect(dwanascie.dojazdow / osiem.dojazdow).toBeCloseTo(8 / 12, 10);
    expect(dwanascie.zostaje).toBeGreaterThan(osiem.zostaje);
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
  it('przelew z nockami wpisany jako „na rękę” daje ten sam wynik co pensja brutto: dodatek za noc nie liczy się drugi raz', () => {
    for (const zmiany of ['trzy', 'n8', 'dn12'] as const) for (const wiek of wieki) {
      const brutto = policzOferte(oferta({ od: 5600, zmiany }), { wiek, urlop: 20 }, 2027);
      const przelew = policzOferte(oferta({ od: brutto.naReke, za: 'mn', zmiany }), { wiek, urlop: 20 }, 2027);
      expect(Math.abs(przelew.naReke - brutto.naReke), `${zmiany} ${wiek}`).toBeLessThanOrEqual(1);
      expect(Math.abs(przelew.podstawa - 5600)).toBeLessThanOrEqual(2);
    }
  });
  it('ta sama stawka na zleceniu daje w roku mniej niż na etacie, bo urlop jest bezpłatny', () => {
    const etat = policzOferte(oferta({ od: 35, za: 'hb' }), { wiek: 'do26', urlop: 26 }, 2027);
    const zlecenie = policzOferte(oferta({ od: 35, za: 'hb', umowa: 'zlecenie' }), { wiek: 'do26', urlop: 26 }, 2027);
    expect(zlecenie.brutto / etat.brutto).toBeCloseTo((2008 - 208) / 2008, 4);
  });
});

describe('porównanie ofert: liczby', () => {
  it('płaca minimalna 2027 r. na pełnym etacie zgadza się z kalkulatorem brutto–netto', () => {
    expect(godzinyRoku(2027)).toBe(2008);
    const w = policzOferte(oferta({ od: 4950 }), K, 2027);
    expect(w).toMatchObject({ brutto: 4950, naReke: naReke(4950, 'praca', 'zwykle'), minimum: 'ok', najlepiej: null });
    expect(policzOferte(oferta({ od: 4806 }), K, 2026).naReke).toBe(3605.85);
  });
  it('dodatek za noc: na etacie co najmniej ustawowy, na zleceniu tylko z ogłoszenia', () => {
    const ustawowy = dodatekUstawowy(2027);
    expect(ustawowy).toBe(5.94);
    expect(policzOferte(oferta({ zmiany: 'trzy' }), K, 2027).dodatekNocny).toBeCloseTo((ustawowy * 2008) / 3 / 12, 1);
    expect(policzOferte(oferta({ zmiany: 'trzy', noc: 2 }), K, 2027).dodatekNocny).toBeCloseTo((ustawowy * 2008) / 3 / 12, 1);
    expect(policzOferte(oferta({ zmiany: 'trzy', noc: 10 }), K, 2027).dodatekNocny).toBeCloseTo((10 * 2008) / 3 / 12, 1);
    expect(policzOferte(oferta({ zmiany: 'trzy', umowa: 'zlecenie' }), K, 2027).dodatekNocny).toBe(0);
  });
  it('„do 38 zł”: pewna jest tylko najniższa stawka, a górna z premią to najlepszy wariant', () => {
    const w = policzOferte(oferta({ umowa: 'zlecenie', za: 'hb', od: null, do: 38, premia: 2, premiaZa: 'h' }), K, 2027);
    expect(w.stawka).toBeCloseTo(32.3, 2);
    expect(w.minimum).toBe('ok');
    const gorna = policzOferte(oferta({ umowa: 'zlecenie', za: 'hb', od: 40 }), K, 2027);
    expect(w.najlepiej!.brutto).toBeCloseTo(gorna.brutto, 1);
    expect(policzOferte(oferta({ od: null, do: 5800 }), K, 2027).brutto).toBe(4950);
    // Górna kwota niższa od minimum: etat i tak musi mieć płacę minimalną, a zlecenia nie zawyżamy.
    expect(policzOferte(oferta({ od: null, do: 4500 }), K, 2027)).toMatchObject({ brutto: 4950, minimum: 'wyrownanie' });
    expect(policzOferte(oferta({ od: null, do: 30, za: 'hb', umowa: 'zlecenie' }), K, 2027)).toMatchObject({ stawka: 30, minimum: 'ponizej' });
  });
  it('etat poniżej płacy minimalnej liczymy z wyrównaniem: premia się do niego wlicza, dodatek za noc nie', () => {
    const w = (x: Partial<Oferta>) => policzOferte(oferta(x), K, 2027);
    expect(w({ od: 4500 })).toMatchObject({ minimum: 'wyrownanie', brutto: 4950 });
    expect(w({ od: 4500, premia: 800 })).toMatchObject({ minimum: 'wyrownanie', brutto: 4950 });
    expect(w({ od: 4500, premia: 800 }).najlepiej!.brutto).toBe(5300);
    expect(w({ od: 4500, premia: 600, premiaPewna: true })).toMatchObject({ minimum: 'ok', brutto: 5100 });
    expect(w({ od: 4500, premia: 300, premiaPewna: true })).toMatchObject({ minimum: 'wyrownanie', brutto: 4950 });
    expect(w({ od: 4500, zmiany: 'n8' }).brutto).toBeCloseTo(4950 + (5.94 * 2008) / 12, 1);
    expect(w({ od: 2475, tydzien: 20 })).toMatchObject({ minimum: 'ok', brutto: 2475 });
    // Obecna praca za płacę minimalną z 2026 r.: w 2027 r. musi być 4950 zł.
    expect(w({ od: 4806 })).toMatchObject({ minimum: 'wyrownanie', brutto: 4950 });
    // Etat z niższą podstawą i biletem za 0 zł nie przegrywa z minimalną z biletem za 100 zł.
    expect(w({ od: 4500, premia: 800 }).zostaje - w({ od: 4950, koszt: 100 }).zostaje).toBeCloseTo(100, 2);
  });
  it('minimum na zleceniu i przy kwocie na rękę', () => {
    const m = (x: Partial<Oferta>, wiek: Wiek = 'zwykle') => policzOferte(oferta(x), { wiek, urlop: 20 }, 2027);
    expect(m({ od: 32.29, za: 'hb', umowa: 'zlecenie' }).minimum).toBe('ponizej');
    expect(m({ od: 32.3, za: 'hb', umowa: 'zlecenie' }).minimum).toBe('ok');
    // 27 zł na rękę: student nie ma składek, więc to 27 zł brutto; po studiach to ok. 33 zł brutto.
    expect(m({ od: 27, za: 'hn', umowa: 'zlecenie' }, 'student')).toMatchObject({ minimum: 'ponizej', stawka: 27 });
    expect(m({ od: 27, za: 'hn', umowa: 'zlecenie' }, 'do26').minimum).toBe('ok');
    expect(m({ od: 27, za: 'hn', umowa: 'zlecenie' }, 'do26').stawka).toBeCloseTo(33.44, 1);
    // 3800 na rękę z nockami: nie wiadomo, czy kwota ma w sobie nocki, więc tylko prosimy o sprawdzenie.
    expect(m({ od: 3800, za: 'mn', zmiany: 'trzy' }).minimum).toBe('sprawdz');
    // „do 34 zł na rękę”: do rozmowy przeliczamy górną kwotę, a nie stawkę minimalną.
    const gora = m({ od: null, do: 34, za: 'hn', umowa: 'zlecenie' });
    expect(gora.stawka).toBeCloseTo(32.3, 2);
    expect(gora.podana.stawka).toBeGreaterThan(40);
  });
  it('zlecenie na rękę z osobnym dodatkiem za noc: dodatek dochodzi do kwoty', () => {
    const z = (noc: number | null) => policzOferte(oferta({ od: 30, za: 'hn', umowa: 'zlecenie', zmiany: 'trzy', noc }), K, 2027).brutto;
    expect(z(6) - z(null)).toBeCloseTo((6 * (2008 - 160)) / 3 / 12, 0);
  });
  it('wysokie kwoty: próg podatkowy i limit ulgi dla młodych', () => {
    const wysoka = policzOferte(oferta({ od: 14_000 }), K, 2027);
    expect(wysoka.prog).toBe(true);
    // Rocznie: 32% zamiast 12% od dochodu ponad 120 000 zł.
    const n = netto({ brutto: 14_000, pit2: true });
    expect(wysoka.naReke).toBeCloseTo(n.netto - ((n.podstawa * 12 - 120_000) * 0.2) / 12, 2);
    expect(policzOferte(oferta({ od: 8000 }), K, 2027).prog).toBe(false);
    expect(policzOferte(oferta({ od: 8000 }), { wiek: 'do26', urlop: 20 }, 2027).limitUlgi).toBe(true);
    expect(policzOferte(oferta({ od: 8000, umowa: 'zlecenie' }), { wiek: 'student', urlop: 20 }, 2027).limitUlgi).toBe(true);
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
  it('ta sama oferta lepsza dwa razy, dwie różne, prawie remis', () => {
    expect(p([4000, 20], [4412, 22.1])).toEqual({ glowne: 'Nowa oferta: o 412 zł więcej na miesiąc', dalej: 'Za godzinę od wyjścia z domu do powrotu też daje więcej: o 2,10 zł.' });
    expect(p([4000, 22], [4412, 20.8]).dalej).toBe('Ale za godzinę od wyjścia z domu do powrotu więcej daje Obecna praca: o 1,20 zł.');
    expect(p([4025, 20], [4000, 18])).toEqual({ glowne: 'Prawie tyle samo na miesiąc', dalej: 'Obecna praca daje o 25 zł więcej. Za godzinę od wyjścia z domu do powrotu więcej daje Obecna praca: o 2,00 zł.' });
    expect(p([4000, 20], [4000, 21]).glowne).toBe('Na miesiąc tyle samo');
  });
  it('krótka różnica do paska na telefonie', () => {
    expect(roznicaKrotko({ zostaje: 4000 }, { zostaje: 4305.4 })).toBe('+305 zł na miesiąc');
    expect(roznicaKrotko({ zostaje: 4305 }, { zostaje: 4000 })).toBe('−305 zł na miesiąc');
    expect(roznicaKrotko({ zostaje: 4000 }, { zostaje: 3238.5 })).toBe('−762 zł na miesiąc');
    expect(zdanieNajlepiej({ zostaje: 4224 }, { zostaje: 4297 }, N, 'górną kwotą')).toBe('Z górną kwotą Nowa oferta daje o 73 zł więcej na miesiąc.');
  });
});

describe('porównanie ofert: kwota wpisana jak w ogłoszeniu', () => {
  const k = (od: number | null, do_: number | null, reka: boolean | null = null, okres: 'h' | 'm' | null = null) => ({ od, do: do_, reka, okres });
  it.each([
    ['38', k(38, null)], ['36,50 zł', k(36.5, null)], ['38 zł/h', k(38, null, null, 'h')], ['6 400–7 100 zł brutto', k(6400, 7100, false)], ['6400-7100', k(6400, 7100)],
    ['od 6400 do 7100 zł', k(6400, 7100)], ['do 38 zł/h', k(null, 38, null, 'h')], ['od 35', k(35, null)], ['5600-5600', k(5600, null)],
    ['6.400–7.100 zł', k(6400, 7100)], ['38 zł brutto/h', k(38, null, false, 'h')], ['38zł/godzinę', k(38, null, null, 'h')], ['6400-7100 zł brutto/mies.', k(6400, 7100, false, 'm')], ['6400 zł/m-c', k(6400, null, null, 'm')],
    ['27 zł na rękę', k(27, null, true)], ['5000 netto miesięcznie', k(5000, null, true, 'm')], ['do 38 zł/h z premią', k(null, 38, null, 'h')], ['38 zł netto za godz.', k(38, null, true, 'h')], ['5200 zł + premia', k(5200, null)], ['32,30 PLN/h', k(32.3, null, null, 'h')], ['34.524', k(34.524, null)], ['12.500 zł', k(12_500, null)],
  ])('„%s”', (t, w) => expect(kwotaZOgloszenia(t)).toEqual(w));
  it.each(['', 'abc', '-1', '38-', '7100-6400', 'do 38-40', '38 40x', '1e5', 'zł', '38 zł lub 40 zł'])('„%s” to błąd', (t) => expect(kwotaZOgloszenia(t)).toBeNull());
  it('dopisek i wielkość kwoty ustawiają, co to za kwota, a reszta zostaje jak wybrano', () => {
    const z = (t: string, wybrane: Za) => zaZKwoty(kwotaZOgloszenia(t)!, wybrane);
    expect(z('27 zł na rękę', 'hb')).toBe('hn');
    expect(z('5000 na rękę', 'mb')).toBe('mn');
    expect(z('6400–7100', 'hb')).toBe('mb');
    expect(z('38', 'mn')).toBe('hn');
    expect(z('38 zł brutto/h', 'mn')).toBe('hb');
    expect(z('5600', 'mn')).toBe('mn');
    expect(z('500', 'hb')).toBe('hb');
    expect(z('950', 'mb')).toBe('mb');
    expect(z('250', 'mb')).toBe('mb');
    expect(z('950', 'hb')).toBe('mb');
  });
  it('zapis wraca do tej samej postaci', () => {
    for (const t of ['38', '36,5', 'do 38', '6400–7100']) expect(zapisKwoty(kwotaZOgloszenia(t)!)).toBe(t);
  });
});

describe('porównanie ofert: etat obok zlecenia i najlepszy wariant', () => {
  const etat = oferta({ zmiany: 'trzy' });
  const zlecenie = oferta({ umowa: 'zlecenie', od: 40, za: 'hb', zmiany: 'trzy' });
  const w = (a: number, b: number) => [{ zostaje: a }, { zostaje: b }] as const;
  it('zdanie o urlopie i nocce tylko wtedy, gdy jest prawdziwe', () => {
    expect(etatAZlecenie([etat, zlecenie], w(4400, 4000))).toBe('Etat płaci za urlop i dodatek za noc, zlecenie nie.');
    expect(etatAZlecenie([oferta(), { ...zlecenie, noc: 8 }], w(4400, 4000))).toBe('Etat płaci za urlop, zlecenie nie.');
    expect(etatAZlecenie([etat, { ...zlecenie, noc: 8 }], w(4400, 4000))).toBe('Etat płaci za urlop, zlecenie nie.');
    expect(etatAZlecenie([zlecenie, etat], w(4400, 4000))).toBe('Zlecenie daje więcej, choć wolne dni są na nim bez pieniędzy.');
    expect(etatAZlecenie([etat, zlecenie], w(4000, 4010))).toBe('');
    expect(etatAZlecenie([etat, etat], w(4400, 4000))).toBe('');
  });
  it('najlepszy wariant nazywa tylko to, co w nim jest', () => {
    expect(coWNajlepszym([etat, oferta({ do: 7100 })])).toBe('górną kwotą');
    expect(coWNajlepszym([etat, oferta({ premia: 300 })])).toBe('premią');
    expect(coWNajlepszym([oferta({ do: 7100 }), oferta({ premia: 300 })])).toBe('górną kwotą i premią');
  });
});

describe('porównanie ofert: przejście z kalendarza brygadowego', () => {
  it('rodzaj zmian z cyklu', () => {
    const t: [string, 8 | 12, Zmiany][] = [['RRRRWPPPPWNNNNWW', 8, 'trzy'], ['RRRRRWWPPPPPWW', 8, 'dwie'], ['RRRRRWW', 8, 'dzien'], ['NNNNNWW', 8, 'n8'], ['DNWW', 12, 'dn12'], ['DDWW', 12, 'd12'], ['NNWW', 12, 'n12']];
    for (const [cykl, dl, zmiany] of t) expect(zmianyZCyklu(cykl, dl), cykl).toBe(zmiany);
  });
});

describe('porównanie ofert: stan w adresie', () => {
  const p: Porownanie = {
    kandydat: { wiek: 'do26', urlop: 26 }, zPraca: true,
    oferty: [
      oferta({ nazwa: 'Obecna praca', noc: 7.5, premia: 300, premiaPewna: true, dojazd: 20, koszt: 8.5, kosztZa: 'd', inne: 120 }),
      oferta({ nazwa: 'Żółty magazyn 2', umowa: 'zlecenie', od: null, do: 38.5, za: 'hn', zmiany: 'dn12', tydzien: 48, premia: 2.5, premiaZa: 'h', przerwa: 30 }),
    ],
  };
  it('zapis i odczyt wracają do tego samego', () => {
    expect(odczytajPorownanie(`#${zapiszPorownanie(p)}`)).toEqual(p);
    const widelki = { ...p, zPraca: false, oferty: [p.oferty[0], oferta({ nazwa: 'B', od: 6400, do: 7100 })] as [Oferta, Oferta] };
    expect(odczytajPorownanie(zapiszPorownanie(widelki))).toEqual(widelki);
  });
  it('zły albo złośliwy adres daje null', () => {
    const dobry = zapiszPorownanie(p);
    expect(dobry).toContain('_~38.5_');
    for (const zly of ['', '#', 'o=zwykle_20_p', dobry.replace('do26', 'admin'), dobry.replace('_~38.5_', '_-38_'), dobry.replace('_~38.5_', '__'), dobry.replace('_~38.5_', '_1e9_'), dobry.replace('_~38.5_', '_40~30_'), dobry.replace('_dn12_', '_toString_'), dobry.replace('_hn_', '___proto__'), `${dobry}${'x'.repeat(1300)}`, dobry.replace('_48_', '_61_')])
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
    expect(bladOferty(oferta({ od: null, do: null }))).toBe('kwota');
    expect(bladOferty(oferta({ od: 32 }))).toBe('kwota');
    expect(bladOferty(oferta({ noc: Number.NaN }))).toBe('noc');
  });
});
