import type { MonkeyKind, TdMonkey } from './TowerDefenseEngine';

export const RAIDER_ART = {
  chimp: { name: 'Lupiči', single: 'Lupič', skins: ['hide-raider', 'basket-raider', 'flint-raider'], size: 6.4 },
  runner: { name: 'Běžci', single: 'Běžec', skins: ['sash-runner', 'feather-runner', 'trail-runner'], size: 6.5 },
  gorilla: { name: 'Siláci', single: 'Silák', skins: ['bear-brute', 'bison-brute'], size: 8 },
  swarm: { name: 'Houf', single: 'Člen houfu', skins: ['ochre-swarmer', 'braid-swarmer'], size: 5.65 },
  shield: { name: 'Štítonoši', single: 'Štítonoš', skins: ['hide-shield'], size: 7 },
  chief: { name: 'Náčelník', single: 'Náčelník', skins: ['tusk-chief'], size: 8.5 },
} as const satisfies Record<MonkeyKind, { name: string; single: string; skins: readonly string[]; size: number }>;

export function raiderSkin(raider: Pick<TdMonkey, 'kind' | 'appearance'>) {
  const skins = RAIDER_ART[raider.kind].skins;
  return skins[(raider.appearance ?? 0) % skins.length];
}

const paintedRaiders = new Set<string>(Object.values(RAIDER_ART).flatMap(role => [...role.skins]));
export function defenseAssetUrl(name: string) {
  const towerArt = name.startsWith('crew/') || name.endsWith('-camp');
  const revision = towerArt ? '?art=painted-clan3' : paintedRaiders.has(name) ? '?art=clan2' : '';
  return `./defense/${name}.webp${revision}`;
}
