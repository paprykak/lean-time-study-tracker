// Wynagrodzenia według grup zawodów z hal: GUS, „Struktura wynagrodzeń według zawodów za październik 2024 r.”, arkusz tabl. 13,
// wiersz „a – ogółem”, kolumny H (mediana) i L (IX decyl), zł brutto miesięcznie. Odczyt 2026-12-24, publikacja 2026-02-10,
// wydanie co 2 lata (następne: październik 2026 r., spodziewane na początku 2028 r.).
// Zakres badania: firmy od 10 pracujących, tylko umowy o pracę, osoby, które przepracowały cały miesiąc; niepełne etaty przeliczone
// na pełny; kwoty z premiami, dodatkami i nadgodzinami. Pierwszego decyla nie pokazujemy: w 2024 r. była to płaca minimalna,
// a dzisiejsza jest wyższa. Zasady użycia: https://stat.gov.pl/copyright (podać źródło, czas i przetworzenie).
export const GUS_ZAWODY = {
  tytul: 'Struktura wynagrodzeń według zawodów za październik 2024 r.',
  adres: 'https://stat.gov.pl/obszary-tematyczne/rynek-pracy/pracujacy-zatrudnieni-wynagrodzenia-koszty-pracy/struktura-wynagrodzen-wedlug-zawodow-za-pazdziernik-2024-r-,4,12.html',
  miesiac: 'październik 2024 r.',
  odczyt: '2026-12-24',
  /** Nazwa skrócona przez redakcję; w komentarzu kod i nazwa z tablicy GUS. */
  grupy: [
    { nazwa: 'Magazynierzy, ewidencja towaru i transport', mediana: 6240, decyl9: 9206.05 }, // 432 Pracownicy do spraw ewidencji materiałowej i transportu
    { nazwa: 'Proste prace w magazynie i transporcie', mediana: 6000, decyl9: 8553 }, // 933 Robotnicy wykonujący prace proste w transporcie i proste prace magazynowe
    { nazwa: 'Operatorzy wózków, koparek i dźwigów', mediana: 6796.38, decyl9: 10415.01 }, // 834 Operatorzy pojazdów wolnobieżnych i pokrewni
    { nazwa: 'Proste prace w produkcji, pakowanie', mediana: 5600.96, decyl9: 8156.27 }, // 932 Robotnicy wykonujący prace proste w przemyśle
    { nazwa: 'Montaż', mediana: 6051.96, decyl9: 9403.49 }, // 82 Monterzy
    { nazwa: 'Operatorzy maszyn do obróbki metalu', mediana: 6809.09, decyl9: 9957.83 }, // 812 Operatorzy maszyn i urządzeń do produkcji, przetwórstwa i obróbki wykończeniowej metalu
    { nazwa: 'Operatorzy maszyn do gumy, plastiku i papieru', mediana: 6373.2, decyl9: 9060.92 }, // 814
    { nazwa: 'Operatorzy maszyn spożywczych', mediana: 6800, decyl9: 9679.31 }, // 816
    { nazwa: 'Ślusarze i kowale', mediana: 6767.93, decyl9: 10486.64 }, // 722 Kowale, ślusarze i pokrewni
    { nazwa: 'Mechanicy maszyn', mediana: 7697.02, decyl9: 13135.64 }, // 723 Mechanicy maszyn i urządzeń
    { nazwa: 'Elektrycy i elektromechanicy', mediana: 7932.81, decyl9: 13005.26 }, // 741
  ],
} as const;
