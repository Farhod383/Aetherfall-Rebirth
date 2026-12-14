import * as THREE from 'three';
import { SKILL_MAX_LEVEL } from '../data/classes.js';
import { MYRIAD_FORMS } from '../data/items.js';
import { bus } from '../core/EventBus.js';

// Interprets data-driven skill definitions (see data/classes.js).
export class SkillSystem {
  constructor(game) {
    this.game = game;
    this.cooldowns = {}; // id -> remaining
    this.lastSkillId = null;
  }
  get player() { return this.game.player; }
  skills() { return this.player.cls.skills; }
  levelOf(s) { return this.player.skillLevels[s.id] || 0; }
  isUnlocked(s) { return this.player.level >= s.unlock && this.levelOf(s) > 0; }
  scaledMult(s) { return (s.mult || 0) * (1 + 0.15 * (this.levelOf(s) - 1)); }
  scaledCd(s) { return s.cd * (1 - 0.05 * (this.levelOf(s) - 1)); }
  cdRemaining(id) { return Math.max(0, this.cooldowns[id] || 0); }

  upgrade(s) {
    const p = this.player;
    if (p.skillPoints <= 0 || p.level < s.unlock || this.levelOf(s) >= SKILL_MAX_LEVEL) return false;
    p.skillLevels[s.id] = this.levelOf(s) + 1;
    p.skillPoints--;
    this.game.audio.play('upgrade');
    return true;
  }
  resetPoints() {
    const p = this.player;
    let refund = 0;
    for (const s of this.skills()) { const l = this.levelOf(s); if (l > 1) { refund += l - 1; p.skillLevels[s.id] = 1; } }
    p.skillPoints += refund;
  }

  tryCast(index) {
    const s = this.skills()[index];
    const p = this.player;
    if (!s || p.dead) return;
    if (!this.isUnlocked(s)) { this.game.ui.toast(`${s.name} — ${s.unlock}-darajada ochiladi`); return; }
    if (this.cdRemaining(s.id) > 0) { this.game.ui.toast(`${s.name} hali tayyor emas (cooldown)`); this.game.audio.play('error'); return; }
    if (p.mp < s.cost) { this.game.ui.toast(`${p.resource === 'mana' ? 'MP' : 'Energiya'} yetmaydi`); this.game.audio.play('error'); return; }
    if (p.action && p.action.type !== 'attack') { this.queued = { index, t: this.game.time }; return; } // buffered until the current action ends
    this.queued = null;
    this.cast(s, this.scaledMult(s), this.levelOf(s));
    p.mp -= s.cost;
    this.cooldowns[s.id] = this.scaledCd(s);
    this._chain(s.id);
    bus.emit('skillUsed', s.id);
  }
  // Myriad Arm form art (R)
  tryFormArt() {
    const p = this.player;
    if (!p.myriad) { this.game.ui.toast('Forma San\'atidan foydalanish uchun Ming Qiyofani taqing.'); return; }
    const f = MYRIAD_FORMS[p.form];
    const id = 'art_' + f.id;
    if (this.cdRemaining(id) > 0) { this.game.ui.toast(`${f.art.name} hali tayyor emas (cooldown)`); return; }
    if (p.mp < f.art.cost) { this.game.ui.toast('MP/Energiya yetmaydi'); return; }
    if (p.action && p.action.type !== 'attack') return;
    const art = { ...f.art, id, ticks: f.art.ticks || 1, tickInterval: f.art.tickInterval || 0.2 };
    this.cast(art, art.mult || 0, 1 + (p.myriad.awakened ? 2 : 0));
    p.mp -= art.cost;
    this.cooldowns[id] = art.cd;
    this._chain(id);
  }
  // Skill chain: using a *different* skill within 3s raises the chain (+12% dmg per step, max x5)
  _chain(id) {
    const p = this.player;
    if (this.lastSkillId && this.lastSkillId !== id && p.chainTimer > 0) p.chain = Math.min(5, p.chain + 1);
    else p.chain = 1;
    p.chainTimer = 3;
    this.lastSkillId = id;
    this.game.ui.hud.setChain(p.chain);
  }

  cast(s, mult, lvl) {
    const g = this.game, p = this.player, combat = g.combat, fx = g.effects;
    const yaw = p.aimYaw();
    const color = s.color ?? 0xffffff;
    const fwd = p.forward(yaw);
    const animDur = s.type === 'dash' ? 0.32 : s.anim === 'spin' ? 0.2 + (s.ticks || 1) * (s.tickInterval || 0.2) : 0.45;
    const status = { stun: s.stun, slow: s.slow, burn: s.burn, poison: s.poison, knockback: s.knockback, critBonus: s.critBonus, taunt: s.taunt, color };
    g.audio.play(s.anim === 'cast' ? 'cast' : s.anim === 'shoot' ? 'bow' : 'skill');
    p.lastCombat = g.time;
    const doTicks = (fn) => { for (let i = 0; i < (s.ticks || 1); i++) combat.after(i * (s.tickInterval || 0.2), fn); };

    switch (s.type) {
      case 'slash': {
        p.startAction({ type: 'skill', anim: s.anim, dur: 0.4, hitAt: 0.4, yaw, onHit: () => doTicks(() => {
          for (const e of combat.inArc(p.pos, p.yaw, s.range, s.arc)) combat.hitEnemy(e, mult, { ...status, kbFrom: p.pos });
          fx.slashArc(p.pos, p.yaw, s.range, s.arc, color, { tilt: (Math.random() - 0.5) * 0.8, life: 0.25 });
          g.audio.play('swing');
        }) });
        break;
      }
      case 'nova': {
        const delay = s.delay || 0;
        if (delay) fx.telegraph({ x: p.pos.x, z: p.pos.z, radius: s.radius, duration: delay, color });
        p.startAction({ type: 'skill', anim: s.anim, dur: Math.max(animDur, delay + 0.2), hitAt: Math.min(0.9, delay ? delay / (delay + 0.2) : 0.3), yaw, moveMul: s.anim === 'spin' ? 0.6 : 0.2, onHit: () => doTicks(() => {
          for (const e of combat.inRadius(p.pos.x, p.pos.z, s.radius)) combat.hitEnemy(e, mult, { ...status, kbFrom: p.pos, heavy: s.mult > 3 });
          fx.ring(p.pos, color, 0.5, s.radius, 0.35, 0.3);
          if (s.anim === 'spin') fx.slashArc(p.pos, p.yaw + Math.random() * 6, s.radius, 300, color, { life: 0.2 });
          g.particles.emit(new THREE.Vector3(p.pos.x, p.pos.y + 0.5, p.pos.z), { count: 14, color, speed: 8, life: 0.5, radius: s.radius * 0.5 });
          if (s.heal) p.heal(p.stats.maxHp * s.heal);
          if (s.mult > 3) { g.cameraCtl.shake(0.4); g.audio.play('explode'); }
        }) });
        break;
      }
      case 'dash': {
        const dist = s.distance;
        const dir = fwd.clone().multiplyScalar(Math.sign(dist));
        if (s.teleport) {
          const from = p.pos.clone();
          g.particles.emit(new THREE.Vector3(from.x, from.y + 1, from.z), { count: 30, color, speed: 4, life: 0.5 });
          p.pos.addScaledVector(dir, Math.abs(dist));
          g.world.collision.resolve(p.pos, 0.45);
          p.pos.y = g.world.getHeight(p.pos.x, p.pos.z);
          g.particles.emit(new THREE.Vector3(p.pos.x, p.pos.y + 1, p.pos.z), { count: 30, color, speed: 4, life: 0.5 });
          p.iframes = 0.4;
          p.startAction({ type: 'skill', anim: 'cast', dur: 0.25, hitAt: 1, yaw });
          break;
        }
        const dur = 0.3;
        const vel = dir.clone().multiplyScalar(Math.abs(dist) / dur);
        if (s.iframes) p.iframes = dur + 0.05;
        const start = p.pos.clone();
        const hitSet = new Set();
        p.startAction({ type: 'skill', anim: s.anim, dur, hitAt: 1, yaw: dist < 0 ? yaw : yaw, dash: vel, back: dist < 0, onHit: () => {} });
        if (mult > 0) {
          // sweep the dash path several times as the player moves
          for (let i = 1; i <= 5; i++) combat.after((dur * i) / 5, () => {
            for (const e of combat.inLine(start, yaw, start.distanceTo(p.pos) + 1, s.width || 2)) {
              if (hitSet.has(e)) continue; hitSet.add(e);
              combat.hitEnemy(e, mult, { ...status, kbFrom: p.pos });
            }
            g.particles.emit(new THREE.Vector3(p.pos.x, p.pos.y + 1, p.pos.z), { count: 6, color, speed: 2, life: 0.4 });
          });
          combat.after(dur, () => fx.beam(start, yaw, start.distanceTo(p.pos), s.width || 2, color, 0.3));
        }
        break;
      }
      case 'projectile': {
        const fire = () => {
          const aim = combat.aimYaw(p.pos, p.aimYaw(), s.range);
          p.yaw = aim;
          const n = s.count || 1;
          for (let i = 0; i < n; i++) {
            let off = 0;
            if (n > 1) off = s.spread >= 360 ? (i / n) * Math.PI * 2 : THREE.MathUtils.degToRad(-s.spread / 2 + (s.spread * i) / (n - 1));
            combat.spawnProjectile({
              owner: 'player', pos: p.handPos(), dir: p.forward(aim + off), speed: s.speed, range: s.range, radius: s.radius,
              mult, pierce: s.pierce, explode: s.explode, shape: s.shape, color, homing: s.homing, multiHit: s.multiHit, opts: status,
              size: s.shape === 'orb' ? (s.explode ? 1.6 : 1) : undefined,
            });
          }
          if (s.anim === 'shoot') g.audio.play(p.weaponStyle().key === 'gun' ? 'gun' : 'bow');
        };
        p.startAction({ type: 'skill', anim: s.anim, dur: 0.4 + (s.burst ? s.burst * s.burstGap : 0), hitAt: 0.45, yaw, onHit: () => {
          if (s.burst) for (let i = 0; i < s.burst; i++) combat.after(i * s.burstGap, fire); else fire();
        } });
        break;
      }
      case 'ground':
      case 'leap': {
        const tx = p.pos.x + fwd.x * (s.distance || 0), tz = p.pos.z + fwd.z * (s.distance || 0);
        const target = new THREE.Vector3(tx, g.world.getHeight(tx, tz), tz);
        if (s.type === 'leap') {
          const dur = 0.55;
          const vel = new THREE.Vector3(tx - p.pos.x, 0, tz - p.pos.z).divideScalar(dur);
          p.vel.y = 7.2;
          p.grounded = false;
          p.iframes = dur;
          fx.telegraph({ x: tx, z: tz, radius: s.radius, duration: dur, color });
          p.startAction({ type: 'skill', anim: 'slam', dur, hitAt: 0.99, yaw, dash: vel, onHit: () => {
            for (const e of combat.inRadius(p.pos.x, p.pos.z, s.radius)) combat.hitEnemy(e, mult, { ...status, kbFrom: p.pos, heavy: true, knockback: 8 });
            fx.ring(p.pos, color, 0.5, s.radius, 0.5, 0.2);
            fx.flash(new THREE.Vector3(p.pos.x, p.pos.y + 0.5, p.pos.z), color, s.radius * 0.6, 0.25);
            g.particles.emit(p.pos, { count: 50, color: 0xc8b088, speed: 10, life: 0.8 });
            g.cameraCtl.shake(0.5); g.audio.play('explode');
          } });
          break;
        }
        const delay = s.delay || 0.3;
        fx.telegraph({ x: tx, z: tz, radius: s.radius, duration: delay, color });
        p.startAction({ type: 'skill', anim: s.anim, dur: 0.45, hitAt: 0.5, yaw });
        combat.after(delay, () => {
          for (let i = 0; i < (s.ticks || 1); i++) combat.after(i * (s.tickInterval || 0.25), () => {
            for (const e of combat.inRadius(tx, tz, s.radius)) combat.hitEnemy(e, mult, { ...status, kbFrom: target, heavy: s.mult >= 4 });
            fx.pillar(target, color, s.radius * (s.ticks > 1 ? 0.8 : 1), s.ticks > 1 ? 6 : 14, 0.45);
            fx.ring(target, color, 0.5, s.radius, 0.4, 0.2);
            g.particles.emit(new THREE.Vector3(tx, target.y + 0.5, tz), { count: s.mult >= 4 ? 60 : 20, color, speed: s.mult >= 4 ? 12 : 7, life: 0.7, radius: s.radius * 0.5 });
            if (s.mult >= 4) { g.cameraCtl.shake(0.6); g.audio.play('explode'); } else g.audio.play('impact');
          });
        });
        break;
      }
      case 'beam': {
        p.startAction({ type: 'skill', anim: s.anim, dur: 0.45, hitAt: 0.5, yaw, onHit: () => {
          for (const e of combat.inLine(p.pos, p.yaw, s.length, s.width)) combat.hitEnemy(e, mult, { ...status, kbFrom: p.pos });
          fx.beam(p.pos, p.yaw, s.length, s.width, color, 0.4);
          g.particles.emit(new THREE.Vector3(p.pos.x + fwd.x * s.length * 0.5, p.pos.y + 0.5, p.pos.z + fwd.z * s.length * 0.5), { count: 20, color, speed: 5, life: 0.5, radius: s.length * 0.3 });
          g.cameraCtl.shake(0.2); g.audio.play('impact');
        } });
        break;
      }
      case 'buff': {
        p.startAction({ type: 'skill', anim: 'cast', dur: 0.4, hitAt: 0.5, yaw, faceAim: false, onHit: () => {
          p.addBuff({ id: s.id, name: s.name, icon: s.icon, dur: s.duration, buff: Object.fromEntries(Object.entries(s.buff).map(([k, v]) => [k, v * (1 + 0.1 * (lvl - 1))])), stealth: s.stealth });
          fx.ring(p.pos, color, 0.3, 3, 0.5, 0.2);
          fx.pillar(p.pos, color, 1.2, 4, 0.6);
          if (s.stealth) { p.model.setOpacity(0.3); for (const e of g.enemies.list) if (e.target === p) e.loseAggro(); }
        } });
        break;
      }
      case 'heal': {
        p.startAction({ type: 'skill', anim: 'cast', dur: 0.4, hitAt: 0.5, faceAim: false, onHit: () => {
          p.heal(p.stats.maxHp * s.heal * (1 + 0.1 * (lvl - 1)));
          fx.pillar(p.pos, color, 1.3, 5, 0.7);
          g.particles.emit(new THREE.Vector3(p.pos.x, p.pos.y + 0.5, p.pos.z), { count: 30, color, speed: 2, life: 1, up: 3, gravity: -1, radius: 1 });
          g.audio.play('heal');
        } });
        break;
      }
      case 'shield': {
        p.startAction({ type: 'skill', anim: 'cast', dur: 0.4, hitAt: 0.5, faceAim: false, onHit: () => {
          p.addShield(p.stats.maxHp * s.shield * (1 + 0.1 * (lvl - 1)), s.duration, color);
          g.audio.play('shield');
          if (s.nova) {
            for (const e of combat.inRadius(p.pos.x, p.pos.z, s.nova.radius)) combat.hitEnemy(e, s.nova.mult, { knockback: s.nova.knockback, kbFrom: p.pos, color });
            fx.ring(p.pos, color, 0.5, s.nova.radius, 0.4, 0.3);
          }
        } });
        break;
      }
      case 'zone': {
        const tx = p.pos.x + fwd.x * (s.distance || 0), tz = p.pos.z + fwd.z * (s.distance || 0);
        p.startAction({ type: 'skill', anim: s.anim, dur: 0.4, hitAt: 0.5, yaw, onHit: () => {
          const handle = fx.zone(tx, tz, s.radius, color, s.duration);
          const ty = g.world.getHeight(tx, tz);
          combat.addZone({
            duration: s.duration, interval: s.trigger ? 0.1 : s.tickInterval, fx: handle,
            onTick: (z) => {
              const hits = combat.inRadius(tx, tz, s.radius);
              if (s.trigger) {
                if (!hits.length) return;
                for (const e of hits) combat.hitEnemy(e, mult, { ...status, kbFrom: new THREE.Vector3(tx, ty, tz), heavy: true });
                fx.flash(new THREE.Vector3(tx, ty + 0.5, tz), color, s.radius, 0.25);
                g.particles.emit(new THREE.Vector3(tx, ty + 0.3, tz), { count: 40, color, speed: 9, life: 0.6 });
                g.audio.play('explode');
                z.done = true;
                return;
              }
              for (const e of hits) combat.hitEnemy(e, mult, { ...status });
              if (s.healPerTick && Math.hypot(p.pos.x - tx, p.pos.z - tz) < s.radius) p.heal(p.stats.maxHp * s.healPerTick);
              g.particles.emit(new THREE.Vector3(tx, ty + 0.3, tz), { count: 8, color, speed: 2, life: 0.8, radius: s.radius * 0.7, up: 2 });
            },
          });
        } });
        break;
      }
      default: break;
    }
  }
  update(dt) {
    for (const k in this.cooldowns) if (this.cooldowns[k] > 0) this.cooldowns[k] -= dt;
    // fire a skill pressed slightly early (input buffer, 0.6s window)
    const q = this.queued;
    if (q && (!this.player.action || this.player.action.type === 'attack')) {
      this.queued = null;
      if (this.game.time - q.t < 0.6) this.tryCast(q.index);
    }
  }
  serialize() { return {}; }
}
