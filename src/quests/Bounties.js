import { bus } from '../core/EventBus.js';
import { ENEMIES } from '../data/enemies.js';
import { AI_GUILDS, randomAdventurerName } from '../data/roster.js';
import { pick, randInt } from '../core/utils.js';
import { SPAWNERS, NPCS } from '../data/world.js';

const DUNGEON_GATE = { x: -155, z: -140 };
const DIRS = ['shimol', 'shimoli-sharq', 'sharq', 'janubi-sharq', 'janub', 'janubi-g\'arb', 'g\'arb', 'shimoli-g\'arb'];

// Repeatable mission board, open to EVERY player (guild or not).
//  regular — ordinary hunting jobs posted by townsfolk (never bosses)
//  guild   — tougher jobs posted by guilds (elites, bosses, chests, arena);
//            anyone may take them, guild members earn extra guild XP/reputation,
//            and the whole guild can be summoned to go together.
// Each mission records who posted it (giver + guild).

const REGULAR = [
  { type: 'moss_blob', lvl: 1, zone: 'Yashilzor o\'rmoni', n: [6, 10] },
  { type: 'thornfang', lvl: 3, zone: 'Yashilzor o\'rmoni', n: [5, 8] },
  { type: 'forest_wasp', lvl: 3, zone: 'Yashilzor (janub)', n: [5, 8] },
  { type: 'bramble_goblin', lvl: 4, zone: 'Yashilzor (sharq)', n: [6, 10] },
  { type: 'bone_archer', lvl: 6, zone: 'Kulrang xarobalar', n: [5, 8] },
  { type: 'spore_shaman', lvl: 7, zone: 'Kulrang xarobalar', n: [4, 7] },
  { type: 'ruin_snake', lvl: 7, zone: 'Kulrang xarobalar', n: [4, 7] },
  { type: 'crypt_spider', lvl: 9, zone: 'Unutilgan katakombalar', n: [4, 6] },
];
const GUILD = [
  { kind: 'kill', type: 'ironhide_boar', lvl: 6, zone: 'Yashilzor', n: [1, 2], group: false },
  { kind: 'kill', type: 'grave_knight', lvl: 9, zone: 'Kulrang xarobalar', n: [2, 3], group: true },
  { kind: 'kill', type: 'crypt_guard', lvl: 9, zone: 'Unutilgan katakombalar', n: [1, 1], group: true },
  { kind: 'kill', type: 'frost_wraith', lvl: 12, zone: 'Ayozcho\'qqi', n: [2, 3], group: true },
  { kind: 'boss', type: 'gorrath', lvl: 11, zone: 'Titan chuquri', n: [1, 1], group: true },
  { kind: 'boss', type: 'bone_lord', lvl: 10, zone: 'Unutilgan katakombalar', n: [1, 1], group: true },
  { kind: 'boss', type: 'nyxara', lvl: 18, zone: 'Tubsizlik qa\'ri', n: [1, 1], group: true },
  { kind: 'chest', type: 'chest', lvl: 5, zone: 'dungeonlar', n: [2, 3], group: false },
  { kind: 'pvp', type: 'win', lvl: 3, zone: 'Shon-sharaf Kolizeyi', n: [2, 3], group: false },
  { kind: 'kill', type: 'bramble_goblin', lvl: 4, zone: 'Yashilzor (sharq)', n: [12, 15], group: true },
  { kind: 'kill', type: 'bone_archer', lvl: 6, zone: 'Kulrang xarobalar', n: [12, 15], group: true },
];
const TOWN_GIVERS = [
  ['Oqsoqol Marjona', 'Shahar oqsoqoli'], ['Kapitan Brannok', 'Shahar qo\'riqchilari'], ['Savdogar Oybek', 'Bozor'],
  ['Dehqon Shavkat', 'Tegirmonqishloq'], ['Ovchi Dilshod', 'Ovchilar uyushmasi'], ['Port boshlig\'i Farrux', 'Daryo porti'],
  ['Barmen Sherzod', 'Oltin Qadah'], ['Tabib Zarina', 'Ma\'bad'], ['Karvonboshi Akmal', 'Karvon yo\'li'],
];
const REG_FLAVOR = {
  moss_blob: 'tovuqxonalarni talamoqda', thornfang: 'yo\'lovchilarga hujum qilyapti', forest_wasp: 'qo\'ylarni o\'g\'irlayapti',
  bramble_goblin: 'karvonlarni talayapti', bone_archer: 'yo\'llarni to\'sib olgan', spore_shaman: 'qonli marosim o\'tkazmoqda',
  ruin_snake: 'xarobadagi xazinani talamoqda', crypt_spider: 'katakombadan chiqib kelmoqda',
};
const MAX_ACTIVE = 6;

export function missionTitle(m) {
  if (m.kind === 'chest') return `${m.n} ta xazina sandig'ini ochish`;
  if (m.kind === 'pvp') return `Kolizeyda ${m.n} marta g'alaba`;
  const name = ENEMIES[m.type]?.name || m.type;
  return m.kind === 'boss' ? `Boss: ${name}` : `${name} — ${m.n} ta`;
}

export class Bounties {
  constructor(game, data) {
    this.game = game;
    const d = data || {};
    this.offers = d.offers || { regular: [], guild: [] };
    this.active = d.active || [];
    this.day = d.day || 0;
    this.seq = d.seq || 1;
    this.refill(true);
    bus.on('enemyKilled', (e) => this._progress(e.tier === 'boss' ? 'boss' : 'kill', e.type));
    bus.on('chestOpened', () => this._progress('chest', 'chest'));
    bus.on('pvpWin', () => this._progress('pvp', 'win'));
  }
  _lvl() { return this.game.player?.level || 1; }
  _make(cat) {
    const L = this._lvl();
    const id = 'm' + this.seq++;
    if (cat === 'regular') {
      const pool = REGULAR.filter((r) => r.lvl <= L + 2);
      const src = pool.length ? pool : REGULAR.slice(0, 2);
      const used = this.offers.regular.map((m) => m.type);
      const fresh = src.filter((x) => !used.includes(x.type));
      const r = pick(fresh.length ? fresh : src);
      const n = randInt(r.n[0], r.n[1]);
      const [gn, gt] = pick(TOWN_GIVERS);
      return {
        id, cat, kind: 'kill', type: r.type, n, progress: 0, zone: r.zone, minLevel: Math.max(1, r.lvl - 2),
        giver: gn, giverTitle: gt, text: `${ENEMIES[r.type].name}lar ${REG_FLAVOR[r.type] || 'tinchlikni buzmoqda'}. ${r.zone} hududida ${n} tasini yo'q qiling.`,
        gold: 40 + r.lvl * 18 + n * 6, xp: 60 + r.lvl * 30 + n * 10,
      };
    }
    const pool = GUILD.filter((g) => g.lvl <= L + 8);
    const usedG = this.offers.guild.map((m) => m.kind + m.type);
    const freshG = pool.filter((x) => !usedG.includes(x.kind + x.type));
    const g = pick(freshG.length ? freshG : pool.length ? pool : GUILD.slice(0, 2));
    const n = randInt(g.n[0], g.n[1]);
    // posted either by the player's own guild or by one of the AI guilds
    const own = this.game.guild?.has && Math.random() < 0.4;
    const gd = own ? this.game.guild.d : pick(AI_GUILDS);
    const officer = own ? (this.game.guild.d.members.find((m) => m.kind === 'ai' && m.rank <= 2)?.name || this.game.player.name) : randomAdventurerName();
    const mult = g.kind === 'boss' ? 4 : g.group ? 2.2 : 1.4;
    return {
      id, cat, kind: g.kind, type: g.type, n, progress: 0, zone: g.zone, minLevel: Math.max(1, g.lvl - 1), group: g.group,
      giver: officer, giverTitle: `${gd.emblem} ${gd.name} gildiyasi${own ? ' (sizniki)' : ''}`, guildId: own ? 'me' : gd.id,
      text: g.kind === 'boss' ? `${ENEMIES[g.type].name} yana uyg'ondi. ${g.zone}ga boring va uni mag'lub eting. Butun gildiya bilan borish tavsiya etiladi.`
        : g.kind === 'chest' ? `Dungeonlardagi xazina sandiqlaridan ${n} tasini oching — gildiya xazinasi uchun.`
          : g.kind === 'pvp' ? `Gildiyamiz nomini Kolizeyda ko'taring: ${n} marta g'alaba qozoning.`
            : `${g.zone}da ${ENEMIES[g.type].name} (${n} ta) xavf solmoqda.${g.group ? ' Jamoa yoki gildiya bilan boring.' : ''}`,
      gold: Math.round((80 + g.lvl * 30) * mult), xp: Math.round((100 + g.lvl * 45) * mult), rep: Math.round(30 * mult), gxp: Math.round(60 * mult),
    };
  }
  refill(initial = false) {
    // new day -> fresh board; otherwise top the lists up
    const today = Math.floor(Date.now() / (20 * 3600 * 1000));
    if (today !== this.day) { this.day = today; this.offers = { regular: [], guild: [] }; }
    while (this.offers.regular.length < 8) this.offers.regular.push(this._make('regular'));
    while (this.offers.guild.length < 6) this.offers.guild.push(this._make('guild'));
    if (!initial) bus.emit('questsChanged');
  }
  accept(id) {
    const g = this.game;
    if (this.active.length >= MAX_ACTIVE) { g.ui.toast(`Bir vaqtda ${MAX_ACTIVE} tadan ko'p topshiriq olib bo'lmaydi`); return false; }
    for (const cat of ['regular', 'guild']) {
      const i = this.offers[cat].findIndex((m) => m.id === id);
      if (i < 0) continue;
      const m = this.offers[cat][i];
      if (g.player.level < m.minLevel) { g.ui.toast(`Lv ${m.minLevel} kerak`); return false; }
      this.offers[cat].splice(i, 1);
      this.active.push(m);
      g.audio.play('questAccept');
      g.ui.questToast(m.cat === 'guild' ? 'Gildiya topshirig\'i olindi' : 'Topshiriq olindi', `${missionTitle(m)} — ${m.giver}`);
      g.ui.chat.system(`Topshiriq: ${missionTitle(m)} (beruvchi: ${m.giver}, ${m.giverTitle})`, 'quest');
      this.refill();
      return true;
    }
    return false;
  }
  abandon(id) { this.active = this.active.filter((m) => m.id !== id); bus.emit('questsChanged'); }
  _progress(kind, type) {
    let ch = false;
    for (const m of this.active) {
      if (m.done || m.kind !== kind) continue;
      if (kind === 'kill' || kind === 'boss') { if (m.type !== type) continue; }
      m.progress = Math.min(m.n, m.progress + 1);
      ch = true;
      if (m.progress >= m.n) {
        m.done = true;
        this.game.ui.questToast('Topshiriq bajarildi', `${missionTitle(m)} — mukofotni oling (B)`);
        this.game.audio.play('questDone');
      }
    }
    if (ch) bus.emit('questsChanged');
  }
  // allies who helped: party companions + summoned guild members
  helpers() { return (this.game.party?.members.filter((x) => !x.dead).length || 0) + (this.game.guild?.summoned?.length || 0); }
  claim(id) {
    const g = this.game;
    const i = this.active.findIndex((m) => m.id === id && m.done);
    if (i < 0) return;
    const m = this.active[i];
    this.active.splice(i, 1);
    const h = this.helpers();
    const bonus = 1 + Math.min(0.5, h * 0.05);
    const gold = Math.round(m.gold * bonus), xp = Math.round(m.xp * bonus);
    g.inventory.addGold(gold);
    g.player.gainXP(xp);
    let extra = '';
    if (m.cat === 'guild' && g.guild?.has) { g.guild.addRep(m.rep); g.guild.addXp(m.gxp); extra = ` · 🏅 +${m.rep} obro'`; g.guild.say('Tizim', `${g.player.name} topshiriqni bajardi: ${missionTitle(m)}`); }
    g.audio.play('questComplete');
    g.ui.questToast('Mukofot olindi', `🪙 ${gold} · ✨ ${xp} XP${extra}${h ? ` (jamoa bonusi +${Math.round((bonus - 1) * 100)}%)` : ''}`);
    bus.emit('questsChanged');
  }
  // where to go for a mission (regular and guild alike): nearest spawner of the
  // target, the dungeon gate for dungeon-only targets, the arbiter for arena wins
  targetOf(m) {
    if (m.done) return null;
    const p = this.game.player.pos;
    if (m.kind === 'pvp') { const n = NPCS.find((x) => x.id === 'arbiter'); return n && { x: n.x, z: n.z }; }
    if (m.kind === 'chest') return { ...DUNGEON_GATE, dungeonTarget: { x: 1000, z: 0 } };
    const sps = SPAWNERS.filter((s) => s.type === m.type);
    if (!sps.length) return null;
    const over = sps.filter((s) => !s.dungeon);
    if (over.length) { let best = over[0], bd = 1e9; for (const s of over) { const d = Math.hypot(s.x - p.x, s.z - p.z); if (d < bd) { bd = d; best = s; } } return { x: best.x, z: best.z }; }
    return { ...DUNGEON_GATE, dungeonTarget: { x: sps[0].x, z: sps[0].z } };
  }
  targets() {
    const out = [];
    for (const m of this.active) { const t = this.targetOf(m); if (t) out.push({ ...t, guild: m.cat === 'guild' }); }
    return out;
  }
  _dirText(t) {
    const p = this.game.player.pos;
    const inD = p.x > 700;
    const tt = inD && t.dungeonTarget ? t.dungeonTarget : t;
    const dx = tt.x - p.x, dz = tt.z - p.z, d = Math.hypot(dx, dz);
    if (d < 25) return 'shu yerda';
    const a = Math.atan2(dx, -dz); // 0 = north (-Z)
    const i = ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8;
    return `${Math.round(d)} m ${DIRS[i]}${t.dungeonTarget && !inD ? ' (zindon kirishi 🌀)' : ''}`;
  }
  trackerLines() {
    return this.active.map((m) => {
      const t = this.targetOf(m);
      return { name: (m.cat === 'guild' ? '🛡 ' : '📜 ') + missionTitle(m), line: m.done ? 'Bajarildi — B bilan mukofotni oling' : `${m.progress} / ${m.n} · ${m.zone}${t ? ` · ➜ ${this._dirText(t)}` : ''}`, done: m.done };
    });
  }
  serialize() { return { offers: this.offers, active: this.active, day: this.day, seq: this.seq }; }
}
