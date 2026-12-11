import test from 'node:test';
import assert from 'node:assert/strict';
import { RAIDER_ART } from '../src/games/township/minigames/treasuryRoster.ts';
import {
  computeTdRewards,
  createRescueLesson,
  createTdState,
  lastBagCarrier,
  markCarrier,
  LONG_DEFENSE_WAVES,
  placeTower,
  specializeTower,
  startNextTdWave,
  TOWER_SPECIALIZATIONS,
  TOWER_PADS,
  towerKindsFor,
  towerRange,
  tdWave,
  tickTd,
  upgradeTower,
  type MonkeyKind,
  type TowerKind,
} from '../src/games/township/minigames/TowerDefenseEngine.ts';

function advance(state: ReturnType<typeof createTdState>, seconds: number): void {
  for (let step = 0; step < Math.ceil(seconds / 0.05); step++) tickTd(state, 0.05);
}

test('Twenty-wave defense unlocks six towers and paid specializations', () => {
  const short = createTdState();
  const long = createTdState(LONG_DEFENSE_WAVES);
  assert.deepEqual(towerKindsFor(short), ['sling', 'ice', 'cannon']);
  assert.deepEqual(towerKindsFor(long), ['sling', 'ice', 'cannon', 'spear', 'ember', 'drum']);
  assert.equal(placeTower(short, 0, 'spear'), false);
  assert.equal(placeTower(long, 0, 'spear'), true);
  assert.equal(specializeTower(long, 0, 'bone-tips'), false);
  long.gold = 200;
  assert.equal(upgradeTower(long, 0), true);
  const before = long.gold;
  assert.equal(specializeTower(long, 0, 'bone-tips'), true);
  assert.equal(long.gold, before - TOWER_SPECIALIZATIONS.spear[0].cost);
  assert.equal(long.towers[0].specialization, 'bone-tips');
  assert.equal(specializeTower(long, 0, 'hunter-sight'), false);
  assert.equal(upgradeTower(long, 0), true);
  assert.equal(long.towers[0].level, 3);
});

test('Drums reach real neighboring pads, boost without stacking and extend through far echo', () => {
  const distance = Math.hypot(
    TOWER_PADS[1].x - TOWER_PADS[0].x,
    TOWER_PADS[1].y - TOWER_PADS[0].y,
  );
  const drum = { padId: 1, kind: 'drum' as const, level: 1, cooldown: 0 };
  assert.equal(distance, 32);
  assert.equal(towerRange(drum), 32);
  assert.ok(TOWER_PADS.some((pad, index) => index !== drum.padId &&
    Math.hypot(pad.x - TOWER_PADS[drum.padId].x, pad.y - TOWER_PADS[drum.padId].y) <= towerRange(drum)));
  assert.equal(towerRange({ ...drum, specialization: 'far-echo' }), 42);

  const state = createTdState(LONG_DEFENSE_WAVES);
  state.spawnQueue = [];
  state.towers = [
    { padId: 0, kind: 'sling', level: 1, cooldown: 1 },
    drum,
    { padId: 4, kind: 'drum', level: 1, cooldown: 0 },
  ];
  tickTd(state, 0.05);
  assert.ok(Math.abs(state.towers[0].cooldown - 0.9375) < 0.0001);
});

test('Ember damage expires cleanly and smoke uses its stated slow duration', () => {
  const state = createTdState(LONG_DEFENSE_WAVES);
  state.spawnQueue = [];
  state.gold = 500;
  assert.ok(placeTower(state, 0, 'ember'));
  assert.ok(upgradeTower(state, 0));
  assert.ok(specializeTower(state, 0, 'choking-smoke'));
  const raider = { ...createRescueLesson().monkeys[0], x: 28, y: 18, hp: 1000, maxHp: 1000, speed: 0 };
  state.monkeys = [raider];
  tickTd(state, 1 / 60);
  advance(state, 0.2);
  assert.equal(raider.burnTimer, 2.8);
  assert.equal(raider.slowTimer, 1.3);
  raider.x = 100;
  for (let frame = 0; frame < 60 * 3; frame++) tickTd(state, 1 / 60);
  assert.equal(raider.burnTimer, 0);
  assert.equal(raider.burnDps, 0);
});

test('Two specialization branches support distinct winning twenty-wave strategies', () => {
  const desired: Array<[number, TowerKind]> = [
    [0, 'spear'], [1, 'sling'], [2, 'ember'], [3, 'drum'],
    [4, 'spear'], [5, 'ember'], [6, 'sling'], [7, 'ice'],
  ];
  for (const branch of [0, 1] as const) {
    const state = createTdState(LONG_DEFENSE_WAVES);
    const invest = () => {
      let changed = true;
      while (changed) {
        changed = false;
        for (const [pad, kind] of desired) {
          if (!state.towers.some(t => t.padId === pad) && placeTower(state, pad, kind)) {
            changed = true;
            break;
          }
        }
        if (changed) continue;
        for (const [pad] of desired) {
          const tower = state.towers.find(t => t.padId === pad);
          if (tower && tower.level < 2 && upgradeTower(state, pad)) {
            changed = true;
            break;
          }
        }
        if (changed) continue;
        for (const [pad] of desired) {
          const tower = state.towers.find(t => t.padId === pad);
          const option = tower && TOWER_SPECIALIZATIONS[tower.kind][branch];
          if (tower && !tower.specialization && option && specializeTower(state, pad, option.id)) {
            changed = true;
            break;
          }
        }
        if (changed) continue;
        for (const [pad] of desired) {
          const tower = state.towers.find(t => t.padId === pad);
          if (tower && tower.level < 3 && upgradeTower(state, pad)) {
            changed = true;
            break;
          }
        }
      }
    };
    invest();
    for (let frame = 0; state.phase === 'playing' && frame < 40_000; frame++) {
      tickTd(state, 0.05);
      if (state.awaitingNextWave) {
        invest();
        startNextTdWave(state);
      }
    }
    assert.equal(state.phase, 'won', `specialization branch ${branch}`);
    assert.equal(state.wave, 20);
    assert.equal(state.vaultBags, 6);
    assert.ok(state.towers.some(t => t.kind === 'drum' && t.specialization));
    assert.ok(state.towers.some(t => t.kind === 'ember' && t.specialization));
    assert.ok(state.towers.some(t => t.kind === 'spear' && t.specialization));
  }
});

test('Long defense has twenty authored waves and waits for the player between them', () => {
  assert.equal(LONG_DEFENSE_WAVES, 20);
  assert.equal(new Set(Array.from({ length: 20 }, (_, i) => tdWave(i + 1).hint)).size, 20);
  assert.deepEqual(Array.from({ length: 20 }, (_, i) => tdWave(i + 1).enemies.length),
    [10, 12, 16, 20, 12, 11, 18, 14, 15, 11, 17, 14, 20, 16, 20, 14, 20, 16, 22, 24]);

  const state = createTdState(LONG_DEFENSE_WAVES);
  for (const id of [0, 1, 2]) assert.ok(placeTower(state, id, 'sling'));
  for (let frame = 0; frame < 60 * 90 && !state.awaitingNextWave; frame++) tickTd(state, 1 / 60);
  assert.equal(state.awaitingNextWave, true);
  assert.equal(state.wave, 1);
  const stableState = () => JSON.stringify({
    phase: state.phase, wave: state.wave, gold: state.gold, vaultBags: state.vaultBags,
    towers: state.towers, monkeys: state.monkeys, spawnQueue: state.spawnQueue,
    monkeysDefeated: state.monkeysDefeated, bagsSaved: state.bagsSaved,
    awaitingNextWave: state.awaitingNextWave,
  });
  const frozen = stableState();
  for (let frame = 0; frame < 600; frame++) tickTd(state, 1 / 60);
  assert.equal(stableState(), frozen);
  assert.ok(upgradeTower(state, 0));
  assert.equal(startNextTdWave(state), true);
  assert.equal(state.wave, 2);
  assert.equal(state.spawnQueue.length, 12);
  assert.equal(state.awaitingNextWave, false);
  assert.equal(startNextTdWave(state), false);
});

test('Long defense rewards rebuilding between waves, while three basic central towers fall', () => {
  const desired: Array<[number, TowerKind]> = [
    [0, 'sling'], [1, 'sling'], [2, 'sling'], [3, 'cannon'],
    [4, 'ice'], [5, 'cannon'], [6, 'ice'], [7, 'cannon'],
  ];
  const run = (invest: boolean) => {
    const state = createTdState(LONG_DEFENSE_WAVES);
    for (const [pad, kind] of desired.slice(0, 3)) assert.ok(placeTower(state, pad, kind));
    for (let frame = 0; state.phase === 'playing' && frame < 60 * 2000; frame++) {
      tickTd(state, 1 / 60);
      if (!state.awaitingNextWave) continue;
      if (invest) {
        let changed = true;
        while (changed) {
          changed = false;
          for (const [pad, kind] of desired) {
            if (!state.towers.some(t => t.padId === pad) && placeTower(state, pad, kind)) {
              changed = true;
              break;
            }
          }
          if (changed) continue;
          for (const [pad] of desired) {
            const tower = state.towers.find(t => t.padId === pad);
            if (tower && tower.level < 3 && upgradeTower(state, pad)) {
              changed = true;
              break;
            }
          }
        }
      }
      startNextTdWave(state);
    }
    return state;
  };

  const invested = run(true);
  assert.equal(invested.phase, 'won');
  assert.equal(invested.wave, 20);
  assert.equal(invested.vaultBags, 6);
  assert.equal(invested.towers.length, 8);
  assert.ok(invested.towers.every(t => t.level === 3));

  const neglected = run(false);
  assert.equal(neglected.phase, 'lost');
  assert.equal(neglected.wave, 12);
  assert.equal(neglected.vaultBags, 0);
});

test('Exact long E2E plans keep the classic win and the deliberately weak loss', () => {
  type PlanAction = readonly ['build', number, TowerKind] | readonly ['upgrade', number];
  const classicPlan = new Map<number, readonly PlanAction[]>([
    [1, [['upgrade', 1]]],
    [2, [['build', 4, 'cannon']]],
    [3, [['build', 5, 'ice']]],
    [4, [['build', 6, 'cannon'], ['build', 7, 'ice']]],
    [5, [['build', 8, 'cannon']]],
    [6, [['upgrade', 1], ['upgrade', 2], ['upgrade', 3]]],
    [7, [['upgrade', 2]]],
    [8, [['upgrade', 3], ['upgrade', 5]]],
    [9, [['upgrade', 4]]], [10, [['upgrade', 4]]], [11, [['upgrade', 5]]],
    [12, [['upgrade', 6], ['upgrade', 7]]], [13, [['upgrade', 7]]],
    [14, [['upgrade', 6]]], [15, [['upgrade', 8]]], [16, [['upgrade', 8]]],
  ]);

  const run = (weak: boolean) => {
    const state = createTdState(LONG_DEFENSE_WAVES);
    for (const padId of [0, 1, 2]) assert.ok(placeTower(state, padId, 'sling'));
    for (let frame = 0; state.phase === 'playing' && frame < 60 * 2000; frame++) {
      tickTd(state, 1 / 60);
      if (!state.awaitingNextWave) continue;
      if (weak && state.wave === 2) {
        assert.ok(placeTower(state, 7, 'cannon'));
        assert.ok(upgradeTower(state, 0));
      } else if (!weak) {
        for (const action of classicPlan.get(state.wave) ?? []) {
          const [verb, oneBasedPad, kind] = action;
          assert.ok(verb === 'build'
            ? placeTower(state, oneBasedPad - 1, kind)
            : upgradeTower(state, oneBasedPad - 1));
        }
      }
      assert.ok(startNextTdWave(state));
    }
    return state;
  };

  const classic = run(false);
  assert.equal(classic.phase, 'won');
  assert.equal(classic.wave, 20);
  assert.equal(classic.vaultBags, 6);
  assert.deepEqual(classic.towers.map(t => [t.padId + 1, t.kind, t.level]), [
    [1, 'sling', 3], [2, 'sling', 3], [3, 'sling', 3], [4, 'cannon', 3],
    [5, 'ice', 3], [6, 'cannon', 3], [7, 'ice', 3], [8, 'cannon', 3],
  ]);

  const weak = run(true);
  assert.equal(weak.phase, 'lost');
  assert.equal(weak.wave, 20);
  assert.equal(weak.vaultBags, 0);
  assert.equal(weak.lastEscapedCarrier?.kind, 'runner');
});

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
    const raider = { ...createRescueLesson().monkeys[0], kind, x: 28, y: 18, hp: 100, maxHp: 100, speed: 0 };
    state.monkeys = [raider];
    placeTower(state, 0, weapon);
    tickTd(state, 1 / 60);
    advance(state, 0.2);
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
  advance(state, 0.2);
  assert.ok(decoy.hp < decoy.maxHp);
  assert.equal(carrier.hp, carrier.maxHp);
  Object.assign(carrier, { x: 28, y: 18 });
  state.towers[0].cooldown = 0;
  tickTd(state, 1 / 60);
  advance(state, 0.2);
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
  assert.deepEqual(layoutsPerBagCount, [4, 5, 12, 16, 9, 7, 3]);
});

test('Projectile events follow one moving target and snapshot the real impact', () => {
  const state = createTdState();
  state.spawnQueue = [];
  state.towers = [{ padId: 0, kind: 'sling', level: 1, cooldown: 0 }];
  const target = {
    ...createRescueLesson().monkeys[0], id: 501, kind: 'chimp' as const,
    appearance: 2, x: 28, y: 18, hp: 100, maxHp: 100, speed: 0,
    carryingGold: true, segIdx: 2,
  };
  const neighbor = { ...target, id: 502, x: 29, carryingGold: false };
  state.monkeys = [target, neighbor];

  tickTd(state, 0.01);
  assert.equal(target.hp, 100, 'damage waits for the visible flight');
  assert.equal(state.projectiles.length, 1);
  const shot = state.projectiles[0];
  assert.deepEqual({ sourcePadId: shot.sourcePadId, sourceKind: shot.sourceKind, targetId: shot.targetId },
    { sourcePadId: 0, sourceKind: 'sling', targetId: 501 });
  assert.deepEqual([shot.launchTargetX, shot.launchTargetY], [28, 18]);
  assert.equal(shot.phase, 'flying');
  assert.deepEqual(shot.impactTargets, []);

  target.x = 31;
  target.y = 20;
  advance(state, 0.2);
  assert.equal(shot.phase, 'impact');
  assert.deepEqual([shot.impactX, shot.impactY], [31, 20]);
  assert.deepEqual(shot.impactTargets, [{
    id: 501, kind: 'chimp', appearance: 2, x: 31, y: 20, carryingGold: true, segIdx: 2,
    defeated: false,
  }]);
  assert.equal(target.hp, 84);
  assert.equal(neighbor.hp, 100, 'a direct attack never transfers to a nearby raider');
});

test('Impact identity covers AoE, marked 2x damage and a target dying in flight', () => {
  const group = createTdState();
  group.spawnQueue = [];
  group.towers = [{ padId: 2, kind: 'cannon', level: 1, cooldown: 0 }];
  const primary = {
    ...createRescueLesson().monkeys[0], id: 601, kind: 'chimp' as const,
    appearance: 1, x: 68, y: 50, hp: 100, maxHp: 100, speed: 0,
    carryingGold: false, segIdx: 3,
  };
  const splash = { ...primary, id: 602, kind: 'runner' as const, appearance: 3, x: 72 };
  const outsider = { ...primary, id: 603, x: 90 };
  group.monkeys = [primary, splash, outsider];
  tickTd(group, 0.01);
  advance(group, 0.2);
  const rock = group.projectiles[0];
  assert.deepEqual(rock.impactTargets.map(hit => hit.id), [601, 602]);
  assert.equal(primary.hp, 66);
  assert.equal(splash.hp, 66);
  assert.equal(outsider.hp, 100);

  const marked = createTdState(LONG_DEFENSE_WAVES);
  marked.spawnQueue = [];
  marked.towers = [{ padId: 0, kind: 'spear', level: 1, cooldown: 0, specialization: 'hunter-sight' }];
  const carrier = { ...primary, id: 701, x: 28, y: 18, hp: 100, maxHp: 100, carryingGold: true };
  marked.monkeys = [carrier];
  marked.markedId = carrier.id;
  tickTd(marked, 0.01);
  marked.markedId = null;
  advance(marked, 0.2);
  assert.equal(marked.projectiles[0].primaryDamage, 76, '2x mark bonus is fixed when launched');
  assert.equal(carrier.hp, 24);

  const lethal = createTdState();
  lethal.spawnQueue = [];
  lethal.towers = [
    { padId: 0, kind: 'sling', level: 1, cooldown: 0 },
    { padId: 1, kind: 'sling', level: 1, cooldown: 0 },
  ];
  const doomed = { ...primary, id: 801, x: 44, y: 34, hp: 10, maxHp: 10 };
  lethal.monkeys = [doomed];
  tickTd(lethal, 0.01);
  assert.equal(lethal.projectiles.length, 2);
  const invalidAfterWave = { ...lethal.projectiles[1], id: 999, targetId: 999 };
  advance(lethal, 0.2);
  assert.equal(lethal.monkeys.length, 0);
  assert.equal(lethal.projectiles.length, 1, 'a redundant in-flight attack stops when its target dies');
  assert.equal(lethal.projectiles[0].phase, 'impact');
  assert.equal(lethal.projectiles[0].impactTargets[0]?.id, doomed.id);
  assert.equal(lethal.projectiles[0].impactTargets[0]?.defeated, true);
  lethal.projectiles.push(invalidAfterWave);
  lethal.awaitingNextWave = true;
  tickTd(lethal, 0.05);
  assert.ok(lethal.projectiles.every(event => event.id !== 999),
    'a missing-target flight is removed even while the game waits between waves');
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
  let sawShieldTheft = false;
  for (let frame = 0; frame < 60 * 180 && state.phase === 'playing'; frame++) {
    tickTd(state, 1 / 60);
    const carriers = state.monkeys.filter(m => m.carryingGold);
    const expected = state.phase === 'playing' && state.vaultBags === 0 && carriers.length === 1 ? carriers[0] : undefined;
    assert.equal(lastBagCarrier(state), expected);
    if (state.popups.some(p => 'thief' in p && p.thief === 'shield')) sawShieldTheft = true;
    if (state.vaultBags === 0 && carriers.length === 1 && carriers[0].kind === 'shield') {
      shield = carriers[0];
      assert.equal(state.phase, 'playing');
    }
  }
  assert.ok(shield);
  assert.ok(sawShieldTheft);
  assert.equal(state.phase, 'lost');
  assert.equal(state.wave, 3);
  assert.deepEqual(state.lastEscapedCarrier, { kind: shield.kind, appearance: shield.appearance });
  assert.equal(createTdState().lastEscapedCarrier, null);
});
