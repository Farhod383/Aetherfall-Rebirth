import { bus } from '../core/EventBus.js';
import { AI_GUILDS, TERRITORIES, ROSTER, randomAdventurerName } from '../data/roster.js';
import { pick, rand, randInt } from '../core/utils.js';
import { ENEMIES } from '../data/enemies.js';
import { Companion } from './Companion.js';
import { HAIRSTYLES, HAIR_COLORS } from '../assets/humans.js';

// AI guild members fight with a roster template matching their class
const CLASS_TEMPLATE = { 'Qilichboz': 'arslon', 'Sehrgar': 'ozod', 'Kamonchi': 'sora', 'Soya qotili': 'nilufar', 'Miltiqchi': 'sora', 'Ritsar': 'bahodir', 'Tabib': 'hikmat', 'Stixiyachi': 'ozod' };
const MEMBER_LINES = {
  greet: ['Salom, lider!'], join: ['Lider chaqirdi — ketdik!', 'Gildiya uchun!', 'Men tayyorman!', 'Qayerga boramiz, lider?'],
  combat: ['Gildiya uchun!', 'Hammasi birga!', 'Orqangizdaman!', 'Hujum!'], lowhp: ['Yordam kerak!', 'Davolang meni!'],
  kill: ['Bittasi tugadi!', 'Zo\'r!'], idle: ['Gildiyamiz eng kuchlisi bo\'ladi.', 'Bugun yaxshi kun.', 'Keyingi topshiriq qanday?'],
};
function memberLook(m, i) {
  const f = /a$|oza$|ra$|na$|ola$|uz$|ona$/.test(m.name.split(' ')[0]) && Math.random() < 0.8;
  const hairs = HAIRSTYLES[f ? 'f' : 'm'];
  const body = f ? (i % 2 ? 'rogue' : 'rogue_hooded') : ['knight', 'barbarian', 'mage'][i % 3];
  return { body, hair: hairs[i % hairs.length], hairColor: HAIR_COLORS[(i * 3) % HAIR_COLORS.length], beard: !f && i % 2 === 0, alt: i % 2 === 1, showHelmet: false };
}

export const SUMMON_MAX = 8;
export const RANKS = ['Lider', 'O\'rinbosar', 'Faxriy a\'zo', 'A\'zo', 'Yangi a\'zo'];
export const EMBLEMS = ['⚔️', '🐉', '🦁', '🦅', '🐺', '🌙', '☀️', '🔥', '❄️', '⚡', '🌸', '👑', '🛡️', '💎'];
export const EMBLEM_COLORS = ['#c9a227', '#c0303a', '#4a7aff', '#2fa86a', '#8a5ad8', '#e0e0e0', '#ff8a3d', '#2c2c34'];
export const GUILD_CREATE_COST = 500;
const GUILD_XP = (lvl) => 400 + lvl * 350;

const CLASS_POOL = ['Qilichboz', 'Sehrgar', 'Kamonchi', 'Soya qotili', 'Miltiqchi', 'Ritsar', 'Tabib', 'Stixiyachi'];
const CHATTER = [
  'Kim bugun katakombalarga boradi?', 'Ombordagi temir rudasini oldim, rahmat!', 'Kolizeyda 3v3 o\'ynaymizmi?', 'Gildiya bayrog\'i juda chiroyli chiqibdi!',
  'Ko\'k Bo\'ri gildiyasi bizni quvib yetyapti...', 'Suyak Lordning uchinchi fazasi qiyin ekan.', 'Tavernada Arslon ko\'rindi, gaplashdingizmi?',
  'Yangi a\'zolarga omad!', 'Bugungi gildiya questini kim bajaryapti?', 'Hududimizni himoya qilishimiz kerak!', 'Lider, ombordagi iksirlardan olsam bo\'ladimi?',
];

function makeQuests(level) {
  const pool = [
    { type: 'kill', target: 'wolf', n: 12 }, { type: 'kill', target: 'skeleton', n: 10 }, { type: 'kill', target: 'forest_wasp', n: 10 },
    { type: 'kill', target: 'ruin_snake', n: 10 }, { type: 'kill', target: 'crypt_spider', n: 8 }, { type: 'kill', target: 'goblin', n: 12 },
    { type: 'boss', target: 'any', n: 1 }, { type: 'pvp', target: 'win', n: 2 }, { type: 'chest', target: 'any', n: 2 },
  ];
  const out = [];
  const used = new Set();
  while (out.length < 3) {
    const q = pick(pool);
    const key = q.type + q.target;
    if (used.has(key)) continue;
    used.add(key);
    out.push({ ...q, progress: 0, done: false, claimed: false, gxp: 120 + level * 30, rep: 40 + level * 8, gold: 150 + level * 40 });
  }
  return out;
}
export function questText(q) {
  if (q.type === 'kill') return `${ENEMIES[q.target]?.name || q.target} — ${q.n} ta yo'q qilish`;
  if (q.type === 'boss') return 'Istalgan bossni mag\'lub etish';
  if (q.type === 'pvp') return `Kolizeyda ${q.n} marta g'alaba qozonish`;
  if (q.type === 'chest') return `${q.n} ta xazina sandig'ini ochish`;
  return '?';
}

export class GuildSystem {
  constructor(game, data) {
    this.game = game;
    this.d = data || null; // null => player has no guild yet
    if (this.d) this._ensure();
    this.chatT = rand(30, 60);
    this.summoned = [];   // members currently following the leader
    this.idlers = [];     // members going about their own business in town
    bus.on('enemyKilled', (e) => this._progress(e.tier === 'boss' ? 'boss' : 'kill', e.type));
    bus.on('pvpWin', () => this._progress('pvp', 'win'));
    bus.on('chestOpened', () => this._progress('chest', 'any'));
    this.applyBanners();
    this.spawnIdlers();
  }
  get has() { return !!this.d; }
  // ---- members "on their own business": wandering the capital with a guild tag ----
  spawnIdlers() {
    const city = this.game.city;
    if (!this.d || !city) return;
    for (const it of this.idlers) { it.person.removed = true; }
    this.idlers = [];
    const online = this.d.members.filter((m) => m.kind === 'ai' && m.online).slice(0, 5);
    online.forEach((m, i) => {
      const a = (i / 5) * Math.PI * 2;
      const person = city._add({ kind: 'citizen', x: 30 + Math.cos(a) * 6, z: -26 + Math.sin(a) * 6, look: memberLook(m, i), name: m.name, title: `<${this.d.name}> ${m.cls}`, color: this.d.color, speed: 1.6 + Math.random() * 0.4 });
      this.idlers.push({ member: m, person });
    });
  }
  // ---- the leader calls the deputies: up to 8 O'rinbosar come, online or not ----
  canSummon() { return this.d && this.d.members.find((m) => m.kind === 'player')?.rank === 0; }
  summon() {
    const g = this.game;
    if (!this.d) return 'Sizda gildiya yo\'q';
    if (!this.canSummon()) return 'Faqat gildiya ustasi hammani chaqira oladi';
    if (this.summoned.length || this.summonId) return 'Gildiya allaqachon siz bilan';
    const sid = this.summonId = Date.now();
    if (g.pvp?.active) return 'Kolizey jangi paytida chaqirib bo\'lmaydi';
    // the leader calls the deputies (O'rinbosar), up to 8 — all of them come, online or not
    const online = this.d.members.filter((m) => m.kind === 'ai' && m.rank === 1).slice(0, SUMMON_MAX);
    if (!online.length) return 'O\'rinbosar yo\'q — A\'zolar bo\'limida ▲ bilan a\'zolarni o\'rinbosar qiling';
    for (const m of online) m.online = true;
    for (const it of this.idlers) { it.person.removed = true; it.person.model.root.visible = false; if (it.person.label) it.person.label.visible = false; }
    // members arrive in small waves so a big guild does not freeze the frame
    online.forEach((m, i) => setTimeout(() => {
      if (!this.summonId || this.summonId !== sid) return;
      const tpl = ROSTER[CLASS_TEMPLATE[m.cls] || 'arslon'];
      const def = { ...tpl, name: m.name, look: memberLook(m, i), lines: MEMBER_LINES, offhand: tpl.offhand, weapon: m.cls === 'Miltiqchi' ? 'gun' : tpl.weapon };
      const c = new Companion(g, 'g_' + i, def, { level: Math.max(1, m.level), slot: 4 + i });
      c.placeNear(g.player.pos);
      c.guildMember = m;
      this.summoned.push(c);
      if (i < 3) setTimeout(() => this.say(m.name, def.lines.join[i % def.lines.join.length]), 400 + i * 700);
      if (i === online.length - 1) g.ui.toast(`Gildiyaning ${this.summoned.length} a'zosi yetib keldi`);
    }, Math.floor(i / 4) * 450));
    this.say(g.player.name, '📯 O\'rinbosarlar, menga ergashinglar!');
    g.ui.banner(`${this.d.emblem} GILDIYA YIG'ILDI`, `${online.length} a'zo chaqiruvga javob berdi — hamma siz bilan boradi`);
    g.audio.play('questAccept');
    return null;
  }
  dismiss() {
    this.summonId = 0;
    if (!this.summoned.length) return;
    for (const c of this.summoned) c.dispose();
    this.summoned = [];
    this.say(this.game.player.name, 'Rahmat, hamma o\'z ishiga qaytsin!');
    for (const it of this.idlers) it.person.removed = false;
    this.game.ui.toast('Gildiya a\'zolari o\'z ishlariga qaytishdi');
  }
  teleportAll(pos) { for (const c of this.summoned) { c.placeNear(pos); c.action = null; } }
  _ensure() {
    const d = this.d;
    d.members ||= []; d.chat ||= []; d.announcements ||= []; d.warehouse ||= new Array(30).fill(null);
    d.quests ||= makeQuests(d.level); d.questDay ||= Date.now();
    d.territories ||= []; d.rivals ||= AI_GUILDS.map((g) => ({ ...g })); d.territoryOwners ||= Object.fromEntries(TERRITORIES.map((t) => [t.id, t.owner]));
  }
  create(name, emblem, color) {
    const g = this.game;
    if (this.d) return 'Sizda allaqachon gildiya bor';
    name = (name || '').trim();
    if (name.length < 3 || name.length > 20) return 'Gildiya nomi 3–20 harf bo\'lsin';
    if (g.player.level < 3) return 'Gildiya yaratish uchun Lv 3 kerak';
    if (g.inventory.gold < GUILD_CREATE_COST) return `${GUILD_CREATE_COST} 🪙 kerak`;
    g.inventory.addGold(-GUILD_CREATE_COST);
    this.d = { name, emblem, color, level: 1, xp: 0, rep: 0, created: Date.now(), wins: 0 };
    this._ensure();
    this.d.members.push({ name: g.player.name, rank: 0, kind: 'player', cls: g.player.cls.name, level: g.player.level });
    for (let i = 0; i < 3; i++) this._addAiMember(4);
    this.announce(`"${name}" gildiyasi tashkil topdi! Lider: ${g.player.name}`);
    this.say('Tizim', `${g.player.name} yangi gildiya yaratdi. Xush kelibsiz!`);
    g.ui.banner(`${emblem} ${name}`, 'Gildiya tashkil topdi!');
    g.audio.play('levelup');
    this.applyBanners();
    this.onPartyChange();
    this.spawnIdlers();
    g.save.save();
    return null;
  }
  _addAiMember(rank = 4) {
    const m = { name: randomAdventurerName(), rank, kind: 'ai', cls: pick(CLASS_POOL), level: Math.max(1, this.game.player.level + randInt(-3, 2)), online: Math.random() < 0.6 };
    this.d.members.push(m);
    return m;
  }
  // ---- invitations: free adventurers and members of other guilds ----
  cap() { return 10 + this.d.level * 5; }
  candidates(refresh = false) {
    const d = this.d, g = this.game;
    const day = Math.floor(Date.now() / (6 * 3600 * 1000));
    if (!refresh && d.cands && d.candDay === day) return d.cands;
    d.candDay = day;
    const L = g.player.level, list = [];
    const mk = (guild) => ({ id: 'c' + Math.random().toString(36).slice(2, 8), name: randomAdventurerName(), cls: pick(CLASS_POOL), level: Math.max(1, L + randInt(-3, 3)), guild: guild?.id || null, state: 'open' });
    for (let i = 0; i < 6; i++) list.push(mk(null));
    for (const r of d.rivals) if (r.members > 1) for (let i = 0; i < 2; i++) list.push(mk(r));
    d.cands = list;
    return list;
  }
  inviteChance(c) {
    if (!c.guild) return 0.8;
    const r = this.d.rivals.find((x) => x.id === c.guild);
    if (!r) return 0.5;
    let p = 0.2 + (this.d.level - r.level) * 0.07 + (this.d.rep > r.rep ? 0.12 : 0) + (this.d.wins || 0) * 0.01;
    return Math.max(0.05, Math.min(0.65, p));
  }
  invite(id, byName = null) {
    const g = this.game, d = this.d;
    if (!d) return 'Sizda gildiya yo\'q';
    if (d.members.find((m) => m.kind === 'player')?.rank > 1) return 'Faqat usta va o\'rinbosar taklif qila oladi';
    if (d.members.length >= this.cap()) return `A'zolar chegarasi: ${this.cap()} (gildiya darajasini oshiring)`;
    let c = byName ? { id: 'n' + Date.now(), name: byName, cls: pick(CLASS_POOL), level: Math.max(1, g.player.level + randInt(-2, 2)), guild: null, state: 'open' } : (d.cands || []).find((x) => x.id === id);
    if (!c || c.state !== 'open') return 'Bu taklif endi mavjud emas';
    if (d.members.some((m) => m.name === c.name)) return `${c.name} allaqachon gildiyangizda`;
    c.state = 'pending';
    const rival = c.guild && d.rivals.find((x) => x.id === c.guild);
    g.ui.chat.system(`📨 ${c.name}${rival ? ` (${rival.emblem} ${rival.name})` : ''} ga gildiyaga taklif yuborildi...`, 'guild');
    setTimeout(() => {
      if (!this.d) return;
      const ok = Math.random() < this.inviteChance(c);
      c.state = ok ? 'joined' : 'declined';
      if (ok) {
        if (this.d.members.length >= this.cap()) { c.state = 'declined'; g.ui.toast(`${c.name}: joy qolmabdi`); return; }
        const m = { name: c.name, rank: 4, kind: 'ai', cls: c.cls, level: c.level, online: true, from: rival?.name || null };
        this.d.members.push(m);
        if (rival) { rival.members = Math.max(1, rival.members - 1); this.say(c.name, `${rival.name}dan ketdim — endi ${this.d.name} bilanman!`); g.ui.chat.system(`${rival.emblem} ${rival.name} gildiyasi a'zosi ${c.name} sizning gildiyangizga o'tdi`, 'guild'); this.addRep(15); }
        else { this.say(c.name, 'Taklif uchun rahmat! Gildiyaga qo\'shildim.'); this.addRep(5); }
        g.ui.questToast('Yangi a\'zo', `${c.name} gildiyaga qo'shildi`);
        g.audio.play('questAccept');
      } else {
        const why = rival ? pick([`${rival.name}ga sodiqman, uzr.`, 'Hozircha o\'z gildiyamni tashlab ketolmayman.', 'Gildiyangiz kuchliroq bo\'lsa, o\'ylab ko\'raman.']) : pick(['Uzr, hozircha yolg\'iz yurmoqchiman.', 'Keyinroq, balki.']);
        g.ui.chat.system(`✉️ ${c.name}: «${why}»`, 'guild');
      }
      g.ui.panels.refresh?.();
      g.save.save();
    }, 1500 + Math.random() * 1500);
    return null;
  }
  // a member who joins while the guild is summoned comes straight to the leader
  _joinSummoned(m) {
    const g = this.game, i = this.summoned.length;
    const tpl = ROSTER[CLASS_TEMPLATE[m.cls] || 'arslon'];
    const def = { ...tpl, name: m.name, look: memberLook(m, i), lines: MEMBER_LINES, weapon: m.cls === 'Miltiqchi' ? 'gun' : tpl.weapon };
    const c = new Companion(g, 'g_' + i, def, { level: Math.max(1, m.level), slot: 4 + i });
    c.placeNear(g.player.pos); c.guildMember = m; this.summoned.push(c);
  }
  recruitAi() {
    const cap = 10 + this.d.level * 5;
    if (this.d.members.length >= cap) return `A'zolar chegarasi: ${cap} (gildiya darajasini oshiring)`;
    const cost = 100 + this.d.members.length * 20;
    if (this.game.inventory.gold < cost) return `${cost} 🪙 kerak`;
    this.game.inventory.addGold(-cost);
    const m = this._addAiMember(4);
    this.say(m.name, 'Salom hammaga! Gildiyaga qabul qilganingiz uchun rahmat!');
    this.addRep(5);
    return null;
  }
  onPartyChange() {
    if (!this.d) return;
    // party companions are honorary guild members
    for (const m of this.game.party?.members || []) {
      if (!this.d.members.some((x) => x.companion === m.id)) {
        this.d.members.push({ name: m.name, rank: 2, kind: 'companion', companion: m.id, cls: ROSTER[m.id].archetype, level: m.level, online: true });
        this.say(m.name, pick(ROSTER[m.id].lines.greet));
      }
    }
  }
  setRank(i, delta) {
    const m = this.d.members[i];
    if (!m || m.kind === 'player') return;
    m.rank = Math.max(1, Math.min(4, m.rank + delta));
    this.say('Tizim', `${m.name} endi: ${RANKS[m.rank]}`);
  }
  kick(i) {
    const m = this.d.members[i];
    if (!m || m.kind === 'player') return;
    this.d.members.splice(i, 1);
    this.say('Tizim', `${m.name} gildiyadan chiqarildi.`);
  }
  announce(text) { if (!this.d) return; this.d.announcements.unshift({ text, t: Date.now() }); this.d.announcements.length = Math.min(this.d.announcements.length, 8); }
  say(who, text) {
    if (!this.d) return;
    this.d.chat.push({ who, text, t: Date.now() });
    if (this.d.chat.length > 60) this.d.chat.shift();
    this.game.ui.chat.guild(who, text);
    if (this.game.ui.panels.current === 'guild') this.game.ui.panels.refresh();
  }
  addRep(n) { if (!this.d) return; this.d.rep += n; this.addXp(Math.round(n * 1.5)); }
  addXp(n) {
    if (!this.d) return;
    this.d.xp += n;
    while (this.d.xp >= GUILD_XP(this.d.level) && this.d.level < 20) {
      this.d.xp -= GUILD_XP(this.d.level);
      this.d.level++;
      this.announce(`Gildiya ${this.d.level}-darajaga ko'tarildi!`);
      this.game.ui.banner(`${this.d.emblem} GILDIYA LV ${this.d.level}`, 'Yangi imkoniyatlar ochildi');
      this.game.audio.play('levelup');
    }
  }
  xpNeeded() { return GUILD_XP(this.d.level); }
  // passive guild perks
  bonus() { return this.d ? { xp: 0.02 * this.d.level, gold: 0.02 * this.d.level } : { xp: 0, gold: 0 }; }
  _progress(type, target) {
    if (!this.d) return;
    for (const q of this.d.quests) {
      if (q.done || q.type !== type) continue;
      if (q.type === 'kill' && q.target !== target) continue;
      q.progress++;
      if (q.progress >= q.n) { q.done = true; this.game.ui.questToast('Gildiya questi bajarildi', questText(q)); this.say('Tizim', `Quest bajarildi: ${questText(q)}`); }
    }
  }
  claim(i) {
    const q = this.d.quests[i];
    if (!q || !q.done || q.claimed) return;
    q.claimed = true;
    this.game.inventory.addGold(q.gold);
    this.addRep(q.rep);
    this.addXp(q.gxp);
    this.game.player.gainXP(q.gxp);
    this.game.audio.play('questComplete');
    if (this.d.quests.every((x) => x.claimed)) { this.d.quests = makeQuests(this.d.level); this.say('Tizim', 'Yangi gildiya questlari e\'lon qilindi!'); }
  }
  // ---- warehouse ----
  deposit(invIndex) {
    const inv = this.game.inventory, it = inv.items[invIndex];
    if (!it) return;
    const slot = it.stackable ? this.d.warehouse.findIndex((x) => x && x.stackable && x.id === it.id) : -1;
    if (slot >= 0) this.d.warehouse[slot].qty += it.qty;
    else { const e = this.d.warehouse.indexOf(null); if (e < 0) { this.game.ui.toast('Ombor to\'la'); return; } this.d.warehouse[e] = it; }
    inv.items[invIndex] = null; inv.changed();
  }
  withdraw(i) {
    const it = this.d.warehouse[i];
    if (!it) return;
    if (this.game.inventory.addItem(it, true)) { this.d.warehouse[i] = null; this.game.inventory.changed(); }
  }
  // ---- rankings ----
  rankings() {
    const list = this.d ? [...this.d.rivals] : AI_GUILDS.map((g) => ({ ...g }));
    if (this.d) list.push({ id: 'me', name: this.d.name, emblem: this.d.emblem, color: this.d.color, level: this.d.level, rep: this.d.rep, members: this.d.members.length, me: true });
    return list.sort((a, b) => b.rep - a.rep);
  }
  territoryOwner(tid) {
    const o = (this.d?.territoryOwners || Object.fromEntries(TERRITORIES.map((t) => [t.id, t.owner])))[tid];
    if (o === 'me') return { name: this.d.name, emblem: this.d.emblem, color: this.d.color, me: true };
    return AI_GUILDS.find((g) => g.id === o);
  }
  // called by the PvP system after a guild battle
  onGuildBattle(rivalId, territoryId, won) {
    if (!this.d) return;
    const r = this.d.rivals.find((x) => x.id === rivalId);
    if (won) {
      this.d.wins++;
      if (territoryId) { this.d.territoryOwners[territoryId] = 'me'; const t = TERRITORIES.find((x) => x.id === territoryId); this.announce(`${t.name} hududi zabt etildi! (${t.bonus})`); }
      if (r) r.rep = Math.max(0, r.rep - 150);
      this.addRep(250);
      this.say('Tizim', 'Gildiya jangida g\'alaba! 🏆');
    } else {
      if (r) r.rep += 100;
      this.addRep(30);
      this.say('Tizim', 'Gildiya jangida mag\'lubiyat... keyingi safar!');
    }
  }
  applyBanners() {
    const banners = this.game.world.guildBanners || [];
    const col = this.d?.color || '#c9a227';
    for (const b of banners) b.traverse?.((m) => { if (m.isMesh && m.material?.name?.toLowerCase().includes('banner')) m.material.color.set(col); });
  }
  update(dt) {
    if (!this.d) return;
    for (const c of this.summoned) c.update(dt);
    // daily quest reset
    if (Date.now() - this.d.questDay > 20 * 3600 * 1000) { this.d.questDay = Date.now(); this.d.quests = makeQuests(this.d.level); this.say('Tizim', 'Kunlik gildiya questlari yangilandi.'); }
    this.chatT -= dt;
    if (this.chatT <= 0) {
      this.chatT = rand(45, 110);
      const online = this.d.members.filter((m) => m.kind === 'ai' && m.online);
      if (online.length) this.say(pick(online).name, pick(CHATTER));
      // rival guilds slowly gain reputation; members come online/offline
      for (const r of this.d.rivals) r.rep += randInt(0, 8);
      for (const m of this.d.members) if (m.kind === 'ai' && Math.random() < 0.15) m.online = !m.online;
    }
  }
  serialize() { return this.d; }
}
