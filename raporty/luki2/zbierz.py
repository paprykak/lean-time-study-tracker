# Podpowiedzi Google (hl=pl, gl=pl), metoda z raporty/luki/zbierz.py, inne ziarna. Użycie: zbierz.py <wynik.json> [plik z frazami]
import json, urllib.request, urllib.parse, time, sys
ZIARNA = ["wózek widłowy praca","suwnica","podest ruchomy","magazynier","operator wózka","brygadzista","akord","premia","potrącenia z wypłaty",
"komornik wypłata","komornik wynagrodzenie","zaliczka na poczet wynagrodzenia","pasek wypłaty","RMUA","umowa zlecenie student","druga praca","badania sanepidowskie",
"mróz w pracy","chłodnia praca","praca stojąca","praca w święta","praca 12 godzin","nieobecność nieusprawiedliwiona","porozumienie stron",
"przeniesienie na inne stanowisko","telefon w pracy","przeszukanie pracownika","palenie w pracy","szatnia pracownicza","apteczka w pracy","pierwsza pomoc w pracy",
"spóźnienie do pracy","pracodawca żąda dokumentów","porzucenie pracy","wypłata pod stołem","premia uznaniowa","dodatek za szkodliwe","dodatek funkcyjny",
"zmiana grafiku","porwane ubranie w pracy","dojazd do pracy zwrot","urodziny dzień wolny pracownik","szef krzyczy","wypowiedzenie pracownika"]
PRE = ["czy","ile","kiedy","czy pracodawca może"]
frazy=[]
if len(sys.argv)>2: frazy=[l.strip() for l in open(sys.argv[2]) if l.strip()]
else:
    for s in ZIARNA:
        frazy.append(s)
        for p in PRE:
            frazy.append(f"{p} {s}")
            if p!="czy pracodawca może": frazy.append(f"{s} {p}")
wyn={}
for f in frazy:
    url="https://suggestqueries.google.com/complete/search?client=firefox&hl=pl&gl=pl&q="+urllib.parse.quote(f)
    for proba in range(3):
        try:
            with urllib.request.urlopen(url, timeout=15) as r:
                b=r.read()
                try: t=b.decode('utf-8')
                except UnicodeDecodeError: t=b.decode('iso-8859-2')
                wyn[f]=json.loads(t)[1]; break
        except Exception as e:
            print(f, e, file=sys.stderr); time.sleep(4)
    time.sleep(0.8)
json.dump(wyn, open(sys.argv[1],'w'), ensure_ascii=False, indent=1)
print(len(frazy), len(wyn), sum(len(v) for v in wyn.values()), len({x for v in wyn.values() for x in v}))
