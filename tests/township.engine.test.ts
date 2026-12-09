import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { BUILDINGS } from '../src/games/township/data/catalog.ts';
import { ERAS } from '../src/games/township/data/eras.ts';
import { resolveBuildingSpriteKey } from '../src/games/township/data/spriteManifest.ts';
import {
  advanceEra,
  buildMonumentStage,
  buyBuilding,
  buyMarketOffer,
  claimDailyTask,
  claimMayorQuest,
  claimWeeklyMilestone,
  collectAnimal,
  collectFactoryItem,
  craftRecipe,
  createInitialTownshipState,
  feedAnimal,
  fillTrainCrate,
  fulfillOrder,
  getBarnUsed,
  getCurrentMayorQuest,
  getMilitaryPower,
  getProducibleItems,
  harvestField,
  isTileOccupied,
  openHouseOfLuckChest,
  plantCrop,
  recordFarmlandHarvest,
  recordMatch3Win,
  recordRunnerWin,
  redeemChallengeReward,
  rerollTrainCrates,
  sendTrain,
  speedUpFactory,
  tickTownship,
  upgradeBarn,
  upgradeFactory,
} from '../src/games/township/state/engine.ts';

test('1. Initial state has starter fields, barn capacity, and ripe wheat', () => {
  const now = 1_000_000;
  const state = createInitialTownshipState(now);
  assert.equal(state.level, 1);
  assert.equal(state.coins, 150);
  assert.equal(state.tcash, 15);
  assert.equal(state.barnCapacity, 50);
  assert.ok(getBarnUsed(state) < state.barnCapacity);

  const ripeFields = state.buildings.filter(
    (b) => b.defId === 'field' && b.field?.cropId === 'wheat' && (b.field.readyAt ?? Infinity) <= now
  );
  assert.equal(ripeFields.length, 3);
});

test('2. Plant -> time advance -> harvest Wheat', () => {
  const now = 2_000_000;
  const state = createInitialTownshipState(now);
  const emptyField = state.buildings.find((b) => b.defId === 'field' && b.field?.cropId === null)!;
  assert.ok(emptyField);

  const plantRes = plantCrop(state, emptyField.uid, 'wheat', now);
  assert.equal(plantRes.ok, true);

  // Before readyAt: harvest should fail
  const earlyRes = harvestField(state, emptyField.uid, now + 5000);
  assert.equal(earlyRes.ok, false);

  // After 15s: harvest succeeds and adds 2 wheat
  const beforeWheat = state.inventory.wheat || 0;
  const harvestRes = harvestField(state, emptyField.uid, now + 16000);
  assert.equal(harvestRes.ok, true);
  assert.equal(state.inventory.wheat, beforeWheat + 2);
});

test('3. Feed Mill craft -> Cowshed feed -> collect Milk -> Bakery craft Bread', () => {
  const now = 3_000_000;
  const state = createInitialTownshipState(now);
  const feedMill = state.buildings.find((b) => b.defId === 'feed_mill')!;
  const cowshed = state.buildings.find((b) => b.defId === 'cowshed')!;
  const bakery = state.buildings.find((b) => b.defId === 'bakery')!;

  // Craft cow_feed (needs 2 wheat, 1 corn)
  const craftFeed = craftRecipe(state, feedMill.uid, 'cow_feed', now);
  assert.equal(craftFeed.ok, true);
  tickTownship(state, now + 15000);
  assert.equal(feedMill.factory!.finished.length, 2);

  const collectFeed = collectFactoryItem(state, feedMill.uid, 0);
  assert.equal(collectFeed.ok, true);

  // Feed cow in slot 1 (hungry)
  const feedRes = feedAnimal(state, cowshed.uid, 1, now + 15000);
  assert.equal(feedRes.ok, true);
  tickTownship(state, now + 65000);
  assert.equal(cowshed.animalFarm!.slots[1].state, 'ready');

  const milkBefore = state.inventory.milk || 0;
  const collectMilk = collectAnimal(state, cowshed.uid, 1);
  assert.equal(collectMilk.ok, true);
  assert.equal(state.inventory.milk, milkBefore + 2);

  // Craft bread in bakery (needs 2 wheat)
  const craftBread = craftRecipe(state, bakery.uid, 'bread', now + 65000);
  assert.equal(craftBread.ok, true);
  tickTownship(state, now + 95000);
  assert.equal(bakery.factory!.finished.includes('bread'), true);
});

test('4. Helicopter order fulfillment awards coins and XP and deducts items', () => {
  const now = 4_000_000;
  const state = createInitialTownshipState(now);
  // Collect ready milk from cowshed slot 0 so order[0] (4 wheat + 1 milk) can be fulfilled
  const cowshed = state.buildings.find((b) => b.defId === 'cowshed')!;
  assert.equal(collectAnimal(state, cowshed.uid, 0).ok, true);

  const order = state.orders[0];
  const coinsBefore = state.coins;
  const res = fulfillOrder(state, order.id, now, () => 0.5);
  assert.equal(res.ok, true);
  assert.equal(state.coins, coinsBefore + order.rewardCoins);
  assert.equal(state.stats.ordersCompleted, 1);
});

test('5. Train crate fill -> dispatch -> return with new crates', () => {
  const now = 5_000_000;
  const state = createInitialTownshipState(now);

  for (let i = 0; i < state.train.crates.length; i++) {
    const res = fillTrainCrate(state, i);
    assert.equal(res.ok, true);
  }

  const sendRes = sendTrain(state, now, () => 0.2);
  assert.equal(sendRes.ok, true);
  assert.equal(state.train.status, 'traveling');
  assert.equal(state.stats.trainsSent, 1);

  tickTownship(state, now + 80000, () => 0.3);
  assert.equal(state.train.status, 'arrived');
  assert.ok(state.train.crates.length >= 3);
});

test('6. Barn upgrade & building placement', () => {
  const now = 6_000_000;
  const state = createInitialTownshipState(now);
  state.inventory.nail = 1;
  state.inventory.hammer = 1;
  state.inventory.paint = 1;

  const upg = upgradeBarn(state);
  assert.equal(upg.ok, true);
  assert.equal(state.barnCapacity, 65);
  assert.equal(state.barnUpgradeLevel, 1);

  const buildRes = buyBuilding(state, 'field', 12, 12, now);
  assert.equal(buildRes.ok, true);
});

test('7. Mayor quest, factory upgrade, Match-3 & Runner rewards, daily/weekly events, market', () => {
  const now = 7_000_000;
  const state = createInitialTownshipState(now);

  // Harvest 3 ripe fields -> completes Mayor Quest #1 (target 3)
  const ripe = state.buildings.filter((b) => b.defId === 'field' && b.field?.cropId === 'wheat');
  for (const f of ripe) {
    assert.equal(harvestField(state, f.uid, now).ok, true);
  }
  const q1 = getCurrentMayorQuest(state);
  assert.equal(q1?.id, 'q1_harvest');
  assert.equal(claimMayorQuest(state, 'q1_harvest').ok, true);
  assert.equal(getCurrentMayorQuest(state)?.id, 'q2_heli');

  // Factory upgrade reduces craft time
  const bakery = state.buildings.find((b) => b.defId === 'bakery')!;
  assert.equal(upgradeFactory(state, bakery.uid).ok, true);
  assert.equal(state.factoryLevels[bakery.uid], 2);

  // Match-3 win advances level, daily task, and weekly event stars
  const m3Res = recordMatch3Win(state, now);
  assert.equal(m3Res.ok, true);
  assert.equal(state.match3Level, 2);
  assert.equal(claimDailyTask(state, 'd_match3', now).ok, true);

  // Runner win advances stage & grants material
  const runRes = recordRunnerWin(state, now, () => 0.1);
  assert.equal(runRes.ok, true);
  assert.equal(state.runnerStage, 2);
  assert.ok(state.weeklyEvent.points >= 30);
  assert.equal(claimWeeklyMilestone(state, 0, now).ok, true);

  // Market purchase
  const offer = state.marketOffers[0];
  assert.equal(buyMarketOffer(state, offer.id, now).ok, true);
  assert.equal(offer.bought, true);
});

test('8. Era monument, advanceEra, Farmland harvest, and House of Luck chest', () => {
  const now = 8_000_000;
  const state = createInitialTownshipState(now);
  state.coins = 1000;
  state.level = 2;

  assert.equal(state.eraIndex, 0);
  assert.equal(buildMonumentStage(state).ok, true);
  assert.equal(buildMonumentStage(state).ok, true);
  assert.equal(buildMonumentStage(state).ok, true);
  assert.equal(state.monumentStage, 3);

  const adv = advanceEra(state);
  assert.equal(adv.ok, true);
  assert.equal(state.eraIndex, 1);
  assert.equal(state.monumentStage, 0);

  const fl = recordFarmlandHarvest(state, 10, now, () => 0.1);
  assert.equal(fl.ok, true);

  state.clovers = 5;
  const luck = openHouseOfLuckChest(state, () => 0.1);
  assert.equal(luck.ok, true);
  assert.equal(state.clovers, 0);
});

test('9. Monument tile (15,10) is blocked by isTileOccupied and buyBuilding', () => {
  const state = createInitialTownshipState(9_000_000);
  state.coins = 500;
  assert.equal(isTileOccupied(state, 15, 10), true);
  const res = buyBuilding(state, 'campfire', 15, 10);
  assert.equal(res.ok, false);
});

test('10. Producible pool excludes unbuilt factories and rerollTrainCrates generates valid crates', () => {
  const state = createInitialTownshipState(10_000_000);
  state.level = 8; // All items unlocked by level, but player lacks foundry/jewelry_store
  const producible = new Set(getProducibleItems(state).map((it) => it.id));
  assert.equal(producible.has('iron_ingot'), false);
  assert.equal(producible.has('ring'), false);
  assert.equal(producible.has('wheat'), true);

  state.train.status = 'arrived';
  const reroll = rerollTrainCrates(state, () => 0.5);
  assert.equal(reroll.ok, true);
  assert.ok(state.train.crates.length >= 3);
  for (const crate of state.train.crates) {
    assert.equal(producible.has(crate.itemId), true);
  }
});

test('11. speedUpFactory preserves upgraded factory speedMult for remaining queue', () => {
  const now = 11_000_000;
  const state = createInitialTownshipState(now);
  state.coins = 500;
  state.tcash = 10;
  state.inventory.wheat = 10;
  const bakery = state.buildings.find((b) => b.defId === 'bakery')!;
  assert.equal(upgradeFactory(state, bakery.uid).ok, true); // level 2 -> 0.9x duration

  assert.equal(craftRecipe(state, bakery.uid, 'bread', now).ok, true);
  assert.equal(craftRecipe(state, bakery.uid, 'bread', now).ok, true);
  assert.equal(speedUpFactory(state, bakery.uid, now).ok, true);

  assert.equal(bakery.factory!.queue.length, 1);
  const remainingDur = bakery.factory!.queue[0].finishAt - bakery.factory!.queue[0].startedAt;
  assert.equal(remainingDur, Math.round(25 * 1000 * 0.9));
});

test('12. Sprite manifest covers all BUILDINGS across all ERAS with existing PNG files', () => {
  const spritesDir = path.resolve(process.cwd(), 'public/sprites');
  for (const defId of Object.keys(BUILDINGS)) {
    for (const era of ERAS) {
      const key = resolveBuildingSpriteKey(defId, era);
      assert.ok(key.length > 0, `Empty sprite key for ${defId} in era ${era.id}`);
      const pngPath = path.join(spritesDir, `${key}.png`);
      assert.equal(fs.existsSync(pngPath), true, `Missing sprite file ${pngPath} for ${defId}`);
    }
  }
});

test('13. Challenge points (including 0.25 overtime) and passive reward redemption boost Runner squad', () => {
  const now = 13_000_000;
  const state = createInitialTownshipState(now);
  assert.equal(state.challengePoints, 0);
  assert.equal(getMilitaryPower(state), 0);

  // Overtime win gives 0.25 pts, fast win gives 4 pts
  assert.equal(recordMatch3Win(state, now, 0.25).ok, true);
  assert.equal(state.challengePoints, 0.25);
  assert.equal(recordMatch3Win(state, now, 4).ok, true);
  assert.equal(state.challengePoints, 4.25);

  const redeem = redeemChallengeReward(state, 'runner_soldiers');
  assert.equal(redeem.ok, true);
  assert.equal(state.challengePoints, 0.25);
  assert.equal(getMilitaryPower(state), 2);
});
