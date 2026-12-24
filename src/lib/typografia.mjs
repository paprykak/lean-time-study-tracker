// Polska typografia tekstu widocznego na stronie: jednoliterowe słowa (a, i, o, u, w, z) nie zostają na końcu wiersza,
// liczba nie odrywa się od jednostki ani skrót od tego, co po nim („2017 r.”, „47 min”, „12 500 zł”, „art. 14”, „§ 15”, „lp. 12”),
// dzień nie odrywa się od nazwy miesiąca („13 listopada”),
// półpauza nie zaczyna wiersza, a krótki człon przed dywizem („e-commerce”, „50-osobowy”) nie zostaje sam.
// Tylko w treści strony: <title>, opisy i dane strukturalne zostają bez twardych spacji.

export const NBSP = ' ';
/** Klasa elementu, który nie łamie się w środku (src/styles/global.css). */
export const NIEROZDZIELNIE = 'nierozdzielnie';

// Bez wyrażeń „(?<=” i „(?<!”: ten plik ładują skrypty wszystkich narzędzi, a Safari starsze niż 16.4 (iPhone 6s, 7, 8 bez
// nowszego systemu) odrzuca cały plik z takim wyrażeniem i żaden kalkulator nie działa. Znak przed dopasowaniem sprawdza
// funkcja `po` albo pierwsza grupa. Pilnuje tego src/lib/stare-telefony.test.ts.
const ODSTEP = '[ \\t\\n\\u00A0]+';
const PRZED_LITERA = /[\s(„"'‚]/;
const PRZED_SKROTEM = /[\s(„]/;
/** Zamiana tylko tam, gdzie dopasowanie stoi na początku tekstu albo po znaku pasującym do `przed`. */
const po = (przed) => (calosc, slowo, miejsce, tekst) => (miejsce === 0 || przed.test(tekst[miejsce - 1]) ? `${slowo}${NBSP}` : calosc);
const JEDNOLITEROWE = new RegExp(`([aiouwzAIOUWZ])${ODSTEP}(?=\\S)`, 'g');
const JEDNOLITEROWE_NA_KONCU = new RegExp(`([aiouwzAIOUWZ])${ODSTEP}$`);
const SKROTY = new RegExp(`(np\\.|tzw\\.|m\\.in\\.|[Ll]p\\.|nr|art\\.|ust\\.|pkt|poz\\.|prof\\.|dr|mgr|inż\\.|§)${ODSTEP}(?=\\S)`, 'g');
const TYSIACE = /[ \u00A0](?=\d{3}(?!\d))/g;
/** Liczba, po której może stać kolejna grupa trzech cyfr: „12”, „12 500”, ale nie „1234” ani „0,12”. */
const GRUPA_CYFR = /(?:^|[^\d.,])\d{1,3}(?:[ \u00A0]\d{3})*$/;
const JEDNOSTKI = new RegExp(
  `(\\d)${ODSTEP}(?=(?:r\\.|zł|gr|min|godz\\.|h|s|kg|t|m|mm|cm|km|m²|m³|°C|V|kV|dB|Hz|lx|%|‰|proc\\.|tys\\.|mln|mld|szt\\.|pkt|osób|osoby|dni|dzień|dnia|lat|lata|rok|roku|tydzień|tygodnia|miesiąc|miesiąca|zmian|palet|tygodni|tygodnie|miesięcy|miesiące|godzin|godziny|sztuk|sztuki|okresów|okresy|EUR|USD|PLN)(?![\\p{L}]))`,
  'gu',
);
/** Sygnatura orzeczenia („II PK 340/12”, „III CZP 8/03”) nie łamie się w środku. */
const SYGNATURA = /(^|[^\p{L}\p{N}])(I{1,3}|IV|VI{0,3}|IX|X)[ \t\n\u00A0]+([A-Z][A-Za-z]{0,5})[ \t\n\u00A0]+(?=\d{1,5}\/\d{2}(?!\d))/gu;
/** Dzień miesiąca z nazwą miesiąca: „13 listopada”, „1 stycznia 2027 r.”. */
const DZIEN_MIESIACA = new RegExp(
  `(^|[^\\d.,])(\\d{1,2})${ODSTEP}(?=(?:stycznia|lutego|marca|kwietnia|maja|czerwca|lipca|sierpnia|września|października|listopada|grudnia)(?![\\p{L}]))`,
  'gu',
);
const PAUZA = new RegExp(`${ODSTEP}(?=[–—](?:\\s|$))`, 'g');
/** Krótki człon (1–2 znaki) z dywizem i resztą słowa: „e-commerce”, „50-osobowym”. Grupa 1: znak przed słowem, 2: słowo. */
const DYWIZ = /(^|[^\p{L}\p{N}-])([\p{L}\p{N}]{1,2}-[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*)/gu;

/**
 * Twarde spacje w tekście (bez HTML). `ciagDalszy`: po tym tekście stoi jeszcze inny węzeł (np. link), więc
 * jednoliterowe słowo na końcu też wiąże się z tym, co dalej.
 * @param {string} tekst
 * @param {{ ciagDalszy?: boolean }} [opcje]
 */
export function typografia(tekst, { ciagDalszy = false } = {}) {
  let t = tekst
    .replace(JEDNOLITEROWE, po(PRZED_LITERA))
    .replace(SKROTY, po(PRZED_SKROTEM))
    .replace(TYSIACE, (odstep, miejsce, s) => (GRUPA_CYFR.test(s.slice(0, miejsce)) ? NBSP : odstep))
    .replace(JEDNOSTKI, `$1${NBSP}`)
    .replace(DZIEN_MIESIACA, `$1$2${NBSP}`)
    .replace(SYGNATURA, `$1$2${NBSP}$3${NBSP}`)
    .replace(PAUZA, NBSP);
  // Dwa jednoliterowe słowa z rzędu („a w Faraone”): drugi przebieg łapie to, co pierwszy pominął.
  t = t.replace(JEDNOLITEROWE, po(PRZED_LITERA));
  if (ciagDalszy) t = t.replace(JEDNOLITEROWE_NA_KONCU, po(PRZED_LITERA));
  return t;
}

const ENCJE = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const ucieczka = (t) => t.replace(/[&<>"']/g, (z) => ENCJE[z]);

/**
 * Tekst do wstawienia jako HTML (komponent Tekst.astro): kodowanie znaków, twarde spacje i krótkie człony z dywizem
 * w elemencie, który się nie łamie.
 * @param {string} tekst
 */
export function typografiaHtml(tekst) {
  return ucieczka(typografia(tekst)).replace(DYWIZ, (_, przed, slowo) => `${przed}<span class="${NIEROZDZIELNIE}">${slowo}</span>`);
}

/**
 * Części tekstu dla drzewa HTML (wtyczka Markdowna): tekst z twardymi spacjami, a krótkie człony z dywizem jako
 * osobne elementy, które się nie łamią.
 * @param {string} tekst
 * @param {{ ciagDalszy?: boolean }} [opcje]
 * @returns {({ type: 'text', value: string } | { type: 'element', tagName: 'span', properties: { className: string[] }, children: { type: 'text', value: string }[] })[]}
 */
export function czesciTypografii(tekst, opcje) {
  const t = typografia(tekst, opcje);
  const czesci = [];
  let ostatni = 0;
  for (const m of t.matchAll(DYWIZ)) {
    const poczatek = m.index + m[1].length;
    if (poczatek > ostatni) czesci.push({ type: 'text', value: t.slice(ostatni, poczatek) });
    czesci.push({ type: 'element', tagName: 'span', properties: { className: [NIEROZDZIELNIE] }, children: [{ type: 'text', value: m[2] }] });
    ostatni = m.index + m[0].length;
  }
  if (ostatni < t.length || !czesci.length) czesci.push({ type: 'text', value: t.slice(ostatni) });
  return czesci;
}

/**
 * Polska typografia w gotowym HTML (strony pisane w .astro, np. wyjaśnienia pod narzędziami): twarde spacje tylko
 * w tekście między znacznikami, bez zmian w znacznikach, atrybutach, skryptach i stylach. Tekst przed znacznikiem
 * traktujemy jak ciąg dalszy („w <a>…”), żeby jednoliterowe słowo nie zostało samo na końcu wiersza.
 * @param {string} html
 */
export function typografiaWHtml(html) {
  const czesci = html.split(/(<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>)/);
  return czesci.map((c, i) => (i % 2 === 1 || !c ? c : typografia(c, { ciagDalszy: i < czesci.length - 1 }))).join('');
}
