# Niezależny rachunek do nieobecnosc.test.ts (datetime, Decimal, własny kalendarz świąt 2026/2027).
import sys; sys.path.insert(0,'raporty/luki2')
import io,contextlib
with contextlib.redirect_stdout(io.StringIO()): from rachunek_potracenia import netto,MIN,D,q,C,F
from datetime import date,timedelta as T
import calendar
SW={2026:['1-1','1-6','4-6','5-1','5-3','6-4','8-15','11-1','11-11','12-24','12-25','12-26'],2027:['1-1','1-6','3-29','5-1','5-3','5-27','8-15','11-1','11-11','12-24','12-25','12-26']}
def godz(r,m):
    n=calendar.monthrange(r,m)[1]; dni=[date(r,m,i) for i in range(1,n+1)]
    sw=[date(r,*map(int,s.split('-'))) for s in SW[r]]; return 8*(sum(x.weekday()<5 for x in dni)-sum(1 for s in sw if s.month==m and s.weekday()!=6))
def mies(d,k=1):
    y,m=divmod(d.month-1+k,12); y+=d.year; m+=1; return date(y,m,min(d.day,calendar.monthrange(y,m)[1]))
def abs_(p,r,m,dni,zm,e='1',G=None):
    p=D(p); g=D(G) if G else godz(r,m)*D(e); ob=q(p/g*dni*zm); dni_roku=sum(godz(r,x) for x in range(1,13))/8; j=q(p/(D(dni_roku)/12*D(e))); n=netto(p-ob)
    return dict(G=str(g),obnizka=str(ob),jedn=str(j),netto=str(n),wolna=str(q(netto(MIN[r])*D('.9')*D(e),C)),kara=str(max(D(0),min(dni*j,q(n/10,F),n-q(netto(MIN[r])*D('.9')*D(e),C)))))
print('6000 XII.2026 1 dzień 8h',abs_(6000,2026,12,1,8)); print('6000 XII.2026 5 dni',abs_(6000,2026,12,5,8)); print('4806 XII.2026 1 dzień',abs_(4806,2026,12,1,8)); print('4806 XII.2026 3 dni',abs_(4806,2026,12,3,8))
print('6000 I.2027 2×12h',abs_(6000,2027,1,2,12)); print('3000 pół etatu I.2027 1×4',abs_(3000,2027,1,1,4,'.5')); print('6000 grafik 180 h 1×12',abs_(6000,2026,12,1,12,G='180'))
print('spóźnienie 15 min XII.2026',q(D(6000)/godz(2026,12)*15/60),'100 min I.2027 5000',q(D(5000)/godz(2027,1)*100/60))
for a in(date(2026,12,10),date(2027,1,31),date(2026,12,31)): print(a,'art52 do',mies(a),'kara do',a+T(14),'zawiadom',a+T(1),'3 lata',mies(a,36))
