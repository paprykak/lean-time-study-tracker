# Ile różnych podpowiedzi Google należy do każdej sprawy. Szum (oferty, memy, senniki, szkoła, tłumaczenia) odrzucamy.
# Podpowiedź liczy się raz, w pierwszym pasującym skupisku. Uruchomienie: python3 raporty/luki2/skupiska.py
import json,re
S=set()
for f in('baza','sonda'):
    for v in json.load(open(f'raporty/luki2/podpowiedzi-{f}.json')).values(): S|=set(v)
SZUM=r'sennik|mem|po angielsku|po niemiecku|w szkole|zachowanie|forum|olx|allegro|cda|film|gazetka|pdf|wzór|druk|tekst piosenki|kurs|cytat|śmieszn|smieszn|krzyżówk'
K=[('Komornik, zajęcie, alimenty, potrącenia',r'komorn|zajęci\w* (wyn|kom)|potrąc|potrac|alimen|kwota wolna'),
('Porzucenie pracy, nieusprawiedliwiona nieobecność, spóźnienie, odejście z dnia na dzień',r'porzuc|nieobecn|spóźn|spozn|rzuci|odej[śs]cie z pracy|nieprzyj|nie (moge |mogę )?przyj|przyszed|poszed\w* do pracy|zwolnienie dyscypl'),
('Premia i dodatek funkcyjny: do czego się wlicza, ile na rękę',r'premi|funkcyjn|trzynastk'),
('Badania sanepidowskie, książeczka',r'sanep|książeczk|ksiazeczk'),
('Zmiana grafiku, ile dni wcześniej',r'grafik'),
('RMUA, pasek wypłaty',r'rmua|pasek|paska'),
('Porozumienie stron',r'porozumieni'),
('Dodatek za szkodliwe warunki',r'szkodliw'),
('Apteczka, pierwsza pomoc',r'apteczk|pierwsz\w+ pomoc'),
('Szatnia, prysznic, stołówka',r'szatni|prysznic|stołówk|toalet'),
('Zwrot za dojazd do pracy',r'dojazd'),
('Telefon, przeszukanie, palenie w pracy',r'telefon|przeszuk|rewizj|pali[ćc]|paleni|papieros'),
('Druga praca, praca na dwa etaty',r'drug\w+ (prac|etat)|dwa etaty|dwóch etat')]
r={n:[] for n,_ in K}; szum=[]; inne=[]
for s in sorted(S):
    if re.search(SZUM,s): szum.append(s); continue
    for n,p in K:
        if re.search(p,s): r[n].append(s); break
    else: inne.append(s)
print(len(S),'różnych podpowiedzi; szum',len(szum),'; poza skupiskami',len(inne))
for n,v in sorted(r.items(),key=lambda x:-len(x[1])): print(f'{len(v):4} {n} | np. '+'; '.join(v[::max(1,len(v)//4)][:4]))
open('raporty/luki2/skupiska-inne.txt','w').write('\n'.join(inne))
