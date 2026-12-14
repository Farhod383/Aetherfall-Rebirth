// World layout v2: zones, roads, spawners, NPCs, waypoints. -Z is north.
export const WORLD_HALF = 230;
export const WATER_LEVEL = -0.6;
export const DUNGEON_X = 1000;      // dungeons live far away in the same scene
export const INTERIOR_X = 2000;     // tavern / inn interiors
export const CITY_R = 62;

export const ZONES = [
  { id: 'city', name: 'Nurobod poytaxti', x: 0, z: 0, r: 62, color: '#f2dca0', safe: true },
  { id: 'arena', name: 'Mashq arenasi', x: 0, z: -88, r: 22, color: '#f2c879', safe: true },
  { id: 'coliseum', name: 'Shon-sharaf Kolizeyi', x: -82, z: -72, r: 27, color: '#ffb36b', safe: true },
  { id: 'port', name: 'Daryo porti', x: 40, z: 70, r: 18, color: '#8fd3ff', safe: true },
  { id: 'village', name: 'Tegirmonqishloq', x: 150, z: 62, r: 30, color: '#d7e89a', safe: true },
  { id: 'forest', name: 'Yashilzor o\'rmoni', x: 120, z: -15, r: 70, color: '#7fd17f' },
  { id: 'ruins', name: 'Kulrang xarobalar', x: -120, z: 25, r: 60, color: '#c9a9a6' },
  { id: 'frost', name: 'Ayozcho\'qqi vodiysi', x: -40, z: 150, r: 50, color: '#bfe8ff' },
  { id: 'mountains', name: 'Qoyatog\' tizmasi', x: -190, z: -175, r: 60, color: '#b0a89a' },
  { id: 'hollow', name: 'Titan chuquri', x: 95, z: 150, r: 26, color: '#d0a070' },
  { id: 'gate', name: 'Tubsizlik darvozasi', x: -155, z: -140, r: 20, color: '#b48cff' },
  { id: 'dungeon', name: 'Tubsizlik qa\'ri', x: DUNGEON_X, z: -60, r: 110, color: '#9d4edd', dungeon: true },
  { id: 'crypt', name: 'Unutilgan katakombalar', x: DUNGEON_X, z: 320, r: 120, color: '#7fe0a0', dungeon: true },
  { id: 'tavern', name: 'Oltin Qadah tavernasi', x: INTERIOR_X, z: 0, r: 30, color: '#ffcf7a', safe: true, interior: true },
  { id: 'inn', name: 'Osuda Tun mehmonxonasi', x: INTERIOR_X, z: 80, r: 40, color: '#ffe0b0', safe: true, interior: true },
];

// polylines [x,z,...]
export const ROADS = [
  [0, -62, 0, -66],
  [62, 0, 90, -5, 140, -15, 180, -20],
  [-62, 0, -90, 15, -140, 25, -180, 30],
  [0, 62, 0, 78, 0, 110, -40, 140],
  [0, 110, 50, 130, 75, 148],
  [0, -66, -60, -95, -120, -125, -150, -138],
  [-44, -44, -64, -60],
  [90, -5, 120, 30, 150, 62],
  [0, 70, 40, 68],
];
export const BRIDGES = [{ x: 0, z: 78, len: 16, rot: 0 }];

export function riverZ(x) { return 78 + Math.sin(x * 0.03) * 7 + Math.sin(x * 0.011) * 4; }

export const SPAWNERS = [
  { type: 'training_dummy', x: -8, z: -94, n: 1, lvl: [1, 1], fixed: true },
  { type: 'training_dummy', x: 0, z: -97, n: 1, lvl: [1, 1], fixed: true },
  { type: 'training_dummy', x: 8, z: -94, n: 1, lvl: [1, 1], fixed: true },
  // Yashilzor
  { type: 'moss_blob', x: 80, z: 8, n: 6, r: 14, lvl: [1, 2] },
  { type: 'moss_blob', x: 100, z: -32, n: 4, r: 12, lvl: [2, 3] },
  { type: 'thornfang', x: 130, z: 15, n: 5, r: 14, lvl: [3, 5] },
  { type: 'thornfang', x: 150, z: -45, n: 4, r: 12, lvl: [4, 5] },
  { type: 'forest_wasp', x: 115, z: -60, n: 4, r: 12, lvl: [3, 5] },
  { type: 'bramble_goblin', x: 170, z: -5, n: 6, r: 14, lvl: [4, 6] },
  { type: 'ironhide_boar', x: 178, z: -40, n: 1, r: 4, lvl: [7, 7] },
  // Kulrang xarobalar
  { type: 'bone_archer', x: -95, z: 40, n: 5, r: 14, lvl: [6, 8] },
  { type: 'spore_shaman', x: -120, z: -5, n: 4, r: 12, lvl: [7, 9] },
  { type: 'bone_archer', x: -150, z: 25, n: 3, r: 10, lvl: [8, 9] },
  { type: 'ruin_snake', x: -110, z: 60, n: 4, r: 12, lvl: [7, 9] },
  { type: 'grave_knight', x: -160, z: 50, n: 2, r: 8, lvl: [10, 11] },
  // Ayozcho'qqi
  { type: 'frost_wraith', x: -50, z: 160, n: 3, r: 16, lvl: [13, 14] },
  { type: 'bramble_goblin', x: -10, z: 135, n: 4, r: 12, lvl: [11, 12] },
  // Boss hududi
  { type: 'gorrath', x: 95, z: 152, n: 1, r: 0, lvl: [12, 12], fixed: true },
  // chapter 1 story bosses
  { type: 'vargul', x: 174, z: -50, n: 1, r: 0, lvl: [7, 7], fixed: true },
  { type: 'aldren', x: -152, z: 50, n: 1, r: 0, lvl: [10, 10], fixed: true },
  { type: 'ilvira', x: -62, z: 178, n: 1, r: 0, lvl: [16, 16], fixed: true },
  // Tubsizlik qa'ri
  { type: 'grave_knight', x: DUNGEON_X, z: -40, n: 2, r: 4, lvl: [16, 17], dungeon: true },
  { type: 'frost_wraith', x: DUNGEON_X, z: -75, n: 2, r: 5, lvl: [17, 18], dungeon: true },
  { type: 'nyxara', x: DUNGEON_X, z: -120, n: 1, r: 0, lvl: [20, 20], fixed: true, dungeon: true },
  // Unutilgan katakombalar (dungeon 2)
  { type: 'crypt_spider', x: DUNGEON_X - 2, z: 280, n: 3, r: 5, lvl: [9, 10], dungeon: true },
  { type: 'bone_archer', x: DUNGEON_X + 6, z: 262, n: 3, r: 4, lvl: [9, 10], dungeon: true },
  { type: 'ruin_snake', x: DUNGEON_X - 14, z: 300, n: 3, r: 3, lvl: [10, 11], dungeon: true },
  { type: 'crypt_guard', x: DUNGEON_X, z: 318, n: 1, r: 0, lvl: [12, 12], fixed: true, dungeon: true },
  { type: 'spore_shaman', x: DUNGEON_X + 14, z: 345, n: 3, r: 4, lvl: [11, 12], dungeon: true },
  { type: 'bone_lord', x: DUNGEON_X, z: 385, n: 1, r: 0, lvl: [14, 14], fixed: true, dungeon: true },
];

// role: quest | smith | shop | guild | arena
export const NPCS = [
  { id: 'maren', name: 'Oqsoqol Marjona', title: 'Shahar oqsoqoli', x: -4, z: -10, role: 'quest', look: { body: 'peasant_f', hair: 'buns', hairColor: '#d8d2c4', alt: true, skin: 'light' } },
  { id: 'brannoc', name: 'Sardor Bahrom', title: 'Shahar soqchisi', x: 56, z: 5, role: 'quest', look: { body: 'knight', weapon: 'sword', offhand: true } },
  { id: 'hilda', name: 'Temirchi Gulnoza', title: 'Temirchi', x: 24, z: 30, role: 'smith', look: { body: 'peasant_f', hair: 'buzzedfemale', hairColor: '#5a3a22', weapon: 'axe' } },
  { id: 'oswin', name: 'Savdogar Otabek', title: 'Savdogar', x: 34, z: -6, role: 'shop', look: { body: 'barbarian', showHelmet: false } },
  { id: 'kael', name: 'Murabbiy Jasur', title: 'Arena ustasi', x: 0, z: -74, role: 'quest', look: { body: 'knight', weapon: 'greatsword', showHelmet: false } },
  { id: 'lira', name: 'Razvedkachi Laylo', title: 'Iz quvar', x: -140, z: -128, role: 'quest', look: { body: 'rogue_hooded', weapon: 'bow' } },
  { id: 'guildmaster', name: 'Gildiya ustasi Doniyor', title: 'Sarguzashtchilar gildiyasi', x: 0, z: -36, role: 'guild', look: { body: 'knight', capeColor: '#c9a227', weapon: 'sword', showHelmet: false } },
  { id: 'arbiter', name: 'Hakam Nodira', title: 'Kolizey hakami', x: -64, z: -58, role: 'arena', look: { body: 'rogue', capeColor: '#c0303a', weapon: 'sword' } },
  { id: 'harbormaster', name: 'Port boshlig\'i Farhod', title: 'Daryo porti', x: 32, z: 62, role: 'quest', look: { body: 'barbarian', weapon: 'axe' } },
  { id: 'villager', name: 'Dehqon Qodir', title: 'Tegirmonqishloq', x: 146, z: 56, role: 'quest', look: { body: 'barbarian', showHelmet: false } },
];

// Teleport stones — discovered on first visit, used from the world map
export const WAYPOINTS = [
  { id: 'wp_city', name: 'Nurobod maydoni', x: 19, z: 3 },
  { id: 'wp_arena', name: 'Mashq arenasi', x: 12, z: -70 },
  { id: 'wp_coliseum', name: 'Shon-sharaf Kolizeyi', x: -58, z: -50 },
  { id: 'wp_port', name: 'Daryo porti', x: 24, z: 66 },
  { id: 'wp_forest', name: 'Yashilzor o\'rmoni', x: 96, z: -6 },
  { id: 'wp_village', name: 'Tegirmonqishloq', x: 136, z: 72 },
  { id: 'wp_ruins', name: 'Kulrang xarobalar', x: -92, z: 14 },
  { id: 'wp_frost', name: 'Ayozcho\'qqi', x: -10, z: 120 },
  { id: 'wp_hollow', name: 'Titan chuquri', x: 70, z: 132 },
  { id: 'wp_gate', name: 'Tubsizlik darvozasi', x: -140, z: -120 },
  { id: 'wp_crypt', name: 'Katakombalar kirishi', x: -100, z: 92 },
];

export const PLAYER_SPAWN = { x: 0, z: 12 };
