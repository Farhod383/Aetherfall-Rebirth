// Eight original classes. Each skill is data-driven; SkillSystem
// interprets `type` (slash, nova, dash, projectile, ground, beam, buff,
// heal, shield, zone, leap) plus optional status modifiers.
//
// Shared fields: mult = damage multiplier of ATK, cost = resource cost,
// cd = cooldown seconds, unlock = character level that unlocks it.

const S = (o) => ({ ticks: 1, tickInterval: 0.25, ...o });

export const RESOURCE = { mana: { name: 'MP', color: '#3d7bff' }, energy: { name: 'Energiya', color: '#f0b429' } };

export const ATTACK_STYLES = {
  sword:      { kind: 'melee', range: 3.2, arc: 130, mult: 1.0, time: 0.42, hitAt: 0.45, combo: 3, sfx: 'swing' },
  greatsword: { kind: 'melee', range: 3.8, arc: 160, mult: 1.35, time: 0.62, hitAt: 0.5, combo: 3, sfx: 'swingHeavy' },
  dagger:     { kind: 'melee', range: 2.6, arc: 100, mult: 0.72, time: 0.28, hitAt: 0.45, combo: 4, sfx: 'swing' },
  bow:        { kind: 'ranged', shape: 'arrow', speed: 46, range: 36, mult: 1.0, time: 0.5, hitAt: 0.6, combo: 1, sfx: 'bow', color: 0xffe9b0 },
  gun:        { kind: 'ranged', shape: 'bullet', speed: 70, range: 32, mult: 0.8, time: 0.3, hitAt: 0.3, combo: 2, sfx: 'gun', color: 0xffd36b },
  staff:      { kind: 'ranged', shape: 'orb', speed: 30, range: 30, mult: 1.0, time: 0.55, hitAt: 0.55, combo: 1, sfx: 'magic', color: 0x9fd0ff },
};
// Heavy (right mouse) variants per weapon style
export const HEAVY_STYLES = {
  sword:      { kind: 'melee', range: 3.8, arc: 220, mult: 2.2, time: 0.8, hitAt: 0.55, knockback: 6, sfx: 'swingHeavy' },
  greatsword: { kind: 'melee', range: 4.6, arc: 360, mult: 2.8, time: 1.0, hitAt: 0.6, knockback: 8, sfx: 'swingHeavy' },
  dagger:     { kind: 'melee', range: 3.0, arc: 120, mult: 1.9, time: 0.55, hitAt: 0.5, critBonus: 0.35, sfx: 'swing' },
  bow:        { kind: 'ranged', shape: 'arrow', speed: 70, range: 45, mult: 2.6, time: 0.9, hitAt: 0.75, pierce: true, sfx: 'bow', color: 0xfff1a8 },
  gun:        { kind: 'ranged', shape: 'bullet', speed: 60, range: 14, mult: 0.75, time: 0.7, hitAt: 0.35, count: 5, spread: 35, knockback: 5, sfx: 'gunHeavy', color: 0xffb347 },
  staff:      { kind: 'ranged', shape: 'orb', speed: 22, range: 30, mult: 2.2, time: 0.9, hitAt: 0.6, explode: 3, sfx: 'magicHeavy', color: 0xd59bff },
};

export const CLASSES = {
  swordsman: {
    name: 'Qilichboz', icon: '⚔️', resource: 'energy', weapon: 'sword', allowed: ['sword', 'greatsword'], offhand: true,
    desc: 'Chaqqon duelchi: tezkor qilich zarbalarini halokatli qilich to\'lqinlariga ulaydi.',
    color: '#ff5a5a', outfit: '#c0303a',
    base: { hp: 180, mp: 100, atk: 22, def: 10, crit: 0.08, spd: 7.2 },
    grow: { hp: 22, atk: 3.2, def: 1.4 },
    skills: [
      S({ id: 'sw1', name: 'Ko\'tarilgan zarba', icon: '🗡️', type: 'slash', anim: 'slash', range: 3.8, arc: 170, mult: 1.7, cost: 12, cd: 3.5, unlock: 1, color: 0xff6b6b, desc: 'Pastdan yuqoriga zarba, dushmanni orqaga uloqtiradi.', knockback: 5 }),
      S({ id: 'sw2', name: 'Quyun', icon: '🌀', type: 'nova', anim: 'spin', radius: 4.5, mult: 0.75, ticks: 4, tickInterval: 0.18, cost: 20, cd: 8, unlock: 1, color: 0xffa07a, desc: 'Aylanib, atrofdagi dushmanlarga 4 marta uradi.' }),
      S({ id: 'sw3', name: 'Tig\' hamlasi', icon: '💨', type: 'dash', anim: 'thrust', distance: 9, width: 2.2, mult: 1.8, cost: 15, cd: 7, unlock: 2, color: 0xffffff, desc: 'Oldinga otilib, yo\'ldagi dushmanlarni kesib o\'tadi.', iframes: true }),
      S({ id: 'sw4', name: 'Xoch zarba', icon: '✖️', type: 'slash', anim: 'slash', range: 3.6, arc: 120, mult: 1.25, ticks: 2, tickInterval: 0.15, cost: 14, cd: 5, unlock: 3, color: 0xff4d4d, desc: 'Ikki marta kesishgan zarba.' }),
      S({ id: 'sw5', name: 'Jang hayqirig\'i', icon: '📯', type: 'buff', anim: 'cast', duration: 10, buff: { atk: 0.3 }, cost: 20, cd: 24, unlock: 5, color: 0xffd700, desc: '10 soniya davomida hujum +30%.' }),
      S({ id: 'sw6', name: 'Qilich to\'lqini', icon: '🌊', type: 'projectile', anim: 'slash', shape: 'wave', speed: 26, range: 22, radius: 1.6, pierce: true, mult: 2.0, cost: 18, cd: 9, unlock: 7, color: 0x9fe8ff, desc: 'Teshib o\'tuvchi po\'lat yarim oyni otadi.' }),
      S({ id: 'sw7', name: 'Yer yorg\'ich', icon: '⛰️', type: 'beam', anim: 'slam', length: 13, width: 2.4, mult: 3.0, stun: 1.2, cost: 28, cd: 14, unlock: 9, color: 0xc89b6d, desc: 'Yerni chiziq bo\'ylab yorib, dushmanlarni karaxt qiladi.' }),
      S({ id: 'sw8', name: 'Ming qilich', icon: '✴️', type: 'nova', anim: 'spin', radius: 6.5, mult: 0.7, ticks: 8, tickInterval: 0.15, cost: 40, cd: 30, unlock: 12, color: 0xff2e63, desc: 'Ultimate: atrofingizda 8 ta qilich zarbasi bo\'roni.' }),
    ],
  },
  mage: {
    name: 'Sehrgar', icon: '🔮', resource: 'mana', weapon: 'staff', allowed: ['staff'],
    desc: 'Sehrli olov va muz ustasi. Nozik, lekin zarbasi juda kuchli.',
    color: '#6aa0ff', outfit: '#2f4fb0',
    base: { hp: 130, mp: 160, atk: 26, def: 6, crit: 0.07, spd: 6.8 },
    grow: { hp: 15, atk: 3.8, def: 0.9 },
    skills: [
      S({ id: 'mg1', name: 'Sehrli o\'q', icon: '✨', type: 'projectile', anim: 'cast', shape: 'orb', speed: 38, range: 32, radius: 0.6, mult: 1.4, cost: 8, cd: 1.2, unlock: 1, color: 0xb388ff, desc: 'Tezkor sehrli energiya o\'qi.' }),
      S({ id: 'mg2', name: 'Olov shari', icon: '🔥', type: 'projectile', anim: 'cast', shape: 'orb', speed: 26, range: 30, radius: 0.8, explode: 3.2, burn: 4, mult: 2.0, cost: 18, cd: 5, unlock: 1, color: 0xff7b2e, desc: 'Tekkanda portlaydi va yondiradi.' }),
      S({ id: 'mg3', name: 'Muz portlashi', icon: '❄️', type: 'nova', anim: 'cast', radius: 6, mult: 1.2, slow: 3, cost: 20, cd: 10, unlock: 2, color: 0x8fe3ff, desc: 'Yaqindagi dushmanlarni muzlatib, sekinlashtiradi.' }),
      S({ id: 'mg4', name: 'Teleport', icon: '🌌', type: 'dash', anim: 'cast', distance: 10, mult: 0, teleport: true, iframes: true, cost: 15, cd: 8, unlock: 3, color: 0xc7a0ff, desc: 'Oldinga teleport bo\'ladi.' }),
      S({ id: 'mg5', name: 'Sehrli raketalar', icon: '💫', type: 'projectile', anim: 'cast', shape: 'orb', speed: 30, range: 30, radius: 0.5, count: 5, spread: 30, homing: true, mult: 0.75, cost: 22, cd: 7, unlock: 5, color: 0xe08cff, desc: 'Nishonni o\'zi topadigan 5 ta raketa.' }),
      S({ id: 'mg6', name: 'Zanjir chaqmoq', icon: '⚡', type: 'beam', anim: 'cast', length: 18, width: 2, mult: 2.2, stun: 0.4, cost: 24, cd: 8, unlock: 7, color: 0xa0e9ff, desc: 'Chiziq bo\'ylab teshib o\'tuvchi chaqmoq.' }),
      S({ id: 'mg7', name: 'MP qalqoni', icon: '🛡️', type: 'shield', anim: 'cast', shield: 0.35, duration: 8, cost: 25, cd: 20, unlock: 9, color: 0x6aa8ff, desc: 'Maks. HP ning 35% iga teng zararni yutadi.' }),
      S({ id: 'mg8', name: 'Meteorit', icon: '☄️', type: 'ground', anim: 'cast', distance: 11, radius: 6, delay: 1.1, mult: 5.0, burn: 5, cost: 45, cd: 28, unlock: 12, color: 0xff4500, desc: 'Ultimate: osmondan meteorit tushiradi.' }),
    ],
  },
  archer: {
    name: 'Kamonchi', icon: '🏹', resource: 'energy', weapon: 'bow', allowed: ['bow'],
    desc: 'Uzoqdan uradigan ovchi: tuzoqlar, o\'q yomg\'iri va chaqqon sakrashlar.',
    color: '#6cd46c', outfit: '#2f8b43',
    base: { hp: 150, mp: 100, atk: 23, def: 7, crit: 0.12, spd: 7.4 },
    grow: { hp: 17, atk: 3.4, def: 1.0 },
    skills: [
      S({ id: 'ar1', name: 'Kuchli o\'q', icon: '🎯', type: 'projectile', anim: 'shoot', shape: 'arrow', speed: 60, range: 40, radius: 0.6, pierce: true, mult: 2.0, cost: 10, cd: 3, unlock: 1, color: 0xfff1a8, desc: 'Teshib o\'tuvchi o\'q.' }),
      S({ id: 'ar2', name: 'Ko\'p o\'q', icon: '🎇', type: 'projectile', anim: 'shoot', shape: 'arrow', speed: 48, range: 30, radius: 0.5, count: 5, spread: 40, mult: 1.0, cost: 15, cd: 5, unlock: 1, color: 0xfff1a8, desc: 'Yelpig\'ich shaklida 5 ta o\'q.' }),
      S({ id: 'ar3', name: 'Orqaga salto', icon: '🤸', type: 'dash', anim: 'dodge', distance: -8, mult: 0, iframes: true, cost: 10, cd: 6, unlock: 2, color: 0xaaffaa, desc: 'Xavfdan orqaga sakrab qochadi.' }),
      S({ id: 'ar4', name: 'Zaharli o\'q', icon: '🐍', type: 'projectile', anim: 'shoot', shape: 'arrow', speed: 50, range: 35, radius: 0.6, poison: 5, mult: 1.3, cost: 14, cd: 6, unlock: 3, color: 0x7cff4d, desc: 'Nishonni asta-sekin zaharlaydi.' }),
      S({ id: 'ar5', name: 'Burgut ko\'zi', icon: '🦅', type: 'buff', anim: 'cast', duration: 10, buff: { crit: 0.3 }, cost: 20, cd: 22, unlock: 5, color: 0xffe066, desc: '10 soniya davomida kritik ehtimol +30%.' }),
      S({ id: 'ar6', name: 'O\'q yomg\'iri', icon: '🌧️', type: 'ground', anim: 'shoot', distance: 12, radius: 5, delay: 0.5, ticks: 6, tickInterval: 0.25, mult: 0.6, cost: 24, cd: 14, unlock: 7, color: 0xfff1a8, desc: 'Hududga o\'qlar yog\'diradi.' }),
      S({ id: 'ar7', name: 'Tuzoq', icon: '🪤', type: 'zone', anim: 'cast', distance: 3, radius: 3.2, duration: 8, trigger: true, mult: 2.0, stun: 2.0, cost: 16, cd: 12, unlock: 9, color: 0x9b7653, desc: 'Dushmanni ushlab qoluvchi va zarar beruvchi tuzoq.' }),
      S({ id: 'ar8', name: 'Bo\'ron zalpi', icon: '🌪️', type: 'projectile', anim: 'shoot', shape: 'arrow', speed: 55, range: 34, radius: 0.5, count: 15, spread: 75, mult: 0.85, cost: 40, cd: 26, unlock: 12, color: 0xb8ffea, desc: 'Ultimate: keng bo\'ronda 15 ta o\'q.' }),
    ],
  },
  assassin: {
    name: 'Soya qotili', icon: '🗡️', resource: 'energy', weapon: 'dagger', allowed: ['dagger'],
    desc: 'Soyada uradigan jangchi: o\'ldiruvchi kritlar, ko\'rinmaslik va chaqmoqdek tezlik.',
    color: '#b05aff', outfit: '#3a2450',
    base: { hp: 145, mp: 100, atk: 24, def: 7, crit: 0.18, spd: 7.9 },
    grow: { hp: 16, atk: 3.6, def: 0.9 },
    skills: [
      S({ id: 'as1', name: 'Soya sanchig\'i', icon: '🔪', type: 'slash', anim: 'thrust', range: 3.2, arc: 70, mult: 2.0, critBonus: 0.25, cost: 10, cd: 3, unlock: 1, color: 0xb266ff, desc: 'Aniq sanchish, kritik ehtimoli yuqori.' }),
      S({ id: 'as2', name: 'Soya qadami', icon: '👤', type: 'dash', anim: 'thrust', distance: 10, width: 2, mult: 1.4, iframes: true, cost: 15, cd: 6, unlock: 1, color: 0x6c3483, desc: 'Dushmanlar orasidan otilib o\'tadi.' }),
      S({ id: 'as3', name: 'Pichoq yelpig\'ichi', icon: '🌸', type: 'projectile', anim: 'spin', shape: 'bullet', speed: 34, range: 12, radius: 0.5, count: 12, spread: 360, mult: 0.9, cost: 18, cd: 7, unlock: 2, color: 0xd7bde2, desc: 'Pichoqlar har tomonga uchadi.' }),
      S({ id: 'as4', name: 'Zaharli tig\'', icon: '🧪', type: 'buff', anim: 'cast', duration: 12, buff: { atk: 0.2, crit: 0.15 }, cost: 15, cd: 20, unlock: 3, color: 0x7cff4d, desc: '12 soniya: hujum +20%, krit +15%.' }),
      S({ id: 'as5', name: 'G\'oyib bo\'lish', icon: '🌫️', type: 'buff', anim: 'cast', duration: 4, buff: { crit: 1.0, spd: 0.3 }, stealth: true, cost: 20, cd: 22, unlock: 5, color: 0x555555, desc: 'Ko\'rinmas bo\'lasiz: dushmanlar sizni yo\'qotadi, 4 soniya kafolatli krit.' }),
      S({ id: 'as6', name: 'Qiyma zarba', icon: '🩸', type: 'slash', anim: 'slash', range: 3.2, arc: 110, mult: 0.9, ticks: 4, tickInterval: 0.1, cost: 22, cd: 9, unlock: 7, color: 0xff1744, desc: 'To\'rtta tezkor kesish.' }),
      S({ id: 'as7', name: 'Tutun bombasi', icon: '💣', type: 'zone', anim: 'cast', distance: 0, radius: 5, duration: 5, ticks: 10, tickInterval: 0.5, mult: 0.4, slow: 1, cost: 18, cd: 16, unlock: 9, color: 0x777777, desc: 'Bo\'g\'uvchi tutun sekinlashtiradi va zarar beradi.' }),
      S({ id: 'as8', name: 'O\'lim nilufari', icon: '🪷', type: 'nova', anim: 'spin', radius: 6, mult: 1.0, ticks: 6, tickInterval: 0.12, critBonus: 0.2, cost: 40, cd: 28, unlock: 12, color: 0xe040fb, desc: 'Ultimate: aylanuvchi tig\' raqsi.' }),
    ],
  },
  gunner: {
    name: 'Miltiqchi', icon: '🔫', resource: 'energy', weapon: 'gun', allowed: ['gun'],
    desc: 'Sehr-texnika merganchisi: portlovchilar va orbital o\'t yordami.',
    color: '#ff9a3a', outfit: '#7a4a22',
    base: { hp: 155, mp: 100, atk: 22, def: 8, crit: 0.1, spd: 7.0 },
    grow: { hp: 18, atk: 3.3, def: 1.1 },
    skills: [
      S({ id: 'gn1', name: 'Tez otish', icon: '🔥', type: 'projectile', anim: 'shoot', shape: 'bullet', speed: 70, range: 32, radius: 0.5, burst: 5, burstGap: 0.07, mult: 0.6, cost: 12, cd: 4, unlock: 1, color: 0xffd36b, desc: '5 ta o\'qdan iborat seriya.' }),
      S({ id: 'gn2', name: 'Sochma zarba', icon: '💥', type: 'projectile', anim: 'shoot', shape: 'bullet', speed: 55, range: 12, radius: 0.6, count: 8, spread: 55, knockback: 6, mult: 0.7, cost: 15, cd: 5, unlock: 1, color: 0xffb347, desc: 'Yaqin masofadan drobovik zarbasi.' }),
      S({ id: 'gn3', name: 'Granata', icon: '🧨', type: 'ground', anim: 'cast', distance: 9, radius: 4, delay: 0.7, mult: 2.4, knockback: 6, cost: 18, cd: 7, unlock: 2, color: 0xff6f00, desc: 'Portlovchi granata otadi.' }),
      S({ id: 'gn4', name: 'Jang dumalashi', icon: '🛞', type: 'dash', anim: 'dodge', distance: 7, mult: 0, iframes: true, cost: 8, cd: 5, unlock: 3, color: 0xdddddd, desc: 'Oldinga dumalab, zarardan qochadi.' }),
      S({ id: 'gn5', name: 'Overclock', icon: '⚙️', type: 'buff', anim: 'cast', duration: 10, buff: { atk: 0.15, spd: 0.25, haste: 0.3 }, cost: 20, cd: 22, unlock: 5, color: 0xffeb3b, desc: 'Hujum +15%, tezroq yurish va otish.' }),
      S({ id: 'gn6', name: 'Snayper o\'qi', icon: '🔭', type: 'projectile', anim: 'shoot', shape: 'bullet', speed: 120, range: 50, radius: 0.7, pierce: true, mult: 3.6, cost: 22, cd: 10, unlock: 7, color: 0xff3d00, desc: 'Juda tez, teshib o\'tuvchi o\'q.' }),
      S({ id: 'gn7', name: 'Mina', icon: '⚠️', type: 'zone', anim: 'cast', distance: 2, radius: 3.5, duration: 15, trigger: true, mult: 3.2, knockback: 7, cost: 16, cd: 12, unlock: 9, color: 0xff5252, desc: 'Dushman bossa portlaydi.' }),
      S({ id: 'gn8', name: 'Orbital zarba', icon: '🛰️', type: 'ground', anim: 'cast', distance: 12, radius: 7, delay: 1.5, mult: 6.0, cost: 45, cd: 30, unlock: 12, color: 0x00e5ff, desc: 'Ultimate: osmondan halokatli nur.' }),
    ],
  },
  knight: {
    name: 'Ritsar', icon: '🛡️', resource: 'energy', weapon: 'greatsword', allowed: ['greatsword', 'sword'], offhand: true,
    desc: 'Zirhli avangard: ulkan himoya, dushmanni nazorat qilish va zarbalar.',
    color: '#e0e6f0', outfit: '#4a5a7c',
    base: { hp: 230, mp: 100, atk: 20, def: 16, crit: 0.05, spd: 6.6 },
    grow: { hp: 28, atk: 2.9, def: 2.2 },
    skills: [
      S({ id: 'kn1', name: 'Qalqon zarbasi', icon: '🛡️', type: 'slash', anim: 'thrust', range: 3.2, arc: 100, mult: 1.3, stun: 1.0, cost: 12, cd: 5, unlock: 1, color: 0xdfe6e9, desc: 'Urib karaxt qiladi.' }),
      S({ id: 'kn2', name: 'Yerga urish', icon: '🔨', type: 'nova', anim: 'slam', radius: 5, mult: 1.6, slow: 2, cost: 18, cd: 8, unlock: 1, color: 0xc89b6d, desc: 'Yerga urib, dushmanlarni sekinlashtiradi.' }),
      S({ id: 'kn3', name: 'Hamla', icon: '🐎', type: 'dash', anim: 'thrust', distance: 11, width: 2.6, mult: 1.5, knockback: 7, cost: 15, cd: 9, unlock: 2, color: 0xffffff, desc: 'Hamla qilib, dushmanlarni ag\'daradi.' }),
      S({ id: 'kn4', name: 'Temir iroda', icon: '🪨', type: 'buff', anim: 'cast', duration: 10, buff: { def: 0.6 }, cost: 15, cd: 20, unlock: 3, color: 0xb0bec5, desc: '10 soniya davomida himoya +60%.' }),
      S({ id: 'kn5', name: 'Chaqiriq na\'rasi', icon: '🦁', type: 'nova', anim: 'cast', radius: 11, mult: 0.5, stun: 0.8, taunt: true, cost: 15, cd: 15, unlock: 5, color: 0xffcc80, desc: 'Atrofdagi barcha dushmanlarni karaxt qilib, o\'ziga jalb qiladi.' }),
      S({ id: 'kn6', name: 'Nurli kesish', icon: '🌟', type: 'slash', anim: 'slash', range: 5, arc: 220, mult: 2.5, cost: 22, cd: 10, unlock: 7, color: 0xfff59d, desc: 'Keng nurli qilich zarbasi.' }),
      S({ id: 'kn7', name: 'Qo\'rg\'on', icon: '🏰', type: 'shield', anim: 'cast', shield: 0.45, duration: 8, cost: 20, cd: 22, unlock: 9, color: 0xfff176, desc: 'Maks. HP ning 45% iga teng zararni yutadi.' }),
      S({ id: 'kn8', name: 'Hukm', icon: '⚖️', type: 'leap', anim: 'slam', distance: 9, radius: 6, mult: 4.5, stun: 1.5, cost: 40, cd: 26, unlock: 12, color: 0xffe082, desc: 'Ultimate: sakrab, yerga zarb bilan tushadi.' }),
    ],
  },
  healer: {
    name: 'Tabib', icon: '✚', resource: 'mana', weapon: 'staff', allowed: ['staff'], offhand: true,
    desc: 'Muqaddas sehrgar: har qanday jangda chidaydi va nur bilan jazolaydi.',
    color: '#ffd23f', outfit: '#f4f0ff',
    base: { hp: 165, mp: 170, atk: 20, def: 10, crit: 0.06, spd: 6.9 },
    grow: { hp: 20, atk: 3.0, def: 1.3 },
    skills: [
      S({ id: 'hl1', name: 'Muqaddas o\'q', icon: '☀️', type: 'projectile', anim: 'cast', shape: 'orb', speed: 34, range: 30, radius: 0.6, mult: 1.35, cost: 7, cd: 1.2, unlock: 1, color: 0xfff59d, desc: 'Muqaddas nur o\'qi.' }),
      S({ id: 'hl2', name: 'Davolash', icon: '💚', type: 'heal', anim: 'cast', heal: 0.3, cost: 20, cd: 8, unlock: 1, color: 0x69f0ae, desc: '30% HP tiklaydi.' }),
      S({ id: 'hl3', name: 'Ilohiy zarba', icon: '🔆', type: 'ground', anim: 'cast', distance: 8, radius: 3.2, delay: 0.35, mult: 2.1, stun: 0.6, cost: 15, cd: 6, unlock: 2, color: 0xffee58, desc: 'Hududga muqaddas olov tushiradi.' }),
      S({ id: 'hl4', name: 'Yangilanish', icon: '🌿', type: 'buff', anim: 'cast', duration: 8, buff: { regen: 0.04 }, cost: 18, cd: 14, unlock: 3, color: 0x9ccc65, desc: '8 soniya davomida har soniyada 4% HP tiklanadi.' }),
      S({ id: 'hl5', name: 'Poklovchi nur', icon: '💠', type: 'nova', anim: 'cast', radius: 6.5, mult: 1.5, heal: 0.1, cost: 20, cd: 10, unlock: 5, color: 0xfffde7, desc: 'Nur portlashi: zarar beradi va 10% davolaydi.' }),
      S({ id: 'hl6', name: 'Ilohiy qalqon', icon: '🔰', type: 'shield', anim: 'cast', shield: 0.55, duration: 6, cost: 25, cd: 24, unlock: 7, color: 0xffecb3, desc: 'Maks. HP ning 55% iga teng zararni yutadi.' }),
      S({ id: 'hl7', name: 'Nur nayzasi', icon: '📍', type: 'beam', anim: 'cast', length: 17, width: 2, mult: 2.4, cost: 20, cd: 9, unlock: 9, color: 0xffffff, desc: 'Chiziq bo\'ylab teshuvchi nur nayzasi.' }),
      S({ id: 'hl8', name: 'Muqaddas zamin', icon: '⛪', type: 'zone', anim: 'cast', distance: 0, radius: 7, duration: 8, ticks: 16, tickInterval: 0.5, mult: 0.5, healPerTick: 0.025, cost: 45, cd: 30, unlock: 12, color: 0xfff9c4, desc: 'Ultimate: sizni davolab, dushmanni kuydiradigan muqaddas zamin.' }),
    ],
  },
  elementalist: {
    name: 'Stixiyachi', icon: '🌋', resource: 'mana', weapon: 'staff', allowed: ['staff'],
    desc: 'Yer, bo\'ron, olov va muzni boshqaradi — keng hududli sehrlar.',
    color: '#2fe0c0', outfit: '#1a7a6a',
    base: { hp: 140, mp: 150, atk: 25, def: 7, crit: 0.07, spd: 6.9 },
    grow: { hp: 16, atk: 3.7, def: 1.0 },
    skills: [
      S({ id: 'el1', name: 'Olov qamchisi', icon: '🔥', type: 'slash', anim: 'cast', range: 6.5, arc: 70, mult: 1.5, burn: 3, cost: 9, cd: 2.5, unlock: 1, color: 0xff7043, desc: 'Oldinga olov qamchisi.' }),
      S({ id: 'el2', name: 'Muz nayzasi', icon: '🧊', type: 'projectile', anim: 'cast', shape: 'arrow', speed: 40, range: 30, radius: 0.7, pierce: true, slow: 2.5, mult: 1.8, cost: 14, cd: 5, unlock: 1, color: 0x80deea, desc: 'Teshib o\'tuvchi muz nayzasi; sekinlashtiradi.' }),
      S({ id: 'el3', name: 'Chaqmoq zarbasi', icon: '🌩️', type: 'ground', anim: 'cast', distance: 10, radius: 3.2, delay: 0.25, mult: 2.2, stun: 0.8, cost: 16, cd: 6, unlock: 2, color: 0xb3e5fc, desc: 'Hududga chaqmoq chaqiradi.' }),
      S({ id: 'el4', name: 'Yer tikanlari', icon: '🪨', type: 'beam', anim: 'slam', length: 13, width: 2.6, mult: 2.0, stun: 1.0, cost: 18, cd: 8, unlock: 3, color: 0xa1887f, desc: 'Chiziq bo\'ylab yerdan tikanlar chiqadi.' }),
      S({ id: 'el5', name: 'Uyg\'unlik', icon: '☯️', type: 'buff', anim: 'cast', duration: 10, buff: { atk: 0.35 }, cost: 20, cd: 24, unlock: 5, color: 0x64ffda, desc: '10 soniya davomida hujum +35%.' }),
      S({ id: 'el6', name: 'Tornado', icon: '🌪️', type: 'projectile', anim: 'cast', shape: 'tornado', speed: 9, range: 20, radius: 2.4, pierce: true, multiHit: 0.3, mult: 0.45, cost: 22, cd: 12, unlock: 7, color: 0xb2dfdb, desc: 'Yo\'lidagi hamma narsani yirtadigan sekin tornado.' }),
      S({ id: 'el7', name: 'Qor bo\'roni', icon: '🌨️', type: 'zone', anim: 'cast', distance: 10, radius: 6, duration: 6, ticks: 12, tickInterval: 0.5, mult: 0.5, slow: 1, cost: 28, cd: 18, unlock: 9, color: 0xe1f5fe, desc: 'Hudud ustida muzlatuvchi bo\'ron.' }),
      S({ id: 'el8', name: 'Kataklizm', icon: '🌋', type: 'nova', anim: 'slam', radius: 9, delay: 0.9, mult: 6.0, burn: 5, cost: 50, cd: 32, unlock: 12, color: 0xff3d00, desc: 'Ultimate: atrofingizda yer otilib chiqadi.' }),
    ],
  },
};

export const CLASS_ORDER = ['swordsman', 'mage', 'archer', 'assassin', 'gunner', 'knight', 'healer', 'elementalist'];

export function xpToNext(level) { return Math.round(80 * Math.pow(level, 1.6)); }
export const MAX_LEVEL = 30;
export const SKILL_MAX_LEVEL = 5;
