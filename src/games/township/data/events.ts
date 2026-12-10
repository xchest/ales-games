import type { TownshipState } from '../state/types.ts';

export interface MayorQuestDef {
  id: string;
  chapter: number;
  minEra?: number;
  action: 'harvest' | 'helipad' | 'match3' | 'train' | 'runner' | 'events' | 'ship';
  title: string;
  description: string;
  target: number;
  rewardCoins: number;
  rewardTcash: number;
  progress: (s: TownshipState) => number;
}

export const MAYOR_QUESTS: MayorQuestDef[] = [
  {
    id: 'q1_harvest',
    chapter: 1,
    action: 'harvest',
    title: 'První sklizeň',
    description: 'Skliď alespoň 3 políčka plodin.',
    target: 3,
    rewardCoins: 60,
    rewardTcash: 3,
    progress: (s) => s.stats.cropsHarvested,
  },
  {
    id: 'q2_heli',
    chapter: 1,
    action: 'helipad',
    title: 'První zásilka',
    description: 'Splň 1 zakázku vrtulníkem.',
    target: 1,
    rewardCoins: 80,
    rewardTcash: 3,
    progress: (s) => s.stats.ordersCompleted,
  },
  {
    id: 'q3_match3',
    chapter: 1,
    action: 'match3',
    title: 'Skládání kostiček',
    description: 'Dokonči jednu desku Kostiček. Započítají se i zásoby pro lovce.',
    target: 1,
    rewardCoins: 90,
    rewardTcash: 4,
    progress: (s) => s.match3Level > 1 || (s.palisadeExpedition ?? 0) >= 1 ? 1 : 0,
  },
  {
    id: 'q4_train',
    chapter: 2,
    minEra: 1,
    action: 'train',
    title: 'Železniční spojení',
    description: 'Vyprav 1 nákladní vlak.',
    target: 1,
    rewardCoins: 110,
    rewardTcash: 4,
    progress: (s) => s.stats.trainsSent,
  },
  {
    id: 'q5_runner',
    chapter: 2,
    action: 'runner',
    title: 'Obrana hranic',
    description: 'Dokonči první vlnu Vojáků nebo výpravu za dřevem na palisádu.',
    target: 1,
    rewardCoins: 120,
    rewardTcash: 4,
    progress: (s) => s.runnerStage > 1 || (s.palisadeExpedition ?? 0) >= 2 ? 1 : 0,
  },
  {
    id: 'q6_level3',
    chapter: 2,
    action: 'events',
    title: 'Rostoucí město',
    description: 'Dosáhni úrovně města 3.',
    target: 3,
    rewardCoins: 150,
    rewardTcash: 5,
    progress: (s) => s.level,
  },
  {
    id: 'q7_orders5',
    chapter: 3,
    action: 'helipad',
    title: 'Letecký most',
    description: 'Splň celkem 5 zakázek vrtulníkem.',
    target: 5,
    rewardCoins: 200,
    rewardTcash: 6,
    progress: (s) => s.stats.ordersCompleted,
  },
  {
    id: 'q8_match3_4',
    chapter: 3,
    action: 'match3',
    title: 'Mistr kostiček',
    description: 'Postup na úroveň 4 v Kostičkách.',
    target: 4,
    rewardCoins: 220,
    rewardTcash: 6,
    progress: (s) => s.match3Level,
  },
  {
    id: 'q9_runner_4',
    chapter: 3,
    action: 'runner',
    title: 'Velitel jednotky',
    description: 'Postup na vlnu 4 ve hře Vojáci & Brány.',
    target: 4,
    rewardCoins: 240,
    rewardTcash: 6,
    progress: (s) => s.runnerStage,
  },
  {
    id: 'q10_level5',
    chapter: 4,
    action: 'events',
    title: 'Metropole Alešov',
    description: 'Dosáhni úrovně města 5.',
    target: 5,
    rewardCoins: 350,
    rewardTcash: 10,
    progress: (s) => s.level,
  },
  {
    id: 'q11_ship1',
    chapter: 4,
    minEra: 1,
    action: 'ship',
    title: 'Námořní obchod',
    description: 'Vyprav 1 nákladní loď z přístavu.',
    target: 1,
    rewardCoins: 320,
    rewardTcash: 8,
    progress: (s) => s.ship?.tripsCompleted ?? 0,
  },
  {
    id: 'q12_harvest25',
    chapter: 4,
    action: 'harvest',
    title: 'Zlaté lány',
    description: 'Skliď celkem 25 políček plodin.',
    target: 25,
    rewardCoins: 380,
    rewardTcash: 8,
    progress: (s) => s.stats.cropsHarvested,
  },
  {
    id: 'q13_trains5',
    chapter: 5,
    action: 'train',
    title: 'Železniční magnát',
    description: 'Vyprav celkem 5 nákladních vlaků.',
    target: 5,
    rewardCoins: 450,
    rewardTcash: 10,
    progress: (s) => s.stats.trainsSent,
  },
  {
    id: 'q14_match3_7',
    chapter: 5,
    action: 'match3',
    title: 'Velmistr kostiček',
    description: 'Postup na úroveň 7 v Kostičkách.',
    target: 7,
    rewardCoins: 500,
    rewardTcash: 12,
    progress: (s) => s.match3Level,
  },
  {
    id: 'q15_runner_7',
    chapter: 6,
    action: 'runner',
    title: 'Generál hranic',
    description: 'Postup na vlnu 7 ve hře Vojáci & Brány.',
    target: 7,
    rewardCoins: 560,
    rewardTcash: 12,
    progress: (s) => s.runnerStage,
  },
  {
    id: 'q16_level8',
    chapter: 6,
    action: 'events',
    title: 'Království Alešov',
    description: 'Dosáhni úrovně města 8.',
    target: 8,
    rewardCoins: 800,
    rewardTcash: 20,
    progress: (s) => s.level,
  },
];

export interface WeeklyEventTheme {
  id: string;
  name: string;
  icon: string;
  description: string;
  milestones: { points: number; coins: number; tcash: number; material?: string }[];
}

export const WEEKLY_THEMES: WeeklyEventTheme[] = [
  {
    id: 'puzzle_week',
    name: 'Týden kostiček',
    icon: '🧩',
    description: 'Sbírej hvězdy za skládání kostiček, sklizeň a zakázky.',
    milestones: [
      { points: 30, coins: 80, tcash: 2 },
      { points: 80, coins: 150, tcash: 3, material: 'brick' },
      { points: 150, coins: 240, tcash: 5, material: 'nail' },
      { points: 250, coins: 380, tcash: 8, material: 'glass' },
      { points: 400, coins: 600, tcash: 12, material: 'hammer' },
    ],
  },
  {
    id: 'war_expedition',
    name: 'Vojenská expedice',
    icon: '⚔️',
    description: 'Sbírej hvězdy za probíhání bran a obranu ostrova.',
    milestones: [
      { points: 30, coins: 90, tcash: 2 },
      { points: 80, coins: 160, tcash: 3, material: 'slab' },
      { points: 150, coins: 260, tcash: 5, material: 'paint' },
      { points: 250, coins: 400, tcash: 8, material: 'brick' },
      { points: 400, coins: 650, tcash: 12, material: 'nail' },
    ],
  },
  {
    id: 'great_harvest',
    name: 'Velká sklizeň',
    icon: '🌾',
    description: 'Farmař, krm zvířata a zásobuj celé město.',
    milestones: [
      { points: 30, coins: 75, tcash: 2 },
      { points: 80, coins: 140, tcash: 3, material: 'glass' },
      { points: 150, coins: 230, tcash: 5, material: 'hammer' },
      { points: 250, coins: 360, tcash: 8, material: 'slab' },
      { points: 400, coins: 580, tcash: 12, material: 'paint' },
    ],
  },
  {
    id: 'train_regatta',
    name: 'Vlaková regata',
    icon: '🚂',
    description: 'Plň vagóny a posílej vrtulníky pro bonusové hvězdy.',
    milestones: [
      { points: 30, coins: 85, tcash: 2 },
      { points: 80, coins: 155, tcash: 3, material: 'nail' },
      { points: 150, coins: 250, tcash: 5, material: 'brick' },
      { points: 250, coins: 390, tcash: 8, material: 'glass' },
      { points: 400, coins: 620, tcash: 12, material: 'hammer' },
    ],
  },
];

export function getDayKey(now = Date.now()): string {
  const d = new Date(now);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getWeekKey(now = Date.now()): { weekKey: string; themeIndex: number } {
  const d = new Date(now);
  const start = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const diffDays = Math.floor((d.getTime() - start.getTime()) / 86400000);
  const weekNum = Math.floor(diffDays / 7) + 1;
  return {
    weekKey: `${d.getUTCFullYear()}-W${String(weekNum).padStart(2, '0')}`,
    themeIndex: weekNum % WEEKLY_THEMES.length,
  };
}
