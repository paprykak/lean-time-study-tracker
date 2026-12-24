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
//   jest 8 godzin każdej nocki, także 12-godzinnej od 18:00. Kwota podana na rękę to cały przelew, więc ma już dodatek;
// - główny wynik liczy tylko to, co pewne: dolną kwotę z widełek (przy samym „do” najniższą dopuszczalną) i premię, która jest
//   na piśmie. Górna kwota i premia uznaniowa są w osobnym, najlepszym wariancie;
// - dojazd w obie strony i niepłatna przerwa (art. 141 Kp) wydłużają czas, ale nie wypłatę.
import { PLACA_MINIMALNA } from '../../data/prawo';
import { wymiarOkresu } from './czas-pracy';
import { doGrosza, tabelaRoku } from './dodatek-nocny';
import { LIMIT_ULGI_MLODYCH, PROG_PIT, netto } from './netto';
import { nettoZlecenie } from './zlecenie';

export type Umowa = 'praca' | 'zlecenie';
/** Jak podano kwotę: za godzinę albo miesiąc, brutto albo na rękę. */
export type Za = 'hb' | 'mb' | 'hn' | 'mn';
export type Wiek = 'zwykle' | 'do26' | 'student';
export type Zmiany = 'dzien' | 'dwie' | 'trzy' | 'dn12' | 'd12' | 'n8' | 'n12';

export const ZA: Record<Za, string> = { hb: 'brutto za godz.', mb: 'brutto za mies.', hn: 'na rękę za godz.', mn: 'na rękę za mies.' };

/** Rodzaje zmian: długość i jaka część zmian to nocki. */
export const ZMIANY: Record<Zmiany, { nazwa: string; dlugosc: 8 | 12; nocki: number }> = {
  dzien: { nazwa: 'tylko w dzień, 8 h', dlugosc: 8, nocki: 0 },
  dwie: { nazwa: 'rano i popołudnie, 8 h', dlugosc: 8, nocki: 0 },
  trzy: { nazwa: 'trzy zmiany, 8 h', dlugosc: 8, nocki: 1 / 3 },
  dn12: { nazwa: 'dniówki i nocki, 12 h', dlugosc: 12, nocki: 1 / 2 },
  d12: { nazwa: 'same dniówki, 12 h', dlugosc: 12, nocki: 0 },
  n8: { nazwa: 'same nocki, 8 h', dlugosc: 8, nocki: 1 },
  n12: { nazwa: 'same nocki, 12 h', dlugosc: 12, nocki: 1 },
};
const GODZIN_NOCNYCH_W_NOCCE = 8;

export interface Oferta {
  nazwa: string;
  umowa: Umowa;
  /** Kwota z ogłoszenia: „38” → od 38; „6400–7100” → od, do; „do 38” → od null (dolnej nie podano), do 38. */
  od: number | null;
  do: number | null;
  za: Za;
  zmiany: Zmiany;
  /** Godziny na tydzień: 40 to pełny etat. */
  tydzien: number;
  /** Dodatek za godzinę w nocy z ogłoszenia (zł brutto); null: nie podano. */
  noc: number | null;
  /** Premia brutto, na miesiąc albo za godzinę. */
  premia: number;
  premiaZa: 'm' | 'h';
  /** Premia zapisana w umowie albo regulaminie. */
  premiaPewna: boolean;
  /** Inne dodatki na rękę na miesiąc: karta lunchowa, paliwo. */
  inne: number;
  /** Dojazd w jedną stronę (min) i jego koszt: za jeden dzień pracy albo na miesiąc (zł). */
  dojazd: number;
  koszt: number;
  kosztZa: 'd' | 'm';
  /** Niepłatna przerwa w czasie zmiany (min). */
  przerwa: number;
}
export interface Kandydat {
  wiek: Wiek;
  urlop: 20 | 26;
}

/** Kwoty na miesiąc, dla których model jest wiarygodny (od kwoty bliskiej zera do znacznie powyżej progu podatkowego). */
export const MAKS_MIESIECZNIE = 60_000;

/** Na rękę z miesięcznej kwoty brutto, dla umowy i wieku. */
export function naReke(brutto: number, umowa: Umowa, wiek: Wiek): number {
  if (!(brutto > 0)) return 0;
  const n = umowa === 'praca' ? netto({ brutto, pit2: true, ulgaMlodych: wiek !== 'zwykle' }) : nettoZlecenie({ brutto, status: wiek === 'student' ? 'student' : 'jedyne', pit2: true, ulgaMlodych: wiek === 'do26' });
  // Dochód roku ponad próg 120 000 zł jest opodatkowany 32% zamiast 12% (art. 27 ust. 1 ustawy o PIT): rozkładamy to na miesiące.
  return doGrosza(n.netto - (Math.max(0, n.podstawa * 12 - PROG_PIT) * 0.2) / 12);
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

export interface Kwoty {
  /** Przeciętna miesięczna kwota brutto w roku: podstawa, dodatek za noc, premia. */
  brutto: number;
  naReke: number;
  /** Na rękę z innymi dodatkami po odjęciu kosztu dojazdów. */
  zostaje: number;
  zaGodzinePracy: number;
  /** Za godzinę od wyjścia z domu do powrotu. */
  odDrzwi: number;
}
export interface WynikOferty extends Kwoty {
  /** Górna kwota i premia bez gwarancji; null, gdy oferta ich nie ma. */
  najlepiej: Kwoty | null;
  dodatekNocny: number;
  /** Stawka brutto za godzinę samej podstawy (pewnej). */
  stawka: number;
  /** Podstawa brutto na miesiąc pełnej pracy (pewna). */
  podstawa: number;
  /** Przeciętnie na miesiąc. */
  godzinPozaDomem: number;
  godzinPracy: number;
  dojazdow: number;
  nocki: number;
  /** Kwota z ogłoszenia przeliczona na brutto dla tej umowy i wieku (przy samym „do” górna): do pytania „ile brutto?”. */
  podana: { stawka: number; podstawa: number };
  /**
   * ok; wyrownanie: etat poniżej płacy minimalnej, więc liczymy z wyrównaniem do niej (art. 7 ustawy o minimalnym
   * wynagrodzeniu); sprawdz: etat podany na rękę wychodzi poniżej, ale przelew bywa niższy z innych powodów; ponizej: zlecenie.
   */
  minimum: 'ok' | 'wyrownanie' | 'sprawdz' | 'ponizej';
  prog: boolean;
  limitUlgi: boolean;
}

export const godzinyRoku = (rok: number) => wymiarOkresu(rok, 1, 12).godziny;
/** Najniższy ustawowy dodatek w roku: w miesiącu z największą liczbą godzin. Dopiero mniej niż tyle jest na pewno za mało. */
export const dodatekNajnizszy = (rok: number) => Math.min(...tabelaRoku(rok).map((x) => x.zaGodzine));
/** Przeciętny ustawowy dodatek za godzinę w nocy w roku (co miesiąc jest trochę inny). */
export const dodatekUstawowy = (rok: number) => doGrosza(tabelaRoku(rok).reduce((s, x) => s + x.zaGodzine, 0) / 12);
const zaGodzine = (za: Za) => za === 'hb' || za === 'hn';
export const podanoNaReke = (za: Za) => za === 'hn' || za === 'mn';

/** Najniższa dopuszczalna podstawa: płaca minimalna razy część etatu albo minimalna stawka na zleceniu (brutto na miesiąc). */
export const najnizszaPodstawa = (o: Pick<Oferta, 'umowa' | 'tydzien'>, rok: number) =>
  o.umowa === 'praca' ? PLACA_MINIMALNA[rok].miesiecznie * Math.min(1, o.tydzien / 40) : (PLACA_MINIMALNA[rok].stawkaGodzinowa * godzinyRoku(rok) * o.tydzien) / 40 / 12;

/** Podstawa i dodatek za noc na miesiąc pełnej pracy (bez urlopu), brutto. */
function podstawaINoc(o: Oferta, k: Kandydat, rok: number, kwota: number | null): { podstawa: number; noc: number } {
  const godzin = (godzinyRoku(rok) * o.tydzien) / 40 / 12;
  const zm = ZMIANY[o.zmiany];
  const nocnych = (godzin * zm.nocki * GODZIN_NOCNYCH_W_NOCCE) / zm.dlugosc;
  const ustawowa = o.umowa === 'praca' ? dodatekUstawowy(rok) * nocnych : 0;
  if (kwota === null) return { podstawa: najnizszaPodstawa(o, rok), noc: Math.max(ustawowa, (o.noc ?? 0) * nocnych) };
  const miesieczna = zaGodzine(o.za) ? kwota * godzin : kwota;
  if (!podanoNaReke(o.za)) return { podstawa: miesieczna, noc: Math.max(ustawowa, (o.noc ?? 0) * nocnych) };
  // Na etacie przelew ma już dodatek za noc; na zleceniu dodatek jest tylko wtedy, gdy go wpisano, i dochodzi osobno.
  const calosc = bruttoZNaReke(miesieczna, o.umowa, k.wiek);
  return o.umowa === 'praca' ? { podstawa: Math.max(0, calosc - ustawowa), noc: Math.min(calosc, ustawowa) } : { podstawa: calosc, noc: (o.noc ?? 0) * nocnych };
}

export function policzOferte(o: Oferta, k: Kandydat, rok: number): WynikOferty {
  const etat = o.tydzien / 40;
  const zm = ZMIANY[o.zmiany];
  const wszystkie = godzinyRoku(rok) * etat;
  const przepracowane = (godzinyRoku(rok) - k.urlop * 8) * etat;
  // Etat płaci za urlop, zlecenie tylko za przepracowane godziny.
  const platne = o.umowa === 'praca' ? wszystkie : przepracowane;
  const skala = platne / wszystkie;
  const premia = o.premiaZa === 'h' ? (o.premia * platne) / 12 : o.premia;

  const zmianRok = przepracowane / zm.dlugosc;
  const koszt = o.kosztZa === 'd' ? (o.koszt * zmianRok) / 12 : o.koszt;
  const poza = przepracowane + (zmianRok * (2 * o.dojazd + o.przerwa)) / 60;

  const minimalna = najnizszaPodstawa(o, rok);
  // Do płacy minimalnej wlicza się premię, ale nie dodatek za noc (art. 6 ust. 5 ustawy o minimalnym wynagrodzeniu).
  const wyrownanie = (podstawa: number, zPremia: boolean) => (o.umowa === 'praca' && !podanoNaReke(o.za) ? Math.max(0, minimalna - podstawa - (zPremia ? premia : 0)) : 0);
  const kwoty = (kwota: number | null, zPremia: boolean): Kwoty => {
    const p = podstawaINoc(o, k, rok, kwota);
    const brutto = doGrosza((p.podstawa + p.noc) * skala + (zPremia ? premia : 0) + wyrownanie(p.podstawa, zPremia));
    const reka = naReke(brutto, o.umowa, k.wiek);
    const zostaje = reka + o.inne - koszt;
    return { brutto, naReke: reka, zostaje: doGrosza(zostaje), zaGodzinePracy: doGrosza((reka * 12) / przepracowane), odDrzwi: doGrosza((zostaje * 12) / poza) };
  };
  // Samo „do”: pewna jest najwyżej najniższa dopuszczalna stawka (albo to, co podano, gdy jest jeszcze niżej).
  const gorna = o.do ?? o.od!;
  const dolna = o.od ?? (podstawaINoc(o, k, rok, gorna).podstawa <= minimalna ? gorna : null);
  const pewne = kwoty(dolna, o.premiaPewna);
  const maLepszy = (o.do !== null && o.do !== dolna) || (o.premia > 0 && !o.premiaPewna);
  const pn = podstawaINoc(o, k, rok, dolna);

  const podana = podstawaINoc(o, k, rok, o.od ?? gorna).podstawa;
  const doMinimum = pn.podstawa + (o.umowa === 'praca' && o.premiaPewna ? premia : 0);
  const minimum = doMinimum >= minimalna - 0.5 ? 'ok' : o.umowa === 'zlecenie' ? 'ponizej' : podanoNaReke(o.za) ? 'sprawdz' : 'wyrownanie';
  const rocznie = pewne.brutto * 12;
  return {
    ...pewne,
    najlepiej: maLepszy ? kwoty(gorna, true) : null,
    dodatekNocny: doGrosza(pn.noc * skala),
    stawka: doGrosza((pn.podstawa * 12) / wszystkie),
    podstawa: doGrosza(pn.podstawa),
    godzinPozaDomem: poza / 12,
    godzinPracy: przepracowane / 12,
    dojazdow: zmianRok / 12,
    nocki: (zmianRok * zm.nocki) / 12,
    podana: { stawka: doGrosza((podana * 12) / wszystkie), podstawa: doGrosza(podana) },
    minimum,
    prog: k.wiek === 'zwykle' && (o.umowa === 'praca' ? netto({ brutto: pewne.brutto || 1, pit2: true }).progPrzekroczony : nettoZlecenie({ brutto: pewne.brutto || 1, status: 'jedyne', pit2: true }).podstawa * 12 > PROG_PIT),
    limitUlgi: k.wiek !== 'zwykle' && rocznie > LIMIT_ULGI_MLODYCH,
  };
}

// --- Zdanie z odpowiedzią ------------------------------------------------------------------------------------------------

const naKwote = (x: number) => `${Math.round(x).toLocaleString('pl-PL')} zł`;
const naGodzine = (x: number) => `${x.toLocaleString('pl-PL', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} zł`;

/** Różnica na miesiąc, przy której nie ma o czym mówić (zł). */
export const PRAWIE_TYLE_SAMO = 30;

/**
 * Która oferta daje więcej: na miesiąc na rękę po dojazdach i za godzinę od wyjścia z domu do powrotu. Różnicę do złotówki na
 * miesiąc i do grosza na godzinę uznajemy za remis.
 */
export function porownaj(a: Pick<Kwoty, 'zostaje' | 'odDrzwi'>, b: Pick<Kwoty, 'zostaje' | 'odDrzwi'>, nazwy: readonly [string, string]): { glowne: string; dalej: string } {
  const miesiac = b.zostaje - a.zostaje;
  const godzina = doGrosza(b.odDrzwi - a.odDrzwi);
  const m = Math.abs(miesiac) < 1 ? 0 : Math.sign(miesiac);
  const g = Math.abs(godzina) < 0.02 ? 0 : Math.sign(godzina);
  const kto = (znak: number) => (znak > 0 ? nazwy[1] : nazwy[0]);
  const ileM = naKwote(Math.abs(miesiac));
  const ileG = naGodzine(Math.abs(godzina));
  if (!m && !g) return { glowne: 'Wychodzi tyle samo', dalej: 'Na miesiąc i za godzinę od wyjścia z domu do powrotu.' };
  const prawie = Math.abs(miesiac) < PRAWIE_TYLE_SAMO;
  const glowne = !m ? 'Na miesiąc tyle samo' : prawie ? 'Prawie tyle samo na miesiąc' : `${kto(m)}: o ${ileM} więcej na miesiąc`;
  const drobne = prawie && m ? `${kto(m)} daje o ${ileM} więcej. ` : '';
  if (!g) return { glowne, dalej: `${drobne}Za godzinę od wyjścia z domu do powrotu wychodzi tyle samo.` };
  if (m === g && !prawie) return { glowne, dalej: `Za godzinę od wyjścia z domu do powrotu też daje więcej: o ${ileG}.` };
  return { glowne, dalej: `${drobne}${prawie ? 'Za' : 'Ale za'} godzinę od wyjścia z domu do powrotu więcej daje ${kto(g)}: o ${ileG}.` };
}

/** Krótka różnica do paska na telefonie: „+305 zł na miesiąc”. */
export const roznicaKrotko = (a: Pick<Kwoty, 'zostaje'>, b: Pick<Kwoty, 'zostaje'>) => {
  // Zaokrąglamy wartość bez znaku, tak samo jak w zdaniu z odpowiedzią (762, a nie raz 761, raz 762).
  const r = b.zostaje - a.zostaje;
  const ile = naKwote(Math.abs(r));
  return `${Math.abs(r) < 1 ? '' : r > 0 ? '+' : '−'}${ile} na miesiąc`;
};

/** Co jest w najlepszym wariancie: „górną kwotą”, „premią” albo jedno i drugie. */
export const coWNajlepszym = (oferty: readonly Pick<Oferta, 'do' | 'premia' | 'premiaPewna'>[]) =>
  [oferty.some((o) => o.do !== null) && 'górną kwotą', oferty.some((o) => o.premia > 0 && !o.premiaPewna) && 'premią'].filter(Boolean).join(' i ');

/** Zdanie o najlepszym wariancie: górna kwota z widełek i premia bez gwarancji. */
export function zdanieNajlepiej(a: Pick<Kwoty, 'zostaje'>, b: Pick<Kwoty, 'zostaje'>, nazwy: readonly [string, string], co: string): string {
  const r = b.zostaje - a.zostaje;
  return Math.abs(r) < PRAWIE_TYLE_SAMO ? `Z ${co} wychodzi prawie tyle samo.` : `Z ${co} ${nazwy[r > 0 ? 1 : 0]} daje o ${naKwote(Math.abs(r))} więcej na miesiąc.`;
}

/** Etat obok zlecenia: czego nie widać w samej stawce. Tylko tam, gdzie to prawda i gdzie coś wyjaśnia. */
export function etatAZlecenie(oferty: readonly [Oferta, Oferta], wyniki: readonly [Pick<Kwoty, 'zostaje'>, Pick<Kwoty, 'zostaje'>]): string {
  const e = oferty.findIndex((o) => o.umowa === 'praca');
  const n = oferty.findIndex((o) => o.umowa === 'zlecenie');
  if (e < 0 || n < 0) return '';
  const r = wyniki[e].zostaje - wyniki[n].zostaje;
  if (Math.abs(r) < PRAWIE_TYLE_SAMO) return '';
  if (r < 0) return 'Zlecenie daje więcej, choć wolne dni są na nim bez pieniędzy.';
  const noce = ZMIANY[oferty[e].zmiany].nocki > 0 && !podanoNaReke(oferty[e].za) && !(ZMIANY[oferty[n].zmiany].nocki > 0 && (oferty[n].noc ?? 0) > 0);
  return `Etat płaci za urlop${noce ? ' i dodatek za noc' : ''}, zlecenie nie.`;
}

// --- Kwota wpisana tak, jak w ogłoszeniu ----------------------------------------------------------------------------------

export interface KwotaZOgloszenia {
  od: number | null;
  do: number | null;
  /** „na rękę” i „netto” → true, „brutto” → false, bez dopisku null. */
  reka: boolean | null;
  /** „/h” → h, „/mies.” → m, bez dopisku null. */
  okres: 'h' | 'm' | null;
}
const NA_REKE = /narękę|netto/;
const GODZINA = /(?:\/|za|na)?(?:godzinę|godzina|godz\.?)|\/1?h|h$/;
const MIESIAC = /(?:\/|za|na)?(?:miesięcznie|miesiąc|mies\.?|m-?c)/;
/**
 * Kwota tak, jak ją piszą w ogłoszeniach: „38”, „38 zł brutto/h”, „6.400–7.100 zł”, „od 6400 do 7100”, „do 38 zł/h z premią”,
 * „27 zł na rękę”. Null, gdy nie da się odczytać jednej kwoty albo widełek.
 */
export function kwotaZOgloszenia(tekst: string): KwotaZOgloszenia | null {
  let t = tekst.toLowerCase().replace(/[\s\u00a0]/g, '');
  const reka = NA_REKE.test(t) ? true : t.includes('brutto') ? false : null;
  const okres = GODZINA.test(t) ? 'h' : MIESIAC.test(t) ? 'm' : null;
  t = t
    .replace(/\+?z?premi[aąeę]/g, '')
    .replace(new RegExp(NA_REKE, 'g'), '')
    .replace(/brutto/g, '')
    .replace(new RegExp(MIESIAC, 'g'), '')
    .replace(new RegExp(GODZINA, 'g'), '')
    .replace(/złotych|zł|pln/g, '')
    .replace(/\/$/, '')
    // Kropka przed trzema cyframi rozdziela tysiące („6.400”), ale „34.524” to stawka z kalkulatora, a nie 34 tysiące.
    .replace(/(\d{1,2})\.(\d{3})(?!\d)/g, (calosc, a: string, b: string) => (Number(a + b) <= 20_000 ? a + b : calosc))
    .replace(/,/g, '.');
  const m = /^(od|do)?(\d+(?:\.\d+)?)(?:(?:-|–|—|do)(\d+(?:\.\d+)?))?$/.exec(t);
  if (!m) return null;
  const a = Number(m[2]);
  if (m[3] === undefined) return m[1] === 'do' ? { od: null, do: a, reka, okres } : { od: a, do: null, reka, okres };
  const b = Number(m[3]);
  if (m[1] === 'do' || b < a) return null;
  return { od: a, do: b === a ? null : b, reka, okres };
}

/**
 * „Co to za kwota?” z dopisków, a bez nich tylko wtedy, gdy kwota nie mieści się w wybranej jednostce: 38 nie jest kwotą za
 * miesiąc, a 6400 stawką za godzinę. Reszta zostaje jak wybrano.
 */
export function zaZKwoty(k: KwotaZOgloszenia, wybrane: Za): Za {
  const x = k.od ?? k.do!;
  const okres = k.okres ?? (x < ZAKRESY.miesieczna[0] ? 'h' : x > ZAKRESY.godzinowa[1] ? 'm' : zaGodzine(wybrane) ? 'h' : 'm');
  const reka = k.reka ?? podanoNaReke(wybrane);
  return `${okres}${reka ? 'n' : 'b'}` as Za;
}
const liczbaPl = (x: number) => String(x).replace('.', ',');
export const zapisKwoty = (o: Pick<Oferta, 'od' | 'do'>) => (o.od === null ? `do ${liczbaPl(o.do!)}` : o.do === null ? liczbaPl(o.od) : `${liczbaPl(o.od)}–${liczbaPl(o.do)}`);

// --- Porównanie w adresie strony (po „#”, więc przeglądarka nie wysyła go do serwera) --------------------------------------
//   o=zwykle_26_p&a=Obecna%20praca_p_5600_mb_trzy_40_-_0m1_0_20_8d_0&b=…
//   o: wiek, urlop, z czym porównujemy (p: obecna praca, o: druga oferta)
//   oferta: nazwa, umowa (p, z), kwota (38, 6400~7100, ~38 = „do 38”), za co, zmiany, godziny na tydzień, dodatek za noc
//   (- = nie podano), premia z jednostką i 1/0 na piśmie, inne dodatki, dojazd w minutach, koszt z jednostką (d, m), przerwa
// Adres jest obcym wejściem: każde pole ma ścisły wzorzec i zakres, a zły zapis daje null.

export const MAKS_NAZWA_OFERTY = 24;
export const oczyscNazweOferty = (t: string) => [...t.normalize('NFC').replace(/[^\p{L}\p{N} .-]/gu, ' ').replace(/\s+/g, ' ').trim()].slice(0, MAKS_NAZWA_OFERTY).join('').trim();

/** Zakresy pól (włącznie). Na etacie najwyżej 40 godzin na tydzień: nadgodziny mają osobne zasady i kalkulator. */
export const ZAKRESY = { godzinowa: [1, 500], miesieczna: [100, MAKS_MIESIECZNIE], tydzienPraca: [1, 40], tydzienZlecenie: [1, 60], noc: [0, 500], premia: [0, 20_000], inne: [0, 5000], dojazd: [0, 240], koszt: [0, 5000], przerwa: [0, 240] } as const;
const wZakresie = (x: number, [a, b]: readonly [number, number]) => Number.isFinite(x) && x >= a && x <= b;

export type BladOferty = 'kwota' | 'tydzien' | 'noc' | 'premia' | 'inne' | 'dojazd' | 'koszt' | 'przerwa';
export function bladOferty(o: Oferta): BladOferty | null {
  const podane = [o.od, o.do].filter((x) => x !== null);
  if (!podane.length || !podane.every((x) => wZakresie(x, zaGodzine(o.za) ? ZAKRESY.godzinowa : ZAKRESY.miesieczna)) || (podane.length === 2 && podane[1] <= podane[0])) return 'kwota';
  if (!wZakresie(o.dojazd, ZAKRESY.dojazd)) return 'dojazd';
  if (!wZakresie(o.koszt, ZAKRESY.koszt)) return 'koszt';
  if (o.noc !== null && !wZakresie(o.noc, ZAKRESY.noc)) return 'noc';
  if (!wZakresie(o.premia, o.premiaZa === 'h' ? ZAKRESY.noc : ZAKRESY.premia)) return 'premia';
  if (!wZakresie(o.inne, ZAKRESY.inne)) return 'inne';
  if (!wZakresie(o.przerwa, ZAKRESY.przerwa)) return 'przerwa';
  if (!wZakresie(o.tydzien, o.umowa === 'praca' ? ZAKRESY.tydzienPraca : ZAKRESY.tydzienZlecenie)) return 'tydzien';
  return null;
}

export interface Porownanie {
  kandydat: Kandydat;
  /** Pierwsza kolumna to obecna praca albo druga oferta z ogłoszenia. */
  zPraca: boolean;
  oferty: [Oferta, Oferta];
}
const pole = (o: Oferta) =>
  [
    encodeURIComponent(oczyscNazweOferty(o.nazwa)), o.umowa === 'praca' ? 'p' : 'z', `${o.od ?? ''}${o.do === null ? '' : `~${o.do}`}`, o.za, o.zmiany, o.tydzien, o.noc ?? '-',
    `${o.premia}${o.premiaZa}${o.premiaPewna ? 1 : 0}`, o.inne, o.dojazd, `${o.koszt}${o.kosztZa}`, o.przerwa,
  ].join('_');
export const zapiszPorownanie = (p: Porownanie) => `o=${p.kandydat.wiek}_${p.kandydat.urlop}_${p.zPraca ? 'p' : 'o'}&a=${pole(p.oferty[0])}&b=${pole(p.oferty[1])}`;

function odczytajOferte(t: string | undefined, domyslna: string): Oferta | null {
  const c = (t ?? '').split('_');
  if (c.length !== 12) return null;
  const LICZBA = '\\d{1,6}(?:\\.\\d{1,2})?';
  const liczba = (x: string) => (new RegExp(`^${LICZBA}$`).test(x) ? Number(x) : Number.NaN);
  let nazwa = '';
  try {
    nazwa = oczyscNazweOferty(decodeURIComponent(c[0]));
  } catch {
    /* zły zapis procentowy: nazwa domyślna */
  }
  const kwota = new RegExp(`^(${LICZBA})?(?:~(${LICZBA}))?$`).exec(c[2]);
  const premia = new RegExp(`^(${LICZBA})([mh])([01])$`).exec(c[7]);
  const koszt = new RegExp(`^(${LICZBA})([dm])$`).exec(c[10]);
  if (!kwota || !premia || !koszt || (c[1] !== 'p' && c[1] !== 'z') || !Object.hasOwn(ZA, c[3]) || !Object.hasOwn(ZMIANY, c[4])) return null;
  const o: Oferta = {
    nazwa: nazwa || domyslna, umowa: c[1] === 'p' ? 'praca' : 'zlecenie', od: kwota[1] === undefined ? null : Number(kwota[1]), do: kwota[2] === undefined ? null : Number(kwota[2]),
    za: c[3] as Za, zmiany: c[4] as Zmiany, tydzien: liczba(c[5]), noc: c[6] === '-' ? null : liczba(c[6]), premia: Number(premia[1]), premiaZa: premia[2] as 'm' | 'h', premiaPewna: premia[3] === '1',
    inne: liczba(c[8]), dojazd: liczba(c[9]), koszt: Number(koszt[1]), kosztZa: koszt[2] as 'd' | 'm', przerwa: liczba(c[11]),
  };
  return bladOferty(o) ? null : o;
}

export const NAZWY_DOMYSLNE = ['Obecna praca', 'Nowa oferta'] as const;
export const PIERWSZA_OFERTA = 'Pierwsza oferta';
export function odczytajPorownanie(hash: string): Porownanie | null {
  const tekst = hash.replace(/^#/, '');
  if (!tekst || tekst.length > 1200) return null;
  const p = new Map(tekst.split('&').map((x) => [x.slice(0, x.indexOf('=')), x.slice(x.indexOf('=') + 1)] as [string, string]));
  const k = /^(zwykle|do26|student)_(20|26)_([po])$/.exec(p.get('o') ?? '');
  const a = odczytajOferte(p.get('a'), k?.[3] === 'o' ? PIERWSZA_OFERTA : NAZWY_DOMYSLNE[0]);
  const b = odczytajOferte(p.get('b'), NAZWY_DOMYSLNE[1]);
  return k && a && b ? { kandydat: { wiek: k[1] as Wiek, urlop: Number(k[2]) as 20 | 26 }, zPraca: k[3] === 'p', oferty: [a, b] } : null;
}
