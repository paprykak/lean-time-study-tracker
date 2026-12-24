// Czy można odmówić nadgodzin: kiedy pracodawca może polecić pracę w godzinach nadliczbowych, kogo nie wolno w nich
// zatrudniać, limit roczny i odpoczynek dobowy.
//
// Przepisy (teksty z API Sejmu, kopie w .cache/narzedzia/prawo/):
// - Kodeks pracy (t.j. Dz.U. 2026 poz. 1245, stan na 27.08.2026 r.; t.j. uwzględnia zmianę Dz.U. 2026 poz. 1046,
//   która dotyczy art. 18³ᵃ i nast., nie tych przepisów):
//   art. 100 § 1: polecenia przełożonych dotyczące pracy wykonuje się, jeżeli nie są sprzeczne z prawem lub umową;
//   art. 151 § 1: nadgodziny dopuszczalne w razie (1) akcji ratowniczej albo usunięcia awarii, (2) szczególnych potrzeb
//     pracodawcy; § 2: pkt 2 nie stosuje się na stanowiskach z przekroczeniem NDS albo NDN; § 3: z powodu pkt 2 najwyżej
//     150 godzin w roku kalendarzowym; § 4: układ zbiorowy, regulamin pracy albo umowa mogą ustalić inną liczbę;
//   art. 132 § 1: co najmniej 11 godzin nieprzerwanego odpoczynku w każdej dobie; § 2 pkt 2: nie dotyczy akcji ratowniczej
//     i usuwania awarii (§ 2 pkt 1: pracowników zarządzających zakładem); § 3: wtedy równoważny odpoczynek w okresie
//     rozliczeniowym; art. 128 § 3 pkt 1: doba = 24 godziny od rozpoczęcia pracy według rozkładu;
//   art. 133: 35 godzin odpoczynku w tygodniu; art. 131 § 1: przeciętnie najwyżej 48 godzin tygodniowo z nadgodzinami;
//   art. 178 § 1: pracownicy w ciąży nie wolno zatrudniać w nadgodzinach (bez wyjątku na zgodę); § 2: pracownika
//     wychowującego dziecko do ukończenia 8 roku życia nie wolno bez jego zgody;
//   art. 203 § 1: młodocianego nie wolno zatrudniać w nadgodzinach;
//   art. 151¹–151²: dodatek albo czas wolny; art. 151⁴: kadra zarządzająca i kierownicy (poza zakresem narzędzia).
// - ustawa o rehabilitacji (t.j. Dz.U. 2026 poz. 884): art. 15 ust. 3: osoba niepełnosprawna nie może być zatrudniona
//   w godzinach nadliczbowych; art. 16 ust. 1: nie dotyczy zatrudnionych przy pilnowaniu i gdy, na wniosek osoby
//   zatrudnionej, lekarz przeprowadzający badania profilaktyczne (a w razie jego braku lekarz sprawujący opiekę) wyrazi zgodę.
//
// Interpretacje (opisane w „Jak liczymy” na stronie):
// - nadgodziny dobowe dziś = koniec pracy − koniec zmiany według grafiku, a przy zmianie krótszej niż norma dobowa
//   (8 h; 7 h przy art. 15 ust. 2 ustawy o rehabilitacji; 6 h u młodocianych do 16 lat) liczone od końca normy: godziny
//   wcześniejsze są nadgodzinami tylko przy przekroczeniu normy tygodniowej (art. 129 § 1, art. 151 § 1), której nie znamy;
// - zmiana ponad 12 h: odpoczynek tak długi jak przepracowany czas (art. 136 § 2, art. 137) zamiast 11 godzin;
// - odpoczynek dobowy liczymy w dobie zaczynającej się o godzinie rozpoczęcia dzisiejszej zmiany: od końca pracy do końca
//   tej doby albo do początku następnej zmiany, jeśli zaczyna się wcześniej; wynik musi mieć co najmniej 11 godzin, więc
//   najpóźniejszy koniec pracy = min(start + 13 h, następna zmiana − 11 h);
// - „następna zmiana jutro” to zmiana w dniu kalendarzowym po dniu, w którym zaczęła się dzisiejsza;
// - limit roczny dotyczy tylko nadgodzin z powodu szczególnych potrzeb; godziny w roku wpisuje użytkownik;
// - czy potrzeby są „szczególne”, przepis nie definiuje: narzędzie tego nie ocenia;
// - zgoda z art. 178 § 2 i zgoda lekarza z art. 16 ust. 1 pkt 2 to fakty, które podaje użytkownik.

export const LIMIT_ROCZNY = 150;
export const ODPOCZYNEK_MIN = 11 * 60;
export const DOBA_MIN = 24 * 60;
/** Norma dobowa (art. 129 § 1); także najdłuższa dopuszczalna zmiana osób z art. 148 (ciąża, NDS/NDN), z art. 15 ust. 1 ustawy o rehabilitacji i młodocianych (art. 202 § 2). */
export const NORMA_MIN = 8 * 60;
/** Najdłuższa zmiana poza dozorem, pilnowaniem, strażami i ratownictwem (art. 135 § 1, 138, 143, 144). */
export const PONAD12_MIN = 12 * 60;

export type Powod = 'potrzeby' | 'awaria';

export interface DaneNadgodzin {
  powod: Powod;
  ciaza: boolean;
  dziecko8: boolean;
  zgodaDziecko: boolean;
  mlodociany: boolean;
  niepelnosprawny: boolean;
  zgodaLekarza: boolean;
  pilnowanie: boolean;
  nds: boolean;
  /** „6:00” */
  start: string;
  /** koniec zmiany według grafiku */
  koniecZmiany: string;
  /** do której pracodawca chce, żeby praca trwała */
  koniecPracy: string;
  /** początek zmiany w dniu następnym; pusty = dzień wolny */
  nastepna: string;
  /** nadgodziny z powodu szczególnych potrzeb przepracowane wcześniej w tym roku (godziny) */
  wRoku: number;
  limit: number;
}

export type Werdykt = 'zakaz' | 'za-dlugo' | 'zgoda' | 'zalezy' | 'obowiazek' | 'brak';

/** „6:00”, „06:00” → minuty od północy; null przy błędzie. */
export function minuty(godzina: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(godzina.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  return h <= 23 && min <= 59 ? h * 60 + min : null;
}

/** Minuty od północy dnia rozpoczęcia zmiany → „19:00” albo „1:30 następnego dnia”. */
export function godzina(min: number): string {
  const dzien = Math.floor(min / DOBA_MIN);
  const w = ((min % DOBA_MIN) + DOBA_MIN) % DOBA_MIN;
  const t = `${Math.floor(w / 60)}:${String(w % 60).padStart(2, '0')}`;
  return dzien === 0 ? t : dzien === 1 ? `${t} następnego dnia` : `${t} (${dzien} dni później)`;
}

/** 150 → „150 h”, 2,5 → „2,5 h”, minuty 150 → „2 h 30 min”. */
export const czasMin = (min: number) => {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? (h ? `${h} h ${m} min` : `${m} min`) : `${h} h`;
};
const liczba = (x: number) => (Math.round(x * 100) / 100).toLocaleString('pl-PL', { maximumFractionDigits: 2 });

export interface CzasDnia {
  start: number;
  koniecZmiany: number;
  koniecPracy: number;
  nastepna: number | null;
  nadgodzinyMin: number;
  /** odpoczynek po końcu pracy (minuty): w dobie, a przy zmianie ponad 12 h do następnej zmiany (null: wolne) */
  odpoczynek: number | null;
  /** ile odpoczynku trzeba: 11 h, a przy zmianie ponad 12 h tyle, ile trwała praca (art. 136 § 2, art. 137) */
  potrzebny: number;
  /** najpóźniejszy koniec pracy z tym odpoczynkiem; null: zmiana ponad 12 h, a następnego dnia wolne */
  najpozniej: number | null;
}

export type BladCzasu = 'godziny' | 'kolejnosc' | 'nastepna';
export const KOMUNIKATY: Record<BladCzasu | 'liczby', string> = {
  godziny: 'Wpisz godziny w postaci 6:00.',
  kolejnosc: 'Koniec pracy nie może być wcześniej niż koniec zmiany.',
  nastepna: 'Następna zmiana zaczyna się, zanim skończysz pracę.',
  liczby: 'Wpisz liczbę godzin, na przykład 40 albo 12,5.',
};

/** Czasy w minutach od północy dnia, w którym zaczęła się zmiana. */
export function czasDnia(d: Pick<DaneNadgodzin, 'start' | 'koniecZmiany' | 'koniecPracy' | 'nastepna'>): CzasDnia | { blad: BladCzasu } {
  const s = minuty(d.start);
  const k0 = minuty(d.koniecZmiany);
  const e0 = minuty(d.koniecPracy);
  const n0 = d.nastepna.trim() ? minuty(d.nastepna) : null;
  if (s === null || k0 === null || e0 === null || (d.nastepna.trim() && n0 === null)) return { blad: 'godziny' };
  const k = k0 <= s ? k0 + DOBA_MIN : k0;
  // Koniec pracy przed startem według zegara to już następny dzień; równy startowi to pełna doba (najwyżej 24 h).
  const e = e0 <= s ? e0 + DOBA_MIN : e0;
  if (e < k) return { blad: 'kolejnosc' };
  const n = n0 === null ? null : n0 + DOBA_MIN;
  if (n !== null && n < e) return { blad: 'nastepna' };
  if (k - s > PONAD12_MIN) {
    // Art. 132 § 1 zastrzega art. 136 § 2 i 137: po pracy odpoczynek co najmniej tak długi jak praca, e − s ≤ n − e.
    return {
      start: s,
      koniecZmiany: k,
      koniecPracy: e,
      nastepna: n,
      nadgodzinyMin: e - k,
      odpoczynek: n === null ? null : n - e,
      potrzebny: e - s,
      najpozniej: n === null ? null : Math.floor((s + n) / 2),
    };
  }
  const koniecDoby = s + DOBA_MIN;
  const granica = n === null ? koniecDoby : Math.min(koniecDoby, n);
  return {
    start: s,
    koniecZmiany: k,
    koniecPracy: e,
    nastepna: n,
    nadgodzinyMin: e - k,
    odpoczynek: granica - e,
    potrzebny: ODPOCZYNEK_MIN,
    najpozniej: granica - ODPOCZYNEK_MIN,
  };
}

/** „40”, „12,5”, „12.5” → liczba ≥ 0; null przy błędzie. */
export function wczytajGodziny(tekst: string): number | null {
  const t = tekst.trim().replace(',', '.');
  if (!t) return 0;
  if (!/^\d{1,4}(\.\d{1,2})?$/.test(t)) return null;
  return Number(t);
}

export interface OpisNadgodzin {
  werdykt: Werdykt;
  naglowek: string;
  powody: string[];
  dzis: string;
  najpozniej: string;
  limit: string;
  uwagi: string[];
}

const ZGODA_DZIECKO =
  'Gdy wychowujesz dziecko, które nie ma jeszcze 8 lat, pracodawca nie może zatrudniać Cię w nadgodzinach bez Twojej zgody (art. 178 § 2 Kodeksu pracy). Możesz się nie zgodzić. Gdy oboje rodzice albo opiekunowie dziecka pracują, z tej ochrony może korzystać jedno z nich (art. 189¹).';

const NAGLOWKI: Record<Werdykt, string> = {
  zakaz: 'Nie wolno: możesz odmówić',
  'za-dlugo': 'Nie tak długo',
  zgoda: 'Tylko za Twoją zgodą',
  zalezy: 'Zależy od normy tygodniowej',
  obowiazek: 'Co do zasady musisz zostać',
  brak: 'To nie są nadgodziny',
};

/**
 * Najniższa norma dobowa, która może obowiązywać: młodociani do 16 lat 6 h (art. 202 § 1), znaczny i umiarkowany stopień
 * niepełnosprawności 7 h (art. 15 ust. 2 ustawy o rehabilitacji), inaczej 8 h (art. 129 § 1). Wieku i stopnia formularz
 * nie zna, więc przyjmujemy normę niższą (wariant bezpieczny) i piszemy o tym w uwadze.
 */
export function normaDobowa(d: Pick<DaneNadgodzin, 'mlodociany' | 'niepelnosprawny' | 'zgodaLekarza' | 'pilnowanie'>): number {
  if (d.mlodociany) return 6 * 60;
  return d.niepelnosprawny && !d.zgodaLekarza && !d.pilnowanie ? 7 * 60 : NORMA_MIN;
}

/** Teksty wyniku dla strony i skryptu. */
export function opisNadgodzin(d: DaneNadgodzin, c: CzasDnia): OpisNadgodzin {
  const powody: string[] = [];
  const uwagi: string[] = [];
  const awaria = d.powod === 'awaria';
  // Do normy dobowej praca po krótszej zmianie nie jest nadgodzinami dobowymi (art. 151 § 1), tylko może przekroczyć normę tygodniową.
  const norma = normaDobowa(d);
  const prog = Math.max(c.koniecZmiany, c.start + norma);
  const dobowe = Math.max(0, c.koniecPracy - prog);
  const doNormy = c.nadgodzinyMin - dobowe;
  const godzinyDzis = dobowe / 60;
  const dlugaZmiana = c.koniecZmiany - c.start > PONAD12_MIN;
  const zaMalo = c.odpoczynek !== null && c.odpoczynek < c.potrzebny;
  let werdykt: Werdykt = 'obowiazek';

  // Zakazy bez wyjątku na powód.
  if (d.ciaza) powody.push('W ciąży nie wolno pracować w godzinach nadliczbowych, także przy awarii i nawet za zgodą (art. 178 § 1 Kodeksu pracy).');
  if (d.mlodociany) powody.push('Osoby młodocianej (poniżej 18 lat) nie wolno zatrudniać w godzinach nadliczbowych (art. 203 § 1 Kodeksu pracy).');
  if (d.niepelnosprawny && !d.zgodaLekarza && !d.pilnowanie) {
    powody.push('Osoba z niepełnosprawnością nie może pracować w godzinach nadliczbowych (art. 15 ust. 3 ustawy o rehabilitacji), chyba że pracuje przy pilnowaniu albo lekarz przeprowadzający badania profilaktyczne na jej wniosek wyraził na to zgodę (art. 16 ust. 1).');
  }
  if (!awaria && d.nds) {
    powody.push('Na stanowisku z przekroczonymi najwyższymi dopuszczalnymi stężeniami albo natężeniami czynników szkodliwych nadgodziny z powodu szczególnych potrzeb pracodawcy są niedopuszczalne (art. 151 § 2 Kodeksu pracy).');
  }
  const zakazany = powody.length > 0;
  if (powody.length && c.nadgodzinyMin === 0) {
    // Bez nadgodzin dziś nie ma czego odmawiać; zakaz zostaje jako uwaga na przyszłość.
    uwagi.push(...powody.map((p) => `Gdyby praca trwała dłużej: ${p.charAt(0).toLowerCase()}${p.slice(1)}`));
    powody.length = 0;
  } else if (powody.length) werdykt = dobowe > 0 ? 'zakaz' : 'zalezy';

  const zostalo = Math.max(0, d.limit - d.wRoku);
  if (!awaria && werdykt !== 'zakaz' && c.nadgodzinyMin > 0) {
    if (!zakazany && dobowe === 0 && zostalo === 0) {
      werdykt = 'zalezy';
      powody.push(`Limit nadgodzin z powodu szczególnych potrzeb to ${liczba(d.limit)} h w roku kalendarzowym (art. 151 § 3–4 Kodeksu pracy) i jest już wykorzystany.`);
    } else if (dobowe > 0 && d.wRoku + godzinyDzis > d.limit + 1e-9) {
      werdykt = 'za-dlugo';
      powody.push(
        zostalo > 0
          ? `Limit nadgodzin z powodu szczególnych potrzeb to ${liczba(d.limit)} h w roku kalendarzowym (art. 151 § 3–4 Kodeksu pracy). Zostało ${liczba(zostalo)} h, a dziś byłoby ${czasMin(dobowe)}.`
          : `Limit nadgodzin z powodu szczególnych potrzeb to ${liczba(d.limit)} h w roku kalendarzowym (art. 151 § 3–4 Kodeksu pracy) i jest już wykorzystany.`,
      );
    }
    if (zaMalo) {
      werdykt = 'za-dlugo';
      powody.push(
        dlugaZmiana
          ? `Po zmianie dłuższej niż 12 godzin należy się bezpośrednio odpoczynek co najmniej tak długi jak przepracowany czas (art. 136 § 2 i art. 137 Kodeksu pracy): po ${czasMin(c.potrzebny)} pracy zostałoby ${czasMin(c.odpoczynek!)}. ${c.najpozniej! >= c.koniecZmiany ? `Najpóźniej możesz skończyć o ${godzina(c.najpozniej!)}.` : 'Nie zostaje go nawet po zmianie z grafiku. Nadgodzin dziś być nie może.'}`
          : c.najpozniej! >= c.koniecZmiany
          ? `Po pracy musi zostać 11 godzin nieprzerwanego odpoczynku w dobie (art. 132 § 1 Kodeksu pracy), a zostałoby ${czasMin(c.odpoczynek!)}. Najpóźniej możesz skończyć o ${godzina(c.najpozniej!)}.`
          : `Po pracy musi zostać 11 godzin nieprzerwanego odpoczynku w dobie (art. 132 § 1 Kodeksu pracy), a nie zostaje ich nawet po zmianie z grafiku. Nadgodzin dziś być nie może.`,
      );
    }
  }
  if (werdykt === 'za-dlugo' && d.dziecko8 && !d.zgodaDziecko) powody.push(ZGODA_DZIECKO);
  if (werdykt === 'obowiazek' && c.nadgodzinyMin === 0) werdykt = 'brak';
  if (werdykt === 'obowiazek' && d.dziecko8 && !d.zgodaDziecko) {
    werdykt = dobowe > 0 ? 'zgoda' : 'zalezy';
    powody.push(ZGODA_DZIECKO);
  }
  if (werdykt === 'zalezy') {
    powody.unshift(
      `Praca do ${godzina(prog)} mieści się w normie dobowej ${norma / 60} godzin, więc sama nie jest nadgodzinami dobowymi. Jest nadgodzinami, gdy przekracza normę tygodniową: przeciętnie ${norma === 7 * 60 ? 35 : 40} godzin w okresie rozliczeniowym (${norma === 7 * 60 ? 'art. 15 ust. 2 ustawy o rehabilitacji i art. 151 § 1 Kodeksu pracy' : 'art. 129 § 1 i art. 151 § 1 Kodeksu pracy'}). Tak bywa przy pełnym etacie, gdy grafik wypełnia cały wymiar, a dodatkowych godzin nie zrównoważy czas wolny w tym samym okresie. Wtedy obowiązuje to ograniczenie:`,
    );
  }
  if (werdykt === 'obowiazek') {
    powody.push(
      awaria
        ? 'Przy akcji ratowniczej albo usuwaniu awarii nadgodziny są dopuszczalne (art. 151 § 1 pkt 1 Kodeksu pracy), bez rocznego limitu. Polecenie zgodne z przepisami i umową trzeba wykonać (art. 100 § 1).'
        : 'Nadgodziny są dopuszczalne przy szczególnych potrzebach pracodawcy (art. 151 § 1 pkt 2 Kodeksu pracy), w granicach limitu i odpoczynku. Polecenie zgodne z przepisami i umową trzeba wykonać (art. 100 § 1). Przepis nie definiuje „szczególnych potrzeb”; w sporze ocenia to sąd.',
    );
  }
  if (werdykt === 'brak') powody.push('Praca kończy się z końcem zmiany według grafiku. Jeśli grafik mieści się w normach Twojego systemu czasu pracy, nie ma godzin nadliczbowych (art. 151 § 1 Kodeksu pracy).');

  if (awaria && !dlugaZmiana && zaMalo && werdykt !== 'zakaz') {
    uwagi.push(`Przy akcji ratowniczej albo awarii 11 godzin odpoczynku nie obowiązuje (zostałoby ${czasMin(c.odpoczynek!)}), ale należy się równoważny odpoczynek w okresie rozliczeniowym (art. 132 § 2 pkt 2 i § 3).`);
  }
  if (c.nastepna !== null && c.nastepna < c.start + DOBA_MIN) {
    uwagi.push(
      werdykt === 'brak'
        ? 'Dziś nadgodzin nie ma, ale następna zmiana zaczyna się wcześniej niż dzisiejsza, więc jej początek wypada w tej samej dobie: poza ruchomym rozkładem to nadgodziny (art. 151 § 1 i art. 140¹ Kodeksu pracy).'
        : 'Następna zmiana zaczyna się wcześniej niż dzisiejsza, więc jej początek wypada w tej samej dobie: poza ruchomym rozkładem to też nadgodziny (art. 151 § 1 i art. 140¹ Kodeksu pracy).',
    );
  }
  if (dlugaZmiana && !(zaMalo && werdykt === 'za-dlugo')) {
    uwagi.push(`Po zmianie dłuższej niż 12 godzin zamiast 11 godzin należy się bezpośrednio odpoczynek co najmniej tak długi jak przepracowany czas, tu ${czasMin(c.potrzebny)} (art. 136 § 2 i art. 137 Kodeksu pracy).${awaria ? ' Wyjątek dla awarii z art. 132 § 2 dotyczy 11 godzin; o tym odpoczynku nie wspomina.' : ''}`);
  }
  if (dlugaZmiana) uwagi.push('Zmiana dłuższa niż 12 godzin jest dopuszczalna tylko przy pracach z art. 136 (dozór urządzeń, pogotowie do pracy: do 16 h) i art. 137 (pilnowanie mienia, ochrona osób, zakładowe straże i służby ratownicze: do 24 h).');
  else if (d.pilnowanie && c.koniecZmiany - c.start > NORMA_MIN) {
    uwagi.push('Jeśli pracujesz w systemie z art. 137 Kodeksu pracy (pilnowanie, ochrona), po zmianie dłuższej niż 8 godzin należy się odpoczynek co najmniej tak długi jak przepracowany czas (art. 136 § 2), czyli może trzeba skończyć wcześniej, niż wynika z 11 godzin.');
  }
  // Zmiana ponad 8 h u osób, których czas pracy nie może przekraczać 8 h, już sama jest za długa.
  const maks8: string[] = [];
  if (d.ciaza) maks8.push('w ciąży (art. 148 pkt 2 Kodeksu pracy)');
  if (d.nds) maks8.push('na stanowisku z przekroczonymi normami czynników szkodliwych (art. 148 pkt 1 Kodeksu pracy)');
  if (d.mlodociany) maks8.push('przed ukończeniem 18 lat (art. 202 Kodeksu pracy)');
  if (d.niepelnosprawny && !d.zgodaLekarza && !d.pilnowanie) maks8.push('przy niepełnosprawności (art. 15 ust. 1–2 ustawy o rehabilitacji)');
  const ponad8 = c.koniecZmiany - c.start > NORMA_MIN;
  if (ponad8 && maks8.length) uwagi.push(`Już zmiana z grafiku jest za długa: czas pracy nie może przekraczać 8 godzin na dobę ${maks8.join(', ')}.`);
  if (ponad8 && d.dziecko8 && !d.zgodaDziecko) uwagi.push('Gdy opiekujesz się dzieckiem, które nie ma jeszcze 4 lat, bez Twojej zgody także zmiana z grafiku nie może być dłuższa niż 8 godzin (art. 148 pkt 3 Kodeksu pracy).');
  const krotsza = c.koniecZmiany - c.start < NORMA_MIN;
  if (c.nadgodzinyMin > 0 && norma === 6 * 60) uwagi.push(`Norma dobowa osoby młodocianej to 6 godzin do 16 lat, a potem 8 godzin, razem z obowiązkową nauką (art. 202 § 1–3 Kodeksu pracy).${krotsza ? ' Liczymy według 6 godzin.' : ''}`);
  if (c.nadgodzinyMin > 0 && norma === 7 * 60) uwagi.push(`Przy znacznym albo umiarkowanym stopniu niepełnosprawności norma to 7 godzin na dobę i 35 tygodniowo, a przy lekkim 8 i 40 (art. 15 ust. 1–2 ustawy o rehabilitacji).${krotsza ? ' Liczymy według 7 godzin.' : ''}`);
  if (doNormy > 0 && dobowe > 0) {
    uwagi.push(`Od końca zmiany do ${godzina(prog)} praca mieści się w normie dobowej, więc nadgodziny liczymy od ${godzina(prog)}. Wcześniejsze godziny też nimi są, jeśli przekraczają normę tygodniową (art. 151 § 1 Kodeksu pracy).`);
  } else if (doNormy > 0 && werdykt !== 'zalezy') {
    uwagi.push(`Praca do ${godzina(prog)} mieści się w normie dobowej, więc nadgodzinami jest tylko wtedy, gdy przekracza normę tygodniową (art. 129 § 1 i art. 151 § 1 Kodeksu pracy).`);
  }
  if (werdykt !== 'zakaz' && werdykt !== 'brak' && werdykt !== 'zalezy') uwagi.push('Za nadgodziny należy się dodatek 50% albo 100% albo czas wolny (art. 151¹–151² Kodeksu pracy).');

  // Najpóźniejszy koniec z samego limitu: koniec zmiany plus godziny, które zostały (w pełnych minutach w dół).
  const zLimitu = prog + Math.floor(zostalo * 60 + 1e-9);
  const n = c.najpozniej;
  const przepisOdpoczynku = dlugaZmiana ? 'odpoczynek tak długi jak praca' : '11 h odpoczynku';
  // Zakaz: granicą jest koniec zmiany, a przy zmianie dłuższej niż 8 h koniec ósmej godziny.
  const granicaZakazu = Math.min(prog, c.start + NORMA_MIN);
  const najpozniejZakaz =
    ponad8 && maks8.length
      ? `${godzina(granicaZakazu)}: Twój czas pracy nie może przekroczyć 8 h na dobę`
      : prog > c.koniecZmiany
        ? `${godzina(prog)}, koniec normy dobowej: nadgodzin nie wolno`
        : `${godzina(c.koniecZmiany)}, koniec zmiany: nadgodzin nie wolno`;
  return {
    werdykt,
    naglowek: werdykt === 'za-dlugo' && zostalo === 0 && !zaMalo ? 'Nadgodzin z tego powodu już nie' : NAGLOWKI[werdykt],
    powody,
    dzis: dobowe
      ? `${czasMin(dobowe)}, do ${godzina(c.koniecPracy)}`
      : doNormy
        ? `dobowych brak; ${czasMin(doNormy)} po zmianie mieści się w normie dobowej`
        : 'brak',
    najpozniej: zakazany || (ponad8 && maks8.length && !(awaria && d.nds))
      ? najpozniejZakaz
      : n === null
      ? awaria || zLimitu >= c.start + DOBA_MIN
        ? `bez godziny: potem należy się ${przepisOdpoczynku}`
        : zostalo > 0
          ? `${godzina(zLimitu)} (limit roczny); potem należy się ${przepisOdpoczynku}`
          : `${godzina(c.koniecZmiany)}, koniec zmiany: limit roczny wykorzystany`
      : awaria
      ? dlugaZmiana
        ? `bez godziny: potem należy się ${przepisOdpoczynku}`
        : n >= c.koniecZmiany
        ? `${godzina(n)} przy zwykłej pracy; przy awarii bez tej granicy`
        : 'przy zwykłej pracy nadgodzin dziś być nie może; przy awarii bez tej granicy'
      : n < c.koniecZmiany
        ? `nadgodziny dziś naruszyłyby ${dlugaZmiana ? 'odpoczynek z art. 136 § 2' : '11 h odpoczynku'}`
        : zostalo <= 0 && prog <= n
          ? `${godzina(prog)}, ${prog > c.koniecZmiany ? 'koniec normy dobowej' : 'koniec zmiany'}: limit roczny wykorzystany`
          : zLimitu < n
            ? `${godzina(zLimitu)} (limit roczny; odpoczynek pozwalałby do ${godzina(n)})`
            : `${godzina(n)} (${przepisOdpoczynku}${c.nastepna !== null && c.nastepna < c.start + DOBA_MIN ? ' przed następną zmianą' : dlugaZmiana ? '' : ' w dobie'})`,
    limit: awaria
      ? 'nie dotyczy akcji ratowniczej ani awarii'
      : `zostało ${liczba(zostalo)} z ${liczba(d.limit)} h w tym roku${dobowe && !zakazany ? `, po dzisiejszych ${liczba(Math.max(0, zostalo - godzinyDzis))} h` : ''}`,
    uwagi,
  };
}

