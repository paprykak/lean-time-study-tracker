// Ekran porównania ofert: formularz → dwie oferty → zdanie z odpowiedzią, tabela, fakty i pytania na rozmowę. Stan jest
// w adresie po „#” (oferta.ts), więc zakładka i wysłany link pokazują to samo. Teksty wstawiamy przez textContent.
import { LATA, PLACA_MINIMALNA } from '../../data/prawo';
import { domyslnyRok } from '../../lib/narzedzia/brygady';
import { liczPoPowrocie, pokazBlad } from '../../lib/narzedzia/formularz';
import { liczba, wpisanaLiczba, zl } from '../../lib/narzedzia/format';
import {
  NAZWY_DOMYSLNE, PIERWSZA_OFERTA, ZAKRESY, ZMIANY, bladOferty, coWNajlepszym, dodatekNajnizszy, dodatekUstawowy, etatAZlecenie, kwotaZOgloszenia, oczyscNazweOferty, odczytajPorownanie, podanoNaReke, policzOferte, porownaj, roznicaKrotko,
  zapisKwoty, zaZKwoty, zapiszPorownanie, zdanieNajlepiej, type BladOferty, type Kandydat, type Oferta, type WynikOferty, type Za, type Zmiany,
} from '../../lib/narzedzia/oferta';
import { dzisWPolsce } from '../../lib/narzedzia/terminy';
import { odmiana } from '../../lib/redakcja';
import { typografia } from '../../lib/typografia.mjs';

/** Rok rozliczenia: jak w kalendarzu brygadowym, ale najwyżej ostatni z ogłoszoną płacą minimalną. */
export const rokPorownania = (dzis: string) => Math.min(domyslnyRok(dzis), LATA.at(-1)!);

const cale = (x: number) => `${Math.round(x).toLocaleString('pl-PL')} zł`;
const godzinowa = (za: Za) => za === 'hb' || za === 'hn';

/** Ostrzeżenie widoczne od razu pod odpowiedzią: podstawa niższa, niż pozwala prawo. */
export function ostrzezenie(o: Oferta, w: WynikOferty, rok: number): string {
  const min = PLACA_MINIMALNA[rok];
  const etat = `${zl(min.miesiecznie * Math.min(1, o.tydzien / 40))} brutto na miesiąc`;
  if (w.minimum === 'ponizej') return `Uwaga, ${o.nazwa}: to mniej niż najniższa stawka na zleceniu: ${zl(min.stawkaGodzinowa)} brutto za godzinę w ${rok} roku.`;
  if (w.minimum === 'wyrownanie') return `${o.nazwa}: w ${rok} roku musi być co najmniej ${etat}, więc tyle liczymy.`;
  if (w.minimum === 'sprawdz') return `${o.nazwa}: wychodzi ok. ${cale(w.podana.podstawa)} brutto podstawy, a płaca minimalna to ${etat}. Sprawdź kwotę brutto w umowie. Przelew bywa niższy przez PPK albo brak PIT-2, a kwota z ogłoszenia może nie mieć nocek.`;
  return '';
}

/** Samo „do” w ogłoszeniu: co przyjmujemy w głównym wyniku. */
export const tylkoDo = (o: Oferta, w: WynikOferty) =>
  o.od === null && w.najlepiej && w.minimum !== 'ponizej'
    ? `${o.nazwa}: ogłoszenie podaje tylko „${zapisKwoty(o)}”, więc liczymy najniższą stawkę, ${o.umowa === 'praca' ? `${cale(w.podstawa)} brutto na miesiąc` : `${zl(w.stawka)} brutto za godzinę`}.`
    : '';

/** Co warto wiedzieć o ofercie: skąd bierze się wynik i czego umowa nie daje. */
export function fakty(o: Oferta, w: WynikOferty, k: Kandydat, rok: number): string[] {
  const nocki = ZMIANY[o.zmiany].nocki > 0;
  const noc = zl(dodatekUstawowy(rok));
  const f: string[] = [];
  if (podanoNaReke(o.za)) f.push(`${godzinowa(o.za) ? `${liczba(o.od ?? o.do!)} zł na rękę to u Ciebie ok. ${zl(w.podana.stawka)} brutto za godzinę` : `${cale(o.od ?? o.do!)} na rękę to u Ciebie ok. ${cale(w.podana.podstawa)} brutto podstawy na miesiąc`}${nocki && o.umowa === 'praca' ? ', a do tego dodatek za noc. Kwotę na rękę traktujemy jak cały przelew, razem z nockami' : ''}.`);
  if (o.premia > 0 && !o.premiaPewna) f.push('Premii nie ma w głównym wyniku, bo nie masz jej na piśmie.');
  if (o.umowa === 'zlecenie') {
    f.push('Na zleceniu wolne dni są bez pieniędzy, dlatego na miesiąc wychodzi mniej, niż wynikałoby ze stawki.');
    f.push(k.wiek === 'student' ? 'Na studiach i w szkole do 26 lat nie płacisz na zleceniu składek ani podatku, ale za L4 nic nie dostaniesz.' : 'Za L4 nic nie dostaniesz, jeśli nie zgłosisz się do dobrowolnego chorobowego. A i wtedy zwykle dopiero po 90 dniach.');
  }
  if (nocki && (o.umowa === 'zlecenie' || !podanoNaReke(o.za))) {
    if (o.umowa === 'zlecenie') {
      if (o.noc === null) f.push('Dodatku za noc nie podano, więc go nie liczymy. Na zleceniu jest tylko wtedy, gdy zapisano go w umowie.');
    } else if (o.noc === null) f.push(`Dodatek za noc liczymy najniższy z Kodeksu pracy: średnio ${noc} brutto za godzinę.`);
    else if (o.noc < dodatekNajnizszy(rok)) f.push(`Podany dodatek za noc jest niższy niż najniższy z Kodeksu pracy, więc liczymy ten z Kodeksu: średnio ${noc} brutto za godzinę.`);
  }
  if (o.przerwa > 0) f.push(o.umowa === 'praca' && o.przerwa > 60 ? 'Na etacie niepłatna przerwa może trwać najwyżej 60 minut (art. 141 Kodeksu pracy).' : `Niepłatna przerwa to ok. ${odmiana(Math.round((w.dojazdow * o.przerwa) / 60), ['godzina', 'godziny', 'godzin'])} na miesiąc w zakładzie za darmo.`);
  if (w.prog) f.push('Część roku wypada w drugim progu podatkowym (120 000 zł). Wynik to uwzględnia, ale pod koniec roku przelew będzie niższy.');
  if (w.limitUlgi) f.push('Do 26 lat podatku nie ma do 85 528 zł przychodu w roku. Pod koniec roku zakład może pobrać zaliczkę, często do odzyskania w rozliczeniu rocznym.');
  return f;
}

/** Pytania, które da się zadać na głos na rozmowie albo przez telefon. */
export function pytania(o: Oferta, w: WynikOferty): string[] {
  const nocki = ZMIANY[o.zmiany].nocki > 0;
  const p: string[] = [];
  if (o.do !== null || o.premia > 0) p.push('Ile wynosi sama podstawa brutto, bez premii?');
  if (o.premia > 0 && !o.premiaPewna) p.push('Od czego zależy premia i gdzie to jest zapisane?');
  if (podanoNaReke(o.za)) p.push(`Jaka kwota brutto będzie w umowie? Mnie wychodzi ok. ${godzinowa(o.za) ? `${zl(w.podana.stawka)} za godzinę` : `${cale(w.podana.podstawa)} na miesiąc`}${nocki && o.umowa === 'praca' ? ', bez nocek' : ''}.`);
  if (nocki) p.push(o.umowa === 'praca' ? 'Ile płacicie za godzinę w nocy?' : 'Czy za noc jest dodatek i ile wynosi?');
  p.push(['dzien', 'dwie', 'd12', 'n8', 'n12'].includes(o.zmiany) ? 'Ile sobót i niedziel wypada w miesiącu?' : 'Jaki jest cykl zmian i ile sobót i niedziel wypada w miesiącu?');
  p.push('Ile jest nadgodzin i jak je płacicie?');
  p.push('Kto podpisuje ze mną umowę: zakład czy agencja?');
  if (o.umowa === 'zlecenie') p.push('Kiedy mogę przejść na umowę o pracę?');
  return p;
}

const KOMUNIKATY: Record<BladOferty, (o: Oferta) => string> = {
  kwota: (o) => {
    const x = o.od ?? o.do ?? 0;
    if (x > ZAKRESY.godzinowa[1] && godzinowa(o.za)) return 'To wygląda na kwotę za miesiąc. Zmień wybór w polu „Co to za kwota?”.';
    if (x > 0 && x < ZAKRESY.miesieczna[0] && !godzinowa(o.za)) return 'To wygląda na stawkę za godzinę. Zmień wybór w polu „Co to za kwota?”.';
    return godzinowa(o.za) ? 'Wpisz stawkę tak, jak w ogłoszeniu: 36,50 albo 35–38, albo do 38.' : 'Wpisz kwotę tak, jak w ogłoszeniu: 5800 albo 6400–7100, albo do 7100.';
  },
  dojazd: () => `Wpisz minuty w jedną stronę: od 0 do ${ZAKRESY.dojazd[1]}.`,
  koszt: () => `Wpisz koszt dojazdów: od 0 do ${ZAKRESY.koszt[1]} zł.`,
  noc: () => `Wpisz dodatek w złotych za godzinę, do ${ZAKRESY.noc[1]}, albo zostaw puste pole.`,
  premia: (o) => `Wpisz premię: od 0 do ${liczba(o.premiaZa === 'h' ? ZAKRESY.noc[1] : ZAKRESY.premia[1])} zł.`,
  inne: () => `Wpisz kwotę na rękę: od 0 do ${ZAKRESY.inne[1]} zł.`,
  przerwa: () => `Wpisz minuty przerwy na zmianie: od 0 do ${ZAKRESY.przerwa[1]}.`,
  tydzien: (o) => (o.umowa === 'praca' ? 'Na etacie wpisz od 1 do 40 godzin na tydzień. Nadgodziny policzysz osobno.' : 'Wpisz od 1 do 60 godzin na tydzień.'),
};
const LITERY = ['a', 'b'] as const;
type Litera = (typeof LITERY)[number];
/** Pola, które na początku mają liczby z przykładu, i ich nazwy w zdaniu. */
const Z_PRZYKLADU = { kwota: 'kwota', dojazd: 'dojazd', koszt: 'koszt dojazdów' } as const;

export function uruchomPorownanie(korzen: HTMLElement) {
  const form = korzen.querySelector<HTMLFormElement>('form')!;
  const w = <T extends HTMLElement = HTMLElement>(k: string) => korzen.querySelector<T>(`[data-w="${k}"]`)!;
  const el = (n: string) => form.elements.namedItem(n) as HTMLInputElement;
  const wartosc = (n: string) => String(new FormData(form).get(n) ?? '');
  const pisz = (e: HTMLElement, t: string) => {
    const tekst = typografia(t);
    if (e.textContent !== tekst) e.textContent = tekst;
  };
  const wypiszListe = (lista: HTMLElement, teksty: string[]) => {
    const t = teksty.map((x) => typografia(x));
    if ([...lista.children].map((c) => c.textContent).join('\n') !== t.join('\n')) lista.replaceChildren(...t.map((x) => Object.assign(document.createElement('li'), { textContent: x })));
  };
  const rok = rokPorownania(dzisWPolsce());
  /** Pola, w których nadal stoją liczby z przykładu. */
  const zPrzykladu = new Set(LITERY.flatMap((x) => Object.keys(Z_PRZYKLADU).map((p) => `${x}-${p}`)));
  const samPrzyklad = () => zPrzykladu.size === LITERY.length * Object.keys(Z_PRZYKLADU).length && !ruszone;
  let ruszone = false;
  /** Formularz zwinięty: ktoś otworzył link albo zakładkę i ma zobaczyć wynik. */
  let zwiniety = false;
  /** Treść wiadomości do wysłania razem z linkiem. */
  let ostatnie: string | null = null;

  const domyslnaNazwa = (i: number) => (i ? NAZWY_DOMYSLNE[1] : wartosc('tryb') === 'o' ? PIERWSZA_OFERTA : NAZWY_DOMYSLNE[0]);
  const oferta = (x: Litera, i: number): Oferta => {
    // Puste pole dodatku to „nie podano”, a puste pole kosztu, premii i przerwy to zero.
    // Zaokrąglamy do grosza: dłuższe ułamki (34,5238 z kalkulatora) nie mieszczą się w zapisie adresu.
    const doGrosza = (v: number) => Math.round(v * 100) / 100;
    const liczbaZ = (n: string, puste: number) => (el(`${x}-${n}`).value.trim() ? doGrosza(wpisanaLiczba(el(`${x}-${n}`).value)) : puste);
    const kwota = kwotaZOgloszenia(el(`${x}-kwota`).value);
    const za = wartosc(`${x}-za`) as Za;
    const umowa = wartosc(`${x}-umowa`) === 'zlecenie' ? 'zlecenie' : 'praca';
    const zmiany = wartosc(`${x}-zmiany`) as Zmiany;
    // Ukryte pole dodatku nie może mieć błędu ani wpływać na wynik.
    const bezNocy = ZMIANY[zmiany].nocki === 0 || (umowa === 'praca' && podanoNaReke(za)) || !el(`${x}-noc`).value.trim();
    return {
      nazwa: oczyscNazweOferty(el(`${x}-nazwa`).value) || domyslnaNazwa(i),
      umowa,
      od: kwota?.od == null ? null : doGrosza(kwota.od),
      do: kwota?.do == null ? null : doGrosza(kwota.do),
      za,
      zmiany,
      tydzien: liczbaZ('tydzien', Number.NaN),
      noc: bezNocy ? null : doGrosza(wpisanaLiczba(el(`${x}-noc`).value)),
      premia: liczbaZ('premia', 0),
      premiaZa: wartosc(`${x}-premiaZa`) as 'm' | 'h',
      premiaPewna: el(`${x}-pewna`).checked,
      inne: liczbaZ('inne', 0),
      dojazd: liczbaZ('dojazd', 0),
      koszt: liczbaZ('koszt', 0),
      kosztZa: wartosc(`${x}-kosztZa`) as 'd' | 'm',
      przerwa: liczbaZ('przerwa', 0),
    };
  };

  const opiszPrzyklad = () => {
    w('przyklad').hidden = !zPrzykladu.size;
    if (!zPrzykladu.size) return;
    if (samPrzyklad()) return pisz(w('przyklad-tekst'), 'Liczby w polach to zmyślony przykład. Wpisz swoje.');
    const czesci = LITERY.flatMap((x, i) => {
      const p = Object.entries(Z_PRZYKLADU).filter(([k]) => zPrzykladu.has(`${x}-${k}`)).map(([, n]) => n);
      return p.length ? [`${domyslnaNazwa(i)}: ${p.join(', ')}`] : [];
    });
    pisz(w('przyklad-tekst'), `Z przykładu są jeszcze: ${czesci.join('; ')}.`);
  };

  const przelicz = () => {
    const kandydat: Kandydat = { wiek: wartosc('wiek') as Kandydat['wiek'], urlop: Number(wartosc('urlop')) as 20 | 26 };
    const zPraca = wartosc('tryb') !== 'o';
    const oferty = LITERY.map(oferta) as [Oferta, Oferta];
    let zle = false;
    pisz(w('legenda-a'), domyslnaNazwa(0));
    pisz(w('kwota-etykieta-a'), zPraca ? 'Ile masz teraz' : 'Kwota z ogłoszenia');
    LITERY.forEach((x, i) => {
      const o = oferty[i];
      const blad = bladOferty(o);
      if (blad) zle = true;
      // Pole z błędem w zwiniętych szczegółach musi być widoczne.
      if (blad && !['kwota', 'dojazd', 'koszt'].includes(blad)) form.querySelector<HTMLDetailsElement>(`[data-wiecej="${x}"]`)!.open = true;
      // Komunikat o kwocie stoi tuż pod nią: na telefonie koniec karty jest poza ekranem.
      pokazBlad(w(`blad-kwoty-${x}`), blad === 'kwota' ? KOMUNIKATY.kwota(o) : null, el(`${x}-kwota`));
      const inny = blad && blad !== 'kwota' ? blad : null;
      pokazBlad(w(`blad-${x}`), inny ? KOMUNIKATY[inny](o) : null, inny ? el(`${x}-${inny}`) : []);
      w(`premia-w-kwocie-${x}`).hidden = o.do === null;
      w(`pewna-${x}`).hidden = !(o.premia > 0);
      w(`noc-${x}`).hidden = ZMIANY[o.zmiany].nocki === 0 || (o.umowa === 'praca' && podanoNaReke(o.za));
      w(`reke-${x}`).hidden = !(podanoNaReke(o.za) && ZMIANY[o.zmiany].nocki > 0 && o.umowa === 'praca');
    });
    opiszPrzyklad();
    w('pola').hidden = zwiniety && !zle;
    form.classList.toggle('kalkulator-zwiniety', zwiniety && !zle);
    w('zmien').hidden = !(zwiniety && !zle);
    w('szczegoly').hidden = zle;
    // Pasek ma sens dopiero, gdy ktoś coś zmieni: na wejściu tylko zasłaniałby formularz.
    w('do-wyniku').hidden = !ruszone;
    if (zle) {
      ostatnie = null;
      pisz(w('glowne'), '—');
      pisz(w('dalej'), 'Popraw zaznaczone pole.');
      for (const k of ['skad', 'uwaga', 'pasek']) pisz(w(k), k === 'pasek' ? 'Popraw zaznaczone pole' : '');
      return;
    }
    const wyniki = oferty.map((o) => policzOferte(o, kandydat, rok)) as [WynikOferty, WynikOferty];
    const nazwy = (oferty[0].nazwa === oferty[1].nazwa ? [domyslnaNazwa(0), domyslnaNazwa(1)] : [oferty[0].nazwa, oferty[1].nazwa]) as [string, string];
    const z = porownaj(wyniki[0], wyniki[1], nazwy);
    ostatnie = `${z.glowne}. Na rękę po dojazdach: ${nazwy[0]} ${cale(wyniki[0].zostaje)}, ${nazwy[1]} ${cale(wyniki[1].zostaje)}.`;
    pisz(w('glowne'), z.glowne);
    pisz(w('dalej'), z.dalej);
    pisz(w('pasek'), `${nazwy[1]}: ${roznicaKrotko(wyniki[0], wyniki[1])}`);
    const zNazwa = oferty.map((o, i) => ({ ...o, nazwa: nazwy[i] })) as [Oferta, Oferta];
    const bezDojazdu = LITERY.flatMap((x, i) => (!el(`${x}-dojazd`).value.trim() && !el(`${x}-koszt`).value.trim() ? [nazwy[i]] : []));
    pisz(w('skad'), [...zNazwa.map((o, i) => tylkoDo(o, wyniki[i])), etatAZlecenie(oferty, wyniki), bezDojazdu.length ? `Bez dojazdu, bo go nie wpisano: ${bezDojazdu.join(', ')}.` : ''].filter(Boolean).join(' '));
    pisz(w('uwaga'), zNazwa.map((o, i) => ostrzezenie(o, wyniki[i], rok)).filter(Boolean).join(' '));

    const sa = wyniki.some((r) => r.najlepiej);
    w('najlepiej').hidden = !sa;
    if (sa) {
      const lepsze = wyniki.map((r) => r.najlepiej ?? r) as [WynikOferty, WynikOferty];
      const co = coWNajlepszym(oferty);
      pisz(w('najlepiej'), `${zdanieNajlepiej(lepsze[0], lepsze[1], nazwy, co)} Zapytaj, ile jest pewne.`);
      pisz(w('najlepiej-wiersz'), `Zostaje z ${co}`);
    }
    w('wiersz-najlepiej').hidden = !sa;
    const wiersze: [string, (r: WynikOferty) => string][] = [
      ['zostaje', (r) => cale(r.zostaje)],
      ['drzwi', (r) => zl(r.odDrzwi)],
      ['lepiej', (r) => (r.najlepiej ? cale(r.najlepiej.zostaje) : '—')],
      ['reka', (r) => cale(r.naReke)],
      ['godzina', (r) => zl(r.zaGodzinePracy)],
      ['brutto', (r) => cale(r.brutto)],
      ['razy', (r) => String(Math.round(r.dojazdow))],
      ['poza', (r) => `${Math.round(r.godzinPozaDomem)} h`],
      ['nocki', (r) => liczba(Math.round(r.nocki * 10) / 10)],
    ];
    LITERY.forEach((x, i) => {
      pisz(w(`nazwa-${x}`), nazwy[i]);
      for (const [k, f] of wiersze) pisz(w(`${k}-${x}`), f(wyniki[i]));
      const f = fakty(oferty[i], wyniki[i], kandydat, rok);
      w(`fakty-blok-${x}`).hidden = !f.length;
      pisz(w(`fakty-tytul-${x}`), nazwy[i]);
      wypiszListe(w(`fakty-${x}`), f);
      // O obecnej pracy nie ma już kogo pytać.
      w(`pytania-blok-${x}`).hidden = i === 0 && zPraca;
      pisz(w(`pytania-tytul-${x}`), nazwy[i]);
      wypiszListe(w(`pytania-${x}`), pytania(oferty[i], wyniki[i]));
    });
    w('fakty').hidden = LITERY.every((x) => w(`fakty-blok-${x}`).hidden);
    for (const [k, r] of [['zostaje', wyniki[1].zostaje - wyniki[0].zostaje], ['drzwi', wyniki[1].odDrzwi - wyniki[0].odDrzwi]] as const) {
      LITERY.forEach((x, i) => w(`${k}-${x}`).classList.toggle('lepsza', (i ? r : -r) > 0.01));
    }
    if (ruszone) {
      // Lista pól z przykładu jest w historii karty, a nie w adresie: „Wstecz” ją pamięta, a wysłany link jej nie ma.
      const cel = `#${zapiszPorownanie({ kandydat, zPraca, oferty })}`;
      const przyklad = [...zPrzykladu];
      if (location.hash !== cel || String((history.state as { przyklad?: string[] } | null)?.przyklad ?? '') !== String(przyklad)) history.replaceState({ przyklad }, '', cel);
    }
  };

  const zAdresu = (): boolean => {
    const p = odczytajPorownanie(location.hash);
    if (!p) return false;
    const zaznacz = (n: string, v: string) => {
      const r = form.querySelector<HTMLInputElement>(`[name="${n}"][value="${CSS.escape(v)}"]`);
      if (r) r.checked = true;
    };
    const wpisz = (n: string, x: number, puste = false) => (el(n).value = x || !puste ? String(x).replace('.', ',') : '');
    el('wiek').value = p.kandydat.wiek;
    el('urlop').value = String(p.kandydat.urlop);
    zaznacz('tryb', p.zPraca ? 'p' : 'o');
    LITERY.forEach((x, i) => {
      const o = p.oferty[i];
      zaznacz(`${x}-umowa`, o.umowa);
      el(`${x}-nazwa`).value = o.nazwa === domyslnaNazwa(i) ? '' : o.nazwa;
      el(`${x}-kwota`).value = zapisKwoty(o);
      for (const n of ['za', 'zmiany', 'premiaZa', 'kosztZa'] as const) el(`${x}-${n}`).value = o[n];
      wpisz(`${x}-tydzien`, o.tydzien);
      if (o.noc === null) el(`${x}-noc`).value = '';
      else wpisz(`${x}-noc`, o.noc);
      el(`${x}-pewna`).checked = o.premiaPewna;
      wpisz(`${x}-dojazd`, o.dojazd);
      for (const n of ['premia', 'inne', 'koszt', 'przerwa'] as const) wpisz(`${x}-${n}`, o[n], true);
      form.querySelector<HTMLDetailsElement>(`[data-wiecej="${x}"]`)!.open = o.noc !== null || o.premia > 0 || o.przerwa > 0 || o.inne > 0 || o.tydzien !== 40;
    });
    zPrzykladu.clear();
    for (const n of (history.state as { przyklad?: string[] } | null)?.przyklad ?? []) zPrzykladu.add(n);
    ruszone = true;
    return true;
  };

  const zmiana = (e: Event) => {
    const n = (e.target as HTMLInputElement).name;
    if (!n) return;
    ruszone = true;
    zPrzykladu.delete(n);
    // Wpisane w szczegółach ma być widać, także po „Wstecz”.
    const szczegoly = (e.target as HTMLElement).closest('details');
    if (szczegoly && !szczegoly.open) szczegoly.open = true;
    if (/^[ab]-za$/.test(n)) zDopisku.delete(n[0]);
    if (/^[ab]-kwota$/.test(n)) zmienionaKwota.add(n[0] as Litera);
    // Przy pisaniu liczymy po chwili przerwy: czytnik nie czyta wyniku po każdej cyfrze, a „6” w drodze do „6400” nie miga.
    clearTimeout(czeka);
    if (e.type === 'input' && (e.target as HTMLInputElement).type === 'text') czeka = setTimeout(poKwocie, 350);
    else poKwocie();
  };
  let czeka: ReturnType<typeof setTimeout> | undefined;
  /** Karty, w których „na rękę” ustawił dopisek w kwocie, a nie wybór: zniknie dopisek, wraca brutto. */
  const zDopisku = new Set<string>();
  /** Karty, w których zmieniono samą kwotę: tylko wtedy ustawiamy wybór obok, ręczny wybór zostaje. */
  const zmienionaKwota = new Set<Litera>();
  const poKwocie = () => {
    for (const x of zmienionaKwota) {
      const kwota = kwotaZOgloszenia(el(`${x}-kwota`).value);
      if (!kwota) continue;
      const pole = el(`${x}-za`);
      if (kwota.reka === null && zDopisku.has(x)) {
        pole.value = godzinowa(pole.value as Za) ? 'hb' : 'mb';
        zDopisku.delete(x);
      } else if (kwota.reka && !podanoNaReke(pole.value as Za)) zDopisku.add(x);
      pole.value = zaZKwoty(kwota, pole.value as Za);
    }
    zmienionaKwota.clear();
    przelicz();
  };
  form.addEventListener('input', zmiana);
  form.addEventListener('change', zmiana);
  // Wyjście ze strony w trakcie przerwy w pisaniu: adres ma mieć ostatnie dane.
  window.addEventListener('pagehide', () => czeka && (clearTimeout(czeka), poKwocie()));
  form.addEventListener('submit', (e) => e.preventDefault());

  // Pole w fokusie nie chowa się pod paskiem (WCAG 2.4.11). Safari przy przewijaniu do fokusu pomija scroll-margin, więc
  // odsuwamy stronę sami, po przewinięciu przeglądarki.
  w('pola').addEventListener('focusin', (e) => {
    const cel = e.target as HTMLElement;
    const pasek = w('do-wyniku');
    if (cel === pasek || pasek.hidden) return;
    requestAnimationFrame(() => {
      const nadmiar = (cel.closest('.przelacznik label') ?? cel).getBoundingClientRect().bottom + 12 - pasek.getBoundingClientRect().top;
      // Pasek jest przyklejony tylko wtedy, gdy stoi przy dolnej krawędzi okna.
      if (nadmiar > 0 && pasek.getBoundingClientRect().bottom > innerHeight - 2) scrollBy({ top: nadmiar });
    });
  });

  const pokaz = (id: string) => {
    const e = korzen.querySelector<HTMLElement>(id)!;
    e.focus({ preventScroll: true });
    e.scrollIntoView({ block: 'start' });
  };
  w('do-wyniku').addEventListener('click', () => {
    const zlePole = form.querySelector<HTMLElement>('[aria-invalid="true"]');
    if (zlePole) zlePole.focus();
    else pokaz('#wynik-tytul');
  });
  w('wyczysc').addEventListener('click', () => {
    for (const n of zPrzykladu) el(n).value = '';
    zPrzykladu.clear();
    ruszone = true;
    przelicz();
    (LITERY.map((x) => el(`${x}-kwota`)).find((p) => !p.value) ?? el('a-dojazd')).focus();
  });
  w('zmien').querySelector('button')!.addEventListener('click', () => {
    zwiniety = false;
    przelicz();
    pokaz('#kalkulator-tytul');
  });
  w('wyslij').addEventListener('click', async () => {
    if (!ostatnie) return;
    const url = location.href;
    const text = ostatnie;
    const komunikat = w('komunikat');
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try {
        await navigator.share({ title: 'Porównanie ofert pracy', text, url });
        return pisz(komunikat, '');
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(`${text} ${url}`);
      pisz(komunikat, 'Skopiowane. Wklej w wiadomości.');
    } catch {
      pisz(komunikat, `Skopiuj ten link: ${url}`);
    }
  });

  window.addEventListener('hashchange', () => {
    if (zAdresu()) zwiniety = true;
    // „Przejdź do treści” zmienia adres: porównanie wraca do niego od razu.
    if (ruszone) przelicz();
  });
  liczPoPowrocie(() => {
    // „Wstecz”: prawdą jest adres, a bez niego pola przywrócone przez przeglądarkę.
    zAdresu();
    przelicz();
  });
  // Z kalendarza brygadowego: #zmiany=trzy ustawia zmiany w obecnej pracy.
  const m = /^#zmiany=([a-z0-9]+)$/.exec(location.hash);
  if (m && Object.hasOwn(ZMIANY, m[1])) el('a-zmiany').value = m[1];
  // Link i zakładka otwierają się na wyniku, a „Wstecz” wraca do formularza, który ktoś przed chwilą wypełniał.
  const nawigacja = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  if (zAdresu()) zwiniety = nawigacja?.type !== 'back_forward';
  przelicz();
}
