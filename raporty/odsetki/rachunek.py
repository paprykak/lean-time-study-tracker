"""Niezależny rachunek odsetek (dzień po dniu, ułamki dokładne), bez kodu narzędzia. Wartości do odsetki.test.ts."""
from datetime import date, timedelta as T
from fractions import Fraction as F
S=[("2016-01-01","7"),("2020-03-18","6.5"),("2020-04-09","6"),("2020-05-29","5.6"),("2021-10-07","6"),("2021-11-04","6.75"),("2021-12-09","7.25"),
("2022-01-05","7.75"),("2022-02-09","8.25"),("2022-03-09","9"),("2022-04-07","10"),("2022-05-06","10.75"),("2022-06-09","11.5"),("2022-07-08","12"),
("2022-09-08","12.25"),("2023-09-07","11.5"),("2023-10-05","11.25"),("2025-05-08","10.75"),("2025-07-03","10.5"),("2025-09-04","10.25"),
("2025-10-09","10"),("2025-11-06","9.75"),("2025-12-04","9.5"),("2026-03-05","9.25")]
S=[(date.fromisoformat(a),F(b)) for a,b in S]
rate=lambda d:[r for a,r in S if a<=d][-1]
gr=lambda x:int(x*100+F(1,2))   # grosze, pół w górę
def licz(dlugi,wplaty,do,tryb):
    do=date.fromisoformat(do); D=[dict(t=date.fromisoformat(t),s=F(k),seg={},wpl=F(0)) for k,t in sorted(dlugi,key=lambda x:x[1])]
    W=[(date.fromisoformat(t),F(k)) for k,t in wplaty]
    okr=lambda d:sum(F(gr(v[0]),100) for v in d['seg'].values())
    d=min(x['t'] for x in D); nr=0
    while d<=do:
        for x in D:
            if d>x['t'] and x['s']>0:
                k=(rate(d),x['s'],max(a for a,_ in S if a<=d)); a=x['seg'].setdefault((k,),[F(0),0]); a[0]+=x['s']*rate(d)/100/365; a[1]+=1
        for t,k in W:
            if t!=d: continue
            wym=[x for x in D if x['t']<=d]
            for x in wym:
                if tryb=='odsetki': o=min(k,okr(x)-x['wpl']); x['wpl']+=o; k-=o
                o=min(k,x['s']); x['s']-=o; k-=o
            if tryb=='wyplata':
                for x in wym: o=min(k,okr(x)-x['wpl']); x['wpl']+=o; k-=o
            assert k==0,('nadpłata',float(k))
        d+=T(1)
    print([ (str(x['t']),[(float(k[0][0]),float(k[0][1]),v[1],gr(v[0])) for k,v in x['seg'].items()],'zostalo',float(x['s']),'zapl.ods',float(x['wpl'])) for x in D],'RAZEM',round(float(sum(okr(x)-x['wpl'] for x in D)),2))
if __name__=='__main__':
    licz([("5000","2026-12-10")],[],"2026-12-24",'wyplata')
    licz([("5000","2025-12-10")],[],"2026-12-24",'wyplata')
    licz([("4806","2023-08-10")],[],"2024-08-10",'wyplata')
    licz([("5000","2016-02-10")],[],"2026-12-24",'wyplata')
    for t in ('wyplata','odsetki'):
        licz([("5000","2026-09-10"),("5000","2026-10-09"),("4321.55","2026-11-10")],[("3000","2026-10-20"),("4000","2026-11-20")],"2026-12-24",t)
    licz([("5000","2026-10-09")],[("5030","2026-11-20")],"2026-12-24",'wyplata')
    licz([("1000","2026-12-10")],[],"2027-01-11",'wyplata')
