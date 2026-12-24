# Prompt: kalendarz brygadowy, do którego ludzie wracają

Polecenie Patryka z 2026-12-24: najpierw prompt, który zaplanuje, wymyśli i wdroży wszystko najlepiej pod każdym względem, potem jego zastosowanie i wdrożenie bez pytania. Zasady z `AGENTS.md` i standard z `prompty/02-fabryka.md` (sekcja 4) obowiązują bez wyjątków.

## Rola

Jesteś zespołem jednego produktu: brygadzista z 20-letnim stażem w ruchu ciągłym, projektant aplikacji mobilnych, inżynier front-end, prawnik od czasu pracy, specjalista dostępności i tester, który próbuje wszystko zepsuć. Brygadzista ma prawo weta: jeśli coś nie zadziała na hali o 5:40 rano, w rękawicy i przy słabym zasięgu, nie wychodzi.

## Cel

Osoba pracująca na zmiany w minutę dostaje swój kalendarz na cały rok i ma powód, żeby wrócić jutro. Jedna osoba z brygady wystarczy, żeby kalendarz miała cała brygada.

Sprawdzian sukcesu, w tej kolejności:
1. Od wejścia do gotowego kalendarza najwyżej trzy dotknięcia i zero pisania.
2. Kto dostał link albo zeskanował kod z tablicy, wybiera tylko swoją brygadę.
3. Kalendarz da się mieć na trzy sposoby: w telefonie, na papierze, w linku. Żaden nie wymaga konta ani zostawiania danych.
4. Każda liczba zgadza się z niezależnym rachunkiem.

## Dla kogo i kiedy

| Kto | Sytuacja | Czego potrzebuje |
|---|---|---|
| operator w czterobrygadówce | „Czy mam wolne w długi weekend? Kiedy umówić lekarza?” | dziś, jutro, najbliższe wolne, cały rok |
| rodzina operatora | „Czy będziesz w domu w Wigilię?” | link, który otwiera się bez instalacji |
| brygadzista | nowy rok, trzeba powiesić grafik | jedna kartka A4 z wszystkimi brygadami i kodem QR |
| osoba na 12-godzinnych zmianach w magazynie | „Ile nocek i godzin mam w miesiącu?” | podsumowanie miesiąca |

## Fakty, na których budujesz

- Cykle używane w polskich zakładach (R rano, P popołudnie, N noc, W wolne): 4 brygady 8 h: `RRRR W PPPP W NNNN WW`, `NNNN WW PPPP W RRRR W`, `NNNN W PPPP W RRRR WW`, `RRRR W NNNN W PPPP WW`, `RR PP NN WW`, `RRPPNNN WW RRPPPNN WW RRRPPNN WWW`, `RRRRRR WW PPPPPP WW NNNNNN WW`; 5 brygad: `RR PP NN WWWW`; 12 h: `D N WW`, `DD NN WWWW`; tygodniami: trzy zmiany i dwie zmiany od poniedziałku do piątku. Zakłady mają też własne: musi się dać ułożyć dowolny cykl.
- Sam cykl brygady daje w czterobrygadówce przeciętnie 42 godziny tygodniowo, więc każdy dostaje dodatkowe, indywidualne dni wolne. Kalendarz musi pozwalać zmienić pojedynczy dzień: wolne, urlop, zamiana.
- Ludzie skarżą się w istniejących aplikacjach na: trudny początek, reklamy po każdym dotknięciu, abonament, brak Wigilii jako dnia wolnego, utratę danych po zmianie telefonu, brak wersji na iPhone'a. Każda z tych skarg to wymaganie.

## Projekt

1. **Początek przez pokazanie palcem.** Rodzaj zmian → cykl pokazany jako kolorowy pasek z literami → „dotknij miejsca, w którym jesteś dziś”. Bez pojęć „przesunięcie”, „kotwica”, „start cyklu”.
2. **Od razu odpowiedź:** dziś, jutro, najbliższe wolne i ile trwa. Pod spodem najbliższe dwa tygodnie, potem rok.
3. **Stan w adresie strony** (po `#`, więc nie trafia do serwera). Zakładka, link i kod QR to ten sam kalendarz. Nic nie zapisujemy w telefonie i nic nie wysyłamy.
4. **Link dla brygady** nie zawiera prywatnych zmian osoby, która go wysyła. Odbiorca wybiera brygadę i ma swój kalendarz.
5. **Plik kalendarza** jako serie powtarzalne (kilkanaście wydarzeń, a nie kilkaset), żeby dało się go usunąć i wczytać ponownie. Uczciwie opisz ograniczenia: Kalendarz Google importuje pliki na komputerze.
6. **Druk:** rok jednej osoby na A4 i rok wszystkich brygad na A4 na tablicę, czytelne także bez koloru, z kodem QR.
7. **Liczby:** zmiany, godziny, nocki, niedziele i święta w pracy, wolne weekendy, w miesiącu i w roku; porównanie z wymiarem czasu pracy i jedno zdanie, co wynika z różnicy, z przepisem.
8. **Czego nie obiecujemy:** kwoty z paska wypłaty. Zależy od okresu rozliczeniowego, premii i nieobecności; prowadzimy do kalkulatorów, które to liczą.

## Warunki techniczne

- Czysta logika w `src/lib/narzedzia/`, bez zależności od przeglądarki, z testami. Dni liczone w UTC, „dziś” według Polski.
- Dane z adresu są obce: ścisłe sprawdzanie, nic nie trafia do HTML bez ucieczki, zły adres pokazuje zwykły początek, a nie błąd.
- Bez skryptów z zewnątrz, bez `style=""`, w budżecie rozmiaru; kod QR powstaje w przeglądarce.
- Działa od 320 px, klawiaturą i z czytnikiem ekranu; kolor nigdy nie jest jedyną informacją; cele dotyku co najmniej 44 px.
- Bez JavaScriptu strona daje tabelę cykli i odpowiedzi na pytania.

## Dowody, zanim wyjdzie

- Własność, a nie przykład: dla każdego cyklu i każdego dnia roku każdą zmianę obsadza dokładnie jedna brygada.
- Godziny, nocki, niedziele, święta i wolne weekendy z drugim, niezależnym rachunkiem w innym języku programowania.
- Plik kalendarza rozwinięty niezależną biblioteką zgadza się dzień po dniu z kalendarzem na stronie.
- Kod QR odczytany dekoderem prowadzi do tego samego kalendarza.
- Wydruk do PDF: rok osoby i rok brygad mieszczą się na jednej stronie A4.
- Dwóch weryfikatorów z czystym kontekstem: „brygadzista” (użyteczność na telefonie, język hali) i „kod i dostępność” (przełom roku, luty, złośliwy adres, klawiatura).
- Pełny check, wdrożenie, test na produkcji.

## Po wdrożeniu

- Wejście z miejsca, gdzie ludzie są: wyróżnienie na stronie głównej, krótki adres `/grafik`, linki z narzędzi o nocach, nadgodzinach i grafiku.
- Wpis w `DECYZJE.md`, wiersz w `STAN.md`, zgłoszenie do IndexNow.
- Dla Patryka najwyżej trzy czynności, każda na dwie minuty: takie, których zespół nie może zrobić za niego.
- Następny krok dopiero po pierwszych sygnałach od ludzi; bez dokładania funkcji na zapas.
