export type TowerKind = 'sling' | 'ice' | 'cannon' | 'spear' | 'ember' | 'drum';
export type MonkeyKind = 'chimp' | 'runner' | 'gorilla' | 'swarm' | 'shield' | 'chief';

export interface TdPoint {
  x: number;
  y: number;
}

export interface TowerDef {
  kind: TowerKind;
  name: string;
  icon: string;
  cost: number;
  range: number;
  fireRate: number;
  damage: number;
  slowSec: number;
  aoeRadius: number;
}

export interface TowerSpecialization {
  id: string;
  name: string;
  description: string;
  cost: number;
}

export const TOWER_DEFS: Record<TowerKind, TowerDef> = {
  sling: {
    kind: 'sling',
    name: 'Prakovníci',
    icon: 'sling-camp',
    cost: 25,
    range: 23,
    fireRate: 0.7,
    damage: 16,
    slowSec: 0,
    aoeRadius: 0,
  },
  ice: {
    kind: 'ice',
    name: 'Lovci se sítí',
    icon: 'net-camp',
    cost: 40,
    range: 24,
    fireRate: 0.85,
    damage: 10,
    slowSec: 2.2,
    aoeRadius: 0,
  },
  cannon: {
    kind: 'cannon',
    name: 'Vrhači balvanů',
    icon: 'boulder-camp',
    cost: 60,
    range: 28,
    fireRate: 1.45,
    damage: 34,
    slowSec: 0,
    aoeRadius: 13,
  },
  spear: {
    kind: 'spear',
    name: 'Oštěpaři',
    icon: 'spear-camp',
    cost: 50,
    range: 34,
    fireRate: 1.25,
    damage: 38,
    slowSec: 0,
    aoeRadius: 0,
  },
  ember: {
    kind: 'ember',
    name: 'Strážci ohně',
    icon: 'ember-camp',
    cost: 45,
    range: 23,
    fireRate: 1.05,
    damage: 5,
    slowSec: 0,
    aoeRadius: 7,
  },
  drum: {
    kind: 'drum',
    name: 'Bubeníci',
    icon: 'drum-camp',
    cost: 45,
    range: 32,
    fireRate: 0,
    damage: 0,
    slowSec: 0,
    aoeRadius: 0,
  },
};

export const TOWER_SPECIALIZATIONS: Record<TowerKind, readonly [TowerSpecialization, TowerSpecialization]> = {
  sling: [
    { id: 'quick-cord', name: 'Krátká šňůra', description: 'Prakovníci střílí o 35 % rychleji.', cost: 42 },
    { id: 'heavy-stones', name: 'Těžké kameny', description: 'O 45 % větší zásah, ale pomalejší střelba.', cost: 45 },
  ],
  ice: [
    { id: 'wide-net', name: 'Široká síť', description: 'Síť zachytí i nájezdníky kolem cíle.', cost: 42 },
    { id: 'tight-knots', name: 'Pevné uzly', description: 'Zpomalení vydrží o 70 % déle.', cost: 38 },
  ],
  cannon: [
    { id: 'shield-breaker', name: 'Drtič štítů', description: 'O 60 % silnější proti těžkým nájezdníkům.', cost: 52 },
    { id: 'stone-rain', name: 'Kamenný déšť', description: 'Větší plocha zásahu za cenu menší síly.', cost: 50 },
  ],
  spear: [
    { id: 'bone-tips', name: 'Kostěné hroty', description: 'O 60 % silnější proti těžkým nájezdníkům.', cost: 45 },
    { id: 'hunter-sight', name: 'Lovecký rozhled', description: 'Delší dostřel a silnější zásah označeného nosiče.', cost: 48 },
  ],
  ember: [
    { id: 'hot-coals', name: 'Žhavé uhlíky', description: 'Oheň hoří déle a působí větší škodu.', cost: 40 },
    { id: 'choking-smoke', name: 'Dusivý kouř', description: 'Zásah kouřem zpomalí nájezdníky na 1,35 s.', cost: 42 },
  ],
  drum: [
    { id: 'war-rhythm', name: 'Válečný rytmus', description: 'Blízké věže střílí o 45 % rychleji.', cost: 40 },
    { id: 'far-echo', name: 'Daleká ozvěna', description: 'Povzbuzení dosáhne o 10 kroků dál.', cost: 38 },
  ],
};

const SHORT_TOWERS: readonly TowerKind[] = ['sling', 'ice', 'cannon'];
const LONG_TOWERS: readonly TowerKind[] = [...SHORT_TOWERS, 'spear', 'ember', 'drum'];

export const TD_PATH: TdPoint[] = [
  { x: 6, y: 18 },
  { x: 84, y: 18 },
  { x: 84, y: 50 },
  { x: 18, y: 50 },
  { x: 18, y: 82 },
  { x: 88, y: 82 },
];

export const TOWER_PADS: Array<{ id: number; x: number; y: number }> = [
  { id: 0, x: 28, y: 34 },
  { id: 1, x: 60, y: 34 },
  { id: 2, x: 68, y: 65 },
  { id: 3, x: 38, y: 65 },
  { id: 4, x: 46, y: 10 },
  { id: 5, x: 93, y: 34 },
  { id: 6, x: 8, y: 66 },
  { id: 7, x: 56, y: 90 },
];

export interface PlacedTower {
  padId: number;
  kind: TowerKind;
  level: number;
  cooldown: number;
  specialization?: string;
}

export interface TdMonkey {
  id: number;
  kind: MonkeyKind;
  appearance?: number;
  hp: number;
  maxHp: number;
  speed: number;
  x: number;
  y: number;
  segIdx: number;
  carryingGold: boolean;
  slowTimer: number;
  rewardGold: number;
  burnTimer?: number;
  burnDps?: number;
}

export interface TdProjectile {
  id: number;
  sourcePadId: number;
  sourceKind: TowerKind;
  targetId: number;
  launchTargetX: number;
  launchTargetY: number;
  flightTime: number;
  elapsed: number;
  phase: 'flying' | 'impact';
  impactAge: number;
  impactDuration: number;
  impactTargets: Array<Pick<TdMonkey, 'id' | 'kind' | 'appearance' | 'x' | 'y' | 'carryingGold' | 'segIdx'> & {
    defeated: boolean;
  }>;
  impactX?: number;
  impactY?: number;
  ttl: number;
  primaryDamage: number;
  splashDamage: number;
  aoeRadius: number;
  towerSnapshot: PlacedTower;
}

export type TdPopup = TdPoint & { ttl: number } & ({ text: string } | { thief: MonkeyKind });

export interface TdState {
  phase: 'playing' | 'won' | 'lost';
  wave: number;
  maxWaves: number;
  gold: number;
  vaultBags: number;
  maxVaultBags: number;
  towers: PlacedTower[];
  monkeys: TdMonkey[];
  projectiles: TdProjectile[];
  popups: TdPopup[];
  spawnQueue: MonkeyKind[];
  spawnTimer: number;
  wavePause: number;
  nextId: number;
  nextProjectileId: number;
  spawnedByKind: Partial<Record<MonkeyKind, number>>;
  monkeysDefeated: number;
  bagsSaved: number;
  lastEscapedCarrier: Pick<TdMonkey, 'kind' | 'appearance'> | null;
  markedId: number | null;
  markUsed: boolean;
  rescueLesson: boolean;
  awaitingNextWave: boolean;
}

export const LONG_DEFENSE_WAVES = 20;

export function towerKindsFor(state: TdState): readonly TowerKind[] {
  return state.maxWaves === LONG_DEFENSE_WAVES ? LONG_TOWERS : SHORT_TOWERS;
}

export function towerRange(tower: PlacedTower): number {
  const extra = tower.specialization === 'hunter-sight' ? 8
    : tower.specialization === 'far-echo' ? 10 : 0;
  return TOWER_DEFS[tower.kind].range + (tower.level - 1) * 3 + extra;
}

export function lastBagCarrier(state: TdState): TdMonkey | undefined {
  if (state.vaultBags !== 0 || state.phase !== 'playing') return;
  let carrier: TdMonkey | undefined;
  for (const raider of state.monkeys) {
    if (!raider.carryingGold) continue;
    if (carrier) return;
    carrier = raider;
  }
  return carrier;
}

const WAVES: { hint: string; spacing: number; enemies: MonkeyKind[] }[] = [
  { hint: 'Modré šerpy mají běžci. Síť je zdrží v dostřelu prakovníků.', spacing: 0.78,
    enemies: ['chimp', 'swarm', 'chimp', 'runner', 'swarm', 'chimp', 'runner', 'swarm', 'chimp', 'runner'] },
  { hint: 'Kožené štíty tlumí zásahy prakem. Proti štítonošům pošli vrhače balvanů.', spacing: 0.8,
    enemies: ['swarm', 'chimp', 'runner', 'shield', 'swarm', 'runner', 'chimp', 'swarm', 'shield', 'gorilla', 'swarm', 'chimp'] },
  { hint: 'Přibíhá houf v červené okrové barvě. Balvan zasáhne několik nájezdníků najednou.', spacing: 0.37,
    enemies: ['swarm', 'swarm', 'chimp', 'swarm', 'gorilla', 'swarm', 'swarm', 'chimp', 'swarm',
      'swarm', 'shield', 'swarm', 'chimp', 'swarm', 'swarm', 'gorilla'] },
  { hint: 'S běžci přichází náčelník v bílé kožešině. Ze sítí se vyprostí rychleji. Hlídej i zpáteční cestu.', spacing: 0.47,
    enemies: [
      'runner', 'runner', 'runner', 'gorilla',
      'runner', 'runner', 'runner', 'gorilla',
      'runner', 'runner', 'runner', 'gorilla',
      'runner', 'runner', 'gorilla', 'runner', 'runner', 'chief', 'runner', 'runner',
    ] },
  { hint: 'Pátá vlna střídá běžce se štítonoši. Síť drží běžce, balvan rozbíjí štíty.', spacing: 0.68,
    enemies: ['runner', 'shield', 'chimp', 'runner', 'shield', 'swarm', 'chimp', 'gorilla', 'runner', 'shield', 'swarm', 'chimp'] },
  { hint: 'Siláci jdou v rozestupech. Vylepši věž, která zasahuje dvě části stezky.', spacing: 0.9,
    enemies: ['gorilla', 'chimp', 'shield', 'gorilla', 'runner', 'chimp', 'gorilla', 'shield', 'runner', 'chimp', 'chief'] },
  { hint: 'Hustý houf potřebuje zásah balvanem. Síť ho udrží pohromadě.', spacing: 0.3,
    enemies: ['swarm', 'swarm', 'swarm', 'chimp', 'swarm', 'runner', 'swarm', 'swarm', 'shield', 'swarm',
      'swarm', 'chimp', 'swarm', 'gorilla', 'swarm', 'swarm', 'runner', 'swarm'] },
  { hint: 'Dvě skupiny běžců kryjí štítonoši. Hlídej začátek i návrat od pokladnice.', spacing: 0.45,
    enemies: ['runner', 'runner', 'shield', 'runner', 'runner', 'gorilla', 'shield', 'runner', 'runner', 'chief',
      'shield', 'runner', 'runner', 'gorilla'] },
  { hint: 'Devátá vlna zkouší všechny druhy obrany. Doplň chybějící typ věže.', spacing: 0.56,
    enemies: ['chimp', 'runner', 'swarm', 'shield', 'gorilla', 'runner', 'swarm', 'chimp', 'shield', 'runner',
      'chief', 'swarm', 'gorilla', 'runner', 'chimp'] },
  { hint: 'Náčelníci vedou dvojice siláků. Soustřeď palbu v zatáčkách.', spacing: 0.82,
    enemies: ['chief', 'gorilla', 'gorilla', 'shield', 'chimp', 'chief', 'gorilla', 'gorilla', 'shield', 'runner', 'chief'] },
  { hint: 'Rychlý nápor přichází po malých skupinách. Síť nesmí zůstat bez podpory.', spacing: 0.38,
    enemies: ['runner', 'swarm', 'runner', 'chimp', 'runner', 'swarm', 'shield', 'runner', 'chimp', 'runner',
      'swarm', 'gorilla', 'runner', 'shield', 'runner', 'swarm', 'runner'] },
  { hint: 'Štítová hradba tlumí praky. Balvany teď rozhodují.', spacing: 0.62,
    enemies: ['shield', 'shield', 'chimp', 'shield', 'gorilla', 'shield', 'runner', 'shield', 'chief', 'shield',
      'gorilla', 'shield', 'chimp', 'shield'] },
  { hint: 'Houf vyráží téměř bez rozestupů. Zpomal ho před společným zásahem.', spacing: 0.25,
    enemies: ['swarm', 'swarm', 'runner', 'swarm', 'swarm', 'chimp', 'swarm', 'swarm', 'shield', 'swarm',
      'swarm', 'gorilla', 'swarm', 'runner', 'swarm', 'swarm', 'chief', 'swarm', 'swarm', 'swarm'] },
  { hint: 'Tři náčelníci vedou smíšený oddíl. Vylepši hlavní palebná stanoviště na třetí úroveň.', spacing: 0.62,
    enemies: ['chief', 'runner', 'shield', 'gorilla', 'chimp', 'swarm', 'chief', 'runner', 'shield', 'gorilla',
      'chimp', 'swarm', 'chief', 'runner', 'shield', 'gorilla'] },
  { hint: 'Běžci útočí ve dvou dlouhých proudech. Pokryj obě rovné části stezky.', spacing: 0.31,
    enemies: ['runner', 'runner', 'runner', 'runner', 'shield', 'runner', 'runner', 'runner', 'gorilla', 'runner',
      'runner', 'runner', 'chief', 'runner', 'runner', 'runner', 'shield', 'runner', 'runner', 'runner'] },
  { hint: 'Střídají se siláci a štítonoši. Síť jim vezme čas, balvany sílu.', spacing: 0.78,
    enemies: ['gorilla', 'shield', 'gorilla', 'shield', 'chief', 'gorilla', 'shield', 'gorilla', 'shield', 'chief',
      'gorilla', 'shield', 'runner', 'gorilla'] },
  { hint: 'Sedmnáctá vlna kombinuje rychlost a počet. Každé nepokryté místo je slabina.', spacing: 0.34,
    enemies: ['swarm', 'runner', 'swarm', 'chimp', 'runner', 'shield', 'swarm', 'runner', 'gorilla', 'swarm',
      'runner', 'chief', 'swarm', 'shield', 'runner', 'swarm', 'gorilla', 'runner', 'swarm', 'chimp'] },
  { hint: 'Náčelníci přicházejí za štítovou hradbou. Označ nosiče posledního vaku.', spacing: 0.58,
    enemies: ['shield', 'shield', 'chief', 'gorilla', 'shield', 'chief', 'runner', 'shield', 'gorilla', 'chief',
      'shield', 'runner', 'chief', 'gorilla', 'shield', 'chief'] },
  { hint: 'Předposlední vlna je dlouhá a pestrá. Rozhodne úplné pokrytí stezky.', spacing: 0.39,
    enemies: ['runner', 'swarm', 'shield', 'chimp', 'gorilla', 'runner', 'swarm', 'chief', 'shield', 'runner',
      'gorilla', 'swarm', 'chimp', 'runner', 'shield', 'chief', 'swarm', 'gorilla', 'runner', 'shield',
      'swarm', 'runner'] },
  { hint: 'Poslední nápor vede rada náčelníků. Využij všechna vylepšená stanoviště.', spacing: 0.43,
    enemies: ['chief', 'runner', 'shield', 'gorilla', 'swarm', 'runner', 'chief', 'shield', 'gorilla', 'runner',
      'swarm', 'chief', 'shield', 'runner', 'gorilla', 'chief', 'swarm', 'runner', 'shield', 'gorilla',
      'chief', 'runner', 'shield', 'chief'] },
];

export function tdWave(wave: number) {
  return WAVES[Math.min(wave, WAVES.length) - 1];
}

export function createTdState(maxWaves = 4): TdState {
  return {
    phase: 'playing',
    wave: 1,
    maxWaves,
    gold: 75,
    vaultBags: 6,
    maxVaultBags: 6,
    towers: [],
    monkeys: [],
    projectiles: [],
    popups: [],
    spawnQueue: [...tdWave(1).enemies],
    spawnTimer: 0.6,
    wavePause: 0,
    nextId: 1,
    nextProjectileId: 1,
    spawnedByKind: {},
    monkeysDefeated: 0,
    bagsSaved: 0,
    lastEscapedCarrier: null,
    markedId: null,
    markUsed: false,
    rescueLesson: false,
    awaitingNextWave: false,
  };
}

export function startNextTdWave(state: TdState): boolean {
  if (state.phase !== 'playing' || !state.awaitingNextWave || state.wave >= state.maxWaves) return false;
  state.wave++;
  state.spawnQueue = [...tdWave(state.wave).enemies];
  state.spawnTimer = 0.4;
  state.markedId = null;
  state.markUsed = false;
  state.awaitingNextWave = false;
  return true;
}

// A short, separate encounter uses the same theft, targeting and return as a raid.
export function createRescueLesson(): TdState {
  const state = createTdState(1);
  state.rescueLesson = true;
  state.spawnQueue = [];
  state.towers.push({ padId: 2, kind: 'sling', level: 1, cooldown: 0 });
  spawnMonkey(state, 'runner');
  Object.assign(state.monkeys[0], { x: 70, y: 82, segIdx: TD_PATH.length - 1, hp: 32, maxHp: 32, speed: 12, rewardGold: 0 });
  return state;
}

export function markCarrier(state: TdState, id: number): boolean {
  if (state.phase !== 'playing' || state.markUsed ||
      !state.monkeys.some(m => m.id === id && m.carryingGold && m.hp > 0)) return false;
  state.markedId = id;
  state.markUsed = true;
  return true;
}

export function placeTower(state: TdState, padId: number, kind: TowerKind): boolean {
  if (state.phase !== 'playing') return false;
  if (padId < 0 || padId >= TOWER_PADS.length) return false;
  if (state.towers.some((t) => t.padId === padId)) return false;
  if (!towerKindsFor(state).includes(kind)) return false;
  const def = TOWER_DEFS[kind];
  if (state.gold < def.cost) return false;
  state.gold -= def.cost;
  state.towers.push({ padId, kind, level: 1, cooldown: 0 });
  return true;
}

export function upgradeTower(state: TdState, padId: number): boolean {
  if (state.phase !== 'playing') return false;
  const tower = state.towers.find((t) => t.padId === padId);
  if (!tower || tower.level >= 3) return false;
  const upgCost = Math.round(TOWER_DEFS[tower.kind].cost * 0.85 * tower.level);
  if (state.gold < upgCost) return false;
  state.gold -= upgCost;
  tower.level++;
  return true;
}

export function specializeTower(state: TdState, padId: number, id: string): boolean {
  if (state.phase !== 'playing' || state.maxWaves !== LONG_DEFENSE_WAVES) return false;
  const tower = state.towers.find(t => t.padId === padId);
  if (!tower || tower.level < 2 || tower.specialization) return false;
  const option = TOWER_SPECIALIZATIONS[tower.kind].find(item => item.id === id);
  if (!option || state.gold < option.cost) return false;
  state.gold -= option.cost;
  tower.specialization = option.id;
  return true;
}

const RAIDERS: Record<MonkeyKind, { hp: number; speed: number; reward: number }> = {
  chimp: { hp: 48, speed: 16, reward: 12 },
  runner: { hp: 34, speed: 24, reward: 10 },
  gorilla: { hp: 110, speed: 12, reward: 22 },
  swarm: { hp: 12, speed: 19, reward: 3 },
  shield: { hp: 52, speed: 14, reward: 14 },
  chief: { hp: 110, speed: 12, reward: 28 },
};

function spawnMonkey(state: TdState, kind: MonkeyKind): void {
  const start = TD_PATH[0];
  const cfg = RAIDERS[kind];
  // Dlouhá obrana rozprostírá rozhodování o stavbě přes větší část tažení.
  // Číslo uložené u nájezdníka je zároveň skutečná i zobrazená odměna.
  const rewardGold = state.maxWaves === LONG_DEFENSE_WAVES
    ? Math.max(1, Math.round(cfg.reward * 0.4))
    : cfg.reward;
  const fastRunner = kind === 'runner' && state.wave >= 3;
  const appearance = state.spawnedByKind[kind] ?? 0;
  state.spawnedByKind[kind] = appearance + 1;
  const waveMult = 1 + (state.wave - 1) * 0.22 + Math.max(0, state.wave - 2) * 0.10;
  const hp = Math.round((fastRunner ? 38 : cfg.hp) * waveMult);
  state.monkeys.push({
    id: state.nextId++,
    kind,
    appearance,
    hp,
    maxHp: hp,
    speed: fastRunner ? 30 : cfg.speed,
    x: start.x,
    y: start.y,
    segIdx: 1,
    carryingGold: false,
    slowTimer: 0,
    rewardGold,
  });
}

const HEAVY_RAIDERS: readonly MonkeyKind[] = ['shield', 'gorilla', 'chief'];

function damageMonkey(m: TdMonkey, dmg: number, tower: PlacedTower): void {
  const def = TOWER_DEFS[tower.kind];
  let finalDamage = m.kind === 'shield' && tower.kind === 'sling' ? Math.ceil(dmg * 0.6) : dmg;
  if (HEAVY_RAIDERS.includes(m.kind)) {
    if (tower.kind === 'spear') finalDamage = Math.round(finalDamage * 1.45);
    if (tower.specialization === 'bone-tips' || tower.specialization === 'shield-breaker') {
      finalDamage = Math.round(finalDamage * 1.6);
    }
  }
  m.hp -= finalDamage;
  let slowSec = m.kind === 'chief' ? def.slowSec / 2 : def.slowSec;
  if (tower.specialization === 'tight-knots') slowSec *= 1.7;
  if (slowSec > 0) m.slowTimer = Math.max(m.slowTimer, slowSec);
  if (tower.kind === 'ember') {
    const strong = tower.specialization === 'hot-coals';
    m.burnTimer = Math.max(m.burnTimer ?? 0, strong ? 4.5 : 2.8);
    m.burnDps = Math.max(m.burnDps ?? 0, (strong ? 18 : 12) * (1 + (tower.level - 1) * 0.25));
    if (tower.specialization === 'choking-smoke') m.slowTimer = Math.max(m.slowTimer, 1.35);
  }
}

export const TD_PROJECTILE_FLIGHT_TIME = 0.18;
export const TD_PROJECTILE_IMPACT_DURATION = 0.26;
const SHORT_DEFENSE_SPAWN_SPACING_MULTIPLIER = 1.03;

function resolveProjectile(state: TdState, projectile: TdProjectile, target: TdMonkey): void {
  projectile.phase = 'impact';
  projectile.impactAge = 0;
  projectile.ttl = projectile.impactDuration;
  projectile.impactX = target.x;
  projectile.impactY = target.y;

  if (projectile.aoeRadius > 0) {
    for (const raider of state.monkeys) {
      if (raider.id !== target.id && raider.hp <= 0) continue;
      if (Math.hypot(raider.x - target.x, raider.y - target.y) > projectile.aoeRadius) continue;
      damageMonkey(
        raider,
        raider.id === target.id ? projectile.primaryDamage : projectile.splashDamage,
        projectile.towerSnapshot,
      );
      projectile.impactTargets.push({
        id: raider.id, kind: raider.kind, appearance: raider.appearance,
        x: raider.x, y: raider.y, carryingGold: raider.carryingGold, segIdx: raider.segIdx,
        defeated: raider.hp <= 0,
      });
    }
  } else {
    damageMonkey(target, projectile.primaryDamage, projectile.towerSnapshot);
    projectile.impactTargets.push({
      id: target.id, kind: target.kind, appearance: target.appearance,
      x: target.x, y: target.y, carryingGold: target.carryingGold, segIdx: target.segIdx,
      defeated: target.hp <= 0,
    });
  }
}

export function tickTd(state: TdState, dt: number): void {
  const clampedDt = Math.min(Math.max(dt, 0), 0.05);
  const dueProjectiles: TdProjectile[] = [];

  state.projectiles = state.projectiles.filter((projectile) => {
    if (projectile.phase === 'flying') {
      const liveTarget = state.monkeys.find(m => m.id === projectile.targetId);
      if (!liveTarget || liveTarget.hp <= 0) return false;
      projectile.elapsed += clampedDt;
      if (projectile.elapsed >= projectile.flightTime) dueProjectiles.push(projectile);
      return projectile.ttl > 0;
    }
    projectile.impactAge += clampedDt;
    projectile.ttl -= clampedDt;
    return projectile.ttl > 0;
  });
  // Keep the final impact visible after a kill clears a wave or ends the game.
  if (state.phase !== 'playing' || state.awaitingNextWave) return;
  state.popups = state.popups.filter((p) => {
    p.y -= clampedDt * 8;
    p.ttl -= clampedDt;
    return p.ttl > 0;
  });

  if (state.wavePause > 0) {
    state.wavePause -= clampedDt;
    if (state.wavePause <= 0) {
      state.wave++;
      state.spawnQueue = [...tdWave(state.wave).enemies];
      state.markedId = null;
      state.markUsed = false;
      state.spawnTimer = 0.4;
    }
  } else if (state.spawnQueue.length > 0) {
    state.spawnTimer -= clampedDt;
    if (state.spawnTimer <= 0) {
      const next = state.spawnQueue.shift()!;
      spawnMonkey(state, next);
      state.spawnTimer = tdWave(state.wave).spacing
        * (state.maxWaves === LONG_DEFENSE_WAVES ? 1 : SHORT_DEFENSE_SPAWN_SPACING_MULTIPLIER);
    }
  }

  const marked = state.monkeys.find(m => m.id === state.markedId);
  for (const m of state.monkeys) {
    if ((m.burnTimer ?? 0) <= 0) continue;
    m.hp -= (m.burnDps ?? 0) * clampedDt;
    m.burnTimer = Math.max(0, m.burnTimer! - clampedDt);
    if (m.burnTimer === 0) m.burnDps = 0;
  }
  for (const projectile of dueProjectiles) {
    const liveTarget = state.monkeys.find(m => m.id === projectile.targetId && m.hp > 0);
    if (liveTarget) resolveProjectile(state, projectile, liveTarget);
    else projectile.ttl = 0;
  }
  state.projectiles = state.projectiles.filter(projectile => projectile.ttl > 0);
  for (const t of state.towers) {
    if (state.rescueLesson && !state.markUsed) continue;
    const pad = TOWER_PADS[t.padId];
    const def = TOWER_DEFS[t.kind];
    if (t.kind === 'drum') continue;
    let drumBoost = 1;
    for (const drum of state.towers) {
      if (drum.kind !== 'drum') continue;
      const drumPad = TOWER_PADS[drum.padId];
      if (Math.hypot(drumPad.x - pad.x, drumPad.y - pad.y) <= towerRange(drum)) {
        drumBoost = Math.max(drumBoost, drum.specialization === 'war-rhythm' ? 1.45 : 1.25);
      }
    }
    t.cooldown -= clampedDt * drumBoost;
    if (t.cooldown > 0) continue;

    const range = towerRange(t);
    const inRange = (m: TdMonkey) => m.hp > 0 && Math.hypot(m.x - pad.x, m.y - pad.y) <= range;
    const target = marked && inRange(marked) ? marked : state.monkeys.find(inRange);
    if (!target) continue;

    const fireRateMult = t.specialization === 'quick-cord' ? 1 / 1.35
      : t.specialization === 'heavy-stones' ? 1.2 : 1;
    t.cooldown = def.fireRate * fireRateMult / (1 + (t.level - 1) * 0.18);
    const damageMult = t.specialization === 'heavy-stones' ? 1.45
      : t.specialization === 'stone-rain' ? 0.85 : 1;
    const dmg = Math.round(def.damage * damageMult * (1 + (t.level - 1) * 0.45));
    const markedMult = t.specialization === 'hunter-sight' ? 2 : 1.5;
    const aimedDamage = target === marked ? Math.round(dmg * markedMult) : dmg;
    const aoeRadius = t.specialization === 'wide-net' ? 8
      : t.specialization === 'stone-rain' ? def.aoeRadius + 7 : def.aoeRadius;
    state.projectiles.push({
      id: state.nextProjectileId++,
      sourcePadId: t.padId,
      sourceKind: t.kind,
      targetId: target.id,
      launchTargetX: target.x,
      launchTargetY: target.y,
      flightTime: TD_PROJECTILE_FLIGHT_TIME,
      elapsed: 0,
      phase: 'flying',
      impactAge: 0,
      impactDuration: TD_PROJECTILE_IMPACT_DURATION,
      impactTargets: [],
      ttl: TD_PROJECTILE_FLIGHT_TIME,
      primaryDamage: aimedDamage,
      splashDamage: dmg,
      aoeRadius,
      towerSnapshot: { ...t },
    });
  }

  const survivors: TdMonkey[] = [];
  for (const m of state.monkeys) {
    const hasIncomingAttack = state.projectiles.some(p => p.phase === 'flying' && p.targetId === m.id);
    if (m.hp <= 0) {
      if (hasIncomingAttack) {
        survivors.push(m);
        continue;
      }
      state.monkeysDefeated++;
      state.gold += m.rewardGold;
      if (m.carryingGold) {
        state.vaultBags = Math.min(state.maxVaultBags, state.vaultBags + 1);
        state.bagsSaved++;
        state.popups.push({ x: m.x, y: m.y, text: m.rewardGold ? `Vak zpět · +${m.rewardGold}` : 'Vak zpět!', ttl: 1.4 });
      } else {
        state.popups.push({ x: m.x, y: m.y, text: `+${m.rewardGold}`, ttl: 1.1 });
      }
      continue;
    }

    if (m.slowTimer > 0) m.slowTimer = Math.max(0, m.slowTimer - clampedDt);
    const curSpeed = m.slowTimer > 0 ? m.speed * 0.5 : m.speed;
    // Let a first-time player take as long as needed to aim at the retreating carrier.
    const waitingForMark = state.rescueLesson && !state.markUsed && m.carryingGold && m.x <= 77;
    let remaining = waitingForMark ? 0 : curSpeed * clampedDt;
    let escaped = false;

    while (remaining > 0) {
      const wp = TD_PATH[m.segIdx];
      if (!wp) break;
      const dx = wp.x - m.x;
      const dy = wp.y - m.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= remaining) {
        m.x = wp.x;
        m.y = wp.y;
        remaining -= dist;
        if (!m.carryingGold) {
          if (m.segIdx === TD_PATH.length - 1) {
            if (state.vaultBags > 0) {
              state.vaultBags--;
              m.carryingGold = true;
              m.segIdx = TD_PATH.length - 2;
              state.popups.push({ x: m.x - 8, y: m.y - 4, thief: m.kind, ttl: 1.4 });
            } else {
              escaped = true;
              break;
            }
          } else {
            m.segIdx++;
          }
        } else {
          if (m.segIdx === 0) {
            state.lastEscapedCarrier = { kind: m.kind, appearance: m.appearance };
            escaped = true;
            break;
          }
          m.segIdx--;
        }
      } else {
        m.x += (dx / dist) * remaining;
        m.y += (dy / dist) * remaining;
        remaining = 0;
      }
    }

    // A launched attack is tied to this raider, but it does not pin them at the
    // exit. If they reach safety first, the in-flight projectile is discarded on
    // the next tick instead of becoming a free out-of-range rescue.
    if (!escaped) survivors.push(m);
  }
  state.monkeys = survivors;

  if (state.vaultBags <= 0 && !state.monkeys.some((m) => m.carryingGold)) {
    state.phase = 'lost';
    return;
  }

  if (state.spawnQueue.length === 0 && state.monkeys.length === 0 && state.wavePause <= 0) {
    if (state.wave >= state.maxWaves) {
      state.phase = state.vaultBags > 0 ? 'won' : 'lost';
    } else if (state.maxWaves === LONG_DEFENSE_WAVES) {
      state.awaitingNextWave = true;
    } else {
      state.wavePause = 1.6;
    }
  }
}

export function computeTdRewards(state: TdState): { coins: number; challengePoints: number } {
  const coins = 80 + state.vaultBags * 35 + state.monkeysDefeated * 3;
  const challengePoints = state.vaultBags >= 5 ? 3 : state.vaultBags >= 3 ? 2 : 1;
  return { coins, challengePoints };
}
