import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { opisFunduszu } from './fundusz-socjalny';
import { LATA_ODPISU, uwagaBrakuKwoty, zdanieNastepnejKwoty } from './swiadczenie-urlopowe';
import { AKTY } from '../../data/prawo';
import { NARZEDZIA } from '../../data/narzedzia';
import { przygotuj, szukaj } from '../szukaj-narzedzi';
import { indeksNarzedzi } from '../indeks-narzedzi';
const f = readFileSync('src/pages/narzedzia/fundusz-socjalny.astro', 'utf8').replace(/\s+/g, ' ');
const s = readFileSync('src/pages/narzedzia/swiadczenie-urlopowe.astro', 'utf8').replace(/\s+/g, ' ');
const uw = (tys: number, z: 'brak' | 'wniosek' = 'brak') => opisFunduszu(2026, tys, z, 'budzetowa').uwagi.join(' ');
describe('fundusz socjalny i świadczenie urlopowe: poprawki audytu 6', () => {
  it('trzy stany kwoty', () => {
    expect(zdanieNastepnejKwoty([2025, 2026])).toBe('Kwotę na 2027 r. podaje obwieszczenie Prezesa GUS, ogłaszane do 20 lutego 2027 r.');
    expect(zdanieNastepnejKwoty([2025, 2026, 2027])).toBe('Kwotę na 2028 r. podaje obwieszczenie Prezesa GUS, ogłaszane do 20 lutego 2028 r.');
    expect(uwagaBrakuKwoty(2026, 2026, [2025, 2026])).toBe('');
    expect(uwagaBrakuKwoty(2026, 2027, [2025, 2026])).toContain('Kwoty na 2027 r. nie ma jeszcze w kalkulatorze');
    expect(uwagaBrakuKwoty(2025, 2027, [2025, 2026])).toBe('');
    expect(uwagaBrakuKwoty(2027, 2027, [2025, 2026, 2027])).toBe('');
    expect(uwagaBrakuKwoty(2026, 2027, [2025, 2026, 2027])).toBe('');
    const ost = Math.max(...LATA_ODPISU);
    expect(opisFunduszu(ost, 50_000, 'brak', 'firma', ost + 1).uwagi[0]).toContain(`według etatów 1 stycznia ${ost + 1} r.`);
    expect(opisFunduszu(ost, 8_000, 'brak', 'budzetowa', ost + 1).uwagi.join(' ')).not.toContain('według etatów');
    expect(opisFunduszu(ost, 50_000, 'brak', 'firma', ost).uwagi.join(' ')).not.toContain('w kalkulatorze');
  });
  it('strony bez roku na sztywno i bez projektu', () => {
    for (const t of [f, s]) { expect(t).not.toMatch(/Kwot[aę] na 20\d\d r\.|druk sejmowy|projekt na 20\d\d/); expect(t).toContain('{zdanieNastepnejKwoty()}'); expect(t).not.toMatch(/20–49/); }
    expect(AKTY.okolobudzetowa2025.uwaga).not.toContain('projekt');
    for (const slug of ['fundusz-socjalny', 'swiadczenie-urlopowe']) expect(NARZEDZIA.find((n) => n.slug === slug)!.przepisy).toContain('okolobudzetowa2027');
  });
  it('budżetowa', () => {
    expect(uw(50_000)).toContain('art. 4 ust. 1–2 dotyczy pracodawców z art. 3 ust. 1');
    expect(uw(50_000)).toContain('Przyjmujemy, że fundusz musi być');
    expect(uw(49_999)).toContain('odsyła tylko do art. 3 ust. 1 i 1c');
    expect(uw(50_000)).toContain('art. 5 ust. 8');
  });
  it('treść', () => {
    expect(f).toContain('Odpis na etat i zwiększenia na osobę w roku');
    expect(f).toContain('do ich pobytu na leczeniu sanatoryjnym');
    expect(f).not.toContain('(albo jest reprezentatywny)');
    expect(f).toContain('jedna reprezentatywna organizacja, która zrzesza co najmniej 5% pracowników');
    expect(s).toContain('Przy co najmniej 50 pracownikach');
    expect(s).toContain('href="/narzedzia/fundusz-socjalny"');
    expect(AKTY.pit.uwaga).toContain('67, 67a, 78');
    expect(AKTY.podstawaSkladek.uwaga).toContain('pkt 19');
  });
  it('szukaj', () => {
    const p = przygotuj(indeksNarzedzi());
    for (const q of ['pozyczka mieszkaniowa z zakladu pracy', 'pozyczka mieszkaniowa z pracy', 'dofinansowanie do wakacji dzieci z pracy', 'dopłata do kolonii']) expect(szukaj(p, q)[0]?.wpis.s, q).toBe('fundusz-socjalny');
    for (const [q, k] of [['oświadczenie o wypowiedzeniu', 'wypowiedzenie-zmieniajace'], ['potrącenia z pensji', 'odpowiedzialnosc-materialna'], ['praca w niedziele', 'praca-w-niedziele'], ['świadczenie urlopowe', 'swiadczenie-urlopowe']]) expect(szukaj(p, q)[0]?.wpis.s, q).toBe(k);
  });
});
