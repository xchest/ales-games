import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { preview } from 'vite';

// Hold the actual worker until the thief is holding a bag. This reproduces a
// slow first visit without depending on network speed or a fixed sleep.
let releaseWorker;
const firstInstall = new Promise(resolve => { releaseWorker = resolve; });
let version = 1;
const worker = await readFile(new URL('../public/sw.js', import.meta.url), 'utf8');
const server = await preview({
  preview: { host: '127.0.0.1', port: 0 },
  plugins: [{
    name: 'time-first-worker-install',
    configurePreviewServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (req.url?.split('?')[0] !== '/sw.js') return next();
        await firstInstall;
        res.writeHead(200, { 'Content-Type': 'text/javascript', 'Cache-Control': 'no-store' });
        res.end(`${worker}\n// test revision ${version}`);
      });
    },
  }],
});

let browser;
try {
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await page.goto(server.resolvedUrls.local[0] + '#defense');
  await page.locator('#td-vault').filter({ hasText: '5/6' }).waitFor();
  await page.evaluate(() => { window.firstDefenseDocument = true; });
  releaseWorker();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  const board = await page.locator('#td-canvas').boundingBox();
  await page.touchscreen.tap(board.x + board.width * .825, board.y + board.height * .82);
  await page.getByRole('button', { name: 'Připravit obranu' }).waitFor();
  assert.equal(await page.locator('#td-vault').textContent(), 'Vaky 6/6');
  assert.equal(await page.evaluate(() => window.firstDefenseDocument), true);

  // A real subsequent worker update still refreshes the app with its saved lesson.
  version++;
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'domcontentloaded' }),
    page.evaluate(async () => { await (await navigator.serviceWorker.ready).update(); }),
  ]);
  await page.getByRole('button', { name: 'Spustit nácvik' }).waitFor();
  assert.equal(await page.evaluate(() => window.firstDefenseDocument), undefined);
  console.log('First claim preserved the active touch lesson. A subsequent worker update refreshed with progress saved.');
} finally {
  releaseWorker();
  await browser?.close();
  await new Promise(resolve => server.httpServer.close(resolve));
}
