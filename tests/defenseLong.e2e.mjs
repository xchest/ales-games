import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { preview } from 'vite';
import { TOWER_PADS } from '../src/games/township/minigames/TowerDefenseEngine.ts';
import { playDefenseLesson } from './defenseLesson.e2e.mjs';

const remote = process.argv[2];
const server = remote ? undefined : await preview({ preview: { host: '127.0.0.1', port: 0 } });
const base = remote ?? server.resolvedUrls.local[0];
const artifactDir = 'tests/e2e-artifacts';

async function selectPad(page, padNumber) {
  const board = page.locator('#td-canvas');
  await board.scrollIntoViewIfNeeded();
  const rect = await board.boundingBox();
  assert.ok(rect);
  const pad = TOWER_PADS[padNumber - 1];
  await page.touchscreen.tap(
    rect.x + rect.width * pad.x / 100,
    rect.y + rect.height * pad.y / 100,
  );
}

async function build(page, padNumber, kind) {
  await selectPad(page, padNumber);
  const choice = page.locator(`[data-td-kind="${kind}"]`);
  assert.equal(await choice.isEnabled(), true, `Cannot build ${kind} on pad ${padNumber}`);
  await choice.tap();
}

async function upgrade(page, padNumber) {
  await selectPad(page, padNumber);
  const button = page.locator('#td-upg');
  assert.equal(await button.isEnabled(), true, `Cannot upgrade pad ${padNumber}`);
  await button.tap();
}

async function finishWave(page, wave) {
  const result = page.locator('#td-result-overlay h4');
  const start = page.locator('#td-raid-start');
  for (let step = 0; step < 60 && !await result.isVisible() && !await start.isVisible(); step++) {
    await page.clock.runFor(2500);
  }
  if (wave < 20) {
    assert.equal(await result.isVisible(), false, `Defense ended during wave ${wave}`);
    assert.equal(await page.locator('#td-wave').textContent(), `Vlna ${wave}/20 dokončena`);
    assert.equal(await start.isVisible(), true);
  }
}

const LONG_PLAN = new Map([
  [1, [['upgrade', 1]]],
  [2, [['build', 4, 'cannon']]],
  [3, [['build', 5, 'ice']]],
  [4, [['build', 6, 'cannon'], ['build', 7, 'ice']]],
  [5, [['build', 8, 'cannon']]],
  [6, [['upgrade', 1], ['upgrade', 2], ['upgrade', 3]]],
  [7, [['upgrade', 2]]],
  [8, [['upgrade', 3], ['upgrade', 5]]],
  [9, [['upgrade', 4]]],
  [10, [['upgrade', 4]]],
  [11, [['upgrade', 5]]],
  [12, [['upgrade', 6], ['upgrade', 7]]],
  [13, [['upgrade', 7]]],
  [14, [['upgrade', 6]]],
  [15, [['upgrade', 8]]],
  [16, [['upgrade', 8]]],
]);

let browser;
try {
  await mkdir(artifactDir, { recursive: true });
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));

  await playDefenseLesson(page, base, true);
  await page.clock.install();
  await page.reload();

  const lengthChoices = page.locator('input[name="td-length"]');
  assert.equal(await lengthChoices.count(), 2);
  await page.locator('input[name="td-length"][value="20"]').check();
  await page.locator('#td-speed').tap();

  for (const pad of [1, 2, 3]) await build(page, pad, 'sling');
  await page.locator('#td-raid-start').tap();

  for (let wave = 1; wave <= 20; wave++) {
    await finishWave(page, wave);
    if (wave === 20) break;

    if (wave === 1) {
      const before = {
        gold: await page.locator('#td-gold').textContent(),
        vault: await page.locator('#td-vault').textContent(),
        wave: await page.locator('#td-wave').textContent(),
      };
      await page.clock.runFor(30_000);
      assert.deepEqual({
        gold: await page.locator('#td-gold').textContent(),
        vault: await page.locator('#td-vault').textContent(),
        wave: await page.locator('#td-wave').textContent(),
      }, before, 'Inter-wave preparation must not be timed');
    }

    // The remaining upgrades are a normal, deterministic player plan. Each action
    // is made from the visible build phase and is constrained by earned gold.
    const actions = LONG_PLAN.get(wave) ?? [];
    for (const [action, pad, kind] of actions) {
      if (action === 'build') await build(page, pad, kind);
      else await upgrade(page, pad);
    }
    if (wave === 1) {
      await page.screenshot({ path: `${artifactDir}/treasury-long-build-phase.png` });
    }

    const nextWave = wave + 1;
    assert.equal(await page.locator('.td-roster').getAttribute('data-wave'), String(nextWave));
    await page.locator('#td-raid-start').tap();
    await page.clock.runFor(50);
    assert.equal(await page.locator('#td-wave').textContent(), `Vlna ${nextWave}/20`);
  }

  const result = page.locator('#td-result-overlay');
  assert.equal(await result.locator('h4').textContent({ timeout: 5000 }), 'Pokladnice ubráněna!');
  assert.match(await result.locator('.td-score-count').textContent(), /[1-6] \/ 6/);
  await page.screenshot({ path: `${artifactDir}/treasury-long-win.png` });

  await page.locator('#td-replay').tap();
  assert.equal(await page.locator('#td-vault').textContent(), 'Vaky 6/6');
  assert.equal(await page.locator('#td-gold').textContent(), 'Na stavbu 75');
  assert.equal(await page.locator('#td-raid-start').isVisible(), true);
  assert.equal(await page.locator('input[name="td-length"][value="20"]').isChecked(), true);
  assert.deepEqual(errors, []);
  console.log('LONG_DEFENSE_E2E_PASS: 20 waves, untimed build phases, upgrades, win and replay');
  await context.close();
} finally {
  await browser?.close();
  if (server) await new Promise(resolve => server.httpServer.close(resolve));
}
