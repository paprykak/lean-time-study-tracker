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
// 2. Jednodniowe wynagrodzenie (Kodeks go nie definiuje) = stawka za godzinę × godziny zmiany, brutto.
// 3. Kwota do wypłaty przy karze = pensja po odjęciu nieobecności, na rękę, z PIT-2 i kosztami 250 zł, bez innych potrąceń.
// 4. Godziny do przepracowania = wymiar z kalendarza × etat, gdy nikt nie wpisze godzin z grafiku.
// 5. Miesiąc nieobecności dla urlopu liczymy od daty do daty (art. 112 KC); gdy nieobecność trwa, do dzisiaj.
// 6. Terminów pracodawcy nie przesuwamy na podstawie art. 115 KC (konwencja z terminy.ts).
import { PLACA_MINIMALNA } from '../../data/prawo';
import { nazwaMiesiaca, wymiarMiesiaca } from './czas-pracy';
import { doGrosza } from './dodatek-nocny';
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

export type BladNieobecnosci = 'data' | 'zakres' | 'pensja' | 'dni' | 'zmiana' | 'minuty' | 'godziny' | 'zaDuzo';
export const KOMUNIKATY: Record<BladNieobecnosci, string> = {
  data: 'Wpisz poprawną datę od 2000 do 2100 roku.',
  zakres: 'Ostatni dzień nieobecności nie może być przed pierwszym.',
  pensja: 'Wpisz pensję brutto większą od zera, na przykład 6000.',
  dni: 'Wpisz liczbę opuszczonych dni pracy: co najmniej 1 i nie więcej niż dni w podanym okresie.',
  zmiana: 'Wpisz godziny zmiany od 1 do 24.',
  minuty: 'Wpisz minuty spóźnienia od 1 do 720.',
  godziny: 'Wpisz godziny do przepracowania w miesiącu od 1 do 744 albo zostaw pole puste.',
  zaDuzo: 'Godziny nieobecności są większe niż godziny do przepracowania w miesiącu. Popraw dni, zmianę albo godziny z grafiku.',
};

const dataOk = (x: string) => poprawnaData(x) && x >= '2000-01-01' && x <= '2100-12-31';
export function bladNieobecnosci(d: DaneNieobecnosci, dzis: string): BladNieobecnosci | null {
  if (!dataOk(d.od) || (d.sytuacja === 'nieobecnosc' && d.do !== '' && !dataOk(d.do))) return 'data';
  if (d.sytuacja === 'nieobecnosc' && d.do !== '' && d.do < d.od) return 'zakres';
  if (!(d.pensja > 0 && d.pensja < 1_000_000)) return 'pensja';
  if (d.sytuacja === 'odejscie') return null;
  if (d.godzinyMiesiaca !== null && !(d.godzinyMiesiaca >= 1 && d.godzinyMiesiaca <= 744)) return 'godziny';
  if (d.sytuacja === 'spoznienie') return d.minuty >= 1 && d.minuty <= 720 ? null : 'minuty';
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
  const jednodniowe = doGrosza((d.pensja / G) * d.zmiana);
  const [rok] = rokIMiesiac(d.od);
  const doWyplaty = zostajeBrutto > 0 ? Math.max(0, nettoPensji(zostajeBrutto, TYPOWE)) : 0;
  const lata = Object.keys(PLACA_MINIMALNA).map(Number);
  // Poza latami z rejestru: najbliższy znany rok (lista dat w formularzu jest szersza niż dane o płacy minimalnej).
  const rokPlacy = Math.min(Math.max(rok, Math.min(...lata)), Math.max(...lata));
  const wolna = kwotaWolna(rokPlacy, d.etat, 0.9);
  const dziesiata = Math.floor(doWyplaty * 10 + 1e-6) / 100;
  return { obnizka, jednodniowe, doWyplaty, wolna, kara: Math.max(0, doGrosza(Math.min(d.dni * jednodniowe, dziesiata, doWyplaty - wolna))) };
}

export interface OpisNieobecnosci {
  etykieta: string;
  glowna: string;
  podpis: string;
  wiersze: [string, string][];
  uwaga: string;
}
export const LICZBA_WIERSZY = 5;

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
        ['Zasiłek dla bezrobotnych', 'nie przysługuje, gdy zwolnią Cię z Twojej winy'],
      ],
      uwaga: 'Samo nieprzychodzenie do pracy nie kończy umowy. Do jej rozwiązania to nieusprawiedliwiona nieobecność.',
    };
  }
  const G = godzinyMiesiaca(d);
  if (d.sytuacja === 'spoznienie') {
    const obnizka = obnizkaPensji(d.pensja, G, d.minuty / 60);
    return {
      etykieta: 'Pensja niższa najwyżej o',
      glowna: zl(obnizka),
      podpis: `${liczba(d.minuty)} min z ${godz(G)} do przepracowania w ${wMiesiacu}, kwota brutto.`,
      wiersze: [
        ['Kara pieniężna', 'nie za samo spóźnienie (art. 108 § 2 go nie wymienia)'],
        ['Upomnienie albo nagana', `do ${dataPoPolsku(dodajDni(d.od, 14))}, jeśli pracodawca wie od razu`],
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
  const kara = !k ? 'najwyżej jednodniowe wynagrodzenie za dzień, razem 1/10 wypłaty' : k.kara > 0 ? `najwyżej ${zl(k.kara)}` : 'nie da się potrącić: musi zostać 90% płacy minimalnej na rękę';
  return {
    etykieta: 'Pensja niższa o',
    glowna: k ? zl(k.obnizka) : 'policz miesiące osobno',
    podpis: k
      ? `${godz(d.dni * d.zmiana)} z ${godz(G)} do przepracowania w ${wMiesiacu}, kwota brutto.`
      : 'Nieobecność obejmuje więcej niż jeden miesiąc, a pensję obniża się w każdym miesiącu według jego godzin. Wpisz po kolei daty z jednego miesiąca.',
    wiersze: [
      ['Kara pieniężna', kara],
      ['Zwolnienie dyscyplinarne', trwa ? 'możliwe przez cały czas nieobecności i miesiąc po niej' : zwolnienieDo < dzis ? `termin minął ${dataPoPolsku(zwolnienieDo)}` : `możliwe do ${dataPoPolsku(zwolnienieDo)}`],
      ['Kara porządkowa', trwa ? '2 tygodnie od wiadomości, termin nie biegnie do Twojego powrotu' : `do ${dataPoPolsku(dodajDni(ostatni, 14))}`],
      ['Zawiadomienie pracodawcy', `od razu, najpóźniej ${dataPoPolsku(dodajDni(d.od, 1))}`],
      ['Urlop', minalMiesiac ? 'mniejszy: nieobecność trwa co najmniej miesiąc' : 'bez zmian: nieobecność krótsza niż miesiąc'],
    ],
    uwaga: 'Jeżeli masz L4 albo inny powód z przepisów, nieobecność można usprawiedliwić. Zawiadom pracodawcę i przekaż dowód, zanim odpowiesz na zarzuty.',
  };
}
