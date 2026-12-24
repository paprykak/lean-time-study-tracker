// Ekran porównania ofert: formularz → dwie oferty → tabela, zdanie z odpowiedzią i pytania przed podpisem. Stan jest w adresie
// po „#” (oferta.ts), więc zakładka i wysłany link pokazują to samo. Teksty wstawiamy przez textContent.
import { LATA, PLACA_MINIMALNA } from '../../data/prawo';
import { domyslnyRok } from '../../lib/narzedzia/brygady';
import { liczPoPowrocie, pokazBlad } from '../../lib/narzedzia/formularz';
import { liczba, wpisanaLiczba, zl } from '../../lib/narzedzia/format';
import {
  NAZWY_DOMYSLNE, ZAKRESY, ZMIANY, bladOferty, dodatekUstawowy, naReke, oczyscNazweOferty, odczytajPorownanie, policzOferte, porownaj, zapiszPorownanie,
  type BladOferty, type Oferta, type Porownanie, type Uwaga, type WynikOferty, type Za, type Zmiany,
} from '../../lib/narzedzia/oferta';
import { dzisWPolsce } from '../../lib/narzedzia/terminy';
import { odmiana } from '../../lib/redakcja';
import { typografia } from '../../lib/typografia.mjs';

/** Rok rozliczenia: jak w kalendarzu brygadowym, ale najwyżej ostatni z ogłoszoną płacą minimalną. */
export const rokPorownania = (dzis: string) => Math.min(domyslnyRok(dzis), LATA.at(-1)!);

const cale = (x: number) => `${Math.round(x).toLocaleString('pl-PL')} zł`;

/** Pytania i ostrzeżenia do oferty, zwykłymi słowami. */
export function tekstUwagi(u: Uwaga, o: Oferta, w: WynikOferty, rok: number): string {
  const min = PLACA_MINIMALNA[rok];
  const noc = zl(dodatekUstawowy(rok));
  switch (u) {
    case 'ponizejMinimum':
      return o.umowa === 'praca'
        ? `To mniej niż płaca minimalna: ${zl(min.miesiecznie * Math.min(1, o.tydzien / 40))} brutto na miesiąc w ${rok} roku. Zapytaj, skąd różnica.`
        : `To mniej niż minimalna stawka na zleceniu: ${zl(min.stawkaGodzinowa)} brutto za godzinę w ${rok} roku.`;
    case 'minimumZPremia':
      return `Sama podstawa to mniej niż płaca minimalna: ${zl(min.miesiecznie * Math.min(1, o.tydzien / 40))} brutto. Gdy premii nie będzie, zakład musi dopłacić różnicę.`;
    case 'premia':
      return `Premii ${cale(o.premia)} brutto nie liczymy, bo nie masz jej na piśmie. Z nią wyszłoby ${cale(w.naRekeZPremia ?? w.naReke)} na rękę. Zapytaj, od czego zależy i czy będzie w umowie albo regulaminie.`;
    case 'zlecenie':
      return 'Zlecenie nie daje płatnego urlopu ani dodatków z Kodeksu pracy za noc i nadgodziny. Zasiłek na L4 dostaniesz tylko z dobrowolnym ubezpieczeniem chorobowym.';
    case 'student':
      return 'Uczeń i student do 26 lat nie płacą na zleceniu składek ani podatku. Nie mają za to płatnego urlopu ani zasiłku na L4, a ten czas nie liczy się do emerytury.';
    case 'noc':
      return o.umowa === 'praca'
        ? `Dodatek za noc liczymy najniższy z Kodeksu pracy: średnio ${noc} brutto za godzinę. Zapytaj, czy zakład płaci więcej.`
        : 'Dodatku za noc nie podano, więc go nie liczymy. Na zleceniu dostaniesz go tylko wtedy, gdy jest w umowie.';
    case 'nocPonizej':
      return `Podany dodatek za noc jest niższy niż najniższy z Kodeksu pracy, więc liczymy ten z Kodeksu: średnio ${noc} brutto za godzinę.`;
    case 'przerwa':
      return o.umowa === 'praca' && o.przerwa > 60
        ? 'Na etacie niepłatna przerwa może trwać najwyżej 60 minut (art. 141 Kodeksu pracy).'
        : `Niepłatna przerwa to dodatkowo ok. ${odmiana(Math.round(((w.godzinPracy / ZMIANY[o.zmiany].dlugosc) * o.przerwa) / 60), ['godzina', 'godziny', 'godzin'])} w pracy na miesiąc.`;
    case 'prog':
      return 'Przy takiej kwocie pod koniec roku wejdziesz w drugi próg podatkowy (120 000 zł), więc na rękę będzie wtedy mniej.';
    case 'limitUlgi':
      return 'Do 26 lat podatku nie ma do 85 528 zł przychodu w roku. Przy takiej kwocie pod koniec roku dojdzie podatek.';
  }
}

const KOMUNIKATY: Record<BladOferty, (o: Oferta) => string> = {
  kwota: (o) => (o.za === 'hb' || o.za === 'hn' ? 'Wpisz stawkę za godzinę, na przykład 36,50.' : 'Wpisz kwotę na miesiąc, na przykład 5800.'),
  dojazd: () => `Wpisz minuty w jedną stronę: od 0 do ${ZAKRESY.dojazd[1]}.`,
  koszt: () => `Wpisz koszt dojazdów na miesiąc: od 0 do ${ZAKRESY.koszt[1]} zł.`,
  noc: () => `Wpisz dodatek w złotych za godzinę, do ${ZAKRESY.noc[1]}, albo zostaw puste pole.`,
  premia: () => `Wpisz premię na miesiąc: od 0 do ${liczba(ZAKRESY.premia[1])} zł.`,
  przerwa: () => `Wpisz minuty przerwy na zmianie: od 0 do ${ZAKRESY.przerwa[1]}.`,
  tydzien: (o) => (o.umowa === 'praca' ? 'Na etacie wpisz od 1 do 40 godzin na tydzień. Nadgodziny policzysz osobno.' : 'Wpisz od 1 do 60 godzin na tydzień.'),
};
const POLA: Record<BladOferty, string> = { kwota: 'kwota', dojazd: 'dojazd', koszt: 'koszt', noc: 'noc', premia: 'premia', przerwa: 'przerwa', tydzien: 'tydzien' };
const LITERY = ['a', 'b'] as const;

export function uruchomPorownanie(korzen: HTMLElement) {
  const form = korzen.querySelector<HTMLFormElement>('form')!;
  const w = <T extends HTMLElement = HTMLElement>(k: string) => korzen.querySelector<T>(`[data-w="${k}"]`)!;
  const el = (n: string) => form.elements.namedItem(n) as HTMLInputElement;
  const wartosc = (n: string) => String(new FormData(form).get(n) ?? '');
  const pisz = (e: HTMLElement, t: string) => {
    const tekst = typografia(t);
    if (e.textContent !== tekst) e.textContent = tekst;
  };
  const dzis = dzisWPolsce();
  const rok = rokPorownania(dzis);
  let przyklad = true;

  const oferta = (x: 'a' | 'b', i: 0 | 1): Oferta => {
    // Puste pole dodatku to „nie podano”, a puste pole kosztu, premii i przerwy to zero.
    const liczbaZ = (n: string, puste: number) => (el(`${x}-${n}`).value.trim() ? wpisanaLiczba(el(`${x}-${n}`).value) : puste);
    return {
      nazwa: oczyscNazweOferty(el(`${x}-nazwa`).value) || NAZWY_DOMYSLNE[i],
      umowa: wartosc(`${x}-umowa`) === 'zlecenie' ? 'zlecenie' : 'praca',
      kwota: liczbaZ('kwota', Number.NaN),
      za: wartosc(`${x}-za`) as Za,
      zmiany: wartosc(`${x}-zmiany`) as Zmiany,
      tydzien: liczbaZ('tydzien', Number.NaN),
      noc: el(`${x}-noc`).value.trim() ? wpisanaLiczba(el(`${x}-noc`).value) : null,
      premia: liczbaZ('premia', 0),
      premiaPewna: el(`${x}-pewna`).checked,
      dojazd: liczbaZ('dojazd', 0),
      koszt: liczbaZ('koszt', 0),
      przerwa: liczbaZ('przerwa', 0),
    };
  };

  const przelicz = () => {
    const kandydat = { wiek: wartosc('wiek') as Porownanie['kandydat']['wiek'], urlop: Number(wartosc('urlop')) as 20 | 26 };
    const oferty = LITERY.map((x, i) => oferta(x, i as 0 | 1)) as [Oferta, Oferta];
    let zle = false;
    LITERY.forEach((x, i) => {
      const o = oferty[i];
      const blad = bladOferty(o);
      if (blad) zle = true;
      // Pole z błędem w zwiniętych szczegółach musi być widoczne.
      if (blad && ['noc', 'premia', 'przerwa', 'tydzien'].includes(blad)) form.querySelector<HTMLDetailsElement>(`[data-wiecej="${x}"]`)!.open = true;
      pokazBlad(w(`blad-${x}`), blad ? KOMUNIKATY[blad](o) : null, blad ? el(`${x}-${POLA[blad]}`) : undefined);
      w(`pewna-${x}`).hidden = !(o.premia > 0);
      w(`noc-${x}`).hidden = ZMIANY[o.zmiany].nocki === 0;
    });
    w('przyklad').hidden = !przyklad;
    w('szczegoly').hidden = zle;
    if (zle) {
      pisz(w('glowne'), '—');
      pisz(w('dalej'), 'Popraw zaznaczone pole.');
      return;
    }
    const wyniki = oferty.map((o) => policzOferte(o, kandydat, rok)) as [WynikOferty, WynikOferty];
    const nazwy = (oferty[0].nazwa === oferty[1].nazwa ? NAZWY_DOMYSLNE : [oferty[0].nazwa, oferty[1].nazwa]) as readonly [string, string];
    const z = porownaj(wyniki[0], wyniki[1], nazwy);
    pisz(w('glowne'), z.glowne);
    pisz(w('dalej'), z.dalej);
    const wiersze: [string, (r: WynikOferty, i: number) => string][] = [
      ['zostaje', (r) => cale(r.zostaje)],
      ['drzwi', (r) => zl(r.odDrzwi)],
      ['reka', (r) => cale(r.naReke)],
      ['godzina', (r) => zl(r.zaGodzinePracy)],
      ['brutto', (r) => cale(r.brutto)],
      ['poza', (r) => `${Math.round(r.godzinPozaDomem)} h`],
      ['nocki', (r) => liczba(Math.round(r.nocki * 10) / 10)],
    ];
    LITERY.forEach((x, i) => {
      pisz(w(`nazwa-${x}`), nazwy[i]);
      pisz(w(`pytania-tytul-${x}`), nazwy[i]);
      for (const [k, f] of wiersze) pisz(w(`${k}-${x}`), f(wyniki[i], i));
      const uwagi = wyniki[i].uwagi.map((u) => tekstUwagi(u, oferty[i], wyniki[i], rok));
      const lista = w(`pytania-${x}`);
      const tekst = uwagi.length ? uwagi : ['Nic nie budzi pytań. Poproś o stawkę, premię i godziny na piśmie.'];
      if ([...lista.children].map((c) => c.textContent).join() !== tekst.map((t) => typografia(t)).join()) lista.replaceChildren(...tekst.map((t) => Object.assign(document.createElement('li'), { textContent: typografia(t) })));
    });
    // Lepsza kwota w wierszu jest pogrubiona i opisana słowem dla czytnika.
    for (const [k, lepsza] of [['zostaje', wyniki[1].zostaje - wyniki[0].zostaje], ['drzwi', wyniki[1].odDrzwi - wyniki[0].odDrzwi]] as const) {
      LITERY.forEach((x, i) => w(`${k}-${x}`).classList.toggle('lepsza', (i ? lepsza : -lepsza) > 0.01));
    }
    if (!przyklad) {
      const cel = `#${zapiszPorownanie({ kandydat, oferty })}`;
      if (location.hash !== cel) history.replaceState(history.state, '', cel);
    }
  };

  const zAdresu = (): boolean => {
    const p = odczytajPorownanie(location.hash);
    if (!p) return false;
    const zaznacz = (n: string, v: string) => {
      const r = form.querySelector<HTMLInputElement>(`[name="${n}"][value="${CSS.escape(v)}"]`);
      if (r) r.checked = true;
    };
    const liczbaPola = (x: number) => String(x).replace('.', ',');
    el('wiek').value = p.kandydat.wiek;
    el('urlop').value = String(p.kandydat.urlop);
    LITERY.forEach((x, i) => {
      const o = p.oferty[i];
      zaznacz(`${x}-umowa`, o.umowa);
      el(`${x}-nazwa`).value = o.nazwa;
      el(`${x}-kwota`).value = liczbaPola(o.kwota);
      el(`${x}-za`).value = o.za;
      el(`${x}-zmiany`).value = o.zmiany;
      el(`${x}-tydzien`).value = liczbaPola(o.tydzien);
      el(`${x}-noc`).value = o.noc === null ? '' : liczbaPola(o.noc);
      el(`${x}-premia`).value = o.premia ? liczbaPola(o.premia) : '';
      el(`${x}-pewna`).checked = o.premiaPewna;
      el(`${x}-dojazd`).value = liczbaPola(o.dojazd);
      el(`${x}-koszt`).value = o.koszt ? liczbaPola(o.koszt) : '';
      el(`${x}-przerwa`).value = o.przerwa ? liczbaPola(o.przerwa) : '';
      form.querySelector<HTMLDetailsElement>(`[data-wiecej="${x}"]`)!.open = o.noc !== null || o.premia > 0 || o.przerwa > 0 || o.tydzien !== 40;
    });
    przyklad = false;
    return true;
  };
  /** Z kalendarza brygadowego: #zmiany=trzy ustawia zmiany w obecnej pracy. */
  const zKalendarza = () => {
    const m = /^#zmiany=([a-z0-9]+)$/.exec(location.hash);
    if (m && Object.hasOwn(ZMIANY, m[1])) el('a-zmiany').value = m[1];
  };

  const zmiana = (e: Event) => {
    if ((e.target as HTMLInputElement).name) przyklad = false;
    przelicz();
  };
  form.addEventListener('input', zmiana);
  form.addEventListener('change', zmiana);
  form.addEventListener('submit', (e) => e.preventDefault());

  w('wyslij').addEventListener('click', async () => {
    const url = location.href;
    const komunikat = w('komunikat');
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try {
        await navigator.share({ title: 'Porównanie ofert pracy', url });
        return pisz(komunikat, '');
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      pisz(komunikat, 'Link skopiowany. Wklej go w wiadomości.');
    } catch {
      pisz(komunikat, `Skopiuj ten link: ${url}`);
    }
  });

  window.addEventListener('hashchange', () => {
    if (zAdresu() || !przyklad) przelicz();
  });
  liczPoPowrocie(() => {
    // „Wstecz”: prawdą jest adres, a bez niego pola przywrócone przez przeglądarkę.
    zAdresu();
    przelicz();
  });
  zKalendarza();
  zAdresu();
  przelicz();
}

export { naReke };
