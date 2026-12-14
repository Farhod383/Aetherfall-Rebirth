import * as THREE from 'three';
import { Enemy } from '../enemies/Enemy.js';
import { rand } from '../core/utils.js';
import { DUNGEON_X } from '../data/world.js';

// Suyak Qiroli Morvan — 3-phase crypt boss.
//  Phase 1 (100–60%): bone bolts, grave circles.
//  Phase 2 (60–25%): + raises skeleton minions, bone spikes lines.
//  Phase 3 (<25%):   ENRAGE — faster casts, soul storm nova, permanent death zones.
export class BoneLord extends Enemy {
  constructor(game, type, level, spawn) {
    super(game, type, level, spawn);
    this.phase = 1;
    this.summonCd = 6;
  }
  think(dt, d) { this.summonCd -= dt; super.think(dt, d); }
  _phaseCheck() {
    const g = this.game, k = this.hp / this.maxHp;
    if (this.phase === 1 && k < 0.6) { this.phase = 2; g.ui.bossBanner('Morvan: "Turinglar, qullarim!" — 2-bosqich'); g.audio.play('roar'); g.cameraCtl.shake(0.4); }
    if (this.phase === 2 && k < 0.25) {
      this.phase = 3; this.enraged = true;
      g.ui.bossBanner('Morvan G\'AZABLANDI — 3-bosqich!'); g.audio.play('roar'); g.cameraCtl.shake(0.6);
      for (const m of this.model.mats) { m.emissive?.set(0x00ff9a); m.emissiveIntensity = 0.6; m.userData.baseEmissive = 0x00ff9a; m.userData.baseEI = 0.6; }
    }
  }
  chooseAttack(d) {
    const g = this.game, p = this.target || this.player;
    this._phaseCheck();
    const r = Math.random();
    if (this.phase >= 2 && this.summonCd <= 0) {
      this.summonCd = this.phase === 3 ? 12 : 18;
      this.beginAttack({ kind: 'raise', windup: 1.0, recover: 0.4, anim: 'cast' });
      return true;
    }
    if (this.phase === 3 && r < 0.25) {
      g.effects.telegraph({ x: this.pos.x, z: this.pos.z, radius: 10, duration: 1.3, color: 0x00ff9a });
      this.beginAttack({ kind: 'soulstorm', windup: 1.3, recover: 0.6, anim: 'cast' });
      return true;
    }
    if (this.phase >= 2 && r < 0.5) {
      const yaw = Math.atan2(p.pos.x - this.pos.x, p.pos.z - this.pos.z);
      this.yaw = yaw;
      for (const off of this.phase === 3 ? [-0.5, 0, 0.5] : [0]) g.effects.telegraph({ x: this.pos.x, z: this.pos.z, kind: 'rect', yaw: yaw + off, length: 22, width: 3, duration: 1.0, color: 0xe8e0c0 });
      this.beginAttack({ kind: 'spikes', windup: 1.0, recover: 0.5, yaw, anim: 'cast' });
      return true;
    }
    if (r < 0.75) {
      const n = this.phase + 1, targets = [];
      for (let i = 0; i < n; i++) { const tx = p.pos.x + (i ? rand(-6, 6) : 0), tz = p.pos.z + (i ? rand(-6, 6) : 0); targets.push([tx, tz]); g.effects.telegraph({ x: tx, z: tz, radius: 3.2, duration: 1.1, color: 0x00c87a }); }
      this.beginAttack({ kind: 'graves', windup: 1.1, recover: 0.4, targets, anim: 'cast' });
      return true;
    }
    if (d <= 20) { this.beginAttack({ kind: 'bolts', windup: 0.6, recover: 0.4, anim: 'cast' }); return true; }
    return false;
  }
  executeAttack() {
    const a = this.atkState, g = this.game;
    switch (a.kind) {
      case 'bolts': { const n = 3 + this.phase * 2; for (let i = 0; i < n; i++) this.shoot({ shape: 'orb', speed: 18, color: 0x7affc8 }, 0.7, (i - (n - 1) / 2) * 0.14, { size: 1.2 }); g.audio.play('magic'); break; }
      case 'graves':
        for (const [tx, tz] of a.targets) { this.circleHit(tx, tz, 3.2, 1.4); g.effects.pillar(new THREE.Vector3(tx, 0, tz), 0x00c87a, 3, 7, 0.5); g.particles.emit(new THREE.Vector3(tx, g.world.getHeight(tx, tz) + 0.5, tz), { count: 30, color: 0xe8e0c0, speed: 8, life: 0.7 }); }
        g.audio.play('impact');
        if (this.phase === 3) for (const [tx, tz] of a.targets) { const h = g.effects.zone(tx, tz, 3, 0x00ff9a, 8); g.combat.addZone({ duration: 8, interval: 0.5, fx: h, onTick: () => { if (!this.dead) this.circleHit(tx, tz, 3, 0.3); } }); }
        break;
      case 'spikes':
        for (const off of this.phase === 3 ? [-0.5, 0, 0.5] : [0]) { this.lineHit(this.pos.x, this.pos.z, a.yaw + off, 22, 3, 1.8); g.effects.beam(this.pos, a.yaw + off, 22, 3, 0xe8e0c0, 0.5); }
        g.cameraCtl.shake(0.35); g.audio.play('impact');
        break;
      case 'soulstorm':
        this.circleHit(this.pos.x, this.pos.z, 10, 2.4);
        g.effects.ring(this.pos, 0x00ff9a, 1, 11, 0.7, 0.3);
        g.particles.emit(new THREE.Vector3(this.pos.x, this.pos.y + 2, this.pos.z), { count: 90, color: 0x7affc8, speed: 14, life: 0.9 });
        g.cameraCtl.shake(0.7); g.audio.play('explode');
        break;
      case 'raise':
        for (let i = 0; i < (this.phase === 3 ? 3 : 2); i++) {
          const ang = Math.random() * Math.PI * 2;
          const sp = new THREE.Vector3(THREE.MathUtils.clamp(this.pos.x + Math.cos(ang) * 5, DUNGEON_X - 18, DUNGEON_X + 18), 0, this.pos.z + Math.sin(ang) * 5);
          const e = g.enemies.spawn('void_spawn', 12, sp, { noRespawn: true });
          e.name = 'Tirilgan skelet'; e.aggro();
          g.effects.pillar(sp, 0x00c87a, 1.2, 5, 0.6);
        }
        g.ui.bossBanner('Skeletlar qabrdan turdi!'); g.audio.play('summon');
        break;
      default: super.executeAttack();
    }
  }
  die() {
    super.die();
    this.game.flags.bone_lordDefeated = true;
    for (const e of this.game.enemies.list) if (e.type === 'void_spawn' && !e.dead && e.name === 'Tirilgan skelet') e.die();
  }
}
