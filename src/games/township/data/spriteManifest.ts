import type { EraDef } from './eras.ts';

export const SPRITE_FILES = [
  'barn',
  'bakery',
  'feed_mill',
  'cowshed',
  'cottage',
  'house',
  'station',
  'helipad',
  'tree',
  'ship',
  'field_empty',
  'field_wheat',
  'field_corn',
  'train',
  'africa_hut',
  'africa_totem',
  'africa_baobab',
  'africa_barn',
  'africa_bakery',
  'africa_mill',
  'africa_courier',
  'africa_caravan_post',
  'africa_caravan',
  'africa_corral',
  'africa_canoe',
  'africa_hunter',
  'prehistoric_porter_walk',
  'meso_ziggurat',
  'meso_house',
  'mil_barracks',
  'mil_watchtower',
  'mil_armory',
  'mil_palisade',
  'spec_town_hall',
  'spec_mine',
  'decor_campfire',
  'decor_well',
] as const;

/**
 * Single source of truth mapping every BuildingDef id (and era override)
 * to a guaranteed existing PNG sprite key in public/sprites/.
 */
export function resolveBuildingSpriteKey(defId: string, era: EraDef): string {
  switch (defId) {
    case 'field':
      return 'field_empty';
    case 'barn':
      return era.spriteOverrides?.barn ?? 'barn';
    case 'station':
      return era.spriteOverrides?.station ?? 'station';
    case 'helipad':
    case 'airport':
      return era.spriteOverrides?.helipad ?? 'helipad';
    case 'tree':
      return era.spriteOverrides?.tree ?? 'tree';

    // Bakeries & food production
    case 'bakery':
    case 'fast_food':
    case 'pizzeria':
    case 'chocolatier':
    case 'jewelry_store':
      return era.spriteOverrides?.bakery ?? 'bakery';

    // Mills & processing factories
    case 'feed_mill':
    case 'dairy':
    case 'sugar_factory':
    case 'paper_factory':
    case 'textile':
    case 'tailor_shop':
    case 'rubber_factory':
    case 'windmill':
      return era.spriteOverrides?.feed_mill ?? 'feed_mill';

    // Animal farms
    case 'cowshed':
    case 'chicken_coop':
    case 'pig_farm':
    case 'sheep_farm':
    case 'duck_feeder':
    case 'apiary':
      return era.spriteOverrides?.cowshed ?? 'cowshed';

    // Houses & community buildings
    case 'cottage':
      return era.spriteOverrides?.cottage ?? 'cottage';
    case 'house':
    case 'townhouse':
    case 'villa':
    case 'apartment':
    case 'mansion':
    case 'cafe':
    case 'grocery':
    case 'school':
    case 'post_office':
    case 'cinema':
    case 'fire_station':
    case 'police_station':
    case 'hospital':
    case 'university':
      return era.spriteOverrides?.house ?? 'house';

    // Military & defense
    case 'barracks':
    case 'war_camp':
      return 'mil_barracks';
    case 'watchtower':
      return 'mil_watchtower';
    case 'armory':
    case 'siege_workshop':
      return 'mil_armory';
    case 'palisade':
    case 'defense_fort':
    case 'stone_wall':
    case 'fence':
      return 'mil_palisade';

    // Special Township buildings
    case 'town_hall':
    case 'academy':
    case 'city_market':
    case 'house_of_luck':
    case 'zoo':
      return 'spec_town_hall';
    case 'mine':
    case 'foundry':
    case 'laboratory':
      return 'spec_mine';

    // Environment & decor
    case 'road':
      return 'field_empty';
    case 'campfire':
    case 'lamp_post':
    case 'flower_bed':
      return 'decor_campfire';
    case 'well':
    case 'park':
      return 'decor_well';
    case 'statue':
      return era.spriteOverrides?.monument ?? 'africa_totem';

    default:
      return era.spriteOverrides?.house ?? 'house';
  }
}
