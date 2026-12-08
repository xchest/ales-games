export type ItemCategory = 'crop' | 'animal' | 'product' | 'material' | 'tool';

export interface ItemDef {
  id: string;
  name: string;
  icon: string;
  category: ItemCategory;
  sellPrice: number;
  xpOnCollect: number;
  unlockLevel: number;
}

export interface CropDef {
  id: string;
  name: string;
  icon: string;
  growTimeSec: number;
  plantCost: number;
  harvestAmount: number;
  unlockLevel: number;
  color: string;
}

export interface RecipeDef {
  id: string;
  outputItem: string;
  outputAmount: number;
  factoryId: string;
  craftTimeSec: number;
  ingredients: Record<string, number>;
  unlockLevel: number;
}

export interface AnimalFarmDef {
  id: string;
  name: string;
  icon: string;
  feedItem: string;
  outputItem: string;
  outputAmount: number;
  cycleTimeSec: number;
  cost: number;
  unlockLevel: number;
  popRequired: number;
}

export type BuildingKind =
  | 'field'
  | 'barn'
  | 'helipad'
  | 'station'
  | 'factory'
  | 'animal_farm'
  | 'house'
  | 'community'
  | 'decor';

export interface BuildingDef {
  id: string;
  name: string;
  icon: string;
  kind: BuildingKind;
  costCoins: number;
  costMaterials?: Record<string, number>;
  popProvided?: number;
  popCapProvided?: number;
  popRequired?: number;
  unlockLevel: number;
  maxCount: number;
  removable: boolean;
  movable: boolean;
  description: string;
  color: string;
  accent: string;
}

export const ITEMS: Record<string, ItemDef> = {
  // Crops
  wheat: { id: 'wheat', name: 'Pšenice', icon: '🌾', category: 'crop', sellPrice: 3, xpOnCollect: 2, unlockLevel: 1 },
  corn: { id: 'corn', name: 'Kukuřice', icon: '🌽', category: 'crop', sellPrice: 6, xpOnCollect: 4, unlockLevel: 1 },
  carrot: { id: 'carrot', name: 'Mrkev', icon: '🥕', category: 'crop', sellPrice: 9, xpOnCollect: 6, unlockLevel: 2 },
  sugarcane: { id: 'sugarcane', name: 'Cukrová třtina', icon: '🎋', category: 'crop', sellPrice: 12, xpOnCollect: 8, unlockLevel: 3 },
  cotton: { id: 'cotton', name: 'Bavlna', icon: '☁️', category: 'crop', sellPrice: 16, xpOnCollect: 10, unlockLevel: 4 },
  strawberry: { id: 'strawberry', name: 'Jahody', icon: '🍓', category: 'crop', sellPrice: 22, xpOnCollect: 14, unlockLevel: 5 },
  tomato: { id: 'tomato', name: 'Rajčata', icon: '🍅', category: 'crop', sellPrice: 26, xpOnCollect: 16, unlockLevel: 5 },
  potato: { id: 'potato', name: 'Brambory', icon: '🥔', category: 'crop', sellPrice: 30, xpOnCollect: 18, unlockLevel: 6 },
  cacao: { id: 'cacao', name: 'Kakao', icon: '🫘', category: 'crop', sellPrice: 36, xpOnCollect: 22, unlockLevel: 7 },

  // Animal products
  milk: { id: 'milk', name: 'Mléko', icon: '🥛', category: 'animal', sellPrice: 14, xpOnCollect: 8, unlockLevel: 1 },
  egg: { id: 'egg', name: 'Vejce', icon: '🥚', category: 'animal', sellPrice: 12, xpOnCollect: 7, unlockLevel: 2 },
  wool: { id: 'wool', name: 'Vlna', icon: '🧶', category: 'animal', sellPrice: 18, xpOnCollect: 11, unlockLevel: 4 },
  honey: { id: 'honey', name: 'Med', icon: '🍯', category: 'animal', sellPrice: 28, xpOnCollect: 16, unlockLevel: 6 },

  // Feed Mill
  cow_feed: { id: 'cow_feed', name: 'Krmivo pro krávy', icon: '🐄', category: 'product', sellPrice: 6, xpOnCollect: 4, unlockLevel: 1 },
  chicken_feed: { id: 'chicken_feed', name: 'Krmivo pro slepice', icon: '🐔', category: 'product', sellPrice: 6, xpOnCollect: 4, unlockLevel: 2 },
  sheep_feed: { id: 'sheep_feed', name: 'Krmivo pro ovce', icon: '🐑', category: 'product', sellPrice: 8, xpOnCollect: 5, unlockLevel: 4 },
  bee_feed: { id: 'bee_feed', name: 'Nektar pro včely', icon: '🐝', category: 'product', sellPrice: 10, xpOnCollect: 6, unlockLevel: 6 },

  // Bakery
  bread: { id: 'bread', name: 'Chléb', icon: '🍞', category: 'product', sellPrice: 18, xpOnCollect: 10, unlockLevel: 1 },
  cookie: { id: 'cookie', name: 'Sušenky', icon: '🍪', category: 'product', sellPrice: 28, xpOnCollect: 15, unlockLevel: 2 },
  cake: { id: 'cake', name: 'Jahodový dort', icon: '🍰', category: 'product', sellPrice: 54, xpOnCollect: 26, unlockLevel: 5 },

  // Dairy
  cream: { id: 'cream', name: 'Smetana', icon: '🍨', category: 'product', sellPrice: 24, xpOnCollect: 13, unlockLevel: 2 },
  butter: { id: 'butter', name: 'Máslo', icon: '🧈', category: 'product', sellPrice: 32, xpOnCollect: 16, unlockLevel: 3 },
  cheese: { id: 'cheese', name: 'Sýr', icon: '🧀', category: 'product', sellPrice: 40, xpOnCollect: 20, unlockLevel: 4 },

  // Sugar Factory
  sugar: { id: 'sugar', name: 'Cukr', icon: '🧂', category: 'product', sellPrice: 20, xpOnCollect: 11, unlockLevel: 3 },
  syrup: { id: 'syrup', name: 'Sirup', icon: '🍯', category: 'product', sellPrice: 30, xpOnCollect: 15, unlockLevel: 4 },
  caramel: { id: 'caramel', name: 'Karamel', icon: '🍮', category: 'product', sellPrice: 44, xpOnCollect: 22, unlockLevel: 5 },

  // Textile
  fabric: { id: 'fabric', name: 'Látka', icon: '🧵', category: 'product', sellPrice: 28, xpOnCollect: 14, unlockLevel: 4 },
  yarn: { id: 'yarn', name: 'Příze', icon: '🪢', category: 'product', sellPrice: 36, xpOnCollect: 18, unlockLevel: 5 },
  sweater: { id: 'sweater', name: 'Svetr', icon: '🧥', category: 'product', sellPrice: 58, xpOnCollect: 28, unlockLevel: 6 },

  // Pizzeria
  pizza: { id: 'pizza', name: 'Pizza', icon: '🍕', category: 'product', sellPrice: 64, xpOnCollect: 30, unlockLevel: 5 },
  calzone: { id: 'calzone', name: 'Calzone', icon: '🥟', category: 'product', sellPrice: 72, xpOnCollect: 34, unlockLevel: 6 },
  focaccia: { id: 'focaccia', name: 'Focaccia', icon: '🫓', category: 'product', sellPrice: 52, xpOnCollect: 24, unlockLevel: 5 },

  // Chocolatier
  chocolate: { id: 'chocolate', name: 'Čokoláda', icon: '🍫', category: 'product', sellPrice: 68, xpOnCollect: 32, unlockLevel: 7 },
  praline: { id: 'praline', name: 'Pralinky', icon: '🍬', category: 'product', sellPrice: 86, xpOnCollect: 40, unlockLevel: 8 },
  hot_cocoa: { id: 'hot_cocoa', name: 'Horké kakao', icon: '☕', category: 'product', sellPrice: 74, xpOnCollect: 35, unlockLevel: 7 },

  // Train rare materials
  glass: { id: 'glass', name: 'Sklo', icon: '🪟', category: 'material', sellPrice: 25, xpOnCollect: 0, unlockLevel: 1 },
  brick: { id: 'brick', name: 'Cihla', icon: '🧱', category: 'material', sellPrice: 25, xpOnCollect: 0, unlockLevel: 1 },
  slab: { id: 'slab', name: 'Betonová deska', icon: '🪨', category: 'material', sellPrice: 25, xpOnCollect: 0, unlockLevel: 1 },

  // Barn tools
  nail: { id: 'nail', name: 'Hřebíky', icon: '🔩', category: 'tool', sellPrice: 30, xpOnCollect: 0, unlockLevel: 1 },
  hammer: { id: 'hammer', name: 'Kladivo', icon: '🔨', category: 'tool', sellPrice: 30, xpOnCollect: 0, unlockLevel: 1 },
  paint: { id: 'paint', name: 'Barva', icon: '🪣', category: 'tool', sellPrice: 30, xpOnCollect: 0, unlockLevel: 1 },
};

export const CROPS: CropDef[] = [
  { id: 'wheat', name: 'Pšenice', icon: '🌾', growTimeSec: 15, plantCost: 0, harvestAmount: 2, unlockLevel: 1, color: '#eab308' },
  { id: 'corn', name: 'Kukuřice', icon: '🌽', growTimeSec: 30, plantCost: 2, harvestAmount: 2, unlockLevel: 1, color: '#facc15' },
  { id: 'carrot', name: 'Mrkev', icon: '🥕', growTimeSec: 45, plantCost: 4, harvestAmount: 2, unlockLevel: 2, color: '#f97316' },
  { id: 'sugarcane', name: 'Třtina', icon: '🎋', growTimeSec: 60, plantCost: 6, harvestAmount: 2, unlockLevel: 3, color: '#84cc16' },
  { id: 'cotton', name: 'Bavlna', icon: '☁️', growTimeSec: 90, plantCost: 8, harvestAmount: 2, unlockLevel: 4, color: '#f8fafc' },
  { id: 'strawberry', name: 'Jahody', icon: '🍓', growTimeSec: 120, plantCost: 12, harvestAmount: 2, unlockLevel: 5, color: '#ef4444' },
  { id: 'tomato', name: 'Rajčata', icon: '🍅', growTimeSec: 150, plantCost: 14, harvestAmount: 2, unlockLevel: 5, color: '#dc2626' },
  { id: 'potato', name: 'Brambory', icon: '🥔', growTimeSec: 180, plantCost: 16, harvestAmount: 2, unlockLevel: 6, color: '#a16207' },
  { id: 'cacao', name: 'Kakao', icon: '🫘', growTimeSec: 240, plantCost: 20, harvestAmount: 2, unlockLevel: 7, color: '#78350f' },
];

export const RECIPES: RecipeDef[] = [
  // Feed Mill
  { id: 'cow_feed', outputItem: 'cow_feed', outputAmount: 2, factoryId: 'feed_mill', craftTimeSec: 12, ingredients: { wheat: 2, corn: 1 }, unlockLevel: 1 },
  { id: 'chicken_feed', outputItem: 'chicken_feed', outputAmount: 2, factoryId: 'feed_mill', craftTimeSec: 15, ingredients: { wheat: 1, carrot: 1 }, unlockLevel: 2 },
  { id: 'sheep_feed', outputItem: 'sheep_feed', outputAmount: 2, factoryId: 'feed_mill', craftTimeSec: 20, ingredients: { corn: 2, carrot: 1 }, unlockLevel: 4 },
  { id: 'bee_feed', outputItem: 'bee_feed', outputAmount: 2, factoryId: 'feed_mill', craftTimeSec: 25, ingredients: { sugarcane: 1, strawberry: 1 }, unlockLevel: 6 },

  // Bakery
  { id: 'bread', outputItem: 'bread', outputAmount: 1, factoryId: 'bakery', craftTimeSec: 25, ingredients: { wheat: 2 }, unlockLevel: 1 },
  { id: 'cookie', outputItem: 'cookie', outputAmount: 1, factoryId: 'bakery', craftTimeSec: 40, ingredients: { wheat: 2, egg: 1 }, unlockLevel: 2 },
  { id: 'cake', outputItem: 'cake', outputAmount: 1, factoryId: 'bakery', craftTimeSec: 65, ingredients: { wheat: 2, milk: 1, sugar: 1, strawberry: 1 }, unlockLevel: 5 },

  // Dairy
  { id: 'cream', outputItem: 'cream', outputAmount: 1, factoryId: 'dairy', craftTimeSec: 30, ingredients: { milk: 1 }, unlockLevel: 2 },
  { id: 'butter', outputItem: 'butter', outputAmount: 1, factoryId: 'dairy', craftTimeSec: 45, ingredients: { milk: 2 }, unlockLevel: 3 },
  { id: 'cheese', outputItem: 'cheese', outputAmount: 1, factoryId: 'dairy', craftTimeSec: 60, ingredients: { milk: 2, cream: 1 }, unlockLevel: 4 },

  // Sugar Factory
  { id: 'sugar', outputItem: 'sugar', outputAmount: 1, factoryId: 'sugar_factory', craftTimeSec: 30, ingredients: { sugarcane: 2 }, unlockLevel: 3 },
  { id: 'syrup', outputItem: 'syrup', outputAmount: 1, factoryId: 'sugar_factory', craftTimeSec: 45, ingredients: { sugarcane: 2, corn: 1 }, unlockLevel: 4 },
  { id: 'caramel', outputItem: 'caramel', outputAmount: 1, factoryId: 'sugar_factory', craftTimeSec: 60, ingredients: { sugar: 1, butter: 1 }, unlockLevel: 5 },

  // Textile
  { id: 'fabric', outputItem: 'fabric', outputAmount: 1, factoryId: 'textile', craftTimeSec: 35, ingredients: { cotton: 2 }, unlockLevel: 4 },
  { id: 'yarn', outputItem: 'yarn', outputAmount: 1, factoryId: 'textile', craftTimeSec: 45, ingredients: { wool: 2 }, unlockLevel: 5 },
  { id: 'sweater', outputItem: 'sweater', outputAmount: 1, factoryId: 'textile', craftTimeSec: 70, ingredients: { yarn: 1, fabric: 1 }, unlockLevel: 6 },

  // Pizzeria
  { id: 'focaccia', outputItem: 'focaccia', outputAmount: 1, factoryId: 'pizzeria', craftTimeSec: 45, ingredients: { wheat: 2, tomato: 1 }, unlockLevel: 5 },
  { id: 'pizza', outputItem: 'pizza', outputAmount: 1, factoryId: 'pizzeria', craftTimeSec: 65, ingredients: { wheat: 2, tomato: 2, cheese: 1 }, unlockLevel: 5 },
  { id: 'calzone', outputItem: 'calzone', outputAmount: 1, factoryId: 'pizzeria', craftTimeSec: 80, ingredients: { wheat: 2, tomato: 1, cheese: 1, potato: 1 }, unlockLevel: 6 },

  // Chocolatier
  { id: 'chocolate', outputItem: 'chocolate', outputAmount: 1, factoryId: 'chocolatier', craftTimeSec: 60, ingredients: { cacao: 2, sugar: 1, milk: 1 }, unlockLevel: 7 },
  { id: 'hot_cocoa', outputItem: 'hot_cocoa', outputAmount: 1, factoryId: 'chocolatier', craftTimeSec: 70, ingredients: { cacao: 1, milk: 2, cream: 1 }, unlockLevel: 7 },
  { id: 'praline', outputItem: 'praline', outputAmount: 1, factoryId: 'chocolatier', craftTimeSec: 90, ingredients: { chocolate: 1, honey: 1 }, unlockLevel: 8 },
];

export const ANIMAL_FARMS: Record<string, AnimalFarmDef> = {
  cowshed: { id: 'cowshed', name: 'Kravín', icon: '🐄', feedItem: 'cow_feed', outputItem: 'milk', outputAmount: 2, cycleTimeSec: 45, cost: 60, unlockLevel: 1, popRequired: 5 },
  chicken_coop: { id: 'chicken_coop', name: 'Kurník', icon: '🐔', feedItem: 'chicken_feed', outputItem: 'egg', outputAmount: 2, cycleTimeSec: 35, cost: 110, unlockLevel: 2, popRequired: 10 },
  sheep_farm: { id: 'sheep_farm', name: 'Ovčín', icon: '🐑', feedItem: 'sheep_feed', outputItem: 'wool', outputAmount: 2, cycleTimeSec: 60, cost: 220, unlockLevel: 4, popRequired: 25 },
  apiary: { id: 'apiary', name: 'Včelín', icon: '🐝', feedItem: 'bee_feed', outputItem: 'honey', outputAmount: 2, cycleTimeSec: 75, cost: 340, unlockLevel: 6, popRequired: 45 },
};

export const BUILDINGS: Record<string, BuildingDef> = {
  field: {
    id: 'field',
    name: 'Pole',
    icon: '🟫',
    kind: 'field',
    costCoins: 15,
    unlockLevel: 1,
    maxCount: 30,
    removable: false,
    movable: true,
    description: 'Zemědělské políčko pro pěstování plodin.',
    color: '#8d5524',
    accent: '#6b3e18',
  },
  barn: {
    id: 'barn',
    name: 'Stodola',
    icon: '🏚️',
    kind: 'barn',
    costCoins: 0,
    unlockLevel: 1,
    maxCount: 1,
    removable: false,
    movable: true,
    description: 'Sklad úrody, výrobků a stavebního materiálu.',
    color: '#dc2626',
    accent: '#991b1b',
  },
  helipad: {
    id: 'helipad',
    name: 'Heliport',
    icon: '🚁',
    kind: 'helipad',
    costCoins: 0,
    unlockLevel: 1,
    maxCount: 1,
    removable: false,
    movable: true,
    description: 'Zakázky občanů — posílej vrtulník pro mince a XP.',
    color: '#475569',
    accent: '#f59e0b',
  },
  station: {
    id: 'station',
    name: 'Nádraží',
    icon: '🚂',
    kind: 'station',
    costCoins: 0,
    unlockLevel: 1,
    maxCount: 1,
    removable: false,
    movable: false,
    description: 'Nákladní vlak přiváží sklo, cihly a nářadí do stodoly.',
    color: '#b45309',
    accent: '#78350f',
  },
  feed_mill: {
    id: 'feed_mill',
    name: 'Výrobna krmiv',
    icon: '🌾',
    kind: 'factory',
    costCoins: 40,
    unlockLevel: 1,
    maxCount: 2,
    removable: false,
    movable: true,
    description: 'Vyrábí krmivo pro krávy, slepice a ovce.',
    color: '#ca8a04',
    accent: '#854d0e',
  },
  bakery: {
    id: 'bakery',
    name: 'Pekárna',
    icon: '🥖',
    kind: 'factory',
    costCoins: 70,
    unlockLevel: 1,
    maxCount: 1,
    removable: false,
    movable: true,
    description: 'Peče chléb, sušenky a jahodové dorty.',
    color: '#ea580c',
    accent: '#9a3412',
  },
  dairy: {
    id: 'dairy',
    name: 'Mlékárna',
    icon: '🧀',
    kind: 'factory',
    costCoins: 140,
    popRequired: 10,
    unlockLevel: 2,
    maxCount: 1,
    removable: false,
    movable: true,
    description: 'Zpracovává mléko na smetanu, máslo a sýr.',
    color: '#38bdf8',
    accent: '#0284c7',
  },
  sugar_factory: {
    id: 'sugar_factory',
    name: 'Cukrovar',
    icon: '🍬',
    kind: 'factory',
    costCoins: 210,
    popRequired: 20,
    unlockLevel: 3,
    maxCount: 1,
    removable: false,
    movable: true,
    description: 'Vyrábí cukr, sirup a karamel.',
    color: '#ec4899',
    accent: '#9d174d',
  },
  textile: {
    id: 'textile',
    name: 'Textilka',
    icon: '🧵',
    kind: 'factory',
    costCoins: 300,
    popRequired: 30,
    unlockLevel: 4,
    maxCount: 1,
    removable: false,
    movable: true,
    description: 'Tká látku, přízi a teplé svetry.',
    color: '#8b5cf6',
    accent: '#5b21b6',
  },
  pizzeria: {
    id: 'pizzeria',
    name: 'Pizzerie',
    icon: '🍕',
    kind: 'factory',
    costCoins: 420,
    popRequired: 40,
    unlockLevel: 5,
    maxCount: 1,
    removable: false,
    movable: true,
    description: 'Peče křupavou pizzu, calzone a focacciu.',
    color: '#ef4444',
    accent: '#991b1b',
  },
  chocolatier: {
    id: 'chocolatier',
    name: 'Čokoládovna',
    icon: '🍫',
    kind: 'factory',
    costCoins: 580,
    popRequired: 60,
    unlockLevel: 7,
    maxCount: 1,
    removable: false,
    movable: true,
    description: 'Vyrábí čokoládu, pralinky a horké kakao.',
    color: '#78350f',
    accent: '#451a03',
  },
  cowshed: {
    id: 'cowshed',
    name: 'Kravín',
    icon: '🐄',
    kind: 'animal_farm',
    costCoins: 60,
    popRequired: 5,
    unlockLevel: 1,
    maxCount: 2,
    removable: false,
    movable: true,
    description: 'Nakrm krávy a získej čerstvé mléko.',
    color: '#b91c1c',
    accent: '#f8fafc',
  },
  chicken_coop: {
    id: 'chicken_coop',
    name: 'Kurník',
    icon: '🐔',
    kind: 'animal_farm',
    costCoins: 110,
    popRequired: 10,
    unlockLevel: 2,
    maxCount: 2,
    removable: false,
    movable: true,
    description: 'Nakrm slepice a sbírej vejce.',
    color: '#d97706',
    accent: '#fef3c7',
  },
  sheep_farm: {
    id: 'sheep_farm',
    name: 'Ovčín',
    icon: '🐑',
    kind: 'animal_farm',
    costCoins: 220,
    popRequired: 25,
    unlockLevel: 4,
    maxCount: 2,
    removable: false,
    movable: true,
    description: 'Nakrm ovce a ostříhej kvalitní vlnu.',
    color: '#059669',
    accent: '#ecfdf5',
  },
  apiary: {
    id: 'apiary',
    name: 'Včelín',
    icon: '🐝',
    kind: 'animal_farm',
    costCoins: 340,
    popRequired: 45,
    unlockLevel: 6,
    maxCount: 2,
    removable: false,
    movable: true,
    description: 'Včely sbírají nektar a tvoří zlatý med.',
    color: '#eab308',
    accent: '#fef9c3',
  },
  cottage: {
    id: 'cottage',
    name: 'Chaloupka',
    icon: '🏡',
    kind: 'house',
    costCoins: 45,
    popProvided: 5,
    unlockLevel: 1,
    maxCount: 6,
    removable: true,
    movable: true,
    description: '+5 obyvatel pro odemčení nových továren.',
    color: '#f59e0b',
    accent: '#b45309',
  },
  house: {
    id: 'house',
    name: 'Rodinný dům',
    icon: '🏠',
    kind: 'house',
    costCoins: 110,
    popProvided: 10,
    unlockLevel: 2,
    maxCount: 6,
    removable: true,
    movable: true,
    description: '+10 obyvatel do města.',
    color: '#3b82f6',
    accent: '#1d4ed8',
  },
  villa: {
    id: 'villa',
    name: 'Městská vila',
    icon: '🏘️',
    kind: 'house',
    costCoins: 240,
    popProvided: 20,
    unlockLevel: 4,
    maxCount: 5,
    removable: true,
    movable: true,
    description: '+20 obyvatel do města.',
    color: '#6366f1',
    accent: '#3730a3',
  },
  apartment: {
    id: 'apartment',
    name: 'Bytový dům',
    icon: '🏢',
    kind: 'house',
    costCoins: 420,
    popProvided: 35,
    unlockLevel: 6,
    maxCount: 4,
    removable: true,
    movable: true,
    description: '+35 obyvatel do města.',
    color: '#0284c7',
    accent: '#075985',
  },
  cafe: {
    id: 'cafe',
    name: 'Kavárna',
    icon: '☕',
    kind: 'community',
    costCoins: 140,
    costMaterials: { glass: 1, brick: 1 },
    popCapProvided: 15,
    unlockLevel: 2,
    maxCount: 1,
    removable: false,
    movable: true,
    description: 'Zvyšuje limit populace o +15.',
    color: '#be123c',
    accent: '#fda4af',
  },
  school: {
    id: 'school',
    name: 'Škola',
    icon: '🏫',
    kind: 'community',
    costCoins: 260,
    costMaterials: { brick: 2, slab: 1 },
    popCapProvided: 25,
    unlockLevel: 3,
    maxCount: 1,
    removable: false,
    movable: true,
    description: 'Zvyšuje limit populace o +25.',
    color: '#0f766e',
    accent: '#99f6e4',
  },
  cinema: {
    id: 'cinema',
    name: 'Kino',
    icon: '🎬',
    kind: 'community',
    costCoins: 420,
    costMaterials: { glass: 2, brick: 2, slab: 2 },
    popCapProvided: 40,
    unlockLevel: 5,
    maxCount: 1,
    removable: false,
    movable: true,
    description: 'Zvyšuje limit populace o +40.',
    color: '#7c3aed',
    accent: '#ddd6fe',
  },
  hospital: {
    id: 'hospital',
    name: 'Nemocnice',
    icon: '🏥',
    kind: 'community',
    costCoins: 680,
    costMaterials: { glass: 3, brick: 3, slab: 3 },
    popCapProvided: 60,
    unlockLevel: 7,
    maxCount: 1,
    removable: false,
    movable: true,
    description: 'Zvyšuje limit populace o +60.',
    color: '#e11d48',
    accent: '#ffe4e6',
  },
  road: {
    id: 'road',
    name: 'Cesta',
    icon: '🛣️',
    kind: 'decor',
    costCoins: 5,
    unlockLevel: 1,
    maxCount: 100,
    removable: true,
    movable: true,
    description: 'Spojuje domy a továrny v krásné město.',
    color: '#64748b',
    accent: '#cbd5e1',
  },
  tree: {
    id: 'tree',
    name: 'Strom',
    icon: '🌳',
    kind: 'decor',
    costCoins: 12,
    unlockLevel: 1,
    maxCount: 60,
    removable: true,
    movable: true,
    description: 'Dekorace pro zelenější město.',
    color: '#15803d',
    accent: '#86efac',
  },
  park: {
    id: 'park',
    name: 'Fontána a park',
    icon: '⛲',
    kind: 'decor',
    costCoins: 65,
    unlockLevel: 2,
    maxCount: 12,
    removable: true,
    movable: true,
    description: 'Elegantní park s kašnou pro občany.',
    color: '#0ea5e9',
    accent: '#bae6fd',
  },
  windmill: {
    id: 'windmill',
    name: 'Větrný mlýn',
    icon: '🌬️',
    kind: 'decor',
    costCoins: 180,
    unlockLevel: 3,
    maxCount: 4,
    removable: true,
    movable: true,
    description: 'Malebný dřevěný větrný mlýn s točícími se lopatkami.',
    color: '#d97706',
    accent: '#fef3c7',
  },
};

export const LEVEL_XP_THRESHOLDS = [0, 40, 120, 260, 480, 780, 1180, 1700, 2350, 3150];

export function xpForNextLevel(level: number): number {
  if (level < LEVEL_XP_THRESHOLDS.length) {
    return LEVEL_XP_THRESHOLDS[level];
  }
  return 3150 + (level - 9) * 950;
}
