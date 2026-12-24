import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Telefony z hali bywają stare: iPhone 6s, 7 i SE (1. generacji) zostały na systemie iOS 15. Safari starsze niż 16.4 nie zna
// wyrażeń regularnych z patrzeniem wstecz „(?<=” i „(?<!”: odrzuca cały plik skryptu, a z nim każdy kalkulator, który go
// ładuje (znalezione 2026-12-24 w typografia.mjs, wspólnym dla wszystkich narzędzi).
const ZAKAZANE: [string, RegExp][] = [
  ['wyrażenie z patrzeniem wstecz (Safari 16.4)', /\(\?<[=!]/],
  ['Object.groupBy (Safari 17.4)', /Object\.groupBy|Map\.groupBy/],
  ['toSorted, toReversed, toSpliced, with (Safari 16.0)', /\.(?:toSorted|toReversed|toSpliced)\(/],
  ['URL.canParse (Safari 17)', /URL\.canParse/],
  ['Promise.withResolvers (Safari 17.4)', /Promise\.withResolvers/],
];
const pliki = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((p) => /\.(?:ts|mjs|js|astro)$/.test(p) && !/\.test\./.test(p));

describe('skrypty działają na starszych telefonach', () => {
  it.each(ZAKAZANE)('%s', (_, wzor) => {
    const zle = pliki.filter((p) =>
      readFileSync(`src/${p}`, 'utf8')
        .split('\n')
        .some((w) => !/^\s*(?:\/\/|\*|\/\*)/.test(w) && wzor.test(w)),
    );
    expect(zle).toEqual([]);
  });
});
