// Kalendarz zmian do telefonu (.ics, RFC 5545): serie powtarzalne zamiast setek pojedynczych wydarzeń, więc kalendarz da
// się usunąć kilkunastoma ruchami i wczytać ponownie. Jedna seria na każdy dzień cyklu ze zmianą (RRULE co długość cyklu),
// dni zmienione ręcznie i święta przy pracy tygodniami są wyjątkami serii (EXDATE), a wpisana zmiana albo urlop osobnym
// wydarzeniem. Godziny bez strefy („czas lokalny”): 6:00 to 6:00 na telefonie, także po zmianie czasu.
import { NAZWY, dzienCyklu, godzinyZmiany, kodDnia, kodZCyklu, pracuje, zegar, type KodDnia, type Osoba } from './brygady';
import { dodajDni, dniMiedzy } from './terminy';

const tekst = (t: string) => t.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
function zawin(linia: string): string {
  const bajty = new TextEncoder();
  const wynik: string[] = [];
  let biezacy = '';
  for (const znak of linia) {
    if (bajty.encode(biezacy + znak).length > (wynik.length ? 74 : 75)) {
      wynik.push(biezacy);
      biezacy = znak;
    } else biezacy += znak;
  }
  return [...wynik, biezacy].join('\r\n ');
}
const dzienIcs = (d: string) => d.replaceAll('-', '');
/** Dzień i minuty od jego północy (mogą przekroczyć dobę) → zapis lokalny RRRRMMDDTGGMMSS. */
const chwila = (d: string, min: number) => {
  const m = ((min % 1440) + 1440) % 1440;
  return `${dzienIcs(dodajDni(d, Math.floor(min / 1440)))}T${String(Math.floor(m / 60)).padStart(2, '0')}${String(m % 60).padStart(2, '0')}00`;
};

export interface OpcjeIcs {
  /** Pierwszy dzień w pliku (włącznie). */
  od: string;
  /** Ostatni dzień w pliku (włącznie). */
  do: string;
  /** Przypomnienie: ile minut przed zmianą; 0 = bez przypomnienia. */
  przypomnienie?: number;
  teraz?: Date;
}

const TYTUL: Partial<Record<KodDnia, string>> = { R: 'Zmiana: rano', P: 'Zmiana: popołudnie', N: 'Zmiana: nocka', D: 'Zmiana: dniówka', U: 'Urlop', L: 'L4' };

export function plikZmian(o: Osoba, { od, do: doDnia, przypomnienie = 0, teraz = new Date() }: OpcjeIcs): string {
  // Każdy rok ma własne serie z rokiem w identyfikatorze: plik na 2027 r. pobrany w grudniu zaczyna się od dziś i nie dubluje
  // grudniowych zmian z pliku na 2026 r., tylko je poprawia.
  const lata = Array.from({ length: Number(doDnia.slice(0, 4)) - Number(od.slice(0, 4)) + 1 }, (_, i) => Number(od.slice(0, 4)) + i);
  const stempel = teraz.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const { sys, start, pierwsza, zmienione } = o;
  const n = sys.cykl.length;
  // Stały identyfikator serii: ten sam cykl i rok daje te same UID, więc ponowne wczytanie poprawia wydarzenia, a nie
  // dubluje ich, a kalendarz drugiej osoby (inna brygada) nie nadpisuje pierwszego.
  const kotwica = ((dniMiedzy('2024-01-01', start) % n) + n) % n;
  const znacznik = (rok: number | string) => `${sys.id.toLowerCase().replace(/[^a-z0-9-]/g, '')}-${kotwica}-${rok}`;
  const linie: string[] = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Rytm Hali//Kalendarz brygadowy//PL', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Moje zmiany'];

  const alarm = (tytul: string) =>
    przypomnienie > 0 ? ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${tekst(tytul)}`, `TRIGGER;RELATED=START:-PT${przypomnienie}M`, 'END:VALARM'] : [];
  const wydarzenie = (uid: string, d: string, kod: KodDnia, dodatkowe: string[] = []) => {
    const g = godzinyZmiany(kod, sys, pierwsza);
    const tytul = TYTUL[kod] ?? NAZWY[kod];
    linie.push(
      'BEGIN:VEVENT',
      `UID:${uid}@rytmhali.pl`,
      `DTSTAMP:${stempel}`,
      ...(g ? [`DTSTART:${chwila(d, g.od)}`, `DTEND:${chwila(d, g.do)}`] : [`DTSTART;VALUE=DATE:${dzienIcs(d)}`, `DTEND;VALUE=DATE:${dzienIcs(dodajDni(d, 1))}`]),
      ...dodatkowe,
      `SUMMARY:${tekst(tytul)}`,
      ...(g ? [`DESCRIPTION:${tekst(`${zegar(g.od)}–${zegar(g.do)}. Kalendarz z rytmhali.pl`)}`, ...alarm(`${tytul}, ${zegar(g.od)}`)] : ['TRANSP:TRANSPARENT']),
      'END:VEVENT',
    );
  };

  const serie = (rok: number, a: string, b: string) => {
    const pierwszaPozycja = dzienCyklu(sys, start, a);
    for (let i = 0; i < Math.min(n, dniMiedzy(a, b) + 1); i++) {
      const poz = (pierwszaPozycja + i) % n;
      const kod = sys.cykl[poz] as KodDnia;
      if (!pracuje(kod)) continue;
      // Dni serii, w których ta zmiana wypada: święto przy pracy tygodniami albo dzień zmieniony ręcznie. Seria zaczyna się
      // i kończy dniem, w którym zmiana naprawdę jest, więc wyjątki są tylko w środku.
      const zmiany: string[] = [];
      const wyjatki: string[] = [];
      for (let d = dodajDni(a, i); d <= b; d = dodajDni(d, n)) (kodDnia(sys, start, d, zmienione) === kod ? zmiany : wyjatki).push(d);
      if (!zmiany.length) continue;
      const [pierwszy, ostatni] = [zmiany[0], zmiany.at(-1)!];
      const g = godzinyZmiany(kod, sys, pierwsza)!;
      wydarzenie(`zmiana-${znacznik(rok)}-${poz}`, pierwszy, kod, [
        `RRULE:FREQ=DAILY;INTERVAL=${n};UNTIL=${chwila(ostatni, g.od)}`,
        ...wyjatki.filter((d) => d > pierwszy && d < ostatni).map((d) => `EXDATE:${chwila(d, g.od)}`),
      ]);
    }
  };
  for (const rok of lata) serie(rok, od > `${rok}-01-01` ? od : `${rok}-01-01`, doDnia < `${rok}-12-31` ? doDnia : `${rok}-12-31`);
  for (const [d, k] of [...(zmienione ?? [])].sort(([a], [b]) => a.localeCompare(b))) {
    if (d < od || d > doDnia || k === 'W' || k === kodZCyklu(sys, start, d)) continue;
    wydarzenie(`dzien-${znacznik(d.slice(0, 4))}-${dzienIcs(d)}`, d, k);
  }
  linie.push('END:VCALENDAR');
  return linie.map(zawin).join('\r\n') + '\r\n';
}
