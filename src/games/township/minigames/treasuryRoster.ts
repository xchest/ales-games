import type { MonkeyKind } from './TowerDefenseEngine';

export const RAIDER_ART = {
  chimp: { name: 'Lupiči', skins: ['hide-raider', 'basket-raider', 'flint-raider'], size: 10.7 },
  runner: { name: 'Běžci', skins: ['sash-runner', 'feather-runner', 'trail-runner'], size: 11 },
  gorilla: { name: 'Siláci', skins: ['bear-brute', 'bison-brute'], size: 13.4 },
  swarm: { name: 'Houf', skins: ['ochre-swarmer', 'braid-swarmer'], size: 9.2 },
  shield: { name: 'Štítonoši', skins: ['hide-shield'], size: 11.6 },
  chief: { name: 'Náčelník', skins: ['tusk-chief'], size: 14.5 },
} as const satisfies Record<MonkeyKind, { name: string; skins: readonly string[]; size: number }>;
