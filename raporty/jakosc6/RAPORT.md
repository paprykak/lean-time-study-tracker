# Audyt jakości 6: raport (2026-12-24)

Audyt narzędzi z rund 9 i 10 oraz odporności serwisu na Nowy Rok. Cztery partie: A `fundusz-socjalny` (z sąsiednim
`swiadczenie-urlopowe`; weryfikacja 8 znalezisk z `raporty/jakosc5/A.json` i 4 pominiętych), B `l4-wstecz`
i `odmowa-nadgodzin`, C `terminy.ts` i linijka praktyczna pod „Zdąż do” w ośmiu narzędziach, D przełom roku na wszystkich
stronach narzędzi. Każde znalezisko sprawdził drugi podagent, który dostał pliki i teksty przepisów z API Sejmu.
Poprawione są tylko znaleziska potwierdzone, w wersji weryfikatora. Zasady: `WSPOLNE.md`, `WERYFIKATOR.md`; surowe
raporty: `<partia>.json` i `<partia>-wer.json`.

Wynik: `BEZ_WEBKIT=1 npm run check` EXIT 0, zero „failed” (E2E: 2519 zaliczone, 367 pominięte; testy jednostkowe: 2757
w 147 plikach).

## Wynik weryfikacji

45 znalezisk: 30 potwierdzonych, 13 częściowo, 2 odrzucone (P-4, D-11). Weryfikatorzy dodali 13 nowych. Poprawione jest
wszystko poza odrzuconymi i D-n4 (zob. „Świadomie nie poprawione”). Trzy rzeczy znalazł prowadzący pakiet i nie miały
one drugiego sprawdzającego: P6-1, P6-2 i P6-3 w tabeli; wszystkie mają test.

## Tabela znalezisk

| ID | Narzędzie | Co było źle | Przepis | Weryfikacja | Poprawka |
|---|---|---|---|---|---|
| A-1, A-wer-1 | fundusz-socjalny, swiadczenie-urlopowe | „projekt na 2027 r. (druk nr 3154)” i rok wpisany na sztywno, choć ustawę już ogłoszono | Dz.U. 2026 poz. 1747; art. 5 ust. 7 ustawy o ZFŚS | potwierdzone, nowe | zdanie o kwocie na następny rok liczone z danych, akt `okolobudzetowa2027` |
| A-2 | fundusz-socjalny | jednostka budżetowa z 60 etatami: zdanie o układzie zbiorowym odsyłało nie do tego przepisu | art. 3 ust. 1, 1c i 2, art. 4 ust. 1–2 | częściowo | dwa warianty: od 50 etatów i poniżej |
| A-3 | fundusz-socjalny | tabela „na jeden etat” z wierszami liczonymi na osobę | art. 5 ust. 2–5 | potwierdzone | „Odpis na etat i zwiększenia na osobę” |
| A-4 | fundusz-socjalny | zwolnienie z PIT: leczenie sanatoryjne bez zastrzeżenia, że chodzi o dzieci | art. 21 ust. 1 pkt 78 ustawy o PIT | potwierdzone | „do ich pobytu na leczeniu sanatoryjnym” |
| A-5 | fundusz-socjalny | kilka związków: reprezentatywność i próg 5% podane jako zamienne | art. 30 ust. 5 ustawy o związkach zawodowych | potwierdzone | brzmienie jak w przepisie |
| A-6 | fundusz-socjalny | pożyczka mieszkaniowa i kolonie bez trafienia | wyszukiwarka | częściowo | hasła, test w obie strony |
| A-7, A-8, A-wer-2 | fundusz-socjalny, swiadczenie-urlopowe | niepełne uwagi przy aktach; testy zależne od roku | — | częściowo, nowe | uwagi w `prawo.ts`, `zfss-audyt.test.ts`, E2E liczone z `LATA_ODPISU` |
| P-1, P-2, P-3 | swiadczenie-urlopowe | próg 50 pracowników, „20–49 etatów” (co z 49,5), brak linku do funduszu | art. 3 i 4 ustawy o ZFŚS | potwierdzone | poprawione zdania i link |
| B-1 | l4-wstecz | „Nie, to za daleko od wizyty”, choć zwolnienie zaczęte wcześniej może objąć także ten dzień | § 7–8 rozporządzenia o orzekaniu | potwierdzone | „Tak, jeśli L4 zacznie się wcześniej” |
| B-2, B-3 | odmowa-nadgodzin | norma 8 h także dla osób z normą 7 h i 6 h; przy krótszej zmianie nadgodziny liczone od jej końca | art. 129, 151 § 1, 202 Kp; art. 15 ustawy o rehabilitacji | potwierdzone, częściowo | norma według osoby i nowy werdykt „Zależy od normy tygodniowej” |
| B-4 | odmowa-nadgodzin | przy „Nie wolno” pole „Najpóźniej do 19:00” | art. 178, 203 Kp | częściowo | „14:00, koniec zmiany: nadgodzin nie wolno” |
| B-5, B-W1 | odmowa-nadgodzin | zmiany ponad 12 h liczone z 11 h odpoczynku; ciąża i zmiana 12 h: „To nie są nadgodziny” bez zakazu ponad 8 h | art. 136 § 2, 137, 148 Kp | częściowo, nowe | odpoczynek równy czasowi pracy, uwaga z art. 148 |
| P6-1 | odmowa-nadgodzin | limit roczny pomijany przy długiej zmianie i wolnym następnego dnia | art. 151 § 3 Kp | prowadzący | limit liczony także wtedy |
| B-6, B-7 | odmowa-nadgodzin | nieścisła definicja nadgodzin i zdanie o umowie o pracę | art. 151 § 1 i 4 Kp | potwierdzone | brzmienie jak w przepisie |
| B-8 | l4-wstecz | nic o teleporadzie | art. 42 ust. 1 ustawy o zawodach lekarza (Dz.U. 2026 poz. 37) | potwierdzone | dopisane, że przepisy tego nie rozstrzygają |
| B-9, B-10 | co-wolno-na-l4, kalkulator-nadgodzin, doba-pracownicza, rodzic-w-pracy | brak linków do nowych narzędzi | — | potwierdzone | linki w wyjaśnieniach |
| B-11–B-14 | sprawy.ts | „przymusowe nadgodziny”, „zgłosić chorobę” bez trafienia; „ile dni l4” i „dziecko do lat 8” w złym narzędziu | wyszukiwarka | częściowo (B-11, B-13), reszta potwierdzona | hasła, test w obie strony |
| B-15 | odmowa-nadgodzin | brak testów krótkich i długich zmian | — | potwierdzone | testy jednostkowe i E2E |
| P6-2 | wszystkie strony z ramką uwagi | wynik bez uwag pokazywał pustą ramkę z pomarańczowym paskiem | — | prowadzący | `.wynik-uwaga:empty` ukryte |
| P6-3 | posilki-profilaktyczne | przy 320 px podpowiedź „nie znam” o 1,5 px szersza od pola | — | prowadzący (test układu nie przechodził) | szersza kolumna pola |
| C-1, C-2 | wypowiedzenie-zmieniajace | bez pouczenia 1–2.01.2027 r. linijka podawała 4 stycznia jako ostatni dzień według art. 115 KC, choć okres wypowiedzenia skończył się w sobotę 2 stycznia | art. 42 § 3 Kp | potwierdzone | bez tej daty; z pouczeniem zostaje |
| C-3 | odwolanie-do-sadu-pracy, swiadectwo-pracy | wniosek o sprostowanie: „liczy się dzień dotarcia (art. 61 KC)” jako pewnik | art. 97 § 2¹ Kp | potwierdzone | Kodeks tego nie mówi, więc „przyjmij, że…” |
| C-4 | swiadectwo-pracy | dzień po terminie pozew nadal „zdąż do” wczoraj, bez ostrzeżenia | art. 291 § 1 Kp, art. 115 KC | potwierdzone | „pierwsza data minęła, więc roszczenie jest prawdopodobnie przedawnione”, potem „termin minął” |
| C-5 | kara-porzadkowa | po terminie na sprzeciw tylko zielone „Kara nałożona w terminie” | art. 112 § 1 Kp | potwierdzone | osobny stan terminu na sprzeciw |
| C-6 | odwolanie-do-sadu-pracy | „orzeczeń SN nie mogliśmy sprawdzić” | — | częściowo | co przejrzeliśmy w SAOS i czego tam nie ma |
| C-7 | terminy.ts | tabele testów bez świąt z 2027 i 2028 r. | art. 115 KC | potwierdzone | 22 przypadki z niezależnego kalendarza; kod był poprawny |
| C-wer-1 | wypowiedzenie-zmieniajace | „następnego dnia obowiązują już nowe warunki” także przy wydłużonym okresie | art. 42 § 1 i 3 Kp | nowe | zdanie tylko bez progu stażu |
| C-wer-2 | wypowiedzenie.ts, umowa-zastepstwo.ts | komentarz, że II PK 12/11 nie zawiera tezy o stażu | — | nowe | komentarze sprostowane |
| D-1, D-2, D-n8 | swiadczenie-rehabilitacyjne | wskaźnik na I kwartał 2027 r. „jeszcze nieogłoszony” | M.P. 2026 poz. 1159 | potwierdzone, nowe | wskaźnik wpisany: bez waloryzacji |
| D-3 | swiadczenie-rehabilitacyjne, zasilek-dla-bezrobotnych | po błędzie zostawały kwoty z poprzednich danych | — | potwierdzone | błąd czyści cały wynik |
| D-4 | listy lat | w 2028 r. lista wracała do 2026 r. i nic o tym nie mówiła | — | potwierdzone | ostatni znany rok i zdanie „Nie mamy jeszcze danych na…” |
| D-5 | swiadczenie-urlopowe | od 1 stycznia nic o braku limitu na 2027 r. | art. 5 ust. 7 ustawy o ZFŚS | potwierdzone | uwaga |
| D-6, D-9 | temperatura-w-pracy, choroba-zawodowa | „wejdą w życie 11 stycznia 2027 r.”, „zmienia się…” | — | potwierdzone | zdania prawdziwe przed zmianą i po niej |
| D-7, D-n1 | 11 stron | sklejone słowa: „czyli251 dni”, „to6 zmian” | — | częściowo, nowe | poprawione, pilnuje tego test |
| D-8, D-n3 | koszt-pracodawcy | „ustawy budżetowej jeszcze nie ogłoszono” bez daty | — | częściowo, nowe | z datą sprawdzenia |
| D-10 | zerowy-pit | stara data sprawdzenia przepisów | ustawa o PIT | częściowo | akty sprawdzone ponownie, data w tekście |
| D-n2 | zasilek-dla-bezrobotnych | „kwoty nie są ogłoszone”, choć mogło brakować ich tylko u nas | — | nowe | „nie mamy jeszcze w danych” |
| D-n5–D-n7 | test, prawo.ts, wyplata-z-nadgodzinami | za słabe wzorce testu, nazwa techniczna w uwadze, przesunięte pola | — | nowe | poprawione |

## Test na przełom roku

`tests/e2e/nowy-rok.spec.ts` otwiera wszystkie narzędzia z zegarem na 2.01.2027, 1.03.2027 i 2.01.2028 r. Szuka
sklejonych słów, `NaN` i `undefined`, czasu przyszłego przy datach, które minęły, i list lat bez wyjaśnienia. Zegar działa
w przeglądarce, więc test sprawdza też stronę zbudowaną w grudniu i czytaną w styczniu. Na buildzie sprzed poprawek: 13 z 14
testów nie przechodzi. Po dopisaniu kwot na 2028 r. trzeba zmienić w nim `BRAK_KWOT`.

## Wyniki testów

- Pełny check uruchomiony trzy razy. Pierwszy zatrzymany, żeby dołożyć P6-2. Drugi: EXIT 1, jeden błąd układu na
  `posilki-profilaktyczne` (P6-3), obecny też w buildzie sprzed pakietu. Trzeci, po poprawce: EXIT 0.
- Dowód, że testy łapią błędy: na logice sprzed pakietu nie przechodzą 53 testy jednostkowe, a na starym buildzie 13 testów
  przełomu roku. Test pustej ramki (P6-2) uruchomiony przed poprawką i po niej. Pozostałych testów E2E nie uruchamiano
  osobno na starej wersji; zmiany układu (D-n7) i komentarzy (C-wer-2) nie mają testu.
- 15 zmienionych stron przy 320 i 412 px, z zegarem na 24.12.2026 i 2.01.2028 r.: bez przewijania w bok.

## Orzeczenia

Przeczytane w API SAOS: II PK 12/11 (id 95376): „okres zatrudnienia, od którego zależy okres wypowiedzenia, liczy się do
jego upływu, czyli do końca zatrudnienia po wypowiedzeniu, a nie do dnia wypowiedzenia”; I PKN 480/01 (id 81533): termin
„upływał w sobotę 4 marca 2000 r.”, pozew z poniedziałku spóźniony, bez rozważań o art. 115 KC i sprzed zmiany z 1.01.2017 r.
Strony nie powołują się na żadne z nich. Pozostałe sygnatury przy terminach są zgodne z uzasadnieniami; fragmenty są
w `C.json`. Dwa uzasadnienia (IV P 24/19, IX P 666/18) przeczytano w Portalu Orzeczeń MS, bo SAOS ich nie ma albo ma pusty tekst.

## Świadomie nie poprawione

- **D-n4:** w ok. 29 narzędziach po błędnych danych główny wynik znika, ale szczegóły pod nim zostają z poprzednich danych.
  Propozycja: wspólna funkcja `wyczyscWynik(form)` w `formularz.ts` jako osobny pakiet. W dwóch narzędziach naprawione (D-3).
  Naprawione tego samego dnia w pakiecie „szlif”: skrypt znalazł 48 takich narzędzi, funkcja to `pokazSzczegoly`
  (DECYZJE.md, 2026-12-24).

## Dla orkiestratora

- `DECYZJE.md`, wpis z 2026-11-15 (runda 10), mówi, że II PK 12/11 nie zawiera tezy o stażu. Zawiera ją w uzasadnieniu;
  wpis wymaga sprostowania (pakiet nie zmienia tego pliku).
- `npm run akty` wskazał nowe teksty jednolite: ustawa o rynku pracy Dz.U. 2026 poz. 1575, o powierzaniu pracy
  cudzoziemcom Dz.U. 2026 poz. 1603. Uwagi `zasilkowaZaswiadczenia` (Dz.U. 2026 poz. 1752) i `rehabilitacja` (poz. 1556)
  do odświeżenia; cytowanych artykułów to nie zmienia.
- Dopisane w `STAN.md`: ustawa budżetowa na 2027 r., ulga na internet uchylona od dochodów z 2027 r., test przełomu roku.
- Do kalendarza: kwota GUS do funduszu i wskaźnik ZUS na II kwartał, oba ok. 20.02.2027 r.; art. 125¹ § 2 KPC od 1.03.2027 r.
  (doręczenia przez portal, dotyczy zawodowych pełnomocników).

## Czego nie sprawdzono

- Safari i iPhone (brak WebKita w tej sesji), prawdziwe czytniki ekranu.
- Stanowiska ZUS, PIP i ministerstwa (serwisy blokują automaty): teleporada, art. 4 ustawy o ZFŚS w jednostkach budżetowych.
- Uchwała III CZP 21/23 w oryginale (nie ma jej w SAOS); znana tylko z przytoczenia w IV P 553/24. Brak orzeczenia SN
  w wynikach SAOS nie dowodzi, że takiego nie ma.
- Zmiany prawa, które dopiero zostaną ogłoszone.

## Sprawy dla Patryka

1. Osobny pakiet na D-n4 (stare szczegóły po błędzie w ok. 29 narzędziach): tak czy nie?
2. Przed wdrożeniem jeden przebieg na iPhonie, w GitHub Actions.
