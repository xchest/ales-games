import { getBarnUsed, getMilitaryPower } from './engine.ts';
import type { TownshipState } from './types';

const MINUTE = 60_000;
const RAID_INTERVAL = 8 * MINUTE;
const RAID_WARNING = 90_000;

export const CONTRACTS = [
  { id: 'hideout', name: 'Zlodějská skrýš', tier: 1, wages: 20, coins: 32, item: null, stock: 0,
    power: 0, enemy: 'Velitel lupičů', detail: 'Rozežeň zloděje, sniž jejich tlak a odsuň další nájezd.' },
  { id: 'quarry', name: 'Starý lom', tier: 2, wages: 32, coins: 46, item: 'slab', stock: 6,
    power: 0, enemy: 'Strážce lomu', detail: 'Přivez stavební desky. Vlevo číhá hlídka a vpravo je bedna s výzbrojí.' },
  { id: 'pass', name: 'Horský průsmyk', tier: 3, wages: 48, coins: 70, item: 'brick', stock: 10,
    power: 3, enemy: 'Strážce průsmyku', detail: 'Největší kořist chrání tři hlídky a strážce s rychlejším výpadem.' },
] as const;

export type Contract = typeof CONTRACTS[number];

export function contractCapacity(state: TownshipState, contract: Contract, power: number, survivors = 8 + power): number {
  return Math.max(0, Math.min(contract.stock, state.barnCapacity - getBarnUsed(state), Math.ceil(survivors / 2) + power));
}

export function dispatchContract(state: TownshipState, contract: Contract, now: number) {
  const power = getMilitaryPower(state);
  if (power < contract.power || state.coins < contract.wages) return;
  state.coins -= contract.wages;
  const raid = getRaidNotice(state, now);
  return { contract, power, raidAt: contract.id === 'hideout' && raid?.warning ? raid.dueAt : undefined };
}

export function finishContract(state: TownshipState, contract: Contract, power: number, survivors: number, now: number) {
  const cargo = contractCapacity(state, contract, power, survivors);
  if (contract.item && cargo > 0) {
    state.inventory[contract.item] = (state.inventory[contract.item] ?? 0) + cargo;
  }
  state.coins += contract.coins;
  if (contract.id === 'hideout' && state.bandits) {
    const saved = getRaidNotice(state, now);
    const delayedAt = Math.max(state.bandits.dueAt + 2 * MINUTE, now + 4 * MINUTE);
    state.bandits = {
      dueAt: Math.max(state.bandits.dueAt, Math.min(now + RAID_INTERVAL, delayedAt)),
      pressure: Math.max(1, state.bandits.pressure - 1),
      lastOutcome: { kind: 'hideout', coins: saved?.warning ? saved.loss : 0 },
    };
  }
  return cargo;
}

export function getRaidNotice(state: TownshipState, now: number) {
  const bandits = state.bandits;
  if (!bandits) return;
  const loss = Math.max(0, Math.min(Math.floor(state.coins * 0.15), 12 + 6 * bandits.pressure));
  return { ...bandits, loss, warning: now >= bandits.dueAt - RAID_WARNING };
}

export function tickBandits(state: TownshipState, now: number, heldRaid?: number): boolean {
  if (state.palisadeExpedition !== 3) return false;
  if (!state.bandits || !Number.isFinite(state.bandits.dueAt) || !Number.isFinite(state.bandits.pressure)) {
    state.bandits = { dueAt: now + 4 * MINUTE, pressure: 1 };
    return true;
  }
  const raid = getRaidNotice(state, now)!;
  if (now < raid.dueAt || heldRaid === raid.dueAt) return false;
  return loseRaid(state, raid.dueAt, now) !== undefined;
}

export function loseRaid(state: TownshipState, dueAt: number, now: number, atRisk?: number): number | undefined {
  const raid = getRaidNotice(state, now);
  if (raid?.dueAt !== dueAt || !raid.warning) return;
  const stolen = Math.min(state.coins, atRisk ?? raid.loss);
  state.coins -= stolen;
  state.bandits = {
    dueAt: now + RAID_INTERVAL,
    pressure: Math.min(3, raid.pressure + 1),
    lastOutcome: { kind: 'theft', coins: stolen },
  };
  return stolen;
}

export function coinsInBags(atRisk: number, bags: number, total: number): number {
  return Math.floor(atRisk * bags / total);
}

export function repelRaid(state: TownshipState, dueAt: number, now: number,
  result?: { atRisk: number; bags: number; total: number }): number | undefined {
  const raid = getRaidNotice(state, now);
  if (raid?.dueAt !== dueAt || !raid.warning) return;
  const stake = Math.min(state.coins, result?.atRisk ?? raid.loss);
  const saved = result ? coinsInBags(stake, result.bags, result.total) : stake;
  const stolen = stake - saved;
  state.coins -= stolen;
  state.bandits = {
    dueAt: now + RAID_INTERVAL,
    pressure: raid.pressure,
    lastOutcome: { kind: 'defense', coins: saved, lostCoins: stolen },
  };
  return saved;
}

export function claimDefensePracticeReward(state: TownshipState, rewards: { coins: number; challengePoints: number }): boolean {
  if (state.defensePracticeRewardClaimed) return false;
  state.defensePracticeRewardClaimed = true;
  state.coins += rewards.coins;
  state.challengePoints = Math.round(((state.challengePoints ?? 0) + rewards.challengePoints) * 100) / 100;
  return true;
}
