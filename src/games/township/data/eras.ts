export type RoadStyle = 'trail' | 'clay' | 'stone' | 'cobble' | 'asphalt' | 'smart';

export interface EraDef {
  index: number;
  id: string;
  name: string;
  yearsLabel: string;
  monumentName: string;
  monumentIcon: string;
  monumentCostCoins: number;
  minLevel: number;
  roadStyle: RoadStyle;
  terrainTexture: 'savanna_tile.jpg' | 'grass_tile.jpg';
  groundTint: string;
  landTransportLabel: string;
  waterTransportLabel: string;
  unitName: string;
  enemyName: string;
  match3Icons: string[];
  spriteOverrides?: {
    cottage?: string;
    house?: string;
    tree?: string;
    monument?: string;
    barn?: string;
    bakery?: string;
    feed_mill?: string;
    helipad?: string;
    station?: string;
    train?: string;
    cowshed?: string;
    ship?: string;
    soldier?: string;
    enemy?: string;
  };
}

export const ERAS: EraDef[] = [
  {
    index: 0,
    id: 'africa',
    name: 'Pravěk: Afrika',
    yearsLabel: '10 000 př. n. l.',
    monumentName: 'Kmenový totem',
    monumentIcon: '🗿',
    monumentCostCoins: 90,
    minLevel: 1,
    roadStyle: 'trail',
    terrainTexture: 'savanna_tile.jpg',
    groundTint: 'rgba(234, 179, 8, 0.06)',
    landTransportLabel: 'Karavana nosičů',
    waterTransportLabel: 'Dlabaná kánoe',
    unitName: 'Lovci s oštěpy',
    enemyName: 'Divoké šelmy',
    match3Icons: ['🦴', '🔥', '🌾', '🥥', '🪵', '💎'],
    spriteOverrides: {
      cottage: 'africa_hut',
      house: 'africa_hut',
      tree: 'africa_baobab',
      monument: 'africa_totem',
      barn: 'africa_barn',
      bakery: 'africa_bakery',
      feed_mill: 'africa_mill',
      helipad: 'africa_courier',
      station: 'africa_caravan_post',
      train: 'africa_caravan',
      cowshed: 'africa_corral',
      ship: 'africa_canoe',
      soldier: 'africa_hunter',
      enemy: 'africa_beast',
    },
  },
  {
    index: 1,
    id: 'mesopotamia',
    name: 'Doba bronzová · Mezopotámie',
    yearsLabel: 'kolem 2 000 př. n. l.',
    monumentName: 'Velký zikkurat',
    monumentIcon: '🏛️',
    monumentCostCoins: 160,
    minLevel: 2,
    roadStyle: 'clay',
    terrainTexture: 'savanna_tile.jpg',
    groundTint: 'rgba(217, 119, 6, 0.08)',
    landTransportLabel: 'Oslí karavana',
    waterTransportLabel: 'Rákosový člun',
    unitName: 'Mezopotámský oddíl',
    enemyName: 'Nájezdníci z hor',
    match3Icons: ['🏺', '🌾', '🧱', '🍇', '🔥', '💎'],
    spriteOverrides: {
      cottage: 'meso_house',
      house: 'meso_house',
      tree: 'africa_baobab',
      monument: 'meso_ziggurat',
      barn: 'africa_barn',
      helipad: 'africa_courier',
      station: 'africa_caravan_post',
      train: 'africa_caravan',
      cowshed: 'africa_corral',
      ship: 'africa_canoe',
      soldier: 'africa_hunter',
      enemy: 'africa_beast',
    },
  },
  {
    index: 2,
    id: 'egypt',
    name: 'Starověký Egypt',
    yearsLabel: '2 500 př. n. l.',
    monumentName: 'Velká pyramida',
    monumentIcon: '🔺',
    monumentCostCoins: 240,
    minLevel: 3,
    roadStyle: 'clay',
    terrainTexture: 'savanna_tile.jpg',
    groundTint: 'rgba(250, 204, 21, 0.1)',
    landTransportLabel: 'Velbloudí karavana',
    waterTransportLabel: 'Nilská feluka',
    unitName: 'Válečné vozy',
    enemyName: 'Pouštní kmeny',
    match3Icons: ['🪲', '🌾', '🏺', '☀️', '🍞', '💎'],
    spriteOverrides: {
      cottage: 'meso_house',
      house: 'meso_house',
      monument: 'meso_ziggurat',
      barn: 'africa_barn',
      helipad: 'africa_courier',
      station: 'africa_caravan_post',
      train: 'africa_caravan',
      cowshed: 'africa_corral',
      ship: 'africa_canoe',
      soldier: 'africa_hunter',
      enemy: 'africa_beast',
    },
  },
  {
    index: 3,
    id: 'persia',
    name: 'Perská říše',
    yearsLabel: '550 př. n. l.',
    monumentName: 'Palác Persepolis',
    monumentIcon: '🏰',
    monumentCostCoins: 340,
    minLevel: 4,
    roadStyle: 'stone',
    terrainTexture: 'grass_tile.jpg',
    groundTint: 'rgba(245, 158, 11, 0.05)',
    landTransportLabel: 'Královští jezdci',
    waterTransportLabel: 'Obchodní loď',
    unitName: 'Nesmrtelní',
    enemyName: 'Stepní jezdci',
    match3Icons: ['🦁', '🍇', '🏺', '🥖', '🔥', '💎'],
    spriteOverrides: {
      cottage: 'meso_house',
      monument: 'meso_ziggurat',
    },
  },
  {
    index: 4,
    id: 'greece',
    name: 'Starověké Řecko',
    yearsLabel: '450 př. n. l.',
    monumentName: 'Parthenon',
    monumentIcon: '🏛️',
    monumentCostCoins: 460,
    minLevel: 5,
    roadStyle: 'stone',
    terrainTexture: 'grass_tile.jpg',
    groundTint: 'rgba(56, 189, 248, 0.04)',
    landTransportLabel: 'Koňské vozy',
    waterTransportLabel: 'Triéra',
    unitName: 'Hoplíti',
    enemyName: 'Korsáři',
    match3Icons: ['🫒', '🏺', '🍇', '🥖', '🛡️', '💎'],
  },
  {
    index: 5,
    id: 'rome',
    name: 'Vrcholný Řím',
    yearsLabel: '100 n. l.',
    monumentName: 'Koloseum',
    monumentIcon: '🏟️',
    monumentCostCoins: 600,
    minLevel: 6,
    roadStyle: 'cobble',
    terrainTexture: 'grass_tile.jpg',
    groundTint: 'rgba(0,0,0,0)',
    landTransportLabel: 'Římské vozy',
    waterTransportLabel: 'Římská galéra',
    unitName: 'Římské legie',
    enemyName: 'Germánští nájezdníci',
    match3Icons: ['🦅', '🍷', '🍞', '🛡️', '🌾', '💎'],
  },
  {
    index: 6,
    id: 'dark_ages',
    name: 'Pozdní Řím & Temný středověk',
    yearsLabel: '600 n. l.',
    monumentName: 'Kamenné hradiště',
    monumentIcon: '🏰',
    monumentCostCoins: 760,
    minLevel: 7,
    roadStyle: 'trail',
    terrainTexture: 'grass_tile.jpg',
    groundTint: 'rgba(15, 23, 42, 0.06)',
    landTransportLabel: 'Kryté vozy',
    waterTransportLabel: 'Drakkar',
    unitName: 'Těžká pěchota',
    enemyName: 'Vikingové',
    match3Icons: ['⚔️', '🍞', '🥛', '🪵', '🛡️', '💎'],
  },
  {
    index: 7,
    id: 'medieval',
    name: 'Vrcholný středověk',
    yearsLabel: '1300 n. l.',
    monumentName: 'Gotická katedrála',
    monumentIcon: '⛪',
    monumentCostCoins: 950,
    minLevel: 8,
    roadStyle: 'cobble',
    terrainTexture: 'grass_tile.jpg',
    groundTint: 'rgba(0,0,0,0)',
    landTransportLabel: 'Dostavníky',
    waterTransportLabel: 'Karavela',
    unitName: 'Rytíři a kušníci',
    enemyName: 'Obléhatelé',
    match3Icons: ['👑', '🍞', '🧀', '⚔️', '🍷', '💎'],
  },
  {
    index: 8,
    id: 'industrial',
    name: 'Průmyslová doba',
    yearsLabel: '1890 n. l.',
    monumentName: 'Hlavní nádraží',
    monumentIcon: '🚂',
    monumentCostCoins: 1200,
    minLevel: 9,
    roadStyle: 'asphalt',
    terrainTexture: 'grass_tile.jpg',
    groundTint: 'rgba(0,0,0,0)',
    landTransportLabel: 'Parní vlak',
    waterTransportLabel: 'Nákladní parník',
    unitName: 'Pěchota a děla',
    enemyName: 'Železná brigáda',
    match3Icons: ['🌾', '🍓', '🌽', '🥛', '🍞', '💎'],
  },
  {
    index: 9,
    id: 'postmodern',
    name: 'Moderní & Postmoderní doba',
    yearsLabel: '2026+',
    monumentName: 'Orbitální věž',
    monumentIcon: '🚀',
    monumentCostCoins: 1600,
    minLevel: 10,
    roadStyle: 'smart',
    terrainTexture: 'grass_tile.jpg',
    groundTint: 'rgba(14, 165, 233, 0.04)',
    landTransportLabel: 'Rychlovlak',
    waterTransportLabel: 'Kontejnerová loď',
    unitName: 'Moderní jednotky & drony',
    enemyName: 'Kybernetická vlna',
    match3Icons: ['🔋', '🛰️', '🍓', '🥛', '🍞', '💎'],
  },
];

export function getEra(eraIndex: number): EraDef {
  return ERAS[Math.max(0, Math.min(ERAS.length - 1, eraIndex))];
}

export function monumentStageCost(era: EraDef, completedStages: number): number {
  return Math.round(era.monumentCostCoins * (0.6 + completedStages * 0.4));
}
