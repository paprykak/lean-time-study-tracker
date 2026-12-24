import { describe, expect, it } from 'vitest';
import { lataKalendarza, lataListy, rokDocelowy, rokZListy } from './dzis-w-formularzu';

describe('lataListy', () => {
  it('strona z bieżącego roku: nic nie dopisuje', () => {
    expect(lataListy([2025, 2026, 2027], 2026, -1, 1)).toEqual([2025, 2026, 2027]);
  });
  it('strona zbudowana w 2026 r., czytana w 2028 r.: dopisuje 2028 i 2029, starych lat nie usuwa', () => {
    expect(lataListy([2025, 2026, 2027], 2028, -1, 1)).toEqual([2025, 2026, 2027, 2028, 2029]);
  });
  it('zakres od bieżącego do +2 (dni wolne) i rok początkowy przepisu zostaje', () => {
    expect(lataListy([2026, 2027, 2028], 2029, 0, 2)).toEqual([2026, 2027, 2028, 2029, 2030, 2031]);
    expect(lataListy([2023, 2025, 2026, 2027], 2026, -1, 1)).toEqual([2023, 2025, 2026, 2027]);
  });
  it('lataKalendarza: poprzedni, bieżący i następny rok', () => {
    expect(lataKalendarza('2027-01-01')).toEqual([2026, 2027, 2028]);
  });
});

// Audyt jakości 6 (D-4): strona zbudowana w 2026 r. ma kwoty do 2027 r. i jest czytana w 2028 r.
describe('rokDocelowy i rokZListy', () => {
  it('rok bieżący, następny od miesiąca i poprzedni (PIT)', () => {
    expect(rokDocelowy('', '2028-01-02')).toBe(2028);
    expect(rokDocelowy('10', '2026-09-30')).toBe(2026);
    expect(rokDocelowy('10', '2026-10-01')).toBe(2027);
    expect(rokDocelowy('12', '2026-12-24')).toBe(2027);
    expect(rokDocelowy('poprzedni', '2027-01-02')).toBe(2026);
  });
  it('rok z listy bez uwagi o braku', () => {
    expect(rokZListy([2025, 2026, 2027], 2027)).toEqual({ rok: 2027, brak: false });
  });
  it('brak danych: ostatni znany rok, a nie rok z dnia budowania', () => {
    expect(rokZListy([2025, 2026, 2027], 2028)).toEqual({ rok: 2027, brak: true });
    expect(rokZListy([2025, 2026], 2027)).toEqual({ rok: 2026, brak: true });
  });
  it('lista z samymi późniejszymi latami: bez zmiany i bez uwagi', () => {
    expect(rokZListy([2026, 2027], 2025)).toEqual({ rok: null, brak: false });
  });
});
