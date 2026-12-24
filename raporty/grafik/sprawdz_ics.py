"""Plik .ics rozwinięty niezależnymi bibliotekami icalendar i recurring-ical-events porównany dzień po dniu z kalendarzem.
Najpierw: RH_ICS=<katalog> npx vitest run src/lib/narzedzia/brygady-ics.test.ts, potem: python sprawdz_ics.py <katalog>"""
import json, sys
from collections import defaultdict
from datetime import date, datetime, timedelta
from pathlib import Path
import icalendar, recurring_ical_events

TYTUL = dict(R='Zmiana: rano', P='Zmiana: popołudnie', N='Zmiana: nocka', D='Zmiana: dniówka', U='Urlop', L='L4')
bledy = 0
for plik in sorted(Path(sys.argv[1]).glob('*.ics')):
    kal = icalendar.Calendar.from_ical(plik.read_bytes())
    opis = json.loads(plik.with_suffix('.json').read_text(encoding='utf-8'))
    dni = defaultdict(list)
    for w in recurring_ical_events.of(kal).between(date(2026, 12, 23), date(2028, 1, 5)):
        a, b = w['DTSTART'].dt, w['DTEND'].dt
        d = a.date() if isinstance(a, datetime) else a
        dni[d.isoformat()].append((str(w['SUMMARY']), a, b))
    for d, k, od, do in opis['dni']:
        polnoc = datetime.fromisoformat(d)
        oczek = [] if k == 'W' else [(TYTUL[k], polnoc + timedelta(minutes=od), polnoc + timedelta(minutes=do))] if od is not None else [(TYTUL[k], polnoc.date(), polnoc.date() + timedelta(1))]
        if dni.pop(d, []) != oczek:
            bledy += 1
            print(opis['nazwa'], d, k)
    bledy += len(dni)
    print(plik.name, opis['nazwa'], len(opis['dni']), 'dni sprawdzonych, nadmiarowych:', len(dni))
print('BŁĘDY:', bledy)
