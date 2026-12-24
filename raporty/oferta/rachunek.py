"""Niezależny rachunek porównania ofert (bez kodu serwisu): na rękę z etatu i zlecenia, dodatek za noc, godzina od drzwi do drzwi
dla losowych ofert. Wynik: przyklady.json, z którym porównuje się src/lib/narzedzia/oferta.test.ts.
Uruchomienie: python3 raporty/oferta/rachunek.py"""
import json, random
from datetime import date, timedelta
from decimal import Decimal as D, ROUND_HALF_UP
from pathlib import Path

GR, ZL = D('0.01'), D('1')
gr = lambda x: D(x).quantize(GR, ROUND_HALF_UP)
zl = lambda x: D(x).quantize(ZL, ROUND_HALF_UP)
PLACA = {2026: D(4806), 2027: D(4950)}
GODZINA = {2026: D('31.40'), 2027: D('32.30')}


def wielkanoc(r):  # algorytm Gaussa w wersji Meeusa
    a, b, c = r % 19, r // 100, r % 100
    d, e = divmod(b, 4)
    g = (b - (b + 8) // 25 + 1) // 3
    h = (19 * a + b - d - g + 15) % 30
    i, k = divmod(c, 4)
    l = (32 + 2 * e + 2 * i - h - k) % 7
    m = (a + 11 * h + 22 * l) // 451
    mies, dz = divmod(h + l - 7 * m + 114, 31)
    return date(r, mies, dz + 1)


def swieta(r):
    w = wielkanoc(r)
    return {date(r, *x) for x in [(1, 1), (1, 6), (5, 1), (5, 3), (8, 15), (11, 1), (11, 11), (12, 24), (12, 25), (12, 26)]} | {w, w + timedelta(1), w + timedelta(49), w + timedelta(60)}


def godziny_miesiaca(r, m):
    """8 h za każdy dzień od poniedziałku do piątku minus 8 h za święto poza niedzielą (także w sobotę)."""
    d, h = date(r, m, 1), 0
    while d.month == m:
        h += 8 * (d.weekday() < 5) - 8 * (d in swieta(r) and d.weekday() != 6)
        d += timedelta(1)
    return h


def etat(B, ulga):
    B = D(B)
    spol = sum(gr(B * D(p) / 100) for p in ('9.76', '1.5', '2.45'))
    zdr = gr((B - spol) * 9 / 100)
    podst = D(0) if ulga else max(D(0), zl(B - 250 - spol))
    zal = D(0) if ulga else max(D(0), zl(podst * 12 / 100 - 300))
    return gr(B - spol - zdr - zal - max(D(0), podst * 12 - 120000) * 20 / 100 / 12)


def zlecenie(B, wiek):
    B = D(B)
    if wiek == 'student':
        return B
    spol = sum(gr(B * D(p) / 100) for p in ('9.76', '1.5'))
    zdr = gr((B - spol) * 9 / 100)
    if wiek == 'do26':
        zal = D(0)
    elif B <= 200:
        zal = zl(B * 12 / 100)
    else:
        podst = zl(B - spol - gr((B - spol) / 5))
        zal = max(D(0), zl(podst * 12 / 100 - 300))
        return gr(B - spol - zdr - zal - max(D(0), podst * 12 - 120000) * 20 / 100 / 12)
    return B - spol - zdr - zal


ZMIANY = dict(dzien=(8, 0), dwie=(8, 0), trzy=(8, D(1) / 3), dn12=(12, D(1) / 2), d12=(12, 0), n8=(8, 1), n12=(12, 1))
los = random.Random(20270104)
wynik = []
for nr in range(300):
    rok = los.choice([2026, 2027, 2027])
    wiek, urlop = los.choice(['zwykle', 'zwykle', 'do26', 'student']), los.choice([20, 26])
    o = dict(umowa=los.choice(['praca', 'zlecenie']), za=los.choice(['hb', 'mb']), zmiany=los.choice(list(ZMIANY)), tydzien=los.choice([40, 40, 40, 30, 20]),
             noc=los.choice([None, None, 0, 4, 7.5]), premiaZa=los.choice('mmh'), premiaPewna=los.random() < 0.5, inne=los.choice([0, 0, 150]), dojazd=los.choice([0, 15, 30, 55]),
             kosztZa=los.choice('dm'), przerwa=los.choice([0, 0, 30, 45]))
    o['premia'] = los.choice([0, 0, 300, 850.5]) if o['premiaZa'] == 'm' else los.choice([0, 2, 5.5])
    o['koszt'] = los.choice([0, 120, 350]) if o['kosztZa'] == 'm' else los.choice([0, 8, 27.4])
    x = round(los.uniform(24, 95), 2) if o['za'] == 'hb' else round(los.uniform(3000, 15500))
    postac = los.choice(['jedna', 'jedna', 'widelki', 'do'])
    o['od'], o['do'] = (x, None) if postac == 'jedna' else (x, round(x * 1.2, 2)) if postac == 'widelki' else (None, x)
    dl, udzial = ZMIANY[o['zmiany']]
    miesiace = [godziny_miesiaca(rok, m) for m in range(1, 13)]
    e = D(o['tydzien']) / 40
    pelne, praca = sum(miesiace) * e, (sum(miesiace) - urlop * 8) * e
    platne = pelne if o['umowa'] == 'praca' else praca
    ustawowy = gr(sum(gr(gr(PLACA[rok] / h) * 20 / 100) for h in miesiace) / 12)
    noc = D(str(o['noc'] or 0))
    if o['umowa'] == 'praca':
        noc = max(noc, ustawowy)
    najnizsza = PLACA[rok] * e / (pelne / 12) if o['umowa'] == 'praca' else GODZINA[rok]
    na_godzine = lambda k: D(str(k)) if o['za'] == 'hb' else D(str(k)) / (pelne / 12)
    pewna = na_godzine(o['od']) if o['od'] is not None else min(na_godzine(o['do']), najnizsza)
    gorna = na_godzine(o['do'] if o['do'] is not None else o['od'])
    premia = D(str(o['premia'])) * (platne / 12 if o['premiaZa'] == 'h' else 1)
    reka = lambda b: etat(b, wiek != 'zwykle') if o['umowa'] == 'praca' else zlecenie(b, wiek)
    dojazdy = praca / dl / 12
    koszt = D(str(o['koszt'])) * (dojazdy if o['kosztZa'] == 'd' else 1)
    poza = (praca + praca / dl * (2 * o['dojazd'] + o['przerwa']) / 60) / 12

    def kwoty(stawka, z_premia):
        pr = premia if z_premia else D(0)
        # Etat poniżej płacy minimalnej: wyrównanie (premia się wlicza, dodatek za noc nie).
        wyr = max(D(0), PLACA[rok] * e - stawka * pelne / 12 - pr) if o['umowa'] == 'praca' else D(0)
        brutto = gr((stawka * platne + noc * platne * udzial * 8 / dl) / 12 + pr + wyr)
        r = reka(brutto)
        z = r + D(str(o['inne'])) - koszt
        return dict(brutto=float(brutto), naReke=float(r), zostaje=float(gr(z)), zaGodzinePracy=float(gr(r * 12 / praca)), odDrzwi=float(gr(z / poza)))

    lepiej = (o['do'] is not None and gorna != pewna) or (o['premia'] and not o['premiaPewna'])
    wynik.append(dict(rok=rok, wiek=wiek, urlop=urlop, oferta=o, wynik=dict(
        **kwoty(pewna, o['premiaPewna']), najlepiej=kwoty(gorna, True) if lepiej else None,
        dojazdow=float(round(dojazdy, 6)), nocki=float(round(dojazdy * udzial, 6)), godzinPozaDomem=float(round(poza, 6)))))
Path(__file__).with_name('przyklady.json').write_text(json.dumps(wynik, ensure_ascii=False), encoding='utf-8')
print(len(wynik), 'ofert')
