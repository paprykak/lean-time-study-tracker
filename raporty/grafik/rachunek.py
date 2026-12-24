"""Niezależny rachunek kalendarza brygadowego (bez kodu serwisu): zmiany, godziny, nocki, niedziele, święta, wolne
weekendy i najbliższe wolne dla losowych systemów, dat i ręcznych poprawek. Wynik: przyklady.json, z którym porównuje się
src/lib/narzedzia/brygady.test.ts. Uruchomienie: python3 raporty/grafik/rachunek.py"""
import json, random
from datetime import date, timedelta
from pathlib import Path

SYSTEMY = {
    '4a': ('RRRRWPPPPWNNNNWW', 8, False), '4b': ('NNNNWWPPPPWRRRRW', 8, False), '4c': ('NNNNWPPPPWRRRRWW', 8, False),
    '4d': ('RRRRWNNNNWPPPPWW', 8, False), '4e': ('RRPPNNWW', 8, False), '4f': ('RRPPNNNWWRRPPPNNWWRRRPPNNWWW', 8, False),
    '4g': ('RRRRRRWWPPPPPPWWNNNNNNWW', 8, False), '5a': ('RRPPNNWWWW', 8, False), '12a': ('DNWW', 12, False),
    '12b': ('DDNNWWWW', 12, False), 't3': ('RRRRRWWPPPPPWWNNNNNWW', 8, True), 't3w': ('NNNNNWWPPPPPWWRRRRRWW', 8, True),
    't3n': ('RRRRRWWPPPPPWNNNNNWWW', 8, True), 't3wn': ('NNNNWWWPPPPPWWRRRRRWN', 8, True),
    't2': ('RRRRRWWPPPPPWW', 8, True), 'x8-RRWNNNW': ('RRWNNNW', 8, False), 'x12-DDWWNNWWW': ('DDWWNNWWW', 12, False),
}


def wielkanoc(r):  # algorytm Meeusa, Jonesa i Butchera
    a, b, c = r % 19, r // 100, r % 100
    d, e = divmod(b, 4)
    f = (b + 8) // 25
    g = (b - f + 1) // 3
    h = (19 * a + b - d - g + 15) % 30
    i, k = divmod(c, 4)
    l = (32 + 2 * e + 2 * i - h - k) % 7
    m = (a + 11 * h + 22 * l) // 451
    mies, dz = divmod(h + l - 7 * m + 114, 31)
    return date(r, mies, dz + 1)


def swieta(r):
    w = wielkanoc(r)
    s = {date(r, 1, 1), date(r, 1, 6), w, w + timedelta(1), date(r, 5, 1), date(r, 5, 3), w + timedelta(49), w + timedelta(60),
         date(r, 8, 15), date(r, 11, 1), date(r, 11, 11), date(r, 12, 25), date(r, 12, 26)}
    if r >= 2025:
        s.add(date(r, 12, 24))
    return s


def nocne(od, dl, pora=22 * 60):
    """Minuty zmiany w porze nocnej 22:00-6:00, liczone minuta po minucie."""
    return sum(1 for m in range(od, od + dl * 60) if (m - pora) % 1440 < 480)


losowe = random.Random(20261224)
wynik = []
for nr in range(60):
    ident = losowe.choice(list(SYSTEMY)) if nr >= len(SYSTEMY) else list(SYSTEMY)[nr]
    cykl, dl, tyg = SYSTEMY[ident]
    start = date(2026, 1, 1) + timedelta(losowe.randrange(700))
    if tyg:
        start -= timedelta(start.weekday())
    pierwsza = losowe.choice([360, 360, 330, 345, 420, 390, 0, 479] + ([719] if dl == 12 else []))
    rok = losowe.choice([2026, 2027, 2028])
    zm = {}
    for _ in range(losowe.choice([0, 0, 3, 12])):
        d = date(rok, 1, 1) + timedelta(losowe.randrange(365))
        zm[d] = losowe.choice('WUL' + ('DN' if dl == 12 else 'RPN'))

    def kod(d):
        return zm[d] if d in zm else zcyklu(d)

    def zcyklu(d):
        k = cykl[(d - start).days % len(cykl)]
        dz = nalezy(d, k)
        return 'W' if tyg and dz in swieta(dz.year) else k

    def nalezy(d, k):
        # Nocki od niedzieli do czwartku: zmiana liczy się do następnego dnia.
        return d + timedelta(1) if ident in ('t3n', 't3wn') and k == 'N' else d

    def licz(a, b):
        o = dict(zmiany=0, godziny=0, nocki=0, godzinyNocne=0, niedziele=0, swieta=0, wolneWeekendy=0, urlop=0, l4=0)
        d = a
        while d <= b:
            k = kod(d)
            praca = k in 'RPND'
            o['urlop'] += k == 'U' and zcyklu(d) in 'RPND'
            o['l4'] += k == 'L'
            if d.weekday() == 5 and not praca and kod(d + timedelta(1)) not in 'RPND':
                o['wolneWeekendy'] += 1
            if praca:
                o['zmiany'] += 1
                o['godziny'] += dl
                o['nocki'] += k == 'N'
                numer = {'R': 0, 'P': 1, 'N': 2, 'D': 0}[k] if dl == 8 else {'D': 0, 'N': 1}[k]
                o['godzinyNocne'] += nocne(pierwsza + numer * dl * 60, dl)
                dz = nalezy(d, k)
                o['niedziele'] += dz.weekday() == 6
                o['swieta'] += dz in swieta(dz.year)
            d += timedelta(1)
        o['godzinyNocne'] = round(o['godzinyNocne'] / 60, 2)
        return {k: (int(v) if k != 'godzinyNocne' else v) for k, v in o.items()}

    m = losowe.randrange(1, 13)
    koniec = date(rok + (m == 12), m % 12 + 1, 1) - timedelta(1)
    od = date(rok, 1, 1) + timedelta(losowe.randrange(300))
    a = od
    while kod(a) in 'RPND':
        a += timedelta(1)
    b = a
    while kod(b + timedelta(1)) not in 'RPND':
        b += timedelta(1)
    wynik.append(dict(system=ident, start=start.isoformat(), pierwsza=pierwsza, rok=rok, miesiac=m,
                      zmienione={d.isoformat(): k for d, k in sorted(zm.items())},
                      rokiem=licz(date(rok, 1, 1), date(rok, 12, 31)), miesiacem=licz(date(rok, m, 1), koniec),
                      od=od.isoformat(), wolne=dict(od=a.isoformat(), do=b.isoformat(), dni=(b - a).days + 1),
                      kody=''.join(kod(date(rok, 1, 1) + timedelta(i)) for i in range((date(rok, 12, 31) - date(rok, 1, 1)).days + 1))))

Path(__file__).with_name('przyklady.json').write_text(json.dumps(wynik, ensure_ascii=False), encoding='utf-8')
print(len(wynik), 'przykładów')
