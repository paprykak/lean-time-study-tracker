import { test } from 'vitest';
import fs from 'node:fs';
import { przygotuj, szukaj } from '../../src/lib/szukaj-narzedzi';
import { indeksNarzedzi } from '../../src/lib/indeks-narzedzi';
test('x', async () => {
  const idx = przygotuj(await (indeksNarzedzi as any)());
  const S = new Set<string>();
  for (const p of (process.env.PLIKI ?? '').split(',')) for (const v of Object.values(JSON.parse(fs.readFileSync(p, 'utf8'))) as string[][]) for (const s of v) S.add(s);
  const out = [...S].map((s) => { const r: any = szukaj(idx as any, s)[0]; return `${s} | ${r ? JSON.stringify([r.wpis?.s, Math.round(r.punkty*1000)]) : '-'}`; });
  fs.writeFileSync(process.env.WYJ!, out.join('\n'));
}, 60000);
