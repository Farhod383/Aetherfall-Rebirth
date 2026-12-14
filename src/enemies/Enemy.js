import * as THREE from 'three';
import { ENEMIES, scaledStats } from '../data/enemies.js';
import { buildEnemyModel } from './EnemyModels.js';
import { dampAngle, wrapAngle, clamp, rand } from '../core/utils.js';
import { bus } from '../core/EventBus.js';

// Base monster with a small state machine:
// idle/wander -> (detect) chase -> windup -> attack -> recover ... -> return home / dead
export class Enemy {
  constructor(game, type, level, spawn) {
    this.game = game;
    this.type = type;
    this.def = ENEMIES[type];
    this.level = level;
    this.tier = this.def.tier;
    this.name = this.def.name;
    const s = scaledStats(this.def, level);
    this.maxHp = s.maxHp; this.hp = s.maxHp; this.atk = s.atk; this.def_ = s.def;
    this.spawn = spawn.clone();
    this.pos = spawn.clone();
    this.vel = new THREE.Vector3();
    this.yaw = Math.random() * Math.PI * 2;
    this.model = buildEnemyModel(this.def.model, this.def.color);
    this.radius = this.model.radius;
    this.height = this.model.height;
    game.scene.add(this.model.root);
    this.state = 'idle';
    this.stateT = rand(0, 3);
    this.target = null;
    this.attackCd = rand(0.5, 1.5);
    this.atkState = null; // {phase:'windup'|'attack'|'recover', t, ...}
    this.stunT = 0; this.slowT = 0; this.burn = null; this.poison = null; this.hitT = 0;
    this.dead = false; this.deadT = 0;
    this.targetable = true;
    this.wanderTarget = null;
    this.combo = 0;
    this.knock = new THREE.Vector3();
    this.flying = this.def.model === 'wraith';
    this.active = true;
    this.pos.y = this.ground();
    this.model.root.position.copy(this.pos);
  }
  get def() { return this._def; }
  set def(v) { this._def = v; }
  get defense() { return this.def_; }
  ground() { return this.game.world.getHeight(this.pos.x, this.pos.z); }
  // combat.js expects .def as defence number; expose via getter on combat side
  // current victim: whoever holds aggro (player or a companion), else the player
  get player() { const t = this.target; return t && !t.dead ? t : this.game.player; }
  actors() { return this.game.actors ? this.game.actors() : [this.game.player]; }
  nearestActor(maxD = 1e9) {
    let best = null, bd = maxD;
    for (const a of this.actors()) {
      if (a.dead || a.buffs?.some((b) => b.stealth)) continue;
      if (a === this.game.player && this.game.forest?.peaceful && !this.tutorial) continue;
      const d = Math.hypot(a.pos.x - this.pos.x, a.pos.z - this.pos.z);
      if (d < bd) { bd = d; best = a; }
    }
    return best;
  }

  stun(t) { this.stunT = Math.max(this.stunT, t * (this.tier === 'boss' ? 0.35 : 1)); this.atkState = null; }
  loseAggro() { this.target = null; this.state = 'return'; }
  aggro(by) {
    if (this.target || this.def.style === 'dummy') return;
    this.target = by || this.nearestActor(this.def.aggro * 1.5) || this.game.player;
    this.state = 'chase';
    if (this.tier === 'boss') this.game.ui.hud.showBoss(this);
    this.game.ui.alertMark(this);
  }

  takeDamage(dmg, o = {}) {
    if (this.dead) return;
    this.hp -= dmg;
    this.hitT = 0.15;
    this.lastHit = this.game.time;
    if (!o.dot) {
      if (o.source && this.target && this.target !== o.source && Math.random() < 0.2) this.target = o.source;
      this.aggro(o.source);
      if (o.knockback && this.tier !== 'boss' && o.kbDir) this.knock.addScaledVector(o.kbDir, o.knockback * (this.tier === 'elite' ? 0.4 : 1));
      if (o.stun) this.stun(o.stun);
      if (o.taunt) { this.target = o.source || this.game.player; this.state = 'chase'; }
    }
    if (o.slow) this.slowT = Math.max(this.slowT, o.slow);
    if (o.burn) this.burn = { t: o.burn.dur, dps: o.burn.dps, acc: 0 };
    if (o.poison) this.poison = { t: o.poison.dur, dps: o.poison.dps, acc: 0 };
    if (this.hp <= 0) this.die();
  }
  die() {
    this.hp = 0; this.dead = true; this.deadT = 0; this.targetable = false; this.atkState = null;
    this.game.audio.play(this.tier === 'boss' ? 'bossDeath' : 'enemyDeath');
    this.game.particles.emit(new THREE.Vector3(this.pos.x, this.pos.y + this.height * 0.5, this.pos.z), { count: this.tier === 'boss' ? 120 : 25, color: this.def.color, speed: this.tier === 'boss' ? 12 : 6, life: 1, size: 0.4 });
    bus.emit('enemyKilled', this);
  }

  // --------- AI helpers ---------
  distToPlayer() { return Math.hypot(this.player.pos.x - this.pos.x, this.player.pos.z - this.pos.z); }
  facePlayer(dt, rate = 10) { this.yaw = dampAngle(this.yaw, Math.atan2(this.player.pos.x - this.pos.x, this.player.pos.z - this.pos.z), rate, dt); }
  moveToward(x, z, speed, dt) {
    const dx = x - this.pos.x, dz = z - this.pos.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.05) return 0;
    this.vel.x = (dx / d) * speed; this.vel.z = (dz / d) * speed;
    this.yaw = dampAngle(this.yaw, Math.atan2(dx, dz), 10, dt);
    return d;
  }
  speed() { return this.def.speed * (this.slowT > 0 ? 0.5 : 1) * (this.enraged ? 1.35 : 1); }
  // begin a telegraphed attack
  beginAttack(a) { this.atkState = { phase: 'windup', t: 0, windup: 0.45, active: 0.3, recover: 0.4, ...a }; }
  meleeHit(range, arc = 120, mult = 1, opts = {}) {
    for (const p of this.actors()) {
      if (p.dead) continue;
      const dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z;
      const d = Math.hypot(dx, dz);
      if (d > range + 0.6 || Math.abs(p.pos.y - this.pos.y) > 3) continue;
      if (arc < 360 && Math.abs(wrapAngle(Math.atan2(dx, dz) - this.yaw)) > THREE.MathUtils.degToRad(arc) / 2) continue;
      this.game.combat.hitPlayer(this.atk * mult, this.pos, { attacker: this, victim: p, ...opts });
    }
  }
  circleHit(x, z, r, mult = 1, opts = {}) {
    for (const p of this.actors()) {
      if (p.dead) continue;
      if (Math.hypot(p.pos.x - x, p.pos.z - z) < r + 0.4 && p.pos.y - this.game.world.getHeight(x, z) < 2.5) this.game.combat.hitPlayer(this.atk * mult, new THREE.Vector3(x, 0, z), { attacker: this, victim: p, ...opts });
    }
  }
  lineHit(x, z, yaw, len, width, mult = 1) {
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    for (const p of this.actors()) {
      if (p.dead) continue;
      const dx = p.pos.x - x, dz = p.pos.z - z;
      const along = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx);
      if (along > -0.5 && along < len && side < width / 2 + 0.4) this.game.combat.hitPlayer(this.atk * mult, this.pos, { attacker: this, victim: p });
    }
  }
  shoot(proj, mult = 1, yawOffset = 0, extra = {}) {
    const p = this.player;
    const from = new THREE.Vector3(this.pos.x + Math.sin(this.yaw) * 0.8, this.pos.y + this.height * 0.6, this.pos.z + Math.cos(this.yaw) * 0.8);
    const to = new THREE.Vector3(p.pos.x, p.pos.y + 1.1, p.pos.z);
    const dir = to.sub(from).normalize();
    if (yawOffset) dir.applyAxisAngle(new THREE.Vector3(0, 1, 0), yawOffset);
    this.game.combat.spawnProjectile({ owner: 'enemy', pos: from, dir, speed: proj.speed, range: 40, radius: 0.5, dmg: this.atk * mult, shape: proj.shape, color: proj.color, explode: proj.explode, opts: { slow: proj.slow, attacker: this }, ...extra });
  }

  // --------- per-style attack selection (bosses override) ---------
  chooseAttack(d) {
    const st = this.def.style;
    if (st === 'melee') {
      if (d <= this.def.range) { this.beginAttack({ kind: 'melee', windup: 0.4 }); return true; }
    } else if (st === 'ranged' || st === 'caster') {
      if (d <= this.def.range) {
        if (st === 'caster' && Math.random() < 0.35) {
          const p = this.player;
          const tx = p.pos.x, tz = p.pos.z;
          this.game.effects.telegraph({ x: tx, z: tz, radius: 3.2, duration: 1.2, color: 0x7fe0ff });
          this.beginAttack({ kind: 'ground', windup: 1.2, tx, tz });
        } else this.beginAttack({ kind: 'shoot', windup: st === 'caster' ? 0.7 : 0.55 });
        return true;
      }
    } else if (st === 'charger') {
      if (d > 6 && d < 18 && Math.random() < 0.6) {
        const yaw = Math.atan2(this.player.pos.x - this.pos.x, this.player.pos.z - this.pos.z);
        this.yaw = yaw;
        this.game.effects.telegraph({ x: this.pos.x, z: this.pos.z, kind: 'rect', yaw, length: 20, width: 3, duration: 0.9, color: 0xff5030 });
        this.beginAttack({ kind: 'charge', windup: 0.9, active: 0.75, yaw, hitDone: false });
        return true;
      }
      if (d <= this.def.range) { this.beginAttack({ kind: 'melee', windup: 0.5 }); return true; }
    } else if (st === 'heavy') {
      if (d <= this.def.range + 0.5) {
        if (Math.random() < 0.4) {
          this.game.effects.telegraph({ x: this.pos.x, z: this.pos.z, radius: 4.2, duration: 1.0, color: 0xff3030 });
          this.beginAttack({ kind: 'slam', windup: 1.0, recover: 0.7 });
        } else this.beginAttack({ kind: 'melee', windup: 0.55, mult: 1.2 });
        return true;
      }
    }
    return false;
  }
  executeAttack() {
    const a = this.atkState;
    switch (a.kind) {
      case 'melee': this.meleeHit(this.def.range, 130, a.mult || 1); this.game.audio.play('enemySwing'); break;
      case 'shoot': this.shoot(this.def.proj, 1); this.game.audio.play(this.def.proj.shape === 'arrow' ? 'bow' : 'magic'); break;
      case 'ground':
        this.circleHit(a.tx, a.tz, 3.2, 1.3, { slow: 2 });
        this.game.effects.pillar(new THREE.Vector3(a.tx, 0, a.tz), 0xbff4ff, 3, 6, 0.5);
        this.game.particles.emit(new THREE.Vector3(a.tx, this.game.world.getHeight(a.tx, a.tz) + 0.5, a.tz), { count: 25, color: 0xbff4ff, speed: 7, life: 0.6 });
        this.game.audio.play('impact');
        break;
      case 'slam':
        this.circleHit(this.pos.x, this.pos.z, 4.2, 1.6);
        this.game.effects.ring(this.pos, 0xffaa66, 0.5, 4.2, 0.4, 0.2);
        this.game.particles.emit(this.pos, { count: 30, color: 0xb0a080, speed: 8, life: 0.6 });
        this.game.cameraCtl.shake(0.3);
        this.game.audio.play('impact');
        break;
      default: break;
    }
  }
  updateAttack(dt) {
    const a = this.atkState;
    a.t += dt;
    if (a.phase === 'windup') {
      if (a.kind !== 'charge') this.facePlayer(dt, a.kind === 'slam' ? 3 : 8);
      if (a.t >= a.windup) { a.phase = 'attack'; a.t = 0; if (a.kind !== 'charge') this.executeAttack(); }
    } else if (a.phase === 'attack') {
      if (a.kind === 'charge') {
        this.vel.x = Math.sin(a.yaw) * 24; this.vel.z = Math.cos(a.yaw) * 24;
        if (!a.hitDone && this.distToPlayer() < this.radius + 1.2) { a.hitDone = true; this.game.combat.hitPlayer(this.atk * 1.8, this.pos, { attacker: this, victim: this.player }); }
        if (Math.random() < 0.5) this.game.particles.emit(this.pos, { count: 2, color: 0xb0a080, speed: 2, life: 0.4 });
      }
      if (a.t >= a.active) { a.phase = 'recover'; a.t = 0; }
    } else if (a.t >= a.recover) {
      this.atkState = null;
      this.attackCd = this.def.cd * rand(0.8, 1.2) * (this.enraged ? 0.7 : 1);
      this.combo++;
    }
  }

  update(dt) {
    const g = this.game;
    if (this.dead) {
      this.deadT += dt;
      this.model.animate(dt, { speed: 0, dead: true, deadT: this.deadT });
      if (this.deadT > 1.6) this.model.root.position.y = this.pos.y - (this.deadT - 1.6) * 1.5;
      return;
    }
    const p = this.player;
    const d = this.distToPlayer();
    this.vel.x = 0; this.vel.z = 0;
    this.hitT -= dt; this.slowT -= dt; this.attackCd -= dt;
    // DoTs
    for (const k of ['burn', 'poison']) {
      const dot = this[k];
      if (!dot) continue;
      dot.t -= dt; dot.acc += dt;
      if (dot.acc >= 0.5) { dot.acc = 0; g.combat.dotEnemy(this, dot.dps * 0.5, k); if (Math.random() < 0.7) g.particles.emit(new THREE.Vector3(this.pos.x, this.pos.y + this.height * 0.6, this.pos.z), { count: 4, color: k === 'burn' ? 0xff7a2a : 0x7cff4d, speed: 2, life: 0.5, up: 2 }); }
      if (dot.t <= 0) this[k] = null;
      if (this.dead) return;
    }
    if (this.stunT > 0) {
      this.stunT -= dt;
      if (Math.random() < 0.2) g.particles.emit(new THREE.Vector3(this.pos.x, this.pos.y + this.height + 0.2, this.pos.z), { count: 1, color: 0xffee58, speed: 1, life: 0.5, gravity: 0, up: 0 });
    } else if (this.def.style !== 'dummy') {
      this.think(dt, d);
    }
    // knockback & movement
    this.vel.add(this.knock);
    this.knock.multiplyScalar(Math.pow(0.002, dt));
    this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt;
    if (this.tier !== 'boss' || this.def.model !== 'golem') g.world.collision.resolve(this.pos, this.radius * 0.8);
    const gh = this.ground();
    this.pos.y = gh + (this.floatY || 0);
    this.model.root.position.copy(this.pos);
    this.model.root.rotation.y = this.yaw;
    const sp = Math.hypot(this.vel.x, this.vel.z) / Math.max(1, this.def.speed);
    const a = this.atkState;
    this.model.animate(dt, {
      speed: clamp(sp, 0, 1.2), action: a ? (a.phase === 'windup' ? 'windup' : a.phase === 'attack' ? 'attack' : null) : null,
      t: a ? clamp(a.t / (a.phase === 'windup' ? a.windup : a.active), 0, 1) : 0, hit: Math.max(0, this.hitT), combo: this.combo, anim: a?.anim,
    });
    // hit flash
    const flash = this.hitT > 0;
    if (flash !== this._flash) {
      this._flash = flash;
      this.model.flash?.(flash);
    }
  }

  think(dt, d) {
    const p = this.player;
    if (this.atkState) { this.updateAttack(dt); return; }
    const homeD = Math.hypot(this.pos.x - this.spawn.x, this.pos.z - this.spawn.z);
    switch (this.state) {
      case 'idle':
      case 'wander': {
        { const n = this.nearestActor(this.def.aggro); if (n) { this.aggro(n); break; } }
        this.stateT -= dt;
        if (this.stateT <= 0) {
          this.stateT = rand(2, 5);
          if (Math.random() < 0.6) { const a = Math.random() * 6.28, r = rand(2, 7); this.wanderTarget = new THREE.Vector3(this.spawn.x + Math.cos(a) * r, 0, this.spawn.z + Math.sin(a) * r); this.state = 'wander'; }
          else { this.wanderTarget = null; this.state = 'idle'; }
        }
        if (this.wanderTarget && this.moveToward(this.wanderTarget.x, this.wanderTarget.z, this.def.speed * 0.35, dt) < 0.5) this.wanderTarget = null;
        break;
      }
      case 'chase': {
        if (p.dead || (p.buffs?.some((b) => b.stealth))) {
          const n = this.nearestActor(this.def.aggro * 1.5);
          if (n && n !== p) { this.target = n; break; }
        }
        if (p.dead || homeD > (this.tier === 'boss' ? 38 : 45) || p.buffs?.some((b) => b.stealth)) { this.loseAggro(); break; }
        this.lastCombatT = this.game.time;
        p.lastCombat = this.game.time;
        const keep = this.def.keep || 0;
        if (this.attackCd <= 0 && this.chooseAttack(d)) break;
        if (keep && d < keep * 0.6) {
          // back away from the player while kiting
          const ax = this.pos.x - p.pos.x, az = this.pos.z - p.pos.z;
          this.moveToward(this.pos.x + ax, this.pos.z + az, this.speed() * 0.7, dt);
          this.facePlayer(dt);
        } else if (d > (keep ? Math.min(this.def.range * 0.85, keep * 1.4) : this.def.range * 0.85)) {
          this.moveToward(p.pos.x, p.pos.z, this.speed(), dt);
        } else this.facePlayer(dt);
        break;
      }
      case 'return': {
        this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.5 * dt);
        if (this.moveToward(this.spawn.x, this.spawn.z, this.def.speed * 1.2, dt) < 1) {
          this.state = 'idle'; this.hp = this.maxHp; this.enraged = false;
          if (this.tier === 'boss') { this.game.ui.hud.hideBoss(this); this.onReset?.(); }
        }
        break;
      }
      default: break;
    }
  }
  dispose() { this.game.scene.remove(this.model.root); }
}
