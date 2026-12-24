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
//   3.01.2027); termin liczy wspólna funkcja `terminOdwolania` z co-wolno-na-l4.ts (art. 112 i 115 KC przez art. 165 § 1 KPC);
// - kontrola L4: art. 59 ust. 7, 8 i 10 ustawy zasiłkowej; sprzeciw wyłącza art. 85f ust. 1.
// Przyjęte interpretacje (na stronie w „Jak liczymy”):
// - orzeczenie doręczone w 2026 r. z terminem kończącym się w 2027 r.: nadal 14 dni od doręczenia (oba brzmienia są takie
//   same); o tym, kto rozpatruje, decyduje dzień wydania nowego orzeczenia (art. 38 ust. 1);
// - tryb pokazujemy według dnia „dziś” w przeglądarce, więc strona jest poprawna bez przebudowy po Nowym Roku;
// - art. 477⁹ § 3¹ KPC (odrzucenie odwołania bez sprzeciwu) nie dotyczy kontroli L4: tam sprzeciwu wnieść nie można;
// - 7 dni z art. 58 § 2 KPA na prośbę o przywrócenie terminu: ustawa o ZUS nie powtarza tego terminu, podajemy go jako
//   bezpieczniejszy wariant.
import { OD_2027, stanTerminu, stanTerminuPracownika, terminOdwolania, type KlasaStatusu } from './co-wolno-na-l4';
import { dataPoPolsku, dodajDni, dzienWolnyArt115, fazaTerminu, linijkaDniaWolnego, poprawnaData, terminPracownika, type TerminPracownika } from './terminy';

export const PISMA = {
  orzeczenie: 'Orzeczenie lekarza orzecznika',
  'po-sprzeciwie': 'Orzeczenie po sprzeciwie',
  decyzja: 'Decyzja ZUS',
  kontrola: 'Pismo po kontroli L4',
} as const;
export type Pismo = keyof typeof PISMA;

export const SPRAWY = {
  renta: 'Renta',
  rehabilitacyjne: 'Świadczenie rehabilitacyjne',
  uszczerbek: 'Uszczerbek na zdrowiu',
  zasilek: 'Zasiłek po kontroli L4',
} as const;
export type Sprawa = keyof typeof SPRAWY;

export const SPRZECIWY = { tak: 'Tak', nie: 'Nie', bez: 'Nie było orzeczenia' } as const;
export type Sprzeciw = keyof typeof SPRZECIWY;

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

export function bladPisma(d: DanePisma, dzis: string): string | null {
  if (!poprawnaData(d.doreczenie)) return 'Wpisz pełną datę doręczenia pisma.';
  if (d.doreczenie > dzis) return 'Dzień doręczenia nie może być późniejszy niż dziś.';
  if (d.doreczenie < NAJWCZESNIEJ) return 'Wpisz datę od 1 stycznia 2018 r.';
  return null;
}

/** Sprzeciw: 14 dni od doręczenia, bez dnia doręczenia; koniec w sobotę albo dzień wolny przesuwa art. 57 § 4 KPA (ta sama reguła co art. 115 KC). */
export const terminSprzeciwu = (doreczenie: string): TerminPracownika => terminPracownika(dodajDni(doreczenie, DNI_SPRZECIWU));

/** Pismo po kontroli L4 to także „orzeczenie” w sprawie zasiłku po kontroli. */
const rodzaj = (d: DanePisma): Pismo => (d.sprawa === 'zasilek' && d.pismo !== 'decyzja' ? 'kontrola' : d.pismo);

/** Czy przy tych odpowiedziach pytamy o sprzeciw od orzeczenia. */
export const pytanieOSprzeciw = (d: Pick<DanePisma, 'pismo' | 'sprawa'>) => d.pismo === 'decyzja' && d.sprawa !== 'zasilek';

const SAD: Record<Sprawa, string> = { renta: 'sąd okręgowy', rehabilitacyjne: 'sąd rejonowy', uszczerbek: 'sąd rejonowy', zasilek: 'sąd rejonowy' };
const O_CO: Record<Sprawa, string> = {
  renta: 'renty z tytułu niezdolności do pracy',
  rehabilitacyjne: 'świadczenia rehabilitacyjnego',
  uszczerbek: 'jednorazowego odszkodowania (uszczerbek na zdrowiu)',
  zasilek: 'zasiłku chorobowego',
};
const nazwaDnia = (data: string) => {
  const p = dzienWolnyArt115(data);
  return p === 'sobota' || p === 'niedziela' ? p : `dzień wolny od pracy (${p})`;
};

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

const przepisySprzeciwu = (nowe: boolean) =>
  nowe
    ? { termin: 'art. 85f ust. 3 ustawy o systemie ubezpieczeń społecznych', podstawa: 'art. 85f ust. 11' }
    : { termin: 'art. 14 ust. 2c ustawy o emeryturach i rentach z FUS', podstawa: 'art. 14 ust. 3' };

const DECYZJA_PO = 'Gdy przyjdzie decyzja, masz miesiąc na odwołanie do sądu. Wróć tu wtedy i wybierz „Decyzja ZUS”.';
const BEZ_DECYZJI = 'Jeśli decyzji nie ma przez 2 miesiące od złożenia wniosku, możesz odwołać się do sądu także z powodu jej braku (art. 83 ust. 3 ustawy o systemie ubezpieczeń społecznych).';
const NOWE_BADANIE =
  'Stawiaj się na badania wyznaczone przez ZUS. Gdy nie możesz przyjść nie ze swojej winy, w 7 dni od terminu badania albo od ustania przeszkody złóż wniosek o nowy termin i ją uprawdopodobnij; inaczej ZUS umorzy postępowanie albo wstrzyma wypłatę (art. 85c ust. 7–8 ustawy o systemie ubezpieczeń społecznych).';

function opisSprzeciwu(d: DanePisma, dzis: string): OpisPisma {
  const t = terminSprzeciwu(d.doreczenie);
  const f = fazaTerminu(t, dzis);
  const nowe = dzis >= OD_2027;
  const po = f.faza === 'po-terminie';
  const p = przepisySprzeciwu(nowe);
  const s =
    f.faza === 'tylko-art-115'
      ? { tekst: `Termin przesunął się z dnia wolnego: ostatni dzień to ${f.dni === 0 ? 'dziś' : dataPoPolsku(t.wedlugArt115)}`, klasa: 'pilne' as const }
      : po
        ? stanTerminu(t.wedlugArt115, dzis)
        : f.dni === 0 && t.rozne
          ? { tekst: 'Zdąż do: dziś', klasa: 'pilne' as const }
          : stanTerminu(t.zdazDo, dzis);
  const kto = nowe
    ? 'Sprawę rozpatruje inny lekarz orzecznik, a gdy jest szczególnie skomplikowana, mogą to być trzej lekarze (art. 85f ust. 5, 7 i 8). Nie wiąże ich zakres sprzeciwu, więc oceniają wszystko od nowa: wynik może być lepszy albo gorszy (ust. 6).'
    : 'Do 31 grudnia 2026 r. sprzeciw rozpatruje komisja lekarska ZUS. Jeśli do tego dnia nie wyda orzeczenia, od 1 stycznia 2027 r. rozpatrzy go inny lekarz orzecznik, a w sprawie szczególnie skomplikowanej trzej (art. 38 ust. 1 ustawy z 18 grudnia 2025 r.). Nie składasz sprzeciwu drugi raz.';
  const uwagi: string[] = [];
  if (!nowe && t.wedlugArt115 >= OD_2027)
    uwagi.push('Termin kończy się już w 2027 r., ale się nie zmienia: dawny i nowy przepis dają 14 dni od doręczenia. Sprzeciw możesz złożyć i w grudniu, i w styczniu.');
  if (po)
    uwagi.push('Jeśli decyzja już przyszła, pilnuj osobno miesiąca na odwołanie od niej. Wybierz „Decyzja ZUS”, a policzymy ten termin.');
  return {
    etykieta: po ? 'Termin na sprzeciw minął' : t.rozne ? 'Sprzeciw do ZUS: zdąż do' : 'Sprzeciw do ZUS najpóźniej',
    wynik: dataPoPolsku(t.zdazDo),
    drugaEtykieta: ETYKIETA_KPA,
    drugaData: t.rozne ? dataPoPolsku(t.wedlugArt115) : '',
    praktycznie:
      t.rozne && f.faza === 'w-terminie'
        ? `To ${nazwaDnia(t.zdazDo)}. Placówka ZUS może być wtedy nieczynna, ale sprzeciw możesz tego dnia wysłać przez eZUS albo nadać na Poczcie Polskiej, jeśli jest otwarta.`
        : '',
    zdanie: t.rozne
      ? `Gdy ostatni dzień wypada w sobotę albo dzień ustawowo wolny od pracy, termin upływa następnego dnia, który nie jest dniem wolnym ani sobotą (art. 57 § 4 Kodeksu postępowania administracyjnego).${po ? '' : ' Bezpieczniej jednak zdążyć do pierwszej daty.'}`
      : '',
    status: s.tekst,
    klasa: s.klasa,
    srodek: po ? 'Sprzeciw z wnioskiem o przywrócenie terminu' : 'Sprzeciw, 14 dni od doręczenia orzeczenia',
    dokad: nowe
      ? 'Do ZUS (art. 85f ust. 2 ustawy o systemie ubezpieczeń społecznych). Przepis nie wskazuje placówki; najprościej do tej, która wydała orzeczenie'
      : 'Do ZUS, do jednostki właściwej dla Twojego miejsca zamieszkania (art. 14 ust. 2b ustawy o emeryturach i rentach z FUS)',
    jak: 'Na piśmie w placówce, przez eZUS albo listem na Poczcie Polskiej: liczy się dzień nadania (art. 57 § 5 KPA). Zachowaj potwierdzenie',
    poTerminie: `ZUS nie rozpatrzy spóźnionego sprzeciwu, chyba że na Twój wniosek przywróci termin w uzasadnionym przypadku (${p.termin}). Bez tego orzeczenie jest podstawą decyzji (${p.podstawa})`,
    kroki: [
      po
        ? 'Złóż jak najszybciej sprzeciw razem z wnioskiem o przywrócenie terminu. Napisz, co przeszkodziło, i dołącz dowód. Ustawa nie podaje terminu na taki wniosek; bezpieczniej zmieścić się w 7 dniach od ustania przeszkody (art. 58 § 2 KPA).'
        : 'Napisz, z którym ustaleniem się nie zgadzasz i dlaczego. Możesz użyć wzoru z tej strony albo formularza OL-4 z ZUS.',
      'Dołącz kopie dokumentów, których lekarz orzecznik nie widział: wyniki badań, karty leczenia, opinie.',
      kto,
      ...(nowe ? [NOWE_BADANIE] : []),
      `Na podstawie nowego orzeczenia ZUS wydaje decyzję. Od tego orzeczenia nie ma już sprzeciwu. ${DECYZJA_PO}`,
    ],
    uwagi: [
      'Nie czekaj ze sprzeciwem na decyzję. Bez niego sąd odrzuci odwołanie oparte tylko na zarzutach do orzeczenia (art. 477⁹ § 3¹ Kodeksu postępowania cywilnego).',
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
        ? 'ZUS ma 30 dni na decyzję od wyjaśnienia ostatniej potrzebnej okoliczności (art. 118 ust. 1 ustawy o emeryturach i rentach z FUS).'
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
    kroki: [kiedy, DECYZJA_PO, 'W odwołaniu możesz kwestionować także orzeczenie, bo sprzeciw był już wniesiony (art. 477⁹ § 3¹ Kodeksu postępowania cywilnego).', BEZ_DECYZJI],
    uwagi: [
      nowe
        ? 'Orzeczenie wydane po ponownym rozpatrzeniu jest ostatnim w ZUS: sprzeciw od niego nie przysługuje (art. 85f ust. 9 ustawy o systemie ubezpieczeń społecznych). Tak samo jest z orzeczeniem komisji lekarskiej z 2026 r.: jest podstawą decyzji (dawny art. 14 ust. 3 ustawy o emeryturach i rentach z FUS).'
        : 'Orzeczenie komisji lekarskiej jest podstawą decyzji, a sprzeciw przysługuje tylko od orzeczenia lekarza orzecznika (art. 14 ust. 2a i 3 ustawy o emeryturach i rentach z FUS).',
    ],
  };
}

function opisKontroli(dzis: string): OpisPisma {
  return {
    ...BEZ_TERMINU,
    etykieta: 'Sprzeciw po kontroli L4',
    wynik: 'Nie przysługuje',
    status: 'Odwołasz się dopiero od decyzji ZUS',
    srodek: 'Odwołanie do sądu od decyzji o braku prawa do zasiłku',
    dokad: 'Dziś nic nie składasz do sądu. Odwołanie od decyzji wniesiesz przez ZUS',
    jak: 'Poproś lekarza prowadzącego o kopię dokumentacji: przyda się w odwołaniu',
    poTerminie: 'Od samego pisma nie biegnie termin. Miesiąc na odwołanie policzysz od doręczenia decyzji',
    kroki: [
      'Sprawdź w piśmie datę, od której lekarz orzecznik uznał Cię za osobę zdolną do pracy. Od niej zwolnienie traci ważność (art. 59 ust. 7 ustawy zasiłkowej).',
      'To pismo działa jak orzeczenie o braku przeciwwskazań do pracy na Twoim stanowisku (art. 59 ust. 8). Dotychczasowe L4 nie usprawiedliwia już nieobecności od tej daty, więc od razu skontaktuj się z pracodawcą, a gdy dalej chorujesz, także z lekarzem.',
      `ZUS wydaje decyzję o braku prawa do zasiłku i przesyła jej kopię pracodawcy (art. 59 ust. 10–11). ${DECYZJA_PO}`,
      'Gdy decyzji nie ma, a zasiłek nie został wypłacony, złóż w ZUS wniosek o ustalenie uprawnień do zasiłku (art. 63 ust. 1). Jeśli ZUS nie wyda decyzji przez 2 miesiące od wniosku, możesz odwołać się do sądu (art. 83 ust. 3 ustawy o systemie ubezpieczeń społecznych).',
    ],
    uwagi: [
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
      `${sprawa === 'renta' ? 'Sąd Okręgowy' : 'Sąd Rejonowy'} w [miasto z pouczenia w decyzji]`,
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
      'Zarzucam, że [np. ZUS błędnie ustalił stan zdrowia; pominął dokumenty z leczenia; błędnie ustalił okres ubezpieczenia].',
      ...(sprzeciw === 'nie' && sprawa !== 'zasilek' ? ['Zarzucam też, że ZUS nie rozpatrzył sprzeciwu wniesionego dnia [data]; spóźnienie nastąpiło z przyczyn ode mnie niezależnych: [przyczyna]. [Usuń ten akapit, jeśli sprzeciwu nie było.]'] : []),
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
  const { termin: t } = terminOdwolania(d.doreczenie);
  const f = fazaTerminu(t, dzis);
  const po = f.faza === 'po-terminie';
  const s = stanTerminuPracownika(t, dzis);
  const sprzeciw = pytanieOSprzeciw(d) ? d.sprzeciw : 'bez';
  const nowe = dzis >= OD_2027;
  const uwagi: string[] = [];
  if (sprzeciw === 'nie')
    uwagi.push(
      `Sprzeciwu nie było, więc odwołanie oparte tylko na zarzutach do orzeczenia sąd odrzuci (art. 477⁹ § 3¹ Kodeksu postępowania cywilnego). Jeśli masz ważny powód spóźnienia, złóż teraz do ZUS sprzeciw z wnioskiem o przywrócenie terminu (${przepisySprzeciwu(nowe).termin}), a w odwołaniu napisz, że ZUS go nie rozpatrzył. Gdy spóźnienie było niezależne od Ciebie, sąd uchyli decyzję i sprzeciw wróci do ZUS.`,
      'Możesz też oprzeć odwołanie na innych zarzutach, na przykład na błędnie policzonym stażu, albo na nowych okolicznościach dotyczących zdrowia, które powstały po dniu orzeczenia. Przy nowych okolicznościach sprawa wraca do lekarza orzecznika, a ZUS wydaje nową decyzję (art. 477⁹ § 2¹).',
    );
  else if (d.sprawa === 'zasilek') uwagi.push('Od orzeczenia z kontroli L4 sprzeciw nie przysługuje, dlatego zarzuty do niego opisz w odwołaniu.');
  if (dzis < OD_KPC_2027)
    uwagi.push('Od 3 stycznia 2027 r. sąd częściej może uchylić decyzję i cofnąć sprawę do ZUS; do odwołań wniesionych wcześniej stosuje się dawny przepis (art. 477¹⁴ § 2¹–2³; art. 2 ustawy, Dz.U. 2026 poz. 1608).');
  return {
    etykieta: po ? 'Termin na odwołanie minął' : t.rozne ? 'Odwołanie do sądu: zdąż do' : 'Odwołanie do sądu najpóźniej',
    wynik: dataPoPolsku(t.zdazDo),
    drugaEtykieta: ETYKIETA_KC,
    drugaData: t.rozne ? dataPoPolsku(t.wedlugArt115) : '',
    praktycznie: linijkaDniaWolnego(t, 'odwolanie-zus', dzis),
    zdanie: t.rozne
      ? `Gdy ostatni dzień wypada w sobotę albo dzień ustawowo wolny od pracy, termin upływa następnego dnia, który nie jest dniem wolnym ani sobotą (art. 115 Kodeksu cywilnego przez art. 165 § 1 Kodeksu postępowania cywilnego).${po ? '' : ' Bezpieczniej jednak zdążyć do pierwszej daty.'}`
      : '',
    status: s.tekst,
    klasa: s.klasa,
    srodek: 'Odwołanie, miesiąc od doręczenia decyzji',
    dokad: `Do jednostki ZUS, która wydała decyzję (art. 477⁹ § 1 Kodeksu postępowania cywilnego). Sprawę rozpozna ${SAD[d.sprawa]} (art. 477⁸)`,
    jak: 'Na piśmie albo ustnie do protokołu w ZUS, także do protokołu w sądzie (art. 477⁹ § 1 i 5). List nadaj na Poczcie Polskiej i zachowaj potwierdzenie',
    poTerminie: 'Sąd odrzuci spóźnione odwołanie, chyba że spóźnienie nie jest nadmierne i nastąpiło z przyczyn niezależnych od Ciebie (art. 477⁹ § 3)',
    kroki: [
      po
        ? 'Jeśli spóźnienie nie jest duże i nie zależało od Ciebie, złóż odwołanie od razu, opisz przyczynę i dołącz dowód.'
        : 'Wskaż w odwołaniu decyzję, zarzuty, wnioski i uzasadnienie. Podpisz je (art. 477¹⁰ § 1).',
      'Za odwołanie nie płacisz opłaty sądowej (art. 96 ust. 1 pkt 4 ustawy o kosztach sądowych).',
      'ZUS ma 30 dni: albo uzna odwołanie w całości i zmieni decyzję, albo przekaże sprawę do sądu (art. 477⁹ § 2). Gdy tego nie zrobi, możesz wnieść ponaglenie (§ 7).',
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
