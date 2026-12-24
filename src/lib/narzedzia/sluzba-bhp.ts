// Służba BHP i komisja BHP: czy pracodawca o danej liczbie pracowników musi mieć służbę BHP, kto wykonuje jej zadania,
// w jakim wymiarze i czy musi działać komisja BHP. Przepisy (teksty z API Sejmu, sprawdzone 24 grudnia 2026 r.):
// - Kodeks pracy (t.j. Dz.U. 2026 poz. 1245): art. 237¹¹ § 1 (więcej niż 100 pracowników: służba BHP; do 100: zadania
//   służby powierza się pracownikowi zatrudnionemu przy innej pracy; pracodawca po szkoleniu sam: do 10 pracowników albo
//   do 50, gdy jego grupa działalności ma kategorię ryzyka nie wyższą niż trzecia), § 2 (specjalista spoza zakładu przy
//   braku kompetentnych pracowników, kwalifikacje i szkolenie), § 3 (ochrona służby), § 4 (nakaz inspektora pracy),
//   art. 237¹¹ᵃ (konsultacje), art. 237¹² (komisja BHP powyżej 250 pracowników, skład), art. 237¹³ (posiedzenia co
//   najmniej raz na kwartał), art. 237¹³ᵃ (wybór przedstawicieli), art. 2 (kto jest pracownikiem), art. 207 § 1, 210,
//   211 pkt 6, 283 § 1, 304 § 1;
// - rozporządzenie RM z 2 września 1997 r. w sprawie służby BHP (Dz.U. 1997 nr 109 poz. 704, zmiany: Dz.U. 2004 nr 246
//   poz. 2468 od 1 lipca 2005 r. i Dz.U. 2005 nr 117 poz. 986, która zmienia tylko przepis przejściowy; bez tekstu
//   jednolitego): § 1 ust. 2–5 (liczebność i podległość), § 2 (zadania), § 3 i 3a (uprawnienia), § 4 (kwalifikacje);
// - rozporządzenie o szkoleniach BHP (t.j. Dz.U. 2024 poz. 1327): § 13 (szkolenie pracodawcy, który sam wykonuje zadania
//   służby), § 15 ust. 2 i 4 (okresowe co najwyżej 5 lat, pierwsze do 12 miesięcy), zał. 1 cz. III (minimum 64 godziny);
// - rozporządzenie o różnicowaniu stopy składki wypadkowej (t.j. Dz.U. 2025 poz. 1874), zał. nr 2: kategorie ryzyka grup.
// Interpretacje:
// (1) dokładnie 100 pracowników: Kodeks mówi „więcej niż 100”, a § 1 ust. 3 rozporządzenia „od 100 do 600”. Rozstrzyga
//     Kodeks (ustawa przed rozporządzeniem), więc służba jest obowiązkowa od 101, a rozbieżność pokazuje uwaga;
// (2) powyżej 600: „co najmniej 1 pracownika służby bhp na każdych 600 pracowników” w pełnym wymiarze. Przepis nie mówi,
//     czy liczą się rozpoczęte 600; podajemy minimum (pełne 600) i wariant ostrożny (rozpoczęte 600), jak przy normach
//     sanitarnych;
// (3) od 101 do 600 przepis nie podaje najmniejszego wymiaru czasu pracy: narzędzie mówi to wprost i nie zgaduje;
// (4) liczymy osoby, nie etaty: art. 237¹¹ i 237¹² mówią o pracownikach i nie każą przeliczać na etaty; agencja i
//     zlecenie: art. 2 Kp i art. 2 pkt 2 oraz art. 7 ustawy o pracownikach tymczasowych (opis na stronie).
import { odmiana } from '../redakcja';

export const PROG_SLUZBY = 100;
export const PROG_KOMISJI = 250;
export const PROG_SAM = 10;
export const PROG_SAM_RYZYKO = 50;
export const PROG_PELNY_ETAT = 600;
export const NAJWYZSZA_KATEGORIA = 3;
export const NAJWIECEJ_PRACOWNIKOW = 500_000;

/**
 * Grupy działalności częste na hali i ich kategoria ryzyka (zał. nr 2 do rozporządzenia, t.j. Dz.U. 2025 poz. 1874).
 * Kody PKD według klasyfikacji z 2007 r., którą rozporządzenie stosuje do 30 grudnia 2026 r. (przypis do załącznika).
 */
export const GRUPY = {
  magazyn: { nazwa: 'Magazynowanie', pelna: 'Magazynowanie i działalność usługowa wspomagająca transport', kod: 'H-52', kategoria: 4 },
  kurier: { nazwa: 'Poczta i kurierzy', pelna: 'Działalność pocztowa i kurierska', kod: 'H-53', kategoria: 4 },
  transport: { nazwa: 'Transport lądowy', pelna: 'Transport lądowy oraz transport rurociągowy', kod: 'H-49', kategoria: 3 },
  hurt: { nazwa: 'Handel hurtowy', pelna: 'Handel hurtowy, z wyłączeniem handlu pojazdami samochodowymi', kod: 'G-46', kategoria: 3 },
  detal: { nazwa: 'Handel detaliczny', pelna: 'Handel detaliczny, z wyłączeniem handlu detalicznego pojazdami samochodowymi', kod: 'G-47', kategoria: 3 },
  spozywcza: { nazwa: 'Produkcja żywności', pelna: 'Produkcja artykułów spożywczych', kod: 'C-10', kategoria: 4 },
  drewno: { nazwa: 'Wyroby z drewna', pelna: 'Produkcja wyrobów z drewna oraz korka, z wyłączeniem mebli; produkcja wyrobów ze słomy i materiałów używanych do wyplatania', kod: 'C-16', kategoria: 6 },
  guma: { nazwa: 'Guma i tworzywa', pelna: 'Produkcja wyrobów z gumy i tworzyw sztucznych', kod: 'C-22', kategoria: 5 },
  metal: { nazwa: 'Wyroby z metalu', pelna: 'Produkcja metalowych wyrobów gotowych, z wyłączeniem maszyn i urządzeń', kod: 'C-25', kategoria: 5 },
  elektryczne: { nazwa: 'Sprzęt elektryczny', pelna: 'Produkcja urządzeń elektrycznych', kod: 'C-27', kategoria: 4 },
  maszyny: { nazwa: 'Maszyny', pelna: 'Produkcja maszyn i urządzeń, gdzie indziej niesklasyfikowana', kod: 'C-28', kategoria: 5 },
  motoryzacja: { nazwa: 'Motoryzacja', pelna: 'Produkcja pojazdów samochodowych, przyczep i naczep, z wyłączeniem motocykli', kod: 'C-29', kategoria: 4 },
  meble: { nazwa: 'Meble', pelna: 'Produkcja mebli', kod: 'C-31', kategoria: 4 },
} as const;

export type Grupa = keyof typeof GRUPY;
export type Dzialalnosc = Grupa | 'inna-do-3' | 'inna-od-4' | 'nie-wiem';
export type Szkolenie = 'tak' | 'nie' | 'nie-wiem';

/** Kategoria ryzyka: czy nie wyższa niż trzecia; null, gdy nie wiadomo. */
export function doTrzeciej(d: Dzialalnosc): boolean | null {
  if (d === 'nie-wiem') return null;
  if (d === 'inna-do-3') return true;
  if (d === 'inna-od-4') return false;
  return GRUPY[d].kategoria <= NAJWYZSZA_KATEGORIA;
}

export type BladLiczby = 'pusta' | 'ulamek' | 'zero' | 'za-duzo' | 'nie-liczba';

export const KOMUNIKATY_LICZBY: Record<BladLiczby, string> = {
  pusta: 'Wpisz liczbę pracowników, na przykład 130.',
  ulamek: 'Wpisz całą liczbę osób, bez kropki i przecinka, na przykład 1200. Przepis mówi o pracownikach, a nie o etatach.',
  zero: 'Liczba pracowników musi być większa od zera.',
  'za-duzo': 'Sprawdź liczbę pracowników: wpisz najwyżej 500 000.',
  'nie-liczba': 'Wpisz samą liczbę, bez minusa, liter i kropek, na przykład 130.',
};

export function wczytajLiczbe(tekst: string): { liczba: number } | { blad: BladLiczby } {
  const t = tekst.trim().replace(/(\d)\s(?=\d{3}(?!\d))/g, '$1'); // spacja tylko jako separator tysięcy
  if (!t) return { blad: 'pusta' };
  if (/^\d+[.,]\d*$/.test(t)) return { blad: 'ulamek' };
  if (!/^\d+$/.test(t)) return { blad: 'nie-liczba' };
  const n = Number(t);
  if (n === 0) return { blad: 'zero' };
  return n > NAJWIECEJ_PRACOWNIKOW ? { blad: 'za-duzo' } : { liczba: n };
}

/** Czy pracodawca musi utworzyć służbę BHP (art. 237¹¹ § 1). */
export const musiSluzbe = (n: number) => n > PROG_SLUZBY;
/** Czy pracodawca musi powołać komisję BHP (art. 237¹² § 1). */
export const musiKomisje = (n: number) => n > PROG_KOMISJI;

export type Sam = 'tak' | 'po-szkoleniu' | 'zalezy' | 'nie';

/**
 * Czy pracodawca może sam wykonywać zadania służby (art. 237¹¹ § 1 zd. 2). „po-szkoleniu”: liczba i kategoria
 * pozwalają, brakuje szkolenia; „zalezy”: brakuje danych o szkoleniu albo kategorii.
 */
export function mozeSam(n: number, szkolenie: Szkolenie, d: Dzialalnosc): Sam {
  if (n > PROG_SAM_RYZYKO) return 'nie';
  const kategoria = n <= PROG_SAM ? true : doTrzeciej(d);
  if (kategoria === false) return 'nie';
  if (szkolenie === 'nie') return kategoria === null ? 'zalezy' : 'po-szkoleniu';
  return kategoria === null || szkolenie === 'nie-wiem' ? 'zalezy' : 'tak';
}

/** Pracownicy służby na pełny etat powyżej 600 (§ 1 ust. 4): minimum (pełne 600) i ostrożnie (rozpoczęte 600). */
export function pelneEtaty(n: number): { minimum: number; ostroznie: number } | null {
  if (n <= PROG_PELNY_ETAT) return null;
  return { minimum: Math.floor(n / PROG_PELNY_ETAT), ostroznie: Math.ceil(n / PROG_PELNY_ETAT) };
}

export interface OpisSluzby {
  werdykt: string;
  opis: string;
  kto: string;
  wymiar: string;
  kwalifikacje: string;
  podleglosc: string;
  /** Do kogo z zagrożeniem. */
  zagrozenie: string;
  komisja: string;
  komisjaOpis: string;
  /** Skrót zmian poza werdyktem dla czytnika ekranu (region aria-live). */
  glos: string;
  uwagi: string[];
}

/** Obowiązek zawiadomienia przełożonego o zagrożeniu (art. 211 pkt 6). */
const PRZELOZONY = 'Zagrożenie życia lub zdrowia zgłasza się niezwłocznie przełożonemu (art. 211 pkt 6).';

const osob = (n: number) => odmiana(n, ['osoba', 'osoby', 'osób']);

function ktoDoStu(n: number, szkolenie: Szkolenie, d: Dzialalnosc): string {
  const podstawa = 'Pracownik zatrudniony przy innej pracy, któremu pracodawca powierza te zadania. Specjalista spoza zakładu tylko wtedy, gdy brakuje kompetentnych pracowników (art. 237¹¹ § 1 i 2).';
  const warunek =
    n <= PROG_SAM
      ? `przy najwyżej ${PROG_SAM} pracownikach kategoria ryzyka nie ma znaczenia`
      : `przy ${PROG_SAM + 1}–${PROG_SAM_RYZYKO} pracownikach grupa działalności musi mieć kategorię ryzyka najwyżej 3`;
  const spelniony = n <= PROG_SAM ? warunek : `przy ${PROG_SAM + 1}–${PROG_SAM_RYZYKO} pracownikach pozwala na to kategoria ryzyka tej działalności, najwyżej 3`;
  const sam = mozeSam(n, szkolenie, d);
  if (sam === 'tak') return `${podstawa} Pracodawca może też robić to sam, bo ma ukończone szkolenie, a ${spelniony}.`;
  if (sam === 'po-szkoleniu') return `${podstawa} Pracodawca może robić to sam dopiero po szkoleniu do zadań służby BHP; ${spelniony}.`;
  if (sam === 'zalezy' && szkolenie === 'tak') return `${podstawa} Pracodawca ma szkolenie, więc może robić to sam, jeśli grupa działalności firmy ma kategorię ryzyka najwyżej 3.`;
  if (sam === 'zalezy' && szkolenie === 'nie') return `${podstawa} Pracodawca może robić to sam dopiero po szkoleniu do zadań służby BHP; ${warunek}.`;
  if (sam === 'zalezy') return `${podstawa} Pracodawca może robić to sam, jeśli ma ukończone szkolenie do zadań służby BHP; ${warunek}.`;
  return n > PROG_SAM_RYZYKO
    ? `${podstawa} Pracodawca nie może robić tego sam, bo zatrudnia więcej niż ${PROG_SAM_RYZYKO} pracowników.`
    : `${podstawa} Pracodawca nie może robić tego sam: przy więcej niż ${PROG_SAM} pracownikach wolno mu to tylko do 3. kategorii ryzyka, a ta działalność ma wyższą.`;
}

/** Teksty wyniku (te same w HTML i w przeglądarce). */
export function opisSluzby(n: number, szkolenie: Szkolenie, d: Dzialalnosc): OpisSluzby {
  const uwagi: string[] = [];
  const komisja = musiKomisje(n) ? 'Musi być' : 'Nie jest obowiązkowa';
  const komisjaOpis = musiKomisje(n)
    ? `Powyżej ${PROG_KOMISJI} pracowników pracodawca powołuje komisję BHP (art. 237¹² § 1). Po równo zasiadają w niej przedstawiciele pracodawcy i pracowników, a zbiera się co najmniej raz na kwartał, w godzinach pracy.`
    : `Obowiązek zaczyna się od ${PROG_KOMISJI + 1} pracowników (art. 237¹² § 1). Pracodawca i tak konsultuje sprawy BHP z pracownikami lub ich przedstawicielami (art. 237¹¹ᵃ § 1).`;

  if (!musiSluzbe(n)) {
    const sam = { tak: 'tak', 'po-szkoleniu': 'dopiero po szkoleniu', zalezy: 'to zależy, opis niżej', nie: 'nie' }[mozeSam(n, szkolenie, d)];
    if (n === PROG_SLUZBY) uwagi.push('Przy dokładnie 100 pracownikach przepisy się różnią: Kodeks pracy wymaga służby od „więcej niż 100”, a § 1 ust. 3 rozporządzenia mówi „od 100 do 600”. Przyjmujemy próg z Kodeksu, bo ustawa stoi wyżej niż rozporządzenie.');
    uwagi.push('Inspektor pracy może nakazać utworzenie służby BHP także przy mniejszej liczbie pracowników, jeśli uzasadniają to stwierdzone zagrożenia zawodowe (art. 237¹¹ § 4).');
    return {
      werdykt: 'Służba BHP nie jest obowiązkowa',
      opis: `Do ${PROG_SLUZBY} pracowników pracodawca nie musi tworzyć służby BHP, ale jej zadania ktoś musi wykonywać (art. 237¹¹ § 1 Kodeksu pracy).`,
      kto: ktoDoStu(n, szkolenie, d),
      wymiar: 'Przepis nie podaje liczby godzin. Czas pracy tej osoby ma zapewniać pełną realizację zadań służby BHP (§ 2 ust. 3 rozporządzenia).',
      kwalifikacje: 'Pracownik: zawód technika BHP albo studia z BHP (także podyplomowe). Specjalista spoza zakładu: takie studia i co najmniej rok stażu w służbie BHP albo co najmniej 5 lat pracy na stanowisku inspektora pracy w PIP (§ 4). Do tego szkolenie dla służby BHP (art. 237¹¹ § 2).',
      podleglosc: 'Pracownik, któremu powierzono te zadania: bezpośrednio pracodawcy (§ 1 ust. 5 rozporządzenia; dlaczego tak przyjmujemy, piszemy w „Jak liczymy”).',
      zagrozenie: `${PRZELOZONY} Pracownik albo specjalista, który wykonuje zadania służby BHP, może od razu wstrzymać niebezpieczną maszynę (§ 3 pkt 5 i § 3a).`,
      komisja,
      komisjaOpis,
      glos: `Komisja BHP: ${komisja}. Pracodawca sam wykonuje zadania służby: ${sam}.`,
      uwagi,
    };
  }

  const etaty = pelneEtaty(n);
  let wymiar: string;
  if (!etaty) {
    wymiar = 'Co najmniej 1 osoba, także na część etatu (§ 1 ust. 3 rozporządzenia). Najmniejszego wymiaru przepis nie podaje.';
  } else if (etaty.minimum === etaty.ostroznie) {
    wymiar = `Co najmniej ${osob(etaty.minimum)} na pełny etat: 1 na każdych ${PROG_PELNY_ETAT} pracowników (§ 1 ust. 4 rozporządzenia).`;
  } else {
    wymiar = `Co najmniej ${osob(etaty.minimum)} na pełny etat: 1 na każdych ${PROG_PELNY_ETAT} pracowników (§ 1 ust. 4 rozporządzenia). Licząc też rozpoczęte ${PROG_PELNY_ETAT}: ${osob(etaty.ostroznie)}.`;
    uwagi.push(`Przepis nie mówi, czy rozpoczęte ${PROG_PELNY_ETAT} pracowników wymaga kolejnej osoby, dlatego podajemy obie liczby.`);
  }
  uwagi.push('Liczbę osób w służbie pracodawca ustala też według warunków pracy, zagrożeń i uciążliwości (§ 1 ust. 2), a inspektor pracy może nakazać jej zwiększenie, jeśli uzasadniają to stwierdzone zagrożenia (art. 237¹¹ § 4).');
  return {
    werdykt: 'Musi mieć służbę BHP',
    opis: `Powyżej ${PROG_SLUZBY} pracowników pracodawca tworzy służbę BHP (art. 237¹¹ § 1 Kodeksu pracy).`,
    kto: 'Służba BHP: wyodrębniona komórka, jednoosobowa albo wieloosobowa. Pracodawca nie może wykonywać jej zadań sam, a według wyroku Sądu Okręgowego w Częstochowie (VII Ka 1053/17) nie zastąpi jej specjalista spoza zakładu.',
    wymiar,
    kwalifikacje: 'Jedyna osoba w komórce: wymagania starszego inspektora. Osoba kierująca komórką wieloosobową: wymagania specjalisty (§ 4 ust. 3 rozporządzenia, tabela niżej). Każda osoba w służbie: szkolenie dla służby BHP (art. 237¹¹ § 2).',
    podleglosc: 'Bezpośrednio pracodawcy, a w spółce lub innej jednostce osobie, która nią zarządza, albo upoważnionej osobie z organu zarządzającego (§ 1 ust. 5 rozporządzenia).',
    zagrozenie: `${PRZELOZONY} Służba BHP może od razu wstrzymać niebezpieczną maszynę (§ 3 pkt 5 rozporządzenia).${musiKomisje(n) ? ' Wniosek do pracodawcy o usunięcie zagrożenia mogą złożyć pracownicy lub ich przedstawiciele z komisji BHP (art. 237¹¹ᵃ § 2 i 5).' : ''}`,
    komisja,
    komisjaOpis,
    glos: `Komisja BHP: ${komisja}. W służbie co najmniej ${etaty ? `${osob(etaty.minimum)} na pełny etat` : '1 osoba, także na część etatu'}.`,
    uwagi,
  };
}
