import type { MonkeyKind, TdMonkey } from './TowerDefenseEngine';

export const RAIDER_ART = {
  chimp: { name: 'Lupiči', single: 'Lupič', skins: ['hide-raider', 'basket-raider', 'flint-raider'], size: 10.7 },
  runner: { name: 'Běžci', single: 'Běžec', skins: ['sash-runner', 'feather-runner', 'trail-runner'], size: 11 },
  gorilla: { name: 'Siláci', single: 'Silák', skins: ['bear-brute', 'bison-brute'], size: 13.4 },
  swarm: { name: 'Houf', single: 'Člen houfu', skins: ['ochre-swarmer', 'braid-swarmer'], size: 9.2 },
  shield: { name: 'Štítonoši', single: 'Štítonoš', skins: ['hide-shield'], size: 11.6 },
  chief: { name: 'Náčelník', single: 'Náčelník', skins: ['tusk-chief'], size: 14.5 },
} as const satisfies Record<MonkeyKind, { name: string; single: string; skins: readonly string[]; size: number }>;

export function raiderSkin(raider: Pick<TdMonkey, 'kind' | 'appearance'>) {
  const skins = RAIDER_ART[raider.kind].skins;
  return skins[(raider.appearance ?? 0) % skins.length];
}
