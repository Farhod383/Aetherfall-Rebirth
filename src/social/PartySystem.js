import { Companion } from './Companion.js';
import { ROSTER, ROLES } from '../data/roster.js';
import { bus } from '../core/EventBus.js';
import { chance } from '../core/utils.js';
import { makeMaterial } from '../data/items.js';

export const MAX_PARTY = 5; // including the player

// Party of up to 4 AI companions led by the player.
// Commands: follow (F), attack, hold. Members share XP-level with the leader,
// enter dungeons together and get a share of boss loot.
export class PartySystem {
  constructor(game, data = {}) {
    this.game = game;
    this.mode = data?.mode || 'follow';
    this.hired = new Set(data?.hired || []); // companions you've recruited at least once
    this.members = [];
    for (const m of data?.members || []) if (ROSTER[m.id]) this._add(m.id, m.hp);
    bus.on('enemyKilled', (e) => this.onKill(e));
    bus.on('levelUp', (l) => { for (const m of this.members) m.setLevel(l); });
  }
  get size() { return this.members.length + 1; }
  has(id) { return this.members.some((m) => m.id === id); }
  _add(id, hp) {
    const p = this.game.player;
    const c = new Companion(this.game, id, ROSTER[id], { level: p.level, slot: this.members.length, hp });
    c.placeNear(p.pos);
    this.members.push(c);
    this.game.ui.hud?.renderParty?.();
    return c;
  }
  canRecruit(id) {
    const def = ROSTER[id], p = this.game.player;
    if (this.has(id)) return 'Allaqachon jamoada';
    if (this.size >= MAX_PARTY) return `Jamoa to'la (${MAX_PARTY} kishi)`;
    if (p.level < def.level) return `Lv ${def.level} kerak`;
    if (!this.hired.has(id) && this.game.inventory.gold < def.hire) return `${def.hire} 🪙 kerak`;
    return null;
  }
  invite(id) {
    const why = this.canRecruit(id);
    if (why) { this.game.ui.toast(why); return false; }
    const def = ROSTER[id];
    if (!this.hired.has(id)) { this.game.inventory.addGold(-def.hire); this.hired.add(id); }
    // remove the tavern idler version of this hero if present
    this.game.city?.removeHero?.(id);
    const c = this._add(id);
    c.say('join', true);
    this.game.ui.questToast('Jamoaga qo\'shildi', `${def.name} — ${ROLES[def.role].icon} ${ROLES[def.role].name}`);
    this.game.audio.play('questAccept');
    this.game.guild?.onPartyChange();
    return true;
  }
  dismiss(id) {
    const i = this.members.findIndex((m) => m.id === id);
    if (i < 0) return;
    const m = this.members[i];
    this.game.ui.chat.party(m.name, 'Mayli, tavernada kutaman. Kerak bo\'lsam — chaqiring!', ROLES[m.role].color);
    m.dispose();
    this.members.splice(i, 1);
    this.members.forEach((x, k) => (x.slot = k));
    this.game.city?.restoreHero?.(id);
    this.game.ui.hud?.renderParty?.();
  }
  command(mode) {
    this.mode = mode;
    const names = { follow: 'Ortimdan yuringlar!', attack: 'Hujumga!', hold: 'Shu yerda turinglar!' };
    if (this.members.length) {
      this.game.ui.chat.party(this.game.player.name, names[mode], '#ffe9a8');
      this.game.ui.toast(`Jamoa buyrug'i: ${{ follow: 'Ergashish', attack: 'Hujum', hold: 'Joyida turish' }[mode]}`);
    }
    if (mode !== 'hold') for (const m of this.members) m.focus = null;
    this.game.ui.hud?.renderParty?.();
  }
  focusTarget(e) { for (const m of this.members) m.focus = e; }
  teleportAll(pos) { for (const m of this.members) { m.placeNear(pos); m.action = null; } }
  onKill(e) {
    if (!this.members.length || e.pvp) return;
    const near = this.members.filter((m) => !m.dead && Math.hypot(m.pos.x - e.pos.x, m.pos.z - e.pos.z) < 40);
    if (!near.length) return;
    if (chance(0.25)) near[Math.floor(Math.random() * near.length)].say('kill');
    // shared loot: each nearby member rolls a small material bonus on elites/bosses
    if (e.tier === 'elite' || e.tier === 'boss') {
      for (const m of near) if (chance(e.tier === 'boss' ? 0.6 : 0.3)) {
        this.game.loot.drop(makeMaterial(chance(0.5) ? 'arcane_dust' : 'iron_ore', 1), e.pos, 3 + this.members.indexOf(m));
      }
      this.game.ui.chat.system(`Jamoa o'ljasi bo'lishildi (${near.length + 1} kishi).`, 'quest');
    }
  }
  update(dt) {
    for (const m of this.members) if (m.spawned) m.update(dt);
    // keep companions apart from each other and the player
    const all = this.game.actors();
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j];
      if (a.dead || b.dead) continue;
      const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d2 = dx * dx + dz * dz;
      if (d2 < 0.81 && d2 > 1e-6) {
        const d = Math.sqrt(d2), push = (0.9 - d) * 0.5, ax = (dx / d) * push, az = (dz / d) * push;
        if (a !== this.game.player && !a.pose) { a.pos.x -= ax; a.pos.z -= az; }
        if (b !== this.game.player) { b.pos.x += ax; b.pos.z += az; }
      }
    }
  }
  serialize() {
    return { mode: this.mode, hired: [...this.hired], members: this.members.map((m) => ({ id: m.id, hp: Math.round(m.hp) })) };
  }
}
