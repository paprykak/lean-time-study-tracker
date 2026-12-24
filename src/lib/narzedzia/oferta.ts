// Porównanie dwóch ofert pracy z hali: ile zostaje na rękę i ile za godzinę od drzwi do drzwi. Projekt i założenia:
// prompty/04-porownaj-oferty.md. Składa gotowe obliczenia: netto z etatu (netto.ts), netto ze zlecenia (zlecenie.ts),
// dodatek nocny (dodatek-nocny.ts) i wymiar czasu pracy (czas-pracy.ts).
//
// Liczymy cały rok, żeby urlop miał cenę:
// - godziny do przepracowania = wymiar roku (art. 130 Kp) razy część etatu; w obu ofertach tyle samo dni wolnych (20 albo 26);
// - etat płaci także za urlop, zlecenie tylko za przepracowane godziny;
// - „na rękę” liczymy od przeciętnej miesięcznej kwoty brutto w roku, z PIT-2; zlecenie jako jedyny tytuł do ubezpieczeń,
//   bez dobrowolnego chorobowego;
// - dodatek za noc: na etacie co najmniej ustawowy (art. 151^8 § 1 Kp), na zleceniu tylko z ogłoszenia; w porze 22:00–6:00
//   jest 8 godzin każdej nocki, także 12-godzinnej od 18:00;
// - premia bez zapisu w umowie albo regulaminie nie wchodzi do głównego wyniku;
// - dojazd w obie strony i niepłatna przerwa (art. 141 Kp) wydłużają czas, ale nie wypłatę.
import { PLACA_MINIMALNA } from '../../data/prawo';
import { wymiarOkresu } from './czas-pracy';
import { doGrosza, tabelaRoku } from './dodatek-nocny';
import { netto } from './netto';
import { nettoZlecenie } from './zlecenie';

export type Umowa = 'praca' | 'zlecenie';
/** Jak podano kwotę: za godzinę albo miesiąc, brutto albo na rękę. */
export type Za = 'hb' | 'mb' | 'hn' | 'mn';
export type Wiek = 'zwykle' | 'do26' | 'student';
export type Zmiany = 'dzien' | 'dwie' | 'trzy' | 'dn12' | 'd12' | 'n8' | 'n12';

export const ZA: Record<Za, string> = { hb: 'zł brutto za godzinę', mb: 'zł brutto na miesiąc', hn: 'zł na rękę za godzinę', mn: 'zł na rękę na miesiąc' };

/** Rodzaje zmian: długość i jaka część zmian to nocki. */
export const ZMIANY: Record<Zmiany, { nazwa: string; dlugosc: 8 | 12; nocki: number }> = {
  dzien: { nazwa: 'jedna zmiana w dzień, 8 h', dlugosc: 8, nocki: 0 },
  dwie: { nazwa: 'rano i popołudnie, 8 h', dlugosc: 8, nocki: 0 },
  trzy: { nazwa: 'trzy zmiany albo brygady, 8 h', dlugosc: 8, nocki: 1 / 3 },
  dn12: { nazwa: 'dniówki i nocki, 12 h', dlugosc: 12, nocki: 1 / 2 },
  d12: { nazwa: 'same dniówki, 12 h', dlugosc: 12, nocki: 0 },
  n8: { nazwa: 'same nocki, 8 h', dlugosc: 8, nocki: 1 },
  n12: { nazwa: 'same nocki, 12 h', dlugosc: 12, nocki: 1 },
};
const GODZIN_NOCNYCH_W_NOCCE = 8;

export interface Oferta {
  nazwa: string;
  umowa: Umowa;
  kwota: number;
  za: Za;
  zmiany: Zmiany;
  /** Godziny na tydzień: 40 to pełny etat. */
  tydzien: number;
  /** Dodatek za godzinę w nocy z ogłoszenia (zł brutto); null: nie podano. */
  noc: number | null;
  /** Premia miesięczna brutto. */
  premia: number;
  /** Premia zapisana w umowie albo regulaminie. */
  premiaPewna: boolean;
  /** Dojazd w jedną stronę (min) i koszt na miesiąc (zł). */
  dojazd: number;
  koszt: number;
  /** Niepłatna przerwa w czasie zmiany (min). */
  przerwa: number;
}
export interface Kandydat {
  wiek: Wiek;
  urlop: 20 | 26;
}

/** Rodzaj zmian z cyklu kalendarza brygadowego (brygady.ts), do przejścia z kalendarza do porównania ofert. */
export function zmianyZCyklu(cykl: string, dlugosc: 8 | 12): Zmiany {
  const noc = cykl.includes('N');
  const dzien = /[RPD]/.test(cykl);
  if (dlugosc === 12) return noc && dzien ? 'dn12' : noc ? 'n12' : 'd12';
  return noc && dzien ? 'trzy' : noc ? 'n8' : cykl.includes('P') ? 'dwie' : 'dzien';
}

/** Kwoty na miesiąc, dla których model jest wiarygodny (od kwoty bliskiej zera do znacznie powyżej progu podatkowego). */
export const MAKS_MIESIECZNIE = 60_000;

/** Na rękę z miesięcznej kwoty brutto, dla umowy i wieku. */
export function naReke(brutto: number, umowa: Umowa, wiek: Wiek): number {
  if (!(brutto > 0)) return 0;
  if (umowa === 'praca') return netto({ brutto, pit2: true, ulgaMlodych: wiek !== 'zwykle' }).netto;
  return nettoZlecenie({ brutto, status: wiek === 'student' ? 'student' : 'jedyne', pit2: true, ulgaMlodych: wiek === 'do26' }).netto;
}

/**
 * Miesięczna kwota brutto, która daje podane „na rękę”. Zaliczkę na podatek zaokrągla się do złotych, więc „na rękę” rośnie
 * schodkami, a na granicy schodka spada najwyżej o złotówkę: wynik trafia w cel z dokładnością do złotówki.
 */
export function bruttoZNaReke(cel: number, umowa: Umowa, wiek: Wiek): number {
  if (!(cel > 0)) return 0;
  let a = Math.floor(cel * 100);
  let b = Math.ceil(cel * 250) + 100_000;
  while (a < b) {
    const s = Math.floor((a + b) / 2);
    if (naReke(s / 100, umowa, wiek) >= cel) b = s;
    else a = s + 1;
  }
  return a / 100;
}

export interface WynikOferty {
  /** Przeciętna miesięczna kwota brutto w roku: podstawa, dodatek za noc, pewna premia. */
  brutto: number;
  podstawa: number;
  dodatekNocny: number;
  /** Stawka brutto za godzinę samej podstawy. */
  stawka: number;
  naReke: number;
  /** Na rękę z premią, której nikt nie gwarantuje; null, gdy jej nie ma. */
  naRekeZPremia: number | null;
  /** Na rękę na miesiąc po odjęciu kosztu dojazdów. */
  zostaje: number;
  zaGodzinePracy: number;
  odDrzwi: number;
  /** Godziny poza domem i nocki, przeciętnie na miesiąc. */
  godzinPozaDomem: number;
  godzinPracy: number;
  nocki: number;
  uwagi: Uwaga[];
}
export type Uwaga = 'ponizejMinimum' | 'minimumZPremia' | 'premia' | 'zlecenie' | 'student' | 'noc' | 'nocPonizej' | 'przerwa' | 'prog' | 'limitUlgi';

export const godzinyRoku = (rok: number) => wymiarOkresu(rok, 1, 12).godziny;
/** Przeciętny ustawowy dodatek za godzinę w nocy w roku (co miesiąc jest trochę inny). */
export const dodatekUstawowy = (rok: number) => doGrosza(tabelaRoku(rok).reduce((s, x) => s + x.zaGodzine, 0) / 12);

export function policzOferte(o: Oferta, k: Kandydat, rok: number): WynikOferty {
  const etat = o.tydzien / 40;
  const zm = ZMIANY[o.zmiany];
  const wszystkie = godzinyRoku(rok) * etat;
  const przepracowane = (godzinyRoku(rok) - k.urlop * 8) * etat;
  const platne = o.umowa === 'praca' ? wszystkie : przepracowane;

  // Kwota z ogłoszenia jako stawka brutto za godzinę. Miesiąc z ogłoszenia to przeciętny miesiąc pełnej pracy.
  const godzinMiesiac = wszystkie / 12;
  const miesieczna = o.za === 'hb' || o.za === 'hn' ? o.kwota * godzinMiesiac : o.kwota;
  const bruttoMiesiac = o.za === 'hn' || o.za === 'mn' ? bruttoZNaReke(miesieczna, o.umowa, k.wiek) : miesieczna;
  const stawka = bruttoMiesiac / godzinMiesiac;

  const ustawowy = dodatekUstawowy(rok);
  const nocZaGodzine = o.umowa === 'praca' ? Math.max(ustawowy, o.noc ?? 0) : (o.noc ?? 0);
  const udzialNocy = (zm.nocki * GODZIN_NOCNYCH_W_NOCCE) / zm.dlugosc;

  const podstawa = (stawka * platne) / 12;
  const dodatek = (nocZaGodzine * platne * udzialNocy) / 12;
  const brutto = doGrosza(podstawa + dodatek + (o.premiaPewna ? o.premia : 0));
  const reka = naReke(brutto, o.umowa, k.wiek);
  const zPremia = o.premia > 0 && !o.premiaPewna ? naReke(doGrosza(brutto + o.premia), o.umowa, k.wiek) : null;

  const zmianRok = przepracowane / zm.dlugosc;
  const poza = przepracowane + (zmianRok * (2 * o.dojazd + o.przerwa)) / 60;

  const uwagi: Uwaga[] = [];
  const minimum = PLACA_MINIMALNA[rok];
  if (o.umowa === 'praca') {
    // Do płacy minimalnej wlicza się premię, ale nie dodatek za noc (art. 6 ust. 5 ustawy o minimalnym wynagrodzeniu).
    const prog = minimum.miesiecznie * Math.min(1, etat);
    const pewne = bruttoMiesiac + (o.premiaPewna ? o.premia : 0);
    if (doGrosza(pewne) < prog) uwagi.push(doGrosza(bruttoMiesiac + o.premia) >= prog ? 'minimumZPremia' : 'ponizejMinimum');
  } else if (doGrosza(stawka) < minimum.stawkaGodzinowa) uwagi.push('ponizejMinimum');
  if (o.premia > 0 && !o.premiaPewna) uwagi.push('premia');
  if (o.umowa === 'zlecenie') uwagi.push(k.wiek === 'student' ? 'student' : 'zlecenie');
  if (zm.nocki > 0) {
    if (o.umowa === 'praca' && o.noc !== null && o.noc < ustawowy) uwagi.push('nocPonizej');
    else if (o.noc === null) uwagi.push('noc');
  }
  if (o.przerwa > 0) uwagi.push('przerwa');
  if (o.umowa === 'praca') {
    const n = netto({ brutto, pit2: true, ulgaMlodych: k.wiek !== 'zwykle' });
    if (n.progPrzekroczony) uwagi.push('prog');
    if (n.limitUlgiPrzekroczony) uwagi.push('limitUlgi');
  } else if (k.wiek !== 'zwykle' && brutto * 12 > 85_528) uwagi.push('limitUlgi');
  else if (nettoZlecenie({ brutto, status: 'jedyne', pit2: true }).podstawa * 12 > 120_000 && k.wiek === 'zwykle') uwagi.push('prog');

  return {
    brutto,
    podstawa: doGrosza(podstawa),
    dodatekNocny: doGrosza(dodatek),
    stawka: doGrosza(stawka),
    naReke: reka,
    naRekeZPremia: zPremia,
    zostaje: doGrosza(reka - o.koszt),
    zaGodzinePracy: doGrosza((reka * 12) / przepracowane),
    odDrzwi: doGrosza(((reka - o.koszt) * 12) / poza),
    godzinPozaDomem: poza / 12,
    godzinPracy: przepracowane / 12,
    nocki: (zmianRok * zm.nocki) / 12,
    uwagi,
  };
}

// --- Zdanie z odpowiedzią ------------------------------------------------------------------------------------------------

const naKwote = (x: number) => `${Math.round(x).toLocaleString('pl-PL')} zł`;
const naGodzine = (x: number) => `${x.toLocaleString('pl-PL', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} zł`;

/**
 * Która oferta daje więcej: miesięcznie na rękę po odjęciu dojazdów i za godzinę od drzwi do drzwi. Różnicę do złotówki na
 * miesiąc i do grosza na godzinę uznajemy za remis.
 */
export function porownaj(a: Pick<WynikOferty, 'zostaje' | 'odDrzwi'>, b: Pick<WynikOferty, 'zostaje' | 'odDrzwi'>, nazwy: readonly [string, string]): { glowne: string; dalej: string } {
  const miesiac = b.zostaje - a.zostaje;
  const godzina = doGrosza(b.odDrzwi - a.odDrzwi);
  const m = Math.abs(miesiac) < 1 ? 0 : Math.sign(miesiac);
  const g = Math.abs(godzina) < 0.02 ? 0 : Math.sign(godzina);
  const kto = (znak: number) => (znak > 0 ? nazwy[1] : nazwy[0]);
  const ileM = naKwote(Math.abs(miesiac));
  const ileG = naGodzine(Math.abs(godzina));
  if (!m && !g) return { glowne: 'Wychodzi tyle samo', dalej: 'Obie oferty dają tyle samo na miesiąc i za godzinę Twojego czasu.' };
  if (!m) return { glowne: `${kto(g)}: więcej za godzinę`, dalej: `Na miesiąc zostaje tyle samo, ale za godzinę od wyjścia z domu do powrotu wychodzi o ${ileG} więcej.` };
  if (!g) return { glowne: `${kto(m)}: o ${ileM} więcej na miesiąc`, dalej: 'Za godzinę od wyjścia z domu do powrotu obie dają tyle samo.' };
  if (m === g) return { glowne: `${kto(m)}: o ${ileM} więcej na miesiąc`, dalej: `Także za godzinę od wyjścia z domu do powrotu wychodzi więcej: o ${ileG}.` };
  return { glowne: `${kto(m)}: o ${ileM} więcej na miesiąc`, dalej: `Ale za godzinę od wyjścia z domu do powrotu więcej daje druga: ${kto(g)}, o ${ileG}.` };
}

// --- Porównanie w adresie strony (po „#”, więc przeglądarka nie wysyła go do serwera) --------------------------------------
//   o=zwykle_26&a=Obecna%20praca_p_5600_mb_trzy_40_-_0_0_20_150_0&b=…
//   pola oferty: nazwa, umowa (p, z), kwota, za co, zmiany, godziny na tydzień, dodatek za noc (- = nie podano), premia, pewna (1/0),
//   dojazd w minutach, koszt dojazdu, niepłatna przerwa
// Adres jest obcym wejściem: każde pole ma ścisły wzorzec i zakres, a zły zapis daje null.

export const MAKS_NAZWA_OFERTY = 24;
export const oczyscNazweOferty = (t: string) => [...t.normalize('NFC').replace(/[^\p{L}\p{N} .-]/gu, ' ').replace(/\s+/g, ' ').trim()].slice(0, MAKS_NAZWA_OFERTY).join('').trim();

/** Zakresy pól (włącznie). Na etacie najwyżej 40 godzin na tydzień: nadgodziny mają osobne zasady i kalkulator. */
export const ZAKRESY = { godzinowa: [1, 1000], miesieczna: [100, MAKS_MIESIECZNIE], tydzienPraca: [1, 40], tydzienZlecenie: [1, 60], noc: [0, 500], premia: [0, 20_000], dojazd: [0, 240], koszt: [0, 5000], przerwa: [0, 240] } as const;
const wZakresie = (x: number, [a, b]: readonly [number, number]) => Number.isFinite(x) && x >= a && x <= b;

export type BladOferty = 'kwota' | 'tydzien' | 'noc' | 'premia' | 'dojazd' | 'koszt' | 'przerwa';
export function bladOferty(o: Oferta): BladOferty | null {
  if (!wZakresie(o.kwota, o.za === 'hb' || o.za === 'hn' ? ZAKRESY.godzinowa : ZAKRESY.miesieczna)) return 'kwota';
  if (!wZakresie(o.dojazd, ZAKRESY.dojazd)) return 'dojazd';
  if (!wZakresie(o.koszt, ZAKRESY.koszt)) return 'koszt';
  if (o.noc !== null && !wZakresie(o.noc, ZAKRESY.noc)) return 'noc';
  if (!wZakresie(o.premia, ZAKRESY.premia)) return 'premia';
  if (!wZakresie(o.przerwa, ZAKRESY.przerwa)) return 'przerwa';
  if (!wZakresie(o.tydzien, o.umowa === 'praca' ? ZAKRESY.tydzienPraca : ZAKRESY.tydzienZlecenie)) return 'tydzien';
  return null;
}

export interface Porownanie {
  kandydat: Kandydat;
  oferty: [Oferta, Oferta];
}
const pole = (o: Oferta) =>
  [encodeURIComponent(oczyscNazweOferty(o.nazwa)), o.umowa === 'praca' ? 'p' : 'z', o.kwota, o.za, o.zmiany, o.tydzien, o.noc ?? '-', o.premia, o.premiaPewna ? 1 : 0, o.dojazd, o.koszt, o.przerwa].join('_');
export const zapiszPorownanie = (p: Porownanie) => `o=${p.kandydat.wiek}_${p.kandydat.urlop}&a=${pole(p.oferty[0])}&b=${pole(p.oferty[1])}`;

function odczytajOferte(t: string | undefined, domyslna: string): Oferta | null {
  const c = (t ?? '').split('_');
  if (c.length !== 12) return null;
  const liczba = (x: string) => (/^\d{1,6}(?:\.\d{1,2})?$/.test(x) ? Number(x) : Number.NaN);
  let nazwa = '';
  try {
    nazwa = oczyscNazweOferty(decodeURIComponent(c[0]));
  } catch {
    /* zły zapis procentowy: nazwa domyślna */
  }
  if ((c[1] !== 'p' && c[1] !== 'z') || !Object.hasOwn(ZA, c[3]) || !Object.hasOwn(ZMIANY, c[4]) || !/^[01]$/.test(c[8])) return null;
  const o: Oferta = {
    nazwa: nazwa || domyslna, umowa: c[1] === 'p' ? 'praca' : 'zlecenie', kwota: liczba(c[2]), za: c[3] as Za, zmiany: c[4] as Zmiany, tydzien: liczba(c[5]),
    noc: c[6] === '-' ? null : liczba(c[6]), premia: liczba(c[7]), premiaPewna: c[8] === '1', dojazd: liczba(c[9]), koszt: liczba(c[10]), przerwa: liczba(c[11]),
  };
  return bladOferty(o) ? null : o;
}

export const NAZWY_DOMYSLNE = ['Obecna praca', 'Nowa oferta'] as const;
export function odczytajPorownanie(hash: string): Porownanie | null {
  const tekst = hash.replace(/^#/, '');
  if (!tekst || tekst.length > 1200) return null;
  const p = new Map(tekst.split('&').map((x) => [x.slice(0, x.indexOf('=')), x.slice(x.indexOf('=') + 1)] as [string, string]));
  const k = /^(zwykle|do26|student)_(20|26)$/.exec(p.get('o') ?? '');
  const a = odczytajOferte(p.get('a'), NAZWY_DOMYSLNE[0]);
  const b = odczytajOferte(p.get('b'), NAZWY_DOMYSLNE[1]);
  return k && a && b ? { kandydat: { wiek: k[1] as Wiek, urlop: Number(k[2]) as 20 | 26 }, oferty: [a, b] } : null;
}
