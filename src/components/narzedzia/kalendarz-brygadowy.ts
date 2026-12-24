// Ekran kalendarza brygadowego: formularz → stan → kalendarz, link, kod QR, plik .ics i kartka do druku.
// Jeden stan (Stan z brygady.ts) jest zapisany w adresie po „#”; ekran zawsze rysujemy ze stanu, więc zakładka,
// „Wstecz”, link od brygady i kod QR pokazują to samo. Wszystkie teksty wstawiamy przez textContent.
import {
  GRUPY, MAKS_CYKL, MAKS_ZMIENIONYCH, NAZWY, ROK_DO, ROK_OD, bezL4, cyklAWymiar, domyslnyRok, dzienCyklu, godzinyZmiany, kodDnia, kodPasuje, kodZCyklu, kodyDoWyboru, miejsceWCiagu, mozliweBrygady,
  najblizszaZmiana, najblizszeSwieta, najblizszeWolne, nazwaMiejsca, nazwyBrygad, oczyscNazwe, odczytajStan, pierwszaMaks, podsumujMiesiac, podsumujRok, pozycjeDnia, pracuje, startBrygady, startZPozycji,
  swietaOsoby, swieto, systemZId, ustawDni, wlasnySystem, zapiszStan, zegar, zmianaTygodnia, type Dlugosc, type Grupa, type KodDnia, type Osoba, type Stan, type System,
} from '../../lib/narzedzia/brygady';
import { plikZmian } from '../../lib/narzedzia/brygady-ics';
import { dniWMiesiacu, minuty, nazwaMiesiaca } from '../../lib/narzedzia/czas-pracy';
import { liczPoPowrocie, pokazBlad } from '../../lib/narzedzia/formularz';
import { liczba } from '../../lib/narzedzia/format';
import { zmianyZCyklu } from '../../lib/narzedzia/oferta';
import { dniMiedzy, dodajDni, dzisWPolsce, poprawnaData } from '../../lib/narzedzia/terminy';
import { odmiana } from '../../lib/redakcja';
import { typografia } from '../../lib/typografia.mjs';

const DNI = ['niedziela', 'poniedziałek', 'wtorek', 'środa', 'czwartek', 'piątek', 'sobota'];
// Odmiana do zdań: „w środę”, „we wtorek”, „ze środy”, „do piątku”.
const W_DNIU = ['w niedzielę', 'w poniedziałek', 'we wtorek', 'w środę', 'w czwartek', 'w piątek', 'w sobotę'];
const Z_DNIA = ['z niedzieli', 'z poniedziałku', 'z wtorku', 'ze środy', 'z czwartku', 'z piątku', 'z soboty'];
const DO_DNIA = ['do niedzieli', 'do poniedziałku', 'do wtorku', 'do środy', 'do czwartku', 'do piątku', 'do soboty'];
const DNI_KROTKO = ['nd', 'pn', 'wt', 'śr', 'cz', 'pt', 'so'];
const MIESIACE = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];
const dt = (d: string) => new Date(`${d}T00:00:00Z`).getUTCDay();
const nr = (d: string) => Number(d.slice(8));
/** „24 grudnia”. */
const dzienIMiesiac = (d: string) => `${nr(d)} ${MIESIACE[Number(d.slice(5, 7)) - 1]}`;
/** „czwartek 24 grudnia”. */
const dzienSlownie = (d: string) => `${DNI[dt(d)]} ${dzienIMiesiac(d)}`;
/** Święta tak, jak się o nich mówi (w ustawie „Święto Państwowe” to 1 maja). */
const SWIETO_POTOCZNIE: Record<string, string> = { 'Wigilia Bożego Narodzenia': 'Wigilia', 'Święto Państwowe': 'Święto Pracy', 'Święto Narodowe Trzeciego Maja': 'Święto Konstytucji 3 Maja', 'Wniebowzięcie Najświętszej Maryi Panny': 'Wniebowzięcie NMP', 'Narodowe Święto Niepodległości': 'Święto Niepodległości' };
const potocznie = (nazwa: string) => SWIETO_POTOCZNIE[nazwa] ?? nazwa;
/** Minuty od północy w Polsce. */
const minutyTeraz = () => {
  const [g, m] = new Intl.DateTimeFormat('pl-PL', { timeZone: 'Europe/Warsaw', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date()).split(':').map(Number);
  return g * 60 + m;
};
/** Ile po końcu nocki pytamy jeszcze, czy ktoś z niej nie schodzi. */
const PO_NOCCE = 120;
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
  /** Grafik sprzed zmiany cyklu: wraca, gdy dotkniesz starego cyklu, a wpisane dni przechodzą do nowego. */
  let odlozony: Stan | null = null;
  /** Wybór cyklu i miejsca: otwarty na początku, zwinięty, gdy grafik przyszedł z adresu (zakładka, link, „Wstecz”). */
  let kreator = true;
  /** Litery własnego cyklu w trakcie układania, osobno dla zmian 8 h i 12 h. */
  const wlasne: Record<Dlugosc, string> = { 8: '', 12: '' };
  const dlugoscWlasna = () => Number(new FormData(form).get('dlugosc')) as Dlugosc;

  const osoba = (st: Stan): Osoba => ({ sys: st.sys, start: startBrygady(st.sys, st.start, st.moja), pierwsza: st.pierwsza, zmienione: st.zmienione });
  const godziny = (k: KodDnia, st: Pick<Stan, 'sys' | 'pierwsza'>) => {
    const g = godzinyZmiany(k, st.sys, st.pierwsza);
    return g ? `${zegar(g.od)}–${zegar(g.do)}` : '';
  };
  const zGodzinami = (k: KodDnia, st: Pick<Stan, 'sys' | 'pierwsza'>) => [NAZWY[k], godziny(k, st)].filter(Boolean).join(' ');

  // --- Formularz ---------------------------------------------------------------------------------------------------

  const systemZFormularza = (): System | null => {
    if (grupa() === 'wlasny') return wlasnySystem(wlasne[dlugoscWlasna()], dlugoscWlasna(), Number(new FormData(form).get('ile') ?? 1));
    return systemZId(String(new FormData(form).get('system') ?? ''));
  };
  const dlugoscZFormularza = (): Dlugosc => (grupa() === 'wlasny' ? dlugoscWlasna() : grupa() === '12h' ? 12 : 8);
  /** Dzień, który osoba wskazuje (zwykle dziś); null przy złej dacie. */
  const wskazywanyDzien = () => (poprawnaData(poleDnia.value) && poleDnia.value >= '2025-01-01' && poleDnia.value <= '2029-12-31' ? poleDnia.value : null);
  const pierwszaZFormularza = () => {
    const m = minuty(polePierwszej.value);
    return m !== null && m <= pierwszaMaks(dlugoscZFormularza()) ? m : null;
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
    const dl = dlugoscWlasna();
    const cykl = wlasne[dl];
    const litery: KodDnia[] = dl === 12 ? ['D', 'N', 'W'] : ['R', 'P', 'N', 'W'];
    w('dodaj-dni').replaceChildren(
      ...litery.map((k) => el('button', { klasa: 'dodaj-dzien', atrybuty: { type: 'button', 'data-dodaj': k } }, [el('span', { klasa: 'znak', tekst: k, z: k, atrybuty: { 'aria-hidden': 'true' } }), el('span', { tekst: NAZWY[k] })])),
      el('button', { klasa: 'dodaj-dzien', tekst: 'Usuń ostatni', atrybuty: { type: 'button', 'data-usun': '', ...(cykl ? {} : { disabled: '' }) } }),
    );
    // Dotknięcie litery w pasku zmienia ją na następną: pomyłki w środku cyklu nie trzeba kasować od końca.
    w('wlasny-pasek').replaceChildren(
      ...[...cykl].map((k, i) => el('button', { klasa: 'litera', tekst: k, z: k, atrybuty: { type: 'button', 'data-litera': String(i), 'aria-label': `Dzień ${i + 1}: ${NAZWY[k as KodDnia]}. Zmień` } })),
    );
    w('wlasny-opis').textContent = typografia(cykl ? `Cykl ma ${odmiana(cykl.length, ['dzień', 'dni', 'dni'])}, ostatni to ${NAZWY[cykl.at(-1) as KodDnia]}.` : 'Cykl jest jeszcze pusty.');
    w('wlasny-pomoc').hidden = !cykl;
    // Ile brygad idzie tym cyklem: bez tego nie da się zrobić linku i kartki dla wszystkich.
    const ile = w<HTMLSelectElement>('ile');
    const mozliwe = wlasnySystem(cykl, dl) ? mozliweBrygady(cykl) : [1];
    const bylo = ile.value;
    ile.replaceChildren(...mozliwe.map((x) => el('option', { tekst: x === 1 ? 'Nie wiem, układam tylko swój' : `${odmiana(x, ['brygada', 'brygady', 'brygad'])}, kolejna wchodzi co ${odmiana(cykl.length / x, ['dzień', 'dni', 'dni'])}`, atrybuty: { value: String(x) } })));
    ile.value = mozliwe.includes(Number(bylo)) ? bylo : '1';
    w('ile-brygad').hidden = mozliwe.length < 2;
  };

  /** Nad ranem człowiek na nocce mówi „dziś” o wczoraj: nocka należy do dnia, w którym się zaczęła. */
  const nadRanem = (pierwsza: number) => minutyTeraz() < pierwsza + PO_NOCCE;

  /** Krok 3: miejsca w cyklu jako duże kafelki (jedna grupa pól wyboru, więc działa klawiatura i czytnik). */
  const pokazMiejsca = () => {
    const sys = systemZFormularza();
    const d = wskazywanyDzien();
    const krok = form.querySelector<HTMLElement>('[data-krok="miejsce"]')!;
    krok.hidden = !sys || !d;
    w('pierwsza-tytul').textContent = dlugoscZFormularza() === 12 ? 'Początek dniówki' : 'Początek zmiany rannej';
    w('litery').textContent = typografia(dlugoscZFormularza() === 12 ? 'D dniówka, N nocka, W wolne' : 'R rano, P popołudnie, N nocka, W wolne');
    const pierwsza = pierwszaZFormularza();
    if (pierwsza !== null) {
      const godzinyZ = Array.from({ length: 24 / dlugoscZFormularza() }, (_, i) => zegar(pierwsza + i * dlugoscZFormularza() * 60));
      w('szczegoly-tytul').textContent = typografia(`Zmiany od ${godzinyZ.slice(0, -1).join(', ')} i ${godzinyZ.at(-1)}. Inne godziny albo inny dzień?`);
    }
    if (!sys || !d) return;
    const dzisiaj = d === dzis;
    const pozycje = pozycjeDnia(sys, d);
    const weekend = !!sys.tygodniami && zmianaTygodnia(sys, pozycje[0]).nastepny;
    w('miejsce-tytul').textContent = typografia(sys.tygodniami ? `3. Którą zmianę masz ${weekend ? `w tygodniu od ${dzienIMiesiac(dodajDni(d, (8 - dt(d)) % 7))}` : dzisiaj ? 'w tym tygodniu' : `w tygodniu z dniem ${dzienIMiesiac(d)} ${d.slice(0, 4)}`}?` : dzisiaj ? `3. Którą zmianę zaczynasz dziś, ${W_DNIU[dt(d)]} ${dzienIMiesiac(d)}?` : d === dodajDni(dzis, -1) ? `3. Jaka to zmiana, ta ${Z_DNIA[dt(d)]} ${dzienIMiesiac(d)}?` : `3. Którą zmianę masz ${W_DNIU[dt(d)]} ${dzienIMiesiac(d)} ${d.slice(0, 4)}?`);
    w('miejsce-dzien').textContent = typografia(sys.tygodniami ? '' : `Cyfra mówi, który to dzień z rzędu. Masz wtedy wolne? Dotknij właściwego W.`);
    // Pytanie o nockę: pierwszy błąd, który przesuwa cały rok o dzień.
    const nocka = !sys.tygodniami && dzisiaj && sys.cykl.includes('N') && nadRanem(pierwsza ?? 360);
    const wczoraj = dodajDni(dzis, -1);
    w('nocka').hidden = !nocka;
    if (nocka) {
      w('nocka-tekst').textContent = typografia(`Jesteś teraz na nocce albo właśnie z niej schodzisz? To jeszcze nocka ${Z_DNIA[dt(wczoraj)]}.`);
      w('nocka-przycisk').textContent = typografia(`Tak, wskażę zmianę ${Z_DNIA[dt(wczoraj)]}`);
    }
    w('do-dzis').hidden = dzisiaj;
    const wybrane = stan && stan.sys.id === sys.id ? dzienCyklu(sys, startBrygady(sys, stan.start, stan.moja), d) : -1;
    // Grafik z linku brygady: do wyboru są tylko miejsca jego brygad. Inne przesunęłoby grafik wszystkich, a klawiatura po
    // drodze zaznacza kolejne pola.
    const wspolny = [stan, odlozony].find((x) => x?.wspolny && x.sys.id === sys.id);
    const brygadyDnia = wspolny && wspolny.nazwy.map((_, i) => dzienCyklu(sys, startBrygady(sys, wspolny.start, i), d));
    w('tylko-brygady').hidden = !wspolny;
    const kafel = (poz: number) => {
      const pole = el('input', { klasa: 'sr-only', atrybuty: { type: 'radio', name: 'miejsce', value: String(poz), autocomplete: 'off', 'aria-label': typografia(nazwaMiejsca(sys, poz)) } });
      pole.checked = poz === wybrane;
      pole.disabled = !!brygadyDnia && !brygadyDnia.includes(poz);
      const znak = sys.tygodniami ? zmianaTygodnia(sys, poz).kod : (sys.cykl[poz] as KodDnia);
      const { ktory, z } = miejsceWCiagu(sys.cykl, poz);
      return el('label', { klasa: 'miejsce', z: znak }, [
        pole,
        el('span', { klasa: 'znak', tekst: znak, atrybuty: { 'aria-hidden': 'true' } }),
        ...(sys.tygodniami ? [el('span', { tekst: NAZWY[znak], atrybuty: { 'aria-hidden': 'true' } })] : z > 1 ? [el('span', { klasa: 'ktory', tekst: String(ktory), atrybuty: { 'aria-hidden': 'true' } })] : []),
      ]);
    };
    w('miejsca').classList.toggle('miejsca-tygodnie', !!sys.tygodniami);
    if (sys.tygodniami) return w('miejsca').replaceChildren(...pozycje.map(kafel));
    // Dni z tą samą literą trzymamy razem, żeby cztery nocki nie łamały się na dwa rzędy.
    const ciagi: number[][] = [];
    for (const poz of pozycje) (poz && sys.cykl[poz] === sys.cykl[poz - 1] ? ciagi.at(-1)! : (ciagi.push([]), ciagi.at(-1)!)).push(poz);
    w('miejsca').replaceChildren(...ciagi.map((c) => el('div', { klasa: 'ciag' }, c.map(kafel))));
  };

  const sprawdzPola = () => {
    const bladDnia = !wskazywanyDzien();
    const bladGodziny = pierwszaZFormularza() === null;
    pokazBlad(
      blad,
      bladDnia
        ? 'Wpisz dzień od 2025 do 2029 roku.'
        : bladGodziny
          ? dlugoscZFormularza() === 12
            ? 'Wpisz początek dniówki: godzinę przed południem, na przykład 7:00.'
            : 'Wpisz początek zmiany rannej, najpóźniej 7:59, na przykład 6:00. Przy późniejszym nocka zaczynałaby się dopiero następnego dnia: zostaw wtedy 6:00 i patrz na same litery.'
          : null,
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
      wlasne[stan.sys.dlugosc] = stan.sys.cykl;
      zaznacz('dlugosc', String(stan.sys.dlugosc));
      pokazWlasny();
      w<HTMLSelectElement>('ile').value = String(stan.sys.brygady);
    } else zaznacz('system', stan.sys.id);
    polePierwszej.value = zegar(stan.pierwsza).padStart(5, '0');
  };

  // --- Kalendarz ---------------------------------------------------------------------------------------------------

  /** `nowy`: osobny wpis w historii, więc „Wstecz” wraca do poprzedniego ekranu (wybór brygady). */
  const zapiszAdres = (nowy = false) => {
    const st = stan ?? odlozony;
    if (!st) return;
    const cel = `#${zapiszStan(st, st.dlaBrygady)}`;
    if (location.hash === cel) return;
    if (nowy) history.pushState(null, '', cel);
    else history.replaceState(history.state, '', cel);
  };
  const linkOsobisty = (st: Stan) => `${location.origin}${location.pathname}#${zapiszStan({ ...st, zmienione: bezL4(osoba(st)) })}`;
  const linkBrygady = (st: Stan) => `${location.origin}${location.pathname}#${zapiszStan(st, true)}`;

  /** Co i od której: „nocka od 22:00”, „wolne”. */
  const zPoczatkiem = (k: KodDnia, st: Stan) => {
    const g = godzinyZmiany(k, st.sys, st.pierwsza);
    return g ? `${NAZWY[k]} od\u00a0${zegar(g.od)}` : NAZWY[k];
  };

  const rysujDzis = (st: Stan) => {
    const o = osoba(st);
    const kod = (d: string) => kodDnia(o.sys, o.start, d, o.zmienione);
    const dzisiaj = kod(dzis);
    w('wynik-tytul').textContent = typografia(`Dziś, ${dzienSlownie(dzis)}`);
    const wczoraj = dodajDni(dzis, -1);
    const naNocce = kod(wczoraj) === 'N' && minutyTeraz() < st.pierwsza;
    w('teraz').textContent = typografia(naNocce ? `Teraz: nocka ${Z_DNIA[dt(wczoraj)]}, do ${zegar(st.pierwsza)}.` : '');
    w('dzis').textContent = typografia(wielka(zGodzinami(dzisiaj, st)));
    const jutro = dodajDni(dzis, 1);
    w('jutro').textContent = typografia(`Jutro (${DNI[dt(jutro)]}): ${zGodzinami(kod(jutro), st)}.`);
    const wolne = najblizszeWolne(o, pracuje(dzisiaj) ? jutro : dzis);
    const praca = najblizszaZmiana(o, jutro);
    // Zwolnienie kończy się swoim dniem, nawet gdy zaraz po nim jest wolne z cyklu.
    let koniecL4 = dzis;
    while (kod(koniecL4) === 'L' && kod(dodajDni(koniecL4, 1)) === 'L') koniecL4 = dodajDni(koniecL4, 1);
    const koniec = dzisiaj === 'L' ? koniecL4 : wolne?.do;
    const doKiedy = !koniec ? '' : koniec === dzis ? (dzisiaj === 'L' ? 'L4 kończy się dziś.' : 'Wolne tylko dziś.') : `${dzisiaj === 'L' ? 'L4' : 'Wolne'} ${DO_DNIA[dt(koniec)]} ${dzienIMiesiac(koniec)} włącznie.`;
    w('wolne').textContent = typografia(
      !pracuje(dzisiaj)
        ? `${doKiedy}${praca ? ` Potem ${W_DNIU[dt(praca.data)]}${dniMiedzy(dzis, praca.data) > 6 ? ` ${dzienIMiesiac(praca.data)}` : ''} ${zPoczatkiem(praca.kod, st)}.` : ''}`
        : wolne
          ? `Najbliższe wolne: ${wolne.od === jutro ? 'jutro' : dzienSlownie(wolne.od)}, ${wolne.dni === 1 ? '1 dzień' : `${wolne.dni} dni`}.`
          : '',
    );
    w('swieta-blisko').replaceChildren(...najblizszeSwieta(o, dzis).map((x) => wierszSwieta(x, st)));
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
  const miesiac = (st: Stan, m: number) => {
    const o = osoba(st);
    const siatka = el('div', { klasa: 'siatka' }, [
      ...['pn', 'wt', 'śr', 'cz', 'pt', 'so', 'nd'].map((x) => el('span', { klasa: 'naglowek-dnia', tekst: x, atrybuty: { 'aria-hidden': 'true' } })),
      ...Array.from({ length: (dt(data(st.rok, m, 1)) + 6) % 7 }, () => el('span', { atrybuty: { 'aria-hidden': 'true' } })),
      ...Array.from({ length: dniWMiesiacu(st.rok, m) }, (_, j) => {
        const d = data(st.rok, m, j + 1);
        const k = kodDnia(o.sys, o.start, d, o.zmienione);
        const s = swieto(d);
        const b = el('button', { klasa: 'dzien', z: k, atrybuty: { type: 'button', 'data-dzien': d, 'aria-label': typografia(`${dzienSlownie(d)}: ${zGodzinami(k, st)}${s ? `, ${potocznie(s)}` : ''}${st.zmienione.has(d) ? ', wpisane ręcznie' : ''}`), tabindex: d === aktywny ? '0' : '-1' } }, [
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
  };
  /** Cały rok albo tylko miesiące, w których coś się zmieniło (na słabym telefonie różnica jest wyraźna). */
  const rysujMiesiace = (st: Stan, tylko?: Set<number>) => {
    if (!aktywny.startsWith(String(st.rok))) aktywny = dzis.startsWith(String(st.rok)) ? dzis : `${st.rok}-01-01`;
    const rzad = w('miesiace');
    if (tylko && rzad.children.length === 12) for (const m of tylko) rzad.children[m - 1].replaceWith(miesiac(st, m));
    else rzad.replaceChildren(...Array.from({ length: 12 }, (_, i) => miesiac(st, i + 1)));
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
      ...(r.urlop ? ([['Zmiany na urlopie', String(r.urlop)]] as [string, string][]) : []),
      ...(r.l4 ? ([['Dni L4', String(r.l4)]] as [string, string][]) : []),
    ];
    w('kafle').replaceChildren(...kafle.map(([n, v]) => el('div', {}, [el('dt', { tekst: n }), el('dd', { tekst: v })])));

    const c = cyklAWymiar(st.sys, o.start, st.rok);
    const zmian = Math.round(Math.abs(c.roznica) / st.sys.dlugosc);
    const dolozyc = c.wolneNalezne - c.wolneWCyklu;
    const etat = `pełny etat (${liczba(c.wymiar)} h)`;
    const wpisane = [...st.zmienione].filter(([d, k]) => k === 'W' && d.startsWith(String(st.rok)) && pracuje(kodZCyklu(st.sys, o.start, d))).length;
    const wpisaneOpis = wpisane ? ` Wpisane w kalendarzu: ${wpisane}.` : '';
    const wSobote = st.sys.tygodniami ? swietaOsoby(o, st.rok).filter((x) => dt(x.data) === 6) : [];
    w('wymiar').textContent = typografia(
      wSobote.length
        ? `W ${st.rok} roku ${odmiana(wSobote.length, ['święto wypada', 'święta wypadają', 'świąt wypada'])} w sobotę (${wSobote.map((x) => dzienIMiesiac(x.data)).join(', ')}). Przy pełnym etacie pracodawca daje za każde inny dzień wolny, bo święto w sobotę obniża wymiar czasu pracy (art. 130 § 2 Kodeksu pracy).${wpisaneOpis} Termin ustala zakład. Urlop to osobne dni.`
        : st.sys.dlugosc === 8 && !st.sys.tygodniami && dolozyc > 0
        ? `Sam cykl ma w ${st.rok} roku ${odmiana(c.wolneWCyklu, ['wolny dzień', 'wolne dni', 'wolnych dni'])}. Wolnych musi być co najmniej tyle, ile ma ktoś, kto pracuje od poniedziałku do piątku: ${c.wolneNalezne}. Dlatego zakład dokłada wolne do cyklu, przy pełnym etacie przez cały rok ok. ${odmiana(dolozyc, ['dzień', 'dni', 'dni'])}.${wpisaneOpis} Dokładną liczbę podadzą kadry, bo liczy się ją w okresach rozliczeniowych. Urlop to osobne dni.`
        : c.roznica >= st.sys.dlugosc
          ? `Sam cykl ma w ${st.rok} roku ${liczba(c.godziny)} h, o ${liczba(c.roznica)} h więcej niż ${etat}. Zakład zwykle wyrównuje to wolnymi, przy pełnym etacie przez cały rok ok. ${odmiana(zmian, ['dzień', 'dni', 'dni'])}.${wpisaneOpis} Dokładną liczbę podadzą kadry, bo liczy się ją w okresach rozliczeniowych. Urlop to osobne dni.`
          : c.roznica <= -st.sys.dlugosc
            ? `Sam cykl ma w ${st.rok} roku ${liczba(c.godziny)} h, o ${liczba(-c.roznica)} h mniej niż ${etat}. Zakład dopisuje wtedy dodatkowe zmiany albo ma krótszy tydzień pracy. Jak jest u Ciebie, powiedzą kadry.`
            : `Sam cykl ma w ${st.rok} roku ${liczba(c.godziny)} h, prawie tyle co ${etat}.`,
    );
    w<HTMLAnchorElement>('oferta').href = `/narzedzia/porownaj-oferty-pracy#zmiany=${zmianyZCyklu(st.sys.cykl, st.sys.dlugosc)}`;
    w('miesiace-tabela').replaceChildren(
      ...Array.from({ length: 12 }, (_, i) => {
        const p = podsumujMiesiac(o, st.rok, i + 1);
        return el('tr', {}, [
          el('th', { tekst: nazwaMiesiaca(i + 1), atrybuty: { scope: 'row' } }),
          ...[p.zmiany, p.godziny, p.nocki, p.godzinyNocne, p.niedziele, p.swieta, p.wolneWeekendy].map((x) => el('td', { tekst: liczba(x) })),
        ]);
      }),
    );
    w('swieta-tytul').textContent = typografia(`Święta w ${st.rok} roku`);
    w('swieta').replaceChildren(...swietaOsoby(o, st.rok).map((x) => wierszSwieta(x, st)));
  };
  const wierszSwieta = (x: { nazwa: string; data: string; kod: KodDnia }, st: Stan) =>
    el('li', {}, [
      el('span', { klasa: 'znak', tekst: x.kod === 'L' ? 'L4' : x.kod, z: x.kod, atrybuty: { 'aria-hidden': 'true' } }),
      el('span', { tekst: `${wielka(potocznie(x.nazwa))}, ${dzienSlownie(x.data)}: ${zPoczatkiem(x.kod, st)}` }),
    ]);

  const rysujLegende = (st: Stan) => {
    const o = osoba(st);
    const kody = kodyDoWyboru(st.sys).filter((k) => st.sys.cykl.includes(k) || k === 'U' || k === 'L' || [...st.zmienione.values()].includes(k));
    w('legenda').replaceChildren(...kody.map((k) => el('li', {}, [el('span', { klasa: 'znak', tekst: k === 'L' ? 'L4' : k, z: k, atrybuty: { 'aria-hidden': 'true' } }), el('span', { tekst: k === 'L' ? 'zwolnienie' : zGodzinami(k, o) })])));
  };

  /**
   * Co ma brygada, tak żeby każdy znalazł swoją: przy pracy tygodniami zmiana tygodnia, a gdy brygada ma dziś wolne, także
   * jej następna zmiana (przy 5 brygadach i przy 12 h wolne mają dziś dwie naraz).
   */
  const coMaBrygada = (st: Stan, i: number): { kod: KodDnia; opis: string } => {
    const start = startBrygady(st.sys, st.start, i);
    if (st.sys.tygodniami) {
      const t = zmianaTygodnia(st.sys, dzienCyklu(st.sys, start, dzis));
      return { kod: t.kod, opis: `${t.kiedy} ${NAZWY[t.kod]}` };
    }
    const kod = kodZCyklu(st.sys, start, dzis);
    if (pracuje(kod)) return { kod, opis: `dziś ${NAZWY[kod]}` };
    const dalej = najblizszaZmiana({ sys: st.sys, start, pierwsza: st.pierwsza }, dzis);
    const kiedy = dalej && (dniMiedzy(dzis, dalej.data) === 1 ? 'jutro' : `${W_DNIU[dt(dalej.data)]}${dniMiedzy(dzis, dalej.data) > 6 ? ` ${dzienIMiesiac(dalej.data)}` : ''}`);
    return { kod, opis: `dziś wolne${dalej ? `, ${kiedy} ${NAZWY[dalej.kod]}` : ''}` };
  };

  const rysujBrygady = (st: Stan) => {
    for (const e of korzen.querySelectorAll<HTMLElement>('[data-tylko-brygady]')) e.hidden = st.sys.brygady < 2;
    if (st.sys.brygady < 2) return;
    // Pól nazw nie budujemy od nowa podczas pisania: zostaje fokus i kursor.
    const pola = [...w('nazwy').querySelectorAll('input')];
    if (pola.length !== st.sys.brygady) {
      w('nazwy').replaceChildren(
        ...st.nazwy.map((n, i) => {
          const pole = el('input', { klasa: 'pole', atrybuty: { type: 'text', id: `k-nazwa-${i}`, name: `nazwa${i}`, maxlength: w('nazwy').dataset.maks!, autocomplete: 'off', 'data-nazwa': String(i) } });
          pole.value = n;
          return el('div', {}, [el('label', { klasa: 'etykieta-pola', atrybuty: { for: `k-nazwa-${i}` } }), pole]);
        }),
      );
    } else pola.forEach((p, i) => document.activeElement !== p && (p.value = st.nazwy[i]));
    w('nazwy').querySelectorAll('label').forEach((l, i) => (l.textContent = typografia(i === st.moja ? `Moja: ${coMaBrygada(st, i).opis}` : wielka(coMaBrygada(st, i).opis))));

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

  /** Pola formularza, adres i dzień, dla których ekran jest już narysowany (pageshow przychodzi też przy zwykłym wejściu). */
  const klucz = () => JSON.stringify([[...new FormData(form)], location.hash, dzis]);
  let narysowany = '';
  const rysuj = (tylko?: Set<number>) => {
    rysujEkran(tylko);
    narysowany = klucz();
  };
  const rysujEkran = (tylko?: Set<number>) => {
    const dlaBrygady = !!stan?.dlaBrygady;
    panelBrygady.hidden = !dlaBrygady;
    form.hidden = dlaBrygady;
    const gotowe = !!stan && !dlaBrygady;
    // Kto wraca z zakładki albo otwiera cudzy grafik, widzi od razu „Dziś”, a nie ustawienia.
    const zwiniety = gotowe && !kreator;
    w('pola').hidden = zwiniety;
    form.classList.toggle('kalkulator-zwiniety', zwiniety);
    w('zmien').hidden = !zwiniety;
    w('zmien-brygade').hidden = !stan?.wspolny;
    w('po-zmianie').hidden = !(kreator && !stan && odlozony?.zmienione.size);
    for (const e of korzen.querySelectorAll<HTMLElement>('[data-gotowe]')) e.hidden = !gotowe;
    if (!gotowe) rysujKartke(false);
    pokazGrupe();
    pokazWlasny();
    pokazMiejsca();
    ustawListy(stan?.rok ?? domyslnyRok(dzis));
    if (dlaBrygady) return rysujWyborBrygady(stan!);
    if (!stan) {
      w('wynik-tytul').textContent = 'Dziś';
      w('teraz').textContent = '';
      w('dzis').textContent = 'Wskaż swoje miejsce w cyklu';
      w('jutro').textContent = typografia('Jedno dotknięcie i masz kalendarz na cały rok.');
      w('wolne').textContent = '';
      return;
    }
    rysujDzis(stan);
    rysujLegende(stan);
    const miesiac = miesiace.rok === stan.rok ? widocznyMiesiac() : stan.rok === Number(dzis.slice(0, 4)) ? Number(dzis.slice(5, 7)) : 1;
    rysujMiesiace(stan, tylko);
    if (!tylko) pokazMiesiac(miesiac);
    miesiace.rok = stan.rok;
    rysujLiczby(stan);
    if (!tylko) rysujBrygady(stan);
    zapiszAdres();
    // Kod QR ma zadziałać także na hali przy słabym zasięgu: moduł pobieramy zawczasu.
    if (stan.sys.brygady > 1) setTimeout(() => void modulQr().catch(() => {}), 1500);
  };

  const rysujWyborBrygady = (st: Stan) => {
    const weekend = !!st.sys.tygodniami && [0, 6].includes(dt(dzis));
    w('brygada-opis').textContent = typografia(
      `${GRUPY[st.sys.grupa]}: ${st.sys.opis}. Dziś jest ${dzienSlownie(dzis)}. ${st.sys.tygodniami ? `Znajdź brygadę, która ${weekend ? 'w następnym tygodniu' : 'w tym tygodniu'} ma Twoją zmianę.` : 'Znajdź brygadę z Twoją dzisiejszą zmianą. Masz dziś wolne? Sprawdź, kiedy wracasz.'}`,
    );
    w('brygady-przyciski').replaceChildren(
      ...st.nazwy.map((n, i) => {
        const { kod, opis } = coMaBrygada(st, i);
        const wczoraj = kodZCyklu(st.sys, startBrygady(st.sys, st.start, i), dodajDni(dzis, -1));
        const naNocce = wczoraj === 'N' && minutyTeraz() < st.pierwsza ? `teraz na nocce do ${zegar(st.pierwsza)}, ` : '';
        return el('button', { klasa: 'brygada', atrybuty: { type: 'button', 'data-brygada': String(i) } }, [
          el('span', { klasa: 'znak', tekst: kod, z: kod, atrybuty: { 'aria-hidden': 'true' } }),
          el('span', {}, [el('strong', { tekst: `Brygada ${n}` }), el('span', { klasa: 'block', tekst: `${naNocce}${opis}${pracuje(kod) ? ` ${godziny(kod, st)}` : ''}` })]),
        ]);
      }),
    );
  };

  // --- Kartka do druku -----------------------------------------------------------------------------------------------

  const kartka = el('div', { klasa: 'kartka', atrybuty: { 'aria-hidden': 'true' } });
  document.body.append(kartka);
  let kartkaBrygad = false;

  /** Kartkę budujemy dopiero do druku: to kilkaset pól, a na ekranie jej nie widać. */
  const rysujKartke = (brygady: boolean, kod?: SVGElement) => {
    // Druk pokazuje samą kartkę tylko wtedy, gdy jest zbudowana: przeglądarka bez zdarzenia beforeprint wydrukuje zwykłą stronę.
    document.body.classList.toggle('druk-grafiku', !!stan && !stan.dlaBrygady);
    if (!stan || stan.dlaBrygady) return kartka.replaceChildren();
    const st = stan;
    const o = osoba(st);
    kartka.classList.toggle('kartka-brygad', brygady);
    const godzinyOpis = kodyDoWyboru(st.sys).filter((k) => pracuje(k) && st.sys.cykl.includes(k)).map((k) => `${k} ${zGodzinami(k, st)}`).join(' · ');
    const naglowek = el('div', { klasa: 'kartka-naglowek' }, [
      el('div', {}, [el('p', { klasa: 'kartka-tytul', tekst: brygady ? `Grafik brygad ${st.rok}` : `Mój grafik ${st.rok}` }), el('p', { tekst: `${GRUPY[st.sys.grupa]}: ${st.sys.opis}. ${godzinyOpis} · W wolne` })]),
      ...(kod ? [el('div', { klasa: 'kartka-kod' }, [el('p', { tekst: 'Zeskanuj i wybierz swoją brygadę: masz grafik w telefonie' }), kod])] : []),
    ]);
    const stopka = el('p', { klasa: 'kartka-stopka', tekst: `Ważny jest grafik z zakładu. Ta kartka pokazuje ${brygady ? 'sam cykl, bez dodatkowych wolnych i urlopów' : 'cykl i dni wpisane ręcznie'}. Niedziele i święta są podkreślone. Kalendarz: rytmhali.pl/grafik` });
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
            const td = el('td', {}, [el('span', { tekst: String(j + 1) }), el('small', { tekst: DNI_KROTKO[dt(d)] })]);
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
    const gdzie = brygady ? 'komunikat-brygady' : 'komunikat';
    let kod: SVGElement | undefined;
    if (brygady) {
      try {
        kod = await kodQr(linkBrygady(stan));
      } catch {
        if (oknoKodu.open) oknoKodu.close();
        return komunikat(gdzie, BRAK_KODU);
      }
    }
    kartkaBrygad = brygady;
    rysujKartke(brygady, kod);
    if (oknoKodu.open) oknoKodu.close();
    komunikat(gdzie, wAplikacji ? RADA_APLIKACJA : '');
    window.print();
  };
  // Druk z menu przeglądarki: kartka osoby. Po „Drukuj kartkę na tablicę” zostaje kartka brygad aż do następnego dotknięcia
  // strony, bo telefon potrafi zgłosić koniec druku, zanim naprawdę przygotuje podgląd.
  window.addEventListener('beforeprint', () => {
    if (!kartkaBrygad) rysujKartke(false);
  });
  for (const zdarzenie of ['pointerdown', 'keydown'] as const) document.addEventListener(zdarzenie, () => (kartkaBrygad = false), { capture: true });

  // --- Kod QR, link, plik ----------------------------------------------------------------------------------------------

  const BRAK_KODU = 'Kod QR się nie wczytał. Sprawdź internet i spróbuj jeszcze raz.';
  // Link od brygady przychodzi zwykle przez komunikator, a jego wbudowana przeglądarka często nie drukuje i nie pobiera.
  const wAplikacji = /FBAN|FBAV|FB_IAB|Instagram/.test(navigator.userAgent);
  const RADA_APLIKACJA = 'Nic się nie dzieje? Otwórz tę stronę w Chrome albo Safari (menu w rogu ekranu): przeglądarka w komunikatorze często nie drukuje i nie pobiera plików.';
  const modulQr = () => import('uqr');
  const kodQr = async (tekst: string) => {
    const { encode } = await modulQr();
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
    komunikat(
      'komunikat',
      `${wAplikacji ? `${RADA_APLIKACJA} ` : ''}Plik ma Twoje zmiany od ${od === dzis ? 'dziś' : '1 stycznia'} do końca ${st.rok} roku. iPhone: otwórz plik i dodaj wydarzenia. Android: otwórz go w kalendarzu telefonu; Kalendarz Google wczytuje pliki na komputerze. Dodajesz grafik drugi raz? Najpierw usuń stare zmiany.`,
    );
  };

  // --- Zmiana jednego dnia -----------------------------------------------------------------------------------------------

  let edytowany = '';
  const poleDo = oknoDnia.querySelector<HTMLInputElement>('#k-do')!;
  const bladDo = oknoDnia.querySelector<HTMLElement>('#k-do-blad')!;
  const najdalej = (d: string) => (dodajDni(d, MAKS_ZMIENIONYCH - 1) < `${ROK_DO}-12-31` ? dodajDni(d, MAKS_ZMIENIONYCH - 1) : `${ROK_DO}-12-31`);
  const otworzDzien = (d: string) => {
    if (!stan) return;
    edytowany = d;
    const o = osoba(stan);
    const zCyklu = kodZCyklu(o.sys, o.start, d);
    const teraz = kodDnia(o.sys, o.start, d, o.zmienione);
    w('okno-dzien-tytul').textContent = typografia(`${wielka(dzienSlownie(d))} ${d.slice(0, 4)}`);
    const s = swieto(d);
    w('okno-dzien-opis').textContent = typografia(`Z cyklu: ${zGodzinami(zCyklu, stan)}.${s ? ` ${wielka(potocznie(s))}.` : ''} Co masz naprawdę?`);
    poleDo.value = d;
    poleDo.min = d;
    poleDo.max = najdalej(d);
    pokazBlad(bladDo, null, poleDo);
    w('wybor-dnia').replaceChildren(
      ...kodyDoWyboru(o.sys).map((k) =>
        el('button', { klasa: 'wybor', atrybuty: { type: 'button', 'data-kod': k, 'aria-pressed': String(k === teraz), ...(k === teraz ? { autofocus: '' } : {}) } }, [el('span', { klasa: 'znak', tekst: k === 'L' ? 'L4' : k, z: k, atrybuty: { 'aria-hidden': 'true' } }), el('span', { klasa: k === 'L' ? 'sr-only' : '', tekst: NAZWY[k] })]),
      ),
    );
    oknoDnia.showModal();
  };
  const ustawDzien = (k: KodDnia | null) => {
    // Okno mogło zostać otwarte przy innym systemie (link otwarty w tle): „rano” nie ma sensu przy zmianach 12 h.
    if (!stan || !edytowany || (k && !kodPasuje(stan.sys, k))) return;
    const doDnia = poleDo.value;
    if (!poprawnaData(doDnia) || doDnia < edytowany || doDnia > najdalej(edytowany)) return pokazBlad(bladDo, `Wpisz dzień od ${dzienIMiesiac(edytowany)} ${edytowany.slice(0, 4)}, najdalej rok później.`, poleDo);
    const { zmienione, dni } = ustawDni(osoba(stan), edytowany, doDnia, k);
    if (zmienione.size > MAKS_ZMIENIONYCH) return pokazBlad(bladDo, `Kalendarz pamięta do ${MAKS_ZMIENIONYCH} wpisanych dni.`, poleDo);
    stan.zmienione = zmienione;
    aktywny = edytowany;
    oknoDnia.close();
    const miesiaceZakresu = new Set<number>();
    for (let d = edytowany; d <= doDnia; d = dodajDni(d, 1)) if (d.startsWith(String(stan.rok))) miesiaceZakresu.add(Number(d.slice(5, 7)));
    for (const b of w('miesiace').querySelectorAll<HTMLElement>('.dzien[tabindex="0"]')) b.tabIndex = -1;
    rysuj(miesiaceZakresu);
    const dzien = w('miesiace').querySelector<HTMLElement>(`[data-dzien="${aktywny}"]`);
    if (dzien) {
      dzien.tabIndex = 0;
      dzien.focus();
    }
    const zakres = edytowany === doDnia ? dzienSlownie(edytowany) : `od ${dzienIMiesiac(edytowany)} do ${dzienIMiesiac(doDnia)}`;
    const co = k === null ? 'z powrotem według cyklu' : NAZWY[k];
    const ile = edytowany === doDnia || k === null ? '' : k === 'L' ? ` (${odmiana(dni, ['dzień', 'dni', 'dni'])})` : ` (${odmiana(dni, ['zmiana', 'zmiany', 'zmian'])})`;
    w('komunikat-dnia').textContent = typografia(`${wielka(zakres)}: ${co}${ile}. Zmiana jest już w adresie strony. Masz tę stronę w zakładkach? Dodaj ją jeszcze raz, bo stara zakładka jej nie zna.`);
  };

  // --- Zdarzenia -----------------------------------------------------------------------------------------------------------

  /**
   * Formularz wskazuje inny cykl: dawne miejsce w cyklu przestaje obowiązywać. Grafik odkładamy, a adres zostaje stary, aż ktoś
   * wskaże nowe miejsce: przypadkowe dotknięcie innego cyklu niczego nie kasuje, a powrót do swojego przywraca wszystko.
   */
  const zmienCykl = () => {
    if (stan) odlozony = stan;
    const sys = systemZFormularza();
    stan = odlozony && sys && sys.id === odlozony.sys.id ? { ...odlozony, pierwsza: pierwszaZFormularza() ?? odlozony.pierwsza } : null;
    rysuj();
  };
  const fokus = (id: string) => {
    const e = korzen.querySelector<HTMLElement>(id)!;
    e.focus({ preventScroll: true });
    e.scrollIntoView({ block: 'start' });
  };
  const otworzKreator = () => {
    kreator = true;
    rysuj();
    fokus('#kalkulator-tytul');
  };
  const odNowa = () => {
    stan = odlozony = null;
    // Osobny wpis w historii: „Wstecz” oddaje grafik, gdy ktoś dotknął tego przez pomyłkę.
    history.pushState(null, '', location.pathname + location.search);
    otworzKreator();
  };
  const wskazDzien = (d: string) => {
    poleDnia.value = d;
    sprawdzPola();
    pokazMiejsca();
    (form.querySelector<HTMLElement>('[name="miejsce"]:checked') ?? form.querySelector<HTMLElement>('[name="miejsce"]'))?.focus({ preventScroll: true });
  };

  const wskazMiejsce = (poz: number) => {
    const sys = systemZFormularza();
    const d = wskazywanyDzien();
    const pierwsza = pierwszaZFormularza();
    if (!sys || !d || pierwsza === null) return;
    const poprzedni = stan ?? odlozony;
    const ten = poprzedni?.sys.id === sys.id ? poprzedni : null;
    const moj = startZPozycji(sys, d, poz);
    // Grafik z linku brygady: wskazane miejsce to inna brygada z tego samego grafiku, a nie przesunięcie wszystkich brygad.
    const nr_ = ten?.wspolny ? ten.nazwy.findIndex((_, i) => dzienCyklu(sys, startBrygady(sys, ten.start, i), d) === poz) : -1;
    const wspolny = nr_ >= 0;
    const moja = wspolny ? nr_ : ten && !ten.wspolny ? ten.moja : 0;
    stan = {
      sys,
      // Początek pierwszej brygady, tak żeby moja miała cykl, który właśnie wskazano.
      start: wspolny ? ten!.start : dodajDni(moj, moja * sys.przesuniecie),
      moja,
      nazwy: ten && (wspolny || !ten.wspolny) ? ten.nazwy : nazwyBrygad(sys),
      pierwsza,
      rok: poprzedni?.rok ?? domyslnyRok(dzis),
      // Urlop, L4 i zamiany zostają po zmianie cyklu albo miejsca; znika tylko to, co zgadza się już z nowym cyklem.
      zmienione: new Map([...(poprzedni?.zmienione ?? [])].filter(([dzien, k]) => kodPasuje(sys, k) && k !== kodZCyklu(sys, moj, dzien))),
      dlaBrygady: false,
      wspolny,
    };
    odlozony = null;
    rysuj();
    form.querySelector<HTMLInputElement>('[name="miejsce"]:checked')?.focus({ preventScroll: true });
  };

  form.addEventListener('change', (e) => {
    const pole = e.target as HTMLInputElement;
    const ok = sprawdzPola();
    if (pierwszaZFormularza() === null || !wskazywanyDzien()) form.querySelector<HTMLDetailsElement>('[data-szczegoly]')!.open = true;
    if (['grupa', 'system', 'dlugosc'].includes(pole.name)) return zmienCykl();
    if (pole.name === 'ile') {
      const sys = systemZFormularza();
      // Ten sam cykl, inna liczba brygad: moje miejsce zostaje.
      if (stan && sys) stan = { ...stan, sys, start: startBrygady(stan.sys, stan.start, stan.moja), moja: 0, nazwy: nazwyBrygad(sys), wspolny: false };
      return rysuj();
    }
    if (pole.name === 'dzien') return pokazMiejsca();
    if (pole.name === 'pierwsza') {
      if (ok && stan) stan.pierwsza = pierwszaZFormularza()!;
      return ok ? rysuj() : undefined;
    }
    if (pole.name === 'miejsce') wskazMiejsce(Number(pole.value));
  });
  form.addEventListener('input', (e) => {
    if (['dzien', 'pierwsza'].includes((e.target as HTMLInputElement).name)) sprawdzPola();
  });
  form.addEventListener('submit', (e) => e.preventDefault());

  korzen.addEventListener('click', (e) => {
    const cel = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (!cel) return;
    const dl = dlugoscWlasna();
    if (cel.dataset.dodaj || cel.hasAttribute('data-usun')) {
      const co = cel.dataset.dodaj;
      if (co && wlasne[dl].length >= MAKS_CYKL) return;
      wlasne[dl] = co ? wlasne[dl] + co : wlasne[dl].slice(0, -1);
      zmienCykl();
      return (form.querySelector<HTMLElement>(co ? `[data-dodaj="${co}"]` : '[data-usun]:not([disabled])') ?? form.querySelector<HTMLElement>('[data-dodaj]'))?.focus();
    }
    if (cel.dataset.litera) {
      const i = Number(cel.dataset.litera);
      const litery = dl === 12 ? 'DNW' : 'RPNW';
      wlasne[dl] = wlasne[dl].slice(0, i) + litery[(litery.indexOf(wlasne[dl][i]) + 1) % litery.length] + wlasne[dl].slice(i + 1);
      zmienCykl();
      return form.querySelector<HTMLElement>(`[data-litera="${i}"]`)?.focus();
    }
    if (cel.dataset.brygada && stan) {
      stan = { ...stan, moja: Number(cel.dataset.brygada), dlaBrygady: false, wspolny: true };
      kreator = false;
      ustawFormularz();
      // „Wstecz” wraca do wyboru brygady, gdy ktoś dotknął nie tej.
      zapiszAdres(true);
      rysuj();
      return fokus('#wynik-tytul');
    }
    if (cel.hasAttribute('data-od-nowa')) return odNowa();
    if (cel.hasAttribute('data-kreator')) return otworzKreator();
    if (cel.dataset.wskaz) return wskazDzien(cel.dataset.wskaz === 'wczoraj' ? dodajDni(dzis, -1) : dzis);
    if (cel.dataset.krokMiesiaca) return przesunMiesiac(Number(cel.dataset.krokMiesiaca));
    if (cel.dataset.dzien) return otworzDzien(cel.dataset.dzien);
    if (cel.dataset.kod) return ustawDzien(cel.dataset.kod as KodDnia);
    if (cel.hasAttribute('data-dzien-cykl')) return ustawDzien(null);
    if (cel.hasAttribute('data-zamknij')) return cel.closest('dialog')?.close();
    if (!stan) return;
    if (cel.hasAttribute('data-zmien-brygade')) {
      stan = { ...stan, dlaBrygady: true };
      zapiszAdres(true);
      rysuj();
      return fokus('#brygada-tytul');
    }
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
        return void kodQr(linkBrygady(stan)).then(
          (svg) => {
            komunikat('komunikat-brygady', '');
            w('kod').replaceChildren(svg);
            oknoKodu.showModal();
          },
          () => komunikat('komunikat-brygady', BRAK_KODU),
        );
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
    zapiszAdres();
  });

  // --- Adres, historia i upływ czasu ---------------------------------------------------------------------------------------

  /** Zakładka z zeszłego roku otwiera bieżący: grafik idzie dalej tym samym cyklem. */
  const rokNaDzis = (rok: number) => (Number.isNaN(rok) ? domyslnyRok(dzis) : Math.max(rok, Number(dzis.slice(0, 4))));
  const zAdresu = () => {
    const z = odczytajStan(location.hash);
    if (!z) return false;
    stan = { ...z, rok: rokNaDzis(z.rok) };
    odlozony = null;
    kreator = false;
    ustawFormularz();
    return true;
  };
  window.addEventListener('hashchange', () => {
    for (const okno of [oknoDnia, oknoKodu]) if (okno.open) okno.close();
    if (zAdresu()) return rysuj();
    // „Przejdź do treści” i spis treści zmieniają adres: grafik wraca do niego od razu, żeby nie zginął przy odświeżeniu.
    if (location.hash.length > 1) return zapiszAdres();
    stan = odlozony = null;
    kreator = true;
    rysuj();
  });
  // Kalendarz dodany do ekranu telefonu bywa otwarty całą dobę: po północy „dziś” to już następny dzień.
  const nowyDzien = () => {
    const teraz = dzisWPolsce();
    if (teraz !== dzis) {
      if (poleDnia.value === dzis) poleDnia.value = teraz;
      dzis = teraz;
      if (stan) stan.rok = rokNaDzis(stan.rok);
      return rysuj();
    }
    // Ten sam dzień, inna godzina: nocka mogła się skończyć.
    if (stan?.dlaBrygady) rysujWyborBrygady(stan);
    else if (stan) rysujDzis(stan);
  };
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && nowyDzien());
  // „Wstecz”: przeglądarka przywraca pola po swojemu. Prawdą jest adres, a gdy go jeszcze nie ma, wybrany cykl.
  liczPoPowrocie(() => {
    if (!poprawnaData(poleDnia.value)) poleDnia.value = dzis;
    nowyDzien();
    if (klucz() === narysowany) return;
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
