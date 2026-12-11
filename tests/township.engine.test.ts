import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { BUILDINGS, xpForNextLevel } from '../src/games/township/data/catalog.ts';
import {
  CONTRACTS, claimDefensePracticeReward, contractCapacity, dispatchContract, finishContract, getRaidNotice, loseRaid, repelRaid, tickBandits,
} from '../src/games/township/state/expeditions.ts';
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
  fillShipCrate,
  fillTrainCrate,
  fulfillOrder,
  getBarnUsed,
  getFishing,
  getCurrentMayorQuest,
  getMilitaryPower,
  getProducibleItems,
  harvestField,
  isTileOccupied,
  isTileUnlocked,
  openHouseOfLuckChest,
  plantCrop,
  recordFarmlandHarvest,
  recordMatch3Win,
  recordRunnerWin,
  redeemChallengeReward,
  rerollTrainCrates,
  sendShip,
  sendTrain,
  unlockExpansion,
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
  const order = state.orders[0];
  const inventoryBefore = { ...state.inventory };
  const coinsBefore = state.coins;
  const res = fulfillOrder(state, order.id, now, () => 0.5);
  assert.equal(res.ok, true);
  assert.equal(state.coins, coinsBefore + order.rewardCoins);
  assert.equal(state.stats.ordersCompleted, 1);
  assert.equal(state.inventory.wheat, inventoryBefore.wheat - order.items.wheat);
  for (const crate of state.train.crates) {
    if (crate.itemId !== 'wheat') assert.ok(state.inventory[crate.itemId] >= crate.amount);
  }
});

test('5. Train crate fill -> dispatch -> return with new crates', () => {
  const now = 5_000_000;
  const state = createInitialTownshipState(now);
  assert.equal(fillTrainCrate(state, 0).ok, false);
  assert.equal(state.train.crates[0].filled, false);
  state.eraIndex = 1;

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

test('River trade unlocks in the Bronze Age and loaded legacy shipments can finish', () => {
  const now = 5_100_000;
  const state = createInitialTownshipState(now);
  const { crates } = state.ship;
  state.inventory.wheat = 30;
  assert.equal(fillShipCrate(state, 0).ok, false);
  assert.equal(sendShip(state, now).ok, false);
  assert.equal(crates[0].filled, false);
  crates[0].filled = true;
  for (let index = 1; index < crates.length; index += 1) {
    state.inventory[crates[index].itemId] = 30;
    assert.equal(fillShipCrate(state, index).ok, true);
  }
  assert.equal(sendShip(state, now, () => 0.2).ok, true);
  tickTownship(state, state.ship.returnAt! + 1, () => 0.2);
  assert.equal(fillShipCrate(state, 0).ok, false);
  state.eraIndex = 1;
  state.inventory[state.ship.crates[0].itemId] = 30;
  assert.equal(fillShipCrate(state, 0).ok, true);
});

test('Flax unlocks in the Bronze Age and becomes linen at the textile workshop', () => {
  const now = 5_200_000;
  const state = createInitialTownshipState(now);
  state.level = 4;
  const field = state.buildings.find((b) => b.field?.cropId === null)!;
  const workshop = {
    uid: 'textile_test', defId: 'textile', x: 14, y: 12,
    factory: { maxSlots: 2, queue: [], finished: [] },
  };
  state.buildings.push(workshop);
  assert.equal(plantCrop(state, field.uid, 'flax', now).ok, false);
  assert.equal(craftRecipe(state, workshop.uid, 'linen', now).ok, false);
  assert.ok(getProducibleItems(state).every((item) => item.id !== 'flax' && item.id !== 'linen'));
  state.eraIndex = 1;
  assert.equal(plantCrop(state, field.uid, 'flax', now).ok, true);
  assert.equal(harvestField(state, field.uid, now + 42_000).ok, true);
  assert.equal(state.inventory.flax, 2);
  assert.equal(craftRecipe(state, workshop.uid, 'linen', now + 42_000).ok, true);
  assert.equal(state.inventory.flax ?? 0, 0);
  tickTownship(state, now + 72_000);
  assert.equal(collectFactoryItem(state, workshop.uid).ok, true);
  assert.equal(state.inventory.linen, 1);
  assert.ok(getProducibleItems(state).some((item) => item.id === 'linen'));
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
  assert.equal(isTileUnlocked(state, 14, 3), false);
  const before = state.coins;
  assert.equal(unlockExpansion(state, 'fw_1').ok, false);
  assert.equal(state.coins, before);
  assert.equal(unlockExpansion(state, 'e_2').ok, true);
  assert.equal(getFishing(state).unlocked, true);
  assert.equal(buildMonumentStage(state).ok, true);
  assert.equal(buildMonumentStage(state).ok, true);
  assert.equal(buildMonumentStage(state).ok, true);
  assert.equal(state.monumentStage, 3);

  assert.equal(advanceEra(state).ok, false);
  state.palisadeExpedition = 3;
  const adv = advanceEra(state);
  assert.equal(adv.ok, true);
  assert.equal(state.eraIndex, 1);
  assert.equal(state.monumentStage, 0);
  assert.equal(getFishing(state).unlocked, true);
  assert.equal(isTileUnlocked(state, 14, 3), true);
  assert.equal(unlockExpansion(state, 'fw_1').ok, true);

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
  state.eraIndex = 1;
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


test('Factory collection funds contract wages and upgraded soldiers carry more supplies', () => {
  const town = createInitialTownshipState();
  const bakery = town.buildings.find((b) => b.defId === 'bakery')!;
  bakery.factory!.finished.push('bread');
  const start = town.coins;
  assert.ok(collectFactoryItem(town, bakery.uid).ok);
  assert.equal(town.coins, start + 4);
  assert.equal(collectFactoryItem(town, bakery.uid).ok, false);
  assert.equal(town.coins, start + 4);

  const quarry = CONTRACTS[1];
  const pass = CONTRACTS[2];
  assert.equal(dispatchContract(town, pass, 1000), undefined);
  assert.equal(town.coins, start + 4);
  assert.equal(contractCapacity(town, quarry, 0), 4);
  town.purchasedRunnerSoldiers = 3;
  const dispatch = dispatchContract(town, quarry, 1000)!;
  assert.equal(town.coins, start + 4 - quarry.wages);
  assert.equal(contractCapacity(town, quarry, dispatch.power), 6);
  assert.equal(finishContract(town, quarry, dispatch.power, 2, 2000), 4);
  assert.equal(town.inventory.slab, 4);
  assert.equal(town.coins, start + 4 - quarry.wages + quarry.coins);
  town.barnCapacity = getBarnUsed(town);
  assert.equal(finishContract(town, quarry, 3, 10, 3000), 0);
  assert.equal(town.inventory.slab, 4);
  town.coins = 0;
  assert.equal(dispatchContract(town, quarry, 4000), undefined);
});

test('A legacy settlement survives reload, pays only one overdue theft, and can repel the next raid', () => {
  const start = 100_000;
  const town = createInitialTownshipState(start);
  assert.equal(tickBandits(town, start), false);
  town.palisadeExpedition = 3;
  assert.equal(tickBandits(town, start), true);
  const loaded = JSON.parse(JSON.stringify(town)) as typeof town;
  const due = loaded.bandits!.dueAt;
  assert.equal(getRaidNotice(loaded, due - 90_001)?.warning, false);
  assert.equal(getRaidNotice(loaded, due - 90_000)?.warning, true);
  assert.equal(tickBandits(loaded, due, due), false);
  assert.equal(loaded.coins, 150);
  const later = due + 60 * 60_000;
  assert.equal(tickBandits(loaded, later), true);
  assert.equal(tickBandits(loaded, later + 1000), false);
  assert.equal(loaded.coins, 132);
  assert.equal(loaded.bandits?.pressure, 2);
  const next = loaded.bandits!.dueAt;
  assert.equal(repelRaid(loaded, due, next - 1000), undefined);
  assert.equal(repelRaid(loaded, next, next - 1000), 19);
  assert.equal(loaded.coins, 132);
  assert.equal(loaded.bandits?.lastOutcome?.kind, 'defense');
});

test('Winning the hideout prevents a pending theft and lowers pressure', () => {
  const town = createInitialTownshipState();
  town.palisadeExpedition = 3;
  town.bandits = { dueAt: 120_000, pressure: 3 };
  const dispatch = dispatchContract(town, CONTRACTS[0], 119_000)!;
  assert.equal(dispatch.raidAt, 120_000);
  assert.equal(tickBandits(town, 121_000, dispatch.raidAt), false);
  finishContract(town, dispatch.contract, dispatch.power, 5, 121_000);
  assert.equal(town.coins, 162);
  assert.equal(town.bandits.pressure, 2);
  assert.ok(town.bandits.dueAt > 120_000);
  assert.equal(town.bandits.lastOutcome?.kind, 'hideout');
});

test('A failed defense settles the active raid once, even before the deadline', () => {
  const town = createInitialTownshipState(100_000);
  town.palisadeExpedition = 3;
  assert.equal(tickBandits(town, 100_000), true);
  const due = town.bandits!.dueAt;
  assert.equal(loseRaid(town, due, due - 91_000), undefined);
  assert.equal(loseRaid(town, due, due - 30_000), 18);
  assert.equal(town.coins, 132);
  assert.equal(loseRaid(town, due, due - 20_000), undefined);
  assert.equal(tickBandits(town, due), false);
  assert.deepEqual(town.bandits!.lastOutcome, { kind: 'theft', coins: 18 });
});

test('A raid settles the displayed stake in proportion to bags, including uneven shares and retry', () => {
  const town = createInitialTownshipState(0);
  town.bandits = { dueAt: 100_000, pressure: 2 };
  const balance = town.coins;
  const result = { atRisk: 19, bags: 4, total: 6 };
  assert.equal(repelRaid(town, 100_000, 99_000, result), 12);
  assert.equal(town.coins, balance - 7);
  assert.deepEqual(town.bandits.lastOutcome, { kind: 'defense', coins: 12, lostCoins: 7 });
  assert.equal(repelRaid(town, 100_000, 99_000, result), undefined);
  assert.equal(town.coins, balance - 7);
});

test('The first successful practice pays once, including legacy saves and reload', () => {
  const town = createInitialTownshipState(0);
  const reward = { coins: 120, challengePoints: 2 };
  const balance = town.coins;
  assert.equal(claimDefensePracticeReward(town, reward), true);
  const loaded = JSON.parse(JSON.stringify(town));
  assert.equal(claimDefensePracticeReward(loaded, reward), false);
  assert.equal(loaded.coins, balance + 120);
  assert.equal(loaded.challengePoints, town.challengePoints);
});

test('Runner receipt includes track loot and level rewards in the wallet total', () => {
  const now = 1_000_000;
  const state = createInitialTownshipState(now);
  state.xp = xpForNextLevel(state.level) - 1;
  const coinsBefore = state.coins;
  const cashBefore = state.tcash;
  const res = recordRunnerWin(state, now, () => 0, 20);

  assert.equal(state.coins - coinsBefore, 138);
  assert.equal(state.tcash - cashBefore, 4);
  assert.equal(res.leveledUp, 2);
  assert.equal(state.xp, 20);
  assert.equal(state.inventory.glass, 1);
  const receipt = res.rewardSummary ?? '';
  assert.match(receipt, /\+138 mincí/);
  assert.match(receipt, /Za vlnu 68 · z trati 20 · úroveň 2 \+50/);
  assert.match(receipt, /\+4 💵 · \+1 🍀 · \+30 ⭐ · \+21 XP/);
  assert.match(receipt, /\+1 bod výzvy · 🪟 Sklo/);
});
