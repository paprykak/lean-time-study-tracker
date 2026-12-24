// Imienne zezwolenie do obsługi wózka jezdniowego wystawione przez pracodawcę: do kiedy najdłużej jest ważne.
// Czym było: § 4 ust. 1 pkt 2 i ust. 2 rozporządzenia Ministra Gospodarki z 10 maja 2002 r. (Dz.U. 2002 nr 70 poz. 650,
// zm. Dz.U. 2003 poz. 603): zezwolenie „wystawione przez pracodawcę, ważne na terenie zakładu pracy tego pracodawcy”,
// po szkoleniu z wynikiem pozytywnym. Terminy: § 18 rozporządzenia Ministra Rozwoju i Finansów z 15 grudnia 2017 r.
// (t.j. Dz.U. 2020 poz. 852) w brzmieniu z 15 października 2019 r. (Dz.U. 2019 poz. 1948):
//   1) wystawione do 31 grudnia 2004 r. „zachowują ważność nie dłużej niż do dnia” 31 grudnia 2023 r.;
//   2) wystawione do 31 grudnia 2014 r.: 31 grudnia 2026 r.;
//   3) wystawione od 1 stycznia 2015 r.: 31 grudnia 2027 r.
// Zezwolenia sprzed 9 września 2002 r. (wejście w życie rozporządzenia z 2002 r.) zachował jego § 17, więc należą do pkt 1.
//
// Przyjęte odczytania:
// - pkt 1 i 2 nakładają się (zezwolenie z 2003 r. też jest „wystawione do 31 grudnia 2014 r.”). Skoro oba mówią „nie dłużej
//   niż”, działa wcześniejszy termin, więc pkt 2 zostaje dla lat 2005–2014;
// - § 18 mówi tylko o zezwoleniach z rozporządzenia z 2002 r., które straciło moc 10 sierpnia 2018 r. (§ 19 i 20; ogłoszenie
//   9 stycznia 2018 r. i 7 miesięcy). Dokument z późniejszą datą nie ma podstawy w przepisach: nie podajemy daty końca
//   (wariant bezpieczny), tylko mówimy, że potrzebne jest zaświadczenie UDT;
// - „nie dłużej niż” to górna granica: wcześniejszej daty wpisanej w zezwoleniu przepis nie przesuwa.
import { dataPoPolsku, dniMiedzy, dodajDni, ileDni } from './terminy';
import type { Wydarzenie } from './kalendarz-ics';

export interface ProgZezwolenia {
  /** Punkt § 18 rozporządzenia. */
  punkt: 1 | 2 | 3;
  /** Pierwszy dzień wystawienia (null: bez dolnej granicy). */
  od: string | null;
  /** Ostatni dzień wystawienia (null: bez górnej granicy w § 18). */
  do: string | null;
  /** Ostatni dzień ważności. */
  waznoDo: string;
}

export const PROGI_ZEZWOLEN: ProgZezwolenia[] = [
  { punkt: 1, od: null, do: '2004-12-31', waznoDo: '2023-12-31' },
  { punkt: 2, od: '2005-01-01', do: '2014-12-31', waznoDo: '2026-12-31' },
  { punkt: 3, od: '2015-01-01', do: null, waznoDo: '2027-12-31' },
];

/** Od tego dnia rozporządzenie z 2002 r. nie obowiązuje i przepisy nie przewidują nowych zezwoleń (§ 19 i 20). */
export const BEZ_NOWYCH_ZEZWOLEN_OD = '2018-08-10';
/** Tyle dni przed końcem ważności przypominamy o egzaminie: termin egzaminu to najpóźniej 30 dni roboczych (ok. 6 tygodni) od kompletnego wniosku. */
export const DNI_NA_EGZAMIN = 60;

export const okresWystawienia = (p: ProgZezwolenia) =>
  !p.od ? `do ${dataPoPolsku(p.do!)}` : !p.do ? `od ${dataPoPolsku(p.od)}` : `od ${dataPoPolsku(p.od)} do ${dataPoPolsku(p.do)}`;

export type StatusZezwolenia = 'bez-podstawy' | 'wygaslo' | 'pilne' | 'wkrotce' | 'wazne';

export interface WynikZezwolenia {
  status: StatusZezwolenia;
  /** Ostatni dzień ważności; null, gdy dokument z tą datą nie ma podstawy w przepisach. */
  waznoDo: string | null;
  /** Dni od dziś do ostatniego dnia ważności (0 = dziś ostatni dzień, ujemne = po terminie). */
  dniDoKonca: number | null;
  punkt: 1 | 2 | 3 | null;
  wydarzenia: Wydarzenie[];
}

/** Ważność zezwolenia według daty wystawienia (RRRR-MM-DD) i dzisiejszej daty. */
export function zezwolenieWozek({ wystawiono, dzis }: { wystawiono: string; dzis: string }): WynikZezwolenia {
  if (wystawiono >= BEZ_NOWYCH_ZEZWOLEN_OD) return { status: 'bez-podstawy', waznoDo: null, dniDoKonca: null, punkt: null, wydarzenia: [] };
  const { waznoDo, punkt } = PROGI_ZEZWOLEN.find((p) => !p.do || wystawiono <= p.do)!;
  const dniDoKonca = dniMiedzy(dzis, waznoDo);
  const status: StatusZezwolenia = dniDoKonca < 0 ? 'wygaslo' : dniDoKonca <= DNI_NA_EGZAMIN ? 'pilne' : dniDoKonca <= 180 ? 'wkrotce' : 'wazne';
  const opis = `Imienne zezwolenie na wózek od pracodawcy (wystawione ${dataPoPolsku(wystawiono)}) jest ważne najdłużej do ${dataPoPolsku(waznoDo)} Potem do obsługi wózka podnośnikowego potrzebne jest zaświadczenie UDT. Policzone na rytmhali.pl/narzedzia/waznosc-uprawnien-udt.`;
  const kandydaci: Wydarzenie[] = [
    { data: dodajDni(waznoDo, -DNI_NA_EGZAMIN), tytul: 'Złóż wniosek o egzamin UDT na wózek', opis, przypomnienia: [0] },
    { data: waznoDo, tytul: 'Ostatni dzień ważności zezwolenia na wózek od pracodawcy', opis },
  ];
  return { status, waznoDo, dniDoKonca, punkt, wydarzenia: kandydaci.filter((w) => dniMiedzy(dzis, w.data) >= 0) };
}

export interface TekstyZezwolenia {
  naglowek: string;
  termin: string;
  status: string;
  /** Wartość data-status (kolor obok tekstu). */
  klasa: 'po-terminie' | 'pilne' | 'wkrotce' | 'w-terminie';
  /** Od kiedy potrzebne jest zaświadczenie UDT. */
  odKiedyUdt: string;
  uwaga: string;
}

/** Teksty wyniku (bez twardych spacji: dodaje je typografia() na stronie). */
export function tekstyZezwolenia(w: WynikZezwolenia): TekstyZezwolenia {
  if (w.waznoDo === null || w.dniDoKonca === null) {
    return {
      naglowek: 'Zezwolenie z tą datą',
      termin: 'Bez podstawy w przepisach',
      status: 'Sprawdź datę na dokumencie',
      klasa: 'po-terminie',
      odKiedyUdt: 'już teraz, na wózek podnośnikowy z mechanicznym podnoszeniem',
      uwaga: `Od ${dataPoPolsku(BEZ_NOWYCH_ZEZWOLEN_OD)} przepisy nie przewidują nowych zezwoleń od pracodawcy, a § 18 mówi tylko o zezwoleniach z rozporządzenia z 2002 r. Jeśli data się zgadza, nie zakładaj, że ten dokument uprawnia do obsługi wózka podnośnikowego: potrzebne jest zaświadczenie UDT.`,
    };
  }
  const dzienPo = dataPoPolsku(dodajDni(w.waznoDo, 1));
  const odKiedyUdt = `od ${dzienPo}, na wózek podnośnikowy z mechanicznym podnoszeniem`;
  if (w.status === 'wygaslo') {
    return {
      naglowek: 'Zezwolenie było ważne najdłużej do',
      termin: dataPoPolsku(w.waznoDo),
      status: `Straciło ważność: ${ileDni(w.dniDoKonca)}`,
      klasa: 'po-terminie',
      odKiedyUdt,
      uwaga: `Od ${dzienPo} to zezwolenie nie uprawnia do obsługi wózka podnośnikowego z mechanicznym podnoszeniem, także w zakładzie, który je wystawił. Potrzebne jest zaświadczenie UDT. Przepis nie przewiduje przedłużenia zezwolenia ani obsługi wózka w czasie czekania na egzamin.`,
    };
  }
  const ostatni = w.dniDoKonca === 0 ? 'dziś ostatni dzień ważności' : `koniec ważności ${ileDni(w.dniDoKonca)}`;
  const etykieta = { pilne: 'Pilne', wkrotce: 'Wkrótce', wazne: 'Ważne' }[w.status as 'pilne' | 'wkrotce' | 'wazne'];
  return {
    naglowek: 'Zezwolenie ważne najdłużej do',
    termin: dataPoPolsku(w.waznoDo),
    status: `${etykieta}: ${ostatni}`,
    klasa: w.status === 'wazne' ? 'w-terminie' : (w.status as 'pilne' | 'wkrotce'),
    odKiedyUdt,
    uwaga:
      w.status === 'pilne'
        ? `Złóż wniosek o egzamin jak najszybciej: egzamin może wypaść nawet 30 dni roboczych po kompletnym wniosku, a od ${dzienPo} bez zaświadczenia nie można obsługiwać wózka podnośnikowego. Przepis nie przewiduje przedłużenia zezwolenia.`
        : `Zdaj egzamin wcześniej: od ${dzienPo} bez zaświadczenia nie można obsługiwać wózka podnośnikowego, a przepis nie przewiduje przedłużenia zezwolenia. Gdy na zezwoleniu jest wcześniejsza data końca, liczy się ona.`,
  };
}
