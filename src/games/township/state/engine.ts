import {
  ANIMAL_FARMS,
  BUILDINGS,
  CROPS,
  ITEMS,
  RECIPES,
  xpForNextLevel,
  type ItemDef,
} from '../data/catalog.ts';
import {
  getDayKey,
  getWeekKey,
  MAYOR_QUESTS,
  WEEKLY_THEMES,
} from '../data/events.ts';
import { ERAS, getEra, monumentStageCost } from '../data/eras.ts';
import type {
  ActionResult,
  DailyTask,
  ExpansionZone,
  HelicopterOrder,
  MarketOffer,
  PlacedBuilding,
  TownshipState,
  TrainCrate,
} from './types';

export const MAP_SIZE = 32;
export const TOWNSHIP_SAVE_KEY = 'ales_games_township_v1';
export const TOWNSHIP_SAVE_VERSION = 1;
export const BRONZE_AGE_STARTER_DISTRICT = 'n_2';
const BRONZE_AGE_DISTRICTS = ['n_1', BRONZE_AGE_STARTER_DISTRICT, 'n_3', 'se_out', 'fw_1', 'fw_2'];

const CUSTOMERS = [
  { name: 'Paní Nováková', avatar: '👩‍🌾' },
  { name: 'Pekař Karel', avatar: '👨‍🍳' },
  { name: 'Starosta Petr', avatar: '🧔' },
  { name: 'Učitelka Eva', avatar: '👩‍🏫' },
  { name: 'Zahradník Tomáš', avatar: '🧑‍🌾' },
  { name: 'Cukrářka Lucka', avatar: '👩' },
  { name: 'Strojvůdce Josef', avatar: '👮' },
  { name: 'Sportovec Honza', avatar: '🏃' },
];

const TRAIN_MATERIAL_POOL = ['glass', 'brick', 'slab', 'nail', 'hammer', 'paint'];

export const FISHING_ZONE = 'e_2';
export const FISHING_SPOT = { x: 26, y: 14 };
export const CARAVAN_TRIP_MS = 75_000;
const FISHING_WAIT_MS = 90_000;

let uidCounter = 1;
function nextUid(prefix: string): string {
  uidCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${uidCounter}`;
}

export function isWaterTile(x: number, _y: number): boolean {
  return x >= 26;
}

export function isRailTile(x: number, y: number): boolean {
  return y === 7 && x < 26;
}

export function getBarnUsed(state: TownshipState): number {
  return Object.values(state.inventory).reduce((sum, count) => sum + Math.max(0, count), 0);
}

export function getPopulation(state: TownshipState): { current: number; cap: number } {
  let current = 0;
  let cap = 15; // Base town hall cap
  for (const b of state.buildings) {
    const def = BUILDINGS[b.defId];
    if (!def) continue;
    if (def.popProvided) current += def.popProvided;
    if (def.popCapProvided) cap += def.popCapProvided;
  }
  return { current, cap };
}

export function getMilitaryPower(state: TownshipState): number {
  let power = state.purchasedRunnerSoldiers ?? 0;
  for (const b of state.buildings) {
    const def = BUILDINGS[b.defId];
    if (def?.militaryPowerProvided) {
      power += def.militaryPowerProvided;
    }
  }
  return power;
}

export function getBarnUpgradeCost(upgradeLevel: number): { nail: number; hammer: number; paint: number } {
  const amt = upgradeLevel + 1;
  return { nail: amt, hammer: amt, paint: amt };
}

export function isTileUnlocked(state: TownshipState, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= MAP_SIZE || y >= MAP_SIZE) return false;
  if (isWaterTile(x, y)) return false;
  // Starter valley: x=9..20, y=8..20
  if (x >= 9 && x <= 20 && y >= 8 && y <= 20) return true;
  for (const zone of state.expansions) {
    if (zone.unlocked && x >= zone.x1 && x <= zone.x2 && y >= zone.y1 && y <= zone.y2) {
      return true;
    }
  }
  return false;
}

export function isTileOccupied(state: TownshipState, x: number, y: number, ignoreUid?: string): boolean {
  if (isWaterTile(x, y) || isRailTile(x, y)) return true;
  if (x === 15 && y === 10) return true; // Era Monument plaza
  return state.buildings.some((b) => b.x === x && b.y === y && b.uid !== ignoreUid);
}

export function getProducibleItems(state: TownshipState): ItemDef[] {
  const ownedIds = new Set(state.buildings.map((b) => b.defId));
  const pool = Object.values(ITEMS).filter((it) => {
    if (it.unlockLevel > state.level || (it.minEra ?? 0) > state.eraIndex) return false;
    if (it.category === 'crop') return true;
    if (it.category === 'animal') {
      return Object.values(ANIMAL_FARMS).some((f) => f.outputItem === it.id && ownedIds.has(f.id));
    }
    if (it.category === 'product') {
      const rec = RECIPES.find((r) => r.outputItem === it.id && ownedIds.has(r.factoryId));
      if (!rec) return false;
      return Object.keys(rec.ingredients).every((ingId) => {
        const ing = ITEMS[ingId];
        if (!ing) return false;
        if (ing.category === 'crop' || ing.category === 'material') return true;
        if (ing.category === 'animal') {
          return Object.values(ANIMAL_FARMS).some((f) => f.outputItem === ingId && ownedIds.has(f.id));
        }
        if (ing.category === 'product') {
          return RECIPES.some((r2) => r2.outputItem === ingId && ownedIds.has(r2.factoryId));
        }
        return true;
      });
    }
    return false;
  });
  return pool.length > 0 ? pool : [ITEMS.wheat];
}

function addInventory(state: TownshipState, itemId: string, amount: number): boolean {
  const used = getBarnUsed(state);
  if (used + amount > state.barnCapacity) {
    return false;
  }
  state.inventory[itemId] = (state.inventory[itemId] || 0) + amount;
  return true;
}

function removeInventory(state: TownshipState, items: Record<string, number>): boolean {
  for (const [id, needed] of Object.entries(items)) {
    if ((state.inventory[id] || 0) < needed) {
      return false;
    }
  }
  for (const [id, needed] of Object.entries(items)) {
    const next = (state.inventory[id] || 0) - needed;
    if (next <= 0) {
      delete state.inventory[id];
    } else {
      state.inventory[id] = next;
    }
  }
  return true;
}

function grantXp(state: TownshipState, amount: number): number | undefined {
  state.xp += amount;
  let newLevel: number | undefined;
  while (state.xp >= xpForNextLevel(state.level)) {
    state.xp -= xpForNextLevel(state.level);
    state.level += 1;
    state.coins += 25 * state.level;
    state.tcash += 3;
    newLevel = state.level;
  }
  return newLevel;
}

function generateOrder(level: number, index: number, rng = Math.random, state?: TownshipState): HelicopterOrder {
  const unlockedItems = state
    ? getProducibleItems(state)
    : Object.values(ITEMS).filter(
        (it) =>
          it.unlockLevel <= level && !it.minEra &&
          (it.category === 'crop' || it.category === 'animal' || it.category === 'product')
      );
  const itemCount = level >= 3 ? 3 : 2;
  const items: Record<string, number> = {};
  let baseValue = 0;

  for (let i = 0; i < itemCount; i++) {
    const pick = unlockedItems[Math.floor(rng() * unlockedItems.length)] ?? ITEMS.wheat;
    const qty = pick.category === 'crop' ? 2 + Math.floor(rng() * 2) : 1 + (rng() > 0.7 ? 1 : 0);
    items[pick.id] = (items[pick.id] || 0) + qty;
    baseValue += pick.sellPrice * qty;
  }

  const cust = CUSTOMERS[(index + Math.floor(rng() * CUSTOMERS.length)) % CUSTOMERS.length];
  return {
    id: nextUid('ord'),
    customerName: cust.name,
    customerAvatar: cust.avatar,
    items,
    rewardCoins: Math.max(12, Math.round(baseValue * 1.45)),
    rewardXp: Math.max(6, Math.round(baseValue * 0.55)),
    cooldownUntil: null,
  };
}

function generateTrainCrates(level: number, rng = Math.random, state?: TownshipState): TrainCrate[] {
  const pool = state
    ? getProducibleItems(state)
    : Object.values(ITEMS).filter(
        (it) =>
          it.unlockLevel <= level && !it.minEra &&
          (it.category === 'crop' || it.category === 'animal' || it.category === 'product')
      );
  const crateCount = level >= 3 ? 4 : 3;
  const crates: TrainCrate[] = [];
  for (let i = 0; i < crateCount; i++) {
    const pick = pool[Math.floor(rng() * pool.length)] ?? ITEMS.wheat;
    const amount = pick.category === 'crop' ? 3 : 1;
    crates.push({ itemId: pick.id, amount, filled: false });
  }
  return crates;
}

function generateDailyTasks(level: number): DailyTask[] {
  return [
    {
      id: 'd_harvest',
      kind: 'harvest',
      label: 'Skliď políčka plodin',
      target: 4 + Math.min(8, level),
      progress: 0,
      rewardCoins: 45 + level * 10,
      rewardTcash: 2,
      rewardStars: 15,
      claimed: false,
    },
    {
      id: 'd_match3',
      kind: 'match3',
      label: 'Vyhraj úrovně v Kostičkách',
      target: 1,
      progress: 0,
      rewardCoins: 60 + level * 12,
      rewardTcash: 2,
      rewardStars: 20,
      claimed: false,
    },
    {
      id: 'd_runner',
      kind: 'runner',
      label: 'Dokonči vlnu Vojáci & Brány',
      target: 1,
      progress: 0,
      rewardCoins: 65 + level * 12,
      rewardTcash: 2,
      rewardStars: 20,
      claimed: false,
    },
  ];
}

function generateMarketOffers(level: number, era = 0, rng = Math.random): MarketOffer[] {
  const pool = Object.values(ITEMS).filter(
    (it) => it.unlockLevel <= level && (it.minEra ?? 0) <= era &&
      (it.category === 'crop' || it.category === 'animal' || it.category === 'product')
  );
  const offers: MarketOffer[] = [];
  for (let i = 0; i < 4; i++) {
    const pick = pool[Math.floor(rng() * pool.length)] ?? ITEMS.wheat;
    const amount = pick.category === 'crop' ? 3 : 2;
    const priceCoins = Math.max(10, Math.round(pick.sellPrice * amount * 1.15));
    offers.push({
      id: nextUid('mkt'),
      itemId: pick.id,
      amount,
      priceCoins,
      bought: false,
    });
  }
  return offers;
}

function createDefaultExpansions(): ExpansionZone[] {
  return [
    { id: 'w_1', label: 'Západní savana I', x1: 5, y1: 8, x2: 8, y2: 11, costCoins: 120, unlocked: false },
    { id: 'w_2', label: 'Západní savana II', x1: 5, y1: 12, x2: 8, y2: 15, costCoins: 150, unlocked: false },
    { id: 'w_3', label: 'Západní savana III', x1: 5, y1: 16, x2: 8, y2: 19, costCoins: 180, unlocked: false },
    { id: 'e_1', label: 'Říční břeh I', x1: 21, y1: 8, x2: 24, y2: 11, costCoins: 140, unlocked: false },
    { id: 'e_2', label: 'Říční břeh II', x1: 21, y1: 12, x2: 24, y2: 15, costCoins: 170, unlocked: false },
    { id: 'e_3', label: 'Říční břeh III', x1: 21, y1: 16, x2: 24, y2: 19, costCoins: 200, unlocked: false },
    { id: 's_1', label: 'Jižní louka I', x1: 9, y1: 21, x2: 12, y2: 24, costCoins: 160, unlocked: false },
    { id: 's_2', label: 'Jižní louka II', x1: 13, y1: 21, x2: 16, y2: 24, costCoins: 190, unlocked: false },
    { id: 's_3', label: 'Jižní louka III', x1: 17, y1: 21, x2: 20, y2: 24, costCoins: 220, unlocked: false },
    { id: 'n_1', label: 'Severní stezka I', x1: 9, y1: 2, x2: 12, y2: 5, costCoins: 240, unlocked: false },
    { id: 'n_2', label: 'Severní stezka II', x1: 13, y1: 2, x2: 16, y2: 5, costCoins: 280, unlocked: false },
    { id: 'n_3', label: 'Severní stezka III', x1: 17, y1: 2, x2: 20, y2: 5, costCoins: 320, unlocked: false },
    { id: 'sw_out', label: 'Jihozápadní háj', x1: 5, y1: 21, x2: 8, y2: 24, costCoins: 380, unlocked: false },
    { id: 'se_out', label: 'Přístavní cíp', x1: 21, y1: 21, x2: 24, y2: 24, costCoins: 420, unlocked: false },
    { id: 'fw_1', label: 'Vzdálený západ I', x1: 1, y1: 8, x2: 4, y2: 11, costCoins: 460, unlocked: false },
    { id: 'fw_2', label: 'Vzdálený západ II', x1: 1, y1: 12, x2: 4, y2: 15, costCoins: 500, unlocked: false },
  ];
}

function generateShipCrates(level: number, rng = Math.random, state?: TownshipState): TrainCrate[] {
  const pool = state
    ? getProducibleItems(state)
    : Object.values(ITEMS).filter(
        (it) =>
          it.unlockLevel <= level && !it.minEra &&
          (it.category === 'crop' || it.category === 'animal' || it.category === 'product')
      );
  const crates: TrainCrate[] = [];
  for (let i = 0; i < 3; i++) {
    const pick = pool[Math.floor(rng() * pool.length)] ?? ITEMS.wheat;
    const amount = pick.category === 'crop' ? 5 : 2;
    crates.push({ itemId: pick.id, amount, filled: false });
  }
  return crates;
}

export function ensureTownshipDefaults(state: TownshipState, now = Date.now()): TownshipState {
  // Migrate v1 20x20 map coordinates to 32x32 centered valley
  if (!state.mapVersion || state.mapVersion < 2) {
    const station = state.buildings?.find((b) => b.defId === 'station');
    if (station && station.y < 6) {
      for (const b of state.buildings) {
        b.x += 6;
        b.y += 6;
      }
    }
    state.expansions = createDefaultExpansions();
    state.mapVersion = 2;
  }

  // Migrate v2 cramped starter layout to v3 spaced town with connected road
  if (state.mapVersion < 3 && Array.isArray(state.buildings)) {
    const moveIfAt = (uid: string, oldX: number, oldY: number, newX: number, newY: number) => {
      const b = state.buildings.find((it) => it.uid === uid && it.x === oldX && it.y === oldY);
      if (b) {
        b.x = newX;
        b.y = newY;
      }
    };
    moveIfAt('b_station', 13, 8, 12, 8);
    moveIfAt('b_barn', 11, 10, 10, 10);
    moveIfAt('b_helipad', 17, 10, 19, 10);
    moveIfAt('b_feed', 11, 12, 10, 13);
    moveIfAt('b_bakery', 13, 12, 12, 13);
    moveIfAt('b_cowshed', 11, 14, 10, 16);
    moveIfAt('b_cottage1', 17, 12, 17, 13);
    moveIfAt('b_cottage2', 18, 12, 19, 13);
    moveIfAt('b_tree1', 19, 10, 19, 16);
    moveIfAt('b_tree2', 19, 15, 16, 18);
    moveIfAt('b_tree3', 10, 17, 9, 18);
    moveIfAt('b_field1', 14, 15, 13, 16);
    moveIfAt('b_field2', 15, 15, 14, 16);
    moveIfAt('b_field3', 16, 15, 15, 16);
    moveIfAt('b_field4', 14, 16, 13, 17);
    moveIfAt('b_field5', 15, 16, 14, 17);
    moveIfAt('b_field6', 16, 16, 15, 17);

    const oldStarterRoadUids = new Set(['b_road1', 'b_road2', 'b_road3', 'b_road4', 'b_road5']);
    const hasOldRoads = state.buildings.some(
      (b) => oldStarterRoadUids.has(b.uid) && b.x === 14 && b.y === 10
    );
    if (hasOldRoads) {
      state.buildings = state.buildings.filter((b) => !oldStarterRoadUids.has(b.uid));
      const newRoads: Array<[string, number, number]> = [
        ['b_road1', 12, 9],
        ['b_road2', 12, 10],
        ['b_road3', 12, 11],
        ['b_road4', 13, 11],
        ['b_road5', 14, 11],
        ['b_road6', 15, 11],
        ['b_road7', 16, 11],
        ['b_road8', 17, 11],
        ['b_road9', 18, 11],
      ];
      for (const [uid, rx, ry] of newRoads) {
        if (!state.buildings.some((b) => b.x === rx && b.y === ry)) {
          state.buildings.push({ uid, defId: 'road', x: rx, y: ry });
        }
      }
    }
    state.mapVersion = 3;
  }

  // Migrate v3 oversized expansion bands to 4x4 grid squares
  if (state.mapVersion < 4) {
    const oldZones = Array.isArray(state.expansions) ? state.expansions : [];
    const nextZones = createDefaultExpansions();
    for (const nz of nextZones) {
      const cx = Math.floor((nz.x1 + nz.x2) / 2);
      const cy = Math.floor((nz.y1 + nz.y2) / 2);
      if (oldZones.some((oz) => oz.unlocked && cx >= oz.x1 && cx <= oz.x2 && cy >= oz.y1 && cy <= oz.y2)) {
        nz.unlocked = true;
      }
    }
    state.expansions = nextZones;
    state.mapVersion = 4;
  }

  if (!state.ship) {
    state.ship = {
      status: 'docked',
      crates: generateShipCrates(state.level || 1),
      returnAt: null,
      tripsCompleted: 0,
    };
  }

  if (typeof state.match3Level !== 'number') state.match3Level = 1;
  if (typeof state.match3Streak !== 'number') state.match3Streak = 0;
  if (typeof state.runnerStage !== 'number') state.runnerStage = 1;
  if (typeof state.eraIndex !== 'number') state.eraIndex = 0;
  if (typeof state.monumentStage !== 'number') state.monumentStage = 0;
  if (typeof state.clovers !== 'number') state.clovers = 5;
  if (typeof state.challengePoints !== 'number') state.challengePoints = 0;
  if (typeof state.purchasedRunnerSoldiers !== 'number') state.purchasedRunnerSoldiers = 0;
  if (!state.factoryLevels) state.factoryLevels = {};
  if (!Array.isArray(state.completedQuests)) state.completedQuests = [];
  if (!state.stats) {
    state.stats = { cropsHarvested: 0, ordersCompleted: 0, trainsSent: 0, match3Wins: 0, runnerWins: 0 };
  }
  if (typeof state.stats.match3Wins !== 'number') state.stats.match3Wins = 0;
  if (typeof state.stats.runnerWins !== 'number') state.stats.runnerWins = 0;

  const dayKey = getDayKey(now);
  if (state.dailyKey !== dayKey || !Array.isArray(state.dailyTasks) || state.dailyTasks.length === 0) {
    state.dailyKey = dayKey;
    state.dailyTasks = generateDailyTasks(state.level);
  }

  const { weekKey, themeIndex } = getWeekKey(now);
  if (!state.weeklyEvent || state.weeklyEvent.weekKey !== weekKey) {
    state.weeklyEvent = {
      weekKey,
      themeId: WEEKLY_THEMES[themeIndex].id,
      points: 0,
      claimedTiers: [],
    };
  }

  if (!Array.isArray(state.marketOffers) || state.marketOffers.length === 0) {
    state.marketOffers = generateMarketOffers(state.level, state.eraIndex);
    state.marketRefreshAt = now + 180_000;
  }
  if (typeof state.marketRefreshAt !== 'number') {
    state.marketRefreshAt = now + 180_000;
  }

  return state;
}

export function createInitialTownshipState(now = Date.now()): TownshipState {
  const expansions = createDefaultExpansions();

  const buildings: PlacedBuilding[] = [
    { uid: 'b_station', defId: 'station', x: 12, y: 8 },
    { uid: 'b_barn', defId: 'barn', x: 10, y: 10 },
    { uid: 'b_helipad', defId: 'helipad', x: 19, y: 10 },
    {
      uid: 'b_feed',
      defId: 'feed_mill',
      x: 10,
      y: 13,
      factory: { queue: [], finished: [], maxSlots: 3 },
    },
    {
      uid: 'b_bakery',
      defId: 'bakery',
      x: 12,
      y: 13,
      factory: { queue: [], finished: [], maxSlots: 3 },
    },
    {
      uid: 'b_cowshed',
      defId: 'cowshed',
      x: 10,
      y: 16,
      animalFarm: {
        slots: [
          { state: 'ready', readyAt: now },
          { state: 'hungry', readyAt: null },
          { state: 'hungry', readyAt: null },
        ],
      },
    },
    { uid: 'b_cottage1', defId: 'cottage', x: 17, y: 13 },
    { uid: 'b_cottage2', defId: 'cottage', x: 19, y: 13 },
    // Connected road linking station, barn, factories, monument plaza, cottages & helipad
    { uid: 'b_road1', defId: 'road', x: 12, y: 9 },
    { uid: 'b_road2', defId: 'road', x: 12, y: 10 },
    { uid: 'b_road3', defId: 'road', x: 12, y: 11 },
    { uid: 'b_road4', defId: 'road', x: 13, y: 11 },
    { uid: 'b_road5', defId: 'road', x: 14, y: 11 },
    { uid: 'b_road6', defId: 'road', x: 15, y: 11 },
    { uid: 'b_road7', defId: 'road', x: 16, y: 11 },
    { uid: 'b_road8', defId: 'road', x: 17, y: 11 },
    { uid: 'b_road9', defId: 'road', x: 18, y: 11 },
    // Trees
    { uid: 'b_tree1', defId: 'tree', x: 19, y: 16 },
    { uid: 'b_tree2', defId: 'tree', x: 16, y: 18 },
    { uid: 'b_tree3', defId: 'tree', x: 9, y: 18 },
    // 6 initial fields (3 ripe wheat, 3 empty)
    { uid: 'b_field1', defId: 'field', x: 13, y: 16, field: { cropId: 'wheat', plantedAt: now - 20000, readyAt: now - 5000 } },
    { uid: 'b_field2', defId: 'field', x: 14, y: 16, field: { cropId: 'wheat', plantedAt: now - 20000, readyAt: now - 5000 } },
    { uid: 'b_field3', defId: 'field', x: 15, y: 16, field: { cropId: 'wheat', plantedAt: now - 20000, readyAt: now - 5000 } },
    { uid: 'b_field4', defId: 'field', x: 13, y: 17, field: { cropId: null, plantedAt: null, readyAt: null } },
    { uid: 'b_field5', defId: 'field', x: 14, y: 17, field: { cropId: null, plantedAt: null, readyAt: null } },
    { uid: 'b_field6', defId: 'field', x: 15, y: 17, field: { cropId: null, plantedAt: null, readyAt: null } },
  ];

  const orders: HelicopterOrder[] = Array.from({ length: 6 }, (_, i) => generateOrder(1, i));
  // The introductory delivery uses wheat without consuming the starter caravan cargo.
  orders[0] = {
    id: nextUid('ord'),
    customerName: 'Pekař Karel',
    customerAvatar: '👨‍🍳',
    items: { wheat: 3 },
    rewardCoins: 38,
    rewardXp: 15,
    cooldownUntil: null,
  };

  return {
    version: TOWNSHIP_SAVE_VERSION,
    mapVersion: 4,
    townName: 'Alešov',
    level: 1,
    xp: 0,
    coins: 150,
    tcash: 15,
    barnCapacity: 50,
    barnUpgradeLevel: 0,
    inventory: {
      wheat: 4,
      corn: 2,
      cow_feed: 2,
      bread: 1,
    },
    buildings,
    orders,
    heliFlightUntil: null,
    train: {
      status: 'arrived',
      crates: [
        { itemId: 'wheat', amount: 3, filled: false },
        { itemId: 'corn', amount: 2, filled: false },
        { itemId: 'bread', amount: 1, filled: false },
      ],
      returnAt: null,
      tripsCompleted: 0,
    },
    ship: {
      status: 'docked',
      crates: [
        { itemId: 'wheat', amount: 5, filled: false },
        { itemId: 'corn', amount: 4, filled: false },
        { itemId: 'milk', amount: 2, filled: false },
      ],
      returnAt: null,
      tripsCompleted: 0,
    },
    expansions,
    lastBonusChestAt: null,
    match3Level: 1,
    match3Streak: 0,
    runnerStage: 1,
    eraIndex: 0,
    monumentStage: 0,
    clovers: 5,
    challengePoints: 0,
    purchasedRunnerSoldiers: 0,
    factoryLevels: {},
    completedQuests: [],
    dailyKey: getDayKey(now),
    dailyTasks: generateDailyTasks(1),
    weeklyEvent: {
      weekKey: getWeekKey(now).weekKey,
      themeId: WEEKLY_THEMES[getWeekKey(now).themeIndex].id,
      points: 0,
      claimedTiers: [],
    },
    marketOffers: generateMarketOffers(1),
    marketRefreshAt: now + 180_000,
    stats: {
      cropsHarvested: 0,
      ordersCompleted: 0,
      trainsSent: 0,
      match3Wins: 0,
      runnerWins: 0,
    },
  };
}

export function tickTownship(state: TownshipState, now = Date.now(), rng = Math.random): void {
  ensureTownshipDefaults(state, now);
  // Update factories
  for (const b of state.buildings) {
    if (b.factory && b.factory.queue.length > 0) {
      while (b.factory.queue.length > 0 && b.factory.queue[0].finishAt <= now) {
        const done = b.factory.queue.shift()!;
        const recipe = RECIPES.find((r) => r.id === done.recipeId);
        if (recipe) {
          for (let i = 0; i < recipe.outputAmount; i++) {
            b.factory.finished.push(recipe.outputItem);
          }
        }
        // Adjust next job start time if it was queued behind
        if (b.factory.queue.length > 0) {
          const nextJob = b.factory.queue[0];
          const nextRecipe = RECIPES.find((r) => r.id === nextJob.recipeId);
          if (nextRecipe && nextJob.startedAt > done.finishAt) {
            // already scheduled sequentially
          }
        }
      }
    }

    if (b.animalFarm) {
      for (const slot of b.animalFarm.slots) {
        if (slot.state === 'producing' && slot.readyAt !== null && slot.readyAt <= now) {
          slot.state = 'ready';
        }
      }
    }
  }

  // Update helicopter cooldowns
  for (let i = 0; i < state.orders.length; i++) {
    const ord = state.orders[i];
    if (ord.cooldownUntil !== null && ord.cooldownUntil <= now) {
      state.orders[i] = generateOrder(state.level, i, rng, state);
    }
  }

  if (state.heliFlightUntil !== null && state.heliFlightUntil <= now) {
    state.heliFlightUntil = null;
  }

  // Update train arrival
  if (state.train.status === 'traveling' && state.train.returnAt !== null && state.train.returnAt <= now) {
    state.train.status = 'arrived';
    state.train.returnAt = null;
    state.train.crates = generateTrainCrates(state.level, rng, state);
  }

  // Update cargo ship arrival
  if (state.ship.status === 'sailing' && state.ship.returnAt !== null && state.ship.returnAt <= now) {
    state.ship.status = 'docked';
    state.ship.returnAt = null;
    state.ship.crates = generateShipCrates(state.level, rng, state);
  }

  // Refresh city market every 3 minutes
  if (state.marketRefreshAt <= now) {
    state.marketOffers = generateMarketOffers(state.level, state.eraIndex, rng);
    state.marketRefreshAt = now + 180_000;
  }
}

export function plantCrop(state: TownshipState, fieldUid: string, cropId: string, now = Date.now()): ActionResult {
  const b = state.buildings.find((x) => x.uid === fieldUid && x.defId === 'field');
  if (!b || !b.field) return { ok: false, message: 'Pole nenalezeno.' };
  if (b.field.cropId !== null) return { ok: false, message: 'Pole už je oseté.' };

  const crop = CROPS.find((c) => c.id === cropId);
  if (!crop) return { ok: false, message: 'Neznámá plodina.' };
  if ((ITEMS[cropId]?.minEra ?? 0) > state.eraIndex) {
    return { ok: false, message: 'Tato plodina se otevře v další epoše.' };
  }
  if (state.level < crop.unlockLevel) {
    return { ok: false, message: `Odemkne se na úrovni ${crop.unlockLevel}.` };
  }
  if (state.coins < crop.plantCost) {
    return { ok: false, message: 'Nedostatek mincí na osivo.' };
  }

  state.coins -= crop.plantCost;
  b.field.cropId = crop.id;
  b.field.plantedAt = now;
  b.field.readyAt = now + crop.growTimeSec * 1000;
  return { ok: true };
}

export function harvestField(state: TownshipState, fieldUid: string, now = Date.now()): ActionResult {
  const b = state.buildings.find((x) => x.uid === fieldUid && x.defId === 'field');
  if (!b || !b.field || !b.field.cropId || b.field.readyAt === null) {
    return { ok: false, message: 'Pole není připravené ke sklizni.' };
  }
  if (b.field.readyAt > now) {
    return { ok: false, message: 'Plodina ještě roste.' };
  }

  const crop = CROPS.find((c) => c.id === b.field!.cropId);
  if (!crop) return { ok: false, message: 'Neznámá plodina.' };

  if (!addInventory(state, crop.id, crop.harvestAmount)) {
    return { ok: false, message: 'Stodola je plná! Prodej zboží nebo ji vylepši.' };
  }

  const item = ITEMS[crop.id];
  const leveledUp = grantXp(state, item.xpOnCollect);
  b.field.cropId = null;
  b.field.plantedAt = null;
  b.field.readyAt = null;
  state.stats.cropsHarvested += 1;
  incrementDailyTask(state, 'harvest', 1);
  addEventStars(state, 3);

  return {
    ok: true,
    leveledUp,
    rewardSummary: `+${crop.harvestAmount} ${crop.icon}`,
  };
}

export function craftRecipe(state: TownshipState, factoryUid: string, recipeId: string, now = Date.now()): ActionResult {
  const b = state.buildings.find((x) => x.uid === factoryUid);
  if (!b || !b.factory) return { ok: false, message: 'Továrna nenalezena.' };

  const recipe = RECIPES.find((r) => r.id === recipeId && r.factoryId === b.defId);
  if (!recipe) return { ok: false, message: 'Neznámý recept.' };
  if ((ITEMS[recipe.outputItem]?.minEra ?? 0) > state.eraIndex) {
    return { ok: false, message: 'Tento recept se otevře v další epoše.' };
  }
  if (state.level < recipe.unlockLevel) {
    return { ok: false, message: `Recept se odemkne na úrovni ${recipe.unlockLevel}.` };
  }
  if (b.factory.queue.length >= b.factory.maxSlots) {
    return { ok: false, message: 'Fronta výroby je plná.' };
  }
  if (!removeInventory(state, recipe.ingredients)) {
    return { ok: false, message: 'Chybí suroviny ve stodole.' };
  }

  const fLevel = state.factoryLevels?.[b.uid] ?? 1;
  const speedMult = Math.max(0.55, 1 - (fLevel - 1) * 0.1);
  const lastFinish =
    b.factory.queue.length > 0 ? b.factory.queue[b.factory.queue.length - 1].finishAt : now;
  const startedAt = Math.max(now, lastFinish);
  const finishAt = startedAt + Math.round(recipe.craftTimeSec * 1000 * speedMult);
  b.factory.queue.push({ recipeId: recipe.id, startedAt, finishAt });
  return { ok: true };
}

export function getFactoryIncome(itemId: string): number {
  const item = ITEMS[itemId];
  return item ? Math.max(1, Math.floor(item.sellPrice / 4)) : 0;
}

export function collectFactoryItem(state: TownshipState, factoryUid: string, index = 0): ActionResult {
  const b = state.buildings.find((x) => x.uid === factoryUid);
  if (!b || !b.factory || b.factory.finished.length === 0) {
    return { ok: false, message: 'Nic není hotové.' };
  }
  const itemId = b.factory.finished[index];
  if (!itemId) return { ok: false, message: 'Položka nenalezena.' };

  if (!addInventory(state, itemId, 1)) {
    return { ok: false, message: 'Stodola je plná!' };
  }
  b.factory.finished.splice(index, 1);
  const item = ITEMS[itemId];
  const leveledUp = item ? grantXp(state, item.xpOnCollect) : undefined;
  const income = getFactoryIncome(itemId);
  state.coins += income;
  return { ok: true, leveledUp, rewardSummary: `+1 ${item?.icon ?? ''}${income ? ` · +${income} 🪙 z výroby` : ''}` };
}

export function speedUpFactory(state: TownshipState, factoryUid: string, now = Date.now()): ActionResult {
  const b = state.buildings.find((x) => x.uid === factoryUid);
  if (!b || !b.factory || b.factory.queue.length === 0) {
    return { ok: false, message: 'Fronta je prázdná.' };
  }
  if (state.tcash < 1) return { ok: false, message: 'Nedostatek T-Cash.' };

  state.tcash -= 1;
  const first = b.factory.queue.shift()!;
  const recipe = RECIPES.find((r) => r.id === first.recipeId);
  if (recipe) {
    for (let i = 0; i < recipe.outputAmount; i++) {
      b.factory.finished.push(recipe.outputItem);
    }
  }
  // Shift remaining queue forward preserving upgraded factory speed multiplier
  const fLvl = state.factoryLevels?.[b.uid] ?? 1;
  const speedMult = Math.max(0.55, 1 - (fLvl - 1) * 0.1);
  let cursor = now;
  for (const job of b.factory.queue) {
    const r = RECIPES.find((rec) => rec.id === job.recipeId);
    const dur = Math.round((r?.craftTimeSec ?? 20) * 1000 * speedMult);
    job.startedAt = cursor;
    job.finishAt = cursor + dur;
    cursor = job.finishAt;
  }
  return { ok: true };
}

export function unlockFactorySlot(state: TownshipState, factoryUid: string): ActionResult {
  const b = state.buildings.find((x) => x.uid === factoryUid);
  if (!b || !b.factory) return { ok: false, message: 'Továrna nenalezena.' };
  if (b.factory.maxSlots >= 6) return { ok: false, message: 'Maximum slotů dosaženo.' };
  if (state.tcash < 3) return { ok: false, message: 'Potřebuješ 3 T-Cash.' };
  state.tcash -= 3;
  b.factory.maxSlots += 1;
  return { ok: true };
}

export function feedAnimal(state: TownshipState, farmUid: string, slotIndex: number, now = Date.now()): ActionResult {
  const b = state.buildings.find((x) => x.uid === farmUid);
  const def = b ? ANIMAL_FARMS[b.defId] : undefined;
  if (!b || !b.animalFarm || !def) return { ok: false, message: 'Farma nenalezena.' };
  const slot = b.animalFarm.slots[slotIndex];
  if (!slot || slot.state !== 'hungry') return { ok: false, message: 'Zvíře teď nepotřebuje krmit.' };
  if (!removeInventory(state, { [def.feedItem]: 1 })) {
    return { ok: false, message: `Chybí ${ITEMS[def.feedItem]?.name ?? 'krmivo'}. Vyrob ho ve Výrobně krmiv.` };
  }
  slot.state = 'producing';
  slot.readyAt = now + def.cycleTimeSec * 1000;
  return { ok: true };
}

export function collectAnimal(state: TownshipState, farmUid: string, slotIndex: number): ActionResult {
  const b = state.buildings.find((x) => x.uid === farmUid);
  const def = b ? ANIMAL_FARMS[b.defId] : undefined;
  if (!b || !b.animalFarm || !def) return { ok: false, message: 'Farma nenalezena.' };
  const slot = b.animalFarm.slots[slotIndex];
  if (!slot || slot.state !== 'ready') return { ok: false, message: 'Ještě není připraveno.' };
  if (!addInventory(state, def.outputItem, def.outputAmount)) {
    return { ok: false, message: 'Stodola je plná!' };
  }
  slot.state = 'hungry';
  slot.readyAt = null;
  const item = ITEMS[def.outputItem];
  const leveledUp = item ? grantXp(state, item.xpOnCollect) : undefined;
  return { ok: true, leveledUp, rewardSummary: `+${def.outputAmount} ${item?.icon ?? ''}` };
}

export function canFulfillOrder(state: TownshipState, order: HelicopterOrder): boolean {
  if (order.cooldownUntil !== null) return false;
  return Object.entries(order.items).every(([id, qty]) => (state.inventory[id] || 0) >= qty);
}

export function fulfillOrder(state: TownshipState, orderId: string, now = Date.now(), rng = Math.random): ActionResult {
  const idx = state.orders.findIndex((o) => o.id === orderId);
  if (idx === -1) return { ok: false, message: 'Zakázka nenalezena.' };
  const order = state.orders[idx];
  if (!removeInventory(state, order.items)) {
    return { ok: false, message: 'Chybí zboží ve stodole.' };
  }

  state.coins += order.rewardCoins;
  const leveledUp = grantXp(state, order.rewardXp);
  state.stats.ordersCompleted += 1;
  state.clovers = (state.clovers ?? 0) + 1;
  incrementDailyTask(state, 'order', 1);
  addEventStars(state, 10);
  state.heliFlightUntil = now + 4500;
  state.orders[idx] = generateOrder(state.level, idx, rng, state);

  return {
    ok: true,
    leveledUp,
    rewardSummary: `+${order.rewardCoins} 🪙 +${order.rewardXp} XP`,
  };
}

export function trashOrder(state: TownshipState, orderId: string, now = Date.now()): ActionResult {
  const order = state.orders.find((o) => o.id === orderId);
  if (!order) return { ok: false, message: 'Zakázka nenalezena.' };
  order.cooldownUntil = now + 30000;
  return { ok: true };
}

export function fillTrainCrate(state: TownshipState, crateIndex: number): ActionResult {
  if (!canUseTrade(state, 'train')) return { ok: false, message: 'Dálkový obchod se otevře v době bronzové.' };
  if (state.train.status !== 'arrived') return { ok: false, message: 'Vlak je právě na cestě.' };
  const crate = state.train.crates[crateIndex];
  if (!crate || crate.filled) return { ok: false, message: 'Vagón je už naložený.' };
  if (!removeInventory(state, { [crate.itemId]: crate.amount })) {
    return { ok: false, message: 'Chybí zboží ve stodole.' };
  }
  crate.filled = true;
  const item = ITEMS[crate.itemId];
  const xpGain = Math.max(5, Math.round((item?.sellPrice ?? 5) * crate.amount * 0.4));
  const leveledUp = grantXp(state, xpGain);
  return { ok: true, leveledUp, rewardSummary: `+${xpGain} XP` };
}

export function sendTrain(state: TownshipState, now = Date.now(), rng = Math.random): ActionResult {
  if (!canUseTrade(state, 'train')) return { ok: false, message: 'Dálkový obchod se otevře v době bronzové.' };
  if (state.train.status !== 'arrived') return { ok: false, message: 'Vlak už jede.' };
  if (!state.train.crates.every((c) => c.filled)) {
    return { ok: false, message: 'Nejdřív nalož všechny vagóny.' };
  }

  // Dispatch grants the supplies even when storage is full. Return makes new crates available.
  const giftCount = 3 + (rng() > 0.5 ? 1 : 0);
  const rewards: string[] = [];
  for (let i = 0; i < giftCount; i++) {
    const matId = TRAIN_MATERIAL_POOL[Math.floor(rng() * TRAIN_MATERIAL_POOL.length)];
    // Give directly to inventory so train reward is never lost even if barn was near full
    state.inventory[matId] = (state.inventory[matId] || 0) + 1;
    rewards.push(ITEMS[matId].icon);
  }

  state.train.status = 'traveling';
  state.train.returnAt = now + CARAVAN_TRIP_MS;
  state.train.tripsCompleted += 1;
  state.stats.trainsSent += 1;
  state.clovers = (state.clovers ?? 0) + 2;
  addEventStars(state, 18);

  const early = getEra(state.eraIndex).index < 5;
  const departure = early ? 'Karavana vyrazila · v sýpce přibylo' : 'Vlak vyjel · ve stodole přibylo';
  return { ok: true, rewardSummary: `${departure} ${rewards.join(' ')}` };
}

export function speedUpTrain(state: TownshipState, now = Date.now(), rng = Math.random): ActionResult {
  if (state.train.status !== 'traveling') return { ok: false, message: 'Vlak je už ve stanici.' };
  if (state.tcash < 2) return { ok: false, message: 'Potřebuješ 2 T-Cash.' };
  state.tcash -= 2;
  state.train.status = 'arrived';
  state.train.returnAt = null;
  state.train.crates = generateTrainCrates(state.level, rng, state);
  void now;
  return { ok: true };
}

export function rerollTrainCrates(state: TownshipState, rng = Math.random): ActionResult {
  if (state.eraIndex === 0) return { ok: false, message: 'Nové obchodní zakázky přijdou v době bronzové.' };
  if (state.train.status !== 'arrived') {
    return { ok: false, message: 'Vlak je na cestě.' };
  }
  state.train.crates = generateTrainCrates(state.level, rng, state);
  return { ok: true, rewardSummary: '🔄 Nové bedny naloženy!' };
}

export function upgradeBarn(state: TownshipState): ActionResult {
  const cost = getBarnUpgradeCost(state.barnUpgradeLevel);
  if (!removeInventory(state, cost)) {
    return { ok: false, message: 'Chybí nářadí z vlaku (hřebíky, kladivo, barva).' };
  }
  state.barnUpgradeLevel += 1;
  state.barnCapacity += 15;
  const leveledUp = grantXp(state, 20);
  return { ok: true, leveledUp, rewardSummary: `Kapacita stodoly: ${state.barnCapacity}` };
}

export function sellItem(state: TownshipState, itemId: string, amount = 1): ActionResult {
  const item = ITEMS[itemId];
  if (!item) return { ok: false, message: 'Neznámá položka.' };
  if (!removeInventory(state, { [itemId]: amount })) {
    return { ok: false, message: 'Nedostatek kusů ve stodole.' };
  }
  const gained = item.sellPrice * amount;
  state.coins += gained;
  return { ok: true, rewardSummary: `+${gained} 🪙` };
}

export function buyBuilding(state: TownshipState, defId: string, x: number, y: number, now = Date.now()): ActionResult {
  return placeBuilding(state, defId, x, y, now);
}

export function buildExpeditionPalisade(state: TownshipState, x: number, y: number): ActionResult {
  if (state.palisadeExpedition !== 2) {
    return { ok: false, message: 'Nejdřív přivez dřevo z výpravy.' };
  }
  const result = placeBuilding(state, 'palisade', x, y, Date.now(), 0);
  if (result.ok) state.palisadeExpedition = 3;
  return result;
}

function placeBuilding(
  state: TownshipState, defId: string, x: number, y: number, now: number, paidCost?: number,
): ActionResult {
  const def = BUILDINGS[defId];
  if (!def) return { ok: false, message: 'Neznámá stavba.' };
  if (state.level < def.unlockLevel) {
    return { ok: false, message: `Odemkne se na úrovni ${def.unlockLevel}.` };
  }

  const currentCount = state.buildings.filter((b) => b.defId === defId).length;
  if (currentCount >= def.maxCount) {
    return { ok: false, message: `Dosáhl jsi maxima (${def.maxCount}) pro tuto stavbu.` };
  }

  const pop = getPopulation(state);
  if (def.popRequired && pop.current < def.popRequired) {
    return { ok: false, message: `Vyžaduje ${def.popRequired} obyvatel (máš ${pop.current}). Postav domy!` };
  }
  if (def.popProvided && pop.current + def.popProvided > pop.cap) {
    return { ok: false, message: `Limit populace (${pop.cap}) dosažen! Postav obecní budovu (Kavárna/Škola).` };
  }

  if (!isTileUnlocked(state, x, y)) {
    return { ok: false, message: 'Toto políčko ještě není odemčené.' };
  }
  if (isTileOccupied(state, x, y)) {
    return { ok: false, message: 'Na tomto místě už něco stojí.' };
  }
  const cost = paidCost ?? def.costCoins;
  if (state.coins < cost) {
    return { ok: false, message: 'Nedostatek mincí.' };
  }
  if (def.costMaterials && !removeInventory(state, def.costMaterials)) {
    return { ok: false, message: 'Chybí stavební materiál z vlaku (sklo/cihla/deska).' };
  }

  state.coins -= cost;
  const placed: PlacedBuilding = {
    uid: nextUid('b'),
    defId,
    x,
    y,
  };

  if (def.kind === 'field') {
    placed.field = { cropId: null, plantedAt: null, readyAt: null };
  } else if (def.kind === 'factory') {
    placed.factory = { queue: [], finished: [], maxSlots: 3 };
  } else if (def.kind === 'animal_farm') {
    placed.animalFarm = {
      slots: [
        { state: 'hungry', readyAt: null },
        { state: 'hungry', readyAt: null },
        { state: 'hungry', readyAt: null },
      ],
    };
  }

  state.buildings.push(placed);
  const xpGain = def.kind === 'decor' ? 2 : 12;
  const leveledUp = grantXp(state, xpGain);
  void now;

  return { ok: true, leveledUp, rewardSummary: `${def.icon} ${def.name} postaveno!` };
}

export function moveBuilding(state: TownshipState, uid: string, newX: number, newY: number): ActionResult {
  const b = state.buildings.find((item) => item.uid === uid);
  if (!b) return { ok: false, message: 'Stavba nenalezena.' };
  const def = BUILDINGS[b.defId];
  if (!def?.movable) return { ok: false, message: 'Tuto stavbu nelze přesunout.' };
  if (!isTileUnlocked(state, newX, newY) || isTileOccupied(state, newX, newY, uid)) {
    return { ok: false, message: 'Sem nelze stavbu přesunout.' };
  }
  b.x = newX;
  b.y = newY;
  return { ok: true };
}

export function removeBuilding(state: TownshipState, uid: string): ActionResult {
  const idx = state.buildings.findIndex((b) => b.uid === uid);
  if (idx === -1) return { ok: false, message: 'Stavba nenalezena.' };
  const b = state.buildings[idx];
  const def = BUILDINGS[b.defId];
  if (!def?.removable) return { ok: false, message: 'Tuto stavbu nelze zbourat.' };

  const refund = Math.floor(def.costCoins * 0.5);
  state.coins += refund;
  state.buildings.splice(idx, 1);
  return { ok: true, rewardSummary: `+${refund} 🪙` };
}

export function isExpansionAvailable(state: TownshipState, zone: ExpansionZone): boolean {
  return zone.unlocked || state.eraIndex >= 1 || !BRONZE_AGE_DISTRICTS.includes(zone.id);
}

export function unlockExpansion(state: TownshipState, zoneId: string): ActionResult {
  const zone = state.expansions.find((z) => z.id === zoneId);
  if (!zone) return { ok: false, message: 'Zóna nenalezena.' };
  if (zone.unlocked) return { ok: false, message: 'Už je odemčeno.' };
  if (!isExpansionAvailable(state, zone)) return { ok: false, message: 'Sem se osada rozroste v době bronzové.' };
  if (state.coins < zone.costCoins) return { ok: false, message: 'Nedostatek mincí.' };
  state.coins -= zone.costCoins;
  zone.unlocked = true;
  const leveledUp = grantXp(state, 25);
  return { ok: true, leveledUp, rewardSummary: `Odemčeno: ${zone.label}!` };
}

export function getFishing(state: TownshipState): { unlocked: boolean; readyAt: number } {
  return {
    unlocked: state.expansions.some(zone => zone.id === FISHING_ZONE && zone.unlocked),
    readyAt: state.lastFishingAt === undefined ? 0 : state.lastFishingAt + FISHING_WAIT_MS,
  };
}

export function collectFish(state: TownshipState, now = Date.now()): ActionResult {
  const { unlocked, readyAt } = getFishing(state);
  if (!unlocked) return { ok: false, message: 'Nejdřív otevři Říční břeh II.' };
  if (readyAt > now) return { ok: false, message: 'Síť se ještě plní.' };
  if (!addInventory(state, 'fish', 2)) return { ok: false, message: 'Ve stodole potřebuješ dvě volná místa.' };
  state.lastFishingAt = now;
  return { ok: true, leveledUp: grantXp(state, ITEMS.fish.xpOnCollect), rewardSummary: '2 říční ryby ve stodole' };
}

export function claimBonusChest(state: TownshipState, now = Date.now()): ActionResult {
  const cooldownMs = 5 * 60 * 1000;
  if (state.lastBonusChestAt !== null && now - state.lastBonusChestAt < cooldownMs) {
    const leftSec = Math.ceil((cooldownMs - (now - state.lastBonusChestAt)) / 1000);
    return { ok: false, message: `Další truhla za ${leftSec} s.` };
  }
  state.lastBonusChestAt = now;
  state.coins += 40;
  state.tcash += 2;
  return { ok: true, rewardSummary: '+40 🪙 +2 💵' };
}

function incrementDailyTask(state: TownshipState, kind: DailyTask['kind'], amount: number): void {
  if (!Array.isArray(state.dailyTasks)) return;
  for (const t of state.dailyTasks) {
    if (t.kind === kind && !t.claimed) {
      t.progress = Math.min(t.target, t.progress + amount);
    }
  }
}

function addEventStars(state: TownshipState, stars: number): void {
  if (!state.weeklyEvent) return;
  state.weeklyEvent.points += stars;
}

export function getFactoryUpgradeCost(currentLevel: number): number {
  return 80 * currentLevel;
}

export function upgradeFactory(state: TownshipState, factoryUid: string): ActionResult {
  ensureTownshipDefaults(state);
  const b = state.buildings.find((x) => x.uid === factoryUid && x.factory);
  if (!b) return { ok: false, message: 'Továrna nenalezena.' };
  const cur = state.factoryLevels[factoryUid] ?? 1;
  if (cur >= 5) return { ok: false, message: 'Továrna je na maximální úrovni 5.' };
  const cost = getFactoryUpgradeCost(cur);
  if (state.coins < cost) return { ok: false, message: `Potřebuješ ${cost} 🪙.` };
  state.coins -= cost;
  state.factoryLevels[factoryUid] = cur + 1;
  const leveledUp = grantXp(state, 18 * cur);
  return { ok: true, leveledUp, rewardSummary: `Továrna vylepšena na Úroveň ${cur + 1} (-10 % času)!` };
}

export function getCurrentMayorQuest(state: TownshipState) {
  const completed = state.completedQuests ?? [];
  const era = state.eraIndex ?? 0;
  return MAYOR_QUESTS.find(q => era >= (q.minEra ?? 0) && !completed.includes(q.id)) ?? null;
}

export function claimMayorQuest(state: TownshipState, questId: string): ActionResult {
  ensureTownshipDefaults(state);
  const q = MAYOR_QUESTS.find((item) => item.id === questId);
  if (!q) return { ok: false, message: 'Úkol nenalezen.' };
  if (state.eraIndex < (q.minEra ?? 0)) return { ok: false, message: 'Tento úkol se otevře v další epoše.' };
  if (state.completedQuests.includes(q.id)) return { ok: false, message: 'Úkol už byl splněn.' };
  if (q.progress(state) < q.target) return { ok: false, message: 'Úkol ještě není dokončen.' };

  state.completedQuests.push(q.id);
  state.coins += q.rewardCoins;
  state.tcash += q.rewardTcash;
  const leveledUp = grantXp(state, 20);
  return { ok: true, leveledUp, rewardSummary: `🎖️ ${q.title}: +${q.rewardCoins} 🪙 +${q.rewardTcash} 💵` };
}

export function claimDailyTask(state: TownshipState, taskId: string, now = Date.now()): ActionResult {
  ensureTownshipDefaults(state, now);
  const task = state.dailyTasks.find((t) => t.id === taskId);
  if (!task) return { ok: false, message: 'Úkol nenalezen.' };
  if (task.claimed) return { ok: false, message: 'Odměna už byla vyzvednuta.' };
  if (task.progress < task.target) return { ok: false, message: 'Úkol ještě není splněn.' };

  task.claimed = true;
  state.coins += task.rewardCoins;
  state.tcash += task.rewardTcash;
  addEventStars(state, task.rewardStars);
  return {
    ok: true,
    rewardSummary: `+${task.rewardCoins} 🪙 +${task.rewardTcash} 💵 +${task.rewardStars} ⭐`,
  };
}

export function claimWeeklyMilestone(state: TownshipState, tierIndex: number, now = Date.now()): ActionResult {
  ensureTownshipDefaults(state, now);
  const theme = WEEKLY_THEMES.find((t) => t.id === state.weeklyEvent.themeId) ?? WEEKLY_THEMES[0];
  const tier = theme.milestones[tierIndex];
  if (!tier) return { ok: false, message: 'Milník nenalezen.' };
  if (state.weeklyEvent.claimedTiers.includes(tierIndex)) return { ok: false, message: 'Už vyzvednuto.' };
  if (state.weeklyEvent.points < tier.points) return { ok: false, message: 'Nedostatek hvězd eventu.' };

  state.weeklyEvent.claimedTiers.push(tierIndex);
  state.coins += tier.coins;
  state.tcash += tier.tcash;
  let matText = '';
  if (tier.material && ITEMS[tier.material]) {
    state.inventory[tier.material] = (state.inventory[tier.material] || 0) + 1;
    matText = ` +1 ${ITEMS[tier.material].icon}`;
  }
  return { ok: true, rewardSummary: `🏆 +${tier.coins} 🪙 +${tier.tcash} 💵${matText}` };
}

export function buyMarketOffer(state: TownshipState, offerId: string, now = Date.now()): ActionResult {
  ensureTownshipDefaults(state, now);
  const offer = state.marketOffers.find((o) => o.id === offerId);
  if (!offer) return { ok: false, message: 'Nabídka nenalezena.' };
  if (offer.bought) return { ok: false, message: 'Už koupeno.' };
  if (state.coins < offer.priceCoins) return { ok: false, message: 'Nedostatek mincí.' };
  if (!addInventory(state, offer.itemId, offer.amount)) {
    return { ok: false, message: 'Stodola je plná!' };
  }
  state.coins -= offer.priceCoins;
  offer.bought = true;
  const it = ITEMS[offer.itemId];
  return { ok: true, rewardSummary: `Koupeno ${offer.amount}× ${it?.icon ?? ''}` };
}

export function refreshMarketEarly(state: TownshipState, now = Date.now(), rng = Math.random): ActionResult {
  ensureTownshipDefaults(state, now);
  if (state.tcash < 1) return { ok: false, message: 'Potřebuješ 1 💵.' };
  state.tcash -= 1;
  state.marketOffers = generateMarketOffers(state.level, state.eraIndex, rng);
  state.marketRefreshAt = now + 180_000;
  return { ok: true, rewardSummary: '🛒 Trh obnoven!' };
}

export interface ChallengeRewardDef {
  id: string;
  name: string;
  icon: string;
  costPoints: number;
  description: string;
}

export const CHALLENGE_REWARDS: ChallengeRewardDef[] = [
  { id: 'runner_soldiers', name: '+2 Vojáci na start', icon: '⚔️', costPoints: 4, description: 'Trvalý bonus ke startovnímu oddílu v minihře Vojáci' },
  { id: 'coins_pack', name: '+250 Mincí', icon: '🪙', costPoints: 2, description: 'Okamžitá zásoba mincí pro stavbu města' },
  { id: 'tcash_pack', name: '+5 T-Cash', icon: '💵', costPoints: 3, description: 'Prémiové bankovky na sloty a zrychlení' },
  { id: 'materials_pack', name: '+6 Stavební mat.', icon: '🧱', costPoints: 3, description: '2× sklo, 2× cihla, 2× betonová deska' },
  { id: 'tools_pack', name: '+6 Nářadí stodoly', icon: '🔨', costPoints: 4, description: '2× hřebíky, 2× kladivo, 2× barva' },
];

export function redeemChallengeReward(state: TownshipState, rewardId: string): ActionResult {
  ensureTownshipDefaults(state);
  const def = CHALLENGE_REWARDS.find((r) => r.id === rewardId);
  if (!def) return { ok: false, message: 'Neznámá odměna.' };
  const pts = Math.round((state.challengePoints ?? 0) * 100) / 100;
  if (pts < def.costPoints) {
    return { ok: false, message: `Potřebuješ ${def.costPoints} 🏅 (máš ${pts}).` };
  }
  state.challengePoints = Math.round((pts - def.costPoints) * 100) / 100;
  if (rewardId === 'runner_soldiers') {
    state.purchasedRunnerSoldiers = (state.purchasedRunnerSoldiers ?? 0) + 2;
    return { ok: true, rewardSummary: '⚔️ +2 trvalí vojáci do Runneru!' };
  }
  if (rewardId === 'coins_pack') {
    state.coins += 250;
    return { ok: true, rewardSummary: '🪙 +250 mincí!' };
  }
  if (rewardId === 'tcash_pack') {
    state.tcash += 5;
    return { ok: true, rewardSummary: '💵 +5 T-Cash!' };
  }
  if (rewardId === 'materials_pack') {
    state.inventory.glass = (state.inventory.glass || 0) + 2;
    state.inventory.brick = (state.inventory.brick || 0) + 2;
    state.inventory.slab = (state.inventory.slab || 0) + 2;
    return { ok: true, rewardSummary: '🧱 +2 sklo, +2 cihla, +2 deska!' };
  }
  state.inventory.nail = (state.inventory.nail || 0) + 2;
  state.inventory.hammer = (state.inventory.hammer || 0) + 2;
  state.inventory.paint = (state.inventory.paint || 0) + 2;
  return { ok: true, rewardSummary: '🔨 +2 hřebíky, +2 kladivo, +2 barva!' };
}

export function recordMatch3Win(state: TownshipState, now = Date.now(), pointsEarned = 1): ActionResult {
  ensureTownshipDefaults(state, now);
  const lvl = state.match3Level;
  state.match3Streak = (state.match3Streak ?? 0) + 1;
  const streakBonus = Math.min(3, state.match3Streak) >= 2 ? 15 : 0;
  const rewardCoins = 45 + lvl * 15 + streakBonus;
  const rewardTcash = 2;
  const stars = 25 + (streakBonus > 0 ? 10 : 0);
  const earnedPts = Math.max(0.25, Math.round(pointsEarned * 100) / 100);

  state.coins += rewardCoins;
  state.tcash += rewardTcash;
  state.clovers = (state.clovers ?? 0) + 1;
  state.challengePoints = Math.round(((state.challengePoints ?? 0) + earnedPts) * 100) / 100;
  state.match3Level += 1;
  state.stats.match3Wins += 1;
  incrementDailyTask(state, 'match3', 1);
  addEventStars(state, stars);
  const leveledUp = grantXp(state, 14 + lvl * 4);

  return {
    ok: true,
    leveledUp,
    rewardSummary: `🧩 Výhra Lvl ${lvl}! +${earnedPts} 🏅 +${rewardCoins} 🪙 +${rewardTcash} 💵 +1 🍀 +${stars} ⭐`,
  };
}

export function recordRunnerWin(state: TownshipState, now = Date.now(), rng = Math.random, trackCoins = 0): ActionResult {
  ensureTownshipDefaults(state, now);
  const stage = state.runnerStage;
  const rewardCoins = 50 + stage * 18;
  const rewardTcash = 1;
  const stars = 30;
  const matCount = stage >= 3 ? 2 : 1;
  const materials: string[] = [];
  const coinsBefore = state.coins;
  const cashBefore = state.tcash;

  for (let i = 0; i < matCount; i++) {
    const matId = TRAIN_MATERIAL_POOL[Math.floor(rng() * TRAIN_MATERIAL_POOL.length)];
    state.inventory[matId] = (state.inventory[matId] || 0) + 1;
    materials.push(`${ITEMS[matId].icon} ${ITEMS[matId].name}`);
  }

  state.coins += rewardCoins + trackCoins;
  state.tcash += rewardTcash;
  state.clovers = (state.clovers ?? 0) + 1;
  state.challengePoints = Math.round(((state.challengePoints ?? 0) + 1) * 100) / 100;
  state.runnerStage += 1;
  state.stats.runnerWins += 1;
  incrementDailyTask(state, 'runner', 1);
  addEventStars(state, stars);
  const xp = 16 + stage * 5;
  const leveledUp = grantXp(state, xp);
  const coinsGained = state.coins - coinsBefore;
  const levelCoins = coinsGained - rewardCoins - trackCoins;
  const levelBonus = leveledUp ? ` · úroveň ${leveledUp} +${levelCoins}` : '';

  return {
    ok: true,
    leveledUp,
    rewardSummary: [
      `Vlna ${stage} dobyta · +${coinsGained} mincí`,
      `Za vlnu ${rewardCoins} · z trati ${trackCoins}${levelBonus}`,
      `+${state.tcash - cashBefore} 💵 · +1 🍀 · +${stars} ⭐ · +${xp} XP`,
      `+1 bod výzvy · ${materials.join(' · ')}`,
    ].join('\n'),
  };
}

export function buildMonumentStage(state: TownshipState): ActionResult {
  ensureTownshipDefaults(state);
  const era = getEra(state.eraIndex);
  if (state.monumentStage >= 3) {
    return { ok: false, message: 'Monument této éry je už dostavěný! Můžeš postoupit dál.' };
  }
  const cost = monumentStageCost(era, state.monumentStage);
  if (state.coins < cost) {
    return { ok: false, message: `Potřebuješ ${cost} 🪙 na fázi ${state.monumentStage + 1}/3.` };
  }
  state.coins -= cost;
  state.monumentStage += 1;
  addEventStars(state, 20);
  const leveledUp = grantXp(state, 25 + state.eraIndex * 8);
  return {
    ok: true,
    leveledUp,
    rewardSummary: `${era.monumentIcon} ${era.monumentName}: Fáze ${state.monumentStage}/3 hotova!`,
  };
}

export function getEraAdvanceRequirement(state: TownshipState): string | null {
  const nextEra = ERAS[state.eraIndex + 1];
  if (!nextEra) return 'Jsi v poslední epoše.';
  if (state.eraIndex === 0 && (state.palisadeExpedition ?? 0) < 3) {
    return 'Nejdřív dokonči výpravu a postav palisádu.';
  }
  if (state.monumentStage < 3) return 'Nejdřív dokonči všechny tři fáze monumentu.';
  if (state.level < nextEra.minLevel) {
    return `Potřebuješ úroveň osady ${nextEra.minLevel}.`;
  }
  return null;
}

export function advanceEra(state: TownshipState): ActionResult {
  ensureTownshipDefaults(state);
  const requirement = getEraAdvanceRequirement(state);
  if (requirement) return { ok: false, message: requirement };
  const nextEra = ERAS[state.eraIndex + 1];
  state.eraIndex += 1;
  if (state.eraIndex === 1) {
    const newDistrict = state.expansions.find(zone => zone.id === BRONZE_AGE_STARTER_DISTRICT);
    if (newDistrict) newDistrict.unlocked = true;
  }
  state.monumentStage = 0;
  state.tcash += 10;
  state.coins += 100 + state.eraIndex * 40;
  addEventStars(state, 50);
  return {
    ok: true,
    rewardSummary: `🏛️ Vítej v éře ${nextEra.name}! +10 💵 +${100 + state.eraIndex * 40} 🪙`,
  };
}

export function recordFarmlandHarvest(state: TownshipState, collectedCount: number, now = Date.now(), rng = Math.random): ActionResult {
  ensureTownshipDefaults(state, now);
  const count = Math.max(1, collectedCount);
  const coins = 20 + count * 4;
  const stars = 10 + Math.min(20, count);
  const matId = TRAIN_MATERIAL_POOL[Math.floor(rng() * TRAIN_MATERIAL_POOL.length)];
  state.coins += coins;
  state.clovers = (state.clovers ?? 0) + 1;
  state.challengePoints = Math.round(((state.challengePoints ?? 0) + 0.5) * 100) / 100;
  state.inventory[matId] = (state.inventory[matId] || 0) + 1;
  addEventStars(state, stars);
  const leveledUp = grantXp(state, 10 + Math.floor(count / 2));
  return {
    ok: true,
    leveledUp,
    rewardSummary: `🌾 Sklizeno ${count} ks! +${coins} 🪙 +1 🍀 +1 ${ITEMS[matId].icon} +${stars} ⭐`,
  };
}

export function openHouseOfLuckChest(state: TownshipState, rng = Math.random): ActionResult {
  ensureTownshipDefaults(state);
  if ((state.clovers ?? 0) < 5) {
    return { ok: false, message: 'Potřebuješ 5 čtyřlístků 🍀 (získáváš je za vlaky, vrtulníky a minihry).' };
  }
  state.clovers -= 5;
  const roll = rng();
  if (roll < 0.3) {
    const tcash = 4 + Math.floor(rng() * 5);
    state.tcash += tcash;
    return { ok: true, rewardSummary: `🍀 Výhra z truhly: +${tcash} 💵 T-Cash!` };
  }
  if (roll < 0.65) {
    const coins = 120 + state.level * 35;
    state.coins += coins;
    return { ok: true, rewardSummary: `🍀 Výhra z truhly: +${coins} 🪙!` };
  }
  const matA = TRAIN_MATERIAL_POOL[Math.floor(rng() * TRAIN_MATERIAL_POOL.length)];
  const matB = TRAIN_MATERIAL_POOL[Math.floor(rng() * TRAIN_MATERIAL_POOL.length)];
  state.inventory[matA] = (state.inventory[matA] || 0) + 1;
  state.inventory[matB] = (state.inventory[matB] || 0) + 1;
  return { ok: true, rewardSummary: `🍀 Výhra z truhly: +1 ${ITEMS[matA].icon} +1 ${ITEMS[matB].icon}!` };
}

export function canUseTrade(state: TownshipState, transport: 'train' | 'ship'): boolean {
  const trade = state[transport];
  // Let a save with a loaded shipment finish it after upgrading to this version.
  return state.eraIndex >= 1 || trade.returnAt != null || trade.crates.some(crate => crate.filled);
}

export function fillShipCrate(state: TownshipState, crateIndex: number): ActionResult {
  ensureTownshipDefaults(state);
  if (!canUseTrade(state, 'ship')) return { ok: false, message: 'Říční obchod se otevře v době bronzové.' };
  if (state.ship.status !== 'docked') return { ok: false, message: 'Loď je právě na moři.' };
  const crate = state.ship.crates[crateIndex];
  if (!crate || crate.filled) return { ok: false, message: 'Bedna je už naložená.' };
  if (!removeInventory(state, { [crate.itemId]: crate.amount })) {
    return { ok: false, message: 'Chybí zboží ve stodole.' };
  }
  crate.filled = true;
  const xpGain = 10 + state.level * 2;
  const leveledUp = grantXp(state, xpGain);
  return { ok: true, leveledUp, rewardSummary: `+${xpGain} XP` };
}

export function sendShip(state: TownshipState, now = Date.now(), rng = Math.random): ActionResult {
  ensureTownshipDefaults(state, now);
  if (!canUseTrade(state, 'ship')) return { ok: false, message: 'Říční obchod se otevře v době bronzové.' };
  if (state.ship.status !== 'docked') return { ok: false, message: 'Loď už vyplula.' };
  if (!state.ship.crates.every((c) => c.filled)) {
    return { ok: false, message: 'Nejdřív nalož všechny 3 lodní bedny.' };
  }

  const coins = 120 + state.level * 30;
  const tcash = 3;
  const mats: string[] = [];
  for (let i = 0; i < 2; i++) {
    const matId = TRAIN_MATERIAL_POOL[Math.floor(rng() * TRAIN_MATERIAL_POOL.length)];
    state.inventory[matId] = (state.inventory[matId] || 0) + 1;
    mats.push(ITEMS[matId].icon);
  }

  state.coins += coins;
  state.tcash += tcash;
  state.ship.status = 'sailing';
  state.ship.returnAt = now + 180_000;
  state.ship.tripsCompleted += 1;
  addEventStars(state, 25);

  return {
    ok: true,
    rewardSummary: `🚢 Loď vyplula! +${coins} 🪙 +${tcash} 💵 ${mats.join(' ')} +25 ⭐`,
  };
}

export function speedUpShip(state: TownshipState, now = Date.now(), rng = Math.random): ActionResult {
  ensureTownshipDefaults(state, now);
  if (state.ship.status !== 'sailing') return { ok: false, message: 'Loď je už v přístavu.' };
  if (state.tcash < 2) return { ok: false, message: 'Potřebuješ 2 💵.' };
  state.tcash -= 2;
  state.ship.status = 'docked';
  state.ship.returnAt = null;
  state.ship.crates = generateShipCrates(state.level, rng, state);
  return { ok: true, rewardSummary: '🚢 Loď připlula!' };
}
