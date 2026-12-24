// Komornik i potrącenia z wypłaty: ile najwyżej wolno zabrać i ile musi zostać.
//
// Umowa o pracę: Kodeks pracy (t.j. Dz.U. 2026 poz. 1245) art. 87 § 1–4 (kolejność: alimenty, inne długi z tytułu wykonawczego,
// zaliczki, kary z art. 108; granice 3/5, 1/2, razem 1/2 bez alimentów i 3/5 z alimentami), art. 87¹ (kwota wolna: 100% płacy
// minimalnej po składkach, podatku i PPK przy długach innych niż alimenty, 75% przy zaliczkach, 90% przy karach; mniejsza
// proporcjonalnie do etatu), art. 91 (inne potrącenia tylko za pisemną zgodą). Te same granice w egzekucji administracyjnej:
// art. 9 § 1–2 ustawy o postępowaniu egzekucyjnym w administracji (t.j. Dz.U. 2026 poz. 1311).
// Zlecenie: art. 833 § 2¹ KPC (t.j. Dz.U. 2026 poz. 468): te same granice tylko przy świadczeniach powtarzających się, których
// celem jest utrzymanie albo które są jedynym źródłem dochodu; inaczej zajęcie może objąć całość (art. 881 § 2 KPC).
// Emerytura i renta z ZUS oraz (przez art. 833 § 5 KPC) zasiłek chorobowy, macierzyński, opiekuńczy i świadczenie rehabilitacyjne:
// ustawa o emeryturach i rentach z FUS (t.j. Dz.U. 2026 poz. 1533): art. 140 ust. 1 pkt 1 i 3 (60% i 25%), ust. 6 pkt 1 (razem 60%), ust. 7 (od kwoty
// przed podatkiem i składką zdrowotną), art. 141 ust. 1, 1a i 1b (kwoty wolne waloryzowane 1 marca, M.P. 2026 poz. 220).
//
// Interpretacje (opisane na stronie):
// 1. Składka zdrowotna. Art. 87 § 1 i 87¹ jej nie wymieniają. Od pensji odliczamy ją jak SR Szczecin-Centrum w sprawie
//    IX P 290/20 (SAOS 453528), a od płacy minimalnej z tej samej zasady (sąd o kwocie wolnej tego nie mówi). Przy pensji co najmniej minimalnej dla danego etatu potrącenie nigdy nie
//    jest wtedy wyższe niż przy dosłownym odczytaniu (test w potracenia.test.ts).
// 2. Kwotę wolną liczymy z tymi samymi ustawieniami, które ma pensja (PIT-2, koszty, ulga do 26 lat, PPK).
// 3. Przy alimentach razem z innymi długami kwota wolna musi zostać po obu potrąceniach.
// 4. Płaca minimalna z roku wypłaty. Granice zaokrąglamy w dół, kwotę wolną w górę do grosza (na korzyść pracownika).
// 5. Kwotę wolną obniża tylko niepełny etat (art. 87¹ § 2), a nie niepełny miesiąc.
// 6. Przy chronionym zleceniu „odpowiednie” stosowanie: kwota wolna jak na pełny etat z PIT-2 i kosztami 250 zł.
import { PLACA_MINIMALNA } from '../../data/prawo';
import { zl } from './format';
import { netto } from './netto';
import { dataPoPolsku, dodajMiesiace } from './terminy';

export const UDZIAL = { alimenty: 0.6, inne: 0.5 } as const;
export const CZESC_WOLNA = { inne: 1, zaliczka: 0.75, kara: 0.9, zgodaInni: 0.8 } as const;
export const UDZIAL_ZUS = { alimenty: 0.6, inne: 0.25 } as const;
/** Kwoty wolne przy emeryturach, rentach i zasiłkach z ubezpieczenia chorobowego; nowa pozycja co roku od 1 marca. */
export const KWOTY_WOLNE_ZUS = [{ od: '2026-03-01', alimenty: 849.42, inne: 1401.57, akt: 'kwotyWolneZus2026' }] as const;
export const ZUS = KWOTY_WOLNE_ZUS[KWOTY_WOLNE_ZUS.length - 1];

/** Dzień następnej waloryzacji (art. 141 ust. 1a). */
export const ZUS_NASTEPNE = dodajMiesiace(ZUS.od, 12);

export type Rodzaj = 'etat' | 'zlecenie' | 'zasilek';
/** Dług: null = nie ma; Infinity = bez podanej kwoty (liczymy najwyższe dopuszczalne potrącenie); liczba = ile zostało do ściągnięcia. */
export type Dlug = number | null;

export interface Ustawienia {
  pit2: boolean;
  dojazd: boolean;
  mlody: boolean;
  ppk: boolean;
}
export interface DanePotracen extends Ustawienia {
  rodzaj: Rodzaj;
  rok: number;
  brutto: number;
  /** Zlecenie i zasiłek: kwota na rękę wpisana przez człowieka. */
  naReke: number;
  etat: number;
  chronione: boolean;
  alimenty: Dlug;
  inne: Dlug;
  zaliczka: Dlug;
}
export interface Potracenia {
  podstawa: number;
  alimenty: number;
  inne: number;
  zaliczka: number;
  razem: number;
  zostaje: number;
  /** Kwota wolna przy długach innych niż alimenty (0: brak ochrony). */
  wolna: number;
}

export const TYPOWE: Ustawienia = { pit2: true, dojazd: false, mlody: false, ppk: false };

// Działania na groszach: 0,6 × 100,05 w liczbach dziesiętnych bywa o ułamek za małe, stąd zapas 1e-6 grosza.
const wDol = (x: number) => Math.floor(x * 100 + 1e-6) / 100;
const wGore = (x: number) => Math.ceil(x * 100 - 1e-6) / 100;
const grosze = (x: number) => Math.round(x * 100) / 100;
const najmniej = (...x: number[]) => grosze(Math.max(0, Math.min(...x)));

export const nettoPensji = (brutto: number, u: Ustawienia) =>
  netto({ brutto, pit2: u.pit2, kosztyPodwyzszone: u.dojazd, ulgaMlodych: u.mlody, ppk: u.ppk ? { pracownik: 2, pracodawca: 1.5 } : undefined }).netto;

/** Kwota wolna od potrąceń (art. 87¹): część płacy minimalnej na rękę razy wymiar etatu. */
export const kwotaWolna = (rok: number, etat = 1, czesc = 1, u: Ustawienia = TYPOWE) => wGore(nettoPensji(PLACA_MINIMALNA[rok].miesiecznie, u) * czesc * etat);

export type BladPotracen = 'kwota' | 'naReke' | 'etat' | 'dlug' | 'brakDlugu';
export const KOMUNIKATY: Record<BladPotracen, string> = {
  kwota: 'Wpisz kwotę brutto jako liczbę większą od zera i mniejszą niż 1 000 000, na przykład 6000.',
  naReke: 'Wpisz kwotę na rękę jako liczbę większą od zera; nie może być wyższa niż brutto.',
  etat: 'Wpisz wymiar etatu od 0,01 do 1, na przykład 0,5 albo 1/2.',
  dlug: 'Wpisz kwotę długu większą od zera albo zostaw pole puste.',
  brakDlugu: 'Zaznacz co najmniej jeden dług.',
};

const poprawna = (x: number) => x > 0 && x < 1_000_000;
export function bladPotracen(d: DanePotracen): BladPotracen | null {
  if (d.rodzaj !== 'zlecenie' && !poprawna(d.brutto)) return 'kwota';
  if (d.rodzaj !== 'etat' && (!poprawna(d.naReke) || (d.rodzaj === 'zasilek' && d.naReke > d.brutto))) return 'naReke';
  if (d.rodzaj === 'etat' && !(d.etat >= 0.01 && d.etat <= 1)) return 'etat';
  const dlugi = [d.alimenty, d.inne, d.rodzaj === 'etat' ? d.zaliczka : null].filter((x) => x !== null);
  if (!dlugi.length) return 'brakDlugu';
  return dlugi.every((x) => x > 0) ? null : 'dlug';
}

export function potracenia(d: DanePotracen): Potracenia {
  const A = d.alimenty ?? 0;
  const B = d.inne ?? 0;
  const C = d.rodzaj === 'etat' ? (d.zaliczka ?? 0) : 0;
  const N = d.rodzaj === 'etat' ? Math.max(0, nettoPensji(d.brutto, d)) : d.naReke;
  let alimenty: number;
  let inne: number;
  let zaliczka = 0;
  let wolna: number;
  if (d.rodzaj === 'zasilek') {
    wolna = ZUS.inne;
    const granicaRazem = wDol(d.brutto * UDZIAL_ZUS.alimenty);
    alimenty = najmniej(A, granicaRazem, N - ZUS.alimenty);
    inne = najmniej(B, wDol(d.brutto * UDZIAL_ZUS.inne), A > 0 ? granicaRazem - alimenty : Infinity, N - alimenty - wolna);
  } else if (d.rodzaj === 'zlecenie' && !d.chronione) {
    wolna = 0;
    alimenty = najmniej(A, N);
    inne = najmniej(B, N - alimenty);
  } else {
    const etat = d.rodzaj === 'etat' ? d.etat : 1;
    const u = d.rodzaj === 'etat' ? d : TYPOWE;
    wolna = kwotaWolna(d.rok, etat, CZESC_WOLNA.inne, u);
    const trzyPiate = wDol(N * UDZIAL.alimenty);
    const polowa = wDol(N * UDZIAL.inne);
    const razemDo = A > 0 ? trzyPiate : polowa;
    alimenty = najmniej(A, trzyPiate);
    inne = najmniej(B, polowa, razemDo - alimenty, N - alimenty - wolna);
    zaliczka = najmniej(C, polowa - inne, razemDo - alimenty - inne, N - alimenty - inne - kwotaWolna(d.rok, etat, CZESC_WOLNA.zaliczka, u));
  }
  const razem = grosze(alimenty + inne + zaliczka);
  return { podstawa: N, alimenty, inne, zaliczka, razem, zostaje: grosze(N - razem), wolna };
}

export interface OpisPotracen {
  glowna: string;
  podpis: string;
  podstawa: string;
  wolna: string;
  alimenty: string;
  inne: string;
  zaliczka: string;
  zostaje: string;
  uwaga: string;
}

export function opisPotracen(d: DanePotracen): OpisPotracen {
  const p = potracenia(d);
  const pelnaOchrona = d.rodzaj !== 'zlecenie' || d.chronione;
  const jakieDlugi = [d.alimenty !== null && 'alimenty', d.inne !== null && 'inne długi', d.rodzaj === 'etat' && d.zaliczka !== null && 'zaliczka od pracodawcy'].filter(Boolean).join(', ');
  const uwagi: string[] = [];
  if (!pelnaOchrona) uwagi.push('Bez ochrony z art. 833 § 2¹ KPC komornik może zająć całą kwotę ze zlecenia. Jeżeli wypłaty się powtarzają i służą Twojemu utrzymaniu albo są jedynym dochodem, poinformuj o tym komornika na piśmie i zaznacz pole w kalkulatorze.');
  else if (p.razem === 0) uwagi.push(d.rodzaj === 'zasilek' ? 'Świadczenie na rękę nie przekracza kwoty wolnej, więc nie wolno z niego nic potrącić.' : 'Kwota na rękę nie przekracza kwoty wolnej, więc nie wolno z niej nic potrącić.');
  else {
    if (d.inne !== null && p.inne === 0) uwagi.push('Na inne długi nic nie zostaje: granice i kwota wolna są już wyczerpane.');
    if (d.zaliczka !== null && d.rodzaj === 'etat' && p.zaliczka === 0) uwagi.push('Zaliczki w tym miesiącu nie da się już potrącić.');
  }
  if (d.rodzaj === 'zlecenie' && pelnaOchrona) uwagi.push('Ta ochrona działa tylko wtedy, gdy wypłaty się powtarzają i służą Twojemu utrzymaniu albo są jedynym dochodem. Zleceniodawca może o tym nie wiedzieć, więc napisz do komornika.');
  if (d.rodzaj === 'etat' && d.brutto < PLACA_MINIMALNA[d.rok].miesiecznie * d.etat) uwagi.push('To mniej niż płaca minimalna dla tego etatu. Sprawdź etat i rok.');
  if (d.alimenty !== null && d.rodzaj !== 'zasilek' && pelnaOchrona) uwagi.push('Przy alimentach nie ma kwoty wolnej: potrącić wolno do 3/5 kwoty na rękę, także z płacy minimalnej.');
  if (d.rodzaj === 'zasilek') uwagi.push(`Kwoty wolne według ZUS od ${dataPoPolsku(ZUS.od)}; następna zmiana ${dataPoPolsku(ZUS_NASTEPNE)} Jeśli ZUS sam odzyskuje składki albo nadpłacone świadczenia, granice są inne.`);
  const kwota = (dlug: Dlug, x: number) => (dlug === null ? 'nie zaznaczono' : x > 0 ? `do ${zl(x)}` : 'nic');
  // Kwota wolna, która dotyczy zaznaczonych długów (przy samych alimentach z pensji nie ma żadnej).
  const przyZaliczce = d.rodzaj === 'etat' && d.zaliczka !== null ? zl(kwotaWolna(d.rok, d.etat, CZESC_WOLNA.zaliczka, d)) : null;
  const przyInnych = d.alimenty !== null || przyZaliczce ? ' przy innych długach' : '';
  const wolna = !pelnaOchrona
    ? 'nie ma'
    : d.rodzaj === 'zasilek'
      ? [d.inne !== null && zl(ZUS.inne) + przyInnych, d.alimenty !== null && `${zl(ZUS.alimenty)} przy alimentach`].filter(Boolean).join(', ')
      : [d.inne !== null && zl(p.wolna) + przyInnych, przyZaliczce && `${przyZaliczce} przy zaliczce`].filter(Boolean).join(', ') || 'przy alimentach nie ma';
  return {
    glowna: zl(p.razem),
    podpis: `Najwyżej tyle wolno potrącić w miesiącu (${jakieDlugi}).`,
    podstawa: zl(p.podstawa),
    wolna,
    alimenty: kwota(d.alimenty, p.alimenty),
    inne: kwota(d.inne, p.inne),
    zaliczka: d.rodzaj === 'etat' ? kwota(d.zaliczka, p.zaliczka) : 'nie dotyczy',
    zostaje: zl(p.zostaje),
    uwaga: uwagi.join(' '),
  };
}
