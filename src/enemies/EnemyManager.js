import * as THREE from 'three';
import { Enemy } from './Enemy.js';
import { Gorrath } from '../bosses/Gorrath.js';
import { Vargul, Aldren, Ilvira, CREATOR_LINES } from '../bosses/StoryBosses.js';
import { Nyxara } from '../bosses/Nyxara.js';
import { BoneLord } from '../bosses/BoneLord.js';
import { ENEMIES } from '../data/enemies.js';
import { SPAWNERS } from '../data/world.js';
import { randInt, rand, chance } from '../core/utils.js';
import { bus } from '../core/EventBus.js';
import { generateEquipment, makeMaterial, makeConsumable, rarityById } from '../data/items.js';

const BOSS_CLASSES = { gorrath: Gorrath, nyxara: Nyxara, bone_lord: BoneLord, vargul: Vargul, aldren: Aldren, ilvira: Ilvira };

export class EnemyManager {
  constructor(game) {
    this.game = game;
    this.list = [];
    this.respawnQueue = [];
    for (const sp of SPAWNERS) {
      for (let i = 0; i < sp.n; i++) {
        const a = Math.random() * Math.PI * 2, r = sp.r ? Math.sqrt(Math.random()) * sp.r : 0;
        const pos = new THREE.Vector3(sp.x + Math.cos(a) * r, 0, sp.z + Math.sin(a) * r);
        if (sp.type === 'training_dummy' || sp.fixed) pos.set(sp.x, 0, sp.z);
        this.spawn(sp.type, randInt(sp.lvl[0], sp.lvl[1]), pos, { spawner: sp });
      }
    }
    bus.on('enemyKilled', (e) => this.onKilled(e));
  }
  spawn(type, level, pos, extra = {}) {
    const Cls = BOSS_CLASSES[type] || Enemy;
    const e = new Cls(this.game, type, level, pos);
    Object.assign(e, extra);
    this.list.push(e);
    return e;
  }
  onKilled(e) {
    if (e.pvp) return; // PvP fighters give no monster loot
    const g = this.game, p = g.player;
    const def = e.def;
    // rewards
    const lvlDiff = e.level - p.level;
    const xpMul = Math.max(0.2, Math.min(1.5, 1 + lvlDiff * 0.1));
    p.gainXP(Math.round(def.xp * (1 + 0.15 * (e.level - 1)) * xpMul));
    const gold = randInt(def.gold[0], def.gold[1]) * (1 + Math.floor(e.level / 4));
    if (gold > 0) { g.inventory.addGold(gold); g.ui.damageNumber(e.pos.x, e.pos.y + e.height + 0.8, e.pos.z, `+${gold}g`, 'gold'); }
    const drops = [];
    for (const [id, ch] of Object.entries(def.drops || {})) if (chance(ch)) drops.push(makeMaterial(id, id === 'iron_ore' || id === 'beast_hide' ? randInt(1, 2) : 1));
    const eqChance = def.equipChance ?? (e.tier === 'normal' ? 0.12 : 0);
    if (chance(eqChance)) drops.push(generateEquipment(e.level, { rarity: def.guaranteedRarity, classId: p.classId }));
    if (e.tier === 'boss') drops.push(generateEquipment(e.level, { rarity: 'rare', classId: p.classId, slot: 'weapon' }));
    if (e.tier !== 'dummy' && chance(0.08)) drops.push(makeConsumable(chance(0.5) ? 'hp_potion' : 'mp_potion', 1));
    drops.forEach((it, i) => g.loot.drop(it, e.pos, i));
    if (e.tier === 'elite' || e.tier === 'boss') g.flags[e.type + 'Defeated'] = true;
    if (e.tier === 'boss') {
      g.ui.hud.hideBoss(e);
      g.ui.bossBanner(`${e.name} mag\'lub etildi!`, true);
      g.flags[e.type + 'Defeated'] = true;
      // story bosses: the Creator speaks
      const lines = CREATOR_LINES[e.type];
      if (lines) lines.forEach((l, i) => setTimeout(() => { g.ui.chat.system(`YARATUVCHI: «${l}»`, 'quest'); if (i === 0) g.ui.questToast('Yaratuvchi ovozi', l); g.audio.play('divine'); }, 1800 + i * 3200));
      g.save.save();
    }
    if (!e.noRespawn) {
      this.respawnQueue.push({ t: def.respawn ?? (e.tier === 'elite' ? 45 : 18), type: e.type, level: e.level, spawn: e.spawn.clone(), spawner: e.spawner });
    }
  }
  nearestAlive(pos, maxD = 30) {
    let best = null, bd = maxD;
    for (const e of this.list) {
      if (e.dead || !e.targetable) continue;
      const d = Math.hypot(e.pos.x - pos.x, e.pos.z - pos.z);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  update(dt) {
    const p = this.game.player;
    const viewD = this.game.settings.viewDistance;
    // respawns
    for (let i = this.respawnQueue.length - 1; i >= 0; i--) {
      const r = this.respawnQueue[i];
      r.t -= dt;
      if (r.t <= 0) {
        // don't pop monsters in right next to the player
        if (Math.hypot(p.pos.x - r.spawn.x, p.pos.z - r.spawn.z) < 18 && r.type !== 'training_dummy') { r.t = 3; continue; }
        this.respawnQueue.splice(i, 1);
        this.spawn(r.type, r.level, r.spawn, { spawner: r.spawner });
      }
    }
    for (let i = this.list.length - 1; i >= 0; i--) {
      const e = this.list[i];
      const d = Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z);
      const near = d < Math.min(viewD, 140) || e.target;
      e.model.root.visible = d < viewD + 10;
      if (near) e.update(dt);
      if (e.dead && e.deadT > 3) { e.dispose(); this.list.splice(i, 1); }
    }
    // simple separation so mobs don't stack
    for (let i = 0; i < this.list.length; i++) {
      const a = this.list[i];
      if (a.dead || !a.target) continue;
      for (let j = i + 1; j < this.list.length; j++) {
        const b = this.list[j];
        if (b.dead) continue;
        const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z;
        const rr = (a.radius + b.radius) * 0.9;
        const d2 = dx * dx + dz * dz;
        if (d2 < rr * rr && d2 > 1e-6) {
          const d = Math.sqrt(d2), push = (rr - d) * 0.5;
          const ax = (dx / d) * push, az = (dz / d) * push;
          if (a.tier !== 'boss') { a.pos.x -= ax; a.pos.z -= az; }
          if (b.tier !== 'boss') { b.pos.x += ax; b.pos.z += az; }
        }
      }
      // keep monsters from walking through the player
      const dx = a.pos.x - p.pos.x, dz = a.pos.z - p.pos.z;
      const rr = a.radius + 0.45, d2 = dx * dx + dz * dz;
      if (d2 < rr * rr && d2 > 1e-6 && !(a.atkState?.kind === 'charge')) { const d = Math.sqrt(d2); a.pos.x = p.pos.x + (dx / d) * rr; a.pos.z = p.pos.z + (dz / d) * rr; }
    }
  }
  resetAggro() { for (const e of this.list) if (e.target) e.loseAggro(); }
}
export { rarityById };
