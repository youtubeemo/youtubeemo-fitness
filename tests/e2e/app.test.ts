// End-to-End-Tests mit Playwright (Chromium, iPhone-17-Pro-Viewport 402 × 874).
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { Server } from 'node:http';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
// @ts-expect-error – JS-Modul ohne Typen
import { serve } from '../../scripts/serve.mjs';

const PORT = 4321;
const URL = `http://localhost:${PORT}/`;
let server: Server;
let browser: Browser;

before(async () => {
  server = serve(path.resolve('dist'), PORT);
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
  server?.close();
});

async function newPage(): Promise<{ ctx: BrowserContext; page: Page; errors: string[] }> {
  const ctx = await browser.newContext({
    viewport: { width: 402, height: 874 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    locale: 'de-DE',
    timezoneId: 'Europe/Berlin',
    acceptDownloads: true,
  });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return { ctx, page, errors };
}

const nav = (page: Page, name: string) => page.getByRole('navigation').getByRole('button', { name }).click();

async function onboard(page: Page) {
  await page.goto(URL);
  await page.getByRole('button', { name: /Verstanden/ }).click();
  for (const [l, v] of [
    ['Vorname', 'Test'],
    ['Alter', '26'],
    ['Körpergröße', '170'],
    ['Aktuelles Gewicht', '60'],
    ['Zielgewicht', '70'],
  ])
    await page.getByLabel(l).fill(v);
  await page.getByLabel('Zielgewicht').blur();
  await page.getByRole('button', { name: 'Weiter' }).click();
  await page.getByRole('button', { name: /Los geht/ }).click();
  await page.getByText(/Tagesziele/).waitFor();
}

test('Onboarding, Startseite mit Datum/Tagesplan und lokale Speicherung über Reload', async () => {
  const { ctx, page, errors } = await newPage();
  await onboard(page);
  const weekday = new Intl.DateTimeFormat('de-DE', { weekday: 'long', timeZone: 'Europe/Berlin' }).format(
    new Date(),
  );
  await page.getByText(new RegExp(weekday, 'i')).first().waitFor();
  await page.getByText(/auf deinem Trainingsplan|Erholung gehört zum Plan/).waitFor();
  await page
    .getByRole('button', { name: /abhaken/ })
    .nth(2)
    .click();
  await page.waitForTimeout(400);
  await page.reload();
  await page.getByText('Test!', { exact: false }).first().waitFor();
  assert.ok(await page.getByText(/von 7 erledigt/).isVisible());
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Trainingseinheit: Satz erfassen, Pausentimer, beenden, im Verlauf gespeichert', async () => {
  const { ctx, page, errors } = await newPage();
  await onboard(page);
  // Heute zum Trainingstag machen
  await nav(page, 'Profil');
  await page.getByRole('button', { name: 'Training', exact: true }).first().click();
  const wd = new Intl.DateTimeFormat('de-DE', { weekday: 'short', timeZone: 'Europe/Berlin' })
    .format(new Date())
    .slice(0, 2);
  const btn = page.getByRole('button', { name: wd, exact: true });
  if ((await btn.getAttribute('class'))?.includes('bg-card2')) await btn.click();
  await nav(page, 'Training');
  await nav(page, 'Training');
  await page.getByRole('button', { name: /Training starten|Leichter starten/ }).click();
  const w = page.getByLabel('Satz 1 Gewicht').first();
  await w.fill('42,5');
  await w.blur();
  assert.equal(
    await page.getByLabel('Satz 2 Gewicht').first().inputValue(),
    '42,5',
    'Folgesatz übernimmt Gewicht',
  );
  await page.getByLabel('Satz 1 abgeschlossen').first().click();
  await page.getByText('Pause', { exact: true }).waitFor();
  await page.getByLabel('Pause überspringen').click();
  await page.getByRole('button', { name: 'Training beenden' }).dispatchEvent('click');
  await page.getByRole('dialog').getByRole('button', { name: 'Beenden' }).click();
  await page.getByText(/Training abgeschlossen/).waitFor();
  assert.ok(await page.getByText('425 kg').isVisible(), 'Volumen 42,5 × 10');
  await page.getByRole('button', { name: 'Fertig' }).click();
  await page.reload();
  await nav(page, 'Training');
  await page
    .getByText(/Volumen/)
    .first()
    .waitFor();
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Ernährung: Mahlzeit abhaken, Dönerbude, Wasser, Einkaufsliste', async () => {
  const { ctx, page, errors } = await newPage();
  await onboard(page);
  await nav(page, 'Ernährung');
  await page
    .getByRole('button', { name: /abhaken/ })
    .first()
    .click();
  await page.getByRole('button', { name: 'Dönerbude' }).click();
  await page.getByRole('button', { name: /^Dürüm/ }).click();
  await page.getByRole('button', { name: 'Eintragen' }).click();
  await page.getByText(/Restbedarf heute/).waitFor();
  await page.getByRole('button', { name: 'Fertig' }).click();
  await page.getByText(/Restaurant-Schätzwerte/).waitFor();
  await page.getByRole('button', { name: /l Wasser/ }).click();
  await page.getByRole('button', { name: '+250 ml' }).click();
  await page.getByRole('button', { name: '+500 ml' }).click();
  await page.getByText('0,75', { exact: true }).waitFor();
  await nav(page, 'Ernährung');
  await nav(page, 'Ernährung');
  await page.getByRole('button', { name: 'Einkauf' }).click();
  await page.getByText('Obst und Gemüse').waitFor();
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Backup: Export ist gültig, fehlerhafter Import wird abgelehnt', async () => {
  const { ctx, page, errors } = await newPage();
  await onboard(page);
  await nav(page, 'Profil');
  await page.getByRole('button', { name: 'Daten & Backup' }).click();
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: /Backup exportieren/ }).click();
  const file = await (await dl).path();
  const json = JSON.parse(fs.readFileSync(file!, 'utf8'));
  assert.equal(json.app, 'fitness-pwa');
  assert.equal(json.data.profile.name, 'Test');
  const bad = path.join(path.dirname(file!), 'bad.json');
  fs.writeFileSync(bad, '{"app":"x"}');
  await page.locator('input[type=file]').setInputFiles(bad);
  await page.getByText(/kann nicht importiert werden/).waitFor();
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Offline: nach erstem Laden startet die App ohne Netzwerk', async () => {
  const { ctx, page, errors } = await newPage();
  await onboard(page);
  await page
    .waitForFunction(() => navigator.serviceWorker?.controller !== null, null, { timeout: 10000 })
    .catch(async () => {
      await page.reload();
      await page.waitForFunction(() => navigator.serviceWorker?.controller !== null);
    });
  await ctx.setOffline(true);
  await page.reload();
  await page.getByText(/Tagesziele/).waitFor();
  await nav(page, 'Fortschritt');
  await page.getByText('Fortschritt', { exact: true }).first().waitFor();
  await ctx.setOffline(false);
  assert.deepEqual(
    errors.filter((e) => !/net::ERR_INTERNET_DISCONNECTED/.test(e)),
    [],
  );
  await ctx.close();
});

test('Mobile Darstellung: kein horizontales Scrollen auf den Hauptseiten', async () => {
  const { ctx, page } = await newPage();
  await onboard(page);
  for (const tab of ['Heute', 'Training', 'Ernährung', 'Fortschritt', 'Profil']) {
    await nav(page, tab);
    await page.waitForTimeout(150);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(overflow <= 0, `${tab}: ${overflow}px Überlauf`);
  }
  await ctx.close();
});

test('Manifest und Service Worker sind korrekt eingebunden', async () => {
  const manifest = JSON.parse(fs.readFileSync('dist/manifest.webmanifest', 'utf8'));
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.lang, 'de');
  assert.ok(manifest.icons.some((i: { sizes: string }) => i.sizes === '512x512'));
  const html = fs.readFileSync('dist/index.html', 'utf8');
  assert.match(html, /viewport-fit=cover/);
  assert.match(html, /apple-touch-icon/);
  assert.doesNotMatch(html, /https?:\/\//, 'keine externen Ressourcen');
  const sw = fs.readFileSync('dist/sw.js', 'utf8');
  assert.match(sw, /index\.html/);
});
