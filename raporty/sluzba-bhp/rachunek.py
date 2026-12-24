"""Niezależny rachunek progów służby i komisji BHP (art. 237(11), 237(12) Kp; § 1 ust. 3-4 rozp. Dz.U. 1997 nr 109 poz. 704).
Wypisuje wartości oczekiwane do src/lib/narzedzia/sluzba-bhp.test.ts. Liczy przez wyliczanie, bez wzorów z narzędzia."""
def etaty(n):
    if not n > 600:
        return None
    pelne = sum(1 for i in range(1, n + 1) if i % 600 == 0)      # zamknięte sześćsetki
    rozpoczete = len({(i - 1) // 600 for i in range(1, n + 1)})  # sześćsetki, w których jest choć jedna osoba
    return pelne, rozpoczete
def sam(n, kategoria):
    return n in range(1, 11) or (n in range(1, 51) and kategoria in (1, 2, 3))
if __name__ == '__main__':
    print('n, sluzba, komisja, etaty (minimum, ostroznie), sam przy kat. 3, sam przy kat. 4')
    for n in (1, 10, 11, 50, 51, 99, 100, 101, 250, 251, 599, 600, 601, 1000, 1199, 1200, 1201, 1800, 6001):
        print(n, n not in range(0, 101), n not in range(0, 251), etaty(n), sam(n, 3), sam(n, 4))
