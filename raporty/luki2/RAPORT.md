# Pakiet „luki2”: raport (2026-12-24)

Gałąź `fabryka/luki2`. Dwa nowe narzędzia: `/narzedzia/potracenia-z-wyplaty` („Komornik i potrącenia z wypłaty”)
i `/narzedzia/nieobecnosc-nieusprawiedliwiona` („Nieusprawiedliwiona nieobecność i porzucenie pracy”).
Wynik pełnego checku: **czerwony przez jeden test cudzej strony**, poza tym zielony (niżej).

## Wyniki testów (24.12.2026 r., bez iPhone'a)

| Kontrola | Wynik |
|---|---|
| `astro check`, testy jednostkowe | bez błędów, 2803 z 2803 |
| Kontrola SEO i budżet rozmiaru | 152 strony, 0 błędów |
| E2E i axe (komputer, Android) | 2524 zaliczone, **1 niezaliczony**, 361 pominiętych z założenia |
| Lighthouse, build produkcji (`check:start`) | zaliczone; uruchomione osobno, bo `npm run check` kończy się na E2E |

Niezaliczony: `uklad-320.spec.ts`, `posilki-profilaktyczne` przy 320 px. Podpowiedź „nie znam” ma 68,5 px, a w polu jest 67 px.
Test tak samo nie przechodzi na stanie bazowym (`70b4855`), więc nie jest to skutek tego pakietu. Cudzych stron nie zmieniam,
dlatego strona zostaje bez zmian, a ostatni commit nie ma w tytule „pełny check zielony”.

**Gotowa poprawka:** w `src/pages/narzedzia/posilki-profilaktyczne.astro:74` usunąć `placeholder="nie znam"`; pod polem jest już
„Puste pole: nie znam.”. Sprawdzona lokalnie i cofnięta: testy tej strony (komputer i Android) przechodzą.

## Badanie popytu 2

Podpowiedzi Google (pl) pobrane 24.12.2026 r. metodą z `raporty/luki/zbierz.py`: 44 nowe frazy × 8 form (352 zapytania)
i sonda 40 fraz. Razem 1104 różne podpowiedzi, każda przepuszczona przez wyszukiwarkę serwisu
(`wyszukiwarka-podpowiedzi.txt`: stan sprzed tego pakietu). Skupiska liczy `skupiska.py`; podpowiedź należy do jednego skupiska.
Liczba podpowiedzi mówi, na ile sposobów ludzie pytają, a nie ile jest wyszukań. Frazy z sondy zwiększają skupiska, o które
dopytywaliśmy (najbardziej 2 i 3).

| # | Sprawa | Podpowiedzi | Dziś w serwisie | Decyzja |
|---|---|---|---|---|
| 1 | Premia i dodatek funkcyjny: do czego się wlicza, ile na rękę | 181 | częściowo, w 5–6 narzędziach osobno; część trafia źle | propozycja nr 1 |
| 2 | Porzucenie pracy, nieusprawiedliwiona nieobecność, spóźnienie, odejście z dnia na dzień | 112 | nic, trafienia przypadkowe | **zbudowane** |
| 3 | Komornik, zajęcie, alimenty, kwota wolna | 98 | nic, trafienia przypadkowe | **zbudowane** |
| 4 | Badania sanepidowskie, książeczka | 63 | nic (trafia do badań lekarskich i kierowców) | propozycja nr 3 |
| 5 | RMUA i pasek wypłaty | 57 | nic | akapit (niżej) |
| 6 | Telefon, przeszukanie, palenie w pracy | 35 | nic | propozycja nr 4 |
| 7 | Porozumienie stron | 31 | częściowo (zasiłek, okres wypowiedzenia) | rozszerzenie |
| 8 | Zmiana grafiku, ile dni wcześniej | 25 | kontrola grafiku bez odpowiedzi | propozycja nr 2 |
| 9 | Zwrot za dojazd do pracy | 23 | nic | czeka |
| 10 | Dodatek za szkodliwe warunki | 22 | nic (Kodeks go nie gwarantuje) | akapit |
| 11 | Apteczka i pierwsza pomoc | 20 | nic | akapit |
| 12 | Druga praca | 9 | częściowo (zakaz konkurencji) | czeka |
| 13 | Szatnia i sanitariaty | 7 | nic | czeka |

Premia ma najwięcej podpowiedzi, ale serwis częściowo na nie odpowiada (płaca minimalna, ekwiwalent, urlop, L4). Przy komorniku
i porzuceniu pracy nie było żadnej odpowiedzi, a przepis daje kwoty i terminy, więc wybrałem je.

## Co powstało

**Komornik i potrącenia.** Etat, zlecenie, zasiłek z ZUS, emerytura i renta; alimenty, inne długi, zaliczka od pracodawcy;
dowolny etat, PIT-2, koszty, ulga do 26 lat, PPK; tabele kwoty wolnej na 2026 i 2027 r. Przykład: 6000 zł brutto, inne długi:
najwyżej 814,58 zł w 2026 r. i 716,50 zł w 2027 r.; kwota wolna 3605,85 zł i 3703,93 zł (pół etatu 1802,93 zł i 1851,97 zł).

**Nieobecność i porzucenie pracy.** Trzy sytuacje: nieobecność, spóźnienie, odejście pismem od razu. Wynik: ile pensji przepada,
najwyższa kara pieniężna, do kiedy zwolnienie dyscyplinarne i ukaranie, wpływ na urlop, najwyższe odszkodowanie dla pracodawcy,
data końca zwykłego wypowiedzenia.

Logika z testami w `src/lib/narzedzia/potracenia.ts` i `nieobecnosc.ts`, wartości oczekiwane z niezależnych skryptów
`rachunek_potracenia.py` i `rachunek_nieobecnosc.py`. Hasła w `sprawy.ts` z testem w obie strony `src/lib/luki2-wyszukiwarka.test.ts`.

## Przepisy (teksty z API Sejmu)

| Akt | Publikator | Przepisy |
|---|---|---|
| Kodeks pracy | Dz.U. 2026 poz. 1245 | art. 34, 36, 41, 52, 55, 61¹–61², 80, 87–87¹, 90–91, 108–109, 155²–155²ᵃ, 291 |
| Kodeks postępowania cywilnego | Dz.U. 2026 poz. 468 | art. 833 § 1¹, 2¹, 5, 6; 835; 881 § 2; 884 |
| Ustawa o emeryturach i rentach z FUS | Dz.U. 2026 poz. 1533 | art. 139–141 |
| Komunikat Prezesa ZUS | M.P. 2026 poz. 220 | pkt 4: 849,42 zł, 1401,57 zł, 1121,28 zł |
| Egzekucja administracyjna (nowy w rejestrze) | Dz.U. 2026 poz. 1311 | art. 9 |
| Prawo bankowe (nowy w rejestrze) | Dz.U. 2026 poz. 38 | art. 54 ust. 1 |
| Rozporządzenie o wynagrodzeniu | Dz.U. 2017 poz. 927 | § 2 ust. 1 pkt 4 i 10, ust. 2; § 12 ust. 1 |
| Usprawiedliwianie nieobecności | Dz.U. 2014 poz. 1632 | § 1–3 |
| Ustawa o rynku pracy | Dz.U. 2026 poz. 1575 | art. 219–220 |

Rejestr przy ustawie o rynku pracy wskazuje jeszcze Dz.U. 2025 poz. 620; zmienia to orkiestrator.

Orzeczenia cytowane na stronach, fragmenty przeczytane w API SAOS: SR Szczecin-Centrum, IX P 290/20 (SAOS 453528);
SR dla Wrocławia-Śródmieścia, X P 167/16 (SAOS 292860).

## Przyjęte interpretacje (opisane na stronach)

1. **Składka zdrowotna.** Art. 87 i 87¹ jej nie wymieniają. Od pensji odliczamy ją za wyrokiem IX P 290/20, od płacy minimalnej
   z tej samej zasady (o kwocie wolnej sąd tego nie mówi). Przy dosłownym czytaniu wolno potrącić więcej: z 6000 zł alimenty
   2931,84 zł zamiast 2652,25 zł, inne długi 907,31 zł zamiast 814,58 zł. Strona podaje obie wersje.
2. **Rok.** Płaca minimalna z roku wypłaty, także przy pensji za grudzień wypłaconej w styczniu.
3. **Kwota wolna** z tymi samymi ustawieniami podatku i PPK co pensja; maleje przy części etatu, ale nie przy niepełnym miesiącu.
4. **Zlecenie chronione**: kwota wolna jak na cały etat. Kalkulator liczy jedno źródło dochodu (art. 835 KPC opisany).
5. **Jednodniowe wynagrodzenie** przy karze: jak ekwiwalent za urlop (§ 2 ust. 1 pkt 10), tylko ze stałej pensji.
6. **Miesiąc z art. 52 § 2** od ostatniego dnia nieobecności, gdy pracodawca wtedy o niej wiedział; bez przesunięcia z art. 115 KC.

## Weryfikacja

Dwóch niezależnych weryfikatorów dostało pliki i teksty przepisów, bez moich wniosków. Prawny zgłosił 12 znalezisk
(najważniejsze: źle liczone jednodniowe wynagrodzenie, brak informacji o zasiłku po własnym wypowiedzeniu i o sumowaniu dochodów),
kodu i UX 20 (najważniejsze: warunek ochrony zlecenia, termin podany bez założenia, brak ostrzeżenia o pensji poniżej minimalnej).
Poprawione wszystkie poza dwoma hasłami: „rzucam pracę” zostaje przy okresie wypowiedzenia, bo to narzędzie też odpowiada,
a „rzucić palenie” nadal trafia do nieobecności.
Poprawek nie oglądał już drugi raz weryfikator; sprawdziły je testy.

## Propozycje na następną rundę

1. **Premia: do czego się wlicza** (płaca minimalna, L4, urlop, ekwiwalent, odprawa, nadgodziny) i ile zostaje na rękę: jedna tabela
   „tak / nie / średnio z ilu miesięcy” z linkami do istniejących kalkulatorów.
2. **Zmiana grafiku**: kiedy trzeba go podać (tydzień, art. 129 § 3) i co z późniejszą zmianą. Kodeks reguluje przekazanie grafiku,
   a zmianę tylko częściowo, więc potrzebna jest ostrożność.
3. **Badania sanepidowskie**: kto musi, ile są ważne, kto płaci. Ustawa o zapobieganiu zakażeniom do przeczytania.
4. **Kontrola osobista, telefon i palenie w pracy**: test „wolno / nie wolno”.

### Małe luki do zamknięcia jednym akapitem (gotowe brzmienie; stron innych zespołów nie zmieniałem)

- `kontrola-grafiku`: „Grafik dostajesz co najmniej tydzień przed początkiem okresu, na który go ułożono. Obejmuje co najmniej miesiąc
  (art. 129 § 3 Kodeksu pracy).”
- `termin-wyplaty-wynagrodzenia`: „Kodeks nie wymaga wydawania paska wypłaty. Na Twoje żądanie pracodawca musi jednak pokazać dokumenty,
  na podstawie których policzył pensję (art. 85 § 5).”
- `kara-porzadkowa`: „Jednodniowe wynagrodzenie liczy się jak ekwiwalent za urlop (§ 2 ust. 1 pkt 10 rozporządzenia, Dz.U. 2017 poz. 927).
  Kwotę policzysz w narzędziu nieusprawiedliwiona nieobecność.”
- `odpowiedzialnosc-materialna`: „Nawet za Twoją zgodą musi zostać kwota wolna. Policzysz ją w narzędziu komornik i potrącenia z wypłaty.”
- `brutto-netto` (uwaga pod wynikiem): link z „potrąceń komorniczych” do `/narzedzia/potracenia-z-wyplaty`.
- Narzędzie BHP do wyboru: „Pracodawca zapewnia środki do pierwszej pomocy i wyznacza osoby, które jej udzielają (art. 209¹ § 1
  Kodeksu pracy).”

## Czego nie sprawdzono

- Stanowisk PIP i ministerstwa o składce zdrowotnej: strony blokują automaty, blokad nie obchodziłem. Pismo ministerstwa z 2007 r.
  znane tylko z prasy, więc go nie cytuję.
- iPhone (WebKit): lokalnie wyłączony, zostaje CI. Prawdziwego czytnika ekranu nie używałem.
- Wyroków Sądu Najwyższego o kwocie wolnej przy kilku pracodawcach i o roku płacy minimalnej.

## Dla Patryka

1. **1 marca 2027 r.** ZUS ogłosi nowe kwoty wolne. Trzeba dopisać je w `KWOTY_WOLNE_ZUS` i zmienić 1121,28 zł na stronie.
   Po 20 dniach zwłoki test zatrzyma build.
2. **Składka zdrowotna**: warto dopisać ten punkt do pytań do prawnika. Strona podaje obie wersje, więc publikacji to nie wstrzymuje.
3. Czy następna runda ma zacząć od premii (najwięcej podpowiedzi)?
