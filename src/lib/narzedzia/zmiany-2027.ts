// Zmiany w prawie pracy, zasiłkach i podatku od stycznia 2027 r. dla ludzi z hali: lista filtrowana sytuacją czytelnika.
// Przegląd: wszystkie akty z Dziennika Ustaw 2025 i 2026 z datą wejścia w życie od 20 grudnia 2026 r. do 1 kwietnia 2027 r.
// (API Sejmu, stan na 24 grudnia 2026 r., pozycje do 1768) i obwieszczenia na 2027 r. z Monitora Polskiego.
// - płaca minimalna 4950 zł i stawka godzinowa 32,30 zł: § 1 i 2 rozporządzenia RM z 14 września 2026 r. (Dz.U. 2026
//   poz. 1213); na część etatu proporcjonalnie (art. 8 ust. 1 ustawy o minimalnym wynagrodzeniu); limit odprawy
//   15-krotność płacy minimalnej (art. 8 ust. 4 ustawy o zwolnieniach grupowych);
// - ustawa z 18 grudnia 2025 r. (Dz.U. 2026 poz. 26), art. 43 pkt 3: od 1 stycznia 2027 r. art. 9 ust. 4 i art. 17
//   ust. 1d–1e ustawy zasiłkowej oraz art. 85c–85j ustawy systemowej (orzeczenia ZUS, sprzeciw bez komisji lekarskiej);
//   art. 38 ust. 1: nowe zasady także w sprawach wszczętych i niezakończonych;
// - art. 477^14 § 2^1–2^3 KPC (Dz.U. 2026 poz. 1608): wejście w życie po 30 dniach od ogłoszenia 3 grudnia 2026 r., czyli
//   3 stycznia 2027 r.; do odwołań wniesionych wcześniej dawny § 2^1, a § 2^2–2^3 się nie stosuje (art. 2);
// - § 30a ogólnych przepisów BHP (Dz.U. 2026 poz. 927): 11 stycznia 2027 r.;
// - ulga na internet: Dz.U. 2026 poz. 1541, art. 1 (uchylenie art. 26 ust. 1 pkt 6a), art. 4 ust. 1 i art. 5 ust. 1;
// - kierowcy cystern: M.P. 2026 poz. 1251, do 16 stycznia 2027 r.;
// - Krajowa Ewidencja Układów Zbiorowych Pracy: M.P. 2026 poz. 1236 (1 lutego 2027 r.), art. 32 ust. 2 i art. 52 ust. 2
//   ustawy z 5 listopada 2025 r. (Dz.U. 2025 poz. 1661); tekst układu od pracodawcy: art. 18 ust. 1 pkt 2;
// - karta pobytu z art. 42c ustawy o pomocy obywatelom Ukrainy: wniosek złożony do 4 marca 2027 r. daje legalny pobyt do
//   decyzji (art. 42x); nie jest to koniec składania wniosków (komunikat Urzędu do Spraw Cudzoziemców z 17 grudnia 2026 r.);
// - renta wdowia: 25% zamiast 15% od 1 stycznia 2027 r. (art. 13 ustawy z 26 lipca 2024 r., Dz.U. 2024 poz. 1243; art. 95a
//   ustawy o emeryturach i rentach z FUS);
// - PPK: co 4 lata od 1 kwietnia wpłaty wracają mimo rezygnacji (art. 23 ust. 5–9 ustawy o PPK). Ustawa nie podaje roku:
//   ust. 5 i 6 weszły w życie 1 stycznia 2023 r. (art. 144 pkt 4, Dz.U. 2018 poz. 2215), więc kolejne lata to 2023 i 2027;
// - imienne zezwolenia na wózki od pracodawcy: § 18 pkt 2 i 3 rozporządzenia o wózkach (Dz.U. 2020 poz. 852); daty
//   i zastrzeżenia z zezwolenie-wozek.ts.
// Czego nie wpisujemy: projektów i ustaw nieogłoszonych. Ustawy budżetowej na 2027 r. (stopy składek na FP, FS i FGŚP) nie
// było w Dzienniku Ustaw 24 grudnia 2026 r.
import { PLACA_MINIMALNA } from '../../data/prawo';
import { odmiana } from '../redakcja';
import { minimalnaPodstawa } from './chorobowe';
import { liczba, zl } from './format';
import { dataPoPolsku, dniMiedzy } from './terminy';
import { PROGI_ZEZWOLEN, okresWystawienia } from './zezwolenie-wozek';

export const SYTUACJE = {
  umowa: 'Umowa o pracę',
  zlecenie: 'Zlecenie',
  zus: 'L4 albo sprawa w ZUS',
  upal: 'Praca w upale',
  wozek: 'Wózek widłowy',
  pit: 'Roczny PIT',
  emerytura: 'Emerytura albo renta',
  kierowca: 'Jazda cysterną z paliwem',
  ukraina: 'Status UKR',
} as const;
export type Sytuacja = keyof typeof SYTUACJE;

export interface Zmiana {
  id: string;
  /** Pierwszy dzień obowiązywania (RRRR-MM-DD). */
  od: string;
  /** Ostatni dzień, gdy zmiana albo termin się kończy. */
  do?: string;
  /** Data „do” to termin na wniosek, a nie koniec przepisu. */
  termin?: boolean;
  /** Co się kończy w dniu „do”; do zdania o najbliższej dacie. */
  coDo?: string;
  sytuacje: Sytuacja[];
  tytul: string;
  opis: string;
  przepis: string;
  /** Narzędzie, które liczy albo wyjaśnia szczegóły: slug z rejestru, tekst linku i ewentualna kotwica na tej stronie. */
  link: { slug: string; tekst: string; kotwica?: string };
}

const p = PLACA_MINIMALNA[2027];
const p26 = PLACA_MINIMALNA[2026];
const kwota = (x: number) => `${liczba(x)} zł`;
/** Zezwolenia na wózki według punktu § 18: 2 (z lat 2005–2014) i 3 (od 2015 r.). */
const zezwolenie = (punkt: 2 | 3) => PROGI_ZEZWOLEN.find((x) => x.punkt === punkt)!;

export const ZMIANY: Zmiana[] = [
  {
    id: 'placa-minimalna',
    od: '2027-01-01',
    sytuacje: ['umowa'],
    tytul: `Płaca minimalna ${kwota(p.miesiecznie)} brutto`,
    opis: `W 2026 r. było ${kwota(p26.miesiecznie)}. Na część etatu kwota jest proporcjonalna, na pół etatu ${kwota(p.miesiecznie / 2)}. Rosną też kwoty liczone od płacy minimalnej, na przykład najwyższa odprawa z ustawy o zwolnieniach grupowych: ${kwota(15 * p.miesiecznie)}.`,
    przepis: '§ 1 rozporządzenia, Dz.U. 2026 poz. 1213',
    link: { slug: 'placa-minimalna', tekst: 'Sprawdź, czy pensja nie jest za niska' },
  },
  {
    id: 'stawka-godzinowa',
    od: '2027-01-01',
    sytuacje: ['zlecenie'],
    tytul: `Minimalna stawka na zleceniu ${zl(p.stawkaGodzinowa)} brutto`,
    opis: `Tyle wynosi najniższa stawka za godzinę zlecenia i umowy o świadczenie usług. W 2026 r. było ${zl(p26.stawkaGodzinowa)}. Wyjątek: samodzielny wybór miejsca i czasu pracy przy samej prowizji.`,
    przepis: '§ 2 rozporządzenia, Dz.U. 2026 poz. 1213; art. 8d ust. 1 pkt 1 ustawy o minimalnym wynagrodzeniu',
    link: { slug: 'zlecenie-netto', tekst: 'Policz zlecenie na rękę' },
  },
  {
    id: 'l4-dwie-prace',
    od: '2027-01-01',
    sytuacje: ['umowa', 'zlecenie', 'zus'],
    tytul: 'Dwie prace: L4 może objąć tylko jedną',
    opis: 'Jeśli mimo choroby możesz wykonywać drugą pracę ze względu na jej rodzaj (na przykład przy biurku), możesz zażądać, żeby lekarz nie wystawił z niej zwolnienia. Lekarz może to zrobić, ale nie musi. Gdy masz L4 z obu prac, praca w którejkolwiek grozi utratą zasiłku. Pracodawcę z drugiej pracy, który sam wypłaca zasiłki (zgłasza do ubezpieczenia ponad 20 osób), informujesz o okresie L4.',
    przepis: 'art. 17 ust. 1 i 1c–1e oraz art. 61 ust. 1 pkt 1 ustawy zasiłkowej',
    link: { slug: 'co-wolno-na-l4', tekst: 'Sprawdź, co wolno na L4' },
  },
  {
    id: 'okres-zasilkowy',
    od: '2027-01-01',
    sytuacje: ['zus'],
    tytul: 'Jeden limit dni na L4 przy kilku pracach',
    opis: 'Okres zasiłkowy to limit dni na L4: zwykle 182, a w ciąży i przy gruźlicy 270. Przy kilku pracach jest jeden wspólny limit, także gdy z jednej z nich nie masz zwolnienia.',
    przepis: 'art. 8 ust. 1 i art. 9 ust. 4 ustawy zasiłkowej',
    link: { slug: 'okres-zasilkowy', tekst: 'Policz 182 albo 270 dni' },
  },
  {
    id: 'najnizszy-zasilek',
    od: '2027-01-01',
    sytuacje: ['umowa', 'zus'],
    tytul: 'Wyższy najniższy zasiłek chorobowy',
    opis: `Na pełnym etacie zasiłek liczy się co najmniej od płacy minimalnej po odjęciu 13,71% składek. Od stycznia to ok. ${kwota(Math.round(minimalnaPodstawa(2027)))} zamiast ${kwota(Math.round(minimalnaPodstawa(2026)))} za miesiąc; zasiłek to 80% albo 100% tej kwoty. Przy jednej pracy inne zasady L4 na początku roku się nie zmieniają.`,
    przepis: 'art. 45 ust. 1 ustawy zasiłkowej; Dz.U. 2026 poz. 1213',
    link: { slug: 'kalkulator-l4', tekst: 'Policz pieniądze z L4' },
  },
  {
    id: 'orzeczenia-zus',
    od: '2027-01-01',
    sytuacje: ['zus'],
    tytul: 'Sprzeciw w ZUS bez komisji lekarskiej',
    opis: 'Na sprzeciw od orzeczenia lekarza orzecznika masz nadal 14 dni od doręczenia. Rozpatrzy go inny lekarz orzecznik; sprawę szczególnie skomplikowaną może dostać trzech lekarzy. ZUS ma na orzeczenie 30 dni od wszczęcia postępowania, bez czasu na uzupełnienie dokumentów i badanie; po terminie możesz wnieść ponaglenie. Dotyczy to też spraw w toku. Od orzeczenia z kontroli L4 sprzeciwu nie ma.',
    przepis: 'art. 85e ust. 4–9 i art. 85f ustawy o systemie ubezpieczeń społecznych; art. 38 ust. 1 ustawy, Dz.U. 2026 poz. 26',
    link: { slug: 'sprzeciw-od-orzeczenia-zus', tekst: 'Policz termin i weź wzór sprzeciwu' },
  },
  {
    id: 'renta-wdowia',
    od: '2027-01-01',
    sytuacje: ['emerytura'],
    tytul: 'Renta wdowia: 25% zamiast 15%',
    opis: 'Przy prawie do renty rodzinnej po małżonku i do własnej emerytury albo renty dostajesz jedno świadczenie w całości i 25% drugiego (do końca 2026 r. 15%). Warunki: wiek emerytalny, wspólność małżeńska do śmierci małżonka, prawo do renty rodzinnej nabyte najwcześniej 5 lat przed tym wiekiem i brak nowego małżeństwa. Suma nie przekroczy trzykrotności najniższej emerytury.',
    przepis: 'art. 95a ust. 1–4 ustawy o emeryturach i rentach z FUS; art. 13 ustawy, Dz.U. 2024 poz. 1243',
    link: { slug: 'dorabianie-do-renty', tekst: 'Sprawdź, ile wolno dorobić' },
  },
  {
    id: 'zezwolenia-wozki',
    od: '2027-01-01',
    sytuacje: ['wozek'],
    tytul: 'Wózki: kończą się zezwolenia od pracodawcy',
    opis: `Imienne zezwolenie na wózek, które pracodawca wystawił ${okresWystawienia(zezwolenie(2))}, jest ważne najdłużej do ${dataPoPolsku(zezwolenie(2).waznoDo)} Wystawione ${okresWystawienia(zezwolenie(3))}: najdłużej do ${dataPoPolsku(zezwolenie(3).waznoDo)} Potem do obsługi wózka podnośnikowego z mechanicznym podnoszeniem potrzebne jest zaświadczenie UDT. Przepis nie przewiduje przedłużenia zezwolenia, a gdy jest na nim wcześniejsza data końca, liczy się ona.`,
    przepis: '§ 18 pkt 2 i 3 rozporządzenia o wózkach jezdniowych z napędem silnikowym, Dz.U. 2020 poz. 852',
    link: { slug: 'waznosc-uprawnien-udt', tekst: 'Sprawdź, do kiedy zezwolenie jest ważne' },
  },
  {
    id: 'internet',
    od: '2027-01-01',
    sytuacje: ['pit'],
    tytul: 'Koniec ulgi na internet',
    opis: 'W zeznaniu za 2026 r. odliczysz ją, jeśli robisz to pierwszy raz albo drugi rok z rzędu. Za 2027 r. już nie, chyba że za 2026 r. odliczasz ją pierwszy raz: wtedy także za 2027 r.',
    przepis: 'art. 26 ust. 6h ustawy o PIT; art. 1, art. 4 ust. 1 i art. 5 ust. 1 ustawy, Dz.U. 2026 poz. 1541',
    link: { slug: 'zwrot-podatku-pit-37', tekst: 'Policz zwrot podatku' },
  },
  {
    id: 'krwiodawcy',
    od: '2027-01-01',
    sytuacje: ['pit'],
    tytul: 'Krwiodawcy: podwójne odliczenie w PIT',
    opis: 'Honorowi dawcy krwi odliczą od dochodu z 2027 r. podwojoną kwotę rekompensaty za każdy litr krwi lub jej składników. W zeznaniu za 2026 r. jeszcze po dawnemu, pojedynczą. Limit 6% dochodu razem z innymi darowiznami zostaje.',
    przepis: 'art. 26 ust. 1 pkt 9 lit. c i ust. 5 ustawy o PIT; art. 1 pkt 1 i art. 4 ust. 1 ustawy, Dz.U. 2026 poz. 1541',
    link: { slug: 'zwrot-podatku-pit-37', tekst: 'Policz zwrot podatku' },
  },
  {
    id: 'odwolania-zus',
    od: '2027-01-03',
    sytuacje: ['zus'],
    tytul: 'Sąd może cofnąć do ZUS więcej decyzji',
    opis: 'Dotyczy decyzji, która kończy sprawę bez pełnego rozstrzygnięcia, albo decyzji wydanej z rażącym naruszeniem procedury (z wyjątkiem pierwszej decyzji o prawie do świadczenia). Sąd może ją uchylić, a ZUS rozpatruje wtedy sprawę od nowa. Dotąd przy rażącym naruszeniu procedury sąd musiał uchylić decyzję, która obniżała świadczenie albo nakładała zobowiązanie; teraz może. Do odwołań wniesionych przed 3 stycznia 2027 r. stosuje się dawny przepis.',
    przepis: 'art. 477¹⁴ § 2¹ i 2² Kodeksu postępowania cywilnego; art. 2 ustawy, Dz.U. 2026 poz. 1608',
    link: { slug: 'sprzeciw-od-orzeczenia-zus', tekst: 'Jak odwołać się od decyzji ZUS' },
  },
  {
    id: 'upal',
    od: '2027-01-11',
    sytuacje: ['umowa', 'zlecenie', 'upal'],
    tytul: 'Górna granica temperatury w pracy',
    opis: 'Najwyżej 35°C w pomieszczeniu i 32°C na otwartej przestrzeni przy dużym wysiłku, chyba że nie pozwalają na to względy technologiczne. Gdy przez pogodę jest goręcej, pracy nie wolno wykonywać. Te progi nie dotyczą m.in. ruchu ciągłego i transportu. Gdy przez pogodę jest powyżej 28°C w pomieszczeniu (25°C przy dużym wysiłku albo na otwartej przestrzeni), pracodawca musi ograniczyć skutki upału. Bezpieczne warunki pracy należą się też na zleceniu w zakładzie.',
    przepis: '§ 30a ogólnych przepisów BHP, Dz.U. 2026 poz. 927; art. 304 § 1 Kodeksu pracy',
    link: { slug: 'temperatura-w-pracy', tekst: 'Sprawdź temperaturę' },
  },
  {
    id: 'uklady-zbiorowe',
    od: '2027-02-01',
    sytuacje: ['umowa'],
    tytul: 'Ewidencja układów zbiorowych pracy',
    opis: 'Układ zbiorowy to umowa pracodawcy ze związkami zawodowymi, na przykład o płacach i dodatkach. Od 1 lutego 2027 r. działa krajowa ewidencja takich układów, a treść układu można z niej dostać jako informację publiczną. Pracodawca, który już ma układ, zgłasza go w ciągu roku. Niezależnie od ewidencji pracodawca udostępnia Ci na żądanie tekst układu, który Cię obejmuje.',
    przepis: 'art. 18 ust. 1 pkt 2, art. 32 ust. 2 i art. 52 ust. 2 ustawy, Dz.U. 2025 poz. 1661; M.P. 2026 poz. 1236',
    link: { slug: 'informacja-o-warunkach-zatrudnienia', tekst: 'Co pracodawca przekazuje Ci na początku pracy' },
  },
  {
    id: 'ppk',
    od: '2027-04-01',
    sytuacje: ['umowa', 'zlecenie'],
    tytul: 'PPK: wpłaty wracają mimo rezygnacji',
    opis: 'Co 4 lata, od 1 kwietnia, pracodawca znów potrąca wpłaty do PPK osobom, które wcześniej zrezygnowały. Pierwszy raz było tak w 2023 r., więc kolejny wypada w 2027 r. Pracodawca uprzedza do końca lutego. Nie chcesz wpłat (zwykle 2% pensji): składasz nową pisemną rezygnację. Po ukończeniu 55 lat wpłaty wracają tylko na Twój wniosek do końca lutego, a po 70 latach wcale.',
    przepis: 'art. 23 ust. 2, 4–6, 8 i 9 oraz art. 27 ust. 1 ustawy o PPK',
    link: { slug: 'kalkulator-ppk', tekst: 'Policz, ile zabiera i daje PPK' },
  },
  {
    // „od” nie pokazujemy: liczy się tylko ostatni dzień wniosku z ochroną legalności pobytu.
    id: 'karta-ukr',
    od: '2026-03-05',
    do: '2027-03-04',
    termin: true,
    coDo: 'ostatni dzień na wniosek o kartę pobytu, który daje legalny pobyt do decyzji',
    sytuacje: ['ukraina'],
    tytul: 'Karta pobytu dla osób ze statusem UKR',
    opis: 'Wniosek złożony przez internet do 4 marca 2027 r. daje legalny pobyt do odbioru karty albo ostatecznej decyzji. Później też można go złożyć, ale bez tej ochrony. Warunki: status UKR 4 czerwca 2025 r. i w dniu wniosku oraz bez przerwy przez co najmniej 365 dni. Karta to pobyt czasowy na 3 lata i praca bez zezwolenia.',
    przepis: 'art. 42c, 42f ust. 1, 42p, 42r, 42v i 42x ustawy o pomocy obywatelom Ukrainy; komunikat Urzędu do Spraw Cudzoziemców z 17 grudnia 2026 r.',
    link: { slug: 'praca-cudzoziemca', tekst: 'Sprawdź podstawę pracy' },
  },
  {
    id: 'cysterny',
    od: '2026-12-18',
    do: '2027-01-16',
    coDo: 'koniec dłuższej jazdy cystern z paliwem',
    sytuacje: ['kierowca'],
    tytul: 'Cysterny z paliwem: czasowo dłuższa jazda',
    opis: 'Tylko do 16 stycznia 2027 r. kierowcy z zaświadczeniem ADR na cysterny, którzy wożą paliwa płynne po Polsce, mogą jechać do 11 godzin dziennie, 60 w tygodniu i 96 w dwóch tygodniach, z przerwą co najmniej 45 minut po 5,5 godziny jazdy. Skorzystanie z odstępstwa wpisujesz odręcznie na wykresówce albo wydruku z tachografu.',
    przepis: 'obwieszczenie Ministra Infrastruktury, M.P. 2026 poz. 1251',
    link: { slug: 'czas-jazdy-kierowcy', tekst: 'Zwykłe limity czasu jazdy' },
  },
];

/** Zmiany dla zaznaczonych sytuacji; nic nie zaznaczono: wszystkie. Kolejność jak w ZMIANY (stałe według daty, czasowe na końcu). */
export function zmianyDla(sytuacje: readonly Sytuacja[]): Zmiana[] {
  if (!sytuacje.length) return ZMIANY;
  return ZMIANY.filter((z) => z.sytuacje.some((s) => sytuacje.includes(s)));
}

export type Stan = 'przed' | 'trwa' | 'koniec';

export function stanZmiany(z: Zmiana, dzis: string): Stan {
  if (z.do && dzis > z.do) return 'koniec';
  return dzis < z.od ? 'przed' : 'trwa';
}

const zaDni = (n: number) => (n === 1 ? 'jutro' : `za ${odmiana(n, ['dzień', 'dni', 'dni'])}`);

/** „Od 1 stycznia 2027 r. (za 8 dni)”, „Od 1 stycznia 2027 r., już obowiązuje”, „Do 4 marca 2027 r. (za 70 dni)”, „Nieaktualne: …”. */
export function kiedy(z: Zmiana, dzis: string): string {
  const s = stanZmiany(z, dzis);
  if (z.do) {
    const koniec = dataPoPolsku(z.do);
    if (z.termin) {
      if (s === 'koniec') return `Nieaktualne: termin minął ${koniec}`;
      return dzis === z.do ? `Do ${koniec}, to dziś` : `Do ${koniec} (${zaDni(dniMiedzy(dzis, z.do))})`;
    }
    const zakres = `d ${dataPoPolsku(z.od)} do ${koniec}`;
    if (s === 'koniec') return `Nieaktualne: obowiązywało o${zakres}`;
    return s === 'przed' ? `O${zakres} (${zaDni(dniMiedzy(dzis, z.od))})` : `O${zakres}, teraz obowiązuje`;
  }
  const od = `Od ${dataPoPolsku(z.od)}`;
  if (s === 'przed') return `${od} (${zaDni(dniMiedzy(dzis, z.od))})`;
  return dzis === z.od ? `${od}, od dziś` : `${od}, już obowiązuje`;
}

export interface OpisZmian {
  /** „8 zmian”, bez tych, które już nie obowiązują. */
  liczba: string;
  /** Najbliższa data: początek zmiany, która jeszcze nie obowiązuje, albo koniec terminu lub zmiany czasowej. */
  najblizsza: string;
  /** Zmiany dla zaznaczonych sytuacji, także nieaktualne (te są na liście oznaczone). */
  ids: string[];
}

/** Teksty wyniku: te same w HTML ze strony i w skrypcie przeglądarki. */
export function opisZmian(sytuacje: readonly Sytuacja[], dzis: string): OpisZmian {
  const lista = zmianyDla(sytuacje);
  const aktualne = lista.filter((z) => stanZmiany(z, dzis) !== 'koniec');
  const daty = aktualne
    .map((z) => (stanZmiany(z, dzis) === 'przed' ? { data: z.od, co: '' } : z.do ? { data: z.do, co: z.coDo ?? '' } : null))
    .filter((d) => d !== null)
    .sort((a, b) => a.data.localeCompare(b.data));
  const d = daty[0];
  return {
    liczba: odmiana(aktualne.length, ['zmiana', 'zmiany', 'zmian']),
    najblizsza: d
      ? `Najbliższa data: ${dataPoPolsku(d.data)} (${dzis === d.data ? 'dziś' : zaDni(dniMiedzy(dzis, d.data))})${d.co && `, ${d.co}`}.`
      : aktualne.length === 1
        ? 'Ta zmiana już obowiązuje.'
        : aktualne.length
          ? 'Wszystkie zmiany z tej listy już obowiązują.'
          : 'Terminy z tej listy już minęły.',
    ids: lista.map((z) => z.id),
  };
}
