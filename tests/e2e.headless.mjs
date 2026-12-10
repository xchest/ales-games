import { chromium } from 'playwright-core';
import { execSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const PORT = 4173;
const BASE_URL = `http://127.0.0.1:${PORT}/`;
const ARTIFACT_DIR = path.resolve('tests/e2e-artifacts');
fs.mkdirSync(ARTIFACT_DIR, { recursive: true });

function startPreviewServer() {
  const isWin = process.platform === 'win32';
  const proc = spawn(isWin ? 'npx.cmd' : 'npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], {
    stdio: ['ignore', 'pipe', 'pipe'],
    shell: isWin,
  });
  proc.stderr.on('data', (d) => process.stderr.write(d));
  return proc;
}

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Preview server did not start at ${url}`);
}

async function run() {
  const server = startPreviewServer();
  let browser;
  try {
    await waitForServer(BASE_URL);
    browser = await chromium.launch({ channel: 'chrome', headless: true });

    const errors = [];
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });

    // 1. Splash screen (Desktop 1280x800)
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    const splashTitle = await page.locator('.splash-title').textContent();
    assert.equal(splashTitle?.trim(), 'CHRONOTOWN', 'Splash title must be CHRONOTOWN');
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'splash.png') });

    // 2. Match-3 on iPhone SE (375x667) & iPhone 14 (390x844)
    for (const vp of [
      { name: 'se', width: 375, height: 667 },
      { name: 'iphone14', width: 390, height: 844 },
    ]) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto(`${BASE_URL}?vp=${vp.name}#match3`, { waitUntil: 'networkidle' });
      await page.locator('[data-sb] em').first().waitFor({ timeout: 5000 });
      const priceLabels = page.locator('[data-sb] em');
      const prices = (await priceLabels.allTextContents()).map(price => price.trim());
      assert.deepEqual(prices, ['40', '40', '60', '100'], 'Booster prices must render');
      assert.equal(await priceLabels.getByRole('img', { name: 'mincí' }).count(), prices.length);
      await page.locator('#m3-start-btn').click();
      await page.waitForTimeout(150);

      const geom = await page.evaluate(() => {
        const iw = window.innerWidth;
        const leftHud = document.querySelector('.m3-side-left')?.getBoundingClientRect();
        const frame = document.querySelector('.m3-wood-frame')?.getBoundingClientRect();
        const rightBar = document.querySelector('.m3-side-right')?.getBoundingClientRect();
        const els = Array.from(document.querySelectorAll('.m3-side-left, .m3-wood-frame, .m3-side-right, .m3-booster-btn, .m3-goals-col, .m3-moves-box'));
        const maxRight = Math.max(...els.map((e) => e.getBoundingClientRect().right));
        return {
          cells: document.querySelectorAll('.m3-cell').length,
          voids: document.querySelectorAll('.m3-void').length,
          overflowRight: maxRight > iw + 1,
          overlapTop: leftHud && frame ? frame.top < leftHud.bottom - 1 : true,
          overlapBottom: frame && rightBar ? frame.bottom > rightBar.top + 1 : true,
        };
      });
      assert.equal(geom.cells, 49, `Expected 49 cells on ${vp.name}`);
      assert.equal(geom.voids, 0, `Expected 0 voids on ${vp.name}`);
      assert.equal(geom.overflowRight, false, `Overflow right on ${vp.name}`);
      assert.equal(geom.overlapTop, false, `Overlap top on ${vp.name}`);
      assert.equal(geom.overlapBottom, false, `Overlap bottom on ${vp.name}`);
      if (vp.name === 'iphone14') {
        await page.screenshot({ path: path.join(ARTIFACT_DIR, 'match3_mobile.png') });
      }
    }

    // 3. First expedition on iPhone SE (375x667)
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto(`${BASE_URL}?expedition=1#township`, { waitUntil: 'networkidle' });
    await page.locator('#ts-expedition').click();
    const lockedStone = page.locator('.m3-chained');
    await lockedStone.waitFor();
    assert.equal(await lockedStone.count(), 1);
    assert.ok(await lockedStone.locator('.m3-padlock svg').isVisible());
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'expedition_padlock.png') });
    await lockedStone.click();
    assert.equal(await lockedStone.getAttribute('aria-pressed'), 'false');

    await page.locator('.m3-cell[data-r="1"][data-c="2"]').click();
    await page.locator('.m3-cell[data-r="2"][data-c="2"]').click();
    await lockedStone.waitFor({ state: 'detached' });
    await page.locator('#m3-board[aria-busy="false"]').waitFor();
    await page.locator('.m3-cell[data-r="4"][data-c="1"]').click();
    await page.locator('.m3-cell[data-r="5"][data-c="1"]').click();
    await page.getByRole('button', { name: 'Vyrazit s lovci', exact: true }).waitFor();

    // 4. Tower Defense (#defense) on Desktop (1280x800) & Mobile (390x844)
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`${BASE_URL}?td=1#defense`, { waitUntil: 'networkidle' });
    await page.locator('#td-gold').waitFor({ timeout: 5000 });
    await page.waitForTimeout(200);
    const goldBefore = await page.locator('#td-gold').textContent();
    await page.locator('[data-td-kind="sling"]').click();
    await page.waitForTimeout(150);
    const goldAfter = await page.locator('#td-gold').textContent();
    assert.notEqual(goldBefore, goldAfter, 'Placing Sling tower must deduct gold');
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'defense_desktop.png') });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(200);
    const tdGeom = await page.evaluate(() => {
      const iw = window.innerWidth;
      const hud = document.querySelector('.td-hud')?.getBoundingClientRect();
      const canvas = document.querySelector('#td-canvas')?.getBoundingClientRect();
      const bar = document.querySelector('#td-bar')?.getBoundingClientRect();
      return {
        overflowRight: (canvas?.right ?? 0) > iw + 1 || (bar?.right ?? 0) > iw + 1,
        overlapTop: hud && canvas ? canvas.top < hud.bottom - 1 : true,
        overlapBottom: canvas && bar ? canvas.bottom > bar.top + 1 : true,
      };
    });
    assert.equal(tdGeom.overflowRight, false, 'TD overflow right on mobile');
    assert.equal(tdGeom.overlapTop, false, 'TD overlap top on mobile');
    assert.equal(tdGeom.overlapBottom, false, 'TD overlap bottom on mobile');
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'defense_mobile.png') });

    assert.equal(errors.length, 0, `Unexpected runtime errors: ${errors.join('; ')}`);
    console.log('E2E_HEADLESS_PASS: splash + match3 (375x667, 390x844) + first expedition padlock + tower-defense (1280x800, 390x844), 0 errors');
  } finally {
    if (browser) await browser.close();
    if (process.platform === 'win32' && server.pid) {
      try {
        execSync(`taskkill /pid ${server.pid} /T /F`, { stdio: 'ignore' });
      } catch {
        // ignore
      }
    } else {
      server.kill();
    }
  }
}

run()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('E2E_HEADLESS_FAIL:', err);
    process.exit(1);
  });
