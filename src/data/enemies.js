// Monster definitions. Stats are for level 1 and scale with level.
export const ENEMIES = {
  // ---- normal ----
  moss_blob: { name: 'O\'rmon tulkisi', tier: 'normal', model: 'slime', color: 0x6ccf4a, hp: 60, atk: 7, def: 2, speed: 3.6, aggro: 12, range: 1.8, cd: 1.6, style: 'melee', xp: 18, gold: [2, 6], drops: { beast_hide: 0.25, arcane_dust: 0.1 } },
  thornfang: { name: 'Tikantish bo\'ri', tier: 'normal', model: 'wolf', color: 0x7a6a5a, hp: 85, atk: 10, def: 3, speed: 7.8, aggro: 18, range: 2.2, cd: 1.3, style: 'melee', xp: 24, gold: [3, 8], drops: { beast_hide: 0.5 } },
  bramble_goblin: { name: 'Yo\'l qaroqchisi', tier: 'normal', model: 'goblin', color: 0x5f8f3a, hp: 95, atk: 12, def: 4, speed: 5.6, aggro: 15, range: 2.0, cd: 1.4, style: 'melee', xp: 28, gold: [5, 12], drops: { iron_ore: 0.35 } },
  bone_archer: { name: 'Qaroqchi kamonchi', tier: 'normal', model: 'skeleton', color: 0xe8e2cf, hp: 80, atk: 12, def: 3, speed: 4.6, aggro: 24, range: 18, keep: 10, cd: 2.0, style: 'ranged', proj: { shape: 'arrow', speed: 30, color: 0xddddcc }, xp: 30, gold: [5, 12], drops: { iron_ore: 0.3 } },
  spore_shaman: { name: 'Qon shomoni', tier: 'normal', model: 'mushroom', color: 0xb84ad6, hp: 90, atk: 13, def: 3, speed: 4.2, aggro: 22, range: 16, keep: 9, cd: 2.4, style: 'ranged', proj: { shape: 'orb', speed: 18, color: 0xd28cff, explode: 2.5 }, xp: 32, gold: [6, 14], drops: { arcane_dust: 0.5 } },
  // ---- elite ----
  ironhide_boar: { name: 'Temirshox buqa', tier: 'elite', model: 'boar', color: 0x6b4a3a, hp: 420, atk: 18, def: 8, speed: 6.0, aggro: 20, range: 2.6, cd: 1.8, style: 'charger', xp: 140, gold: [30, 60], scale: 1.0, drops: { beast_hide: 1, spirit_essence: 0.6 }, equipChance: 0.6 },
  grave_knight: { name: 'Qora ritsar', tier: 'elite', model: 'knight', color: 0x3a3f4a, hp: 520, atk: 22, def: 12, speed: 4.8, aggro: 20, range: 3.2, cd: 2.0, style: 'heavy', xp: 170, gold: [40, 80], scale: 1.35, drops: { iron_ore: 1, spirit_essence: 0.7 }, equipChance: 0.7 },
  frost_wraith: { name: 'Ayoz arvohi', tier: 'elite', model: 'wraith', color: 0x9fe8ff, hp: 450, atk: 24, def: 8, speed: 5.0, aggro: 26, range: 17, keep: 10, cd: 2.2, style: 'caster', proj: { shape: 'orb', speed: 22, color: 0xbff4ff, explode: 3, slow: 2 }, xp: 190, gold: [40, 90], scale: 1.2, drops: { arcane_dust: 1, spirit_essence: 0.7 }, equipChance: 0.7 },
  // ---- bosses ----
  gorrath: { name: 'Gorrat — Tosh Titan', tier: 'boss', model: 'golem', color: 0x8a8478, hp: 5200, atk: 30, def: 14, speed: 4.6, aggro: 22, range: 4.5, cd: 2.2, style: 'boss_titan', xp: 1800, gold: [400, 600], scale: 1.0, drops: { ancient_core: 1, iron_ore: 1, spirit_essence: 1 }, equipChance: 1, guaranteedRarity: 'epic', respawn: 120 },
  nyxara: { name: 'Niksara — Bo\'shliq Malikasi', tier: 'boss', model: 'sorceress', color: 0x7b2cbf, hp: 9500, atk: 36, def: 16, speed: 5.0, aggro: 30, range: 16, cd: 1.9, style: 'boss_void', xp: 4200, gold: [900, 1300], scale: 1.0, drops: { void_heart: 1, spirit_essence: 1 }, equipChance: 1, guaranteedRarity: 'legendary', respawn: 150 },
  // ---- phase 2 monsters ----
  forest_wasp: { name: 'Qizil tulki', tier: 'normal', model: 'wasp', color: 0xffc83a, hp: 70, atk: 11, def: 2, speed: 6.5, aggro: 16, range: 2.0, cd: 1.2, style: 'melee', xp: 26, gold: [3, 8], drops: { arcane_dust: 0.25 } },
  ruin_snake: { name: 'Xaroba talonchisi', tier: 'normal', model: 'snake', color: 0x6a8a3a, hp: 85, atk: 13, def: 3, speed: 5.2, aggro: 14, range: 2.0, cd: 1.4, style: 'melee', xp: 30, gold: [4, 10], drops: { beast_hide: 0.4 } },
  crypt_spider: { name: 'Katakomba guli', tier: 'normal', model: 'spider_big', color: 0x3a3a44, hp: 140, atk: 15, def: 5, speed: 5.5, aggro: 16, range: 2.6, cd: 1.5, style: 'melee', xp: 40, gold: [6, 14], drops: { arcane_dust: 0.4 } },
  crypt_guard: { name: 'Qabr qo\'riqchisi (Mini-boss)', tier: 'elite', model: 'crypt_guard', color: 0x5a4a3a, hp: 1600, atk: 26, def: 12, speed: 4.6, aggro: 18, range: 3.6, cd: 1.8, style: 'heavy', xp: 600, gold: [120, 200], drops: { spirit_essence: 1, iron_ore: 1 }, equipChance: 1, guaranteedRarity: 'rare', respawn: 90 },
  // chapter 1 story bosses (the Fading Heart)
  vargul: { name: 'Vargul — Soya Bo\'ri', tier: 'boss', model: 'dire_wolf', color: 0x2a2226, hp: 3400, atk: 24, def: 10, speed: 6.4, aggro: 22, range: 4.2, cd: 1.6, style: 'boss_titan', xp: 1100, gold: [220, 340], drops: { spirit_essence: 1 }, equipChance: 1, guaranteedRarity: 'rare', respawn: 180, story: true },
  aldren: { name: 'Ser Aldren — Qulagan Chempion', tier: 'boss', model: 'fallen_knight', color: 0x3a3a44, hp: 6200, atk: 30, def: 18, speed: 4.6, aggro: 24, range: 4.5, cd: 1.9, style: 'boss_titan', xp: 2300, gold: [450, 700], drops: { ancient_core: 1, iron_ore: 2 }, equipChance: 1, guaranteedRarity: 'epic', respawn: 180, story: true },
  ilvira: { name: 'Ilvira — So\'ngan Nur', tier: 'boss', model: 'dimmed_light', color: 0xe8dcb8, hp: 8800, atk: 34, def: 15, speed: 4.8, aggro: 28, range: 16, cd: 1.8, style: 'boss_void', xp: 3600, gold: [700, 1000], drops: { spirit_essence: 2, arcane_dust: 1 }, equipChance: 1, guaranteedRarity: 'legendary', respawn: 200, story: true },
  bone_lord: { name: 'Suyak Qiroli Morvan', tier: 'boss', model: 'bone_lord', color: 0xd8d0b8, hp: 7000, atk: 30, def: 14, speed: 4.4, aggro: 24, range: 14, cd: 2.0, style: 'boss_bonelord', xp: 2600, gold: [500, 800], drops: { spirit_essence: 1, arcane_dust: 1 }, equipChance: 1, guaranteedRarity: 'epic', respawn: 150 },
  // ---- special ----
  void_spawn: { name: 'Bo\'shliq soyasi', tier: 'normal', model: 'voidling', color: 0x3c096c, hp: 120, atk: 16, def: 4, speed: 6.5, aggro: 40, range: 1.9, cd: 1.3, style: 'melee', xp: 20, gold: [0, 4], drops: {}, noRespawn: true },
  training_dummy: { name: 'Mashq qo\'g\'irchog\'i', tier: 'dummy', model: 'dummy', color: 0xc8a165, hp: 300, atk: 0, def: 0, speed: 0, aggro: 0, range: 0, cd: 99, style: 'dummy', xp: 6, gold: [0, 0], drops: {}, respawn: 4 },
};

export function scaledStats(def, level) {
  return {
    maxHp: Math.round(def.hp * (1 + 0.28 * (level - 1))),
    atk: def.atk * (1 + 0.17 * (level - 1)),
    def: def.def * (1 + 0.12 * (level - 1)),
  };
}
