import { chromium } from 'playwright-core';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import assert from 'node:assert/strict';

const directory = await mkdtemp(path.join(tmpdir(), 'yh-responsive-'));
const artifacts = path.resolve(process.env.BROWSER_ARTIFACTS_DIR || 'test-artifacts/responsive');
await mkdir(artifacts, { recursive: true });
const socket = createServer();
await new Promise(resolve => socket.listen(0, '127.0.0.1', resolve));
const port = socket.address().port;
await new Promise(resolve => socket.close(resolve));
const origin = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, ['--import', 'tsx', 'server/dev.ts'], {
  cwd: process.cwd(), stdio: ['ignore', 'pipe', 'pipe'],
  env: { ...process.env, PORT: String(port), DATABASE_URL: `file:${directory}/test.db`, MEDIA_DIRECTORY: path.join(directory, 'uploads'),
    DEMO_MODE: 'true', DISABLE_HMR: 'true', SERVE_BUILT_CLIENT: 'true', NODE_ENV: 'development', APP_URL: origin,
    ADMIN_EMAIL: '', ADMIN_PASSWORD: '', RESEND_API_KEY: '', NOTIFICATION_FROM: '', TELEGRAM_BOT_TOKEN: '', GEMINI_API_KEY: '' },
});
let output = '', browser;
server.stdout.on('data', chunk => { output += String(chunk); });
server.stderr.on('data', chunk => { output += String(chunk); });
const results = [], pageErrors = [];
const viewports = [
  { width: 320, height: 740 }, { width: 360, height: 800 }, { width: 390, height: 844 },
  { width: 430, height: 932 }, { width: 640, height: 800 }, { width: 768, height: 1024 }, { width: 820, height: 1180 },
  { width: 980, height: 900 }, { width: 1024, height: 768 }, { width: 1280, height: 800 }, { width: 1366, height: 900 }, { width: 1440, height: 900 }, { width: 1920,height:1080 },
];
const headers = { 'X-Requested-With': 'YerevanHub' };
async function action(context, name, args) {
  const response = await context.request.post(origin + '/api/app', { headers, data: { action: name, args } });
  const data = await response.json();
  assert.equal(data.success, true, `${name}: ${JSON.stringify(data)}`);
  return data;
}
async function navigate(page, url) {
  const target = new URL(origin + url);
  const current = new URL(page.url());
  const hashOnly = current.origin === target.origin && current.pathname === target.pathname && current.search === target.search;
  const loaded = page.waitForResponse(r => r.url() === origin + '/api/app' && r.request().method() === 'GET' && r.ok());
  await page.goto(origin + url, { waitUntil: 'domcontentloaded' });
  // Hash-only dashboard navigation does not rerun Bootstrap. Reload to apply
  // the next role's cookies and await an actual fresh catalogue request.
  if (hashOnly) await page.reload({ waitUntil: 'domcontentloaded' });
  await loaded;
  await page.locator('.app-shell > header').waitFor();
  // Startup and React.lazy can mount separate fallbacks in succession. Wait for
  // actual page content before measuring; absence of the first loader can race
  // the second one and accidentally measure a hidden Suspense subtree.
  await page.locator('main h1, main h2').first().waitFor({ state: 'visible' });
  await page.getByTestId('content-loading').first().waitFor({ state: 'hidden' });
  await page.locator('#site-preloader').waitFor({ state: 'detached' });
  await page.evaluate(async () => { await document.fonts.ready; await new Promise(requestAnimationFrame); });
}
async function inspect(page, label, screenshot = false) {
  const state = await page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const hasHorizontalScroller = element => {
      for (let parent = element.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
        const style = getComputedStyle(parent);
        if (['auto', 'scroll', 'hidden', 'clip'].includes(style.overflowX) && parent.scrollWidth > parent.clientWidth + 1) return true;
      }
      return false;
    };
    const overflow = [...document.querySelectorAll('body *')].flatMap(element => {
      // SVG paths are clipped to their SVG viewport; inspect the SVG itself.
      if (element.ownerSVGElement) return [];
      const closedDetails = element.closest('details:not([open])');
      if (closedDetails && !closedDetails.querySelector(':scope > summary')?.contains(element)) return [];
      const rect = element.getBoundingClientRect(), style = getComputedStyle(element);
      if (!rect.width || !rect.height || style.display === 'none' || style.visibility === 'hidden' || element.closest('dialog:not([open])') || hasHorizontalScroller(element)) return [];
      if (rect.left >= -1 && rect.right <= width + 1) return [];
      if (element.classList.contains('skip-link')) return [];
      return [{ tag: element.tagName, class: String(element.className).slice(0, 150), text: element.textContent?.trim().slice(0, 100), left: Math.round(rect.left), right: Math.round(rect.right) }];
    }).slice(0, 12);
    const headerParts = [...document.querySelectorAll('.header-inner > .header-brand, .header-inner > .header-controls, .header-inner > .desktop-navigation')]
      .map(element => ({name: element.className, rect: element.getBoundingClientRect()}))
      .filter(part => part.rect.width && part.rect.height);
    const headerOverlap = [];
    for (let index = 0; index < headerParts.length; index++) {
      for (const other of headerParts.slice(index + 1)) {
        const part = headerParts[index], a = part.rect, b = other.rect;
        if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) headerOverlap.push([part.name, other.name]);
      }
    }
    const scrollSources=document.documentElement.scrollWidth>width+1?[...document.querySelectorAll('body *')].filter(e=>e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).overflowX==='visible').map(e=>({tag:e.tagName,class:String(e.className).slice(0,90),client:e.clientWidth,scroll:e.scrollWidth})).slice(-15):[];
    return { width, documentWidth: document.documentElement.scrollWidth, dir: document.documentElement.dir, overflow, headerOverlap,scrollSources };
  });
  const passed = state.documentWidth <= state.width + 1 && state.overflow.length === 0 && state.headerOverlap.length === 0;
  const result = { label, passed, ...state };
  results.push(result);
  console.log('RESPONSIVE ' + JSON.stringify(result));
  if (screenshot || !passed) await page.screenshot({ path: path.join(artifacts, label.replace(/[^a-z0-9_-]/gi, '-') + '.png'), fullPage: true, timeout: 15000 });
}
try {
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Server startup timed out')), 30000);
    server.stdout.on('data', chunk => { if (String(chunk).includes('server ready')) { clearTimeout(timer); resolve(); } });
    server.on('exit', code => { clearTimeout(timer); reject(new Error(`Server exited: ${code}`)); });
  });
  browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH || '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  console.log('BROWSER ' + browser.version());
  const setup = await browser.newContext();
  const initial = await (await setup.request.get(origin + '/api/app')).json();
  const hostel = initial.state.hostels.find(h => !h.publicPreview), rental = initial.state.rentals.find(r => !r.publicPreview);
  assert.ok(hostel && rental, 'Bookable demo properties are required');
  const admin = await browser.newContext();
  await action(admin, 'login', ['admin@yerevanhub.com', 'Admin@2026']);
  const manager = await browser.newContext();
  await action(manager, 'login', ['manager.kentron@yerevanhub.com', 'Hostel@2026']);
  const traveler = await browser.newContext();
  await action(traveler, 'login', ['traveler@example.com', 'Traveler@2026']);
  const routes = [['home', ''], ['hostels', 'hostels'], ['hostel', `hostels/${hostel.slug || hostel.id}`],
    ['rentals', 'rentals'], ['rental', `rentals/${rental.slug || rental.id}`], ['guides', 'guides'],
    ['translator', 'translator'], ['recommendations', 'recommendations'], ['contact', 'contact'], ['jobs','jobs'],['tours','tours'],['services','services'],['about','about'],['rules','rules'],['privacy','privacy']];
  const languages = process.env.RESPONSIVE_LANGUAGES?.split(',') || ['fa', 'en', 'ru', 'hy'];
  assert.ok(languages.every(language => ['fa', 'en', 'ru', 'hy'].includes(language)), 'Unsupported audit language');
  for (const language of languages) {
    for (const viewport of viewports) {
      const context = await browser.newContext({ viewport, isMobile: viewport.width < 1024, hasTouch: viewport.width < 1366, deviceScaleFactor: 1 });
      await context.addInitScript(lang => { try { localStorage.setItem('yerevanhub_lang', lang); } catch { /* Opaque documents have no storage. */ } }, language);
      await context.route('**/*', route => {
        const request = route.request();
        if (process.env.RESPONSIVE_OFFLINE === 'true' && !request.url().startsWith(origin)) return route.abort();
        return request.url().startsWith(origin) || ['image', 'font', 'stylesheet'].includes(request.resourceType()) ? route.continue() : route.abort();
      });
      const page = await context.newPage();
      page.setDefaultTimeout(15000);
      page.on('pageerror', error => pageErrors.push({ language, width: viewport.width, error: error.message }));
      const prefix = `${language}-${viewport.width}`;
      for (const [name, segment] of routes) {
        await navigate(page, `/${language}/${segment}`);
        await inspect(page, `${prefix}-${name}`, language === 'fa' && [390, 768, 1024, 1366].includes(viewport.width) && ['home', 'hostel', 'translator'].includes(name));
        if (name === 'home') {
          const overlap = await page.evaluate(() => {
            const brand = document.querySelector('.header-brand').getBoundingClientRect();
            const controls = document.querySelector('.header-controls').getBoundingClientRect();
            return brand.left < controls.right && controls.left < brand.right && brand.top < controls.bottom && controls.top < brand.bottom;
          });
          assert.equal(overlap, false, `${prefix}: header brand and controls overlap`);
          {
            const brandOrder = await page.evaluate(() => {
              const mark = document.querySelector('.header-brand-mark').getBoundingClientRect();
              const wordmark = document.querySelector('.header-wordmark').getBoundingClientRect();
              const rtl = document.querySelector('.site-header').dir === 'rtl';
              const markOnRight = window.innerWidth < 640 ? !rtl : rtl;
              return markOnRight ? mark.left >= wordmark.right - 1 : mark.right <= wordmark.left + 1;
            });
            assert.equal(brandOrder, true, `${prefix}: brand mark order must match the mobile/desktop language rule`);
            const controlOrder = await page.evaluate(() => {
              const language = document.querySelector('.header-controls button[aria-label="Select language"]').getBoundingClientRect();
              const theme = document.querySelector('.header-controls [data-testid="theme-toggle"]').getBoundingClientRect();
              return document.querySelector('.site-header').dir === 'rtl' ? language.left >= theme.right - 1 : language.right <= theme.left + 1;
            });
            assert.equal(controlOrder, true, `${prefix}: language control must precede the theme control in reading order`);
          }
          if (viewport.width >= 1280) {
            const desktopFits = await page.evaluate(() => {
              const nav = document.querySelector('.desktop-navigation').getBoundingClientRect();
              const brand = document.querySelector('.header-brand').getBoundingClientRect();
              const controls = document.querySelector('.header-controls').getBoundingClientRect();
              const overlaps = rect => nav.left < rect.right && rect.left < nav.right && nav.top < rect.bottom && rect.top < nav.bottom;
              return !overlaps(brand) && !overlaps(controls);
            });
            assert.equal(desktopFits, true, `${prefix}: desktop navigation overlaps header controls`);
          }
          // Larger text and every translation must fit the slide, not just the first image.
          await page.evaluate(() => { document.documentElement.style.fontSize = '20px'; });
          const slideCount = await page.locator('.hero-categories button').count();
          for (let index = 0; index < slideCount; index++) {
            await page.locator('.hero-categories button').nth(index).click();
            const fits = await page.evaluate(() => {
              const slide = document.querySelector('.hero-slide').getBoundingClientRect();
              const copy = document.querySelector('.hero-slide-copy').getBoundingClientRect();
              const actions = document.querySelector('.hero-slide-actions').getBoundingClientRect();
              const controls = document.querySelector('.hero-carousel-controls').getBoundingClientRect();
              return copy.top >= slide.top - 1 && copy.left >= slide.left - 1 && copy.right <= slide.right + 1 && actions.bottom <= controls.top + 1;
            });
            assert.ok(fits, `${prefix}: slide ${index + 1} clips enlarged text or overlaps controls`);
            await inspect(page, `${prefix}-slide-${index + 1}-large-text`);
          }
          await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
        }
        await page.getByTestId('theme-toggle').click();
        assert.equal(await page.locator('html').evaluate(element => element.classList.contains('dark')), true);
        await inspect(page, `${prefix}-${name}-dark`, language === 'fa' && [390, 768].includes(viewport.width) && name === 'home');
        await page.reload({ waitUntil: 'domcontentloaded' });
        await page.locator('#site-preloader').waitFor({ state: 'detached' });
        await page.getByTestId('theme-toggle').waitFor();
        assert.equal(await page.locator('html').evaluate(element => element.classList.contains('dark')), true, 'Appearance must survive reload');
        await page.getByTestId('theme-toggle').click();
        if (name === 'hostels') {
          await page.locator('[aria-controls="stay-extra-filters"]').click();
          await inspect(page, `${prefix}-hostel-filters`);
        }
      }
      await navigate(page, `/${language}/`);
      if (viewport.width < 640) {
        const toggle = page.locator('[aria-controls="mobile-navigation"]');
        await toggle.click();
        await inspect(page, `${prefix}-mobile-menu`);
        await page.locator('main h1').click();
        assert.equal(await toggle.getAttribute('aria-expanded'), 'false', 'Outside tap must close the mobile menu');
      }
      await page.getByRole('button', { name: 'Select language', exact: true }).click();
      await inspect(page, `${prefix}-language-menu`);
      await page.keyboard.press('Escape');
      if (viewport.width < 640) {
        await page.locator('[aria-controls="mobile-navigation"]').click();
        await page.locator('#mobile-navigation > div > div button').last().click();
      } else await page.locator('.app-shell > header').getByRole('button').filter({ has: page.locator('svg.lucide-user-round') }).last().click();
      await page.getByRole('dialog').waitFor();
      await inspect(page, `${prefix}-sign-in`);
      const demoAccounts = page.getByRole('dialog').locator('details');
      if (await demoAccounts.count()) {
        await demoAccounts.locator('summary').click();
        await inspect(page, `${prefix}-sign-in-demo`);
      }
      await page.keyboard.press('Escape');
      for (const [role, authenticated] of [['admin', admin], ['manager', manager], ['account', traveler]]) {
        await context.addCookies(await authenticated.cookies());
        await navigate(page, `/#/${role}`);
        const dashboard = role === 'account' ? 'traveler' : role;
        await page.getByTestId(`${dashboard}-dashboard`).waitFor();
        // The central overview loads its SQL data after the legacy app bootstrap.
        // Measure the populated view, as with other independently loaded catalogues.
        if(role==='admin'){await page.getByTestId('central-overview').getByTestId('count-users').waitFor();await page.evaluate(()=>new Promise(requestAnimationFrame));}
        const adminScreenshot = role === 'admin' && language === 'fa' && [390, 1366].includes(viewport.width);
        await inspect(page, `${prefix}-${role}`, adminScreenshot);
        if (role === 'admin') {
          const reports = page.locator('.admin-report-menu');
          await reports.locator('summary').click();
          await inspect(page, `${prefix}-admin-reports`);
          await reports.locator('summary').click();
          const menu = page.locator('.dashboard-menu-toggle');
          if (await menu.isVisible()) {
            await menu.click();
            await inspect(page, `${prefix}-admin-navigation`, adminScreenshot);
            await page.locator('.admin-drawer-close').click();
          }
        }
        for (const tabName of ['bookings', 'properties', 'managers', 'coupons', 'reviews', 'audit', 'profile', 'reception', 'finance', 'operations', 'hostels', 'rentals', 'articles']) {
          const tab = page.getByTestId('workspace-tab-' + tabName);
          if (await tab.count()) {
            if (!await tab.isVisible()) await page.locator('.dashboard-menu-toggle').click();
            await tab.click();
            await inspect(page, `${prefix}-${role}-${tabName}`);
          }
        }
      }
      await context.close();
    }
  }
  assert.deepEqual(pageErrors, [], 'Uncaught browser errors');
  assert.ok(results.every(result => result.passed), `${results.filter(r => !r.passed).length} responsive layouts failed`);
  console.log(`PASS ${results.length} responsive states across ${viewports.length} widths and ${languages.length} languages`);
} finally {
  await writeFile(path.join(artifacts, 'results.json'), JSON.stringify({ results, pageErrors }, null, 2));
  await writeFile(path.join(artifacts, 'server.log'), output);
  if (browser) await browser.close();
  server.kill('SIGTERM');
  await rm(directory, { recursive: true, force: true });
}
