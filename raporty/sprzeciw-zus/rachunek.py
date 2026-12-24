# Niezależny rachunek terminów (bez kodu serwisu): sprzeciw 14 dni (KPA art. 57 § 1 i 4), odwołanie miesiąc (KC art. 112, 115).
from datetime import date, timedelta as td
import calendar
def wielkanoc(y):
    a=y%19;b,c=divmod(y,100);d,e=divmod(b,4);f=(b+8)//25;g=(b-f+1)//3;h=(19*a+b-d-g+15)%30;i,k=divmod(c,4)
    l=(32+2*e+2*i-h-k)%7;m=(a+11*h+22*l)//451;q=h+l-7*m+114
    return date(y,q//31,q%31+1)
def wolny(d):
    w=wielkanoc(d.year)
    s={(1,1),(1,6),(5,1),(5,3),(8,15),(11,1),(11,11),(12,25),(12,26)}|({(12,24)} if d.year>=2025 else set())
    return d.weekday()>4 or (d.month,d.day) in s or d in (w,w+td(1),w+td(49),w+td(60))
def przes(d):
    while wolny(d): d+=td(1)
    return d
def mies(d):
    y,m=(d.year+1,1) if d.month==12 else (d.year,d.month+1)
    return date(y,m,min(d.day,calendar.monthrange(y,m)[1]))
for s in "2026-12-09 2026-12-10 2026-12-12 2026-12-17 2026-12-18 2026-12-24 2026-12-31 2027-01-23 2027-01-29 2027-01-31 2027-03-14 2028-01-31 2028-02-15 2027-11-24 2027-04-19".split():
    d=date.fromisoformat(s);a=d+td(14);b=mies(d);print(s,"sprzeciw",a,przes(a),"| odwolanie",b,przes(b))
