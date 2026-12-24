# Pakiet „odsetki”: Odsetki za spóźnioną wypłatę

Gałąź `fabryka/odsetki`, 2026-12-24. Adres: `/narzedzia/odsetki-za-spozniona-wyplate`.

## Co powstało

- **Kalkulator:** do 12 zaległych wypłat naraz, wpłaty częściowe, wypłata nadal niezapłacona albo zapłacona po terminie, kwoty brutto albo na rękę. Wynik: odsetki, dług, kwota za każdy następny dzień i tabela okresów ze stopami.
- **Wezwanie do zapłaty:** krótki tekst z kwotami i datami z wyniku i przyciskiem „Kopiuj tekst”. Dane osobowe to puste miejsca w nawiasach. Strona niczego nie wysyła.
- **Wyjaśnienia:** co zrobić dalej (wezwanie, PIP, sąd pracy), odejście z art. 55, Fundusz Gwarantowanych Świadczeń Pracowniczych, „Jak liczymy”, tabela stóp od 2016 r. i 6 pytań.
- **Pliki:** `src/pages/narzedzia/odsetki-za-spozniona-wyplate.astro`, `src/lib/narzedzia/odsetki.ts` z testami, `src/data/stopy-odsetek.ts`, `tests/e2e/narzedzie-odsetki.spec.ts`.
- **Dopisane w rejestrach:** `narzedzia.ts`, `prawo.ts` (4 wpisy), `sprawy.ts` (hasła narzędzia oraz „skarga PIP” przy `sad-pracy-czy-pip`, żeby nie straciło pierwszego miejsca), `STAN.md` (lista narzędzi i kalendarz).

**Następna stopa:** jedna linijka w `src/data/stopy-odsetek.ts` i nowa data `STOPY_SPRAWDZONO`. Po ogłoszeniu w Monitorze Polskim dochodzi publikator i wpis `odsetkiOpoznienie2026` w `prawo.ts` (pilnuje tego test).

## Przepisy

| Sprawa | Przepis | Publikator |
|---|---|---|
| Prawo do odsetek, stopa, ogłaszanie | art. 481 § 1–2⁴ KC przez art. 300 Kp | w `prawo.ts`: `kodeksCywilnyOdsetki`, `kodeksPracy` |
| Zaliczanie wpłat, odsetki od odsetek | art. 451 § 1 i 3, art. 482 § 1 KC | jw. |
| Termin wypłaty, przedawnienie | art. 85 § 1–5, art. 291 § 1, art. 295 § 1 Kp | jw. |
| Odejście bez wypowiedzenia | art. 52 § 2, 55 § 1¹–2, 61¹ Kp | jw. |
| Grzywna i nakaz inspektora | art. 282 § 1 pkt 1 Kp, art. 11 ustawy o PIP | Kp jw.; `pip` |
| Zwolnienie odsetek z PIT | art. 21 ust. 1 pkt 95 | `pitOdsetki` |
| Fundusz przy niewypłacalności | art. 12, 12a, 14–16 | Dz.U. 2026 poz. 186 |
| Obecna stopa 9,25% od 5.03.2026 | obwieszczenie Ministra Sprawiedliwości | M.P. 2026 poz. 367 |

Wszystkie 24 stopy od 2016 r. mają publikator w pliku z danymi i zgadzają się z archiwum stóp NBP.

**Orzeczenia (treść przeczytana w SAOS):** SN III PZP 18/02, I PKN 88/98, I PKN 516/99, III CZP 42/04, III PK 96/15 oraz SO w Gliwicach IX Pa 64/16.

## Przyjęte interpretacje

1. **Dni:** od dnia po terminie do dnia zapłaty włącznie.
2. **Wolny dzień wypłaty:** najbliższy wcześniejszy dzień pracy. Art. 85 § 3 Kp nie rozstrzyga, co gdy dzień poprzedzający też jest wolny. Sobota jest wolna, chyba że czytelnik zaznaczy inaczej.
3. **Dzielnik 365,** także w roku przestępnym. Przepis milczy; różnica to około 0,3%.
4. **Zaokrąglenie** każdego wiersza tabeli do grosza. Przepis milczy.
5. **Brutto domyślnie,** zgodnie z uchwałą III PZP 18/02. Jest też wariant na rękę, bo sądy orzekały również tak (IX Pa 64/16).
6. **Wpłaty** idą na najstarszą wypłatę, domyślnie najpierw na wynagrodzenie (ostrożniej). Można wybrać „najpierw na odsetki” (art. 451 § 1 KC, I PKN 88/98).
7. **Przedawnienie odsetek:** osobno za każdy dzień, ale najpóźniej razem z niezapłaconą wypłatą (III CZP 42/04, III PK 96/15).
8. **Odsetek od odsetek** nie liczymy.
9. **Stopa po dniu sprawdzenia:** przyjmujemy ostatnią znaną. Gdy liczymy ponad 30 dni później, wynik pokazuje ostrzeżenie.

## Weryfikacja

Dwóch niezależnych weryfikatorów (prawo; kod i użyteczność) dostało pliki i teksty przepisów bez naszych wniosków. Najważniejsze znaleziska, wszystkie poprawione:

- Ostrzeżenie o przedawnieniu mówiło o utracie tylko starszej części odsetek, a przy niezapłaconej wypłacie przedawniają się wszystkie.
- Po „Wstecz” kwota wracała do 5000 zł, a dodane wiersze znikały. Teraz pola pamięta wpis historii karty przeglądarki; nic nie trafia na serwer.
- Przy długu spłaconym wpłatą opis podawał za dużo dni.
- Wezwanie nie mówiło o wpłacie zaliczonej na odsetki.
- Brakowało informacji, że kalkulator jest dla umowy o pracę, które 3 miesiące pokrywa Fundusz i jak liczy się odszkodowanie przy umowie na czas określony.

Funkcję narzędzia porównano z trzema osobnymi rachunkami dzień po dniu: `raporty/odsetki/rachunek.py` i po jednym od każdego weryfikatora. Wyniki są zgodne co do grosza.

## Testy

Pełny check (`BEZ_WEBKIT=1 npm run check`): kod wyjścia 0, zero testów niezaliczonych.

| Część | Wynik |
|---|---|
| Testy jednostkowe | 2775 zaliczonych (narzędzie: 60, wyszukiwarka: 45) |
| E2E, komputer i Android | 2516 zaliczonych, 358 pominiętych (testy przypisane tylko do jednego urządzenia) |
| Kontrola SEO, budżet, axe, Lighthouse, build produkcji | bez błędów |

Pierwszy przebieg zatrzymał jeden test: na `/narzedzia/posilki-profilaktyczne` podpowiedź „nie znam” nie mieściła się w polu przy 320 px. Błąd jest też na commicie sprzed pakietu. Poprawiliśmy szerokość kolumn (jedna linia) i powtórzyliśmy cały check.

Zrzuty (412 px i komputer): `raporty/odsetki/zrzuty/`.

## Czego nie sprawdzono

- Terminów posiedzeń Rady Polityki Pieniężnej na 2027 r. (automat nie znalazł ich na stronie NBP).
- Która linia orzecznicza, brutto czy na rękę, dziś przeważa. Strona pokazuje obie.
- iPhone (WebKit) lokalnie oraz prawdziwy czytnik ekranu.
- Orzeczeń spoza SAOS: sn.pl i PIP blokują automaty i tych blokad nie obchodziliśmy.

## Sprawy dla Patryka

1. Po każdej decyzji Rady Polityki Pieniężnej trzeba sprawdzić stopę NBP. Wpis jest w kalendarzu w `STAN.md`; bez nowej daty sprawdzenia od 24.01.2027 wynik zacznie pokazywać ostrzeżenie.
2. Do decyzji: domyślnie liczymy od brutto (uchwała Sądu Najwyższego), a wariant na rękę jest do wyboru. Zostawiamy tak?
3. Poza pakietem: weryfikator zauważył `autocomplete="off"` na 74 stronach narzędzi. Po powrocie „Wstecz” wpisane tam kwoty mogą tak samo wracać do domyślnych. Nie sprawdzaliśmy tych stron; warto zlecić to osobno.
