#!/usr/bin/env node
// Headless smoke check for a local preview. It supports the browser stage; it
// does not replace the walkthrough in a real browser tab.
//
//   node smoke.mjs --url http://127.0.0.1:3000 --routes home,orders --out <folder>
//                  [--widths 360,1280]
//
// For every route and width it saves a full-page screenshot and reports:
// HTTP errors, console errors, failed requests, horizontal overflow, fields and
// buttons without an accessible name, and text under the contrast minimum.
//
// It needs `playwright` or `playwright-core` in the project. With playwright-core
// (which downloads no browser) it drives the Chrome or Edge already installed.
//
// Exit codes: 0 no problems, 1 problems found, 2 could not run (no Playwright,
// bad arguments, app not answering). It only talks to local addresses.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}
function stop(reason) {
  console.log(JSON.stringify({ available: false, reason }, null, 2));
  process.exit(2);
}

const base = arg('url');
const outDir = resolve(arg('out', 'browser-shots'));
// Routes may come without the first slash ("home,orders"): Git Bash on Windows
// rewrites an argument that starts with "/" into a Windows path.
const routes = arg('routes', 'home')
  .split(',')
  .map((r) => r.trim())
  .filter(Boolean)
  .map((r) => (r === 'home' || r === '.' ? '/' : r.startsWith('/') ? r : `/${r}`));
const widths = arg('widths', '360,1280').split(',').map(Number).filter((n) => n >= 320);
if (!base) stop('Missing --url');
if (routes.some((r) => /^\/?[A-Za-z]:[\\/]/.test(r))) {
  stop('A route arrived as a Windows path. Write routes without the first slash: --routes home,orders');
}

let origin;
try {
  origin = new URL(base);
} catch {
  stop(`Not a URL: ${base}`);
}
const localHosts = ['127.0.0.1', 'localhost', '[::1]'];
if (!localHosts.includes(origin.hostname) && !origin.hostname.endsWith('.localhost')) {
  stop('This check only opens local addresses (127.0.0.1 or localhost).');
}

// What the report says ran: the package that was found and the browser it started.
let usedPackage = null;
let usedBrowser = null;

async function loadPlaywright() {
  const fromProject = createRequire(join(process.cwd(), 'package.json'));
  const fromHere = createRequire(import.meta.url);
  const tries = [
    ['playwright', () => fromProject('playwright')],
    ['playwright-core', () => fromProject('playwright-core')],
    ['playwright', () => fromHere('playwright')],
    ['playwright-core', () => fromHere('playwright-core')],
  ];
  for (const [name, t] of tries) {
    try {
      const mod = t();
      usedPackage = name;
      return mod;
    } catch {
      /* try the next place */
    }
  }
  try {
    const mod = await import('playwright');
    usedPackage = 'playwright';
    return mod;
  } catch {
    return null;
  }
}

const pw = await loadPlaywright();
if (!pw || !pw.chromium) {
  stop('Neither playwright nor playwright-core is installed in this project. Do not install it globally; report the headless check as not available and name playwright-core as the missing dev dependency.');
}

// Runs inside the page.
function inspect() {
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none';
  };
  const describe = (el) => {
    const id = el.id ? `#${el.id}` : '';
    const name = el.getAttribute('name') ? `[name="${el.getAttribute('name')}"]` : '';
    const text = (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40);
    return `${el.tagName.toLowerCase()}${id}${name}${text ? ` "${text}"` : ''}`;
  };

  // Horizontal overflow.
  const doc = document.documentElement;
  const vw = doc.clientWidth;
  const overflow = { by: Math.max(0, doc.scrollWidth - vw), offenders: [] };
  if (overflow.by > 1) {
    for (const el of document.body.querySelectorAll('*')) {
      if (!visible(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.right > vw + 1 && r.width <= doc.scrollWidth) {
        // Skip content that scrolls inside its own container.
        let p = el.parentElement;
        let scrolls = false;
        while (p && p !== document.body) {
          const o = getComputedStyle(p).overflowX;
          if (o === 'auto' || o === 'scroll' || o === 'hidden') { scrolls = true; break; }
          p = p.parentElement;
        }
        if (!scrolls) overflow.offenders.push(`${describe(el)} (ends at ${Math.round(r.right)} px)`);
        if (overflow.offenders.length >= 5) break;
      }
    }
  }

  // Accessible names.
  const named = (el) => {
    if ((el.getAttribute('aria-label') || '').trim()) return true;
    const by = el.getAttribute('aria-labelledby');
    if (by && by.split(/\s+/).some((id) => (document.getElementById(id)?.textContent || '').trim())) return true;
    if ((el.getAttribute('title') || '').trim()) return true;
    return false;
  };
  const unlabeled = [];
  for (const el of document.querySelectorAll('input, select, textarea')) {
    const type = (el.getAttribute('type') || '').toLowerCase();
    if (['hidden', 'submit', 'button', 'reset', 'image'].includes(type) || !visible(el)) continue;
    const hasLabel = (el.labels && el.labels.length > 0 && [...el.labels].some((l) => l.textContent.trim())) || named(el);
    if (!hasLabel) unlabeled.push(describe(el));
  }
  const nameless = [];
  for (const el of document.querySelectorAll('button, a[href], [role="button"]')) {
    if (!visible(el)) continue;
    const text = (el.textContent || '').trim();
    const imgAlt = [...el.querySelectorAll('img[alt]')].some((i) => i.alt.trim());
    const svgTitle = !!el.querySelector('svg title');
    if (!text && !imgAlt && !svgTitle && !named(el)) nameless.push(describe(el));
  }

  // Contrast. Colors are read through a canvas so any CSS color format works.
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const rgba = (color) => {
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = '#000';
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
    return [r, g, b, a / 255];
  };
  const over = (top, bottom) => {
    const a = top[3];
    return [0, 1, 2].map((i) => top[i] * a + bottom[i] * (1 - a)).concat(1);
  };
  const lum = (c) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
  };
  const background = (el) => {
    const layers = [];
    for (let n = el; n; n = n.parentElement) {
      const s = getComputedStyle(n);
      if (s.backgroundImage && s.backgroundImage !== 'none') return null; // cannot judge
      if (parseFloat(s.opacity) < 1) return null;
      const c = rgba(s.backgroundColor);
      if (c[3] > 0) layers.push(c);
      if (c[3] === 1) break;
    }
    let bg = [255, 255, 255, 1];
    for (const layer of layers.reverse()) bg = over(layer, bg);
    return bg;
  };
  const lowContrast = [];
  const seen = new Set();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode() && lowContrast.length < 10) {
    const node = walker.currentNode;
    const el = node.parentElement;
    if (!node.textContent.trim() || !el || seen.has(el) || !visible(el)) continue;
    seen.add(el);
    if (el.closest('[disabled], [aria-disabled="true"]')) continue;
    const s = getComputedStyle(el);
    const bg = background(el);
    if (!bg) continue;
    const fg = over(rgba(s.color), bg);
    const l1 = lum(fg);
    const l2 = lum(bg);
    const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    const size = parseFloat(s.fontSize);
    const bold = parseInt(s.fontWeight, 10) >= 700;
    const min = size >= 24 || (size >= 18.66 && bold) ? 3 : 4.5;
    if (ratio < min - 0.05) lowContrast.push(`${describe(el)}: ${ratio.toFixed(2)} to 1 (needs ${min})`);
  }

  return { title: document.title, overflow, unlabeled, nameless, lowContrast };
}

const slug = (route) => route.replace(/^\/+|\/+$/g, '').replace(/[^a-zA-Z0-9]+/g, '-') || 'home';
mkdirSync(outDir, { recursive: true });

let browser;
try {
  // Playwright's own Chromium first (or the path given), then the Chrome or Edge
  // that is already installed, which is all that playwright-core can use.
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_PATH || undefined;
  const attempts = executablePath
    ? [{ executablePath }]
    : [{}, { channel: 'chrome' }, { channel: 'msedge' }];
  let lastError = null;
  for (const options of attempts) {
    try {
      browser = await pw.chromium.launch(options);
      usedBrowser = options.channel ?? (options.executablePath ? 'chromium at the given path' : 'chromium of playwright');
      break;
    } catch (e) {
      lastError = e;
    }
  }
  if (!browser) throw lastError;
} catch (e) {
  stop(`Playwright is installed but no browser started (its own Chromium, Chrome, Edge): ${String(e?.message).split('\n')[0]}`);
}

const pages = [];
let problems = 0;
for (const route of routes) {
  for (const width of widths) {
    const context = await browser.newContext({ viewport: { width, height: width < 700 ? 780 : 900 } });
    const page = await context.newPage();
    const consoleErrors = [];
    const failedRequests = [];
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 300)); });
    page.on('pageerror', (e) => consoleErrors.push(`uncaught: ${String(e.message).slice(0, 300)}`));
    page.on('requestfailed', (r) => failedRequests.push(`${r.method()} ${r.url()} (${r.failure()?.errorText || 'failed'})`));
    page.on('response', (r) => { if (r.status() >= 400 && r.url() !== page.url()) failedRequests.push(`${r.status()} ${r.url()}`); });

    const entry = { route, width, screenshot: null, status: null, consoleErrors, failedRequests };
    try {
      const response = await page.goto(new URL(route, origin).href, { waitUntil: 'load', timeout: 30000 });
      await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {});
      entry.status = response ? response.status() : null;
      Object.assign(entry, await page.evaluate(inspect));
      entry.screenshot = join(outDir, `${slug(route)}-${width}.png`);
      await page.screenshot({ path: entry.screenshot, fullPage: true });
    } catch (e) {
      entry.error = String(e.message).split('\n')[0];
    }
    await context.close();

    const count =
      (entry.error ? 1 : 0) +
      (entry.status && entry.status >= 400 ? 1 : 0) +
      consoleErrors.length + failedRequests.length +
      (entry.overflow && entry.overflow.by > 1 ? 1 : 0) +
      (entry.unlabeled?.length || 0) + (entry.nameless?.length || 0) + (entry.lowContrast?.length || 0);
    entry.problems = count;
    problems += count;
    pages.push(entry);
  }
}
await browser.close();

if (pages.every((p) => p.error)) {
  console.log(JSON.stringify({ available: false, reason: `The app did not answer at ${origin.href}: ${pages[0].error}` }, null, 2));
  process.exit(2);
}

const report = { available: true, package: usedPackage, browser: usedBrowser, url: origin.href, widths, problems, pages };
writeFileSync(join(outDir, 'smoke.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
process.exit(problems > 0 ? 1 : 0);
