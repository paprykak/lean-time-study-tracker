// Odsetki ustawowe za opóźnienie w wypłacie wynagrodzenia za pracę.
// Przepisy: art. 481 § 1–2 i art. 482 § 1 Kodeksu cywilnego (t.j. Dz.U. 2026 poz. 795) przez art. 300 Kodeksu pracy (t.j.
// Dz.U. 2026 poz. 1245), dzień wypłaty z art. 85 Kp, zaliczanie wpłat z art. 451 KC, stopy z src/data/stopy-odsetek.ts.
//
// Przyjęte interpretacje (każda opisana na stronie w „Jak liczymy”):
// - PIERWSZY DZIEŃ: dzień po dniu wypłaty (art. 481 § 1: „za czas opóźnienia”; w dniu wypłaty pracodawca jeszcze płaci w terminie).
//   Ustalony dzień wolny od pracy cofamy do najbliższego wcześniejszego dnia pracy (art. 85 § 3 Kp; tak samo narzędzie termin-wyplaty).
// - OSTATNI DZIEŃ: dzień zapłaty włącznie; po wpłacie częściowej niższa kwota liczy się od dnia następnego (tak SO
//   w Szczecinie, VI Pa 18/14: odsetki od kwot pomniejszonych „od dnia następnego po ich otrzymaniu”).
// - DZIELNIK: 365 także w roku przestępnym. Art. 481 KC podaje stopę roczną i milczy o dzielniku; art. 114 KC liczy rok za
//   365 dni, choć dotyczy terminów bez ciągłości. Dzielnik 366 dałby w roku przestępnym o ok. 0,3% mniej odsetek.
// - ZAOKRĄGLENIE: każdy wiersz tabeli do pełnego grosza (pół grosza w górę), suma z wierszy, więc da się ją sprawdzić ręcznie.
// - WPŁATY: domyślnie na najdawniej wymagalną wypłatę (art. 451 § 3 KC), najpierw na kwotę główną, a na odsetki dopiero, gdy
//   spłaciła wszystkie wymagalne wypłaty. Drugi wariant: w ramach każdego długu najpierw odsetki, bo wierzyciel może tak
//   zaliczyć wpłatę (art. 451 § 1 zd. 2 KC; SN I PKN 88/98 o spóźnionym wynagrodzeniu).
// - ODSETEK OD ODSETEK nie liczymy: art. 482 § 1 KC pozwala na nie dopiero od wytoczenia o nie powództwa.
import { STOPY_ODSETEK, stopaSetne, type StopaOdsetek } from '../../data/stopy-odsetek';
import { odmiana } from '../redakcja';
import { zl } from './format';
import { koniecPrzedawnienia } from './przedawnienie';
import { dataPoPolsku, dniMiedzy, dodajDni, dzienWolnyArt115, poprawnaData } from './terminy';

export const PIERWSZY_DZIEN = STOPY_ODSETEK[0].od;
export const NAJWIECEJ_POZYCJI = 12;
export const NAJWYZSZA_KWOTA = 1_000_000;

export type Zaliczanie = 'wyplata' | 'odsetki';
export type RodzajKwoty = 'brutto' | 'netto';

export interface Pozycja {
  /** Kwota w groszach. */
  grosze: number;
  /** Dzień (RRRR-MM-DD): dla wypłaty ustalony dzień wypłaty, dla wpłaty dzień, w którym przyszła. */
  dzien: string;
}

export interface Wejscie {
  wyplaty: Pozycja[];
  wplaty?: Pozycja[];
  /** Ostatni dzień liczenia: dziś albo dzień zapłaty. */
  doDnia: string;
  /** Reszta zaległości przyszła w dniu `doDnia`: zostają same odsetki. */
  zaplacona?: boolean;
  zaliczanie?: Zaliczanie;
  sobotaWolna?: boolean;
}

export interface Okres {
  od: string;
  do: string;
  dni: number;
  /** Stopa w setnych procentu. */
  stopa: number;
  /** Kwota, od której liczymy (grosze). */
  podstawa: number;
  /** Odsetki za okres (grosze, zaokrąglone). */
  odsetki: number;
}

export interface WynikWyplaty {
  kwota: number;
  ustalony: string;
  /** Dzień wypłaty po cofnięciu z dnia wolnego (art. 85 § 3 Kp). */
  termin: string;
  okresy: Okres[];
  naliczone: number;
  odsetkiZaplacone: number;
  /** Niezapłacona część wypłaty na koniec (grosze). */
  zostalo: number;
}

export interface Wynik {
  wyplaty: WynikWyplaty[];
  naliczone: number;
  odsetkiZaplacone: number;
  /** Odsetki do zapłaty: naliczone minus zaliczone z wpłat. */
  odsetki: number;
  zostalo: number;
  /** Odsetki za następny dzień po `doDnia`, w groszach bez zaokrąglenia. */
  dziennie: number;
}

export type GdzieBlad = { grupa: 'wyplaty' | 'wplaty'; indeks: number; pole: 'kwota' | 'dzien' } | { grupa: 'dzien' };

/** Błąd danych z miejscem w formularzu: komunikat pokazujemy przy właściwym polu. */
export class BladDanych extends Error {
  constructor(
    tekst: string,
    readonly gdzie: GdzieBlad,
  ) {
    super(tekst);
  }
}

/** Kwota wpisana ręcznie → grosze: „5000”, „5 000,50”. NaN także dla „5.000” (trzy cyfry po kropce to nie grosze). */
export function kwotaNaGrosze(tekst: string): number {
  const m = /^(\d{1,9})(?:[.,](\d{1,2}))?$/.exec(tekst.trim().replace(/zł$/i, '').replace(/\s/g, ''));
  return m ? Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0')) : Number.NaN;
}

/** Dzień, w którym wypłata miała przyjść: ustalony dzień albo najbliższy wcześniejszy dzień pracy (art. 85 § 3 Kp). */
export function dzienWyplaty(ustalony: string, sobotaWolna = true): string {
  const wolny = (d: string) => {
    const powod = dzienWolnyArt115(d);
    return (powod !== null && powod !== 'sobota') || (sobotaWolna && new Date(`${d}T00:00:00Z`).getUTCDay() === 6);
  };
  let d = ustalony;
  while (wolny(d)) d = dodajDni(d, -1);
  return d;
}

const MIANOWNIK = 365 * 100 * 100;
/** Odsetki w groszach: kwota × stopa × dni / 365, zaokrąglone do grosza (pół w górę) na liczbach całkowitych. */
export const odsetkiZaOkres = (podstawa: number, stopa: number, dni: number) =>
  Math.floor((2 * podstawa * stopa * dni + MIANOWNIK) / (2 * MIANOWNIK));

/** Okresy stopy między dniami `od` i `do` (włącznie). */
export function podzielNaStopy(od: string, do_: string, stopy: readonly StopaOdsetek[] = STOPY_ODSETEK) {
  if (od < stopy[0].od) throw new RangeError(`Brak stopy przed ${stopy[0].od}`);
  const wynik: { od: string; do: string; dni: number; stopa: number }[] = [];
  stopy.forEach((s, i) => {
    const koniecStopy = stopy[i + 1] ? dodajDni(stopy[i + 1].od, -1) : do_;
    const a = od > s.od ? od : s.od;
    const b = do_ < koniecStopy ? do_ : koniecStopy;
    if (a <= b) wynik.push({ od: a, do: b, dni: dniMiedzy(a, b) + 1, stopa: stopaSetne(s) });
  });
  return wynik;
}

/** Stopa w danym dniu (setne procentu); po ostatniej znanej pozycji obowiązuje ona dalej. */
export const stopaNaDzien = (dzien: string) => stopaSetne([...STOPY_ODSETEK].reverse().find((s) => s.od <= dzien) ?? STOPY_ODSETEK[0]);

const sprawdzKwote = (p: Pozycja, grupa: 'wyplaty' | 'wplaty', indeks: number) => {
  if (!Number.isInteger(p.grosze) || p.grosze <= 0) throw new BladDanych('Wpisz kwotę w złotych, np. 5000 albo 5000,50.', { grupa, indeks, pole: 'kwota' });
  if (p.grosze > NAJWYZSZA_KWOTA * 100) throw new BladDanych('Kwota jest za wysoka: najwyżej milion złotych.', { grupa, indeks, pole: 'kwota' });
};

export function policzOdsetki(w: Wejscie): Wynik {
  const { doDnia, zaplacona = false, zaliczanie = 'wyplata', sobotaWolna = true } = w;
  if (!poprawnaData(doDnia) || doDnia > '2100-12-31') throw new BladDanych(zaplacona ? 'Wpisz dzień zapłaty.' : 'Wpisz dzień, do którego liczymy.', { grupa: 'dzien' });
  if (!w.wyplaty.length) throw new RangeError('Brak wypłaty');

  const dlugi = w.wyplaty.map((p, indeks) => {
    sprawdzKwote(p, 'wyplaty', indeks);
    const gdzie = { grupa: 'wyplaty', indeks, pole: 'dzien' } as const;
    if (!poprawnaData(p.dzien)) throw new BladDanych('Wpisz dzień, w którym wypłata miała przyjść.', gdzie);
    if (p.dzien <= PIERWSZY_DZIEN) throw new BladDanych('Liczymy dla wypłat z terminem po 1 stycznia 2016 r.', gdzie);
    const termin = dzienWyplaty(p.dzien, sobotaWolna);
    if (termin < PIERWSZY_DZIEN) throw new BladDanych('Liczymy dla wypłat z terminem po 1 stycznia 2016 r.', gdzie);
    if (termin >= doDnia)
      throw new BladDanych(`Ta wypłata nie jest spóźniona: jej termin to ${dataPoPolsku(termin)}, a liczymy do ${dataPoPolsku(doDnia)}`, gdzie);
    return { kwota: p.grosze, ustalony: p.dzien, termin, saldo: p.grosze, od: dodajDni(termin, 1), okresy: [] as Okres[], naliczone: 0, odsetkiZaplacone: 0 };
  });
  // Kolejność spłaty: od najdawniej wymagalnej (art. 451 § 3 KC); wynik zostaje w kolejności wpisania.
  const kolejka = [...dlugi].sort((a, b) => a.termin.localeCompare(b.termin));
  type Dlug = (typeof dlugi)[number];

  /** Zamyka naliczanie do dnia `do_` włącznie. */
  const nalicz = (d: Dlug, do_: string) => {
    if (d.saldo > 0 && d.od <= do_) {
      for (const o of podzielNaStopy(d.od, do_)) {
        const odsetki = odsetkiZaOkres(d.saldo, o.stopa, o.dni);
        d.okresy.push({ ...o, podstawa: d.saldo, odsetki });
        d.naliczone += odsetki;
      }
    }
    if (d.od <= do_) d.od = dodajDni(do_, 1);
  };

  const wplaty = (w.wplaty ?? []).map((p, indeks) => ({ ...p, indeks }));
  for (const p of wplaty) {
    sprawdzKwote(p, 'wplaty', p.indeks);
    const gdzie = { grupa: 'wplaty', indeks: p.indeks, pole: 'dzien' } as const;
    if (!poprawnaData(p.dzien)) throw new BladDanych('Wpisz dzień, w którym przyszła wpłata.', gdzie);
    if (p.dzien > doDnia) throw new BladDanych(`Ta wpłata przyszła po dniu, do którego liczymy: ${dataPoPolsku(doDnia)}`, gdzie);
    if (p.dzien < kolejka[0].termin) throw new BladDanych('Ta wpłata przyszła przed terminem najstarszej wypłaty. Odejmij ją od kwoty wypłaty.', gdzie);
  }
  for (const p of wplaty.sort((a, b) => a.dzien.localeCompare(b.dzien) || a.indeks - b.indeks)) {
    let reszta = p.grosze;
    const wymagalne = kolejka.filter((d) => d.termin <= p.dzien);
    const naOdsetki = (d: Dlug) => {
      const ile = Math.min(reszta, d.naliczone - d.odsetkiZaplacone);
      d.odsetkiZaplacone += ile;
      reszta -= ile;
    };
    const naWyplate = (d: Dlug) => {
      const ile = Math.min(reszta, d.saldo);
      d.saldo -= ile;
      reszta -= ile;
    };
    for (const d of wymagalne) {
      if (!reszta) break;
      if (!d.saldo && d.naliczone === d.odsetkiZaplacone) continue;
      nalicz(d, p.dzien);
      if (zaliczanie === 'odsetki') naOdsetki(d);
      naWyplate(d);
    }
    if (zaliczanie === 'wyplata') wymagalne.forEach(naOdsetki);
    if (reszta > 0)
      throw new BladDanych(`Ta wpłata jest o ${zl(reszta / 100)} wyższa niż dług w tym dniu. Popraw kwotę albo dopisz brakującą wypłatę.`, { grupa: 'wplaty', indeks: p.indeks, pole: 'kwota' });
  }
  for (const d of dlugi) nalicz(d, doDnia);

  const suma = (f: (d: Dlug) => number) => dlugi.reduce((s, d) => s + f(d), 0);
  const naliczone = suma((d) => d.naliczone);
  const odsetkiZaplacone = suma((d) => d.odsetkiZaplacone);
  const zostalo = zaplacona ? 0 : suma((d) => d.saldo);
  return {
    wyplaty: dlugi.map((d) => ({
      kwota: d.kwota,
      ustalony: d.ustalony,
      termin: d.termin,
      okresy: d.okresy,
      naliczone: d.naliczone,
      odsetkiZaplacone: d.odsetkiZaplacone,
      zostalo: zaplacona ? 0 : d.saldo,
    })),
    naliczone,
    odsetkiZaplacone,
    odsetki: naliczone - odsetkiZaplacone,
    zostalo,
    dziennie: (zostalo * stopaNaDzien(dodajDni(doDnia, 1))) / MIANOWNIK,
  };
}

// Teksty wyniku: te same w HTML ze strony i w skrypcie (skrypt i strona dodają typografia()).
export const zGroszy = (g: number) => zl(g / 100);
const PROCENT = new Intl.NumberFormat('pl-PL', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
export const procent = (setne: number) => `${PROCENT.format(setne / 100)}%`;
export const ileDniOpoznienia = (n: number) => odmiana(n, ['dzień', 'dni', 'dni']);
/** „10.12.2026” do tabeli okresów. */
export const krotkaData = (d: string) => d.split('-').reverse().join('.');

export interface TekstyWyniku {
  odsetki: string;
  opis: string;
  zostalo: string;
  razem: string;
  dziennie: string;
  odsetkiZaplacone: string;
  przesuniecia: string;
  przedawnienie: string;
  podstawa: string;
}

export function tekstyWyniku(r: Wynik, w: Wejscie, rodzaj: RodzajKwoty, dzis: string): TekstyWyniku {
  const cofniete = r.wyplaty.filter((x) => x.termin !== x.ustalony);
  const naDzien = w.doDnia > dzis ? w.doDnia : dzis;
  const stare = r.wyplaty.filter((x) => koniecPrzedawnienia(x.termin) < naDzien);
  const najdluzej = Math.max(...r.wyplaty.map((x) => dniMiedzy(x.termin, w.doDnia)));
  const [jedna] = r.wyplaty;
  return {
    odsetki: zGroszy(r.odsetki),
    opis:
      r.wyplaty.length === 1
        ? `Za ${ileDniOpoznienia(najdluzej)}: od ${dataPoPolsku(dodajDni(jedna.termin, 1))} do ${dataPoPolsku(w.doDnia)}`
        : `Za ${odmiana(r.wyplaty.length, ['wypłatę', 'wypłaty', 'wypłat'])}, do ${dataPoPolsku(w.doDnia)}`,
    zostalo: r.zostalo ? `${zGroszy(r.zostalo)} ${rodzaj === 'brutto' ? 'brutto' : 'na rękę'}` : 'zapłacona',
    razem: zGroszy(r.zostalo + r.odsetki),
    dziennie: r.zostalo ? `${zGroszy(Math.round(r.dziennie))} przy stopie ${procent(stopaNaDzien(dodajDni(w.doDnia, 1)))}` : '',
    odsetkiZaplacone: r.odsetkiZaplacone ? zGroszy(r.odsetkiZaplacone) : '',
    przesuniecia: cofniete.length
      ? `Ustalony dzień jest wolny od pracy, więc wypłata miała przyjść wcześniej (art. 85 § 3 Kodeksu pracy): ${cofniete.map((x) => `${krotkaData(x.termin)} zamiast ${krotkaData(x.ustalony)}`).join(', ')}.`
      : '',
    przedawnienie: stare.length
      ? `Od terminu wypłaty minęły ponad 3 lata (${stare.map((x) => krotkaData(x.termin)).join(', ')}). Pracodawca może powołać się na przedawnienie i nie zapłacić tej wypłaty albo starszej części odsetek.`
      : '',
    podstawa:
      rodzaj === 'brutto'
        ? 'Liczymy od kwoty brutto, jak w uchwale Sądu Najwyższego III PZP 18/02. Gdy pracodawca odprowadził już składki i podatek, sąd może policzyć odsetki tylko od kwoty na rękę: wybierz ją w formularzu, żeby zobaczyć niższy wariant.'
        : 'Liczymy od kwoty na rękę. To niższy, ostrożny wariant: według uchwały Sądu Najwyższego III PZP 18/02 odsetki należą się od kwoty brutto.',
  };
}

/** Wzór wezwania do zapłaty: kwoty i daty z wyniku, a dane osobowe jako miejsca do uzupełnienia w nawiasach. */
export function wezwanie(r: Wynik, w: Wejscie, rodzaj: RodzajKwoty): string {
  const jak = rodzaj;
  const lista = r.wyplaty.filter((x) => (r.zostalo ? x.zostalo > 0 || x.naliczone > x.odsetkiZaplacone : x.naliczone > x.odsetkiZaplacone));
  const punkt = (x: WynikWyplaty) => {
    const termin = `termin wypłaty ${dataPoPolsku(x.termin)}`;
    if (!r.zostalo || !x.zostalo) return `- wynagrodzenie ${zGroszy(x.kwota)} ${jak}, ${termin}, zapłacone po terminie, zaległe odsetki: ${zGroszy(x.naliczone - x.odsetkiZaplacone)}`;
    const czesc = x.zostalo < x.kwota ? ` (z ${zGroszy(x.kwota)})` : '';
    return `- ${zGroszy(x.zostalo)} ${jak}${czesc}, ${termin}`;
  };
  const przepis = 'art. 481 § 1 i 2 Kodeksu cywilnego w związku z art. 300 Kodeksu pracy';
  return [
    '[miejscowość, data]',
    '[imię i nazwisko, adres]',
    '[nazwa i adres pracodawcy]',
    '',
    'Wezwanie do zapłaty',
    '',
    r.zostalo ? 'Wzywam do zapłaty zaległego wynagrodzenia za pracę:' : 'Wzywam do zapłaty odsetek ustawowych za opóźnienie w wypłacie wynagrodzenia za pracę:',
    ...lista.map(punkt),
    '',
    r.zostalo
      ? `oraz odsetek ustawowych za opóźnienie (${przepis}). Odsetki do dnia ${dataPoPolsku(w.doDnia)} wynoszą ${zGroszy(r.odsetki)}. Za każdy następny dzień, aż do dnia zapłaty, należą się dalsze odsetki od niezapłaconej kwoty.`
      : `Razem do zapłaty: ${zGroszy(r.odsetki)} (${przepis}).`,
    '',
    'Proszę o zapłatę w ciągu 7 dni od otrzymania tego wezwania na rachunek, na który wpływa moje wynagrodzenie.',
    'Jeżeli zapłata nie nastąpi, skieruję sprawę do Państwowej Inspekcji Pracy albo do sądu pracy.',
    '',
    '[podpis]',
  ].join('\n');
}

export interface GrupaTabeli {
  naglowek: string;
  okresy: { okres: string; opis: string; stopa: string; odsetki: string }[];
}

/** Tabela okresów: grupa na każdą wypłatę, wiersz na każdą stopę i każdą kwotę, od której liczymy. */
export const grupyTabeli = (r: Wynik): GrupaTabeli[] =>
  r.wyplaty.map((x) => ({
    naglowek: `Wypłata z ${dataPoPolsku(x.termin)}`,
    okresy: x.okresy.map((o) => ({
      okres: o.dni === 1 ? krotkaData(o.od) : `${krotkaData(o.od)} – ${krotkaData(o.do)}`,
      opis: `${ileDniOpoznienia(o.dni)} od ${zGroszy(o.podstawa)}`,
      stopa: procent(o.stopa),
      odsetki: zGroszy(o.odsetki),
    })),
  }));
