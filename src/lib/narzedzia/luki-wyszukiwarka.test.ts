// Pakiet „luki” (2026-11-15): podpowiedzi Google z badania popytu (raporty/luki/podpowiedzi-*.json) trafiają w nowe
// narzędzia, a ich hasła nie zabierają pierwszego miejsca narzędziom, które lepiej odpowiadają na inne sprawy.
import { describe, expect, it } from 'vitest';
import { przygotuj, szukaj } from '../szukaj-narzedzi';
import { indeksNarzedzi } from '../indeks-narzedzi';

const p = przygotuj(indeksNarzedzi());
const pierwszy = (q: string) => szukaj(p, q)[0]?.wpis.s;

describe('luki: podpowiedzi trafiają w nowe narzędzia', () => {
  it.each([
    ['l4 wstecz', 'l4-wstecz'],
    ['czy l4 można wystawić wstecz', 'l4-wstecz'],
    ['zwolnienie ile dni wstecz', 'l4-wstecz'],
    ['l4 wstecz od psychiatry', 'l4-wstecz'],
    ['czy muszę dostarczyć l4', 'l4-wstecz'],
    ['l4 czy trzeba powiadomić pracodawcę', 'l4-wstecz'],
    ['kiedy l4 jest widoczne w pue zus', 'l4-wstecz'],
    ['zwolnienie ile dni do przodu', 'l4-wstecz'],
    ['czy pracodawca może zmusić do nadgodzin', 'odmowa-nadgodzin'],
    ['czy nadgodziny są obowiązkowe', 'odmowa-nadgodzin'],
    ['odmowa nadgodzin', 'odmowa-nadgodzin'],
    ['czy muszę zostać po godzinach', 'odmowa-nadgodzin'],
    ['nadgodziny ile maksymalnie', 'odmowa-nadgodzin'],
    ['przymusowe nadgodziny', 'odmowa-nadgodzin'],
    ['nadgodziny przy awarii', 'odmowa-nadgodzin'],
    ['czy musze robic nadgodziny', 'odmowa-nadgodzin'],
    ['nadgodziny dziecko do lat 8', 'odmowa-nadgodzin'],
    ['jak zglosic chorobe w pracy', 'l4-wstecz'],
    ['czy musze dzwonic do pracy ze jestem chory', 'l4-wstecz'],
    ['zwolnienie lekarskie ile dni do tylu', 'l4-wstecz'],
    ['ile dni wstecz l4', 'l4-wstecz'],
    ['czy majac male dziecko mozna odmowic nadgodzin', 'odmowa-nadgodzin'],
  ])('„%s” → %s', (q, slug) => {
    expect(pierwszy(q)).toBe(slug);
  });
});

describe('luki: inne sprawy zostają przy swoich narzędziach', () => {
  it.each([
    ['l4', 'kalkulator-l4'],
    ['ile płatne l4', 'kalkulator-l4'],
    ['zwolnienie lekarskie', 'kalkulator-l4'],
    ['kontrola zus l4', 'co-wolno-na-l4'],
    ['ile dni l4', 'kalkulator-l4'],
    ['zasiłek chorobowy', 'kalkulator-l4'],
    ['zasilek chorobowy po ustaniu zatrudnienia', 'l4-po-zwolnieniu'],
    ['zasilek chorobowy na zleceniu', 'zasilek-chorobowy-na-zleceniu'],
    ['zasiłek po ustaniu ubezpieczenia', 'l4-po-zwolnieniu'],
    ['dziecko do lat 8', 'rodzic-w-pracy'],
    ['praca w nocy a dziecko', 'rodzic-w-pracy'],
    ['jak zglosic wypadek w pracy', 'odszkodowanie-za-wypadek-przy-pracy'],
    ['jak zglosic chorobe zawodowa', 'choroba-zawodowa'],
    ['pracodawca nie chce podpisać wypowiedzenia', 'wypowiedzenie-zmieniajace'],
    ['czy musze robic bhp', 'szkolenie-okresowe-bhp'],
    ['robilem nadgodziny nie zaplacili', 'kalkulator-nadgodzin'],
    ['nadgodziny', 'kalkulator-nadgodzin'],
    ['nadgodziny 50 czy 100', 'kalkulator-nadgodzin'],
    ['dodatek za nadgodziny', 'kalkulator-nadgodzin'],
  ])('„%s” → %s', (q, slug) => {
    expect(pierwszy(q)).toBe(slug);
  });
});
