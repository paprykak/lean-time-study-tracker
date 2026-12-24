// Kalendarz brygadowy: cykle zmian (4 i 5 brygad po 8 h, 12 h, tygodniami, własny), kalendarz osoby i całej brygady,
// podsumowania i zapis stanu w adresie strony. Projekt: prompty/03-grafik-brygady.md.
//
// Cykle: gotowe systemy używane w polskich zakładach (lista z opisu najpopularniejszej polskiej aplikacji
// „Harmonogram pracy” w Google Play i z grafiku 12 h grafena.pl, odczyt 2026-12-24) plus zmiany tygodniami i cykl własny.
// Litery: R rano (1. zmiana), P popołudnie (2.), N noc (3. albo nocna 12 h), D dzień 12 h, W wolne.
//
// Zasady liczenia (opisane na stronie):
// - zmianę przypisujemy do dnia, w którym się zaczyna, także nocną;
// - godziny drugiej i trzeciej zmiany wynikają z początku pierwszej (co 8 albo co 12 godzin);
// - praca w niedzielę i święto: zmiana, która zaczyna się w tym dniu. Przy pierwszej zmianie o 6:00 to dokładnie doba
//   z art. 151^9 § 2 Kp (od 6:00 do 6:00); przy innych godzinach pracodawca zwykle ustala inny początek tej doby;
// - godziny nocne liczymy dla pory nocnej 22:00–6:00 (art. 151^7 § 1 Kp: 8 godzin między 21:00 a 7:00);
// - wolny weekend: ani w sobotę, ani w niedzielę nie zaczyna się zmiana;
// - przy pracy tygodniami od poniedziałku do piątku święta są wolne (zakład nie pracuje w ruchu ciągłym); w systemach
//   brygadowych praca idzie także w święta, więc kalendarz zostawia zmianę z cyklu;
// - wymiar czasu pracy w roku: art. 130 Kp (czas-pracy.ts). Kwoty z paska nie liczymy: zależy od okresu rozliczeniowego,
//   premii i nieobecności.
import { minutyNocneZmiany, swieta, wymiarOkresu } from './czas-pracy';
import { dodajDni, dniMiedzy, poprawnaData } from './terminy';

/** Zmiana z cyklu albo wolne. */
export type Kod = 'R' | 'P' | 'N' | 'D' | 'W';
/** Dzień w kalendarzu osoby: także urlop i L4 wpisane ręcznie. */
export type KodDnia = Kod | 'U' | 'L';
export type Dlugosc = 8 | 12;
export type Grupa = '4x8' | '5x8' | '12h' | 'tyg' | 'wlasny';

export const GRUPY: Record<Grupa, string> = {
  '4x8': '4 brygady, 8 h',
  '5x8': '5 brygad, 8 h',
  '12h': 'Zmiany 12 h',
  tyg: 'Tygodniami',
  wlasny: 'Własny cykl',
};

export interface System {
  id: string;
  grupa: Grupa;
  /** Opis słowami, np. „4 rano, 1 wolne, 4 popołudnia…”. */
  opis: string;
  cykl: string;
  dlugosc: Dlugosc;
  /** Ile brygad i o ile dni cyklu różnią się kolejne. */
  brygady: number;
  przesuniecie: number;
  /** Cykl zaczyna się w poniedziałek, weekendy i święta wolne. */
  tygodniami?: boolean;
}

const s = (id: string, grupa: Grupa, cykl: string, opis: string, brygady: number, przesuniecie: number, dlugosc: Dlugosc = 8, tygodniami = false): System => ({
  id, grupa, cykl: cykl.replace(/ /g, ''), opis, dlugosc, brygady, przesuniecie, ...(tygodniami ? { tygodniami } : {}),
});

export const SYSTEMY: readonly System[] = [
  s('4a', '4x8', 'RRRR W PPPP W NNNN WW', '4 rano, 4 popołudnia, 4 noce', 4, 4),
  s('4b', '4x8', 'NNNN WW PPPP W RRRR W', '4 noce, 4 popołudnia, 4 rano; 2 wolne po nocach', 4, 4),
  s('4c', '4x8', 'NNNN W PPPP W RRRR WW', '4 noce, 4 popołudnia, 4 rano; 2 wolne po rannych', 4, 4),
  s('4d', '4x8', 'RRRR W NNNN W PPPP WW', '4 rano, 4 noce, 4 popołudnia', 4, 4),
  s('4e', '4x8', 'RR PP NN WW', '2 rano, 2 popołudnia, 2 noce, 2 wolne', 4, 2),
  s('4f', '4x8', 'RRPPNNN WW RRPPPNN WW RRRPPNN WWW', '7 zmian z rzędu, 2 lub 3 wolne (cykl 28 dni)', 4, 7),
  s('4g', '4x8', 'RRRRRR WW PPPPPP WW NNNNNN WW', '6 rano, 6 popołudni, 6 nocy, po 2 wolne', 4, 6),
  s('5a', '5x8', 'RR PP NN WWWW', '2 rano, 2 popołudnia, 2 noce, 4 wolne', 5, 2),
  s('12a', '12h', 'D N WW', 'dzień, noc, 2 wolne', 4, 1, 12),
  s('12b', '12h', 'DD NN WWWW', '2 dni, 2 noce, 4 wolne', 4, 2, 12),
  s('t3', 'tyg', 'RRRRRWW PPPPPWW NNNNNWW', 'tydzień rano, tydzień popołudnie, tydzień noc', 3, 7, 8, true),
  s('t3w', 'tyg', 'NNNNNWW PPPPPWW RRRRRWW', 'tydzień noc, tydzień popołudnie, tydzień rano', 3, 7, 8, true),
  s('t2', 'tyg', 'RRRRRWW PPPPPWW', 'tydzień rano, tydzień popołudnie', 2, 7, 8, true),
];

/** Najdłuższy własny cykl (8 tygodni) i dozwolone litery. */
export const MAKS_CYKL = 56;
const LITERY: Record<Dlugosc, RegExp> = { 8: /^[RPNW]+$/, 12: /^[DNW]+$/ };

/** Własny cykl: jedna osoba, bez podziału na brygady. Null, gdy zapis jest zły albo nie ma w nim zmiany. */
export function wlasnySystem(cykl: string, dlugosc: Dlugosc): System | null {
  const c = cykl.toUpperCase().replace(/[^A-Z]/g, '');
  if (c.length < 2 || c.length > MAKS_CYKL || !LITERY[dlugosc].test(c) || !/[^W]/.test(c)) return null;
  return { id: `x${dlugosc}-${c}`, grupa: 'wlasny', opis: 'własny cykl', cykl: c, dlugosc, brygady: 1, przesuniecie: 0 };
}

export function systemZId(id: string): System | null {
  const gotowy = SYSTEMY.find((x) => x.id === id);
  if (gotowy) return gotowy;
  const m = /^x(8|12)-([RPNDW]{2,56})$/.exec(id);
  return m ? wlasnySystem(m[2], Number(m[1]) as Dlugosc) : null;
}

const mod = (a: number, b: number) => ((a % b) + b) % b;

/** Dzień cyklu (od 0) w danym dniu; `start` to dowolny dzień, w którym cykl brygady był na pozycji 0. */
export const dzienCyklu = (sys: System, start: string, data: string) => mod(dniMiedzy(start, data), sys.cykl.length);
/** Początek cyklu, gdy w danym dniu brygada jest na pozycji `poz`. */
export const startZPozycji = (sys: System, data: string, poz: number) => dodajDni(data, -mod(poz, sys.cykl.length));
/** Początek cyklu brygady o numerze `nr` (0 = pierwsza): kolejna jest w cyklu dalej o `przesuniecie` dni. */
export const startBrygady = (sys: System, start: string, nr: number) => dodajDni(start, -nr * sys.przesuniecie);

const swietaRoku = new Map<number, Map<string, string>>();
/** Nazwa święta wolnego od pracy albo undefined. */
export function swieto(data: string): string | undefined {
  const rok = Number(data.slice(0, 4));
  if (!swietaRoku.has(rok)) swietaRoku.set(rok, new Map(swieta(rok).map((x) => [x.data, x.nazwa])));
  return swietaRoku.get(rok)!.get(data);
}

/** Zmiana z cyklu w danym dniu (bez ręcznych poprawek osoby). */
export function kodZCyklu(sys: System, start: string, data: string): Kod {
  if (sys.tygodniami && swieto(data)) return 'W';
  return sys.cykl[dzienCyklu(sys, start, data)] as Kod;
}

/** Ręczne poprawki osoby: data → co ma w tym dniu naprawdę. */
export type Zmienione = ReadonlyMap<string, KodDnia>;
export const kodDnia = (sys: System, start: string, data: string, zmienione?: Zmienione): KodDnia => zmienione?.get(data) ?? kodZCyklu(sys, start, data);
export const pracuje = (k: KodDnia): k is 'R' | 'P' | 'N' | 'D' => k === 'R' || k === 'P' || k === 'N' || k === 'D';

/** Pozycje cyklu, które pasują do dnia: przy pracy tygodniami tylko te z właściwym dniem tygodnia. */
export function pozycjeDnia(sys: System, data: string): number[] {
  const wszystkie = [...sys.cykl].map((_, i) => i);
  if (!sys.tygodniami) return wszystkie;
  const odPoniedzialku = mod(new Date(`${data}T00:00:00Z`).getUTCDay() - 1, 7);
  return wszystkie.filter((i) => i % 7 === odPoniedzialku);
}

export const NAZWY: Record<KodDnia, string> = { R: 'rano', P: 'popołudnie', N: 'noc', D: 'dzień', W: 'wolne', U: 'urlop', L: 'L4' };

/** Opis miejsca w cyklu: „noc, 3. z 4”, „wolne, 1. z 2”, a dla pracy tygodniami „tydzień: noc”. */
export function opisPozycji(sys: System, poz: number): string {
  const c = sys.cykl;
  if (sys.tygodniami) {
    const tydzien = Math.floor(poz / 7) * 7;
    return `tydzień: ${NAZWY[c[tydzien] as Kod]}`;
  }
  const kod = c[poz];
  if (![...c].some((x) => x !== kod)) return NAZWY[kod as Kod];
  let a = 0;
  while (c[mod(poz - a - 1, c.length)] === kod) a++;
  let b = 0;
  while (c[mod(poz + b + 1, c.length)] === kod) b++;
  return a + b === 0 ? NAZWY[kod as Kod] : `${NAZWY[kod as Kod]}, ${a + 1}. z ${a + b + 1}`;
}

/** Początek i koniec zmiany w minutach od północy dnia, w którym się zaczyna (koniec może przekroczyć 1440). */
export function godzinyZmiany(kod: KodDnia, sys: Pick<System, 'dlugosc'>, pierwsza: number): { od: number; do: number } | null {
  const nr = sys.dlugosc === 12 ? { D: 0, N: 1 }[kod as 'D' | 'N'] : { R: 0, P: 1, N: 2 }[kod as 'R' | 'P' | 'N'];
  if (nr === undefined) return null;
  const od = pierwsza + nr * sys.dlugosc * 60;
  return { od, do: od + sys.dlugosc * 60 };
}
export const zegar = (min: number) => `${Math.floor(mod(min, 1440) / 60)}:${String(mod(min, 60)).padStart(2, '0')}`;

/** Najpóźniejszy początek pierwszej zmiany: pierwsza zmiana ma się zaczynać przed południem. */
export const PIERWSZA_MAKS = 11 * 60 + 59;
export const PIERWSZA_DOMYSLNA = 6 * 60;
/** Początek pory nocnej do podsumowań. */
const PORA_OD = 22 * 60;

export interface Podsumowanie {
  zmiany: number;
  godziny: number;
  nocki: number;
  /** Godziny w porze nocnej 22:00–6:00. */
  godzinyNocne: number;
  niedziele: number;
  swieta: number;
  wolneWeekendy: number;
  urlop: number;
  l4: number;
}

export interface Osoba {
  sys: System;
  /** Początek cyklu tej osoby (jej brygady). */
  start: string;
  pierwsza: number;
  zmienione?: Zmienione;
}

const dniZakresu = (od: string, doDnia: string) => Array.from({ length: Math.max(0, dniMiedzy(od, doDnia) + 1) }, (_, i) => dodajDni(od, i));
const dzienTygodnia = (d: string) => new Date(`${d}T00:00:00Z`).getUTCDay();

export function podsumuj(o: Osoba, od: string, doDnia: string): Podsumowanie {
  const w: Podsumowanie = { zmiany: 0, godziny: 0, nocki: 0, godzinyNocne: 0, niedziele: 0, swieta: 0, wolneWeekendy: 0, urlop: 0, l4: 0 };
  let minNocne = 0;
  const kod = (d: string) => kodDnia(o.sys, o.start, d, o.zmienione);
  for (const d of dniZakresu(od, doDnia)) {
    const k = kod(d);
    const dt = dzienTygodnia(d);
    if (k === 'U') w.urlop++;
    if (k === 'L') w.l4++;
    // Weekend liczymy w miesiącu, w którym wypada sobota.
    if (dt === 6 && !pracuje(k) && !pracuje(kod(dodajDni(d, 1)))) w.wolneWeekendy++;
    const g = godzinyZmiany(k, o.sys, o.pierwsza);
    if (!g) continue;
    w.zmiany++;
    w.godziny += o.sys.dlugosc;
    if (k === 'N') w.nocki++;
    minNocne += minutyNocneZmiany(mod(g.od, 1440), mod(g.do, 1440), PORA_OD);
    if (dt === 0) w.niedziele++;
    if (swieto(d)) w.swieta++;
  }
  w.godzinyNocne = Math.round((minNocne / 60) * 100) / 100;
  return w;
}

export const koniecMiesiaca = (rok: number, m: number) => new Date(Date.UTC(rok, m, 0)).toISOString().slice(0, 10);
export const poczatekMiesiaca = (rok: number, m: number) => `${rok}-${String(m).padStart(2, '0')}-01`;

export const podsumujMiesiac = (o: Osoba, rok: number, m: number) => podsumuj(o, poczatekMiesiaca(rok, m), koniecMiesiaca(rok, m));
export const podsumujRok = (o: Osoba, rok: number) => podsumuj(o, `${rok}-01-01`, `${rok}-12-31`);

/** Godziny samego cyklu w roku (bez ręcznych poprawek) a wymiar czasu pracy na pełnym etacie. */
export function cyklAWymiar(sys: System, start: string, rok: number) {
  const godziny = podsumujRok({ sys, start, pierwsza: PIERWSZA_DOMYSLNA }, rok).godziny;
  const wymiar = wymiarOkresu(rok, 1, 12).godziny;
  return { godziny, wymiar, roznica: godziny - wymiar };
}
/** Przeciętna liczba godzin na tydzień w cyklu. */
export const godzinTygodniowo = (sys: System) => (([...sys.cykl].filter((k) => k !== 'W').length * sys.dlugosc) / sys.cykl.length) * 7;

export interface NajblizszeWolne {
  od: string;
  do: string;
  dni: number;
}
/** Najbliższy ciąg dni bez zmiany, licząc od danego dnia (włącznie). Null, gdy w ciągu roku nie ma wolnego. */
export function najblizszeWolne(o: Osoba, od: string): NajblizszeWolne | null {
  const kod = (d: string) => kodDnia(o.sys, o.start, d, o.zmienione);
  for (let i = 0; i < 366; i++) {
    const a = dodajDni(od, i);
    if (pracuje(kod(a))) continue;
    let b = a;
    let dni = 1;
    while (dni < 366 && !pracuje(kod(dodajDni(b, 1)))) {
      b = dodajDni(b, 1);
      dni++;
    }
    return { od: a, do: b, dni };
  }
  return null;
}

/** Święta w roku i co osoba ma w tym dniu. */
export const swietaOsoby = (o: Osoba, rok: number) => swieta(rok).map((x) => ({ ...x, kod: kodDnia(o.sys, o.start, x.data, o.zmienione) }));

// ---------------------------------------------------------------------------------------------------------------------
// Stan w adresie strony (po „#”, więc przeglądarka nie wysyła go do serwera): zakładka, link i kod QR to ten sam kalendarz.
//   s=4a            system albo x8-RRRRWPPPPW (własny)
//   d=2026-12-21    początek cyklu pierwszej brygady
//   i=1             moja brygada (numer od 0)
//   n=A.B.C.D       nazwy brygad
//   g=0600          początek pierwszej zmiany
//   r=2027          rok w kalendarzu
//   z=261224W.270103U   moje zmienione dni (tylko w linku osobistym)
//   b=1             link dla brygady: odbiorca wybiera swoją brygadę
// Adres jest obcym wejściem: każde pole ma ścisły wzorzec, a zły zapis daje null (strona pokazuje zwykły początek).

export interface Stan {
  sys: System;
  /** Początek cyklu pierwszej brygady (numer 0). */
  start: string;
  /** Moja brygada: 0…brygady − 1. */
  moja: number;
  nazwy: string[];
  pierwsza: number;
  rok: number;
  zmienione: Map<string, KodDnia>;
  /** Link dla brygady: jeszcze bez wyboru brygady. */
  dlaBrygady: boolean;
}

export const MAKS_NAZWA = 12;
export const MAKS_ZMIENIONYCH = 200;
export const ROK_OD = 2024;
export const ROK_DO = 2035;
const domyslneNazwy = (n: number) => Array.from({ length: n }, (_, i) => String.fromCharCode(65 + i));
export const nazwyBrygad = (sys: System) => domyslneNazwy(sys.brygady);
/** Nazwa brygady wpisana przez człowieka: litery, cyfry, spacja, myślnik i kropka zamieniona na spację; do 12 znaków. */
export const oczyscNazwe = (t: string) => t.normalize('NFC').replace(/[^\p{L}\p{N} -]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, MAKS_NAZWA).trim();

const KODY_DNIA: readonly KodDnia[] = ['R', 'P', 'N', 'D', 'W', 'U', 'L'];

export function zapiszStan(st: Stan, dlaBrygady = false): string {
  const p: string[] = [`s=${st.sys.id}`, `d=${st.start}`];
  if (st.pierwsza !== PIERWSZA_DOMYSLNA) p.push(`g=${zegar(st.pierwsza).replace(':', '').padStart(4, '0')}`);
  if (st.sys.brygady > 1 && st.nazwy.join('.') !== domyslneNazwy(st.sys.brygady).join('.')) p.push(`n=${st.nazwy.map((n) => encodeURIComponent(n)).join('.')}`);
  p.push(`r=${st.rok}`);
  if (dlaBrygady) return [...p, 'b=1'].join('&');
  if (st.moja) p.push(`i=${st.moja}`);
  if (st.zmienione.size) {
    p.push(`z=${[...st.zmienione].sort(([a], [b]) => a.localeCompare(b)).slice(0, MAKS_ZMIENIONYCH).map(([d, k]) => `${d.slice(2).replaceAll('-', '')}${k}`).join('.')}`);
  }
  return p.join('&');
}

export function odczytajStan(hash: string): Stan | null {
  const tekst = hash.replace(/^#/, '');
  if (!tekst || tekst.length > 4000) return null;
  const p = new Map<string, string>();
  for (const cz of tekst.split('&')) {
    const i = cz.indexOf('=');
    if (i > 0) p.set(cz.slice(0, i), cz.slice(i + 1));
  }
  const sys = systemZId(p.get('s') ?? '');
  const start = p.get('d') ?? '';
  if (!sys || !/^\d{4}-\d{2}-\d{2}$/.test(start) || !poprawnaData(start)) return null;
  const rokStartu = Number(start.slice(0, 4));
  if (rokStartu < ROK_OD - 1 || rokStartu > ROK_DO + 1) return null;
  // Praca tygodniami zaczyna cykl w poniedziałek: inny dzień dałby zmiany w weekend.
  if (sys.tygodniami && dzienTygodnia(start) !== 1) return null;

  const g = /^([01]\d)([0-5]\d)$/.exec(p.get('g') ?? '');
  const pierwsza = g ? Number(g[1]) * 60 + Number(g[2]) : PIERWSZA_DOMYSLNA;
  if (p.has('g') && (!g || pierwsza > PIERWSZA_MAKS)) return null;

  const nazwy = domyslneNazwy(sys.brygady);
  (p.get('n') ?? '').split('.').slice(0, sys.brygady).forEach((n, i) => {
    let t = '';
    try {
      t = oczyscNazwe(decodeURIComponent(n));
    } catch {
      /* zły zapis procentowy: zostaje litera */
    }
    if (t) nazwy[i] = t;
  });
  const moja = /^[0-9]$/.test(p.get('i') ?? '') ? Number(p.get('i')) : 0;
  const rok = /^\d{4}$/.test(p.get('r') ?? '') ? Number(p.get('r')) : NaN;
  const zmienione = new Map<string, KodDnia>();
  for (const z of (p.get('z') ?? '').split('.').slice(0, MAKS_ZMIENIONYCH)) {
    const m = /^(\d{2})(\d{2})(\d{2})([RPNDWUL])$/.exec(z);
    if (!m) continue;
    const d = `20${m[1]}-${m[2]}-${m[3]}`;
    const k = m[4] as KodDnia;
    if (poprawnaData(d) && KODY_DNIA.includes(k) && kodPasuje(sys, k)) zmienione.set(d, k);
  }
  return {
    sys,
    start,
    moja: moja < sys.brygady ? moja : 0,
    nazwy,
    pierwsza,
    rok: rok >= ROK_OD && rok <= ROK_DO ? rok : NaN,
    zmienione: p.get('b') === '1' ? new Map() : zmienione,
    dlaBrygady: p.get('b') === '1' && sys.brygady > 1,
  };
}

/** Czy dzień z takim kodem ma sens w systemie: przy 12 h nie ma „rano” i „popołudnia”, przy 8 h nie ma „dnia”. */
export const kodPasuje = (sys: System, k: KodDnia) => (sys.dlugosc === 12 ? k !== 'R' && k !== 'P' : k !== 'D');
/** Kody do wyboru przy zmianie dnia. */
export const kodyDoWyboru = (sys: System): KodDnia[] => KODY_DNIA.filter((k) => kodPasuje(sys, k));

/** Rok, od którego zaczynamy: w grudniu ludzie szukają już kalendarza na następny rok. */
export const domyslnyRok = (dzis: string) => Number(dzis.slice(0, 4)) + (dzis.slice(5, 7) === '12' ? 1 : 0);
