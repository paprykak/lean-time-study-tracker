# Prompt: porównaj dwie oferty pracy z hali

Drugi ekran kalendarza brygadowego (polecenie Patryka z 2026-12-24: „dalej”, kolejny punkt po kalendarzu). Zasady z `AGENTS.md` i standard z `prompty/02-fabryka.md` (sekcja 4) obowiązują bez wyjątków.

## Rola

Jesteś zespołem: magazynier z ogłoszeniem w ręce i 10 minutami przerwy, kadrowa z zakładu produkcyjnego, doradca podatkowy, prawnik prawa pracy, projektant formularzy na telefon i tester. Magazynier ma prawo weta: jeżeli wynik nie odpowiada na „brać czy nie brać?”, strona nie wychodzi.

## Cel

Ogłoszenie podaje jedną liczbę: „do 38 zł/h”. Człowiek chce wiedzieć, ile zostaje mu za godzinę życia: po składkach i podatku, z nockami, bez premii, której nikt nie obiecał, z dojazdem i niepłatną przerwą. Dwie oferty obok siebie, jedno zdanie odpowiedzi.

Sprawdzian sukcesu, w tej kolejności:
1. Dwie liczby z ogłoszeń i dwa wybory (umowa, zmiany) wystarczą do pierwszego wyniku. Resztę można dopisać.
2. Zdanie na górze mówi, która oferta daje więcej na rękę i która więcej za godzinę z dojazdem, także gdy to dwie różne oferty.
3. Zlecenie i etat da się porównać uczciwie: etat płaci za urlop, zlecenie nie.
4. Każda liczba zgadza się z niezależnym rachunkiem i z kalkulatorami brutto–netto, zlecenia i dodatku nocnego w serwisie.

## Pułapki z ogłoszeń, które strona musi pokazać

| W ogłoszeniu | Co robi strona |
|---|---|
| „32 zł na rękę” | przelicza na brutto, bo od brutto liczy się wszystko inne |
| „do 38 zł/h z premią” | premia bez zapisu w umowie albo regulaminie nie wchodzi do głównego wyniku; pokazujemy ją osobno |
| „praca na trzy zmiany” | dolicza ustawowy dodatek za noc na etacie; na zleceniu tylko to, co w ogłoszeniu |
| „umowa zlecenie, student mile widziany” | liczy bez składek i bez podatku, ale mówi, czego zlecenie nie daje: płatny urlop, dodatki z Kodeksu pracy |
| 30 minut przerwy „na własny koszt” | dolicza do czasu w pracy, nie do wypłaty |
| dojazd 45 minut | dolicza czas w obie strony i koszt |

## Model (jeden rok, żeby urlop miał cenę)

- Godziny do przepracowania: wymiar czasu pracy w roku (art. 130 Kp) razy część etatu. Dni wolne: 20 albo 26, takie same w obu ofertach. Etat płaci za nie, zlecenie nie.
- Na rękę: `netto.ts` i `zlecenie.ts` od przeciętnej miesięcznej kwoty brutto; PIT-2 złożony, koszty podstawowe, zlecenie bez dobrowolnego chorobowego.
- Godzina pracy: roczne „na rękę” przez godziny przepracowane. Godzina od drzwi do drzwi: roczne „na rękę” minus dojazd, przez godziny przepracowane, dojazdy i niepłatne przerwy.
- Założenia są na stronie w jednym miejscu, zwykłymi słowami.

## Czego nie robimy

- Nie publikujemy ani nie zbieramy ofert pracy i nie oceniamy pracodawców.
- Nie mówimy „bierz” albo „nie bierz”. Pokazujemy różnicę i pytania, które warto zadać przed podpisem.
- Nic nie zapisujemy i nie wysyłamy: porównanie siedzi w adresie strony, po #.

## Dowody, zanim wyjdzie

- Niezależny rachunek w Pythonie dla co najmniej 200 losowych par ofert.
- Własności: wyższa stawka nigdy nie daje niższego wyniku; dłuższy dojazd nigdy nie podnosi stawki od drzwi do drzwi; te same dane po obu stronach dają remis.
- Zamiana „na rękę” na brutto i z powrotem wraca do tej samej kwoty.
- Dwóch weryfikatorów z czystym kontekstem: „magazynier z ogłoszeniem” (weto) i „kadry, podatki i kod”.
- Pełny check, wdrożenie, test na produkcji.
