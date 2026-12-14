// =====================================================================
//  ASSET MANIFEST — the single place that maps game ids to files.
//  To replace a model, change its `url` (or drop a GLB into
//  public/assets/custom/ and point here). Gameplay code never refers to
//  file names directly, so swapping faces, hair, outfits or whole
//  characters needs no gameplay changes.
//
//  All bundled assets are CC0 (public domain):
//   - KayKit Adventurers & Skeletons — Kay Lousberg (kaylousberg.com)
//   - Quaternius packs — quaternius.com
//   - Poly Haven textures & HDRI — polyhaven.com
//  See ASSETS.md for the full list and sources.
// =====================================================================
const C = '/assets/characters/';
const W = '/assets/weapons/';
const P = '/assets/props/';
const M = '/assets/monsters/';
const T = '/assets/textures/';

// Humanoid characters share one skeleton ("KayKit rig") and one animation
// library (anims.glb). Any GLB using the same bone names gets all 95 clips.
export const CHARACTERS = {
  knight:       { url: C + 'Knight.glb', name: "Ritsar", gender: 'male', parts: { helmet: 'Knight_Helmet', cape: 'Knight_Cape' } },
  barbarian:    { url: C + 'Barbarian.glb', name: 'Barbar', gender: 'male', parts: { helmet: 'Barbarian_Hat', cape: 'Barbarian_Cape' } },
  mage:         { url: C + 'Mage.glb', name: 'Sehrgar', gender: 'male', parts: { helmet: 'Mage_Hat', cape: 'Mage_Cape' } },
  rogue:        { url: C + 'Rogue.glb', name: 'Sayyoh qiz', gender: 'female', parts: { cape: 'Rogue_Cape' } },
  rogue_hooded: { url: C + 'Rogue_Hooded.glb', name: 'Kapyushonli qiz', gender: 'female', parts: { cape: 'Rogue_Cape' } },
  skel_warrior: { url: C + 'Skeleton_Warrior.glb', name: 'Skelet jangchi', monster: true, parts: { helmet: 'Skeleton_Warrior_Helmet', cape: 'Skeleton_Warrior_Cloak' } },
  skel_mage:    { url: C + 'Skeleton_Mage.glb', name: 'Skelet sehrgar', monster: true, parts: { helmet: 'Skeleton_Mage_Hat' } },
  skel_rogue:   { url: C + 'Skeleton_Rogue.glb', name: 'Skelet qaroqchi', monster: true, parts: { helmet: 'Skeleton_Rogue_Hood', cape: 'Skeleton_Rogue_Cape' } },
  skel_minion:  { url: C + 'Skeleton_Minion.glb', name: 'Skelet', monster: true, parts: { cape: 'Skeleton_Minion_Cloak' } },
};
export const PLAYABLE_BODIES = ['knight', 'barbarian', 'mage', 'rogue', 'rogue_hooded'];
export const ANIM_LIBRARY = C + 'anims.glb';

// Weapons attach to the rig's `handslot.r` / `handslot.l` bones.
export const WEAPON_MODELS = {
  sword: W + 'sword_1handed.glb', greatsword: W + 'sword_2handed.glb', dagger: W + 'dagger.glb',
  bow: W + 'crossbow_2handed.glb', gun: W + 'crossbow_1handed.glb', staff: W + 'staff.glb', wand: W + 'wand.glb',
  axe: W + 'axe_1handed.glb', axe2: W + 'axe_2handed.glb', shield: W + 'shield_round.glb', shield_square: W + 'shield_square.glb',
  shield_spikes: W + 'shield_spikes.glb', shield_badge: W + 'shield_badge_color.glb', mug: W + 'mug_full.glb', spellbook: W + 'spellbook_open.glb',
  skel_blade: W + 'Skeleton_Blade.glb', skel_axe: W + 'Skeleton_Axe.glb', skel_staff: W + 'Skeleton_Staff.glb', skel_crossbow: W + 'Skeleton_Crossbow.glb',
  skel_shield: W + 'Skeleton_Shield_Large_A.glb',
  // legendary Myriad Arm forms
  myriad_blade: W + 'sword_2handed_color.glb', myriad_lance: P + 'w_Spear.glb', myriad_cannon: W + 'crossbow_2handed.glb',
  myriad_aegis: W + 'shield_spikes.glb', myriad_scythe: P + 'w_Scythe.glb',
};

// Animated monsters with their own rigs (clip names are matched by keyword)
export const MONSTERS = {
  wolf: { url: M + 'Wolf.glb', scale: 1.0 }, bull: { url: M + 'Bull.glb', scale: 1.0 }, spider: { url: M + 'Spider.glb', scale: 1.0 },
  rat: { url: M + 'Rat.glb', scale: 1.0 }, snake: { url: M + 'Snake.glb', scale: 1.0 }, wasp: { url: M + 'Wasp.glb', scale: 1.0 },
  frog: { url: M + 'Frog.glb', scale: 1.1 }, deer: { url: M + 'Deer.glb', scale: 1.0 }, fox: { url: M + 'Fox.glb', scale: 1.0 }, horse: { url: M + 'Horse.glb', scale: 1.0 },
};

const props = (list) => Object.fromEntries(list.map((n) => [n, P + n + '.glb']));
export const PROPS = props([
  'House_1', 'House_2', 'House_3', 'House_4', 'Inn', 'Blacksmith', 'Bell_Tower', 'MarketStand_1', 'MarketStand_2', 'Well', 'Stable', 'Mill',
  'Barrel', 'Crate', 'Cart', 'Bench_1', 'Bonfire_Lit', 'Hay', 'Fence', 'Gazebo', 'Bags', 'Cauldron', 'Sawmill',
  'WallBricks', 'WallEntranceBricks', 'LargeSquareTowerBricks', 'SmallSquareTowerBricks', 'TallWallBricks', 'Banner', 'Dummy', 'Target', 'TargetWithArrows',
  'Bridge', 'PointyTower', 'LargeTower', 'Watchtower', 'WatchTowerWRoof',
  'CommonTree_1', 'CommonTree_2', 'CommonTree_3', 'CommonTree_4', 'CommonTree_5', 'PineTree_1', 'PineTree_2', 'PineTree_3', 'PineTree_4',
  'PineTree_Snow_1', 'PineTree_Snow_2', 'PineTree_Snow_3', 'BirchTree_1', 'BirchTree_2', 'BirchTree_Autumn_1', 'CommonTree_Dead_1', 'CommonTree_Dead_2', 'Willow_1',
  'Bush_1', 'Bush_2', 'BushBerries_1', 'Grass', 'Grass_2', 'Grass_Short', 'Flowers', 'Plant_1', 'Plant_2',
  'Rock_1', 'Rock_2', 'Rock_3', 'Rock_Moss_1', 'Rock_Moss_2', 'Rock_Snow_1', 'Rock_Snow_2', 'TreeStump', 'WoodLog',
  'in_Bed_King', 'in_Bed_Single', 'in_Bookshelf', 'in_Carpet_1', 'in_Carpet_Round', 'in_Chair_1', 'in_Chair_2', 'in_Curtains_Double', 'in_Door_1', 'in_Drawer_1',
  'in_Fireplace', 'in_Houseplant_1', 'in_Light_Chandelier', 'in_Light_Stand1', 'in_NightStand_1', 'in_Plate_1', 'in_Shelf_Large', 'in_Stool', 'in_Table_RoundLarge',
  'in_Table_RoundSmall', 'in_Window_Small1',
  'rpg_Book1_Closed', 'rpg_Chalice', 'rpg_Chest_Closed', 'rpg_Chest_Ingots', 'rpg_Chest_Open', 'rpg_Coin', 'rpg_Crown', 'rpg_Crystal1', 'rpg_Crystal3', 'rpg_Gold_Ingots',
  'rpg_Potion1_Filled', 'rpg_Potion2_Filled', 'rpg_Skull',
  'd_Bars', 'd_Bones', 'd_Candelabrum_tall', 'd_Chest_gold', 'd_Column', 'd_Column_Broken', 'd_Entrance', 'd_ModularFloor', 'd_ModularStoneWall', 'd_Torch_wall',
  'd1_Arch', 'd1_Banner_wall', 'd1_Cobweb', 'd1_Coin_Pile', 'd1_Floor_Modular', 'd1_Pedestal', 'd1_Spikes', 'd1_Statue_Horse', 'd1_Sword_WallMount', 'd1_Table_Big',
  'd1_Trap_empty', 'd1_Trap_spikes', 'd1_Wall_Modular', 'd1_Woodfire',
  'rts_Barracks_SecondAge_Level3', 'rts_Dock_FirstAge', 'rts_Market_SecondAge_Level3', 'rts_Port_SecondAge_Level3', 'rts_Temple_SecondAge_Level3',
  'rts_TownCenter_SecondAge_Level3', 'rts_WatchTower_SecondAge_Level3', 'rts_Windmill_SecondAge',
  'w_Sword_Golden', 'w_Claymore', 'w_Shield_Heater', 'w_Sword_Big', 'w_Bow_Wooden', 'w_Bow_Golden', 'w_Spear', 'w_Scythe',
]);

// Poly Haven PBR sets: <name>_diff / _nor_gl / _arm (AO, roughness, metal)
export const TEXTURE_SETS = {
  grass: 'leafy_grass', forest: 'forest_ground_04', dirt: 'dirt', rock: 'rocky_terrain_02', sand: 'coast_sand_01',
  cobble: 'cobblestone_floor_08', woodfloor: 'old_wood_floor', planks: 'weathered_brown_planks', roof: 'clay_roof_tiles',
  plaster: 'clay_plaster', stonewall: 'medieval_wall_02', mossystone: 'mossy_stone_wall',
};
export const TEXTURE_URL = (set, kind) => `${T}${TEXTURE_SETS[set]}_${kind}.jpg`;
export const WATER_NORMALS = T + 'waternormals.jpg';
export const SKY_HDR = '/assets/hdri/sky.hdr';
// Optional user overrides (missing files are ignored at load time)
export const CUSTOM_DIR = '/assets/custom/';
