import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { preview } from 'vite';
import { TOWER_PADS } from '../src/games/township/minigames/TowerDefenseEngine.ts';
import { playDefenseLesson } from './defenseLesson.e2e.mjs';

// Pass the Pages base URL to replay these same inputs against a deployed build.
const remote = process.argv[2];
const server = remote ? undefined : await preview({ preview: { host: '127.0.0.1', port: 0 } });
const base = remote ?? server.resolvedUrls.local[0];
const artifactDir = 'tests/e2e-artifacts';
let browser;
try {
  await mkdir(artifactDir, { recursive: true });
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  for (const [width, height, touch] of [[390, 844, true], [1280, 800, false]]) {
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await playDefenseLesson(page, base, touch);
    await page.clock.install();
    await page.reload();
    await page.locator('#td-speed').click();
    for (const { pads, bags, title } of [
      { pads: [3, 7, 8], bags: 0, title: 'Obrana padla' },
      { pads: [1, 2, 3], bags: 6, title: 'Pokladnice ubráněna!' },
    ]) {
      const board = page.locator('#td-canvas');
      await board.scrollIntoViewIfNeeded();
      const rect = await board.boundingBox();
      for (const pad of pads) {
        const point = TOWER_PADS[pad - 1];
        const x = rect.x + rect.width * point.x / 100;
        const y = rect.y + rect.height * point.y / 100;
        if (touch) await page.touchscreen.tap(x, y);
        else await page.mouse.click(x, y);
        await page.locator('[data-td-kind="sling"]').click();
      }
      await page.clock.runFor(64);
      assert.equal(await page.locator('#td-gold').textContent(), 'Na stavbu 0');
      await page.getByRole('button', { name: 'Spustit nácvik' }).click();
      const result = page.locator('#td-result-overlay h4');
      for (let step = 0; step < 20 && !await result.isVisible(); step++) await page.clock.runFor(5000);
      assert.equal(await result.textContent({ timeout: 5000 }), title);
      assert.equal(await page.locator('#td-vault').textContent(), `Vaky ${bags}/6`);
      const rewarded = await page.evaluate(() => JSON.parse(localStorage.getItem('ales_games_township_v1')).data.defensePracticeRewardClaimed);
      assert.equal(!!rewarded, bags > 0);
      await page.screenshot({path: `${artifactDir}/treasury-${width}-${bags}.png`});
      console.log(width, pads.join(','), title, `${bags}/6`);
      if (bags === 0) {
        await page.getByRole('button', { name: 'Zkusit znovu' }).click();
        await page.clock.runFor(64);
        assert.equal(await page.locator('#td-vault').textContent(), 'Vaky 6/6');
        assert.equal(await page.locator('#td-gold').textContent(), 'Na stavbu 75');
      }
    }
    assert.deepEqual(errors, []);
    await context.close();
  }
} finally {
  await browser?.close();
  if (server) await new Promise(resolve => server.httpServer.close(resolve));
}
