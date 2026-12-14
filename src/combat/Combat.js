import * as THREE from 'three';
import { bus } from '../core/EventBus.js';
import { wrapAngle } from '../core/utils.js';

// Damage resolution, hit queries, and projectiles for both sides.
const GEO = {
  orb: new THREE.IcosahedronGeometry(0.32, 1),
  arrow: new THREE.CylinderGeometry(0.03, 0.03, 1.0, 4).rotateX(Math.PI / 2),
  bullet: new THREE.CapsuleGeometry(0.09, 0.45, 2, 6).rotateX(Math.PI / 2),
  wave: new THREE.TorusGeometry(1.4, 0.18, 4, 16, Math.PI * 0.8).rotateZ(Math.PI * 0.1).rotateX(Math.PI / 2).translate(0, 0, -1.4),
  tornado: new THREE.ConeGeometry(1.6, 4.5, 10, 1, true).rotateX(Math.PI).translate(0, 1.5, 0),
  rock: new THREE.DodecahedronGeometry(0.8, 0),
};
const TIP = new THREE.ConeGeometry(0.07, 0.25, 4).rotateX(Math.PI / 2).translate(0, 0, 0.6);

export class Combat {
  constructor(game) {
    this.game = game;
    this.projectiles = [];
    this.zones = [];
    this.delayed = [];
    this.hitCount = 0;
    this.hitTimer = 0;
  }
  get enemies() { return this.game.enemies.list; }

  // ------------ queries ------------
  inArc(origin, yaw, range, arcDeg) {
    const half = THREE.MathUtils.degToRad(arcDeg) / 2;
    return this.enemies.filter((e) => {
      if (e.dead || !e.targetable) return false;
      const dx = e.pos.x - origin.x, dz = e.pos.z - origin.z;
      const d = Math.hypot(dx, dz);
      if (d > range + e.radius) return false;
      if (Math.abs(e.pos.y - origin.y) > 4 + e.radius) return false;
      if (d < e.radius + 0.4 || arcDeg >= 360) return true;
      return Math.abs(wrapAngle(Math.atan2(dx, dz) - yaw)) <= half + Math.atan2(e.radius, d);
    });
  }
  inRadius(x, z, r) {
    return this.enemies.filter((e) => !e.dead && e.targetable && Math.hypot(e.pos.x - x, e.pos.z - z) <= r + e.radius);
  }
  inLine(origin, yaw, length, width) {
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    return this.enemies.filter((e) => {
      if (e.dead || !e.targetable) return false;
      const dx = e.pos.x - origin.x, dz = e.pos.z - origin.z;
      const along = dx * fx + dz * fz;
      const side = Math.abs(dx * fz - dz * fx);
      return along > -e.radius && along < length + e.radius && side < width / 2 + e.radius;
    });
  }
  // soft lock-on for ranged attacks
  aimYaw(origin, yaw, range = 30, cone = 28) {
    let best = null, bestScore = 1e9;
    const half = THREE.MathUtils.degToRad(cone);
    for (const e of this.enemies) {
      if (e.dead || !e.targetable) continue;
      const dx = e.pos.x - origin.x, dz = e.pos.z - origin.z;
      const d = Math.hypot(dx, dz);
      if (d > range) continue;
      const da = Math.abs(wrapAngle(Math.atan2(dx, dz) - yaw));
      if (da > half) continue;
      const score = d + da * 20;
      if (score < bestScore) { bestScore = score; best = e; }
    }
    return best ? Math.atan2(best.pos.x - origin.x, best.pos.z - origin.z) : yaw;
  }

  // ------------ damage ------------
  hitEnemy(e, mult, o = {}) {
    if (!e || e.dead) return 0;
    const src = o.source || this.game.player, p = src, st = src.stats;
    const isPlayer = src === this.game.player;
    const crit = Math.random() < st.crit + (o.critBonus || 0);
    let dmg = st.atk * mult * (0.92 + Math.random() * 0.16) * (isPlayer ? p.chainMultiplier() : 1);
    if (crit) dmg *= 1.85;
    dmg *= 60 / (60 + e.defense);
    if (o.flat) dmg = o.flat;
    dmg = Math.max(1, Math.round(dmg));
    const kbDir = o.kbFrom ? new THREE.Vector3(e.pos.x - o.kbFrom.x, 0, e.pos.z - o.kbFrom.z).normalize() : null;
    e.takeDamage(dmg, {
      crit, knockback: o.knockback || 0, kbDir, stun: o.stun || 0, slow: o.slow || 0,
      burn: o.burn ? { dur: o.burn, dps: st.atk * 0.22 } : null, poison: o.poison ? { dur: o.poison, dps: st.atk * 0.3 } : null,
      taunt: o.taunt, source: src,
    });
    const ui = this.game.ui;
    ui.damageNumber(e.pos.x, e.pos.y + e.height + 0.3, e.pos.z, dmg, crit ? 'crit' : isPlayer ? 'dealt' : 'ally');
    const fxp = new THREE.Vector3(e.pos.x, e.pos.y + e.height * 0.55, e.pos.z);
    this.game.particles.emit(fxp, { count: crit ? 18 : 9, color: o.color ?? 0xffe0a0, speed: crit ? 9 : 6, life: 0.45, size: 0.3 });
    if (crit) this.game.effects.flash(fxp, 0xffffff, 0.9, 0.1);
    this.game.audio.play(crit ? 'crit' : 'hit');
    if (!isPlayer) return dmg;
    if (st.lifesteal) p.heal(dmg * st.lifesteal, true);
    // combo meter
    this.hitCount++; this.hitTimer = 2.5;
    ui.hud.setCombo(this.hitCount);
    if (o.heavy || crit) this.game.hitStop(o.heavy ? 0.07 : 0.035);
    if (o.heavy) this.game.cameraCtl.shake(0.25);
    ui.hud.setTarget(e);
    return dmg;
  }
  // flat damage helper used by DoTs
  dotEnemy(e, dmg, color) {
    if (e.dead) return;
    dmg = Math.max(1, Math.round(dmg));
    e.takeDamage(dmg, { dot: true });
    this.game.ui.damageNumber(e.pos.x, e.pos.y + e.height + 0.2, e.pos.z, dmg, color === 'poison' ? 'poison' : 'burn');
  }
  hitPlayer(dmg, from, o = {}) { return (o.victim || this.game.player).takeDamage(dmg, from, o); }

  // ------------ projectiles ------------
  spawnProjectile(o) {
    const shape = o.shape || 'orb';
    const color = o.color ?? 0xffffff;
    const mat = new THREE.MeshBasicMaterial({ color, transparent: shape === 'tornado', opacity: shape === 'tornado' ? 0.55 : 1, fog: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(GEO[shape] || GEO.orb, mat);
    if (shape === 'arrow') mesh.add(new THREE.Mesh(TIP, mat));
    if (shape === 'orb' && o.size) mesh.scale.setScalar(o.size);
    mesh.position.copy(o.pos);
    const dir = o.dir.clone().normalize();
    mesh.lookAt(o.pos.clone().add(dir));
    if (shape === 'tornado') mesh.rotation.set(0, 0, 0);
    this.game.scene.add(mesh);
    this.projectiles.push({
      mesh, pos: o.pos.clone(), dir, speed: o.speed ?? 30, range: o.range ?? 30, traveled: 0, radius: o.radius ?? 0.5,
      owner: o.owner || 'player', mult: o.mult ?? 1, dmg: o.dmg ?? 0, pierce: !!o.pierce, hit: new Set(), explode: o.explode || 0,
      opts: o.opts || {}, homing: !!o.homing, multiHit: o.multiHit || 0, hitTimes: new Map(), color, shape, trail: o.trail ?? true, gravity: o.gravity || 0,
      vy: o.vy || 0, groundTarget: o.groundTarget || null,
    });
  }
  _explode(pr) {
    const { pos } = pr;
    this.game.effects.ring(pos, pr.color, 0.5, pr.explode, 0.4, 0.2);
    this.game.effects.flash(pos, pr.color, pr.explode * 0.6, 0.2);
    this.game.particles.emit(pos, { count: 30, color: pr.color, speed: 10, life: 0.6, size: 0.45 });
    this.game.audio.play('explode');
    if (pr.owner === 'player') {
      for (const e of this.inRadius(pos.x, pos.z, pr.explode)) if (!pr.hit.has(e)) this.hitEnemy(e, pr.mult, { ...pr.opts, kbFrom: pos, color: pr.color });
    } else {
      for (const p of this.game.actors()) {
        if (p.dead || (pr.owner === 'pvpA' && p.team === 'A') || (pr.owner === 'pvpB' && p.team === 'B')) continue;
        if (Math.hypot(p.pos.x - pos.x, p.pos.z - pos.z) < pr.explode + 0.4 && Math.abs(p.pos.y - pos.y) < 3) this.hitPlayer(pr.dmg, pos, { ...pr.opts, victim: p });
      }
    }
  }
  updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      let remove = false;
      if (pr.homing && pr.owner === 'player') {
        let best = null, bd = 18;
        for (const e of this.enemies) {
          if (e.dead || !e.targetable) continue;
          const d = pr.pos.distanceTo(e.pos);
          if (d < bd) { bd = d; best = e; }
        }
        if (best) {
          const want = new THREE.Vector3(best.pos.x - pr.pos.x, best.pos.y + best.height * 0.5 - pr.pos.y, best.pos.z - pr.pos.z).normalize();
          pr.dir.lerp(want, Math.min(1, dt * 6)).normalize();
        }
      }
      const step = pr.speed * dt;
      pr.pos.addScaledVector(pr.dir, step);
      if (pr.gravity) { pr.vy -= pr.gravity * dt; pr.pos.y += pr.vy * dt; }
      pr.traveled += step;
      pr.mesh.position.copy(pr.pos);
      if (pr.shape === 'tornado') pr.mesh.rotation.y += dt * 12;
      else if (pr.shape === 'orb' || pr.shape === 'rock') pr.mesh.rotation.x += dt * 8;
      else pr.mesh.lookAt(pr.pos.x + pr.dir.x, pr.pos.y + pr.dir.y, pr.pos.z + pr.dir.z);
      if (pr.trail && Math.random() < 0.7) this.game.particles.emit(pr.pos, { count: 1, color: pr.color, speed: 0.4, life: 0.3, size: pr.shape === 'orb' ? 0.5 : 0.25, gravity: 0, up: 0 });
      const ground = this.game.world.getHeight(pr.pos.x, pr.pos.z);
      if (pr.shape === 'tornado') pr.pos.y = ground;
      if (pr.owner === 'player') {
        for (const e of this.enemies) {
          if (e.dead || !e.targetable) continue;
          const dx = e.pos.x - pr.pos.x, dz = e.pos.z - pr.pos.z;
          const rr = pr.radius + e.radius;
          if (dx * dx + dz * dz > rr * rr) continue;
          if (pr.pos.y < e.pos.y - 0.5 || pr.pos.y > e.pos.y + e.height + 1.2) continue;
          if (pr.multiHit) {
            const last = pr.hitTimes.get(e) || -9;
            if (this.game.time - last < pr.multiHit) continue;
            pr.hitTimes.set(e, this.game.time);
            this.hitEnemy(e, pr.mult, { ...pr.opts, color: pr.color });
            continue;
          }
          if (pr.hit.has(e)) continue;
          pr.hit.add(e);
          if (pr.explode) { this._explode(pr); remove = true; break; }
          this.hitEnemy(e, pr.mult, { ...pr.opts, kbFrom: pr.pos, color: pr.color });
          if (!pr.pierce) { remove = true; break; }
        }
      } else if (pr.owner === 'enemy' && pr.dmg > 0) {
        const rr = pr.radius + 0.5;
        for (const act of this.game.actors()) {
          if (act.dead) continue;
          const dx = act.pos.x - pr.pos.x, dz = act.pos.z - pr.pos.z;
          if (dx * dx + dz * dz < rr * rr && pr.pos.y > act.pos.y - 0.3 && pr.pos.y < act.pos.y + 2.3) {
            if (pr.explode) this._explode(pr); else this.hitPlayer(pr.dmg, pr.pos, { ...pr.opts, victim: act });
            remove = true; break;
          }
        }
      }
      if (!remove && pr.pos.y < ground - 0.2 && pr.shape !== 'tornado') { if (pr.explode) this._explode(pr); remove = true; }
      if (!remove && pr.traveled >= pr.range) { if (pr.explode && pr.owner !== 'player') this._explode(pr); else if (pr.explode) this._explode(pr); remove = true; }
      if (remove) {
        this.game.scene.remove(pr.mesh);
        pr.mesh.material.dispose();
        this.projectiles.splice(i, 1);
      }
    }
  }
  // ------------ delayed actions & persistent zones ------------
  after(delay, fn) { this.delayed.push({ t: delay, fn }); }
  addZone(z) { this.zones.push({ elapsed: 0, tick: 0, ...z }); }
  update(dt) {
    for (let i = this.delayed.length - 1; i >= 0; i--) {
      const d = this.delayed[i];
      d.t -= dt;
      if (d.t <= 0) { this.delayed.splice(i, 1); d.fn(); }
    }
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      z.elapsed += dt; z.tick -= dt;
      if (z.tick <= 0) { z.tick = z.interval || 0.5; z.onTick?.(z); }
      if (z.elapsed >= z.duration || z.done) { if (z.fx) this.game.effects.remove(z.fx); this.zones.splice(i, 1); }
    }
    this.updateProjectiles(dt);
    if (this.hitTimer > 0) { this.hitTimer -= dt; if (this.hitTimer <= 0) { this.hitCount = 0; this.game.ui.hud.setCombo(0); } }
  }
  clearAll() {
    for (const pr of this.projectiles) this.game.scene.remove(pr.mesh);
    this.projectiles.length = 0; this.zones.length = 0; this.delayed.length = 0;
  }
}
export { bus };
