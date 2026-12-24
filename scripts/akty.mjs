// Kontrola aktualności przepisów: dla każdego aktu z src/data/prawo.ts (Dz.U. i M.P.) pyta API Sejmu, czy po dacie
// „sprawdzono” wyszedł nowy tekst jednolity, nowelizacja albo akt stracił moc. Niczego nie zmienia: wypisuje listę
// do przeczytania. Uruchamiać co miesiąc i przed każdą rundą (kalendarz w STAN.md).
//
//   npm run akty                 lista zmian po dacie sprawdzenia każdego aktu
//   npm run akty -- --wszystkie  także nowelizacje sprzed daty sprawdzenia (do pełnego przeglądu)
//   npm run akty -- --json       wynik w JSON (dla sesji i skryptów)
//
// Kod wyjścia: 0 bez zmian, 1 są zmiany do przeczytania, 2 nie udało się sprawdzić części aktów.
// Wymaga Node, który uruchamia pliki .ts (wersja z .nvmrc); żadnych danych nie wysyła poza numerem aktu.
import { AKTY } from '../src/data/prawo.ts';

const API = 'https://api.sejm.gov.pl/eli/acts';
const RAZEM = 16;
/** Wpisy celowo stare: narzędzia liczą nimi za miniony rok albo cytują uchylony akt, więc nowszy tekst albo wygaśnięcie to nie usterka. */
const HISTORYCZNE = new Set(['pit2025', 'placa2025', 'okolobudzetowa2025', 'wozkiBhp2002']);
const wszystkie = process.argv.includes('--wszystkie');
const json = process.argv.includes('--json');

/** „https://eli.gov.pl/eli/DU/2026/1245/ogl” → „DU/2026/1245”; inne adresy (UE, gov.pl) pomijamy. */
export function idAktu(adres) {
  return /eli\.gov\.pl\/eli\/((?:DU|MP)\/\d{4}\/\d+)\//.exec(adres)?.[1] ?? null;
}

/** Porównanie „DU/2026/1245” z „DU/2025/277”: rok, potem pozycja. */
export function porownajId(a, b) {
  const [, ra, pa] = a.split('/').map(Number);
  const [, rb, pb] = b.split('/').map(Number);
  return ra - rb || pa - pb;
}

const pamiec = new Map();
function akt(id) {
  if (!pamiec.has(id)) pamiec.set(id, pobierz(id));
  return pamiec.get(id);
}
async function pobierz(id, proba = 1) {
  try {
    const odp = await fetch(`${API}/${id}`, { signal: AbortSignal.timeout(20_000) });
    if (!odp.ok) throw new Error(`HTTP ${odp.status}`);
    return await odp.json();
  } catch (blad) {
    if (proba >= 3) throw blad;
    await new Promise((gotowe) => setTimeout(gotowe, 800 * proba));
    return pobierz(id, proba + 1);
  }
}

const odeslania = (a, nazwa) => a.references?.[nazwa] ?? [];
const opis = async (id) => {
  const a = await akt(id);
  return { id, ogloszono: a.promulgation ?? '', wMocyOd: a.entryIntoForce ?? '', tytul: a.title };
};

async function sprawdz(klucz, wpis) {
  const id = idAktu(wpis.adres);
  const a = await akt(id);
  const idBazy = odeslania(a, 'Tekst jednolity dla aktu')[0]?.id ?? id;
  const baza = await akt(idBazy);
  const uwagi = [];

  const nowszeTeksty = odeslania(baza, 'Inf. o tekście jednolitym')
    .map((t) => t.id)
    .filter((t) => porownajId(t, id) > 0)
    .sort(porownajId);
  if (nowszeTeksty.length) uwagi.push({ rodzaj: 'nowy tekst jednolity', ...(await opis(nowszeTeksty.at(-1))) });

  const zmieniajace = new Map();
  for (const z of [...odeslania(a, 'Nowelizacje po tekście jednolitym'), ...odeslania(baza, 'Akty zmieniające')]) {
    if (z.id === id || porownajId(z.id, id) <= 0) continue;
    zmieniajace.set(z.id, z.date ?? '');
  }
  for (const [z, wMocyOd] of [...zmieniajace].sort((x, y) => porownajId(x[0], y[0]))) {
    const o = await opis(z);
    if (wszystkie || !o.ogloszono || o.ogloszono > wpis.sprawdzono) uwagi.push({ rodzaj: 'nowelizacja', ...o, wMocyOd: wMocyOd || o.wMocyOd });
  }

  // Akt pierwotny z tekstem jednolitym ma status „akt posiada tekst jednolity”; sam tekst jednolity „obowiązujący”
  // albo „wygaśnięcie aktu”, gdy zastąpił go nowszy (to już zgłasza pierwszy warunek).
  const status = (baza.status ?? '').toLowerCase();
  if (/uchylon|nieobowiązując|wygaś|utrata mocy/.test(status)) uwagi.push({ rodzaj: `status: ${baza.status}`, ...(await opis(idBazy)) });
  return { klucz, nazwa: wpis.nazwa, publikator: wpis.publikator, sprawdzono: wpis.sprawdzono, uwagi };
}

async function main() {
  const wpisy = Object.entries(AKTY).filter(([k, w]) => idAktu(w.adres) && (wszystkie || !HISTORYCZNE.has(k)));
  const wyniki = [];
  const bledy = [];
  const kolejka = [...wpisy];
  await Promise.all(
    Array.from({ length: RAZEM }, async () => {
      for (let nastepny = kolejka.shift(); nastepny; nastepny = kolejka.shift()) {
        const [klucz, wpis] = nastepny;
        try {
          wyniki.push(await sprawdz(klucz, wpis));
        } catch (blad) {
          bledy.push({ klucz, publikator: wpis.publikator, blad: String(blad) });
        }
      }
    }),
  );
  const zmiany = wyniki.filter((w) => w.uwagi.length).sort((a, b) => a.klucz.localeCompare(b.klucz));
  if (json) {
    console.log(JSON.stringify({ sprawdzone: wyniki.length, pominiete: Object.keys(AKTY).length - wpisy.length, zmiany, bledy }, null, 2));
  } else {
    for (const z of zmiany) {
      console.log(`\n${z.klucz} (${z.publikator}, sprawdzono ${z.sprawdzono})`);
      for (const u of z.uwagi) console.log(`  ${u.rodzaj}: ${u.id}, ogłoszono ${u.ogloszono || '?'}, w mocy od ${u.wMocyOd || '?'}\n    ${u.tytul.slice(0, 260)}`);
    }
    console.log(`\nAkty sprawdzone: ${wyniki.length}, do przeczytania: ${zmiany.length}, bez odpowiedzi: ${bledy.length}, pominięte (historyczne i spoza Dz.U./M.P.): ${Object.keys(AKTY).length - wpisy.length}`);
    for (const b of bledy) console.log(`  BEZ ODPOWIEDZI ${b.klucz} (${b.publikator}): ${b.blad}`);
  }
  process.exitCode = bledy.length ? 2 : zmiany.length ? 1 : 0;
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
