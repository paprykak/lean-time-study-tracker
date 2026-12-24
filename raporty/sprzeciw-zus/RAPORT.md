# Pakiet „sprzeciw-zus”: raport (2026-12-24)

Gałąź `fabryka/sprzeciw-zus`. Jedno nowe narzędzie: `/narzedzia/sprzeciw-od-orzeczenia-zus` (nazwa „Sprzeciw i odwołanie od ZUS”,
kategoria „wynagrodzenie”). Pełny check po scaleniu gałęzi orkiestratora (ea61065):
`BEZ_WEBKIT=1 npm run check` EXIT 0: 2750 testów jednostkowych, E2E 2527 zaliczonych, 361 pominiętych z założenia, 0 „failed” (9,5 min),
Lighthouse i axe zaliczone, kontrola SEO 152 stron (build testowy) i 141 (produkcja) bez błędów. JS strony 17,6 KB (limit 30 KB).

## Co powstało
- Formularz: pismo (pierwsze orzeczenie, orzeczenie komisji albo drugie, decyzja, zaświadczenie po kontroli L4), sprawa (renta,
  rehabilitacyjne, uszczerbek, zasiłek po kontroli L4, inna), dzień doręczenia, a przy decyzji pytanie o sprzeciw (w terminie, po
  terminie, nie, nie przysługiwał).
- Wynik: ostatni dzień (dwie daty i linijka na dzień wolny), środek, dokąd, jak, skutek spóźnienia, kroki, ostrzeżenia.
- Wzory do skopiowania powstają w przeglądarce, bez danych osobowych: sprzeciw, sprzeciw z wnioskiem o przywrócenie terminu,
  odwołanie od decyzji (dodane, bo podpowiedzi Google pytają o oba wzory). W serwisie nie było dotąd wzorów pism ani kopiowania;
  to pierwszy: pole tylko do odczytu, przycisk „Skopiuj wzór”, a bez zgody przeglądarki zaznaczenie tekstu.
- Tryb (komisja albo lekarz orzecznik) zależy od daty w przeglądarce: 1 i 3 stycznia 2027 r. strona zmienia się bez przebudowy.
- Linki: `SprzeciwZus.astro` i karty „orzeczenia-zus”, „odwolania-zus” w `zmiany-2027.ts`. Opisy tych kart i zdanie „Kto rozpatruje”
  mają brzmienie z gałęzi orkiestratora (c86e620). Rejestry tylko dopisane; w `prawo.ts` nowe `kpaTerminy` i `doreczeniaElektroniczne`.
- Pliki: `src/lib/narzedzia/sprzeciw-zus.ts` z testami, strona, `tests/e2e/narzedzie-sprzeciw-zus.spec.ts`, `rachunek.py` (niezależny
  rachunek dat w Pythonie), `zrzuty/`.

## Popyt (podpowiedzi Google, pl, 24.12.2026)
18 fraz. Najczęstsze: „sprzeciw od orzeczenia lekarza orzecznika zus” (+ wzór, termin, przykładowy wzór, co dalej, w sprawie świadczenia
rehabilitacyjnego, procentowego uszczerbku), „odwołanie od decyzji zus” (+ wzór, termin, po terminie, do sądu, w sprawie renty),
„komisja lekarska zus”, „zus sprzeciw ol 4”, „czy sprzeciw do zus musi być na formularzu”. Brak podpowiedzi dla „komisja lekarska zus
2027”, „zus skrócił l4”, „kontrola l4 zus odwołanie”. Stąd tytuł „Sprzeciw od orzeczenia ZUS: termin i wzór”.

## Przepisy (API Sejmu; kopie w `.cache/narzedzia/prawo/`)
**Do 31.12.2026** (t.j. Dz.U. 2026 poz. 1533, ustawa o emeryturach i rentach z FUS)
- art. 14 ust. 2a: „Od orzeczenia lekarza orzecznika osobie zainteresowanej przysługuje sprzeciw do komisji lekarskiej Zakładu […] w ciągu 14 dni od dnia doręczenia tego orzeczenia.”
- ust. 2b: „Sprzeciw wnosi się za pośrednictwem jednostki organizacyjnej Zakładu właściwej ze względu na miejsce zamieszkania osoby zainteresowanej.”
- ust. 2c: „Komisja lekarska nie rozpatruje sprzeciwu wniesionego po terminie. W uzasadnionych przypadkach Zakład, na wniosek osoby zainteresowanej, może przywrócić termin”.
- świadczenie rehabilitacyjne: art. 18 ust. 4 i 6 ustawy zasiłkowej (t.j. 2026 poz. 854): sprzeciw „w terminie i na zasadach przewidzianych w przepisach o emeryturach i rentach”; uszczerbek: art. 16 ust. 2 ustawy wypadkowej (t.j. 2025 poz. 1644): „stosuje się odpowiednio”.

**Od 1.01.2027** (t.j. Dz.U. 2026 poz. 1474, ustawa o systemie ubezpieczeń społecznych)
- art. 85f ust. 1: „Od orzeczenia osobie zainteresowanej przysługuje sprzeciw, w terminie 14 dni od dnia doręczenia tego orzeczenia, z wyłączeniem orzeczeń wydawanych w postępowaniach, o których mowa w art. 59 ustawy [zasiłkowej]”; ust. 3: przywrócenie „w uzasadnionych przypadkach”; ust. 6: lekarz „nie jest związany zakresem wniesionego sprzeciwu”; ust. 8: trzech lekarzy („może skierować”); ust. 9 i art. 85g ust. 4: drugiego sprzeciwu nie ma.
- art. 85e ust. 4–5, 7 i 9: 30 dni od wszczęcia postępowania, bez uzupełniania dokumentacji i badania; ponaglenie „w terminie 7 dni”.
- art. 85c ust. 7–8: wniosek o nowy termin badania „w terminie 7 dni”, inaczej ZUS „umarza postępowanie w sprawie albo wstrzymuje wypłatę świadczenia”.
- sprawy w toku, art. 38 ust. 1 ustawy z 18.12.2025 (Dz.U. 2026 poz. 26): „w sprawach wszczętych i niezakończonych […] stosuje się przepisy art. 85c–85j”.
- **Orzeczenie z grudnia, 14 dni kończy się w styczniu:** termin bez zmian, bo oba brzmienia dają 14 dni od doręczenia; zmienia się tylko to, kto rozpatruje.

**Liczenie terminu sprzeciwu**: KPA (t.j. Dz.U. 2025 poz. 1691) przez art. 123 ustawy systemowej i art. 124 ustawy o FUS: art. 57 § 1, § 4 („na dzień uznany ustawowo za wolny od pracy lub na sobotę, termin upływa następnego dnia”), § 5 pkt 2 (nadanie na poczcie). Dlatego druga data ma etykietę „według art. 57 § 4 KPA”, a nie art. 115 KC.

**Decyzja** (KPC, t.j. Dz.U. 2026 poz. 468)
- art. 477⁹ § 1: odwołanie „do organu […], który wydał decyzję […] w terminie miesiąca od dnia doręczenia”; § 3: „chyba że przekroczenie terminu nie jest nadmierne i nastąpiło z przyczyn niezależnych od odwołującego się”; § 3¹: sąd odrzuci odwołanie bez sprzeciwu „oparte wyłącznie na zarzutach dotyczących tego orzeczenia”; § 2¹: nowe okoliczności wracają do lekarza orzecznika; art. 477⁸ (sąd).
- brak decyzji: art. 83 ust. 3 ustawy systemowej: „w razie niewydania decyzji w terminie 2 miesięcy”; koszty: art. 96 ust. 1 pkt 4 ustawy o kosztach sądowych (t.j. 2025 poz. 1228).
- art. 477¹⁴ § 2¹–2³ od 3.01.2027 (Dz.U. 2026 poz. 1608, art. 2–3): tylko odwołania wniesione od tego dnia.

**Kontrola L4**: art. 59 ust. 7, 8 i 10 ustawy zasiłkowej (zaświadczenie skraca L4, „decyzję o braku prawa do zasiłku”), sprzeciwu nie ma. Protokół z kontroli wykorzystywania zwolnienia to co innego: 7 dni na zastrzeżenia (art. 68e ust. 4), więc strona ostrzega i odsyła do `co-wolno-na-l4`. Termin odwołania liczą te same funkcje z `terminy.ts` co `terminOdwolania` w `co-wolno-na-l4.ts`; test porównuje oba wyniki dla każdego dnia 2026–2028. Importu nie ma, bo tamten moduł dokładał 8 KB i strona przekraczała budżet JS (33,1 KB przy limicie 30 KB).

Doręczenia: art. 43, 44, 46 i 47 KPA, art. 71ab ustawy systemowej, art. 42 ustawy o doręczeniach elektronicznych (t.j. Dz.U. 2026 poz. 3).
Z zus.pl (dostępne dla automatu): FAQ potwierdza, że komisje lekarskie „funkcjonują do końca 2026 r.”, a sprzeciw od 2027 r. rozpatruje lekarz orzecznik; druk OL-4 istnieje i mówi jeszcze o komisji.

## Weryfikacja
- Prawna: 9 błędów i 12 ulepszeń. Błędy poprawione, m.in. 7 dni przy protokole, data przy e-Doręczeniach, odbiór przez sąsiada, sprzeciw po terminie, drugie orzeczenie po zarzucie ZUS. Podstawa „art. 477⁹ § 3¹” przy kontroli L4 opisana jako interpretacja.
- Kod i UX: 9 błędów i 9 ulepszeń. Poprawione, m.in. główna data po dniu wolnym, zbędna data przy pismach bez terminu, dwa pisma w krokach, ogłaszanie wyniku w czytniku.
- Świadomie bez zmian: etykiety drugiej daty z numerem przepisu (konwencja serwisu) i kolejność akapitów pod datą.

## Interpretacje (na stronie w „Jak liczymy”)
1. § 3¹ nie odrzuca odwołania tam, gdzie sprzeciw nie przysługiwał (kontrola L4, drugie orzeczenie). Przepis milczy, w SAOS orzeczenia nie znaleźliśmy.
2. 7 dni na wniosek o przywrócenie terminu sprzeciwu to ostrożna rada z art. 58 § 2 KPA; przepisy o sprzeciwie terminu nie podają.
3. Od kiedy liczyć 30 dni na orzeczenie po sprzeciwie, przepis nie mówi (art. 85f ust. 10 „odpowiednio”).

## Czego nie sprawdzono
- iPhone (WebKit): dopiero w GitHub Actions. Prawdziwy czytnik ekranu: tylko kontrola struktury i axe.
- Orzecznictwo: cztery zapytania do SAOS bez przydatnego wyniku; strona nie cytuje żadnej sygnatury.

## Dla orkiestratora
- **Wyszukiwarka:** w zestawie z hali „odwołanie od decyzji ZUS” ma nadal oczekiwane `co-wolno-na-l4`; trafniejsze byłoby nowe narzędzie. Zestawu nie zmieniłem.
- **`Faq.astro`:** pytanie z krótkim członem i dywizem („OL-4”) rozsypuje się na kolumny, bo `<summary>` ma `display: flex`; pomoże owinięcie treści w `<span>`. Tu ominięte brzmieniem pytania; dotyczy też `/narzedzia/pracownik-mlodociany`.
- **`uklad-320.spec.ts`:** `pierwotne` to selektor `:checked`, więc test nie przywraca pierwotnego wyboru w polach radio.
- Gałąź orkiestratora (ea61065) jest scalona do tej gałęzi na jego prośbę; stamtąd pochodzi wpis `zmiany-w-prawie-pracy-2027` w `BEZ_PROSTEGO_BLEDU`, bez którego baza 8322e5b oblewała `formularze.spec.ts`. Konflikty w `SprzeciwZus.astro` (podstawa prawna według daty) i `sprawy.ts` (oba wpisy) rozstrzygnięte.

## Sprawy dla Patryka
1. Po 1 stycznia 2027 r. sprawdzić na zus.pl, czy jest nowe wydanie druku OL-4.
