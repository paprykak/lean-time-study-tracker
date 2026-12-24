import { describe, expect, it } from 'vitest';
import { BEZ_NOWYCH_ZEZWOLEN_OD, PROGI_ZEZWOLEN, okresWystawienia, tekstyZezwolenia, zezwolenieWozek } from './zezwolenie-wozek';

const w = (wystawiono: string, dzis: string) => zezwolenieWozek({ wystawiono, dzis });
const t = (wystawiono: string, dzis: string) => tekstyZezwolenia(w(wystawiono, dzis));

describe('termin według daty wystawienia (§ 18 rozporządzenia o wózkach, t.j. Dz.U. 2020 poz. 852)', () => {
  it.each([
    ['1995-05-10', '2023-12-31', 1],
    ['2004-12-31', '2023-12-31', 1],
    ['2005-01-01', '2026-12-31', 2],
    ['2014-12-31', '2026-12-31', 2],
    ['2015-01-01', '2027-12-31', 3],
    ['2018-08-09', '2027-12-31', 3],
  ])('wystawione %s: najdłużej do %s (pkt %i)', (wystawiono, waznoDo, punkt) => {
    expect(w(wystawiono, '2026-12-24')).toMatchObject({ waznoDo, punkt });
  });
  it('od 10 sierpnia 2018 r. nowych zezwoleń nie ma: bez daty końca i bez wydarzeń', () => {
    expect(BEZ_NOWYCH_ZEZWOLEN_OD).toBe('2018-08-10');
    expect(w('2018-08-10', '2026-12-24')).toEqual({ status: 'bez-podstawy', waznoDo: null, dniDoKonca: null, punkt: null, wydarzenia: [] });
    expect(t('2020-03-01', '2026-12-24')).toMatchObject({ termin: 'Bez podstawy w przepisach', klasa: 'po-terminie' });
  });
  it('progi nie mają luk ani zakładek', () => {
    expect(PROGI_ZEZWOLEN.map(okresWystawienia)).toEqual([
      'do 31 grudnia 2004 r.',
      'od 1 stycznia 2005 r. do 31 grudnia 2014 r.',
      'od 1 stycznia 2015 r.',
    ]);
  });
});

describe('status i dni na przełomie roku', () => {
  it.each([
    ['2014-12-31', '2026-12-24', 'pilne', 7, 'Pilne: koniec ważności za 7 dni'],
    ['2014-12-31', '2026-12-30', 'pilne', 1, 'Pilne: koniec ważności jutro'],
    ['2014-12-31', '2026-12-31', 'pilne', 0, 'Pilne: dziś ostatni dzień ważności'],
    ['2014-12-31', '2027-01-01', 'wygaslo', -1, 'Straciło ważność: wczoraj'],
    ['2014-12-31', '2027-01-02', 'wygaslo', -2, 'Straciło ważność: 2 dni temu'],
    ['2005-01-01', '2026-12-31', 'pilne', 0, 'Pilne: dziś ostatni dzień ważności'],
    ['2005-01-01', '2027-01-01', 'wygaslo', -1, 'Straciło ważność: wczoraj'],
    // 2023-12-31 → 2026-12-31: 366 (2024) + 365 + 365 dni.
    ['2004-12-31', '2026-12-31', 'wygaslo', -1096, 'Straciło ważność: 1096 dni temu'],
    ['2004-12-31', '2027-01-01', 'wygaslo', -1097, 'Straciło ważność: 1097 dni temu'],
    ['2015-01-01', '2026-12-31', 'wazne', 365, 'Ważne: koniec ważności za 365 dni'],
    ['2015-01-01', '2027-01-01', 'wazne', 364, 'Ważne: koniec ważności za 364 dni'],
    ['2015-01-01', '2027-07-03', 'wazne', 181, 'Ważne: koniec ważności za 181 dni'],
    ['2015-01-01', '2027-07-04', 'wkrotce', 180, 'Wkrótce: koniec ważności za 180 dni'],
    ['2015-01-01', '2027-10-31', 'wkrotce', 61, 'Wkrótce: koniec ważności za 61 dni'],
    ['2015-01-01', '2027-11-01', 'pilne', 60, 'Pilne: koniec ważności za 60 dni'],
    ['2015-01-01', '2028-01-01', 'wygaslo', -1, 'Straciło ważność: wczoraj'],
  ])('wystawione %s, stan na %s: %s, %i dni', (wystawiono, dzis, status, dni, tekst) => {
    expect(w(wystawiono, dzis)).toMatchObject({ status, dniDoKonca: dni });
    expect(t(wystawiono, dzis).status).toBe(tekst);
  });
  it('zaświadczenie UDT potrzebne od dnia po ostatnim dniu ważności', () => {
    expect(t('2010-06-01', '2026-12-24').odKiedyUdt).toMatch(/^od 1 stycznia 2027 r\./);
    expect(t('2016-06-01', '2026-12-24').odKiedyUdt).toMatch(/^od 1 stycznia 2028 r\./);
    expect(t('2010-06-01', '2027-01-02')).toMatchObject({ naglowek: 'Zezwolenie było ważne najdłużej do', termin: '31 grudnia 2026 r.' });
    expect(t('2010-06-01', '2027-01-02').uwaga).toMatch(/nie uprawnia do obsługi wózka podnośnikowego/);
  });
  it('żaden tekst nie ma podwójnej kropki po „r.”', () => {
    for (const wystawiono of ['2004-12-31', '2010-06-01', '2016-06-01', '2019-06-01'])
      for (const dzis of ['2026-12-24', '2027-01-02', '2027-08-01', '2028-01-01']) for (const x of Object.values(t(wystawiono, dzis))) expect(x).not.toMatch(/\.\./);
  });
});

describe('plik kalendarza', () => {
  it('60 dni przed końcem i ostatni dzień; minione pomijamy', () => {
    expect(w('2016-06-01', '2026-12-24').wydarzenia.map((e) => e.data)).toEqual(['2027-11-01', '2027-12-31']);
    expect(w('2010-06-01', '2026-12-24').wydarzenia.map((e) => e.data)).toEqual(['2026-12-31']);
    expect(w('2010-06-01', '2027-01-02').wydarzenia).toEqual([]);
  });
});
