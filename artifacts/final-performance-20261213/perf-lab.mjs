import { chromium } from '@playwright/test';
import { publicHomePoemsPage } from '../../e2e/home/fixtures.ts';
import { publicPoem } from '../../e2e/poems/fixtures.ts';
import { publicAuthor } from '../../e2e/authors/fixtures.ts';
import { writeFile } from 'node:fs/promises';

const targets = [
  { name: 'previousRoseInk', url: 'http://127.0.0.1:4197' },
  { name: 'chunkFix', url: 'http://127.0.0.1:4198' },
];
const devices = [
  { name: 'desktop', width: 1440, height: 1000, cpu: 1, latency: 40, download: 10_000_000 },
  { name: 'mobile', width: 390, height: 844, cpu: 4, latency: 150, download: 1_600_000 },
];
const routes = [
  { name: 'feed', path: '/', marker: 'Search poems' },
  { name: 'poem', path: '/poems/logged-out-test-poem/101', marker: publicPoem.title },
  { name: 'profile', path: '/authors/301', marker: publicAuthor.name },
  { name: 'editor-gate', path: '/poems/new', marker: 'Sign in to create a poem' },
];
const browser = await chromium.launch({ headless: true });
const results = [];
async function installApiMocks(page) {
  await page.route('**/api/v1/**', async (route) => {
    const req = route.request();
    const pathname = new URL(req.url()).pathname;
    let status = 200;
    let body = {};
    if (pathname.endsWith('/feed')) body = [];
    else if (pathname === '/api/v1/poems' || pathname.startsWith('/api/v1/poems?')) body = publicHomePoemsPage;
    else if (pathname === '/api/v1/poems/101') body = publicPoem;
    else if (pathname.includes('/interactions/poems/101/comments')) body = { comments: [], hasMore: false, nextCursor: null };
    else if (pathname === '/api/v1/users/301/profile') body = publicAuthor;
    else if (pathname.includes('/check-email') || pathname.includes('/check-nickname')) body = false;
    else if (pathname.endsWith('/notifications')) body = { notifications: [], hasMore: false, nextCursor: null };
    else if (pathname.endsWith('/friends/requests')) body = { received: [], sent: [] };
    else if (pathname.endsWith('/poems/me') || pathname.endsWith('/poems/saved') || pathname.endsWith('/poems/collections')) body = [];
    else if (req.method() === 'GET' && pathname.includes('/poems/')) { status = 404; body = { code: 'NOT_FOUND', message: 'Poem not found.' }; }
    await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
  });
}
async function takeMetrics(page) {
  return page.evaluate(() => {
    const entries = performance.getEntriesByType('resource');
    const jsCss = entries.filter((entry) => /\.(js|css)(?:\?|$)/.test(entry.name));
    const po = window.__perf || {};
    return {
      lcpMs: Math.round(po.lcp || 0),
      cls: Number((po.cls || 0).toFixed(4)),
      longTaskCount: po.longTasks?.length || 0,
      longTaskTotalMs: Math.round((po.longTasks || []).reduce((a, x) => a + x, 0)),
      jsCssTransferredBytes: jsCss.reduce((a, x) => a + (x.transferSize || 0), 0),
      jsCssEncodedBytes: jsCss.reduce((a, x) => a + (x.encodedBodySize || 0), 0),
      jsCssRequests: jsCss.length,
      resources: jsCss.map((x) => ({ url: new URL(x.name).pathname, transfer: x.transferSize || 0, encoded: x.encodedBodySize || 0 })),
    };
  });
}
for (const target of targets) for (const device of devices) for (const routeInfo of routes) {
  for (let run = 1; run <= 5; run++) {
    const context = await browser.newContext({ viewport: { width: device.width, height: device.height }, isMobile: device.name === 'mobile', deviceScaleFactor: 1, reducedMotion: 'reduce' });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: false });
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: device.latency, downloadThroughput: device.download / 8, uploadThroughput: 750_000 / 8, connectionType: device.name === 'mobile' ? 'cellular3g' : 'wifi' });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: device.cpu });
    await page.addInitScript(() => {
      window.__perf = { lcp: 0, cls: 0, longTasks: [] };
      try {
        new PerformanceObserver((list) => { for (const e of list.getEntries()) window.__perf.lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
        new PerformanceObserver((list) => { for (const e of list.getEntries()) if (!e.hadRecentInput) window.__perf.cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
        new PerformanceObserver((list) => { for (const e of list.getEntries()) window.__perf.longTasks.push(e.duration); }).observe({ type: 'longtask', buffered: true });
      } catch {}
    });

    const started = performance.now();
    await page.goto(`${target.url}${routeInfo.path}`, { waitUntil: 'domcontentloaded' });
    await page.locator('main').first().waitFor({ state: 'visible', timeout: 5000 }).catch(() => {});
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const firstView = await takeMetrics(page);
    const initialMs = Math.round(performance.now() - started);
    const warmStart = performance.now();
    await page.goto(`${target.url}${routeInfo.path}`, { waitUntil: 'domcontentloaded' });
    await page.locator('main').first().waitFor({ state: 'visible', timeout: 5000 }).catch(() => {});
    await page.evaluate(() => document.fonts.ready);
    const warm = await takeMetrics(page);
    const warmMs = Math.round(performance.now() - warmStart);
    results.push({ build: target.name, device: device.name, route: routeInfo.name, run, cold: { ...firstView, elapsedMs: initialMs }, warm: { ...warm, elapsedMs: warmMs } });
    console.log(target.name, device.name, routeInfo.name, run, 'cold', initialMs, 'warm', warmMs);
    await context.close();
  }
}
await browser.close();
const output = new URL('./final-server-mock-performance-comparison.json', import.meta.url);
await writeFile(output, JSON.stringify({ method: 'Playwright Chromium production builds; API simulated by local CORS mock server (no Playwright route interception); 5 repetitions per build/device/route; same source and API URL, old vs corrected manualChunks; desktop 40ms/10Mbps/1x CPU, mobile 150ms/1.6Mbps/4x CPU; fresh-context cold visit and normal same-URL navigation warm visit; hashed assets gzip-compressed and Cache-Control immutable', results }, null, 2));
console.log(JSON.stringify({ runs: results.length, output: output.pathname, sample: results[0] }, null, 2));








