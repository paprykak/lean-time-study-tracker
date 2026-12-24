// Ekran kalendarza brygadowego: formularz → stan → kalendarz, link, kod QR, plik .ics i kartka do druku.
// Jeden stan (Stan z brygady.ts) jest zapisany w adresie po „#”; ekran zawsze rysujemy ze stanu, więc zakładka,
// „Wstecz”, link od brygady i kod QR pokazują to samo. Wszystkie teksty wstawiamy przez textContent.
import {
  GRUPY, NAZWY, PIERWSZA_MAKS, ROK_DO, ROK_OD, cyklAWymiar, domyslnyRok, dzienCyklu, godzinyZmiany, kodDnia, kodZCyklu, kodyDoWyboru, najblizszeWolne, nazwyBrygad, oczyscNazwe, odczytajStan,
  opisPozycji, podsumujMiesiac, podsumujRok, pozycjeDnia, pracuje, startBrygady, startZPozycji, swietaOsoby, swieto, systemZId, wlasnySystem, zapiszStan, zegar,
  type Dlugosc, type Grupa, type KodDnia, type Osoba, type Stan, type System,
} from '../../lib/narzedzia/brygady';
import { plikZmian } from '../../lib/narzedzia/brygady-ics';
import { dniWMiesiacu, minuty, nazwaMiesiaca } from '../../lib/narzedzia/czas-pracy';
import { liczPoPowrocie, pokazBlad } from '../../lib/narzedzia/formularz';
import { liczba } from '../../lib/narzedzia/format';
import { dniMiedzy, dodajDni, dzisWPolsce, poprawnaData } from '../../lib/narzedzia/terminy';
import { odmiana } from '../../lib/redakcja';
import { typografia } from '../../lib/typografia.mjs';

const DNI = ['niedziela', 'poniedziałek', 'wtorek', 'środa', 'czwartek', 'piątek', 'sobota'];
const DNI_KROTKO = ['nd', 'pn', 'wt', 'śr', 'cz', 'pt', 'so'];
const MIESIACE = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];
const dt = (d: string) => new Date(`${d}T00:00:00Z`).getUTCDay();
const nr = (d: string) => Number(d.slice(8));
/** „czwartek 24 grudnia”. */
const dzienSlownie = (d: string) => `${DNI[dt(d)]} ${nr(d)} ${MIESIACE[Number(d.slice(5, 7)) - 1]}`;
const wielka = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const data = (rok: number, m: number, d: number) => `${rok}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, opcje: { klasa?: string; tekst?: string; z?: string; atrybuty?: Record<string, string> } = {}, dzieci: Node[] = []) {
  const e = document.createElement(tag);
  if (opcje.klasa) e.className = opcje.klasa;
  if (opcje.tekst !== undefined) e.textContent = typografia(opcje.tekst);
  if (opcje.z) e.dataset.z = opcje.z;
  for (const [k, v] of Object.entries(opcje.atrybuty ?? {})) e.setAttribute(k, v);
  e.append(...dzieci);
  return e;
}

export function uruchomKalendarz(korzen: HTMLElement) {
  const w = <T extends HTMLElement = HTMLElement>(k: string) => korzen.querySelector<T>(`[data-w="${k}"]`)!;
  const form = korzen.querySelector<HTMLFormElement>('[data-panel="kreator"]')!;
  const panelBrygady = korzen.querySelector<HTMLElement>('[data-panel="brygada"]')!;
  const oknoDnia = korzen.querySelector<HTMLDialogElement>('[data-okno="dzien"]')!;
  const oknoKodu = korzen.querySelector<HTMLDialogElement>('[data-okno="kod"]')!;
  const blad = korzen.querySelector<HTMLElement>('#k-blad')!;
  const poleDnia = form.elements.namedItem('dzien') as HTMLInputElement;
  const polePierwszej = form.elements.namedItem('pierwsza') as HTMLInputElement;
  const grupa = () => new FormData(form).get('grupa') as Grupa;

  /** Stan kalendarza; null, dopóki nie wiadomo, gdzie w cyklu jest osoba. */
  let stan: Stan | null = null;
  let dzis = dzisWPolsce();
  /** Litery własnego cyklu w trakcie układania. */
  let wlasny = '';

  const osoba = (st: Stan): Osoba => ({ sys: st.sys, start: startBrygady(st.sys, st.start, st.moja), pierwsza: st.pierwsza, zmienione: st.zmienione });
  const godziny = (k: KodDnia, st: Pick<Stan, 'sys' | 'pierwsza'>) => {
    const g = godzinyZmiany(k, st.sys, st.pierwsza);
    return g ? `${zegar(g.od)}–${zegar(g.do)}` : '';
  };
  const zGodzinami = (k: KodDnia, st: Pick<Stan, 'sys' | 'pierwsza'>) => [NAZWY[k], godziny(k, st)].filter(Boolean).join(' ');

  // --- Formularz ---------------------------------------------------------------------------------------------------

  const systemZFormularza = (): System | null => {
    if (grupa() === 'wlasny') return wlasnySystem(wlasny, Number(new FormData(form).get('dlugosc')) as Dlugosc);
    return systemZId(String(new FormData(form).get('system') ?? ''));
  };
  /** Dzień, który osoba wskazuje (zwykle dziś); null przy złej dacie. */
  const wskazywanyDzien = () => (poprawnaData(poleDnia.value) && poleDnia.value >= '2025-01-01' && poleDnia.value <= '2029-12-31' ? poleDnia.value : null);
  const pierwszaZFormularza = () => {
    const m = minuty(polePierwszej.value);
    return m !== null && m <= PIERWSZA_MAKS ? m : null;
  };

  const pokazGrupe = () => {
    const g = grupa();
    form.querySelector<HTMLElement>('[data-krok="cykl"]')!.hidden = g === 'wlasny';
    form.querySelector<HTMLElement>('[data-krok="wlasny"]')!.hidden = g !== 'wlasny';
    for (const lista of form.querySelectorAll<HTMLElement>('[data-cykle]')) lista.hidden = lista.dataset.cykle !== g;
    const wybrany = form.querySelector<HTMLInputElement>('[name="system"]:checked');
    const lista = form.querySelector<HTMLElement>(`[data-cykle="${g}"]`);
    // Zmiana rodzaju zmian zaznacza pierwszy cykl z listy, żeby krok 3 był od razu gotowy.
    if (lista && !lista.contains(wybrany)) lista.querySelector<HTMLInputElement>('input')!.checked = true;
  };

  const pokazWlasny = () => {
    const dl = Number(new FormData(form).get('dlugosc'));
    const litery: KodDnia[] = dl === 12 ? ['D', 'N', 'W'] : ['R', 'P', 'N', 'W'];
    w('dodaj-dni').replaceChildren(
      ...litery.map((k) => el('button', { klasa: 'dodaj-dzien', atrybuty: { type: 'button', 'data-dodaj': k } }, [el('span', { klasa: 'znak', tekst: k, z: k, atrybuty: { 'aria-hidden': 'true' } }), el('span', { tekst: NAZWY[k] })])),
      el('button', { klasa: 'dodaj-dzien', tekst: 'Usuń ostatni', atrybuty: { type: 'button', 'data-usun': '', ...(wlasny ? {} : { disabled: '' }) } }),
    );
    w('wlasny-pasek').replaceChildren(...[...wlasny].map((k) => el('span', { tekst: k, z: k })));
    w('wlasny-opis').textContent = typografia(wlasny ? `Cykl ma ${odmiana(wlasny.length, ['dzień', 'dni', 'dni'])}: ${[...wlasny].map((k) => NAZWY[k as KodDnia]).join(', ')}.` : 'Cykl jest jeszcze pusty.');
  };

  /** Krok 3: miejsca w cyklu jako duże kafelki (jedna grupa pól wyboru, więc działa klawiatura i czytnik). */
  const pokazMiejsca = () => {
    const sys = systemZFormularza();
    const d = wskazywanyDzien();
    const krok = form.querySelector<HTMLElement>('[data-krok="miejsce"]')!;
    krok.hidden = !sys || !d;
    if (!sys || !d) return;
    const dzisiaj = d === dzis;
    w('miejsce-tytul').textContent = typografia(sys.tygodniami ? `3. Którą zmianę masz w ${dzisiaj ? 'tym tygodniu' : 'tygodniu tego dnia'}?` : `3. Dotknij miejsca, w którym ${dzisiaj ? 'jesteś dziś' : 'jesteś w tym dniu'}`);
    w('miejsce-dzien').textContent = typografia(`${dzisiaj ? 'Dziś: ' : ''}${dzienSlownie(d)}${dzisiaj ? '' : ` ${d.slice(0, 4)} r.`}. Nocka liczy się w dniu, w którym się zaczyna.`);
    const wybrane = stan && stan.sys.id === sys.id ? dzienCyklu(sys, startBrygady(sys, stan.start, stan.moja), d) : -1;
    w('miejsca').classList.toggle('miejsca-tygodnie', !!sys.tygodniami);
    w('miejsca').replaceChildren(
      ...pozycjeDnia(sys, d).map((poz) => {
        const kod = sys.cykl[poz] as KodDnia;
        const pole = el('input', { klasa: 'sr-only', atrybuty: { type: 'radio', name: 'miejsce', value: String(poz), autocomplete: 'off' } });
        pole.checked = poz === wybrane;
        const tydzien = sys.cykl[Math.floor(poz / 7) * 7] as KodDnia;
        const znak = sys.tygodniami ? tydzien : kod;
        return el('label', { klasa: 'miejsce', z: znak }, [
          pole,
          el('span', { klasa: 'znak', tekst: znak, atrybuty: { 'aria-hidden': 'true' } }),
          el('span', { klasa: sys.tygodniami ? '' : 'sr-only', tekst: sys.tygodniami ? NAZWY[tydzien] : opisPozycji(sys, poz) }),
        ]);
      }),
    );
  };

  const sprawdzPola = () => {
    const bladDnia = !wskazywanyDzien();
    const bladGodziny = pierwszaZFormularza() === null;
    pokazBlad(
      blad,
      bladDnia ? 'Wpisz dzień od 2025 do 2029 roku.' : bladGodziny ? 'Wpisz początek pierwszej zmiany: godzinę przed południem, na przykład 6:00.' : null,
      bladDnia ? poleDnia : bladGodziny ? polePierwszej : undefined,
    );
    return !bladDnia && !bladGodziny;
  };

  /** Formularz odpowiada stanowi: po otwarciu linku, zakładki, „Wstecz” i wyborze brygady. */
  const ustawFormularz = () => {
    if (!stan) return;
    const zaznacz = (n: string, v: string) => {
      const p = form.querySelector<HTMLInputElement>(`[name="${n}"][value="${CSS.escape(v)}"]`);
      if (p) p.checked = true;
    };
    zaznacz('grupa', stan.sys.grupa);
    if (stan.sys.grupa === 'wlasny') {
      wlasny = stan.sys.cykl;
      zaznacz('dlugosc', String(stan.sys.dlugosc));
    } else zaznacz('system', stan.sys.id);
    polePierwszej.value = zegar(stan.pierwsza).padStart(5, '0');
  };

  // --- Kalendarz ---------------------------------------------------------------------------------------------------

  const zapiszAdres = () => {
    if (!stan) return;
    const cel = `#${zapiszStan(stan, stan.dlaBrygady)}`;
    if (location.hash !== cel) history.replaceState(history.state, '', cel);
  };
  const linkOsobisty = (st: Stan) => {
    // L4 to dane o zdrowiu: w wysyłanym linku jest zwykłym dniem wolnym.
    const bezL4 = new Map([...st.zmienione].map(([d, k]) => [d, k === 'L' ? ('W' as KodDnia) : k]));
    return `${location.origin}${location.pathname}#${zapiszStan({ ...st, zmienione: bezL4 })}`;
  };
  const linkBrygady = (st: Stan) => `${location.origin}${location.pathname}#${zapiszStan(st, true)}`;

  const rysujDzis = (st: Stan) => {
    const o = osoba(st);
    const kod = (d: string) => kodDnia(o.sys, o.start, d, o.zmienione);
    w('dzis').textContent = typografia(wielka(zGodzinami(kod(dzis), st)));
    const jutro = dodajDni(dzis, 1);
    w('jutro').textContent = typografia(`Jutro (${DNI[dt(jutro)]}): ${zGodzinami(kod(jutro), st)}.`);
    const wolne = najblizszeWolne(o, pracuje(kod(dzis)) ? jutro : dzis);
    const ile = wolne ? dniMiedzy(dzis, wolne.od) : 0;
    w('wolne').textContent = typografia(
      !wolne
        ? ''
        : ile === 0
          ? `Wolne ${wolne.dni === 1 ? 'tylko dziś' : `do końca dnia ${dzienSlownie(wolne.do)}`}.`
          : `Najbliższe wolne: ${ile === 1 ? 'jutro' : `za ${ile} dni`}, ${dzienSlownie(wolne.od)}${wolne.dni > 1 ? ` (${odmiana(wolne.dni, ['dzień', 'dni', 'dni'])})` : ''}.`,
    );
    w('dwa-tygodnie').replaceChildren(
      ...Array.from({ length: 14 }, (_, i) => {
        const d = dodajDni(dzis, i);
        const k = kod(d);
        return el('li', { z: k }, [
          el('span', { klasa: 'sr-only', tekst: `${dzienSlownie(d)}: ${NAZWY[k]}` }),
          el('span', { klasa: 'dt', tekst: DNI_KROTKO[dt(d)], atrybuty: { 'aria-hidden': 'true' } }),
          el('span', { klasa: 'nr', tekst: String(nr(d)), atrybuty: { 'aria-hidden': 'true' } }),
          el('span', { klasa: 'znak', tekst: k, atrybuty: { 'aria-hidden': 'true' } }),
        ]);
      }),
    );
  };

  /** Dzień, na którym stoi klawiatura (jeden przystanek tabulatora w całym kalendarzu). */
  let aktywny = '';
  /** Rok, dla którego miesiące są już narysowane: przy zmianie dnia zostajemy na oglądanym miesiącu. */
  const miesiace = { rok: 0 };
  const rysujMiesiace = (st: Stan) => {
    const o = osoba(st);
    if (!aktywny.startsWith(String(st.rok))) aktywny = dzis.startsWith(String(st.rok)) ? dzis : `${st.rok}-01-01`;
    w('miesiace').replaceChildren(
      ...Array.from({ length: 12 }, (_, i) => {
        const m = i + 1;
        const siatka = el('div', { klasa: 'siatka' }, [
          ...['pn', 'wt', 'śr', 'cz', 'pt', 'so', 'nd'].map((x) => el('span', { klasa: 'naglowek-dnia', tekst: x, atrybuty: { 'aria-hidden': 'true' } })),
          ...Array.from({ length: (dt(data(st.rok, m, 1)) + 6) % 7 }, () => el('span', { atrybuty: { 'aria-hidden': 'true' } })),
          ...Array.from({ length: dniWMiesiacu(st.rok, m) }, (_, j) => {
            const d = data(st.rok, m, j + 1);
            const k = kodDnia(o.sys, o.start, d, o.zmienione);
            const s = swieto(d);
            const b = el('button', { klasa: 'dzien', z: k, atrybuty: { type: 'button', 'data-dzien': d, 'aria-label': typografia(`${dzienSlownie(d)}: ${zGodzinami(k, st)}${s ? `, ${s}` : ''}${st.zmienione.has(d) ? ', zmienione' : ''}`), tabindex: d === aktywny ? '0' : '-1' } }, [
              el('span', { klasa: 'nr', tekst: String(j + 1) }),
              el('span', { klasa: 'znak', tekst: k === 'L' ? 'L4' : k }),
            ]);
            if (d === dzis) b.setAttribute('aria-current', 'date');
            if (s || dt(d) === 0) b.classList.add('swieto');
            if (st.zmienione.has(d)) b.classList.add('zmieniony');
            return b;
          }),
        ]);
        const p = podsumujMiesiac(o, st.rok, m);
        return el('section', { klasa: 'miesiac', atrybuty: { 'aria-label': `${nazwaMiesiaca(m)} ${st.rok}` } }, [
          el('h3', { klasa: 'miesiac-nazwa' }, [el('span', { tekst: wielka(nazwaMiesiaca(m)) }), el('span', { klasa: 'miesiac-suma', tekst: `${liczba(p.godziny)} h, ${odmiana(p.nocki, ['nocka', 'nocki', 'nocek'])}` })]),
          siatka,
        ]);
      }),
    );
  };

  /** Telefon: miesiące w jednym rzędzie, przesuwane palcem albo strzałkami; pokazany ma być bieżący (albo styczeń). */
  const pokazMiesiac = (m: number, plynnie = false) => {
    const rzad = w('miesiace');
    const cel = rzad.children[Math.min(11, Math.max(0, m - 1))] as HTMLElement | undefined;
    if (!cel || rzad.scrollWidth <= rzad.clientWidth + 8) return;
    rzad.scrollTo({ left: cel.offsetLeft - rzad.offsetLeft - 4, behavior: plynnie && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'instant' });
  };
  const widocznyMiesiac = () => {
    const rzad = w('miesiace');
    const lewa = rzad.scrollLeft + rzad.offsetLeft + 24;
    return Math.max(1, [...rzad.children].filter((x) => (x as HTMLElement).offsetLeft <= lewa).length);
  };
  const przesunMiesiac = (krok: number) => pokazMiesiac(widocznyMiesiac() + krok, true);

  const rysujLiczby = (st: Stan) => {
    const o = osoba(st);
    const r = podsumujRok(o, st.rok);
    w('liczby-tytul').textContent = `Rok ${st.rok} w liczbach`;
    const kafle: [string, string][] = [
      ['Zmiany', String(r.zmiany)],
      ['Godziny', liczba(r.godziny)],
      ['Nocki', String(r.nocki)],
      ['Niedziele w pracy', String(r.niedziele)],
      ['Święta w pracy', String(r.swieta)],
      ['Wolne weekendy', String(r.wolneWeekendy)],
      ...(r.urlop ? ([['Dni urlopu', String(r.urlop)]] as [string, string][]) : []),
      ...(r.l4 ? ([['Dni L4', String(r.l4)]] as [string, string][]) : []),
    ];
    w('kafle').replaceChildren(...kafle.map(([n, v]) => el('div', {}, [el('dt', { tekst: n }), el('dd', { tekst: v })])));

    const c = cyklAWymiar(st.sys, o.start, st.rok);
    const zmian = Math.round(Math.abs(c.roznica) / st.sys.dlugosc);
    w('wymiar').textContent = typografia(
      c.roznica >= st.sys.dlugosc
        ? `Sam cykl daje w ${st.rok} r. ${liczba(c.godziny)} h, a pełny etat to ${liczba(c.wymiar)} h. Różnica ${liczba(c.roznica)} h to ok. ${odmiana(zmian, ['zmiana', 'zmiany', 'zmian'])}: na tyle dodatkowych dni wolnych od pracodawcy możesz liczyć w ciągu roku, a praca ponad wymiar to nadgodziny (art. 129–130 i 151 Kodeksu pracy). W ruchu ciągłym wymiar może być wyższy (art. 138).`
        : c.roznica <= -st.sys.dlugosc
          ? `Sam cykl daje w ${st.rok} r. ${liczba(c.godziny)} h, a pełny etat to ${liczba(c.wymiar)} h. Brakuje ${liczba(-c.roznica)} h, czyli ok. ${odmiana(zmian, ['zmiany', 'zmian', 'zmian'])}: pracodawca dopisuje dodatkowe zmiany albo w zakładzie obowiązuje krótszy tydzień pracy.`
          : `Sam cykl daje w ${st.rok} r. ${liczba(c.godziny)} h, prawie tyle co pełny etat (${liczba(c.wymiar)} h).`,
    );
    w('miesiace-tabela').replaceChildren(
      ...Array.from({ length: 12 }, (_, i) => {
        const p = podsumujMiesiac(o, st.rok, i + 1);
        return el('tr', {}, [
          el('th', { tekst: nazwaMiesiaca(i + 1), atrybuty: { scope: 'row' } }),
          ...[p.zmiany, p.godziny, p.nocki, p.godzinyNocne, p.niedziele, p.swieta, p.wolneWeekendy].map((x) => el('td', { tekst: liczba(x) })),
        ]);
      }),
    );
    w('swieta').replaceChildren(
      ...swietaOsoby(o, st.rok).map((x) =>
        el('li', {}, [el('span', { klasa: 'znak', tekst: x.kod === 'L' ? 'L4' : x.kod, z: x.kod, atrybuty: { 'aria-hidden': 'true' } }), el('span', { tekst: `${wielka(x.nazwa)}, ${dzienSlownie(x.data)}: ${NAZWY[x.kod]}` })]),
      ),
    );
  };

  const rysujLegende = (st: Stan) => {
    const o = osoba(st);
    const kody = kodyDoWyboru(st.sys).filter((k) => st.sys.cykl.includes(k) || k === 'U' || k === 'L' || [...st.zmienione.values()].includes(k));
    w('legenda').replaceChildren(...kody.map((k) => el('li', {}, [el('span', { klasa: 'znak', tekst: k === 'L' ? 'L4' : k, z: k, atrybuty: { 'aria-hidden': 'true' } }), el('span', { tekst: k === 'L' ? 'zwolnienie' : zGodzinami(k, o) })])));
  };

  const kodyBrygad = (st: Stan, d: string) => st.nazwy.map((_, i) => kodZCyklu(st.sys, startBrygady(st.sys, st.start, i), d));

  const rysujBrygady = (st: Stan) => {
    for (const e of korzen.querySelectorAll<HTMLElement>('[data-tylko-brygady]')) e.hidden = st.sys.brygady < 2;
    if (st.sys.brygady < 2) return;
    // Pól nazw nie budujemy od nowa podczas pisania: zostaje fokus i kursor.
    const pola = [...w('nazwy').querySelectorAll('input')];
    const dzisiaj = kodyBrygad(st, dzis);
    if (pola.length !== st.sys.brygady) {
      w('nazwy').replaceChildren(
        ...st.nazwy.map((n, i) => {
          const pole = el('input', { klasa: 'pole', atrybuty: { type: 'text', id: `k-nazwa-${i}`, name: `nazwa${i}`, maxlength: w('nazwy').dataset.maks!, autocomplete: 'off', 'data-nazwa': String(i) } });
          pole.value = n;
          return el('div', {}, [el('label', { klasa: 'etykieta-pola', atrybuty: { for: `k-nazwa-${i}` } }), pole]);
        }),
      );
    } else pola.forEach((p, i) => document.activeElement !== p && (p.value = st.nazwy[i]));
    w('nazwy').querySelectorAll('label').forEach((l, i) => (l.textContent = typografia(`${i === st.moja ? 'Moja, dziś' : 'Dziś'} ${NAZWY[dzisiaj[i]]}`)));

    const m = Number(w<HTMLSelectElement>('miesiac').value) || 1;
    const dni = Array.from({ length: dniWMiesiacu(st.rok, m) }, (_, i) => data(st.rok, m, i + 1));
    w('tabela-brygad').replaceChildren(
      el('caption', { klasa: 'sr-only', tekst: `Zmiany brygad: ${nazwaMiesiaca(m)} ${st.rok}` }),
      el('thead', {}, [el('tr', {}, [el('th', { tekst: 'Brygada', atrybuty: { scope: 'col' } }), ...dni.map((d) => {
        const th = el('th', { atrybuty: { scope: 'col', ...(swieto(d) || dt(d) === 0 ? { 'data-swieto': '' } : {}) } }, [el('span', { tekst: DNI_KROTKO[dt(d)] }), el('span', { tekst: String(nr(d)) })]);
        return th;
      })])]),
      el('tbody', {}, st.nazwy.map((n, i) => {
        const tr = el('tr', {}, [el('th', { tekst: n, atrybuty: { scope: 'row' } }), ...dni.map((d) => {
          const k = kodZCyklu(st.sys, startBrygady(st.sys, st.start, i), d);
          return el('td', { tekst: k, z: k });
        })]);
        if (i === st.moja) tr.dataset.moja = '';
        return tr;
      })),
    );
  };

  const ustawListy = (wybranyRok: number) => {
    const teraz = Number(dzis.slice(0, 4));
    const lata = [...new Set([teraz, teraz + 1, teraz + 2, wybranyRok])].filter((r) => r >= ROK_OD && r <= ROK_DO).sort();
    const rok = w<HTMLSelectElement>('rok');
    if ([...rok.options].map((x) => x.value).join() !== lata.join()) rok.replaceChildren(...lata.map((r) => el('option', { tekst: String(r), atrybuty: { value: String(r) } })));
    rok.value = String(wybranyRok);
    const miesiac = w<HTMLSelectElement>('miesiac');
    if (!miesiac.options.length) {
      miesiac.replaceChildren(...Array.from({ length: 12 }, (_, i) => el('option', { tekst: nazwaMiesiaca(i + 1), atrybuty: { value: String(i + 1) } })));
      miesiac.value = String(wybranyRok === teraz ? Number(dzis.slice(5, 7)) : 1);
    }
  };

  const rysuj = () => {
    const dlaBrygady = !!stan?.dlaBrygady;
    panelBrygady.hidden = !dlaBrygady;
    form.hidden = dlaBrygady;
    const gotowe = !!stan && !dlaBrygady;
    for (const e of korzen.querySelectorAll<HTMLElement>('[data-gotowe]')) e.hidden = !gotowe;
    // Druk z menu przeglądarki daje kartkę z grafikiem, a przed ułożeniem grafiku zwykłą stronę.
    document.body.classList.toggle('druk-grafiku', gotowe);
    pokazGrupe();
    pokazWlasny();
    pokazMiejsca();
    ustawListy(stan?.rok ?? domyslnyRok(dzis));
    if (dlaBrygady) return rysujWyborBrygady(stan!);
    if (!stan) {
      w('dzis').textContent = 'Wskaż swoje miejsce w cyklu';
      w('jutro').textContent = typografia('Jedno dotknięcie i masz kalendarz na cały rok.');
      w('wolne').textContent = '';
      return;
    }
    rysujDzis(stan);
    rysujLegende(stan);
    const miesiac = miesiace.rok === stan.rok ? widocznyMiesiac() : stan.rok === Number(dzis.slice(0, 4)) ? Number(dzis.slice(5, 7)) : 1;
    rysujMiesiace(stan);
    pokazMiesiac(miesiac);
    miesiace.rok = stan.rok;
    rysujLiczby(stan);
    rysujBrygady(stan);
    rysujKartke(kartkaBrygad);
    zapiszAdres();
  };

  const rysujWyborBrygady = (st: Stan) => {
    w('brygada-opis').textContent = typografia(`${GRUPY[st.sys.grupa]}: ${st.sys.opis}. Dziś jest ${dzienSlownie(dzis)}. Znajdź brygadę z Twoją dzisiejszą zmianą.`);
    const kody = kodyBrygad(st, dzis);
    w('brygady-przyciski').replaceChildren(
      ...st.nazwy.map((n, i) =>
        el('button', { klasa: 'brygada', atrybuty: { type: 'button', 'data-brygada': String(i) } }, [
          el('span', { klasa: 'znak', tekst: kody[i], z: kody[i], atrybuty: { 'aria-hidden': 'true' } }),
          el('span', {}, [el('strong', { tekst: `Brygada ${n}` }), el('span', { klasa: 'block', tekst: `dziś ${zGodzinami(kody[i], st)}` })]),
        ]),
      ),
    );
  };

  // --- Kartka do druku -----------------------------------------------------------------------------------------------

  const kartka = el('div', { klasa: 'kartka', atrybuty: { 'aria-hidden': 'true' } });
  document.body.append(kartka);
  let kartkaBrygad = false;

  const rysujKartke = (brygady: boolean, kod?: SVGElement) => {
    if (!stan || stan.dlaBrygady) return;
    const st = stan;
    const o = osoba(st);
    kartka.classList.toggle('kartka-brygad', brygady);
    const godzinyOpis = kodyDoWyboru(st.sys).filter((k) => pracuje(k) && st.sys.cykl.includes(k)).map((k) => `${k} ${zGodzinami(k, st)}`).join(' · ');
    const naglowek = el('div', { klasa: 'kartka-naglowek' }, [
      el('div', {}, [el('p', { klasa: 'kartka-tytul', tekst: brygady ? `Grafik brygad ${st.rok}` : `Mój grafik ${st.rok}` }), el('p', { tekst: `${GRUPY[st.sys.grupa]}: ${st.sys.opis}. ${godzinyOpis} · W wolne` })]),
      ...(kod ? [el('div', { klasa: 'kartka-kod' }, [el('p', { tekst: 'Zeskanuj i wybierz swoją brygadę: masz grafik w telefonie' }), kod])] : []),
    ]);
    const stopka = el('p', { klasa: 'kartka-stopka', tekst: 'rytmhali.pl/grafik · Kalendarz pokazuje cykl. Wiąże grafik od pracodawcy (art. 129 § 3 Kodeksu pracy). Święta i niedziele są podkreślone.' });
    if (!brygady) {
      kartka.replaceChildren(
        naglowek,
        el('div', { klasa: 'kartka-rok' }, Array.from({ length: 12 }, (_, i) => {
          const m = i + 1;
          return el('div', {}, [
            el('p', { klasa: 'kartka-miesiac', tekst: nazwaMiesiaca(m) }),
            el('div', { klasa: 'kartka-siatka' }, [
              ...['pn', 'wt', 'śr', 'cz', 'pt', 'so', 'nd'].map((x) => el('span', { klasa: 'kartka-dt', tekst: x })),
              ...Array.from({ length: (dt(data(st.rok, m, 1)) + 6) % 7 }, () => el('span')),
              ...Array.from({ length: dniWMiesiacu(st.rok, m) }, (_, j) => {
                const d = data(st.rok, m, j + 1);
                const k = kodDnia(o.sys, o.start, d, o.zmienione);
                const c = el('span', { klasa: 'kartka-dzien', z: k }, [el('small', { tekst: String(j + 1) }), el('b', { tekst: k === 'L' ? 'L4' : k })]);
                if (swieto(d) || dt(d) === 0) c.classList.add('swieto');
                return c;
              }),
            ]),
          ]);
        })),
        stopka,
      );
      return;
    }
    kartka.replaceChildren(
      naglowek,
      el('table', { klasa: `kartka-tabela kartka-tabela-${st.sys.brygady}` }, Array.from({ length: 12 }, (_, i) => {
        const m = i + 1;
        const ile = dniWMiesiacu(st.rok, m);
        return el('tbody', {}, [
          el('tr', { klasa: 'kartka-dni' }, [el('th', { tekst: nazwaMiesiaca(m) }), ...Array.from({ length: 31 }, (_, j) => {
            if (j >= ile) return el('td', { klasa: 'pusty' });
            const d = data(st.rok, m, j + 1);
            const td = el('td', { tekst: String(j + 1) });
            if (swieto(d) || dt(d) === 0) td.classList.add('swieto');
            return td;
          })]),
          ...st.nazwy.map((n, b) =>
            el('tr', {}, [el('th', { tekst: n }), ...Array.from({ length: 31 }, (_, j) => {
              if (j >= ile) return el('td', { klasa: 'pusty' });
              const k = kodZCyklu(st.sys, startBrygady(st.sys, st.start, b), data(st.rok, m, j + 1));
              return el('td', { tekst: k, z: k });
            })]),
          ),
        ]);
      })),
      stopka,
    );
  };

  const drukuj = async (brygady: boolean) => {
    if (!stan) return;
    kartkaBrygad = brygady;
    rysujKartke(brygady, brygady ? await kodQr(linkBrygady(stan)) : undefined);
    if (oknoKodu.open) oknoKodu.close();
    window.print();
  };
  window.addEventListener('afterprint', () => {
    kartkaBrygad = false;
    rysujKartke(false);
  });

  // --- Kod QR, link, plik ----------------------------------------------------------------------------------------------

  const kodQr = async (tekst: string) => {
    const { encode } = await import('uqr');
    const { data: pola, size } = encode(tekst, { ecc: 'M', border: 4 });
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${size} ${size}`);
    svg.setAttribute('shape-rendering', 'crispEdges');
    const tlo = document.createElementNS(NS, 'rect');
    for (const [k, v] of [['width', size], ['height', size], ['fill', '#ffffff']]) tlo.setAttribute(String(k), String(v));
    const sciezka = document.createElementNS(NS, 'path');
    sciezka.setAttribute('d', pola.flatMap((wiersz, y) => wiersz.map((c, x) => (c ? `M${x} ${y}h1v1h-1z` : ''))).join(''));
    sciezka.setAttribute('fill', '#11161d');
    svg.append(tlo, sciezka);
    return svg;
  };

  const komunikat = (gdzie: 'komunikat' | 'komunikat-brygady', tekst: string) => {
    for (const k of ['komunikat', 'komunikat-brygady']) w(k).textContent = k === gdzie ? typografia(tekst) : '';
  };

  const wyslij = async (url: string, tytul: string, gdzie: 'komunikat' | 'komunikat-brygady') => {
    // Telefon pokazuje swoje okno udostępniania (Messenger, WhatsApp, SMS), komputer kopiuje link.
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try {
        await navigator.share({ title: tytul, url });
        return komunikat(gdzie, '');
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      komunikat(gdzie, 'Link skopiowany. Wklej go w wiadomości.');
    } catch {
      komunikat(gdzie, `Skopiuj ten link: ${url}`);
    }
  };

  const pobierzPlik = (st: Stan) => {
    const od = dzis > `${st.rok}-01-01` ? dzis : dniMiedzy(dzis, `${st.rok}-01-01`) < 62 ? dzis : `${st.rok}-01-01`;
    const doDnia = `${st.rok}-12-31`;
    if (od > doDnia) return komunikat('komunikat', `Rok ${st.rok} już minął. Wybierz nowszy rok w kalendarzu poniżej.`);
    const tresc = plikZmian(osoba(st), { od, do: doDnia });
    const a = el('a', { atrybuty: { href: URL.createObjectURL(new Blob([tresc], { type: 'text/calendar;charset=utf-8' })), download: `moje-zmiany-${st.rok}.ics` } });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    komunikat('komunikat', `Plik ma Twoje zmiany od ${od === dzis ? 'dziś' : '1 stycznia'} do końca ${st.rok} r. iPhone: otwórz plik i dodaj wydarzenia. Android: otwórz go w kalendarzu telefonu; Kalendarz Google wczytuje pliki na komputerze.`);
  };

  // --- Zmiana jednego dnia -----------------------------------------------------------------------------------------------

  let edytowany = '';
  const otworzDzien = (d: string) => {
    if (!stan) return;
    edytowany = d;
    const o = osoba(stan);
    const zCyklu = kodZCyklu(o.sys, o.start, d);
    const teraz = kodDnia(o.sys, o.start, d, o.zmienione);
    w('okno-dzien-tytul').textContent = typografia(wielka(dzienSlownie(d)));
    const s = swieto(d);
    w('okno-dzien-opis').textContent = typografia(`Według cyklu: ${zGodzinami(zCyklu, stan)}.${s ? ` ${s}.` : ''} Co masz naprawdę?`);
    w('wybor-dnia').replaceChildren(
      ...kodyDoWyboru(o.sys).map((k) =>
        el('button', { klasa: 'wybor', atrybuty: { type: 'button', 'data-kod': k, 'aria-pressed': String(k === teraz) } }, [el('span', { klasa: 'znak', tekst: k === 'L' ? 'L4' : k, z: k, atrybuty: { 'aria-hidden': 'true' } }), el('span', { tekst: k === 'L' ? 'zwolnienie L4' : NAZWY[k] })]),
      ),
    );
    oknoDnia.showModal();
  };
  const ustawDzien = (k: KodDnia | null) => {
    if (!stan || !edytowany) return;
    const o = osoba(stan);
    if (k === null || k === kodZCyklu(o.sys, o.start, edytowany)) stan.zmienione.delete(edytowany);
    else stan.zmienione.set(edytowany, k);
    aktywny = edytowany;
    oknoDnia.close();
    rysuj();
    w('miesiace').querySelector<HTMLElement>(`[data-dzien="${aktywny}"]`)?.focus();
  };

  // --- Zdarzenia -----------------------------------------------------------------------------------------------------------

  /** Formularz zmienił system albo dzień: dawne miejsce w cyklu przestaje obowiązywać. */
  const zacznijOdMiejsca = () => {
    stan = null;
    history.replaceState(history.state, '', location.pathname + location.search);
    rysuj();
  };

  form.addEventListener('change', (e) => {
    const pole = e.target as HTMLInputElement;
    const ok = sprawdzPola();
    if (['grupa', 'system', 'dlugosc'].includes(pole.name)) {
      if (pole.name === 'dlugosc') wlasny = '';
      return zacznijOdMiejsca();
    }
    if (pole.name === 'dzien') return pokazMiejsca();
    if (pole.name === 'pierwsza') {
      if (ok && stan) stan.pierwsza = pierwszaZFormularza()!;
      return ok ? rysuj() : undefined;
    }
    if (pole.name === 'miejsce') {
      const sys = systemZFormularza();
      const d = wskazywanyDzien();
      const pierwsza = pierwszaZFormularza();
      if (!sys || !d || pierwsza === null) return;
      const moj = startZPozycji(sys, d, Number(pole.value));
      const poprzedni = stan && stan.sys.id === sys.id ? stan : null;
      const moja = poprzedni?.moja ?? 0;
      stan = {
        sys,
        // Początek pierwszej brygady, tak żeby moja miała cykl, który właśnie wskazano.
        start: dodajDni(moj, moja * sys.przesuniecie),
        moja,
        nazwy: poprzedni?.nazwy ?? nazwyBrygad(sys),
        pierwsza,
        rok: poprzedni?.rok ?? domyslnyRok(dzis),
        zmienione: poprzedni?.zmienione ?? new Map(),
        dlaBrygady: false,
      };
      rysuj();
      form.querySelector<HTMLInputElement>('[name="miejsce"]:checked')?.focus({ preventScroll: true });
    }
  });
  form.addEventListener('input', (e) => {
    if (['dzien', 'pierwsza'].includes((e.target as HTMLInputElement).name)) sprawdzPola();
  });
  form.addEventListener('submit', (e) => e.preventDefault());

  korzen.addEventListener('click', (e) => {
    const cel = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (!cel) return;
    if (cel.dataset.dodaj || cel.hasAttribute('data-usun')) {
      const co = cel.dataset.dodaj;
      if (co && wlasny.length >= 56) return;
      wlasny = co ? wlasny + co : wlasny.slice(0, -1);
      zacznijOdMiejsca();
      return (form.querySelector<HTMLElement>(co ? `[data-dodaj="${co}"]` : '[data-usun]:not([disabled])') ?? form.querySelector<HTMLElement>('[data-dodaj]'))?.focus();
    }
    if (cel.dataset.brygada && stan) {
      stan = { ...stan, moja: Number(cel.dataset.brygada), dlaBrygady: false, rok: stan.rok };
      ustawFormularz();
      rysuj();
      korzen.querySelector<HTMLElement>('#wynik-tytul')!.scrollIntoView({ block: 'center' });
      return;
    }
    if (cel.hasAttribute('data-od-nowa')) return zacznijOdMiejsca();
    if (cel.dataset.krokMiesiaca) return przesunMiesiac(Number(cel.dataset.krokMiesiaca));
    if (cel.dataset.dzien) return otworzDzien(cel.dataset.dzien);
    if (cel.dataset.kod) return ustawDzien(cel.dataset.kod as KodDnia);
    if (cel.hasAttribute('data-dzien-cykl')) return ustawDzien(null);
    if (cel.hasAttribute('data-zamknij')) return cel.closest('dialog')?.close();
    if (!stan) return;
    const gdzie = cel.closest('form') ? 'komunikat' : 'komunikat-brygady';
    switch (cel.dataset.akcja) {
      case 'ics':
        return pobierzPlik(stan);
      case 'wyslij':
        return void wyslij(linkOsobisty(stan), `Mój grafik ${stan.rok}`, gdzie);
      case 'brygada':
        return void wyslij(linkBrygady(stan), `Grafik brygad ${stan.rok}`, gdzie);
      case 'druk':
        return void drukuj(false);
      case 'druk-brygady':
        return void drukuj(true);
      case 'kod':
        return void kodQr(linkBrygady(stan)).then((svg) => {
          w('kod').replaceChildren(svg);
          oknoKodu.showModal();
        });
    }
  });
  // Dotknięcie tła zamyka okno, jak w aplikacjach telefonu.
  for (const okno of [oknoDnia, oknoKodu]) okno.addEventListener('click', (e) => e.target === okno && okno.close());

  w('miesiace').addEventListener('keydown', (e) => {
    const krok = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-dzien]');
    if (!krok || !b) return;
    e.preventDefault();
    const nowy = w('miesiace').querySelector<HTMLElement>(`[data-dzien="${dodajDni(b.dataset.dzien!, krok)}"]`);
    if (!nowy) return;
    b.tabIndex = -1;
    nowy.tabIndex = 0;
    aktywny = nowy.dataset.dzien!;
    nowy.focus({ preventScroll: true });
    nowy.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });

  w('rok').addEventListener('change', () => {
    if (!stan) return;
    stan.rok = Number(w<HTMLSelectElement>('rok').value);
    rysuj();
  });
  w('miesiac').addEventListener('change', () => stan && rysujBrygady(stan));
  w('nazwy').addEventListener('input', (e) => {
    const p = e.target as HTMLInputElement;
    if (!stan || !p.dataset.nazwa) return;
    const i = Number(p.dataset.nazwa);
    stan.nazwy = stan.nazwy.map((n, j) => (j === i ? oczyscNazwe(p.value) || nazwyBrygad(stan!.sys)[i] : n));
    rysujBrygady(stan);
    rysujKartke(kartkaBrygad);
    zapiszAdres();
  });

  const zAdresu = () => {
    const z = odczytajStan(location.hash);
    if (!z) return false;
    stan = Number.isNaN(z.rok) ? { ...z, rok: domyslnyRok(dzis) } : z;
    ustawFormularz();
    return true;
  };
  window.addEventListener('hashchange', () => {
    if (zAdresu()) rysuj();
  });
  // Kalendarz dodany do ekranu telefonu bywa otwarty całą dobę: po północy „dziś” to już następny dzień.
  const nowyDzien = () => {
    const teraz = dzisWPolsce();
    if (teraz === dzis) return;
    if (poleDnia.value === dzis) poleDnia.value = teraz;
    dzis = teraz;
    rysuj();
  };
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && nowyDzien());
  // „Wstecz”: przeglądarka przywraca pola po swojemu. Prawdą jest adres, a gdy go jeszcze nie ma, wybrany cykl.
  liczPoPowrocie(() => {
    if (!poprawnaData(poleDnia.value)) poleDnia.value = dzis;
    nowyDzien();
    zAdresu();
    rysuj();
  });

  // Nagłówek z roku budowania: strona nieprzebudowana po Nowym Roku pokazuje rok, który naprawdę układamy.
  const naglowek = document.querySelector('h1');
  if (naglowek?.textContent) naglowek.textContent = naglowek.textContent.replace(/20\d\d/, String(domyslnyRok(dzis)));

  poleDnia.value = dzis;
  zAdresu();
  rysuj();
}
