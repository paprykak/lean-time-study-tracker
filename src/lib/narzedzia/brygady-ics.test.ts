import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { godzinyZmiany, kodDnia, pracuje, systemZId, type KodDnia, type Osoba } from './brygady';
import { plikZmian } from './brygady-ics';
import { dodajDni, dniMiedzy } from './terminy';

const TERAZ = new Date('2026-12-24T11:00:00Z');
const osoba = (id: string, start: string, x: Partial<Osoba> = {}): Osoba => ({ sys: systemZId(id)!, start, pierwsza: 360, ...x });

/** Rozwinięcie pliku na dni (tylko to, czego plik używa): data początku → [tytuł, początek, koniec]. */
function rozwin(ics: string) {
  const linie = ics.replace(/\r\n /g, '').split('\r\n');
  const dni = new Map<string, string[]>();
  let w: Record<string, string> & { ex?: string[] } = {} as never;
  let ex: string[] = [];
  const data = (x: string) => `${x.slice(0, 4)}-${x.slice(4, 6)}-${x.slice(6, 8)}`;
  for (const l of linie) {
    if (l === 'BEGIN:VEVENT') {
      w = {} as never;
      ex = [];
    } else if (l.startsWith('EXDATE:')) ex.push(data(l.slice(7)));
    else if (/^(UID|DTSTART|DTEND|SUMMARY|RRULE)/.test(l)) w[l.split(/[:;]/)[0]] = l.slice(l.indexOf(':') + 1);
    else if (l === 'END:VEVENT') {
      const m = /INTERVAL=(\d+);UNTIL=(\d{8})/.exec(w.RRULE ?? '');
      const koniec = m ? data(m[2]) : data(w.DTSTART);
      for (let d = data(w.DTSTART); d <= koniec; d = dodajDni(d, m ? Number(m[1]) : 1)) {
        if (ex.includes(d)) continue;
        dni.set(d, [...(dni.get(d) ?? []), `${w.SUMMARY} ${w.DTSTART.slice(9, 13)}-${w.DTEND.slice(9, 13)}`]);
      }
    }
  }
  return dni;
}

const TYTUL: Record<string, string> = { R: 'Zmiana: rano', P: 'Zmiana: popołudnie', N: 'Zmiana: noc', D: 'Zmiana: dzień', U: 'Urlop', L: 'L4' };
const hhmm = (min: number) => `${String(Math.floor((min % 1440) / 60)).padStart(2, '0')}${String(min % 60).padStart(2, '0')}`;

describe('kalendarz brygadowy: plik do telefonu (.ics)', () => {
  const przypadki: [string, Osoba][] = [
    ['4 brygady 8 h', osoba('4a', '2026-12-21')],
    ['cykl 28 dni, zmiany od 5:45', osoba('4f', '2026-12-13', { pierwsza: 345 })],
    ['12 h od 7:00', osoba('12b', '2026-12-22', { pierwsza: 420 })],
    ['tygodniami ze świętami', osoba('t3', '2026-12-21')],
    ['z ręcznymi zmianami', osoba('4e', '2026-12-20', { zmienione: new Map<string, KodDnia>([['2026-12-24', 'W'], ['2026-12-26', 'N'], ['2027-01-02', 'U'], ['2027-02-28', 'L'], ['2027-12-31', 'R']]) })],
  ];
  it.each(przypadki)('%s: plik rozwinięty na dni to ten sam kalendarz', (_, o) => {
    const plik = plikZmian(o, { od: '2026-12-24', do: '2027-12-31', teraz: TERAZ });
    const dni = rozwin(plik);
    for (let i = 0; i <= dniMiedzy('2026-12-24', '2027-12-31'); i++) {
      const d = dodajDni('2026-12-24', i);
      const k = kodDnia(o.sys, o.start, d, o.zmienione);
      const g = godzinyZmiany(k, o.sys, o.pierwsza);
      const oczekiwane = pracuje(k) ? [`${TYTUL[k]} ${hhmm(g!.od)}-${hhmm(g!.do)}`] : k === 'W' ? undefined : [`${TYTUL[k]} -`];
      expect(dni.get(d), d).toEqual(oczekiwane);
    }
  });

  it('serie zamiast setek wydarzeń, wiersze do 75 bajtów, bez strefy i bez danych osoby', () => {
    const plik = plikZmian(osoba('4a', '2026-12-21'), { od: '2027-01-01', do: '2027-12-31', teraz: TERAZ });
    expect(plik.match(/BEGIN:VEVENT/g)).toHaveLength(12);
    expect(plik).not.toContain('VALARM');
    expect(plik).not.toMatch(/TZID|DTSTART:\d+T\d+Z/);
    for (const l of plik.split('\r\n')) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
    expect(plik.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });

  it('przypomnienie przed każdą zmianą, a nie przed urlopem', () => {
    const plik = plikZmian(osoba('4a', '2026-12-21', { zmienione: new Map([['2027-01-05', 'U']]) }), { od: '2027-01-01', do: '2027-12-31', przypomnienie: 120, teraz: TERAZ });
    expect(plik.match(/TRIGGER;RELATED=START:-PT120M/g)).toHaveLength(12);
    expect(plik.match(/BEGIN:VEVENT/g)).toHaveLength(13);
  });

  it('te same identyfikatory przy ponownym pobraniu, inne dla innej brygady i innego roku', () => {
    const uid = (o: Osoba, od: string, doDnia: string) => [...plikZmian(o, { od, do: doDnia, teraz: TERAZ }).matchAll(/UID:(.+)/g)].map((m) => m[1]).sort();
    const a = uid(osoba('4a', '2026-12-21'), '2026-12-24', '2027-12-31');
    expect(uid(osoba('4a', '2026-12-21'), '2027-03-01', '2027-12-31')).toEqual(a);
    expect(uid(osoba('4a', '2027-01-06'), '2026-12-24', '2027-12-31')).toEqual(a); // ten sam cykl, początek 16 dni później
    expect(uid(osoba('4a', '2026-12-25'), '2026-12-24', '2027-12-31').some((x) => a.includes(x))).toBe(false);
    expect(uid(osoba('4a', '2026-12-21'), '2028-01-01', '2028-12-31').some((x) => a.includes(x))).toBe(false);
  });

  // Zapis plików dla niezależnej biblioteki (raporty/grafik/sprawdz_ics.py): RH_ICS=<katalog> npx vitest run …
  it.runIf(process.env.RH_ICS)('zapis plików do sprawdzenia zewnętrzną biblioteką', () => {
    przypadki.forEach(([nazwa, o], i) => {
      writeFileSync(`${process.env.RH_ICS}/${i}.ics`, plikZmian(o, { od: '2026-12-24', do: '2027-12-31', przypomnienie: 60, teraz: TERAZ }));
      const dni = Array.from({ length: 373 }, (_, j) => dodajDni('2026-12-24', j)).map((d) => {
        const k = kodDnia(o.sys, o.start, d, o.zmienione);
        const g = godzinyZmiany(k, o.sys, o.pierwsza);
        return [d, k, g?.od ?? null, g?.do ?? null];
      });
      writeFileSync(`${process.env.RH_ICS}/${i}.json`, JSON.stringify({ nazwa, dni }));
    });
  });
});
