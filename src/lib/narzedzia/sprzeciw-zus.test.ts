// Sprzeciw od orzeczenia ZUS i odwołanie od decyzji. Daty z niezależnego rachunku: raporty/sprzeciw-zus/rachunek.py.
import { describe, expect, it } from 'vitest';
import { przygotuj, szukaj } from '../szukaj-narzedzi';
import { indeksNarzedzi } from '../indeks-narzedzi';
import { OD_2027 as OD_2027_L4, terminOdwolania } from './co-wolno-na-l4';
import { dodajDni } from './terminy';
import { OD_2027, PISMA, SPRAWY, SPRZECIWY, bladPisma, opisPisma, pytanieOSprzeciw, terminOdwolaniaZus, terminSprzeciwu, type DanePisma, type Pismo, type Sprawa, type Sprzeciw } from './sprzeciw-zus';

const dane = (x: Partial<DanePisma> = {}): DanePisma => ({ pismo: 'orzeczenie', sprawa: 'renta', doreczenie: '2026-12-24', sprzeciw: 'tak', ...x });
const calosc = (o: object) => JSON.stringify(o);

describe('termin sprzeciwu: 14 dni od doręczenia, sobota i dzień wolny', () => {
  it.each([
    ['2026-12-09', '2026-12-23', '2026-12-23'],
    ['2026-12-10', '2026-12-24', '2026-12-28'], // Wigilia, Boże Narodzenie, sobota (drugi dzień świąt), niedziela
    ['2026-12-12', '2026-12-26', '2026-12-28'],
    ['2026-12-17', '2026-12-31', '2026-12-31'],
    ['2026-12-18', '2027-01-01', '2027-01-04'],
    ['2026-12-24', '2027-01-07', '2027-01-07'],
    ['2027-01-23', '2027-02-06', '2027-02-08'],
    ['2027-03-14', '2027-03-28', '2027-03-30'], // Wielkanoc
    ['2028-02-15', '2028-02-29', '2028-02-29'],
    ['2027-04-19', '2027-05-03', '2027-05-04'],
  ])('doręczenie %s: zdąż do %s, ostatni dzień %s', (d, zdaz, ostatni) => {
    expect(terminSprzeciwu(d)).toMatchObject({ zdazDo: zdaz, wedlugArt115: ostatni });
  });
});

describe('termin odwołania', () => {
  it('ten sam co w „Co wolno na L4” dla każdego dnia 2026–2028', () => {
    expect(OD_2027).toBe(OD_2027_L4);
    for (let d = '2026-01-01'; d < '2029-01-01'; d = dodajDni(d, 1)) expect(terminOdwolaniaZus(d)).toEqual(terminOdwolania(d).termin);
  });
  it.each([
    ['2026-12-09', '2027-01-09', '2027-01-11'],
    ['2026-12-31', '2027-01-31', '2027-02-01'],
    ['2027-01-29', '2027-02-28', '2027-03-01'],
    ['2027-01-31', '2027-02-28', '2027-03-01'],
    ['2028-01-31', '2028-02-29', '2028-02-29'],
    ['2027-11-24', '2027-12-24', '2027-12-27'],
  ])('doręczenie %s: zdąż do %s, ostatni dzień %s', (d, zdaz, ostatni) => {
    expect(terminOdwolaniaZus(d)).toMatchObject({ zdazDo: zdaz, wedlugArt115: ostatni });
  });
});

describe('orzeczenie: tryb według dnia „dziś”', () => {
  it('24 grudnia 2026 r.: komisja lekarska, a po Nowym Roku lekarz orzecznik; termin w styczniu bez zmian', () => {
    const o = opisPisma(dane(), '2026-12-24');
    expect(o.wynik).toBe('7 stycznia 2027 r.');
    expect(o.drugaData).toBe('');
    expect(o.kroki.join(' ')).toContain('komisja lekarska ZUS. Jeśli do tego dnia nie wyda orzeczenia, od 1 stycznia 2027 r.');
    expect(o.dokad).toContain('art. 14 ust. 2b');
    expect(o.uwagi.join(' ')).toContain('Termin kończy się już w 2027 r.');
    expect(o.kroki.join(' ')).toContain('Od 1 stycznia 2027 r., gdy nie możesz przyjść');
  });
  it('to samo pismo 1 stycznia 2027 r.: nowy tryb bez przebudowy strony, ta sama data', () => {
    const o = opisPisma(dane(), '2027-01-01');
    expect(o.wynik).toBe('7 stycznia 2027 r.');
    expect(o.kroki.join(' ')).toContain('inny lekarz orzecznik');
    expect(o.kroki.join(' ')).toContain('art. 85c ust. 7–8');
    expect(o.dokad).toContain('art. 85f ust. 2');
    expect(calosc(o)).not.toContain('komisja lekarska');
    expect(calosc(o)).not.toContain('art. 14 ust. 2');
  });
  it('31 grudnia jeszcze dawny tryb', () => {
    expect(opisPisma(dane(), '2026-12-31').dokad).toContain('art. 14 ust. 2b');
  });
  it('termin w Nowy Rok: dwie daty, linijka na dzień wolny, a 2 stycznia tylko data przesunięta', () => {
    const d = dane({ doreczenie: '2026-12-18' });
    const o = opisPisma(d, '2026-12-24');
    expect([o.etykieta, o.wynik, o.drugaData]).toEqual(['Sprzeciw do ZUS: zdąż do', '1 stycznia 2027 r.', '4 stycznia 2027 r.']);
    expect(o.praktycznie).toMatch(/^To dzień wolny od pracy \(Nowy Rok\)/);
    expect(opisPisma(d, '2027-01-01').status).toBe('Zdąż do: dziś');
    const p = opisPisma(d, '2027-01-02');
    expect([p.etykieta, p.wynik, p.drugaData, p.status]).toEqual(['Sprzeciw do ZUS najpóźniej', '4 stycznia 2027 r.', '', 'Zostały 2 dni']);
    expect(p.zdanie).toMatch(/Tu z 1 stycznia 2027 na 4 stycznia 2027 r\.$/);
    expect(p.praktycznie).toBe('');
    expect(opisPisma(d, '2027-01-04').status).toBe('Dziś ostatni dzień');
    expect(opisPisma(d, '2027-01-04').wzory[0].tekst).not.toContain('PRZYWRÓCENIE');
  });
  it('po obu datach: przywrócenie terminu i inny wzór', () => {
    const o = opisPisma(dane({ doreczenie: '2026-12-18' }), '2027-01-05');
    expect(o.etykieta).toBe('Termin na sprzeciw minął');
    expect(o.status).toBe('Termin minął 1 dzień temu');
    expect(o.poTerminie).toContain('art. 85f ust. 3');
    expect(o.wzory[0].tekst).toContain('Z WNIOSKIEM O PRZYWRÓCENIE TERMINU');
    expect(o.zdanie).not.toContain('Bezpieczniej');
  });
});

describe('pisma bez terminu', () => {
  it.each(['po-sprzeciwie', 'kontrola'] as Pismo[])('%s: sprzeciw nie przysługuje, bez dat i wzoru', (pismo) => {
    const o = opisPisma(dane({ pismo }), '2027-01-10');
    expect(o.wynik).toBe('Nie przysługuje');
    expect(o.drugaData).toBe('');
    expect(o.wzory).toEqual([]);
  });
  it('orzeczenie w sprawie zasiłku to pismo po kontroli L4', () => {
    expect(opisPisma(dane({ sprawa: 'zasilek' }), '2026-12-24')).toEqual(opisPisma(dane({ pismo: 'kontrola' }), '2026-12-24'));
  });
  it('termin ZUS na decyzję zależy od sprawy', () => {
    const k = (sprawa: Sprawa) => opisPisma(dane({ pismo: 'po-sprzeciwie', sprawa }), '2026-12-24').kroki[0];
    expect(k('uszczerbek')).toContain('14 dni');
    expect(k('renta')).toContain('30 dni');
    expect(k('rehabilitacyjne')).not.toMatch(/\d+ dni/);
  });
});

it('kontrola L4: ostrzeżenie o 7 dniach przy protokole', () => {
  expect(opisPisma(dane({ pismo: 'kontrola' }), '2027-01-10').uwagi[0]).toContain('7 dni');
});

describe('decyzja', () => {
  const d = (x: Partial<DanePisma> = {}) => dane({ pismo: 'decyzja', doreczenie: '2026-12-09', ...x });
  it('miesiąc, dwie daty, linijka o poczcie', () => {
    const o = opisPisma(d(), '2026-12-24');
    expect([o.wynik, o.drugaData, o.drugaEtykieta]).toEqual(['9 stycznia 2027 r.', '11 stycznia 2027 r.', 'Ostatni dzień według art. 115 KC']);
    expect(o.praktycznie).toContain('Poczty Polskiej');
    expect(o.dokad).toContain('sąd okręgowy');
    expect(opisPisma(d({ sprawa: 'uszczerbek' }), '2026-12-24').dokad).toContain('sąd rejonowy');
  });
  it('brak sprzeciwu: ostrzeżenie o odrzuceniu i dwa wzory', () => {
    const o = opisPisma(d({ sprzeciw: 'nie' }), '2027-01-04');
    expect(o.uwagi[0]).toContain('art. 477⁹ § 3¹');
    expect(o.uwagi[0]).toContain('art. 85f ust. 3');
    expect(o.wzory).toHaveLength(2);
    expect(opisPisma(d({ sprzeciw: 'tak' }), '2027-01-04').wzory).toHaveLength(1);
  });
  it('sprzeciw po terminie: trzeba podnieść jego nierozpatrzenie', () => {
    const o = opisPisma(d({ sprzeciw: 'spozniony' }), '2027-01-04');
    expect(o.uwagi[0]).toContain('nie rozpatrzył sprzeciwu');
    expect(o.wzory).toHaveLength(1);
    expect(o.wzory[0].tekst).toContain('Zarzucam też, że ZUS nie rozpatrzył sprzeciwu');
    expect(opisPisma(d({ sprzeciw: 'tak' }), '2027-01-04').wzory[0].tekst).not.toContain('nie rozpatrzył sprzeciwu');
  });
  it('podstawa zależy od sprawy (tryb 2026)', () => {
    const t = (sprawa: Sprawa) => opisPisma(dane({ sprawa }), '2026-12-24').poTerminie;
    expect(t('rehabilitacyjne')).toContain('art. 18 ust. 6 ustawy zasiłkowej');
    expect(t('uszczerbek')).toContain('art. 16 ust. 2 ustawy wypadkowej');
    expect(t('renta')).toContain('art. 14 ust. 3');
  });
  it('po kontroli L4 odpowiedź o sprzeciwie nie ma znaczenia', () => {
    expect(pytanieOSprzeciw({ pismo: 'decyzja', sprawa: 'zasilek' })).toBe(false);
    expect(opisPisma(d({ sprawa: 'zasilek', sprzeciw: 'nie' }), '2027-01-04')).toEqual(opisPisma(d({ sprawa: 'zasilek', sprzeciw: 'tak' }), '2027-01-04'));
  });
  it('zapowiedź nowego art. 477¹⁴ znika 3 stycznia 2027 r.', () => {
    expect(calosc(opisPisma(d(), '2027-01-02'))).toContain('Od 3 stycznia 2027 r.');
    expect(calosc(opisPisma(d(), '2027-01-03'))).not.toContain('Od 3 stycznia 2027 r.');
  });
});

it('każda kombinacja: teksty pełne, bez form płciowych, bez „r..” i pustych elementów', () => {
  for (const pismo of Object.keys(PISMA) as Pismo[])
    for (const sprawa of Object.keys(SPRAWY) as Sprawa[])
      for (const sprzeciw of Object.keys(SPRZECIWY) as Sprzeciw[])
        for (const doreczenie of ['2026-10-01', '2026-12-10', '2026-12-18', '2026-12-24'])
          for (const dzis of ['2026-12-24', '2027-01-01', '2027-01-04', '2027-02-10']) {
            const t = calosc(opisPisma({ pismo, sprawa, sprzeciw, doreczenie }, dzis));
            expect(t).not.toMatch(/undefined|null|NaN|r\.\.(?!\.)|\.\.(?!\.)|(?:łeś|łaś)[ ,.]/);
          }
});

it('pismo bez terminu nie wymaga daty', () => {
  expect(opisPisma(dane({ pismo: 'kontrola', doreczenie: '' }), '2026-12-24').wynik).toBe('Nie przysługuje');
  expect(bladPisma(dane({ pismo: 'po-sprzeciwie', doreczenie: '' }), '2026-12-24')).toBeNull();
});

it('błędy daty', () => {
  expect(bladPisma(dane({ doreczenie: '' }), '2026-12-24')).toContain('Wpisz pełną datę');
  expect(bladPisma(dane({ doreczenie: '2026-02-30' }), '2026-12-24')).toContain('Wpisz pełną datę');
  expect(bladPisma(dane({ doreczenie: '2026-12-25' }), '2026-12-24')).toContain('późniejszy niż dziś');
  expect(bladPisma(dane({ doreczenie: '2017-12-31' }), '2026-12-24')).toContain('2018');
  expect(bladPisma(dane({ doreczenie: '2018-01-01' }), '2026-12-24')).toBeNull();
});

describe('wyszukiwarka w obie strony', () => {
  const p = przygotuj(indeksNarzedzi());
  const pierwszy = (q: string) => szukaj(p, q)[0]?.wpis.s;
  it.each([
    'sprzeciw od orzeczenia lekarza orzecznika zus', 'sprzeciw zus', 'sprzeciw do zus', 'sprzeciw od orzeczenia zus wzór', 'sprzeciw do komisji lekarskiej zus',
    'odwołanie od orzeczenia lekarza orzecznika', 'odwołanie od decyzji zus termin', 'odwołanie od decyzji zus wzór', 'jak odwołać się od decyzji zus',
    'ile dni na odwołanie od decyzji zus', 'komisja lekarska zus', 'zus sprzeciw ol 4', 'odwołanie od decyzji zus w sprawie renty', 'odwołanie od decyzji zus po terminie',
  ])('„%s” → sprzeciw-od-orzeczenia-zus', (q) => expect(pierwszy(q)).toBe('sprzeciw-od-orzeczenia-zus'));
  it.each([
    ['sprzeciw', 'kara-porzadkowa'],
    ['sprzeciw od kary porządkowej', 'kara-porzadkowa'],
    ['sprzeciw od nagany', 'kara-porzadkowa'],
    ['kontrola zus l4', 'co-wolno-na-l4'],
    ['świadczenie rehabilitacyjne', 'swiadczenie-rehabilitacyjne'],
    ['renta z zus', 'renta-z-tytulu-niezdolnosci-do-pracy'],
    ['odszkodowanie za wypadek w pracy zus', 'odszkodowanie-za-wypadek-przy-pracy'],
    ['odwołanie do sądu pracy', 'odwolanie-do-sadu-pracy'],
    ['wypadek przy pracy uszczerbek', 'odszkodowanie-za-wypadek-przy-pracy'],
  ])('„%s” zostaje przy %s', (q, slug) => expect(pierwszy(q)).toBe(slug));
});
