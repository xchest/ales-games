import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { preview } from 'vite';
import { TOWER_DEFS, TOWER_PADS, TOWER_SPECIALIZATIONS } from '../src/games/township/minigames/TowerDefenseEngine.ts';
import { playDefenseLesson } from './defenseLesson.e2e.mjs';

const remote = process.argv[2] && process.argv[2] !== '-' ? process.argv[2] : undefined;
const requestedStrategy = process.argv[3] ?? 'all';
const strategyNames = requestedStrategy === 'all'
  ? ['classic', 'branch-a', 'branch-b']
  : [requestedStrategy];
assert.ok(strategyNames.every(name => ['classic', 'branch-a', 'branch-b'].includes(name)),
  `Unknown strategy "${requestedStrategy}"; use all, classic, branch-a or branch-b`);
const server = remote ? undefined : await preview({ preview: { host: '127.0.0.1', port: 0 } });
const base = remote ?? server.resolvedUrls.local[0];
const artifactDir = process.env.DEFENSE_ARTIFACTS ?? 'tests/e2e-artifacts';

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
  assert.equal(await choice.isEnabled(), true,
    `Cannot build ${kind} on pad ${padNumber}; gold=${await page.locator('#td-gold').innerText()}, bar=${await page.locator('#td-bar').innerText()}`);
  await choice.tap();
  await page.clock.runFor(64);
}

async function upgrade(page, padNumber) {
  await selectPad(page, padNumber);
  const button = page.locator('#td-upg');
  assert.equal(await button.isEnabled(), true, `Cannot upgrade pad ${padNumber}`);
  await button.tap();
  await page.clock.runFor(64);
}

async function specialize(page, padNumber, kind, id, screenshotPath) {
  await selectPad(page, padNumber);
  const options = page.locator('[data-td-specialization]');
  assert.equal(await options.count(), 2);
  const choice = page.locator(`[data-td-specialization="${id}"]`);
  assert.ok(await choice.isEnabled(), `Cannot specialize pad ${padNumber} as ${id}`);
  const spec = TOWER_SPECIALIZATIONS[kind].find(entry => entry.id === id);
  assert.ok(spec);
  assert.ok((await choice.innerText()).includes(spec.name));
  assert.ok((await choice.innerText()).includes(String(spec.cost)));
  if (screenshotPath) await page.screenshot({path: screenshotPath});
  const gold = async () => Number((await page.locator('#td-gold').innerText()).match(/\d+/)[0]);
  const before = await gold();
  await choice.tap();
  await page.clock.runFor(64);
  assert.equal(await gold(), before - spec.cost);
  assert.equal(await options.count(), 0, 'A tower gets one specialization');
  assert.ok((await page.locator('#td-bar').innerText()).includes(spec.name));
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

const PREHISTORIC_LAYOUT = [
  [1, 'spear'], [2, 'sling'], [3, 'ember'], [4, 'drum'],
  [5, 'spear'], [6, 'ember'], [7, 'sling'], [8, 'ice'],
];

async function verifyLongTowerCards(page) {
  await selectPad(page, 1);
  const cards = page.locator('[data-td-kind]');
  assert.equal(await cards.count(), 6, 'Long defense exposes all six tower cards');
  for (const kind of ['spear', 'ember', 'drum']) {
    const card = page.locator(`[data-td-kind="${kind}"]`);
    const text = await card.innerText();
    assert.ok(text.includes(TOWER_DEFS[kind].name), `${kind} card has its visible name`);
    assert.ok(text.includes(String(TOWER_DEFS[kind].cost)), `${kind} card has its visible price`);
  }
}

function prehistoricInvestor(branch) {
  const built = new Set();
  const levels = new Map();
  const specialized = new Set();
  const actionLog = [];

  return {
    actionLog,
    async invest(page, completedWave) {
      let changed = true;
      while (changed) {
        changed = false;
        const gold = Number((await page.locator('#td-gold').innerText()).match(/\d+/)[0]);

        const missing = PREHISTORIC_LAYOUT.find(([pad, kind]) => !built.has(pad) && gold >= TOWER_DEFS[kind].cost);
        if (missing) {
          const [pad, kind] = missing;
          await build(page, pad, kind);
          built.add(pad);
          levels.set(pad, 1);
          actionLog.push([completedWave, 'build', pad, kind]);
          console.log(`LONG_DEFENSE_ACTION wave=${completedWave} build pad=${pad} kind=${kind}`);
          changed = true;
          continue;
        }

        const levelTwo = PREHISTORIC_LAYOUT.find(([pad, kind]) => {
          const cost = Math.round(TOWER_DEFS[kind].cost * 0.85 * (levels.get(pad) ?? 0));
          return built.has(pad) && levels.get(pad) === 1 && gold >= cost;
        });
        if (levelTwo) {
          const [pad] = levelTwo;
          await upgrade(page, pad);
          levels.set(pad, 2);
          actionLog.push([completedWave, 'upgrade', pad, 2]);
          console.log(`LONG_DEFENSE_ACTION wave=${completedWave} upgrade pad=${pad} level=2`);
          changed = true;
          continue;
        }

        const unspecialized = PREHISTORIC_LAYOUT.find(([pad, kind]) => {
          const spec = TOWER_SPECIALIZATIONS[kind][branch];
          return levels.get(pad) >= 2 && !specialized.has(pad) && gold >= spec.cost;
        });
        if (unspecialized) {
          const [pad, kind] = unspecialized;
          const spec = TOWER_SPECIALIZATIONS[kind][branch];
          const firstSpecialization = specialized.size === 0
            ? `${artifactDir}/treasury-${branch === 0 ? 'branch-a' : 'branch-b'}-specialization.png`
            : undefined;
          await specialize(page, pad, kind, spec.id, firstSpecialization);
          specialized.add(pad);
          actionLog.push([completedWave, 'specialize', pad, spec.id]);
          console.log(`LONG_DEFENSE_ACTION wave=${completedWave} specialize pad=${pad} id=${spec.id}`);
          changed = true;
          continue;
        }

        const levelThree = PREHISTORIC_LAYOUT.find(([pad, kind]) => {
          const cost = Math.round(TOWER_DEFS[kind].cost * 0.85 * 2);
          return levels.get(pad) === 2 && specialized.has(pad) && gold >= cost;
        });
        if (levelThree) {
          const [pad] = levelThree;
          await upgrade(page, pad);
          levels.set(pad, 3);
          actionLog.push([completedWave, 'upgrade', pad, 3]);
          console.log(`LONG_DEFENSE_ACTION wave=${completedWave} upgrade pad=${pad} level=3`);
          changed = true;
        }
      }
    },
  };
}

async function runStrategy(browser, storageState, defenseUrl, strategyName) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    storageState,
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));

  try {
    await page.goto(defenseUrl);
    await page.clock.install();
    await page.reload();
    const lengthChoices = page.locator('input[name="td-length"]');
    assert.equal(await lengthChoices.count(), 2);
    await page.locator('input[name="td-length"][value="20"]').check();
    await verifyLongTowerCards(page);
    await page.locator('#td-speed').tap();

    const investor = strategyName === 'classic'
      ? undefined
      : prehistoricInvestor(strategyName === 'branch-a' ? 0 : 1);
    if (investor) {
      await investor.invest(page, 0);
    } else {
      for (const pad of [1, 2, 3]) await build(page, pad, 'sling');
    }
    await page.locator('#td-raid-start').tap();

    for (let wave = 1; wave <= 20; wave++) {
      await finishWave(page, wave);
      if (wave === 20) break;

      if (wave === 1 && strategyName === 'classic') {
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

      if (investor) {
        await investor.invest(page, wave);
      } else {
        for (const [action, pad, kind] of LONG_PLAN.get(wave) ?? []) {
          if (action === 'build') await build(page, pad, kind);
          else await upgrade(page, pad);
        }
      }
      if (wave === 1) {
        await page.screenshot({ path: `${artifactDir}/treasury-${strategyName}-build-phase.png` });
      }

      const nextWave = wave + 1;
      assert.equal(await page.locator('.td-roster').getAttribute('data-wave'), String(nextWave));
      await page.locator('#td-raid-start').tap();
      await page.clock.runFor(50);
      assert.equal(await page.locator('#td-wave').textContent(), `Vlna ${nextWave}/20`);
    }

    const result = page.locator('#td-result-overlay');
    assert.equal(await result.locator('h4').textContent({ timeout: 5000 }), 'Pokladnice ubráněna!');
    const score = await result.locator('.td-score-count').textContent();
    if (investor) assert.equal(score.replace(/\s/g, ''), '6/6');
    else assert.match(score, /[1-6] \/ 6/);
    await page.screenshot({ path: `${artifactDir}/treasury-${strategyName}-win.png` });

    await page.locator('#td-replay').tap();
    assert.equal(await page.locator('#td-vault').textContent(), 'Vaky 6/6');
    assert.equal(await page.locator('#td-gold').textContent(), 'Na stavbu 75');
    assert.equal(await page.locator('#td-raid-start').isVisible(), true);
    assert.equal(await page.locator('input[name="td-length"][value="20"]').isChecked(), true);
    assert.deepEqual(errors, []);
    return investor?.actionLog ?? [];
  } finally {
    await context.close();
  }
}

let browser;
try {
  await mkdir(artifactDir, { recursive: true });
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const lessonContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const lessonPage = await lessonContext.newPage();
  await playDefenseLesson(lessonPage, base, true);
  const defenseUrl = lessonPage.url();
  const storageState = await lessonContext.storageState();
  await lessonContext.close();

  for (const strategyName of strategyNames) {
    const actionLog = await runStrategy(browser, storageState, defenseUrl, strategyName);
    console.log(`LONG_DEFENSE_STRATEGY_PASS ${strategyName}: ${JSON.stringify(actionLog)}`);
  }
  console.log(`LONG_DEFENSE_E2E_PASS: ${strategyNames.join(', ')}`);
} finally {
  await browser?.close();
  if (server) await new Promise(resolve => server.httpServer.close(resolve));
}
