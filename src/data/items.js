import { pick, rand, randInt, uid, chance } from '../core/utils.js';
import { CLASSES } from './classes.js';

export const RARITIES = [
  { id: 'common', name: 'Oddiy', color: '#d0d0d0', mult: 1.0, affixes: 0, weight: 55 },
  { id: 'uncommon', name: 'Noodatiy', color: '#4cd964', mult: 1.25, affixes: 1, weight: 28 },
  { id: 'rare', name: 'Nodir', color: '#3fa9ff', mult: 1.6, affixes: 2, weight: 12 },
  { id: 'epic', name: 'Epik', color: '#b36bff', mult: 2.1, affixes: 3, weight: 4.5 },
  { id: 'legendary', name: 'Afsonaviy', color: '#ff9a1f', mult: 3.0, affixes: 4, weight: 0.5 },
];
export const rarityById = Object.fromEntries(RARITIES.map((r) => [r.id, r]));

export const WEAPON_TYPES = {
  sword: { name: 'Qilich', icon: '🗡️', atk: 10, crit: 0.02, names: ['Uzun qilich', 'Sobil', 'Jangovar qilich', 'Shamshir'] },
  greatsword: { name: 'Katta qilich', icon: '⚔️', atk: 14, crit: 0.0, names: ['Katta qilich', 'Ikki qo\'lli qilich', 'Bahodir tig\'i', 'Jang tig\'i'] },
  dagger: { name: 'Xanjar', icon: '🔪', atk: 8, crit: 0.06, names: ['Xanjar', 'Kunai', 'Pichoq', 'Soya tig\'i'] },
  bow: { name: 'Kamon', icon: '🏹', atk: 10, crit: 0.04, names: ['Uzun kamon', 'Egik kamon', 'Ov kamoni', 'Jang kamoni'] },
  gun: { name: 'Miltiq', icon: '🔫', atk: 9, crit: 0.03, names: ['Chaqmoqli to\'pponcha', 'Sehrli to\'pponcha', 'Qo\'l to\'pi', 'Ko\'p o\'qli miltiq'] },
  staff: { name: 'Hassa', icon: '🪄', atk: 11, crit: 0.02, mp: 20, names: ['Hassa', 'Sehrli tayoq', 'Asoi', 'Kristall hassa'] },
};
export const ARMOR_TYPES = {
  offhand: { name: 'Qalqon', icon: '🛡️', def: 8, hp: 20, names: ['Kichik qalqon', 'Uchburchak qalqon', 'Minora qalqon', 'Egida'] },
  helm: { name: 'Dubulg\'a', icon: '⛑️', def: 4, hp: 15, names: ['Qalpoq', 'Dubulg\'a', 'Kapyushon', 'Toj'] },
  chest: { name: 'Zirh', icon: '🥋', def: 8, hp: 30, names: ['Kamzul', 'Sovut', 'Chopon', 'Ko\'krak zirhi'] },
  boots: { name: 'Etik', icon: '🥾', def: 3, spd: 0.15, names: ['Etik', 'Sovut etik', 'Kovush', 'Yurish etigi'] },
  ring: { name: 'Uzuk', icon: '💍', crit: 0.02, atk: 3, names: ['Uzuk', 'Halqa', 'Muhr uzuk', 'Kumush halqa'] },
};
const PREFIX = ['Yaltiroq', 'Qadimiy', 'Shafqatsiz', 'Chaqqon', 'Runali', 'Zarhal', 'Yovvoyi', 'Muqaddas', 'Soya', 'Bo\'ron'];
const SUFFIX = ['(Tulki)', '(Cho\'g\')', '(Ayiq)', '(Tong)', '(To\'lqin)', '(Vayronlik)', '(Aks-sado)', '(Burgut)'];
const AFFIX_POOL = [
  { stat: 'atk', base: 3, per: 0.6 }, { stat: 'def', base: 2, per: 0.5 }, { stat: 'hp', base: 15, per: 4 },
  { stat: 'crit', base: 0.02, per: 0.002 }, { stat: 'mp', base: 10, per: 2 }, { stat: 'spd', base: 0.1, per: 0.01 },
];

export const MATERIALS = {
  iron_ore: { name: 'Temir ruda', icon: '⛏️', rarity: 'common', value: 8, desc: 'Yasash va kuchaytirish uchun kerak.' },
  beast_hide: { name: 'Hayvon terisi', icon: '🟫', rarity: 'common', value: 6, desc: 'Yovvoyi hayvonlarning qalin terisi.' },
  arcane_dust: { name: 'Sehrli chang', icon: '✨', rarity: 'uncommon', value: 10, desc: 'Sehrdan qolgan yaltiroq chang.' },
  spirit_essence: { name: 'Ruh mohiyati', icon: '🔷', rarity: 'rare', value: 40, desc: 'Elita monstrlardan tushadi.' },
  ancient_core: { name: 'Qadimiy yadro', icon: '🟠', rarity: 'epic', value: 300, desc: 'Tosh Titanning hali iliq yuragi.' },
  moon_lily: { name: 'Oy nilufari', icon: '🪷', rarity: 'uncommon', value: 25, desc: 'Yorug\'lik taratuvchi sirli o\'simlik. Tabiblar undan iksir tayyorlaydi.' },
  void_heart: { name: 'Bo\'shliq yuragi', icon: '🟣', rarity: 'legendary', value: 600, desc: 'Bo\'shliq Malikasining urib turgan parchasi.' },
};
export const CONSUMABLES = {
  hp_potion: { name: 'HP iksiri', icon: '🧪', rarity: 'common', value: 12, desc: '40% HP tiklaydi. Tugma: Z', heal: 0.4 },
  mp_potion: { name: 'MP iksiri', icon: '💧', rarity: 'common', value: 12, desc: '50% MP/Energiya tiklaydi. Tugma: X', mana: 0.5 },
};

export function makeMaterial(id, qty = 1) {
  const m = MATERIALS[id];
  return { uid: uid(), kind: 'material', id, name: m.name, icon: m.icon, rarity: m.rarity, value: m.value, desc: m.desc, stackable: true, qty };
}
export function makeConsumable(id, qty = 1) {
  const c = CONSUMABLES[id];
  return { uid: uid(), kind: 'consumable', id, name: c.name, icon: c.icon, rarity: c.rarity, value: c.value, desc: c.desc, stackable: true, qty };
}

export function rollRarity(bonus = 0) {
  const total = RARITIES.reduce((s, r, i) => s + r.weight * (i > 0 ? 1 + bonus : 1), 0);
  let x = Math.random() * total;
  for (let i = 0; i < RARITIES.length; i++) {
    const w = RARITIES[i].weight * (i > 0 ? 1 + bonus : 1);
    if ((x -= w) <= 0) return RARITIES[i].id;
  }
  return 'common';
}

// Generate a random piece of equipment scaled to level.
// slot: 'weapon' | 'offhand' | 'helm' | 'chest' | 'boots' | 'ring' ; wtype for weapons
export function generateEquipment(level, { rarity, slot, wtype, classId } = {}) {
  rarity = rarity || rollRarity();
  const r = rarityById[rarity];
  if (!slot) slot = chance(0.5) ? 'weapon' : pick(['offhand', 'helm', 'chest', 'boots', 'ring']);
  const lvlScale = 1 + (level - 1) * 0.16;
  const stats = {};
  let name, icon;
  if (slot === 'weapon') {
    if (!wtype) {
      const allowed = classId && chance(0.7) ? CLASSES[classId].allowed : Object.keys(WEAPON_TYPES);
      wtype = pick(allowed);
    }
    const w = WEAPON_TYPES[wtype];
    stats.atk = Math.round(w.atk * lvlScale * r.mult);
    if (w.crit) stats.crit = +(w.crit * r.mult).toFixed(3);
    if (w.mp) stats.mp = Math.round(w.mp * lvlScale);
    name = pick(w.names); icon = w.icon;
  } else {
    const a = ARMOR_TYPES[slot];
    for (const k of ['def', 'hp', 'spd', 'crit', 'atk']) {
      if (a[k] == null) continue;
      stats[k] = k === 'crit' || k === 'spd' ? +(a[k] * r.mult).toFixed(3) : Math.round(a[k] * lvlScale * r.mult);
    }
    name = pick(a.names); icon = a.icon;
  }
  for (let i = 0; i < r.affixes; i++) {
    const af = pick(AFFIX_POOL);
    const v = af.base + af.per * level;
    stats[af.stat] = +((stats[af.stat] || 0) + (af.stat === 'crit' || af.stat === 'spd' ? +v.toFixed(3) : Math.round(v))).toFixed(3);
  }
  if (r.affixes >= 1) name = pick(PREFIX) + ' ' + name.toLowerCase();
  if (r.affixes >= 3) name += ' ' + pick(SUFFIX);
  return {
    uid: uid(), kind: 'equipment', slot, wtype: slot === 'weapon' ? wtype : null,
    name, icon, rarity, level, upgrade: 0, base: stats,
    value: Math.round((10 + level * 6) * r.mult * r.mult),
  };
}

// ---------- Legendary transforming weapon: "Myriad Arm" ----------
// An original all-purpose weapon that shifts between five combat forms.
export const MYRIAD_FORMS = [
  { id: 'blade', name: 'Tig\' formasi', icon: '🗡️', color: 0x7fe0ff, style: 'sword', bonus: { atk: 0.1 },
    art: { name: 'Prizma kesishi', type: 'slash', anim: 'slash', range: 5, arc: 240, mult: 3.2, color: 0x7fe0ff, cd: 8, cost: 15 },
    desc: 'Muvozanatli qilich zarbalari. San\'at: Prizma kesishi — ulkan keng zarba.' },
  { id: 'lance', name: 'Nayza formasi', icon: '🔱', color: 0xffe27a, style: 'lance', bonus: { crit: 0.15 },
    art: { name: 'Kometa sanchig\'i', type: 'dash', anim: 'thrust', distance: 13, width: 2.4, mult: 3.0, iframes: true, color: 0xffe27a, cd: 8, cost: 15 },
    desc: 'Uzoq sanchishlar, krit +15%. San\'at: Kometa sanchig\'i hamlasi.' },
  { id: 'cannon', name: 'To\'p formasi', icon: '💥', color: 0xff7a3d, style: 'cannon', bonus: { atk: 0.05 },
    art: { name: 'Quyosh snaryadi', type: 'projectile', anim: 'shoot', shape: 'orb', speed: 30, range: 34, radius: 1, explode: 6, mult: 4.0, color: 0xff7a3d, cd: 9, cost: 20 },
    desc: 'Uzoqdan portlovchi o\'qlar. San\'at: Quyosh snaryadi.' },
  { id: 'aegis', name: 'Egida formasi', icon: '🛡️', color: 0xb9f6ca, style: 'aegis', bonus: { def: 0.6 }, awakened: true,
    art: { name: 'Qo\'rg\'on to\'lqini', type: 'shield', anim: 'cast', shield: 0.5, duration: 6, color: 0xb9f6ca, cd: 16, cost: 15, nova: { radius: 6, mult: 1.8, knockback: 8 } },
    desc: 'Himoya +60%, deyarli mukammal blok. San\'at: qalqon + zarba to\'lqini.' },
  { id: 'scythe', name: 'O\'roq formasi', icon: '🌙', color: 0xd28cff, style: 'scythe', bonus: { lifesteal: 0.08 }, awakened: true,
    art: { name: 'Oy o\'rog\'i', type: 'nova', anim: 'spin', radius: 6.5, mult: 1.1, ticks: 4, tickInterval: 0.15, color: 0xd28cff, cd: 10, cost: 20, heal: 0.08 },
    desc: 'Keng o\'roq zarbalari, 8% hayot so\'rish. San\'at: Oy o\'rog\'i aylanishi.' },
];
export const MYRIAD_STYLES = {
  lance: { kind: 'melee', range: 4.8, arc: 50, mult: 1.15, time: 0.42, hitAt: 0.5, combo: 3, sfx: 'swing' },
  cannon: { kind: 'ranged', shape: 'orb', speed: 34, range: 32, mult: 1.25, time: 0.6, hitAt: 0.45, combo: 1, explode: 2.5, sfx: 'gunHeavy', color: 0xff7a3d },
  aegis: { kind: 'melee', range: 3.0, arc: 140, mult: 0.95, time: 0.45, hitAt: 0.45, combo: 3, sfx: 'swing' },
  scythe: { kind: 'melee', range: 4.4, arc: 260, mult: 1.1, time: 0.55, hitAt: 0.5, combo: 2, sfx: 'swingHeavy' },
};
export const MYRIAD_HEAVY = {
  lance: { kind: 'melee', range: 6.5, arc: 40, mult: 2.8, time: 0.8, hitAt: 0.55, critBonus: 0.2, sfx: 'swingHeavy' },
  cannon: { kind: 'ranged', shape: 'orb', speed: 26, range: 32, mult: 3.0, time: 1.0, hitAt: 0.6, explode: 5, knockback: 6, sfx: 'gunHeavy', color: 0xffa040 },
  aegis: { kind: 'melee', range: 5.5, arc: 360, mult: 2.0, time: 0.9, hitAt: 0.55, knockback: 10, stun: 1.0, sfx: 'swingHeavy' },
  scythe: { kind: 'melee', range: 5.0, arc: 360, mult: 2.5, time: 0.9, hitAt: 0.55, sfx: 'swingHeavy' },
};
export function makeMyriadArm(level = 12) {
  return {
    uid: uid(), kind: 'equipment', slot: 'weapon', wtype: 'myriad', legendary: true,
    name: 'Ming Qiyofa', icon: '🌠', rarity: 'legendary', level, upgrade: 0,
    base: { atk: Math.round(40 + level * 4), crit: 0.08, hp: 60, def: 6 },
    awakened: false, value: 2500,
    desc: 'O\'zgaruvchan qotishmadan yasalgan tirik qurol. TAB — formani almashtirish, R — Forma San\'ati. Barcha klasslar ishlata oladi.',
  };
}

export function itemStats(item) {
  if (!item || !item.base) return {};
  const m = 1 + 0.1 * (item.upgrade || 0);
  const out = {};
  for (const [k, v] of Object.entries(item.base)) out[k] = k === 'crit' || k === 'spd' ? +(v * (1 + 0.05 * (item.upgrade || 0))).toFixed(3) : Math.round(v * m);
  return out;
}

export const RECIPES = [
  { id: 'hp_potion', name: 'HP iksiri x3', icon: '🧪', needs: { beast_hide: 2 }, gold: 15, make: () => makeConsumable('hp_potion', 3) },
  { id: 'mp_potion', name: 'MP iksiri x3', icon: '💧', needs: { arcane_dust: 2 }, gold: 15, make: () => makeConsumable('mp_potion', 3) },
  { id: 'forged_weapon', name: 'Yasalgan qurol (Nodir)', icon: '⚒️', needs: { iron_ore: 5, beast_hide: 2 }, gold: 150, make: (p) => generateEquipment(p.level, { rarity: 'rare', slot: 'weapon', wtype: CLASSES[p.classId].weapon }) },
  { id: 'forged_armor', name: 'Yasalgan zirh (Nodir)', icon: '🥋', needs: { iron_ore: 5, beast_hide: 3 }, gold: 150, make: (p) => generateEquipment(p.level, { rarity: 'rare', slot: pick(['helm', 'chest', 'boots']) }) },
  { id: 'kite_shield', name: 'Qalqon (Nodir)', icon: '🛡️', needs: { iron_ore: 6 }, gold: 120, make: (p) => generateEquipment(p.level, { rarity: 'rare', slot: 'offhand' }) },
  { id: 'master_weapon', name: 'Usta qurol (Epik)', icon: '🌟', needs: { iron_ore: 8, spirit_essence: 3, arcane_dust: 3 }, gold: 600, make: (p) => generateEquipment(p.level, { rarity: 'epic', slot: 'weapon', wtype: CLASSES[p.classId].weapon }) },
  { id: 'myriad_arm', name: 'Ming Qiyofa (Afsonaviy)', icon: '🌠', needs: { ancient_core: 1, spirit_essence: 4, iron_ore: 8 }, gold: 1000, make: (p) => makeMyriadArm(p.level) },
  { id: 'awaken_myriad', name: 'Ming Qiyofani uyg\'otish', icon: '🌌', needs: { void_heart: 1 }, gold: 1500, special: 'awaken', desc: 'Egida va O\'roq formalarini ochadi (asosiy statlar +25%).' },
];
