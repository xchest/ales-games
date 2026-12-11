import test from 'node:test';
import assert from 'node:assert/strict';
import { RAIDER_ART } from '../src/games/township/minigames/treasuryRoster.ts';
import {
  computeTdRewards,
  createRescueLesson,
  createTdState,
  markCarrier,
  placeTower,
  TOWER_PADS,
  tickTd,
  upgradeTower,
  type MonkeyKind,
  type TowerKind,
} from '../src/games/township/minigames/TowerDefenseEngine.ts';

test('Four waves field all twelve raider appearances, including the final chief', () => {
  const state = createTdState();
  for (const id of [0, 1, 2]) placeTower(state, id, 'sling');
  const seen = new Map<number, string>();
  const waveSizes = [0, 0, 0, 0];
  for (let frame = 0; frame < 60 * 300 && state.phase === 'playing'; frame++) {
    tickTd(state, 1 / 60);
    for (const raider of state.monkeys) {
      if (seen.has(raider.id)) continue;
      const { skins } = RAIDER_ART[raider.kind];
      seen.set(raider.id, skins[raider.appearance! % skins.length]);
      waveSizes[state.wave - 1]++;
      if (raider.kind === 'chief') assert.equal(state.wave, 4);
    }
  }
  assert.equal(state.phase, 'won');
  assert.deepEqual(waveSizes, [10, 12, 16, 20]);
  assert.equal(new Set(seen.values()).size, 12);
});

test('Hide shields absorb sling shots and the chief escapes a net sooner', () => {
  function hit(kind: MonkeyKind, weapon: TowerKind) {
    const state = createTdState();
    const raider = { ...createRescueLesson().monkeys[0], kind, x: 28, y: 18, hp: 100, maxHp: 100 };
    state.monkeys = [raider];
    placeTower(state, 0, weapon);
    tickTd(state, 1 / 60);
    return raider;
  }
  assert.equal(hit('shield', 'sling').hp, 90);
  assert.equal(hit('gorilla', 'sling').hp, 84);
  assert.equal(hit('shield', 'cannon').hp, 66);
  const chief = hit('chief', 'ice');
  assert.ok(chief.slowTimer > 0);
  assert.ok(Math.abs(hit('gorilla', 'ice').slowTimer - chief.slowTimer - 1.1) < 0.001);
});

test('The opening thief steals a real bag, waits for input and returns it only after the guard shoots', () => {
  const state = createRescueLesson();
  const thief = state.monkeys[0];
  assert.equal(markCarrier(state, thief.id), false);
  for (let i = 0; i < 1800; i++) tickTd(state, 1 / 60);
  assert.equal(state.vaultBags, 5);
  assert.equal(state.bagsSaved, 0);
  assert.equal(thief.hp, thief.maxHp);
  assert.equal(markCarrier(state, 1000), false);
  assert.equal(markCarrier(state, thief.id), true);
  assert.equal(markCarrier(state, thief.id), false);
  assert.equal(state.vaultBags, 5);
  tickTd(state, 1 / 60);
  assert.equal(state.projectiles.length, 1);
  for (let i = 0; i < 120; i++) tickTd(state, 1 / 60);
  assert.equal(state.phase, 'won');
  assert.equal(state.vaultBags, 6);
  assert.equal(state.bagsSaved, 1);
});

test('A mark prioritizes the chosen carrier only within range and refreshes next wave', () => {
  const state = createTdState(2);
  state.spawnQueue = [];
  placeTower(state, 0, 'sling');
  const decoy = { ...createRescueLesson().monkeys[0], id: 21, x: 28, y: 18, segIdx: 1 };
  const carrier = { ...decoy, id: 22, x: 88, y: 82, carryingGold: true, segIdx: 4 };
  state.monkeys = [decoy, carrier];
  assert.equal(markCarrier(state, carrier.id), true);
  tickTd(state, 1 / 60);
  assert.ok(decoy.hp < decoy.maxHp);
  assert.equal(carrier.hp, carrier.maxHp);
  Object.assign(carrier, { x: 28, y: 18 });
  state.towers[0].cooldown = 0;
  tickTd(state, 1 / 60);
  assert.ok(carrier.hp < carrier.maxHp);
  assert.equal(markCarrier(state, carrier.id), false);
  state.monkeys = [];
  for (let i = 0; i < 200; i++) tickTd(state, 1 / 60);
  assert.equal(state.wave, 2);
  assert.equal(state.markUsed, false);
  assert.equal(state.markedId, null);
});

test('Equal-cost placements can lose, partially defend or save every bag over four waves', () => {
  const outcomes = new Map<string, number>();
  const layoutsPerBagCount = Array(7).fill(0);
  for (const a of TOWER_PADS) {
    for (const b of TOWER_PADS.slice(a.id + 1)) {
      for (const c of TOWER_PADS.slice(b.id + 1)) {
        const state = createTdState();
        const pads = [a.id, b.id, c.id];
        for (const id of pads) assert.ok(placeTower(state, id, 'sling'));
        for (let frame = 0; state.phase === 'playing' && frame < 60 * 300; frame++) {
          tickTd(state, 1 / 60);
        }
        assert.equal(state.phase, state.vaultBags === 0 ? 'lost' : 'won');
        outcomes.set(pads.map(id => id + 1).join(','), state.vaultBags);
        layoutsPerBagCount[state.vaultBags]++;
      }
    }
  }
  assert.equal(outcomes.size, 56);
  assert.equal(outcomes.get('1,2,3'), 6);
  assert.equal(outcomes.get('3,7,8'), 0);
  assert.deepEqual(layoutsPerBagCount, [4, 7, 9, 13, 9, 10, 4]);
});

test('1. Tower placement deducts gold and blocks duplicate pad placement', () => {
  const s = createTdState();
  assert.equal(s.gold, 75);
  assert.equal(placeTower(s, 0, 'sling'), true);
  assert.equal(s.gold, 50);
  assert.equal(placeTower(s, 0, 'sling'), false);
  assert.equal(placeTower(s, 1, 'cannon'), false); // 50 < 60
  assert.equal(upgradeTower(s, 0), true); // cost round(25*0.85*1) = 21
  assert.equal(s.towers[0].level, 2);
});

test('2. Monkey steals bag from vault, reverses, and returns bag when defeated', () => {
  const s = createTdState();
  s.spawnQueue = [];
  s.monkeys.push({
    id: 99,
    kind: 'chimp',
    hp: 30,
    maxHp: 30,
    speed: 30,
    x: 84,
    y: 82,
    segIdx: 5, // right next to Treasury (88, 82)
    carryingGold: false,
    slowTimer: 0,
    rewardGold: 12,
  });

  // Step until monkey reaches Treasury and steals a bag
  for (let i = 0; i < 10; i++) tickTd(s, 0.05);
  assert.equal(s.vaultBags, 5);
  assert.equal(s.monkeys[0]?.carryingGold, true);

  // Place cannon near lower bend and defeat the fleeing monkey
  placeTower(s, 2, 'cannon');
  for (let i = 0; i < 80; i++) tickTd(s, 0.05);
  assert.equal(s.vaultBags, 6);
  assert.equal(s.bagsSaved, 1);
});

test('3. Completing all waves wins and awards coins + challengePoints', () => {
  const s = createTdState();
  s.wave = 4;
  s.spawnQueue = [];
  s.monkeys = [];
  s.monkeysDefeated = 10;
  tickTd(s, 0.05);
  assert.equal(s.phase, 'won');
  const rew = computeTdRewards(s);
  assert.equal(rew.coins, 80 + 6 * 35 + 10 * 3);
  assert.equal(rew.challengePoints, 3);
});

test('The final sack can be recovered until its actual carrier reaches the entrance', () => {
  const state = createTdState();
  assert.ok(placeTower(state, 6, 'sling'));
  let shield: typeof state.monkeys[number] | undefined;
  for (let frame = 0; frame < 60 * 180 && state.phase === 'playing'; frame++) {
    tickTd(state, 1 / 60);
    const carriers = state.monkeys.filter(m => m.carryingGold);
    if (state.vaultBags === 0 && carriers.length === 1 && carriers[0].kind === 'shield') {
      shield = carriers[0];
      assert.equal(state.phase, 'playing');
    }
  }
  assert.ok(shield);
  assert.equal(state.phase, 'lost');
  assert.equal(state.wave, 3);
  assert.deepEqual(state.lastEscapedCarrier, { kind: shield.kind, appearance: shield.appearance });
  assert.equal(createTdState().lastEscapedCarrier, null);
});
