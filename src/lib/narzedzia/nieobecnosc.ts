// Nieusprawiedliwiona nieobecność, spóźnienie i odejście z pracy z dnia na dzień („porzucenie pracy”).
//
// Kodeks pracy (t.j. Dz.U. 2026 poz. 1245) nie zna „porzucenia pracy”: umowa trwa, dopóki ktoś jej nie rozwiąże.
// - Pensja: art. 80 (za wykonaną pracę) i § 12 ust. 1 rozp. Dz.U. 2017 poz. 927 (stawka miesięczna przez godziny do przepracowania
//   w miesiącu razy godziny nieobecności).
// - Zwolnienie bez wypowiedzenia z winy pracownika: art. 52 § 1 pkt 1, miesiąc od wiadomości pracodawcy (§ 2); przy ciągłej
//   nieobecności od jej ostatniego dnia (SR dla Wrocławia-Śródmieścia, X P 167/16, SAOS 292860).
// - Kary: art. 108 § 2–3 (pieniężna za opuszczenie pracy bez usprawiedliwienia: do jednodniowego wynagrodzenia za dzień, łącznie do
//   1/10 kwoty do wypłaty), art. 87¹ § 1 pkt 3 (musi zostać 90% płacy minimalnej na rękę), art. 109 § 1 i 3 (2 tygodnie od wiadomości).
// - Zawiadomienie: § 2 ust. 2 rozp. t.j. Dz.U. 2014 poz. 1632 (najpóźniej drugi dzień nieobecności).
// - Urlop: art. 155² § 1 pkt 6 i § 2 (nieobecność co najmniej miesiąc zmniejsza wymiar).
// - Odejście z pismem bez uzasadnionej przyczyny: art. 61¹–61² (wynagrodzenie za okres wypowiedzenia; 2 tygodnie to połowa
//   miesięcznego), art. 291 § 2 i 2¹ (rok od wiadomości, najpóźniej 3 lata).
//
// Interpretacje (opisane na stronie):
// 1. Pracodawca wie o nieobecności w jej ostatnim dniu; od tego dnia liczymy miesiąc (art. 112 KC) i 2 tygodnie.
// 2. Jednodniowe wynagrodzenie liczy się jak ekwiwalent za urlop (§ 2 ust. 1 pkt 10 rozp. Dz.U. 2017 poz. 927): pensja przez
//    współczynnik (przy części etatu obniżony, § 18 pkt 1 i § 19 rozporządzenia urlopowego). Bierzemy samą stałą pensję, brutto.
// 3. Kwota do wypłaty przy karze = pensja po odjęciu nieobecności, na rękę, z PIT-2 i kosztami 250 zł, bez innych potrąceń.
// 4. Godziny do przepracowania = wymiar z kalendarza × etat, gdy nikt nie wpisze godzin z grafiku.
// 5. Miesiąc nieobecności dla urlopu liczymy od daty do daty (art. 112 KC); gdy nieobecność trwa, do dzisiaj.
// 6. Terminów pracodawcy nie przesuwamy na podstawie art. 115 KC (konwencja z terminy.ts).
import { PLACA_MINIMALNA } from '../../data/prawo';
import { nazwaMiesiaca, wymiarMiesiaca } from './czas-pracy';
import { doGrosza } from './dodatek-nocny';
import { wspolczynnik } from './ekwiwalent';
import { godz, liczba, zl } from './format';
import { MIESIACE, type OkresWypowiedzenia } from './odszkodowanie-zwolnienie';
import { TYPOWE, kwotaWolna, nettoPensji } from './potracenia';
import { dataPoPolsku, dniMiedzy, dodajDni, dodajLata, dodajMiesiace, koniecOkresu, poprawnaData } from './terminy';
import { koniecWypowiedzenia, type Okres } from './wypowiedzenie';

export type Sytuacja = 'nieobecnosc' | 'spoznienie' | 'odejscie';
export interface DaneNieobecnosci {
  sytuacja: Sytuacja;
  /** Pierwszy dzień nieobecności, dzień spóźnienia albo dzień odejścia. */
  od: string;
  /** Ostatni dzień nieobecności; '' = trwa nadal. */
  do: string;
  /** Opuszczone dni pracy według grafiku. */
  dni: number;
  zmiana: number;
  minuty: number;
  pensja: number;
  etat: number;
  /** Godziny do przepracowania w miesiącu z grafiku; null = wymiar z kalendarza razy etat. */
  godzinyMiesiaca: number | null;
  okres: OkresWypowiedzenia;
}

export const OKRESY: Record<OkresWypowiedzenia, Okres> = {
  '2t': { jednostka: 'tydzien', ile: 2, opis: '2 tygodnie', podstawa: 'art. 36 § 1 pkt 1 Kodeksu pracy' },
  '1m': { jednostka: 'miesiac', ile: 1, opis: '1 miesiąc', podstawa: 'art. 36 § 1 pkt 2 Kodeksu pracy' },
  '3m': { jednostka: 'miesiac', ile: 3, opis: '3 miesiące', podstawa: 'art. 36 § 1 pkt 3 Kodeksu pracy' },
};

const rokIMiesiac = (data: string) => data.split('-').slice(0, 2).map(Number) as [number, number];
const godzinyMiesiaca = (d: DaneNieobecnosci) => {
  const [r, m] = rokIMiesiac(d.od);
  return d.godzinyMiesiaca ?? wymiarMiesiaca(r, m).godziny * d.etat;
};
/** Dzień, do którego liczymy: ostatni dzień nieobecności albo dzisiaj, gdy trwa. */
const koniec = (d: DaneNieobecnosci, dzis: string) => d.do || (dzis > d.od ? dzis : d.od);

export type BladNieobecnosci = 'data' | 'zakres' | 'pensja' | 'dni' | 'zmiana' | 'minuty' | 'godziny' | 'zaDuzo' | 'przyszlosc';
export const KOMUNIKATY: Record<BladNieobecnosci, string> = {
  data: 'Wpisz poprawną datę od 2000 do 2100 roku.',
  zakres: 'Ostatni dzień nieobecności nie może być przed pierwszym.',
  przyszlosc: 'Nieobecność, która dopiero się zacznie, nie może trwać nadal. Wpisz ostatni dzień.',
  pensja: 'Wpisz pensję brutto jako liczbę większą od zera i mniejszą niż 1 000 000, na przykład 6000.',
  dni: 'Wpisz liczbę opuszczonych dni pracy: co najmniej 1 i najwyżej tyle, ile dni ma podany okres.',
  zmiana: 'Wpisz godziny zmiany od 1 do 24.',
  minuty: 'Wpisz minuty spóźnienia od 1 do 720.',
  godziny: 'Wpisz godziny do przepracowania w miesiącu od 1 do 744 albo zostaw pole puste.',
  zaDuzo: 'Godziny nieobecności są większe niż godziny do przepracowania w miesiącu. Popraw je albo godziny w miesiącu.',
};

const dataOk = (x: string) => poprawnaData(x) && x >= '2000-01-01' && x <= '2100-12-31';
export function bladNieobecnosci(d: DaneNieobecnosci, dzis: string): BladNieobecnosci | null {
  if (!dataOk(d.od) || (d.sytuacja === 'nieobecnosc' && d.do !== '' && !dataOk(d.do))) return 'data';
  if (d.sytuacja === 'nieobecnosc' && d.do !== '' && d.do < d.od) return 'zakres';
  if (d.sytuacja === 'nieobecnosc' && d.do === '' && d.od > dzis) return 'przyszlosc';
  if (!(d.pensja > 0 && d.pensja < 1_000_000)) return 'pensja';
  if (d.sytuacja === 'odejscie') return null;
  if (d.godzinyMiesiaca !== null && !(d.godzinyMiesiaca >= 1 && d.godzinyMiesiaca <= 744)) return 'godziny';
  if (d.sytuacja === 'spoznienie') {
    if (!(d.minuty >= 1 && d.minuty <= 720)) return 'minuty';
    return d.minuty / 60 > godzinyMiesiaca(d) ? 'zaDuzo' : null;
  }
  if (!Number.isInteger(d.dni) || d.dni < 1 || d.dni > dniMiedzy(d.od, koniec(d, dzis)) + 1) return 'dni';
  if (!(d.zmiana >= 1 && d.zmiana <= 24)) return 'zmiana';
  if (jedenMiesiac(d, dzis) && d.dni * d.zmiana > godzinyMiesiaca(d)) return 'zaDuzo';
  return null;
}

const jedenMiesiac = (d: DaneNieobecnosci, dzis: string) => koniec(d, dzis).slice(0, 7) === d.od.slice(0, 7);

/** § 12 ust. 1 rozp. z 1996 r. (t.j. Dz.U. 2017 poz. 927): pensja / godziny miesiąca × godziny nieobecności. */
export const obnizkaPensji = (pensja: number, godzinyWMiesiacu: number, nieobecne: number) => Math.min(pensja, doGrosza((pensja / godzinyWMiesiacu) * nieobecne));

/** Najwyższa łączna kara pieniężna za `dni` dni nieobecności (art. 108 § 3 i 87¹ § 1 pkt 3). */
export function najwyzszaKara(d: DaneNieobecnosci) {
  const G = godzinyMiesiaca(d);
  const obnizka = obnizkaPensji(d.pensja, G, d.dni * d.zmiana);
  const zostajeBrutto = doGrosza(d.pensja - obnizka);
  const [rok] = rokIMiesiac(d.od);
  const jednodniowe = doGrosza(d.pensja / (wspolczynnik(rok) * d.etat));
  const doWyplaty = zostajeBrutto > 0 ? Math.max(0, nettoPensji(zostajeBrutto, TYPOWE)) : 0;
  // Poza latami z rejestru nie znamy płacy minimalnej ani podatku, więc kwoty kary nie podajemy (null).
  const wolna = rok in PLACA_MINIMALNA ? kwotaWolna(rok, d.etat, 0.9) : null;
  const dziesiata = Math.floor(doWyplaty * 10 + 1e-6) / 100;
  return { obnizka, jednodniowe, doWyplaty, wolna, kara: wolna === null ? null : Math.max(0, doGrosza(Math.min(d.dni * jednodniowe, dziesiata, doWyplaty - wolna))) };
}

export interface OpisNieobecnosci {
  etykieta: string;
  glowna: string;
  podpis: string;
  wiersze: [string, string][];
  uwaga: string;
}
export const LICZBA_WIERSZY = 5;
const WIEDZA = 'jeśli pracodawca wiedział w ostatnim dniu nieobecności';
const terminDo = (data: string, dzis: string, warunek: string, przed = 'do') => `${data < dzis ? 'termin minął' : przed} ${dataPoPolsku(data)}, ${warunek}`;

export function opisNieobecnosci(d: DaneNieobecnosci, dzis: string): OpisNieobecnosci {
  const [rok, miesiac] = rokIMiesiac(d.od);
  const wMiesiacu = `${nazwaMiesiaca(miesiac, 'miejscownik')} ${rok} r.`;
  if (d.sytuacja === 'odejscie') {
    const umowaDo = koniecWypowiedzenia(d.od, OKRESY[d.okres])!;
    return {
      etykieta: 'Najwyższe odszkodowanie dla pracodawcy',
      glowna: zl(doGrosza(d.pensja * MIESIACE[d.okres])),
      podpis: `Tyle, ile wynosi wynagrodzenie za okres wypowiedzenia (${OKRESY[d.okres].opis}). Orzeka je sąd pracy, gdy rozwiążesz umowę pismem bez wypowiedzenia, a powód był nieuzasadniony.`,
      wiersze: [
        ['Zwykłe wypowiedzenie tego dnia', `koniec umowy ${dataPoPolsku(umowaDo)}`],
        ['Porozumienie stron', 'każda data, na którą zgodzi się pracodawca'],
        ['Potrącenie z pensji', 'tylko za Twoją zgodą na piśmie albo na podstawie tytułu wykonawczego'],
        ['Roszczenie przedawnia się', `rok od dnia, gdy pracodawca dowie się o szkodzie, najpóźniej po 3 latach, czyli po ${dataPoPolsku(dodajLata(d.od, 3))}`],
        ['Zasiłek dla bezrobotnych', 'zwykle nie przysługuje, gdy umowę kończysz Ty bez uzasadnionego powodu'],
      ],
      uwaga: 'Ta kwota dotyczy odejścia pismem. Samo nieprzychodzenie do pracy nie kończy umowy: to nieusprawiedliwiona nieobecność, a jej skutki pokaże pierwsza opcja na liście.',
    };
  }
  const G = godzinyMiesiaca(d);
  if (d.sytuacja === 'spoznienie') {
    const obnizka = obnizkaPensji(d.pensja, G, d.minuty / 60);
    return {
      etykieta: 'Pensja niższa najwyżej o',
      glowna: zl(obnizka),
      podpis: `Tyle pensji brutto przepada: ${liczba(d.minuty)} min z ${godz(G)} do przepracowania w ${wMiesiacu}`,
      wiersze: [
        ['Kara pieniężna', 'nie za samo spóźnienie (art. 108 § 2 go nie wymienia)'],
        ['Upomnienie albo nagana', terminDo(dodajDni(d.od, 14), dzis, 'jeśli pracodawca wiedział od razu')],
        ['Zwolnienie z pracy', 'spóźnienia, zwłaszcza powtarzane, mogą być powodem wypowiedzenia'],
        ['Zawiadomienie pracodawcy', 'od razu, najlepiej przed rozpoczęciem zmiany'],
        ['Odpracowanie', 'tylko gdy zgodzi się pracodawca'],
      ],
      uwaga: 'Pracodawca może odjąć tylko czas, w którym nie pracujesz: za wykonaną pracę należy się wynagrodzenie (art. 80 Kodeksu pracy). Za 10 minut spóźnienia nie może więc odjąć całej godziny.',
    };
  }
  const trwa = d.do === '';
  const ostatni = koniec(d, dzis);
  const wJednym = jedenMiesiac(d, dzis);
  const k = wJednym ? najwyzszaKara(d) : null;
  const minalMiesiac = koniecOkresu(d.od, 1) <= ostatni;
  const zwolnienieDo = dodajMiesiace(ostatni, 1);
  const kara = !k || k.kara === null ? 'najwyżej jednodniowe wynagrodzenie za dzień, razem 1/10 wypłaty' : k.kara > 0 ? `najwyżej ${zl(k.kara)}` : 'nie da się potrącić: musi zostać 90% płacy minimalnej na rękę';
  return {
    etykieta: 'Pensja niższa o',
    glowna: k ? zl(k.obnizka) : 'policz miesiące osobno',
    podpis: k
      ? `Tyle pensji brutto przepada: ${godz(d.dni * d.zmiana)} z ${godz(G)} do przepracowania w ${wMiesiacu}`
      : 'Nieobecność obejmuje więcej niż jeden miesiąc, a pensję obniża się w każdym miesiącu według jego godzin. Wpisz po kolei daty z jednego miesiąca i odczytaj tylko pensję i karę. Terminy i urlop bierz z tego wyniku.',
    wiersze: [
      ['Kara pieniężna', kara],
      ['Zwolnienie dyscyplinarne', trwa ? 'możliwe przez cały czas nieobecności i miesiąc po niej' : terminDo(zwolnienieDo, dzis, WIEDZA, 'możliwe do')],
      ['Termin na ukaranie', trwa ? '2 tygodnie od wiadomości, bez czasu do Twojego powrotu, najpóźniej 3 miesiące od naruszenia' : terminDo(dodajDni(ostatni, 14), dzis, WIEDZA)],
      ['Zawiadomienie pracodawcy', dodajDni(d.od, 1) < dzis ? `od razu, termin minął ${dataPoPolsku(dodajDni(d.od, 1))}` : `od razu, najpóźniej ${dataPoPolsku(dodajDni(d.od, 1))}`],
      ['Urlop', minalMiesiac ? 'może być mniejszy: nieobecność trwa co najmniej miesiąc' : 'bez zmian: nieobecność krótsza niż miesiąc'],
    ],
    uwaga: 'Jeżeli masz L4 albo inny powód z przepisów, nieobecność można usprawiedliwić. Zawiadom pracodawcę i przekaż dowód, zanim odpowiesz na zarzuty.',
  };
}
