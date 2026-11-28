// E2E de /hey-pascal/ como lo usaría una persona: celular y computador.
// Uso: node tests/e2e/hey-pascal.e2e.mjs [carpeta-de-capturas]   (sirve el sitio en un puerto local)
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const ROOT = resolve(new URL('../..', import.meta.url).pathname);
const OUT = process.argv[2] ? resolve(process.argv[2]) : null;
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.xml': 'application/xml' };
const server = createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  try {
    const body = await readFile(join(ROOT, p));
    res.writeHead(200, { 'Content-Type': TYPES[extname(p)] ?? 'application/octet-stream' });
    res.end(body);
  } catch { res.writeHead(404); res.end('404'); }
}).listen(0);
const base = `http://127.0.0.1:${server.address().port}`;

const fails = [];
const check = (ok, msg) => { console.log(`${ok ? '✓' : '✗'} ${msg}`); if (!ok) fails.push(msg); };

const browser = await chromium.launch();
for (const [name, viewport] of [['celular', { width: 390, height: 844 }], ['computador', { width: 1366, height: 900 }]]) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 2 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('response', (r) => { if (r.status() >= 400 && r.url().startsWith(base)) errors.push(`${r.status()} ${r.url()}`); });
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  await page.goto(`${base}/hey-pascal/`, { waitUntil: 'networkidle' });
  console.log(`— ${name}`);
  check((await page.locator('h1').innerText()).replace(/\s+/g, ' ').trim() === 'Hey Pascal, tu asistente personal en WhatsApp.', 'el título dice qué es Hey Pascal');
  check(await page.locator('html[lang="es-CO"]').count() === 1, 'idioma es-CO');
  const wa = await page.locator('a.btn-accent.wa-btn').getAttribute('href');
  check(wa?.startsWith('https://wa.me/573123885012'), 'el botón principal abre el WhatsApp de Pascal');
  check(await page.getByText('Disponible hoy').count() === 1, 'solo CuentaFacil aparece disponible hoy');
  check(await page.locator('.tag.warn').count() === 3, 'Wallet, Daily y PDF aparecen como muy pronto');
  check(await page.getByText('$19.900', { exact: true }).count() === 1, 'el precio al abrir es visible');
  check(await page.getByText('todavía no está a la venta', { exact: false }).count() >= 1, 'dice que aún no se puede comprar');
  check(await page.locator('img:not([alt])').count() === 0, 'toda imagen tiene alt');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check(overflow <= 0, `sin desplazamiento horizontal (${overflow}px)`);
  // El aviso de cookies de legal.js aparece y se puede rechazar con el mismo peso.
  const reject = page.getByRole('button', { name: /rechazar/i }).first();
  check(await reject.isVisible().catch(() => false), 'el banner de cookies ofrece rechazar');
  if (OUT) { await mkdir(OUT, { recursive: true }); await page.screenshot({ path: join(OUT, `hey-pascal-${name}-inicio.png`) }); }
  await reject.click().catch(() => {});
  // Abrir una pregunta frecuente con el teclado.
  await page.locator('#preguntas summary').first().focus();
  await page.keyboard.press('Enter');
  check(await page.locator('#preguntas details').first().evaluate((d) => d.open), 'las preguntas se abren con el teclado');
  // Bajar por la página como una persona: las secciones aparecen al llegar a ellas.
  await page.waitForTimeout(1500);
  check(await page.locator('.hp-stage .fc-a').evaluate((e) => getComputedStyle(e).opacity === '1'), 'el ejemplo de nota de voz se ve en el inicio');
  for (let y = 0; y < (await page.evaluate(() => document.body.scrollHeight)); y += 500) {
    await page.evaluate((v) => window.scrollTo(0, v), y);
    await page.waitForTimeout(120);
  }
  await page.waitForTimeout(900);
  for (const sel of ['.hp-says', '.hp-price', '.proofs li:last-child']) {
    check(await page.locator(sel).evaluate((e) => getComputedStyle(e).opacity === '1'), `se ve ${sel} al llegar`);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  if (OUT) await page.screenshot({ path: join(OUT, `hey-pascal-${name}-completa.png`), fullPage: true });
  check(errors.length === 0, `sin errores ni recursos rotos ${errors.join(' | ')}`);
  await page.close();
}
// La página principal enlaza a Hey Pascal (menú y «Encuentra tu solución»), en celular y computador.
for (const [name, viewport] of [['celular', { width: 390, height: 844 }], ['portátil', { width: 1024, height: 768 }], ['portátil 1280', { width: 1280, height: 800 }], ['computador', { width: 1366, height: 900 }], ['pantalla 1440', { width: 1440, height: 900 }]]) {
  const home = await browser.newPage({ viewport, deviceScaleFactor: 2 });
  await home.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  await home.goto(`${base}/`, { waitUntil: 'networkidle' });
  console.log(`— inicio, ${name}`);
  check(await home.locator('#menu a[href="/hey-pascal/"]').count() === 1, 'el menú tiene Hey Pascal');
  check(await home.locator('.routes a[href="/hey-pascal/"]').count() === 1, '«Encuentra tu solución» tiene Hey Pascal');
  check(await home.locator('.footer a[href="/hey-pascal/"]').count() === 1, 'el pie tiene Hey Pascal');
  const over = await home.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check(over <= 0, `inicio sin desplazamiento horizontal (${over}px)`);
  if (viewport.width >= 1400) {
    const navH = await home.locator('.nav-inner').evaluate((e) => e.getBoundingClientRect().height);
    check(navH <= 80, `el menú cabe en una línea (${Math.round(navH)}px)`);
  } else {
    // Más angosto: el menú se abre con su botón y ahí está Hey Pascal.
    await home.getByRole('button', { name: /rechazar/i }).first().click().catch(() => {});
    await home.locator('[data-menu-btn]').click();
    check(await home.locator('#menu a[href="/hey-pascal/"]').isVisible(), 'Hey Pascal aparece al abrir el botón «Menú»');
    await home.locator('[data-menu-btn]').click();
  }
  await home.getByRole('button', { name: /rechazar/i }).first().click().catch(() => {});
  await home.waitForTimeout(1200);
  if (OUT) await home.screenshot({ path: join(OUT, `inicio-${name}.png`) });
  await home.locator('.routes a[href="/hey-pascal/"]').scrollIntoViewIfNeeded();
  await home.locator('.routes a[href="/hey-pascal/"]').click();
  await home.waitForURL(/\/hey-pascal\/$/);
  check(home.url().endsWith('/hey-pascal/'), 'el enlace lleva a la página de Hey Pascal');
  await home.close();
}
// La página anterior /pascal/ lleva a la nueva.
const page = await browser.newPage();
await page.goto(`${base}/pascal/`);
await page.waitForURL(/\/hey-pascal\/$/, { timeout: 5000 }).catch(() => {});
check(page.url().endsWith('/hey-pascal/'), '/pascal/ redirige a /hey-pascal/');
await browser.close();
server.close();
console.log(fails.length ? `\n✗ ${fails.length} fallas` : '\n✓ todo pasó');
process.exit(fails.length ? 1 : 0);
