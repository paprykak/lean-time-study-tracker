// Odsetki ustawowe za opóźnienie (art. 481 § 2 Kodeksu cywilnego): stopa referencyjna NBP + 5,5 punktu procentowego.
// Wzór obowiązuje od 1 stycznia 2016 r., a wysokość ogłasza Minister Sprawiedliwości w Monitorze Polskim (§ 2^4).
// Każda pozycja przeczytana 2026-12-24 w tekście obwieszczenia z API Sejmu (/eli/acts/MP/<rok>/<poz>) i porównana
// z archiwum stóp NBP (static.nbp.pl/dane/stopy/stopy_procentowe_archiwum.xml): 24 pozycje, bez różnic.
//
// NASTĘPNA STOPA: dopisz jedną linijkę na końcu listy i zmień STOPY_SPRAWDZONO. `od` to dzień, od którego obowiązuje nowa
// stopa referencyjna NBP, `ref` to ta stopa. Obwieszczenie wychodzi zwykle kilka tygodni później: do tego czasu wpisz
// mp: null (stopa wynika wprost z ustawy), a potem uzupełnij publikator
// i przepnij na niego wpis odsetkiOpoznienie2026 w src/data/prawo.ts (pilnuje tego test). Teksty strony biorą stopę stąd.

export interface StopaOdsetek {
  /** Pierwszy dzień obowiązywania (RRRR-MM-DD). */
  od: string;
  /** Stopa referencyjna NBP w procentach. */
  ref: number;
  /** Obwieszczenie Ministra Sprawiedliwości: [rok, pozycja] w Monitorze Polskim; null, gdy jeszcze nie ogłoszono. */
  mp: readonly [number, number] | null;
}

export const DODATEK_PUNKTY = 5.5;

export const STOPY_ODSETEK: readonly StopaOdsetek[] = [
  { od: '2016-01-01', ref: 1.5, mp: [2016, 47] },
  { od: '2020-03-18', ref: 1, mp: [2020, 627] },
  { od: '2020-04-09', ref: 0.5, mp: [2020, 627] },
  { od: '2020-05-29', ref: 0.1, mp: [2020, 627] },
  { od: '2021-10-07', ref: 0.5, mp: [2021, 953] },
  { od: '2021-11-04', ref: 1.25, mp: [2021, 1097] },
  { od: '2021-12-09', ref: 1.75, mp: [2021, 1202] },
  { od: '2022-01-05', ref: 2.25, mp: [2022, 109] },
  { od: '2022-02-09', ref: 2.75, mp: [2022, 285] },
  { od: '2022-03-09', ref: 3.5, mp: [2022, 375] },
  { od: '2022-04-07', ref: 4.5, mp: [2022, 482] },
  { od: '2022-05-06', ref: 5.25, mp: [2022, 586] },
  { od: '2022-06-09', ref: 6, mp: [2022, 673] },
  { od: '2022-07-08', ref: 6.5, mp: [2022, 710] },
  { od: '2022-09-08', ref: 6.75, mp: [2022, 943] },
  { od: '2023-09-07', ref: 6, mp: [2023, 1061] },
  { od: '2023-10-05', ref: 5.75, mp: [2023, 1123] },
  { od: '2025-05-08', ref: 5.25, mp: [2025, 540] },
  { od: '2025-07-03', ref: 5, mp: [2025, 685] },
  { od: '2025-09-04', ref: 4.75, mp: [2025, 1015] },
  { od: '2025-10-09', ref: 4.5, mp: [2025, 1136] },
  { od: '2025-11-06', ref: 4.25, mp: [2025, 1192] },
  { od: '2025-12-04', ref: 4, mp: [2025, 1308] },
  { od: '2026-03-05', ref: 3.75, mp: [2026, 367] },
];

/** Kiedy ostatnio sprawdzono, że po ostatniej pozycji nie było nowej stopy referencyjnej NBP ani obwieszczenia. */
export const STOPY_SPRAWDZONO = '2026-12-24';

/** Stopa odsetek ustawowych za opóźnienie w setnych procentu (9,25% → 925), bez błędów zmiennoprzecinkowych. */
export const stopaSetne = (s: Pick<StopaOdsetek, 'ref'>) => Math.round((s.ref + DODATEK_PUNKTY) * 100);
