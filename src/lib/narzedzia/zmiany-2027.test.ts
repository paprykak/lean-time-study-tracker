import { describe, expect, it } from 'vitest';
import { NARZEDZIA } from '../../data/narzedzia';
import { PLACA_MINIMALNA } from '../../data/prawo';
import { SYTUACJE, ZMIANY, kiedy, opisZmian, stanZmiany, zmianyDla, type Sytuacja } from './zmiany-2027';

const zmiana = (id: string) => ZMIANY.find((z) => z.id === id)!;

describe('zmiany 2027: lista', () => {
  it('daty wejścia w życie według aktów', () => {
    // Dz.U. 2026 poz. 1213 § 3; poz. 26 art. 43 pkt 3; poz. 1541 art. 8 i 4; poz. 1608 art. 3 (ogłoszona 3.12.2026, po
    // 30 dniach: 3.01.2027); poz. 927 (11.01.2027); M.P. 2026 poz. 1236 (1.02.2027); M.P. 2026 poz. 1251 (do 16.01.2027).
    const od = Object.fromEntries(ZMIANY.map((z) => [z.id, z.od]));
    expect(od).toMatchObject({
      'placa-minimalna': '2027-01-01',
      'stawka-godzinowa': '2027-01-01',
      'l4-dwie-prace': '2027-01-01',
      'okres-zasilkowy': '2027-01-01',
      'orzeczenia-zus': '2027-01-01',
      internet: '2027-01-01',
      'odwolania-zus': '2027-01-03',
      upal: '2027-01-11',
      'uklady-zbiorowe': '2027-02-01',
      'renta-wdowia': '2027-01-01',
      krwiodawcy: '2027-01-01',
      ppk: '2027-04-01',
      cysterny: '2026-12-18',
      'zezwolenia-wozki': '2027-01-01',
    });
    expect(zmiana('cysterny').do).toBe('2027-01-16');
    expect(zmiana('karta-ukr')).toMatchObject({ do: '2027-03-04', termin: true });
    expect(new Set(ZMIANY.map((z) => z.id)).size).toBe(ZMIANY.length);
  });

  it('kwoty: 4950 zł, pół etatu 2475 zł, 15 × 4950 = 74 250 zł, stawka 32,30 zł', () => {
    const n = (s: string) => s.replace(/\s/g, ' ');
    expect(PLACA_MINIMALNA[2027]).toMatchObject({ miesiecznie: 4950, stawkaGodzinowa: 32.3 });
    expect(n(zmiana('placa-minimalna').tytul)).toBe('Płaca minimalna 4950 zł brutto');
    expect(n(zmiana('placa-minimalna').opis)).toContain('4806 zł');
    expect(n(zmiana('placa-minimalna').opis)).toContain('na pół etatu 2475 zł');
    expect(n(zmiana('placa-minimalna').opis)).toContain('74 250 zł');
    expect(n(zmiana('stawka-godzinowa').tytul)).toContain('32,30 zł');
    expect(n(zmiana('stawka-godzinowa').opis)).toContain('31,40 zł');
  });

  it('najniższy zasiłek: 4950 zł minus 13,71% to ok. 4271 zł (grosze zależą od zaokrąglenia składek), w 2026 r. ok. 4147 zł', () => {
    const o = zmiana('najnizszy-zasilek').opis.replace(/\s/g, ' ');
    expect(o).toMatch(/ok\. 4 ?271 zł/);
    expect(o).toMatch(/4 ?147 zł/);
  });

  it('zezwolenia na wózki: daty z § 18 pkt 2 i 3 (Dz.U. 2020 poz. 852) i link do kalkulatora ważności', () => {
    const z = zmiana('zezwolenia-wozki');
    expect(z.opis).toContain('wystawił od 1 stycznia 2005 r. do 31 grudnia 2014 r., jest ważne najdłużej do 31 grudnia 2026 r.');
    expect(z.opis).toContain('Wystawione od 1 stycznia 2015 r.: najdłużej do 31 grudnia 2027 r.');
    expect(z.opis).not.toContain('2023');
    expect(z.przepis).toContain('§ 18 pkt 2 i 3');
    expect(z.link.slug).toBe('waznosc-uprawnien-udt');
    expect(zmianyDla(['wozek']).map((x) => x.id)).toEqual(['zezwolenia-wozki']);
  });

  it('każda zmiana ma podstawę, istniejącą sytuację i narzędzie z rejestru', () => {
    const slugi = new Set(NARZEDZIA.map((n) => n.slug));
    for (const z of ZMIANY) {
      expect(z.przepis, z.id).toMatch(/art\.|§|poz\./);
      expect(z.sytuacje.length, z.id).toBeGreaterThan(0);
      for (const s of z.sytuacje) expect(Object.keys(SYTUACJE), z.id).toContain(s);
      expect(slugi.has(z.link.slug), z.link.slug).toBe(true);
    }
    for (const s of Object.keys(SYTUACJE) as Sytuacja[]) expect(zmianyDla([s]).length, s).toBeGreaterThan(0);
  });
});

describe('zmiany 2027: wybór i daty', () => {
  it('bez zaznaczenia wszystkie, z zaznaczeniem suma sytuacji bez powtórzeń', () => {
    expect(zmianyDla([])).toEqual(ZMIANY);
    expect(zmianyDla(['ukraina']).map((z) => z.id)).toEqual(['karta-ukr']);
    expect(zmianyDla(['zlecenie', 'zus']).map((z) => z.id)).toEqual(['stawka-godzinowa', 'l4-dwie-prace', 'okres-zasilkowy', 'najnizszy-zasilek', 'orzeczenia-zus', 'odwolania-zus', 'upal', 'ppk']);
  });

  it('stan przed, w dniu i po', () => {
    const z = zmiana('placa-minimalna');
    expect(stanZmiany(z, '2026-12-31')).toBe('przed');
    expect(stanZmiany(z, '2027-01-01')).toBe('trwa');
    expect(kiedy(z, '2026-12-24')).toBe('Od 1 stycznia 2027 r. (za 8 dni)');
    expect(kiedy(z, '2026-12-31')).toBe('Od 1 stycznia 2027 r. (jutro)');
    expect(kiedy(z, '2027-01-01')).toBe('Od 1 stycznia 2027 r., od dziś');
    expect(kiedy(z, '2027-01-02')).toBe('Od 1 stycznia 2027 r., już obowiązuje');
  });

  it('zmiana czasowa i termin na wniosek', () => {
    const c = zmiana('cysterny');
    expect(kiedy(c, '2027-01-16')).toBe('Od 18 grudnia 2026 r. do 16 stycznia 2027 r., teraz obowiązuje');
    expect(kiedy(c, '2027-01-17')).toBe('Nieaktualne: obowiązywało od 18 grudnia 2026 r. do 16 stycznia 2027 r.');
    const k = zmiana('karta-ukr');
    // 24 grudnia 2026 r. → 4 marca 2027 r.: 7 + 31 + 28 + 4 = 70 dni
    expect(kiedy(k, '2026-12-24')).toBe('Do 4 marca 2027 r. (za 70 dni)');
    expect(kiedy(k, '2027-03-04')).toBe('Do 4 marca 2027 r., to dziś');
    expect(kiedy(k, '2027-03-05')).toBe('Nieaktualne: termin minął 4 marca 2027 r.');
  });

  it('podsumowanie: liczba zmian i najbliższa data', () => {
    expect(opisZmian([], '2026-12-24')).toMatchObject({ liczba: '16 zmian', najblizsza: 'Najbliższa data: 1 stycznia 2027 r. (za 8 dni).' });
    expect(opisZmian([], '2027-01-02').najblizsza).toBe('Najbliższa data: 3 stycznia 2027 r. (jutro).');
    expect(opisZmian(['emerytura'], '2026-12-31')).toMatchObject({ liczba: '1 zmiana', najblizsza: 'Najbliższa data: 1 stycznia 2027 r. (jutro).' });
    expect(opisZmian(['emerytura'], '2027-01-05')).toMatchObject({ liczba: '1 zmiana', najblizsza: 'Ta zmiana już obowiązuje.' });
    expect(opisZmian(['zus'], '2027-01-05').najblizsza).toBe('Wszystkie zmiany z tej listy już obowiązują.');
  });

  it('podsumowanie: koniec terminu i zmiany czasowej też jest najbliższą datą', () => {
    expect(opisZmian(['ukraina'], '2026-12-24')).toMatchObject({ liczba: '1 zmiana', najblizsza: 'Najbliższa data: 4 marca 2027 r. (za 70 dni), ostatni dzień na wniosek o kartę pobytu, który daje legalny pobyt do decyzji.' });
    expect(opisZmian(['ukraina'], '2027-03-04').najblizsza).toBe('Najbliższa data: 4 marca 2027 r. (dziś), ostatni dzień na wniosek o kartę pobytu, który daje legalny pobyt do decyzji.');
    expect(opisZmian(['ukraina'], '2027-03-05')).toMatchObject({ liczba: '0 zmian', najblizsza: 'Terminy z tej listy już minęły.' });
    expect(opisZmian(['kierowca'], '2026-12-24').najblizsza).toBe('Najbliższa data: 16 stycznia 2027 r. (za 23 dni), koniec dłuższej jazdy cystern z paliwem.');
    expect(opisZmian(['kierowca'], '2027-01-16').najblizsza).toBe('Najbliższa data: 16 stycznia 2027 r. (dziś), koniec dłuższej jazdy cystern z paliwem.');
    expect(opisZmian(['kierowca'], '2027-01-17')).toMatchObject({ liczba: '0 zmian', ids: ['cysterny'] });
    // Cała lista: po 1 lutego zostaje termin wniosku o kartę, a cysterny nie wchodzą do liczby.
    expect(opisZmian([], '2027-01-12').najblizsza).toContain('16 stycznia 2027 r. (za 4 dni)');
    expect(opisZmian([], '2027-02-02')).toMatchObject({ liczba: '15 zmian', najblizsza: 'Najbliższa data: 4 marca 2027 r. (za 30 dni), ostatni dzień na wniosek o kartę pobytu, który daje legalny pobyt do decyzji.' });
    expect(opisZmian([], '2027-03-05').najblizsza).toBe('Najbliższa data: 1 kwietnia 2027 r. (za 27 dni).');
    expect(opisZmian([], '2027-06-01')).toMatchObject({ liczba: '14 zmian', najblizsza: 'Wszystkie zmiany z tej listy już obowiązują.' });
  });

  it('zmiany czasowe stoją na końcu listy, więc nieaktualne nie rozdzielają aktualnych', () => {
    const zKoncem = ZMIANY.map((z) => Boolean(z.do));
    expect(zKoncem.indexOf(true)).toBe(ZMIANY.length - 2);
    for (const z of ZMIANY) if (z.do) expect(z.coDo, z.id).toBeTruthy();
  });
});
