# Niezależny rachunek (Decimal, bez kodu serwisu): netto i granice potrąceń. Wartości trafiają do potracenia.test.ts.
from decimal import Decimal as D, ROUND_HALF_UP as H, ROUND_FLOOR as F, ROUND_CEILING as C
g=D('0.01')
q=lambda x,r=H:x.quantize(g,rounding=r)
def netto(b,pit2=True,dojazd=False,mlody=False,ppk=False):
    b=D(str(b)); s=sum(q(b*D(p)/100) for p in('9.76','1.5','2.45')); z=q((b-s)*9/100)
    pp=q(b*D('1.5')/100) if ppk else D(0); pr=q(b*2/100) if ppk else D(0)
    if mlody: t=D(0)
    else:
        base=max(D(0),(b+pp-(300 if dojazd else 250)-s).quantize(D(1),rounding=H))
        t=max(D(0),(base*12/100-(300 if pit2 else 0)).quantize(D(1),rounding=H))
    return b-s-z-t-pr
MIN={2025:4666,2026:4806,2027:4950}; INF=D('1e9')
def etat(rok,b,e='1',A=None,B=None,Z=None,**u):
    N=netto(b,**u); m=netto(MIN[rok],**u); K=lambda c:q(m*D(c)*D(e),C)
    a=min(A if A is not None else D(0),q(N*3/5,F))
    lim=q(N*3/5,F) if A is not None else q(N/2,F)
    i=max(D(0),min(B if B is not None else D(0),q(N/2,F),lim-a,N-a-K('1')))
    z=max(D(0),min(Z if Z is not None else D(0),q(N/2,F)-i,lim-a-i,N-a-i-K('0.75')))
    return dict(N=N,wolna=K('1'),a=a,i=i,z=z,zostaje=N-a-i-z)
def zasilek(b,n,A=None,B=None):
    b,n=D(str(b)),D(str(n)); a=max(D(0),min(A or D(0),q(b*60/100,F),n-D('849.42')))
    i=max(D(0),min(B or D(0),q(b/4,F),(q(b*60/100,F)-a) if A else INF,n-a-D('1401.57')))
    return dict(a=a,i=i,zostaje=n-a-i)
p=lambda n,d:print(n,{k:str(v) for k,v in d.items()} if isinstance(d,dict) else d)
for r in MIN:
    p(f'min netto {r}',netto(MIN[r])); 
    for e in('1','0.75','0.5','0.25'): p(f'  wolna {r} etat {e}',[str(q(netto(MIN[r])*D(c)*D(e),C)) for c in('1','0.9','0.8','0.75')])
p('6000 inne',etat(2026,6000,B=INF)); p('6000 alim',etat(2026,6000,A=INF)); p('6000 oba',etat(2026,6000,A=INF,B=INF))
p('10000 inne',etat(2026,10000,B=INF)); p('10000 alim500+inne',etat(2026,10000,A=D(500),B=INF)); p('10000 alim500+inne+zal',etat(2026,10000,A=D(500),B=INF,Z=INF))
p('4806 zal',etat(2026,4806,Z=INF)); p('6000 inne+zal',etat(2026,6000,B=INF,Z=INF)); p('4806 alim',etat(2026,4806,A=INF)); p('4806 inne',etat(2026,4806,B=INF))
p('3000 pol etatu',etat(2026,3000,'0.5',B=INF)); p('6000 2027',etat(2027,6000,B=INF))
p('6000 ppk',etat(2026,6000,B=INF,ppk=True)); p('6000 mlody',etat(2026,6000,B=INF,mlody=True)); p('6000 bez pit2 dojazd',etat(2026,6000,B=INF,pit2=False,dojazd=True))
p('zas 4000/3520 inne',zasilek(4000,3520,B=INF)); p('zas alim',zasilek(4000,3520,A=INF)); p('zas oba',zasilek(4000,3520,A=INF,B=INF)); p('zas alim500+inne',zasilek(4000,3520,A=D(500),B=INF)); p('zas 1500/1400',zasilek(1500,1400,A=INF,B=INF))
