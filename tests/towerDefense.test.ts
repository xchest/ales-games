import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeTdRewards,
  createTdState,
  placeTower,
  tickTd,
  upgradeTower,
} from '../src/games/township/minigames/TowerDefenseEngine.ts';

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
