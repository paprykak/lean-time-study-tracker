import { expect, test } from '@playwright/test';
import { adresNarzedzia } from '../../src/data/narzedzia';

// Służba BHP (art. 237¹¹ § 1 Kp: więcej niż 100 pracowników) i komisja BHP (art. 237¹² § 1: więcej niż 250); powyżej 600
// co najmniej 1 osoba na pełny etat na każdych 600 (§ 1 ust. 4 rozp. Dz.U. 1997 nr 109 poz. 704). Wartości z niezależnego
// rachunku raporty/sluzba-bhp/rachunek.py.
test.describe('służba i komisja BHP', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(adresNarzedzia('sluzba-i-komisja-bhp'));
  });

  test('130 pracowników na start: służba tak, komisja nie, pytania o małą firmę schowane', async ({ page }) => {
    await expect(page.locator('[data-w="werdykt"]')).toHaveText(/^Musi\smieć\ssłużbę\sBHP$/);
    await expect(page.locator('[data-w="komisja"]')).toHaveText(/^Nie\sjest\sobowiązkowa$/);
    await expect(page.locator('[data-w="wymiar"]')).toContainText(/także\sna\sczęść\setatu/);
    await expect(page.getByLabel('Szkolenie pracodawcy')).toBeHidden();
  });

  test('100 i 101, 250 i 251: progi z Kodeksu', async ({ page }) => {
    const pole = page.getByLabel('Liczba pracowników');
    await pole.fill('100');
    await expect(page.locator('[data-w="werdykt"]')).toHaveText(/^Służba\sBHP\snie\sjest\sobowiązkowa$/);
    await expect(page.locator('[data-w="uwaga"]')).toContainText(/od\s100\sdo\s600/);
    await pole.fill('101');
    await expect(page.locator('[data-w="werdykt"]')).toHaveText(/^Musi\smieć\ssłużbę\sBHP$/);
    await pole.fill('250');
    await expect(page.locator('[data-w="komisja"]')).toHaveText(/^Nie\sjest\sobowiązkowa$/);
    await pole.fill('251');
    await expect(page.locator('[data-w="komisja"]')).toHaveText(/^Musi\sbyć$/);
    await expect(page.locator('[data-w="komisja-opis"]')).toContainText(/raz\sna\skwartał/);
  });

  test('1 000 pracowników: 1 osoba na pełny etat, z rozpoczętą sześćsetką 2', async ({ page }) => {
    await page.getByLabel('Liczba pracowników').fill('1 000');
    await expect(page.locator('[data-w="wymiar"]')).toContainText(/Co\snajmniej\s1\sosoba\sna\spełny\setat/);
    await expect(page.locator('[data-w="wymiar"]')).toContainText(/rozpoczęte\s600:\s2\sosoby/);
  });

  test('mała firma: kategoria ryzyka i szkolenie decydują, czy pracodawca może sam', async ({ page }) => {
    const kto = page.locator('[data-w="kto"]');
    await page.getByLabel('Liczba pracowników').fill('30');
    await page.getByLabel('Szkolenie pracodawcy').selectOption('tak');
    await expect(kto).toContainText(/Pracodawca\snie\smoże\srobić\stego\ssam/);
    await page.getByLabel(/Działalność firmy/).selectOption('hurt');
    await expect(kto).toContainText(/może\steż\srobić\sto\ssam/);
    await page.getByLabel('Szkolenie pracodawcy').selectOption('nie');
    await expect(kto).toContainText(/dopiero\spo\sszkoleniu/);
    await page.getByLabel('Liczba pracowników').fill('10');
    await page.getByLabel('Szkolenie pracodawcy').selectOption('tak');
    await expect(page.getByLabel(/Działalność firmy/)).toBeHidden();
    await expect(kto).toContainText(/może\steż\srobić\sto\ssam/);
    await expect(page.locator('[data-w="glos"]')).toContainText(/zadania\ssłużby:\stak/);
  });

  test('błędna liczba: komunikat, pole oznaczone, po poprawie wynik wraca', async ({ page }) => {
    const pole = page.getByLabel('Liczba pracowników');
    await pole.fill('99,5');
    await expect(page.locator('[data-blad="dane"]')).toContainText(/całą\sliczbę\sosób/);
    await expect(pole).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('[data-w="werdykt"]')).toHaveText('—');
    await pole.fill('99');
    await expect(page.locator('[data-blad="dane"]')).toBeHidden();
    await expect(pole).not.toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('[data-w="werdykt"]')).toHaveText(/^Służba\sBHP\snie\sjest\sobowiązkowa$/);
  });
});

test('kalkulator urlopu odpowiada na pytania o odmowę, wysłanie na urlop i 14 dni', async ({ page }) => {
  await page.goto(adresNarzedzia('kalkulator-urlopu'));
  const tresc = page.locator('main');
  for (const p of [/odmówić\surlopu\salbo\sgo\sprzesunąć\?/, /wysłać\sna\surlop\sbez\szgody\?/, /odmówić\surlopu\sna\sżądanie\?/, /wziąć\s14\sdni\surlopu\sz\srzędu\?/]) {
    await expect(tresc.getByText(p).first()).toBeVisible();
  }
});
