export type EntityStatus = 'ok' | 'blocked';

export interface FieldEntityState {
  cropId: string | null;
  plantedAt: number | null;
  readyAt: number | null;
}

export interface FactoryJob {
  recipeId: string;
  startedAt: number;
  finishAt: number;
}

export interface FactoryEntityState {
  queue: FactoryJob[];
  finished: string[];
  maxSlots: number;
}

export interface AnimalPenSlot {
  state: 'hungry' | 'producing' | 'ready';
  readyAt: number | null;
}

export interface AnimalFarmEntityState {
  slots: AnimalPenSlot[];
}

export interface PlacedBuilding {
  uid: string;
  defId: string;
  x: number;
  y: number;
  field?: FieldEntityState;
  factory?: FactoryEntityState;
  animalFarm?: AnimalFarmEntityState;
}

export interface HelicopterOrder {
  id: string;
  customerName: string;
  customerAvatar: string;
  items: Record<string, number>;
  rewardCoins: number;
  rewardXp: number;
  cooldownUntil: number | null;
}

export interface TrainCrate {
  itemId: string;
  amount: number;
  filled: boolean;
}

export interface TrainState {
  status: 'arrived' | 'traveling';
  crates: TrainCrate[];
  returnAt: number | null;
  tripsCompleted: number;
}

export interface CargoShipState {
  status: 'docked' | 'sailing';
  crates: TrainCrate[];
  returnAt: number | null;
  tripsCompleted: number;
}

export interface ExpansionZone {
  id: string;
  label: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  costCoins: number;
  unlocked: boolean;
}

export interface DailyTask {
  id: string;
  kind: 'harvest' | 'match3' | 'runner' | 'order';
  label: string;
  target: number;
  progress: number;
  rewardCoins: number;
  rewardTcash: number;
  rewardStars: number;
  claimed: boolean;
}

export interface WeeklyEventState {
  weekKey: string;
  themeId: string;
  points: number;
  claimedTiers: number[];
}

export interface MarketOffer {
  id: string;
  itemId: string;
  amount: number;
  priceCoins: number;
  bought: boolean;
}

export interface TownshipState {
  palisadeExpedition?: 1 | 2 | 3;
  defenseLessonComplete?: boolean;
  defensePracticeRewardClaimed?: boolean;
  bandits?: {
    dueAt: number;
    pressure: number;
    lastOutcome?: { kind: 'theft' | 'defense' | 'hideout'; coins: number; lostCoins?: number };
  };
  version: number;
  mapVersion?: number;
  townName: string;
  level: number;
  xp: number;
  coins: number;
  tcash: number;
  barnCapacity: number;
  barnUpgradeLevel: number;
  inventory: Record<string, number>;
  buildings: PlacedBuilding[];
  orders: HelicopterOrder[];
  heliFlightUntil: number | null;
  train: TrainState;
  ship: CargoShipState;
  expansions: ExpansionZone[];
  lastBonusChestAt: number | null;
  lastFishingAt?: number;
  match3Level: number;
  match3Streak: number;
  runnerStage: number;
  eraIndex: number;
  monumentStage: number;
  clovers: number;
  challengePoints?: number;
  purchasedRunnerSoldiers?: number;
  factoryLevels: Record<string, number>;
  completedQuests: string[];
  dailyKey: string;
  dailyTasks: DailyTask[];
  weeklyEvent: WeeklyEventState;
  marketOffers: MarketOffer[];
  marketRefreshAt: number;
  stats: {
    cropsHarvested: number;
    ordersCompleted: number;
    trainsSent: number;
    match3Wins: number;
    runnerWins: number;
  };
}

export interface ActionResult {
  ok: boolean;
  message?: string;
  leveledUp?: number;
  rewardSummary?: string;
}
