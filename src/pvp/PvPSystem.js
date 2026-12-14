import * as THREE from 'three';
import { Companion } from '../social/Companion.js';
import { ROSTER, ROSTER_ORDER, AI_GUILDS, TERRITORIES, randomAdventurerName } from '../data/roster.js';
import { bus } from '../core/EventBus.js';
import { pick, rand, randInt } from '../core/utils.js';
import { generateEquipment } from '../data/items.js';

export const MODES = {
  duel:    { name: '1v1 Duel', size: 1, desc: 'Do\'stona duel. Reytingga ta\'sir qilmaydi.' },
  ranked:  { name: 'Reytingli 1v1', size: 1, ranked: true, desc: 'Elo reyting o\'zgaradi. Unvonlar shu yerdan.' },
  team3:   { name: '3v3 jamoaviy', size: 3, desc: 'Jamoangiz (yoki arena yollanma jangchilari) bilan.' },
  team5:   { name: '5v5 jamoaviy', size: 5, desc: 'To\'liq jamoa jangi.' },
  tourney: { name: 'Turnir', size: 1, desc: '3 bosqichli 1v1 turnir. G\'olib — afsonaviy sovg\'a!' },
  guild:   { name: 'Gildiya jangi', size: 5, desc: 'Raqib gildiya bilan 5v5. G\'alaba — hudud va obro\'.' },
};
export const TITLES = [
  { min: 0, name: 'Bronza jangchi', color: '#cd7f32' },
  { min: 1100, name: 'Kumush qilich', color: '#c0c0c0' },
  { min: 1250, name: 'Oltin gladiator', color: '#f1c40f' },
  { min: 1400, name: 'Platina chempion', color: '#7fe0ff' },
  { min: 1550, name: 'Olmos afsona', color: '#b36bff' },
  { min: 1700, name: 'Shon-sharaf Xudosi', color: '#ff5050' },
];
export const titleFor = (elo) => [...TITLES].reverse().find((t) => elo >= t.min);

function seedLadder() {
  const out = [];
  for (let i = 0; i < 14; i++) out.push({ name: randomAdventurerName(), elo: Math.round(rand(900, 1750)), hero: pick(ROSTER_ORDER) });
  return out;
}

export class PvPSystem {
  constructor(game, data) {
    this.game = game;
    const d = data || {};
    this.elo = d.elo ?? 1000;
    this.wins = d.wins ?? 0; this.losses = d.losses ?? 0;
    this.ladder = d.ladder || seedLadder();
    this.bestTitle = d.bestTitle || 'Bronza jangchi';
    this.tourneyWins = d.tourneyWins || 0;
    this.active = null;     // current match
    this.teamA = []; this.teamB = []; this.allies = [];
    this.spectating = false;
  }
  get arena() { return this.game.world.coliseum; }
  title() { return titleFor(this.elo); }

  // ---------------- match setup ----------------
  start(modeId, opts = {}) {
    const g = this.game, mode = MODES[modeId];
    if (this.active) return;
    if (modeId === 'guild' && !g.guild.has) { g.ui.toast('Avval gildiya yarating!'); return; }
    g.ui.panels.closeAll(); g.ui.dialog.close();
    g.guild?.dismiss();
    const round = opts.round || 1;
    const power = modeId === 'ranked' ? 0.85 + (this.elo - 1000) / 1500 : modeId === 'tourney' ? 0.85 + round * 0.12 : modeId === 'guild' ? (AI_GUILDS.find((x) => x.id === opts.rival)?.power || 1) : 0.9;
    this.active = { mode: modeId, round, rival: opts.rival, territory: opts.territory, t: 0, countdown: 3.5, ended: false, power };
    const A = this.arena;
    g.ui.fade(() => {
      const p = g.player;
      p.pose = null;
      if (p.dead) { p.dead = false; }
      p.hp = p.stats.maxHp; p.mp = p.stats.maxMp;
      p.pos.set(A.x, 0, A.z + A.r * 0.55); p.pos.y = g.world.getHeight(p.pos.x, p.pos.z);
      p.yaw = Math.PI; g.cameraCtl.yaw = Math.PI;
      g.enemies.resetAggro(); g.combat.clearAll();
      // team A: player + party members (up to size-1) + hired arena allies
      this.teamA = [p];
      const need = mode.size - 1;
      const party = g.party.members.slice(0, need);
      for (const m of g.party.members) m.setVisible(party.includes(m));
      party.forEach((m, i) => { m.dead = false; m.targetable = true; m.hp = m.maxHp; m.pos.set(A.x + (i - 1.5) * 2.5, 0, A.z + A.r * 0.45); this.teamA.push(m); });
      const used = new Set(party.map((m) => m.id));
      for (let i = party.length; i < need; i++) {
        const id = ROSTER_ORDER.find((r) => !used.has(r) && Math.random() < 0.5) || ROSTER_ORDER.find((r) => !used.has(r));
        used.add(id);
        const c = new Companion(g, id, ROSTER[id], { team: 'A', level: p.level, name: randomAdventurerName(), x: A.x + (i - 1.5) * 2.5, z: A.z + A.r * 0.45, yaw: Math.PI, slot: i });
        c.arenaAlly = true;
        this.allies.push(c); this.teamA.push(c);
      }
      // team B
      const pool = [...ROSTER_ORDER].sort(() => Math.random() - 0.5);
      const rival = AI_GUILDS.find((x) => x.id === opts.rival);
      for (let i = 0; i < mode.size; i++) {
        const id = pool[i % pool.length];
        const lvl = Math.max(1, p.level + (modeId === 'tourney' ? round - 1 : 0) + (modeId === 'ranked' ? Math.round((this.elo - 1000) / 200) : 0));
        const nm = rival ? `${rival.emblem} ${randomAdventurerName()}` : randomAdventurerName();
        const c = new Companion(g, id, ROSTER[id], { team: 'B', level: lvl, name: nm, power: power * (mode.size === 1 ? 1.35 : 1), x: A.x + (i - (mode.size - 1) / 2) * 2.5, z: A.z - A.r * 0.55, yaw: 0 });
        c.stunT = 3.5;
        this.teamB.push(c);
        g.enemies.list.push(c);
      }
      for (const a of this.teamA) if (a !== p) a.stunT = 3.5;
      g.ui.hud.showArena(this);
      this.active.ready = true;
      g.ui.banner(MODES[modeId].name + (modeId === 'tourney' ? ` — ${round}-bosqich` : ''), rival ? `${rival.emblem} ${rival.name} gildiyasiga qarshi` : 'Jang 3 soniyadan so\'ng boshlanadi!');
      g.audio.play('bossRoar');
    });
  }
  onPlayerDown() {
    // player is knocked out: keep watching until the match resolves
    this.game.ui.toast('Siz nokautga uchradingiz — jamoangiz jangni davom ettirmoqda...');
  }

  // ---------------- spectator mode ----------------
  spectate() {
    const g = this.game, A = this.arena;
    if (this.active) return;
    g.ui.panels.closeAll(); g.ui.dialog.close();
    this.active = { mode: 'spectate', t: 0, countdown: 2, ended: false, ready: true };
    this.spectating = true;
    this.specIdx = 0;
    const pool = [...ROSTER_ORDER].sort(() => Math.random() - 0.5);
    const ga = pick(AI_GUILDS), gb = pick(AI_GUILDS.filter((x) => x !== ga));
    this.specNames = [ga, gb];
    for (let i = 0; i < 6; i++) {
      const team = i < 3 ? 'S1' : 'S2';
      const c = new Companion(g, pool[i], ROSTER[pool[i]], { team: 'B', level: g.player.level, name: `${(i < 3 ? ga : gb).emblem} ${randomAdventurerName()}`, x: A.x + ((i % 3) - 1) * 3, z: A.z + (i < 3 ? -1 : 1) * A.r * 0.5 });
      c.specTeam = team;
      c.stunT = 2;
      (team === 'S1' ? this.teamA : this.teamB).push(c);
    }
    // spectator fighters target the other spectator team
    for (const c of [...this.teamA, ...this.teamB]) {
      c.foes = () => (c.specTeam === 'S1' ? this.teamB : this.teamA).filter((x) => !x.dead);
      c.allies = () => (c.specTeam === 'S1' ? this.teamA : this.teamB).filter((x) => !x.dead);
      c._hit = (e, mult) => { if (e && !e.dead) e.takeDamageSpec(c.stats.atk * mult); };
      c._shoot = (t, mult) => { g.combat.after(0.25, () => { if (!t.dead) t.takeDamageSpec(c.stats.atk * mult); }); g.effects.beam(new THREE.Vector3(c.pos.x, c.pos.y + 1.3, c.pos.z), Math.atan2(t.pos.x - c.pos.x, t.pos.z - c.pos.z), Math.hypot(t.pos.x - c.pos.x, t.pos.z - c.pos.z), 0.15, c.cdef.caster ? 0xff7a2a : 0xe8f4ff, 0.2); };
      c.takeDamageSpec = (dmg) => {
        if (c.dead) return;
        dmg = Math.max(1, Math.round(dmg * (60 / (60 + c.stats.def)) * rand(0.9, 1.1)));
        c.hp -= dmg; c.hitT = 0.15; c.lastCombat = g.time;
        g.ui.damageNumber(c.pos.x, c.pos.y + 2.2, c.pos.z, dmg, 'dealt');
        if (c.hp <= 0) { c.hp = 0; c.dead = true; c.deadT = 0; c.targetable = false; }
      };
    }
    g.ui.hud.showArena(this);
    g.ui.banner('TOMOSHA REJIMI', `${ga.emblem} ${ga.name}  vs  ${gb.emblem} ${gb.name} · Tab — kamerani almashtirish · Esc — chiqish`);
  }
  spectateFocus() {
    const all = [...this.teamA, ...this.teamB].filter((c) => !c.dead);
    const f = all[this.specIdx % Math.max(1, all.length)] || all[0];
    return f ? f.pos : new THREE.Vector3(this.arena.x, 0, this.arena.z);
  }

  // ---------------- per-frame ----------------
  update(dt) {
    const a = this.active;
    if (!a || !a.ready) return;
    const g = this.game;
    a.t += dt;
    if (a.countdown > 0) {
      const before = Math.ceil(a.countdown);
      a.countdown -= dt;
      const now = Math.ceil(a.countdown);
      if (now !== before && now > 0) { g.ui.toast(`${now}...`); g.audio.play('click'); }
      if (a.countdown <= 0) { g.ui.toast('JANG!', '#ff5050'); g.audio.play('bossRoar'); }
    }
    if (a.mode === 'spectate') {
      for (const c of [...this.teamA, ...this.teamB]) c.update(dt);
      if (g.input.wasPressed('Tab')) this.specIdx++;
      if (g.input.wasPressed('Escape') || g.input.wasPressed('KeyE')) { this.end(null); return; }
    } else {
      for (const c of this.allies) c.update(dt);
      // keep everyone inside the arena
      const A = this.arena;
      for (const c of [...this.teamA, ...this.teamB]) {
        const dx = c.pos.x - A.x, dz = c.pos.z - A.z, d = Math.hypot(dx, dz);
        if (d > A.r - 1) { c.pos.x = A.x + (dx / d) * (A.r - 1); c.pos.z = A.z + (dz / d) * (A.r - 1); }
      }
    }
    if (a.ended) { a.endT -= dt; if (a.endT <= 0) this._cleanup(); return; }
    const aAlive = this.teamA.some((c) => !c.dead), bAlive = this.teamB.some((c) => !c.dead);
    if (!aAlive || !bAlive) this.end(a.mode === 'spectate' ? (aAlive ? 'S1' : 'S2') : aAlive);
    if (a.t > 240 && !a.ended) { // time limit: team with more total HP% wins
      const sc = (t) => t.reduce((s, c) => s + c.hp / (c.stats?.maxHp || c.maxHp), 0);
      this.end(a.mode === 'spectate' ? (sc(this.teamA) >= sc(this.teamB) ? 'S1' : 'S2') : sc(this.teamA) >= sc(this.teamB));
    }
  }
  end(result) {
    const a = this.active, g = this.game;
    if (!a || a.ended) return;
    a.ended = true; a.endT = 3.5;
    if (a.mode === 'spectate') {
      const w = result === 'S1' ? this.specNames[0] : this.specNames[1];
      if (result) g.ui.banner('G\'OLIB', `${w.emblem} ${w.name}`);
      else a.endT = 0.3;
      return;
    }
    const won = !!result;
    const mode = MODES[a.mode];
    let reward = '';
    if (won) {
      this.wins++;
      bus.emit('pvpWin', a.mode);
      const gold = 80 * mode.size + g.player.level * 15;
      g.inventory.addGold(gold); g.player.gainXP(60 * mode.size + g.player.level * 20);
      reward = `+${gold} 🪙`;
    } else this.losses++;
    if (mode.ranked) {
      const opp = 1000 + (a.power - 0.85) * 1500;
      const exp = 1 / (1 + Math.pow(10, (opp - this.elo) / 400));
      const delta = Math.round(32 * ((won ? 1 : 0) - exp));
      const before = this.title().name;
      this.elo = Math.max(0, this.elo + delta);
      reward += `  Elo ${delta >= 0 ? '+' : ''}${delta} → ${this.elo}`;
      const after = this.title();
      if (after.name !== before && delta > 0) { this.bestTitle = after.name; g.ui.questToast('Yangi unvon!', after.name); }
    }
    if (a.mode === 'tourney') {
      if (won && a.round < 3) { g.ui.banner(`${a.round}-bosqich yutildi!`, 'Keyingi raqib tayyorlanmoqda...'); a.next = a.round + 1; }
      else if (won) {
        this.tourneyWins++;
        const item = generateEquipment(g.player.level + 2, { rarity: 'legendary', classId: g.player.classId, slot: 'weapon' });
        g.inventory.addItem(item);
        g.ui.banner('🏆 TURNIR G\'OLIBI!', `Afsonaviy sovg'a: ${item.name}`);
        g.inventory.addGold(1500);
        g.guild?.addRep(300);
      }
    }
    if (a.mode === 'guild') g.guild.onGuildBattle(a.rival, a.territory, won);
    if (a.mode !== 'tourney' || !won || a.round === 3) g.ui.banner(won ? 'G\'ALABA!' : 'MAG\'LUBIYAT', reward || (won ? '' : 'Keyingi safar omad!'));
    this.ladderTick();
    g.audio.play(won ? 'questComplete' : 'death');
  }
  _cleanup() {
    const g = this.game, a = this.active;
    for (const c of this.teamB) { c.dispose(); const i = g.enemies.list.indexOf(c); if (i >= 0) g.enemies.list.splice(i, 1); }
    for (const c of this.allies) c.dispose();
    if (a.mode === 'spectate') for (const c of this.teamA) c.dispose();
    this.teamA = []; this.teamB = []; this.allies = [];
    this.spectating = false;
    this.active = null;
    g.ui.hud.showArena(null);
    // restore party & player
    const p = g.player;
    if (p.dead) { p.dead = false; }
    p.hp = Math.max(p.hp, p.stats.maxHp * 0.5);
    for (const m of g.party.members) { m.setVisible(true); if (m.dead) m.revive(0.6); }
    if (a.next) { this.start('tourney', { round: a.next }); return; }
    if (a.mode !== 'spectate') g.teleport(this.arena.x, this.arena.z + this.arena.r + 6, false);
    g.save.save(true);
  }
  ladderTick() { for (const l of this.ladder) l.elo = Math.max(800, l.elo + randInt(-15, 18)); }
  leaderboard() {
    const me = { name: this.game.player.name, elo: this.elo, me: true };
    return [...this.ladder, me].sort((x, y) => y.elo - x.elo);
  }
  territoriesFor() { return TERRITORIES; }
  serialize() { return { elo: this.elo, wins: this.wins, losses: this.losses, ladder: this.ladder, bestTitle: this.bestTitle, tourneyWins: this.tourneyWins }; }
}
