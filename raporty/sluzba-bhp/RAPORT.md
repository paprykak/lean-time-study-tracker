# Raport: pakiet „sluzba-bhp” (24.12.2026)

## Co powstało

- **Nowe narzędzie `/narzedzia/sluzba-i-komisja-bhp`.** Po wpisaniu liczby pracowników pokazuje, czy firma musi mieć służbę BHP i komisję BHP, kto wykonuje zadania służby, w jakim wymiarze, z jakimi kwalifikacjami, komu podlega i do kogo iść z zagrożeniem. Przy 11–50 pracownikach pyta też o kategorię ryzyka, a do 50 o szkolenie pracodawcy. Na stronie są progi, zasady liczenia pracowników, kategorie ryzyka, kwalifikacje, uprawnienia, komisja i konsultacje oraz 6 pytań.
- **`/narzedzia/kalkulator-urlopu`: 4 nowe pytania** (odmowa i przesunięcie, wysłanie na urlop, odmowa urlopu na żądanie, 14 dni). Pytanie o 30 września już było. Obliczeń nie zmieniono.
- **Wyszukiwarka:** hasła nowego narzędzia i kilku istniejących (urlopy, `szkolenie-okresowe-bhp`, `kalkulator-l4`), test w obie strony. W `src/lib/podobne.ts` słowa „odmówić” i „urlopu” nie liczą się już do podobieństwa: nowe hasła wypychały ekwiwalent z listy „Podobne narzędzia”.

## Przepisy (teksty z API Sejmu)

| Akt | Publikator | Użyte |
|---|---|---|
| Kodeks pracy | t.j. Dz.U. 2026 poz. 1245 | art. 2, 3, 3¹, 161–165, 167¹–168, 207, 210, 211 pkt 6, 237¹¹–237¹³ᵃ, 283 § 1, 304 § 1 |
| Rozporządzenie RM o służbie BHP | Dz.U. 1997 nr 109 poz. 704, zm. 2004 nr 246 poz. 2468, 2005 nr 117 poz. 986 | § 1–4 |
| Rozporządzenie o szkoleniach BHP | t.j. Dz.U. 2024 poz. 1327, zm. 2025 poz. 1640 | § 13, § 15, zał. 1 cz. III |
| Kategorie ryzyka | t.j. Dz.U. 2025 poz. 1874 | zał. nr 2 |
| Zatrudnianie pracowników tymczasowych | t.j. Dz.U. 2025 poz. 236 | art. 2, 7, 14 |
| Społeczna inspekcja pracy | t.j. Dz.U. 2015 poz. 567, wyrok TK Dz.U. 2018 poz. 830 (K 6/15) | art. 4, 6, 9, 11 |
| Rozporządzenie o udzielaniu urlopów | Dz.U. 1997 nr 2 poz. 14, zm. m.in. 2002 poz. 1810 | § 5 |

Orzeczenia przeczytane w API SAOS: SO w Częstochowie VII Ka 1053/17 (16.02.2018), SN I PK 124/05 (24.01.2006), SN II PK 123/09 (28.10.2009).

## Interpretacje (opisane na stronie)

1. **Dokładnie 100 pracowników:** Kodeks wymaga służby od „więcej niż 100”, a rozporządzenie mówi „od 100 do 600”. Przyjęto próg z Kodeksu.
2. **Powyżej 600:** przepis nie mówi, czy liczyć rozpoczęte 600. Narzędzie podaje minimum i liczbę ostrożną.
3. **Od 101 do 600:** wystarczy część etatu, najmniejszego wymiaru przepis nie podaje.
4. **Agencja i zlecenie:** według brzmienia nie liczą się do progów, ale ustawa nie rozstrzyga tego wprost.
5. **Podległość osoby, której powierzono zadania służby:** § 1 ust. 5 odsyła do nieistniejącego § 4 ust. 7. Przyjęto, że podlega bezpośrednio pracodawcy.
6. **Zakaz specjalisty z zewnątrz powyżej 100 pracowników:** wynika z uzasadnienia jednego wyroku karnego, a nie z samego § 2.
7. **Zaległy urlop bez zgody:** wyrok dotyczył okresu wypowiedzenia i dawnych przepisów. Strona to mówi i podaje obok § 5 o uzgadnianiu przesuniętego terminu.

## Weryfikacja

- Niezależny rachunek progów w Pythonie: `rachunek.py`.
- **Weryfikator prawa:** 3 błędy (niedosłowny cytat, pominięty § 5 rozporządzenia urlopowego, zdanie o pracodawcy w spółce) i 9 nieścisłości. Poprawione, poza powołaniem wyroku NSA (niżej).
- **Weryfikator kodu i UX:** 2 błędy (liczba ginęła po „Wstecz”, hasła urlopu zabierały pierwsze miejsce innym narzędziom) i 4 nieścisłości. Poprawione. Z uwag drobnych zostało gęste pogrubienie wyniku (wspólny styl narzędzi).

## Wyniki testów

`BEZ_WEBKIT=1 npm run check`: EXIT 0.

- Testy jednostkowe: 2773 zaliczone, 0 nieudanych.
- E2E i axe (komputer, Android): 2508 zaliczonych, 0 nieudanych, 358 pominiętych.
- Kontrola SEO: 0 błędów w buildzie testowym (151 stron) i produkcyjnym (140 stron). Lighthouse i budżet rozmiaru zaliczone.

Pierwszy pełny check miał 1 błąd spoza pakietu: na `/narzedzia/posilki-profilaktyczne` podpowiedź „nie znam” nie mieściła się w polu przy 320 px. Ten sam test nie przechodził też na commicie wyjściowym 8dcd227. Poprawka to jedna linia układu (poniżej 360 px pola stoją jedno pod drugim); treści i obliczeń nie zmienia.

Zrzuty 320, 412 i 1280 px: `zrzuty/`. Obie strony nie przewijają się w bok.

## Czego nie sprawdzono

- WebKita (iPhone) i prawdziwego czytnika ekranu.
- Oryginału wyroku NSA I OSK 612/11: jest znany tylko z cytatu, więc strona go nie powołuje.
- Nowszych orzeczeń SN o zaległym urlopie po zmianie terminu na 30 września (sn.pl blokuje automaty).
- Kategorii ryzyka według nowej PKD, stosowanej od 31.12.2026 r. Strona uprzedza, że kod firmy może być inny.
- Zapytania, które nadal trafiają mniej celnie: „ile etatów” (nowe narzędzie przed wymiarem czasu pracy), „firma bhp” i „technik bhp” (szkolenie przed nowym narzędziem), „niebezpieczna maszyna” (bez nowego narzędzia w pierwszej trójce).

## Sprawy dla Patryka

1. Pytania do prawnika, jeśli mają trafić na listę w `prawne/`: zakaz specjalisty z zewnątrz powyżej 100 pracowników i zaległy urlop bez zgody.
2. W marcu 2027 r. sprawdzić kategorie ryzyka: rozporządzenie może zmienić się od nowego roku składkowego (1 kwietnia).
