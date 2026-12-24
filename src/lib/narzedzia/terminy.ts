// Terminy w latach i miesiącach (art. 112 Kodeksu cywilnego, w prawie pracy przez art. 300 Kodeksu pracy). Daty jako
// RRRR-MM-DD, liczone w UTC. Jedna konwencja dla wszystkich narzędzi (pakiet „wspólny kod”, 2026-11-13; decyzja w DECYZJE.md):
//
// 1. Termin od zdarzenia (dzień zdarzenia się nie wlicza: „3 miesiące od naruszenia”, „15 miesięcy od
//    rozwiązania umowy”, „5 lat od dnia wydania”): kończy się z upływem dnia, który datą odpowiada dniowi zdarzenia,
//    a gdy takiego dnia w ostatnim miesiącu nie ma, z upływem ostatniego dnia tego miesiąca (art. 112 zd. 1 KC):
//    `dodajMiesiace` (31 sierpnia + 6 miesięcy = 28 lutego, 29 lutego + 1 rok = 28 lutego).
// 2. Okres od początku dnia (pierwszy dzień się wlicza: umowa, okres próbny, urlop, staż, „3 miesiące zatrudnienia”):
//    kończy się z upływem dnia poprzedzającego dzień, który datą odpowiada pierwszemu dniowi, a gdy takiego dnia
//    w ostatnim miesiącu nie ma, z upływem ostatniego dnia tego miesiąca (art. 112 zd. 1 KC, jak w zdaniu 2 dla wieku):
//    `koniecOkresu` (1 marca + 3 miesiące = 31 maja, 31 marca + 6 miesięcy = 30 września, 30 listopada + 3 miesiące =
//    28 lutego, a w roku przestępnym 29 lutego). Pełne miesiące takiego okresu liczy `pelneMiesiace`.
// 3. Okres wypowiedzenia w tygodniach i miesiącach kończy się w sobotę albo ostatniego dnia miesiąca (art. 30 § 2^1 Kp):
//    to przepis szczególny, liczy go `wypowiedzenie.ts`.
// 4. Wiek: kolejny rok życia kończy się z początkiem dnia urodzin (art. 112 zd. 2 KC): `dodajLata(urodzenie, n)` to
//    pierwszy dzień po ukończeniu n lat.
// Regułę „dzień przed dniem odpowiadającym datą” stosuje praktyka prawa pracy (np. A. Kuźniar, „Kiedy zakończyć terminową
// umowę o pracę”, rp.pl 2012; G. Ordak, rp.pl 2016; kadry.infor.pl „Terminy w prawie pracy”). W przypadku, gdy takiego dnia
// w ostatnim miesiącu nie ma, żadne znalezione źródło nie rozstrzyga wprost: przyjmujemy literę art. 112 zd. 1 KC
// (ostatni dzień miesiąca). Drugie odczytanie (dzień przed ostatnim dniem, np. 27 lutego) strony narzędzi podają tam,
// gdzie byłoby korzystniejsze dla pracownika (limit 33 miesięcy, okres próbny).
// Odstępstwa od pkt 2 są w narzędziach opisane jako wariant bezpieczny dla pracownika, gdy przepis nie rozstrzyga
// (umowa na zastępstwo: upływ 3. miesiąca ciąży; praca cudzoziemca: okno na podjęcie pracy), a w drugą stronę szkolenie
// okresowe BHP: „do 6 (12) miesięcy od rozpoczęcia pracy” liczymy jak okres z pierwszym dniem (pkt 2), bo wychodzi wcześniej.

import { swieta } from './czas-pracy';

const DZIEN_MS = 86_400_000;

/** Czy tekst to poprawna data RRRR-MM-DD (także sprawdza, że dzień istnieje). */
export function poprawnaData(data: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return false;
  const [r, m, d] = data.split('-').map(Number);
  const t = new Date(Date.UTC(r, m - 1, d));
  return t.getUTCFullYear() === r && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

/** Termin od zdarzenia według art. 112 KC: dzień, który datą odpowiada `data`, albo ostatni dzień miesiąca (pkt 1). */
export function dodajMiesiace(data: string, miesiace: number): string {
  const [r, m, d] = data.split('-').map(Number);
  const indeks = r * 12 + (m - 1) + miesiace;
  const rok = Math.floor(indeks / 12);
  const miesiac = indeks - rok * 12;
  const ostatni = new Date(Date.UTC(rok, miesiac + 1, 0)).getUTCDate();
  return new Date(Date.UTC(rok, miesiac, Math.min(d, ostatni))).toISOString().slice(0, 10);
}

export const dodajLata = (data: string, lata: number) => dodajMiesiace(data, lata * 12);

const ostatniDzien = (rok: number, miesiac0: number) => new Date(Date.UTC(rok, miesiac0 + 1, 0)).getUTCDate();

/**
 * Ostatni dzień okresu `miesiace` miesięcy liczonego od początku dnia `od` (dzień `od` wliczony): dzień przed dniem,
 * który datą odpowiada dniowi `od`, a gdy takiego dnia w ostatnim miesiącu nie ma, ostatni dzień tego miesiąca.
 * Dla `miesiace` = 0 dzień przed `od` (okres pusty).
 */
export function koniecOkresu(od: string, miesiace: number): string {
  if (!Number.isInteger(miesiace) || miesiace < 0) throw new RangeError(`Okres: ${miesiace} miesięcy`);
  const [r, m, d] = od.split('-').map(Number);
  const indeks = r * 12 + (m - 1) + miesiace;
  const rok = Math.floor(indeks / 12);
  const miesiac0 = indeks - rok * 12;
  const ostatni = ostatniDzien(rok, miesiac0);
  if (d > ostatni) return new Date(Date.UTC(rok, miesiac0, ostatni)).toISOString().slice(0, 10);
  return new Date(Date.UTC(rok, miesiac0, d - 1)).toISOString().slice(0, 10);
}

/**
 * Pełne miesiące okresu od `od` do `ostatni` (oba dni włącznie), np. staż od pierwszego dnia pracy: największe `m`,
 * dla którego `koniecOkresu(od, m)` nie wypada po `ostatni`. Od 31 sierpnia do 28 lutego: 6 miesięcy.
 */
export function pelneMiesiace(od: string, ostatni: string): number {
  if (ostatni < od) return 0;
  const [r1, m1] = od.split('-').map(Number);
  const [r2, m2] = ostatni.split('-').map(Number);
  // Okres od 1. dnia miesiąca kończy się ostatniego dnia miesiąca, więc pełnych miesięcy bywa o jeden więcej niż różnicy.
  let m = (r2 - r1) * 12 + (m2 - m1) + 1;
  while (m > 0 && koniecOkresu(od, m) > ostatni) m--;
  return m;
}

/** Dodaje (albo odejmuje) dni kalendarzowe. */
export const dodajDni = (data: string, dni: number) => new Date(Date.parse(`${data}T00:00:00Z`) + dni * DZIEN_MS).toISOString().slice(0, 10);

/** Liczba dni od `od` do `do` (ujemna, gdy `do` jest wcześniej). */
export const dniMiedzy = (od: string, do_: string) => Math.round((Date.parse(`${do_}T00:00:00Z`) - Date.parse(`${od}T00:00:00Z`)) / DZIEN_MS);

/** Dzisiejsza data w Polsce (RRRR-MM-DD), niezależnie od strefy urządzenia. */
export const dzisWPolsce = (teraz = new Date()) =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Warsaw', year: 'numeric', month: '2-digit', day: '2-digit' }).format(teraz);

const DATA_PL = new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
/** „2027-03-15” → „15 marca 2027 r.” */
export const dataPoPolsku = (data: string) => `${DATA_PL.format(new Date(`${data}T00:00:00Z`))} r.`;

/** „Został 1 dzień”, „Zostały 2 dni”, „Zostało 5 dni”, „Zostały 22 dni” (zgoda czasownika z liczebnikiem). */
export function zostaloDni(n: number): string {
  const j = n % 10;
  const d = n % 100;
  if (n === 1) return 'Został 1 dzień';
  return `${j >= 2 && j <= 4 && (d < 12 || d > 14) ? 'Zostały' : 'Zostało'} ${n} dni`;
}

/** „za 45 dni”, „jutro”, „dziś”, „3 dni temu”. */
export function ileDni(dni: number): string {
  const n = Math.abs(dni);
  const slowo = n === 1 ? 'dzień' : 'dni';
  if (dni === 0) return 'dziś';
  if (dni === 1) return 'jutro';
  if (dni === -1) return 'wczoraj';
  return dni > 0 ? `za ${n} ${slowo}` : `${n} ${slowo} temu`;
}

// ---------------------------------------------------------------------------------------------------------------------
// Termin, który musi zachować pracownik, a art. 115 Kodeksu cywilnego (pakiet „terminy”, DECYZJE.md 2026-11-15).
// Art. 115 KC (t.j. Dz.U. 2026 poz. 795): „Jeżeli koniec terminu do wykonania czynności przypada na dzień uznany
// ustawowo za wolny od pracy lub na sobotę, termin upływa następnego dnia, który nie jest dniem wolnym od pracy ani
// sobotą.” W prawie pracy stosuje się go przez art. 300 Kp, w postępowaniu sądowym przez art. 165 § 1 KPC. Dni ustawowo
// wolne od pracy: niedziele i święta z art. 1 ustawy o dniach wolnych od pracy (`swieta` z czas-pracy.ts, z Wigilią od
// 2025 r.). Jedna konwencja dla wszystkich kalkulatorów terminów pracownika: gdy daty się różnią, wynik pokazuje
// „Zdąż do” (data bez przesunięcia, bezpieczna zawsze) i „Ostatni dzień według art. 115 KC” z jednym zdaniem, kiedy
// przesunięcie działa (`ZDANIE_ART_115`). Terminy pracodawcy i granice okresów (nie czynność pracownika) narzędzia
// podają bez przesunięcia (`BEZ_PRZESUNIECIA`).
export const ETYKIETA_ZDAZ_DO = 'Zdąż do';
export const ETYKIETA_ART_115 = 'Ostatni dzień według art. 115 KC';

/**
 * Pierwszy dzień, od którego sobota przesuwa koniec terminu: słowa „lub na sobotę” dodała do art. 115 KC ustawa
 * z 16.12.2016 r. (Dz.U. 2016 poz. 2255, art. 1 pkt 3), w mocy od 1.01.2017 r., dla terminów, które wtedy nie upłynęły
 * (art. 21). Wcześniej sobota nie była dniem ustawowo wolnym od pracy (uchwała 7 sędziów SN III CZP 8/03, SAOS 81978, pełny tekst).
 */
export const SOBOTA_ART_115_OD = '2017-01-01';
/** Jednorazowe dni ustawowo wolne spoza stałej listy świąt (ustawa z 2018 r. o ustanowieniu 12 listopada 2018 r. dniem wolnym). */
const JEDNORAZOWE_WOLNE: Record<string, string> = { '2018-11-12': 'dzień wolny 12 listopada 2018 r.' };

/**
 * Jedyne źródło reguły dni wolnych w terminach: nazwa święta z ustawy o dniach wolnych od pracy (`swieta`), dnia
 * jednorazowo wolnego, „niedziela” albo „sobota” (każda, bez względu na rok), a dla dnia roboczego null.
 */
function dzienWolny(data: string): string | null {
  const swieto = swieta(Number(data.slice(0, 4))).find((s) => s.data === data);
  if (swieto) return swieto.nazwa;
  if (JEDNORAZOWE_WOLNE[data]) return JEDNORAZOWE_WOLNE[data];
  const dt = new Date(`${data}T00:00:00Z`).getUTCDay();
  return dt === 0 ? 'niedziela' : dt === 6 ? 'sobota' : null;
}

/** Nazwa dnia, z którego art. 115 KC przesuwa koniec terminu („sobota”, „niedziela”, nazwa święta), albo null. */
export function dzienWolnyArt115(data: string): string | null {
  const p = dzienWolny(data);
  return p === 'sobota' && data < SOBOTA_ART_115_OD ? null : p;
}

/** Dzień roboczy w linijce praktycznej: od poniedziałku do piątku, bez dni ustawowo wolnych od pracy. */
export const dzienRoboczy = (data: string) => dzienWolny(data) === null;

/** Ostatni dzień roboczy (pon.–pt. bez świąt) przed `data`. */
export function ostatniDzienRoboczyPrzed(data: string): string {
  if (!poprawnaData(data)) throw new RangeError(`Błędna data: ${data}`);
  let d = dodajDni(data, -1);
  while (!dzienRoboczy(d)) d = dodajDni(d, -1);
  return d;
}

const W_DNIU = ['w niedzielę', 'w poniedziałek', 'we wtorek', 'w środę', 'w czwartek', 'w piątek', 'w sobotę'];
/** „2026-12-11” → „w piątek 11 grudnia 2026 r.” */
export const wDniu = (data: string) => `${W_DNIU[new Date(`${data}T00:00:00Z`).getUTCDay()]} ${dataPoPolsku(data)}`;

export interface TerminPracownika {
  /** Ostatni dzień z liczby dni, tygodni, miesięcy albo lat, bez przesunięcia: „zdąż do”. */
  zdazDo: string;
  /** Ostatni dzień po przesunięciu z soboty i dnia ustawowo wolnego od pracy (art. 115 KC); równy `zdazDo`, gdy to dzień roboczy. */
  wedlugArt115: string;
  /** Czy daty się różnią (koniec wypada w sobotę albo dzień wolny). */
  rozne: boolean;
  /** Dni, z których przesunięto koniec, po kolei: nazwa święta, „sobota” albo „niedziela”. */
  wolne: { data: string; powod: string }[];
}

/** Koniec terminu pracownika bez przesunięcia i po przesunięciu z art. 115 KC. */
export function terminPracownika(koniec: string): TerminPracownika {
  if (!poprawnaData(koniec)) throw new RangeError(`Błędna data końca terminu: ${koniec}`);
  const wolne: { data: string; powod: string }[] = [];
  let d = koniec;
  for (let p = dzienWolnyArt115(d); p; p = dzienWolnyArt115(d)) {
    wolne.push({ data: d, powod: p });
    d = dodajDni(d, 1);
  }
  return { zdazDo: koniec, wedlugArt115: d, rozne: d !== koniec, wolne };
}

/** Rodzaj terminu pracownika: pismo do sądu, pismo do pracodawcy albo przedawnienie roszczenia. */
export type RodzajTerminu = 'sad' | 'pracodawca' | 'przedawnienie';

const NAZWA_DNIA = (powod: string) => (powod === 'sobota' || powod === 'niedziela' ? powod : `dzień wolny od pracy (${powod})`);

/**
 * Jedno zdanie pod dwiema datami: kiedy przesunięcie działa i jak pewne jest w tym rodzaju terminu.
 * Ten sam tekst w HTML ze strony i w skrypcie przeglądarki (skrypt przepuszcza go jeszcze przez typografia()).
 */
export function zdanieArt115(t: TerminPracownika, rodzaj: RodzajTerminu): string {
  if (!t.rozne) return '';
  const dzien = `${dataPoPolsku(t.zdazDo)} to ${NAZWA_DNIA(t.wolne[0].powod)}`;
  return `${dzien}: gdy koniec terminu wypada w sobotę albo dzień ustawowo wolny od pracy, upływa on następnego dnia, który nie jest dniem wolnym ani sobotą (art. 115 Kodeksu cywilnego). ${ZDANIE_ART_115[rodzaj]}`;
}

/**
 * Jak pewne jest przesunięcie w danym rodzaju terminu (raporty/terminy/PRZEPISY.md). W SAOS (24.12.2026)
 * nie znaleźliśmy orzeczenia SN rozstrzygającego, czy art. 115 KC przesuwa termin z art. 264 Kp; I PKN 480/01 (id 81533)
 * uznaje za spóźniony pozew po sobocie 4.03.2000 r., ale sprzed zmiany z 1.01.2017 r. i bez rozważań o art. 115, więc
 * strony się na nie nie powołują. Sygnatury na stronach to
 * wyroki sądów pracy z Portalu Orzeczeń MS, sprawdzone w pełnym tekście uzasadnienia: SR w Jeleniej Górze, IV P 24/19
 * (pozew z art. 264 Kp, koniec w sobotę i niedzielę), SR Szczecin-Centrum, IX P 280/20 (sprzeciw od kary, Poniedziałek
 * Wielkanocny), SO w Łodzi, VII Pa 90/16 (do sprzeciwu nie stosuje się art. 165 § 2 KPC), SR dla Wrocławia-Śródmieścia,
 * IV P 553/24 (dni wolne bez znaczenia dla upływu przedawnienia z art. 291 Kp) i SO Warszawa-Praga, VII P 41/22
 * (przy roszczeniu z art. 442¹ KC, nie z art. 291 Kp; tylko w raporcie). Uchwała 7 sędziów SN z 22.05.2024 r., III CZP 21/23,
 * przytoczona w IV P 553/24 (art. 115 KC nie dotyczy upływu przedawnienia), jest do sprawdzenia ręcznie.
 */
export const ZDANIE_ART_115: Record<RodzajTerminu, string> = {
  sad: 'Sądy pracy stosują to przesunięcie przy odwołaniach z art. 264 Kodeksu pracy (np. Sąd Rejonowy w Jeleniej Górze, IV P 24/19), a inne pozwy z Kodeksu pracy mają tę samą konstrukcję; bezpieczniej jednak zdążyć do pierwszej daty.',
  pracodawca: 'Sąd Rejonowy Szczecin-Centrum zastosował je do sprzeciwu od kary (IX P 280/20) i do wniosku o sprostowanie świadectwa (IX P 666/18), ale bezpieczniej przyjąć, że pismo musi w tym dniu dotrzeć do pracodawcy (przy sprzeciwie tak Sąd Okręgowy w Łodzi, VII Pa 90/16), i zdążyć do pierwszej daty.',
  przedawnienie: 'Przy przedawnieniu to przesunięcie jest wątpliwe: przedawnienie biegnie samo, a nie jest terminem do wykonania czynności, i Sąd Rejonowy dla Wrocławia-Śródmieścia uznał, że dni wolne nie mają znaczenia dla upływu przedawnienia z art. 291 Kodeksu pracy (IV P 553/24); pozew złóż najpóźniej w pierwszej dacie.',
};

/**
 * Linijka praktyczna pod datą „Zdąż do”, gdy ta data wypada w sobotę, niedzielę albo dzień ustawowo wolny od pracy
 * (DECYZJE.md, 2026-11-15, runda 9; raporty/terminy3/PRZEPISY.md). Bez trzeciej daty prawnej: termin nadal upływa
 * w dniu „Zdąż do” (albo według art. 115 KC później), a linijka mówi tylko, jak go realnie dotrzymać.
 * - `pracodawca`: pismo musi dojść do pracodawcy (art. 61 § 1 KC przez art. 300 Kp; nadanie na poczcie nie wystarcza:
 *   SR Szczecin-Centrum IX P 762/20, SO w Łodzi VII Pa 90/16), a w dzień wolny biuro zwykle jest nieczynne, więc ostatni
 *   dzień roboczy przed tą datą (pon.–pt. bez świąt), nazwany wprost, jako rada „bezpieczniej”, a nie termin; grafiku
 *   zakładu nie znamy, stąd „jeśli zakład nie przyjmuje pism tego dnia” (przepisu o przyjmowaniu pism w sobotę brak).
 * - `sad`: oddanie pisma w placówce operatora świadczącego pocztowe usługi powszechne (operator wyznaczony z art. 3 pkt 13
 *   Prawa pocztowego, na lata 2026–2035 Poczta Polska) jest równoznaczne z wniesieniem do sądu (art. 165 § 2 KPC), także
 *   w dzień wolny, jeśli placówka jest czynna; liczy się dowód nadania, a kurier tego skutku nie ma.
 * - `przedawnienie`: jak `sad` (pozew nadany na poczcie przerywa bieg przedawnienia z dniem nadania: SA w Warszawie
 *   VI ACa 1552/13, V ACa 1254/17), z ostrzeżeniem z konwencji: przesunięcie z art. 115 KC jest przy przedawnieniu wątpliwe.
 * - `odwolanie-zus`: odwołanie od decyzji ZUS jest pismem procesowym, wnosi się je do oddziału, który wydał decyzję
 *   (art. 477⁹ § 1 KPC, art. 83 ust. 5 ustawy o systemie ubezpieczeń społecznych); sądy liczą termin od dnia nadania
 *   (sądy uznają dzień nadania za dzień wniesienia: SA w Gdańsku III AUz 11/18, SO w Gdańsku VII U 2743/12).
 * - `zastrzezenia-zus` (art. 68e ust. 4 ustawy zasiłkowej) i `orzeczenie-lekarskie` (§ 5 ust. 3 rozporządzenia o badaniach):
 *   przepisy nie mówią, czy nadanie na poczcie zachowuje termin, więc jak przy piśmie do pracodawcy: ma dotrzeć.
 * Sobota przed 1.01.2017 r. też dostaje linijkę: art. 115 KC jej wtedy nie przesuwał, ale biuro i tak bywa nieczynne.
 * Z `dzis` po dniu „Zdąż do” linijki nie ma: rada o tym dniu jest już nieaktualna, a stan terminu podaje status. Gdy pismo
 * ma dotrzeć, a ostatni dzień roboczy już minął (dziś dzień wolny przed „Zdąż do” albo sam ten dzień), linijka mówi, kiedy
 * ten dzień był, i radzi złożyć pismo jak najszybciej.
 * Gdy wywołujący przekaże `rozne: false` (odmowa bez pouczenia: koniec okresu wypowiedzenia, którego nie przesuwamy), linijka
 * nie podaje dnia z art. 115 KC. `sprostowanie` to wniosek z art. 97 § 2¹ Kp: przepis nie mówi, czy wystarczy nadanie.
 * Ten sam tekst w HTML ze strony i w skrypcie przeglądarki (skrypt przepuszcza go jeszcze przez typografia()).
 */
export type RodzajLinijki = RodzajTerminu | 'sprostowanie' | 'odmowa' | 'odwolanie-zus' | 'zastrzezenia-zus' | 'orzeczenie-lekarskie';

type Dotarcie = 'pracodawca' | 'sprostowanie' | 'odmowa' | 'zastrzezenia-zus' | 'orzeczenie-lekarskie';
/**
 * Pisma, które muszą dotrzeć do adresata: warunek („gdy adresat tego dnia nie przyjmuje pism”; weryfikacja prawna P-2 i P-6:
 * art. 61 § 1 KC wymaga tylko dojścia, a dnia roboczego nie wymaga żaden przepis), co złożyć i dlaczego nie wystarcza nadanie.
 * Odmowa z art. 42 § 3 Kp to oświadczenie bez wymaganej formy (P-8), stąd „najlepiej na piśmie”.
 */
const DOTARCIE: Record<Dotarcie, { gdy: string; co: string; bo: string }> = {
  pracodawca: {
    gdy: 'Jeśli zakład nie przyjmuje pism tego dnia',
    co: 'pismo do pracodawcy',
    bo: 'liczy się dzień, w którym pismo do niego dotrze, a nie dzień nadania (art. 61 § 1 Kodeksu cywilnego)',
  },
  sprostowanie: {
    gdy: 'Jeśli zakład nie przyjmuje pism tego dnia',
    co: 'wniosek do pracodawcy',
    bo: 'Kodeks pracy nie mówi, czy wystarczy nadanie na poczcie, więc przyjmij, że liczy się dzień, w którym wniosek do niego dotrze',
  },
  odmowa: {
    gdy: 'Jeśli zakład nie przyjmuje pism tego dnia',
    co: 'odmowę (najlepiej na piśmie)',
    bo: 'liczy się dzień, w którym odmowa dotrze do pracodawcy, a nie dzień nadania (art. 61 § 1 Kodeksu cywilnego)',
  },
  'zastrzezenia-zus': {
    gdy: 'Jeśli tego dnia nie da się ich złożyć osobiście',
    co: 'zastrzeżenia',
    bo: 'ustawa nie mówi, czy wystarczy nadanie na poczcie, więc przyjmij, że liczy się dzień, w którym dotrą',
  },
  'orzeczenie-lekarskie': {
    gdy: 'Jeśli jednostka medycyny pracy, w której wydano orzeczenie, nie jest czynna tego dnia',
    co: 'odwołanie',
    bo: 'rozporządzenie nie mówi, czy wystarczy nadanie na poczcie',
  },
};

const DZIEN_TYGODNIA = ['niedziela', 'poniedziałek', 'wtorek', 'środa', 'czwartek', 'piątek', 'sobota'];

export function linijkaDniaWolnego(t: Pick<TerminPracownika, 'zdazDo'> & Partial<Pick<TerminPracownika, 'rozne'>>, rodzaj: RodzajLinijki, dzis?: string): string {
  if (!poprawnaData(t.zdazDo)) throw new RangeError(`Błędna data „Zdąż do”: ${t.zdazDo}`);
  const powod = dzienWolny(t.zdazDo);
  if (!powod || (dzis !== undefined && dzis > t.zdazDo)) return '';
  const art115 = terminPracownika(t.zdazDo);
  const dzien = `To ${powod === 'sobota' || powod === 'niedziela' ? powod : JEDNORAZOWE_WOLNE[t.zdazDo] ? 'dzień wolny od pracy' : `dzień wolny od pracy (${powod})`}.`;
  if (rodzaj === 'pracodawca' || rodzaj === 'sprostowanie' || rodzaj === 'odmowa' || rodzaj === 'zastrzezenia-zus' || rodzaj === 'orzeczenie-lekarskie') {
    const d = DOTARCIE[rodzaj];
    const roboczy = ostatniDzienRoboczyPrzed(t.zdazDo);
    // Dzień roboczy już minął (dziś to dzień wolny przed „Zdąż do” albo ten dzień): ta sama zasada, bez rady na przeszłość.
    if (dzis !== undefined && dzis > roboczy) {
      const nazwa = DZIEN_TYGODNIA[new Date(`${roboczy}T00:00:00Z`).getUTCDay()];
      // Audyt A-1: rada „zdąż do pierwszej daty” jest już nie do spełnienia, więc wprost dzień z art. 115 KC, gdy jest późniejszy.
      const dalej = art115.rozne && t.rozne !== false ? ` Według art. 115 Kodeksu cywilnego ostatni dzień to ${DZIEN_TYGODNIA[new Date(`${art115.wedlugArt115}T00:00:00Z`).getUTCDay()]} ${dataPoPolsku(art115.wedlugArt115)}` : '';
      return `${dzien} Ostatnim dniem roboczym przed tą datą był${nazwa === 'środa' ? 'a' : ''} ${nazwa} ${dataPoPolsku(roboczy)} Złóż ${d.co} jak najszybciej, najlepiej osobiście: ${d.bo}.${dalej}`;
    }
    return `${dzien} ${d.gdy}, bezpieczniej złóż ${d.co} najpóźniej w ostatnim dniu roboczym przed tą datą, czyli ${wDniu(roboczy)}: ${d.bo}.`;
  }
  const pismo = rodzaj === 'przedawnienie' ? 'pozew' : rodzaj === 'odwolanie-zus' ? 'odwołanie' : 'pismo';
  const dokad =
    rodzaj === 'odwolanie-zus'
      ? ', w liście do oddziału ZUS, który wydał decyzję: sądy uznają wtedy dzień nadania za dzień wniesienia odwołania'
      : `: nadanie jest równoznaczne z wniesieniem ${pismo === 'pozew' ? 'pozwu' : 'pisma'} do sądu`;
  const poczta = `Tego dnia możesz jeszcze nadać ${pismo} w placówce Poczty Polskiej (operatora wyznaczonego), jeśli jest czynna${dokad} (art. 165 § 2 Kodeksu postępowania cywilnego). Zachowaj potwierdzenie nadania; przesyłka nadana u kuriera tego skutku nie ma.`;
  // Audyt A-4: sobota sprzed 2017 r. nie przesuwała się wcale, więc wtedy bez zdania o wątpliwym przesunięciu.
  if (rodzaj === 'przedawnienie')
    return `${dzien} ${poczta}${art115.rozne ? ' Nie odkładaj pozwu na następny dzień roboczy: przy przedawnieniu przesunięcie z art. 115 Kodeksu cywilnego jest wątpliwe.' : ''}`;
  return `${dzien} ${poczta}`;
}

/**
 * Jedno zdanie pod listą terminów przedawnienia, gdy którakolwiek pozycja ma drugą datę według art. 115 KC, a zdanie
 * `zdanieArt115` dotyczy tylko głównej daty (albo jej nie ma, bo główna data to dzień roboczy). Audyt jakości 4 (C-1, C-3).
 */
export const UWAGA_ART_115_LISTA =
  'Daty „według art. 115 KC” to dzień po przesunięciu końca z soboty albo dnia ustawowo wolnego od pracy; przy przedawnieniu to przesunięcie jest wątpliwe (przedawnienie biegnie samo), więc pozew złóż najpóźniej w pierwszej dacie.';

/** Jedno zdanie, dlaczego terminy pracodawcy i granice okresów podajemy bez przesunięcia. */
export const BEZ_PRZESUNIECIA = {
  pracodawca: 'Terminy pracodawcy podajemy według przepisu, bez przesunięcia z soboty i dnia wolnego. Czy art. 115 Kodeksu cywilnego przesuwa je na następny dzień roboczy, przepisy wprost nie mówią, a orzeczeń nie znaleźliśmy; pracodawca może się na to powoływać, więc czynność w najbliższym dniu roboczym po dacie z przepisu nie musi oznaczać spóźnienia.',
  okres: 'Koniec okresu podajemy bez przesunięcia z soboty i dnia wolnego: art. 115 Kodeksu cywilnego dotyczy terminów do wykonania czynności, a nie okresów, które po prostu mijają.',
};

/**
 * Gdzie jest dzień `dzis` względem terminu pracownika: przed końcem „zdąż do” (`dni` do niego), już po nim, ale nie po
 * dniu z art. 115 KC (`dni` do tego dnia), albo po obu (`dni` ujemne, od dnia z art. 115 KC).
 */
export function fazaTerminu(t: TerminPracownika, dzis: string): { faza: 'w-terminie' | 'tylko-art-115' | 'po-terminie'; dni: number } {
  if (dzis <= t.zdazDo) return { faza: 'w-terminie', dni: dniMiedzy(dzis, t.zdazDo) };
  if (dzis <= t.wedlugArt115) return { faza: 'tylko-art-115', dni: dniMiedzy(dzis, t.wedlugArt115) };
  return { faza: 'po-terminie', dni: dniMiedzy(dzis, t.wedlugArt115) };
}
