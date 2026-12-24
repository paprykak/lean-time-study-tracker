// Pismo z ZUS: sprzeciw od orzeczenia lekarza orzecznika albo odwołanie od decyzji. Co przysługuje, do kiedy, dokąd
// i co dalej, z wzorem pisma. Przepisy (teksty z API Sejmu, sprawdzone 2026-12-24; cytaty: raporty/sprzeciw-zus/RAPORT.md):
// - do 31.12.2026: art. 14 ust. 2a–3 ustawy o emeryturach i rentach z FUS (t.j. Dz.U. 2026 poz. 1533): sprzeciw do komisji
//   lekarskiej w 14 dni od doręczenia; świadczenie rehabilitacyjne przez art. 18 ust. 4 ustawy zasiłkowej (t.j. Dz.U. 2026
//   poz. 854), uszczerbek przez art. 16 ust. 2 ustawy wypadkowej (t.j. Dz.U. 2025 poz. 1644);
// - od 1.01.2027: art. 85c–85j ustawy o systemie ubezpieczeń społecznych (t.j. Dz.U. 2026 poz. 1474), także w sprawach
//   wszczętych i niezakończonych (art. 38 ust. 1 ustawy z 18.12.2025, Dz.U. 2026 poz. 26);
// - liczenie terminu sprzeciwu: KPA (t.j. Dz.U. 2025 poz. 1691) przez art. 124 ustawy o FUS i art. 123 ustawy systemowej:
//   art. 57 § 1 (bez dnia doręczenia), § 4 (sobota i dzień wolny), § 5 (nadanie na poczcie, e-Doręczenia), art. 63 (treść);
// - decyzja: art. 83 ust. 2–7 ustawy systemowej, art. 477⁹–477¹⁴ KPC (t.j. Dz.U. 2026 poz. 468, zmiana poz. 1608 od
//   3.01.2027); miesiąc według art. 112 i 115 KC przez art. 165 § 1 KPC. Wynik jest ten sam co `terminOdwolania` z co-wolno-na-l4.ts
//   (pilnuje tego test); bez importu, bo tamten moduł dokłada 8 KB tekstów i przekracza budżet JS strony;
// - kontrola L4: art. 59 ust. 7, 8 i 10 ustawy zasiłkowej; sprzeciw wyłącza art. 85f ust. 1.
// Przyjęte interpretacje (na stronie w „Jak liczymy”):
// - orzeczenie doręczone w 2026 r. z terminem kończącym się w 2027 r.: nadal 14 dni od doręczenia (oba brzmienia są takie
//   same); o tym, kto rozpatruje, decyduje dzień wydania nowego orzeczenia (art. 38 ust. 1);
// - tryb pokazujemy według dnia „dziś” w przeglądarce, więc strona jest poprawna bez przebudowy po Nowym Roku;
// - art. 477⁹ § 3¹ KPC (odrzucenie odwołania bez sprzeciwu) nie dotyczy kontroli L4: tam sprzeciwu wnieść nie można;
// - 7 dni z art. 58 § 2 KPA na prośbę o przywrócenie terminu: ustawa o ZUS nie powtarza tego terminu, podajemy go jako
//   bezpieczniejszy wariant.
import { odmiana } from '../redakcja';
import type { KlasaStatusu } from './co-wolno-na-l4';
import { dataPoPolsku, dniMiedzy, dodajDni, dodajMiesiace, dzienWolnyArt115, fazaTerminu, linijkaDniaWolnego, poprawnaData, terminPracownika, zostaloDni, type TerminPracownika } from './terminy';

export const PISMA = {
  orzeczenie: 'Pierwsze orzeczenie lekarza orzecznika',
  'po-sprzeciwie': 'Orzeczenie komisji lekarskiej albo drugie orzeczenie',
  decyzja: 'Decyzja ZUS',
  kontrola: 'Zaświadczenie lekarza ZUS po kontroli L4',
} as const;
export type Pismo = keyof typeof PISMA;

export const SPRAWY = {
  renta: 'Renta',
  rehabilitacyjne: 'Rehabilitacyjne (po L4)',
  uszczerbek: 'Uszczerbek na zdrowiu',
  zasilek: 'Zasiłek po kontroli L4',
  inna: 'Inna sprawa',
} as const;
export type Sprawa = keyof typeof SPRAWY;

export const SPRZECIWY = { tak: 'Tak, w terminie', spozniony: 'Tak, po terminie', nie: 'Nie', bez: 'Nie przysługiwał albo nie było orzeczenia' } as const;
export type Sprzeciw = keyof typeof SPRZECIWY;

/** Nowy tryb orzekania w ZUS (art. 85c–85j ustawy o systemie ubezpieczeń społecznych). */
export const OD_2027 = '2027-01-01';
export const DNI_SPRZECIWU = 14;
/** Wcześniej inne były zasady soboty w KPA; stare pisma i tak są dawno po terminie. */
export const NAJWCZESNIEJ = '2018-01-01';
/** Nowe § 2¹–2³ art. 477¹⁴ KPC do odwołań wniesionych od tego dnia (Dz.U. 2026 poz. 1608, art. 2–3). */
export const OD_KPC_2027 = '2027-01-03';
export const ETYKIETA_KPA = 'Ostatni dzień według art. 57 § 4 KPA';
export const ETYKIETA_KC = 'Ostatni dzień według art. 115 KC';

export interface DanePisma {
  pismo: Pismo;
  sprawa: Sprawa;
  /** Dzień doręczenia pisma (RRRR-MM-DD). */
  doreczenie: string;
  /** Czy był sprzeciw od orzeczenia; liczy się tylko przy decyzji (poza zasiłkiem po kontroli L4). */
  sprzeciw: Sprzeciw;
}

export interface Wzor {
  tytul: string;
  tekst: string;
}

export interface OpisPisma {
  etykieta: string;
  /** Główny wynik: data albo krótka odpowiedź, gdy terminu nie ma. */
  wynik: string;
  drugaEtykieta: string;
  drugaData: string;
  praktycznie: string;
  zdanie: string;
  status: string;
  klasa: KlasaStatusu;
  srodek: string;
  dokad: string;
  jak: string;
  poTerminie: string;
  kroki: string[];
  uwagi: string[];
  wzory: Wzor[];
}

/** Pisma, od których nie biegnie termin: data doręczenia nie jest potrzebna. */
export const bezTerminu = (d: Pick<DanePisma, 'pismo' | 'sprawa'>) => d.pismo !== 'decyzja' && (d.pismo !== 'orzeczenie' || d.sprawa === 'zasilek');

export function bladPisma(d: DanePisma, dzis: string): string | null {
  if (bezTerminu(d)) return null;
  if (!poprawnaData(d.doreczenie)) return 'Wpisz pełną datę doręczenia pisma.';
  if (d.doreczenie > dzis) return 'Dzień doręczenia nie może być późniejszy niż dziś.';
  if (d.doreczenie < NAJWCZESNIEJ) return 'Wpisz datę od 1 stycznia 2018 r.';
  return null;
}

/** Sprzeciw: 14 dni od doręczenia, bez dnia doręczenia; koniec w sobotę albo dzień wolny przesuwa art. 57 § 4 KPA (ta sama reguła co art. 115 KC). */
export const terminSprzeciwu = (doreczenie: string): TerminPracownika => terminPracownika(dodajDni(doreczenie, DNI_SPRZECIWU));

/** Odwołanie: miesiąc od doręczenia decyzji (art. 477⁹ § 1 KPC). */
export const terminOdwolaniaZus = (doreczenie: string): TerminPracownika => terminPracownika(dodajMiesiace(doreczenie, 1));

/** Pismo po kontroli L4 to także „orzeczenie” w sprawie zasiłku po kontroli. */
const rodzaj = (d: DanePisma): Pismo => (d.sprawa === 'zasilek' && d.pismo !== 'decyzja' ? 'kontrola' : d.pismo);

/** Czy przy tych odpowiedziach pytamy o sprzeciw od orzeczenia. */
export const pytanieOSprzeciw = (d: Pick<DanePisma, 'pismo' | 'sprawa'>) => d.pismo === 'decyzja' && d.sprawa !== 'zasilek';

const SAD: Record<Sprawa, string> = { renta: 'sąd okręgowy', rehabilitacyjne: 'sąd rejonowy', uszczerbek: 'sąd rejonowy', zasilek: 'sąd rejonowy', inna: 'sąd wskazany w pouczeniu decyzji' };
const O_CO: Record<Sprawa, string> = {
  renta: 'renty z tytułu niezdolności do pracy',
  rehabilitacyjne: 'świadczenia rehabilitacyjnego',
  uszczerbek: 'jednorazowego odszkodowania',
  zasilek: 'zasiłku chorobowego',
  inna: '[nazwa świadczenia]',
};
const nazwaDnia = (data: string) => {
  const p = dzienWolnyArt115(data);
  return p === 'sobota' || p === 'niedziela' ? p : `dzień wolny od pracy (${p})`;
};

function stanTerminu(koniec: string, dzis: string): { tekst: string; klasa: KlasaStatusu } {
  const r = dniMiedzy(dzis, koniec);
  if (r < 0) return { tekst: `Termin minął ${odmiana(-r, ['dzień', 'dni', 'dni'])} temu`, klasa: 'po-terminie' };
  if (r === 0) return { tekst: 'Dziś ostatni dzień', klasa: 'pilne' };
  return { tekst: zostaloDni(r), klasa: r <= 3 ? 'pilne' : r <= 7 ? 'wkrotce' : 'w-terminie' };
}

/** Status: do daty „zdąż do” liczymy do niej, potem do dnia przesuniętego z dnia wolnego. */
function stanPisma(t: TerminPracownika, dzis: string): { tekst: string; klasa: KlasaStatusu } {
  const f = fazaTerminu(t, dzis);
  if (f.faza === 'w-terminie') return f.dni === 0 && t.rozne ? { tekst: 'Zdąż do: dziś', klasa: 'pilne' } : stanTerminu(t.zdazDo, dzis);
  return stanTerminu(t.wedlugArt115, dzis);
}

// Orzeczenie lekarza orzecznika: sprzeciw ---------------------------------------------------------------------------

function wzorSprzeciwu(sprawa: Sprawa, doreczenie: string | null, poTerminie: boolean): Wzor {
  return {
    tytul: poTerminie ? 'Wzór sprzeciwu z wnioskiem o przywrócenie terminu' : 'Wzór sprzeciwu',
    tekst: [
      '[miejscowość], [data]',
      '',
      '[imię i nazwisko]',
      '[PESEL]',
      '[adres do korespondencji]',
      '[telefon]',
      '',
      'Zakład Ubezpieczeń Społecznych',
      '[oddział albo inspektorat i adres]',
      '',
      poTerminie ? 'SPRZECIW WOBEC ORZECZENIA LEKARZA ORZECZNIKA ZUS Z WNIOSKIEM O PRZYWRÓCENIE TERMINU' : 'SPRZECIW WOBEC ORZECZENIA LEKARZA ORZECZNIKA ZUS',
      '',
      `Wnoszę sprzeciw wobec orzeczenia lekarza orzecznika ZUS z dnia [data orzeczenia], znak [znak sprawy], w sprawie ${O_CO[sprawa]}. Orzeczenie doręczono mi ${doreczenie ? dataPoPolsku(doreczenie) : '[data doręczenia].'}`,
      '',
      ...(poTerminie
        ? [
            'Wnoszę też o przywrócenie terminu na wniesienie sprzeciwu. Nie udało mi się zachować 14 dni, ponieważ [przyczyna, np. pobyt w szpitalu od … do …]. Przyczyna ustała dnia [data]. Dowód: [np. karta z leczenia szpitalnego].',
            '',
          ]
        : []),
      `Nie zgadzam się z ustaleniem, że [np. ${{
        renta: 'jestem osobą zdolną do pracy; niezdolność do pracy jest tylko częściowa; niezdolność ustanie dnia …',
        rehabilitacyjne: 'dalsze leczenie nie rokuje odzyskania zdolności do pracy; świadczenie jest potrzebne tylko przez … miesięcy',
        uszczerbek: 'uszczerbek na zdrowiu wynosi …%; uszczerbek nie ma związku z wypadkiem przy pracy',
        zasilek: '…',
        inna: 'nie mam prawa do świadczenia ze względu na stan zdrowia',
      }[sprawa]}].`,
      '',
      'Uzasadnienie: [czego nie możesz robić, jakie leczenie trwa, czego lekarz orzecznik nie uwzględnił].',
      '',
      'Wnoszę o ponowne rozpatrzenie sprawy.',
      '',
      'Załączniki: [kopie wyników badań, kart leczenia, zaświadczeń]',
      '',
      '[własnoręczny podpis]',
    ].join('\n'),
  };
}

const przepisySprzeciwu = (nowe: boolean, sprawa: Sprawa) => {
  if (nowe) return { termin: 'art. 85f ust. 3 ustawy o systemie ubezpieczeń społecznych', podstawa: 'art. 85f ust. 11' };
  const odeslanie = sprawa === 'rehabilitacyjne' ? ' i art. 18 ust. 4 ustawy zasiłkowej' : sprawa === 'uszczerbek' ? ' i art. 16 ust. 2 ustawy wypadkowej' : '';
  return {
    termin: `art. 14 ust. 2c ustawy o emeryturach i rentach z FUS${odeslanie}`,
    podstawa: sprawa === 'rehabilitacyjne' ? 'art. 18 ust. 6 ustawy zasiłkowej' : sprawa === 'uszczerbek' ? 'art. 14 ust. 3 i art. 16 ust. 2 ustawy wypadkowej' : 'art. 14 ust. 3',
  };
};

const DECYZJA_PO = 'Gdy przyjdzie decyzja, masz miesiąc na odwołanie do sądu. Wróć tu wtedy i wybierz „Decyzja ZUS”.';
const BEZ_DECYZJI = 'Jeśli decyzji nie ma przez 2 miesiące od złożenia wniosku, możesz odwołać się do sądu także z powodu jej braku (art. 83 ust. 3 ustawy o systemie ubezpieczeń społecznych).';
const NOWE_BADANIE = (nowe: boolean) =>
  `Stawiaj się na badania wyznaczone przez ZUS. ${nowe ? 'Gdy' : 'Od 1 stycznia 2027 r., gdy'} nie możesz przyjść nie ze swojej winy, w 7 dni od terminu badania albo od ustania przeszkody złóż wniosek o nowy termin i ją uprawdopodobnij; inaczej ZUS umorzy postępowanie albo wstrzyma wypłatę (art. 85c ust. 7–8 ustawy o systemie ubezpieczeń społecznych).`;

function opisSprzeciwu(d: DanePisma, dzis: string): OpisPisma {
  const t = terminSprzeciwu(d.doreczenie);
  const f = fazaTerminu(t, dzis);
  const nowe = dzis >= OD_2027;
  const po = f.faza === 'po-terminie';
  const przesuniety = f.faza === 'tylko-art-115';
  const p = przepisySprzeciwu(nowe, d.sprawa);
  const s = stanPisma(t, dzis);
  const kto = nowe
    ? 'Sprawę rozpatruje inny lekarz orzecznik, a gdy jest szczególnie skomplikowana, mogą to być trzej lekarze (art. 85f ust. 5, 7 i 8). Nie wiąże ich zakres sprzeciwu (ust. 6), więc wynik może być lepszy albo gorszy.'
    : 'Do 31 grudnia 2026 r. sprzeciw rozpatruje komisja lekarska ZUS. Jeśli do tego dnia nie wyda orzeczenia, od 1 stycznia 2027 r. rozpatrzy go inny lekarz orzecznik, a w sprawie szczególnie skomplikowanej mogą to być trzej (art. 38 ust. 1 ustawy z 18 grudnia 2025 r.). Nie składasz sprzeciwu drugi raz. Sprawa jest oceniana od nowa, więc wynik może być lepszy albo gorszy.';
  const uwagi: string[] = [];
  if (!nowe && t.wedlugArt115 >= OD_2027)
    uwagi.push('Termin kończy się już w 2027 r., ale się nie zmienia: dawny i nowy przepis dają 14 dni od doręczenia. Sprzeciw możesz złożyć do ostatniego dnia, także w styczniu.');
  if (po)
    uwagi.push('Jeśli decyzja już przyszła, pilnuj osobno miesiąca na odwołanie od niej. Wybierz „Decyzja ZUS”, a policzymy ten termin.');
  return {
    etykieta: po ? 'Termin na sprzeciw minął' : t.rozne && !przesuniety ? 'Sprzeciw do ZUS: zdąż do' : 'Sprzeciw do ZUS najpóźniej',
    wynik: dataPoPolsku(f.faza === 'w-terminie' ? t.zdazDo : t.wedlugArt115),
    drugaEtykieta: ETYKIETA_KPA,
    drugaData: t.rozne && f.faza === 'w-terminie' ? dataPoPolsku(t.wedlugArt115) : '',
    praktycznie:
      t.rozne && f.faza === 'w-terminie'
        ? `To ${nazwaDnia(t.zdazDo)}. Placówka ZUS może być wtedy nieczynna, ale sprzeciw możesz tego dnia wysłać przez eZUS albo nadać na Poczcie Polskiej, jeśli jest otwarta.`
        : '',
    zdanie: t.rozne
      ? `Gdy ostatni dzień wypada w sobotę albo dzień ustawowo wolny od pracy, termin upływa następnego dnia, który nie jest dniem wolnym ani sobotą (art. 57 § 4 Kodeksu postępowania administracyjnego).${f.faza === 'w-terminie' ? ' Bezpieczniej jednak zdążyć do pierwszej daty.' : ` Tu z ${dataPoPolsku(t.zdazDo).replace(/ r\.$/, '')} na ${dataPoPolsku(t.wedlugArt115)}`}`
      : '',
    status: s.tekst,
    klasa: s.klasa,
    srodek: po ? 'Sprzeciw z wnioskiem o przywrócenie terminu' : 'Sprzeciw, 14 dni od doręczenia orzeczenia',
    dokad: nowe
      ? 'Do ZUS (art. 85f ust. 2 ustawy o systemie ubezpieczeń społecznych). Przepis nie wskazuje placówki; najprościej do tej, która wydała orzeczenie'
      : 'Do ZUS, do jednostki właściwej dla Twojego miejsca zamieszkania (art. 14 ust. 2b ustawy o emeryturach i rentach z FUS)',
    jak: 'Na piśmie albo ustnie do protokołu w placówce, przez eZUS albo listem na Poczcie Polskiej: liczy się dzień nadania (art. 57 § 5 i art. 63 § 1 KPA). Przy kurierze dzień nadania się nie liczy, a zwykły e-mail nie wystarczy',
    poTerminie: `ZUS nie rozpatrzy spóźnionego sprzeciwu, chyba że na Twój wniosek przywróci termin w uzasadnionym przypadku (${p.termin}). Bez tego orzeczenie jest podstawą decyzji (${p.podstawa})`,
    kroki: [
      po
        ? 'Złóż jak najszybciej sprzeciw razem z wnioskiem o przywrócenie terminu. Napisz, co przeszkodziło, i dołącz dowód. Ustawa nie podaje terminu na taki wniosek; bezpieczniej zmieścić się w 7 dniach od ustania przeszkody (art. 58 § 2 KPA).'
        : 'Napisz, z którym ustaleniem się nie zgadzasz i dlaczego. Możesz użyć wzoru z tej strony albo formularza OL-4 z ZUS.',
      'Dołącz kopie dokumentów, których lekarz orzecznik nie widział: wyniki badań, karty leczenia, opinie.',
      `Podpisz pismo i złóż je w ZUS${po ? ' od razu' : ` do ${dataPoPolsku(f.faza === 'w-terminie' ? t.zdazDo : t.wedlugArt115)}`}${po ? '.' : ''} W placówce poproś o potwierdzenie na kopii, a przy liście zachowaj dowód nadania.`,
      kto,
      NOWE_BADANIE(nowe),
      `Na podstawie nowego orzeczenia ZUS wydaje decyzję. Od tego orzeczenia nie ma już sprzeciwu. ${DECYZJA_PO}`,
    ],
    uwagi: [
      po
        ? 'Bez rozpatrzonego sprzeciwu sąd odrzuci odwołanie oparte tylko na zarzutach do orzeczenia (art. 477⁹ § 3¹ Kodeksu postępowania cywilnego). Dlatego warto starać się o przywrócenie terminu.'
        : 'Nie czekaj ze sprzeciwem na decyzję. Bez niego sąd odrzuci odwołanie oparte tylko na zarzutach do orzeczenia (art. 477⁹ § 3¹ Kodeksu postępowania cywilnego).',
      'Sprawdź pouczenie w piśmie. Jeśli ZUS sam skierował sprawę do ponownego rozpatrzenia i to jest już drugie orzeczenie, sprzeciw nie przysługuje: wybierz wtedy drugą opcję.',
      ...uwagi,
    ],
    wzory: [wzorSprzeciwu(d.sprawa, d.doreczenie, po)],
  };
}

// Orzeczenie po sprzeciwie i pismo po kontroli L4: bez terminu, czeka się na decyzję ----------------------------------

const BEZ_TERMINU = { drugaEtykieta: '', drugaData: '', praktycznie: '', zdanie: '', klasa: 'wkrotce' as const, wzory: [] };

function opisPoSprzeciwie(d: DanePisma, dzis: string): OpisPisma {
  const nowe = dzis >= OD_2027;
  const kiedy =
    d.sprawa === 'uszczerbek'
      ? 'ZUS ma 14 dni na decyzję od otrzymania orzeczenia albo od wyjaśnienia ostatniej potrzebnej okoliczności (art. 15 ust. 2 ustawy wypadkowej).'
      : d.sprawa === 'renta'
        ? 'W sprawie nowego wniosku ZUS ma 30 dni na decyzję od wyjaśnienia ostatniej potrzebnej okoliczności (art. 118 ust. 1 ustawy o emeryturach i rentach z FUS).'
        : 'ZUS wydaje decyzję na podstawie tego orzeczenia.';
  return {
    ...BEZ_TERMINU,
    etykieta: 'Drugi sprzeciw',
    wynik: 'Nie przysługuje',
    status: 'Teraz czekasz na decyzję ZUS',
    srodek: 'Odwołanie do sądu, ale dopiero od decyzji',
    dokad: 'Dziś nic nie składasz. Odwołanie od decyzji wniesiesz przez ZUS',
    jak: 'Zbieraj dokumenty z leczenia: przydadzą się w odwołaniu',
    poTerminie: 'Od tego orzeczenia nie biegnie żaden termin. Miesiąc na odwołanie policzysz od doręczenia decyzji',
    kroki: [kiedy, DECYZJA_PO, 'Po wniesionym sprzeciwie możesz w odwołaniu kwestionować także samo orzeczenie: odrzucenie z art. 477⁹ § 3¹ Kodeksu postępowania cywilnego dotyczy osób, które sprzeciwu nie wniosły.', BEZ_DECYZJI],
    uwagi: [
      nowe
        ? 'Orzeczenie wydane po ponownym rozpatrzeniu jest ostatnim w ZUS: sprzeciw od niego nie przysługuje, także gdy ponowne rozpatrzenie zarządził sam ZUS (art. 85f ust. 9 i art. 85g ust. 4 ustawy o systemie ubezpieczeń społecznych). Od orzeczenia komisji lekarskiej z 2026 r. sprzeciwu też nie ma.'
        : 'Sprzeciw przysługuje tylko od orzeczenia lekarza orzecznika, a orzeczenie komisji lekarskiej jest podstawą decyzji (art. 14 ust. 2a i 3 ustawy o emeryturach i rentach z FUS; przy świadczeniu rehabilitacyjnym art. 18 ust. 4 i 6 ustawy zasiłkowej).',
    ],
  };
}

/** Protokół z kontroli wykorzystywania zwolnienia to inne pismo: tam biegnie 7 dni na zastrzeżenia. */
export const UWAGA_PROTOKOL =
  'Masz protokół kontroli, a nie zaświadczenie lekarza? Na zastrzeżenia do protokołu jest tylko 7 dni od jego otrzymania (art. 68e ust. 4 ustawy zasiłkowej). Termin policzy narzędzie „Co wolno na L4”.';

function opisKontroli(dzis: string): OpisPisma {
  return {
    ...BEZ_TERMINU,
    etykieta: 'Sprzeciw po kontroli L4',
    wynik: 'Nie przysługuje',
    status: 'Odwołasz się dopiero od decyzji ZUS',
    srodek: 'Odwołanie do sądu od decyzji o braku prawa do zasiłku',
    dokad: 'Dziś nic nie składasz do sądu. Odwołanie od decyzji wniesiesz przez ZUS',
    jak: 'Poproś lekarza prowadzącego o kopię dokumentacji: przyda się w odwołaniu',
    poTerminie: 'Od zaświadczenia nie biegnie termin. Miesiąc na odwołanie policzysz od doręczenia decyzji',
    kroki: [
      'Sprawdź w piśmie datę, od której lekarz orzecznik uznał Cię za osobę zdolną do pracy. Od niej zwolnienie traci ważność (art. 59 ust. 7 ustawy zasiłkowej).',
      'To zaświadczenie działa jak orzeczenie o braku przeciwwskazań do pracy na Twoim stanowisku (art. 59 ust. 8). Dotychczasowe L4 nie usprawiedliwia już nieobecności od tej daty, więc od razu skontaktuj się z pracodawcą, a gdy dalej chorujesz, także z lekarzem. Jeśli pracodawca nie ma profilu płatnika w ZUS, przekaż mu wydruk (ust. 9e).',
      `ZUS wydaje decyzję o braku prawa do zasiłku i przesyła jej kopię pracodawcy (art. 59 ust. 10–11). ${DECYZJA_PO}`,
      'Gdy decyzji nie ma, a zasiłek nie został wypłacony, złóż w ZUS wniosek o ustalenie uprawnień do zasiłku (art. 63 ust. 1). Nie zwlekaj: roszczenie o zasiłek co do zasady przedawnia się po 6 miesiącach od ostatniego dnia okresu, za który przysługuje (art. 67 ust. 1). Jeśli ZUS nie wyda decyzji przez 2 miesiące od wniosku, możesz odwołać się do sądu (art. 83 ust. 3 ustawy o systemie ubezpieczeń społecznych).',
    ],
    uwagi: [
      UWAGA_PROTOKOL,
      dzis >= OD_2027
        ? 'Sprzeciw od orzeczeń z kontroli L4 wyłącza wprost art. 85f ust. 1 ustawy o systemie ubezpieczeń społecznych.'
        : 'Art. 59 ustawy zasiłkowej nie przewiduje sprzeciwu, a od 1 stycznia 2027 r. wyłącza go wprost art. 85f ust. 1 ustawy o systemie ubezpieczeń społecznych.',
    ],
  };
}

// Decyzja: odwołanie do sądu ----------------------------------------------------------------------------------------

function wzorOdwolania(sprawa: Sprawa, doreczenie: string, sprzeciw: Sprzeciw, poTerminie: boolean): Wzor {
  return {
    tytul: 'Wzór odwołania od decyzji',
    tekst: [
      '[miejscowość], [data]',
      '',
      '[imię i nazwisko]',
      '[PESEL]',
      '[adres do korespondencji]',
      '',
      `${sprawa === 'renta' ? 'Sąd Okręgowy' : sprawa === 'inna' ? 'Sąd [Rejonowy albo Okręgowy]' : 'Sąd Rejonowy'} w [miasto z pouczenia w decyzji]`,
      'Sąd Pracy i Ubezpieczeń Społecznych',
      '',
      'za pośrednictwem:',
      'Zakład Ubezpieczeń Społecznych',
      '[jednostka, która wydała decyzję, i adres]',
      '',
      'ODWOŁANIE OD DECYZJI ZUS',
      '',
      `Odwołuję się od decyzji Zakładu Ubezpieczeń Społecznych z dnia [data decyzji], znak [znak decyzji], w sprawie ${O_CO[sprawa]}. Decyzję doręczono mi ${dataPoPolsku(doreczenie)}`,
      '',
      ...(poTerminie ? ['Odwołanie składam po terminie z przyczyn ode mnie niezależnych: [przyczyna i dowód].', ''] : []),
      sprzeciw === 'nie'
        ? 'Zarzucam, że [np. ZUS błędnie ustalił okres ubezpieczenia; po dniu orzeczenia powstały nowe okoliczności dotyczące zdrowia: …]. [Uwaga: same zarzuty do orzeczenia nie wystarczą, gdy sprzeciwu nie było.]'
        : 'Zarzucam, że [np. ZUS błędnie ustalił stan zdrowia; pominął dokumenty z leczenia; błędnie ustalił okres ubezpieczenia].',
      ...(sprzeciw === 'spozniony' || sprzeciw === 'nie' ? ['[Zostaw ten akapit tylko wtedy, gdy sprzeciw był albo będzie złożony po terminie:] Zarzucam też, że ZUS nie rozpatrzył sprzeciwu wniesionego dnia [data]; spóźnienie nastąpiło z przyczyn ode mnie niezależnych: [przyczyna].'] : []),
      '',
      `Wnoszę o zmianę decyzji i [np. przyznanie prawa do ${O_CO[sprawa]}].`,
      '',
      'Uzasadnienie: [fakty po kolei, z datami].',
      '',
      'Dowody: [dokumentacja medyczna, opinia biegłego lekarza, świadkowie].',
      '',
      'Załączniki: [lista]',
      '',
      '[własnoręczny podpis]',
    ].join('\n'),
  };
}

function opisDecyzji(d: DanePisma, dzis: string): OpisPisma {
  const t = terminOdwolaniaZus(d.doreczenie);
  const f = fazaTerminu(t, dzis);
  const po = f.faza === 'po-terminie';
  const przesuniety = f.faza === 'tylko-art-115';
  const s = stanPisma(t, dzis);
  const sprzeciw = pytanieOSprzeciw(d) ? d.sprzeciw : 'bez';
  const nowe = dzis >= OD_2027;
  const uwagi: string[] = [];
  const DRUGA_SZANSA = `Gdy sąd odrzuci odwołanie z powodu braku sprzeciwu, możesz jeszcze wystąpić do ZUS o przywrócenie terminu na sprzeciw (${przepisySprzeciwu(nowe, d.sprawa).termin}).`;
  if (sprzeciw === 'spozniony')
    uwagi.push(
      `Jeśli ZUS nie rozpatrzył sprzeciwu, bo był po terminie, napisz to w odwołaniu i wyjaśnij przyczynę spóźnienia. Gdy nie zależała od Ciebie, sąd uchyli decyzję i sprzeciw wróci do ZUS. Bez tego sąd może odrzucić odwołanie oparte tylko na zarzutach do orzeczenia (art. 477⁹ § 3¹ Kodeksu postępowania cywilnego). ${DRUGA_SZANSA}`,
    );
  else if (sprzeciw === 'nie')
    uwagi.push(
      `Sprzeciw przysługiwał, ale go nie było, więc odwołanie oparte tylko na zarzutach do orzeczenia sąd odrzuci (art. 477⁹ § 3¹ Kodeksu postępowania cywilnego). Jeśli masz ważny powód spóźnienia, złóż teraz do ZUS sprzeciw z wnioskiem o przywrócenie terminu (${przepisySprzeciwu(nowe, d.sprawa).termin}), a w odwołaniu napisz, że ZUS go nie rozpatrzył. Gdy spóźnienie było niezależne od Ciebie, sąd uchyli decyzję i sprzeciw wróci do ZUS. ${DRUGA_SZANSA}`,
      'Możesz też oprzeć odwołanie na innych zarzutach, na przykład na błędnie policzonym stażu, albo na nowych okolicznościach dotyczących zdrowia, które powstały po dniu orzeczenia. Przy nowych okolicznościach sprawa wraca do lekarza orzecznika, a ZUS wydaje nową decyzję (art. 477⁹ § 2¹).',
    );
  else if (d.sprawa === 'zasilek') uwagi.push('Od orzeczenia z kontroli L4 sprzeciw nie przysługuje, dlatego zarzuty do niego opisz w odwołaniu.');
  if (dzis < OD_KPC_2027)
    uwagi.push('Od 3 stycznia 2027 r. sąd może uchylić i cofnąć do ZUS więcej rodzajów decyzji, ale przy rażącym naruszeniu procedury już nie musi tego robić; do odwołań wniesionych wcześniej stosuje się dawny przepis (art. 477¹⁴ § 2¹–2³; art. 2 ustawy, Dz.U. 2026 poz. 1608).');
  return {
    etykieta: po ? 'Termin na odwołanie minął' : t.rozne && !przesuniety ? 'Odwołanie do sądu: zdąż do' : 'Odwołanie do sądu najpóźniej',
    wynik: dataPoPolsku(f.faza === 'w-terminie' ? t.zdazDo : t.wedlugArt115),
    drugaEtykieta: ETYKIETA_KC,
    drugaData: t.rozne && f.faza === 'w-terminie' ? dataPoPolsku(t.wedlugArt115) : '',
    praktycznie: linijkaDniaWolnego(t, 'odwolanie-zus', dzis),
    zdanie: t.rozne
      ? `Gdy ostatni dzień wypada w sobotę albo dzień ustawowo wolny od pracy, termin upływa następnego dnia, który nie jest dniem wolnym ani sobotą (art. 115 Kodeksu cywilnego przez art. 165 § 1 Kodeksu postępowania cywilnego).${f.faza === 'w-terminie' ? ' Bezpieczniej jednak zdążyć do pierwszej daty.' : ` Tu z ${dataPoPolsku(t.zdazDo).replace(/ r\.$/, '')} na ${dataPoPolsku(t.wedlugArt115)}`}`
      : '',
    status: s.tekst,
    klasa: s.klasa,
    srodek: 'Odwołanie, miesiąc od doręczenia decyzji',
    dokad: `Do jednostki ZUS, która wydała decyzję (art. 477⁹ § 1 Kodeksu postępowania cywilnego). Sprawę rozpozna ${SAD[d.sprawa]} (art. 477⁸)`,
    jak: 'Na piśmie albo ustnie do protokołu w ZUS, także do protokołu w sądzie (art. 477⁹ § 1 i 5). List nadaj na Poczcie Polskiej i zachowaj potwierdzenie',
    poTerminie: 'Sąd odrzuci spóźnione odwołanie, chyba że spóźnienie nie jest nadmierne i nastąpiło z przyczyn niezależnych od Ciebie (art. 477⁹ § 3)',
    kroki: [
      ...(sprzeciw === 'nie' ? ['Przygotuj dwa pisma: odwołanie od decyzji, a jeśli masz ważny powód spóźnienia, także sprzeciw z wnioskiem o przywrócenie terminu. Sprzeciw złóż pierwszy. Wzory są niżej.'] : []),
      po
        ? 'Jeśli spóźnienie nie jest duże i nie zależało od Ciebie, złóż odwołanie od razu, opisz przyczynę i dołącz dowód.'
        : 'Wskaż w odwołaniu decyzję, zarzuty, wnioski i uzasadnienie. Podpisz je (art. 477¹⁰ § 1).',
      `Złóż odwołanie w ZUS${po ? ' jak najszybciej.' : ` do ${dataPoPolsku(f.faza === 'w-terminie' ? t.zdazDo : t.wedlugArt115)}`} W placówce poproś o potwierdzenie na kopii, a przy liście zachowaj dowód nadania.`,
      'Za odwołanie nie płacisz opłaty sądowej (art. 96 ust. 1 pkt 4 ustawy o kosztach sądowych).',
      'ZUS ma 30 dni: albo uzna odwołanie w całości i zmieni lub uchyli decyzję, albo przekaże sprawę do sądu (art. 477⁹ § 2). Gdy tego nie zrobi, możesz wnieść ponaglenie (§ 7).',
      'Sąd oddala odwołanie albo zmienia decyzję i sam rozstrzyga sprawę; w niektórych przypadkach uchyla decyzję, a ZUS zajmuje się sprawą od nowa (art. 477⁹ i 477¹⁴).',
    ],
    uwagi,
    wzory: [...(sprzeciw === 'nie' ? [wzorSprzeciwu(d.sprawa, null, true)] : []), wzorOdwolania(d.sprawa, d.doreczenie, sprzeciw, po)],
  };
}

/** Teksty wyniku: te same w HTML ze strony i w skrypcie przeglądarki. */
export function opisPisma(d: DanePisma, dzis: string): OpisPisma {
  const blad = bladPisma(d, dzis);
  if (blad) throw new RangeError(blad);
  switch (rodzaj(d)) {
    case 'orzeczenie':
      return opisSprzeciwu(d, dzis);
    case 'po-sprzeciwie':
      return opisPoSprzeciwie(d, dzis);
    case 'kontrola':
      return opisKontroli(dzis);
    case 'decyzja':
      return opisDecyzji(d, dzis);
  }
}
