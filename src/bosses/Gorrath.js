import * as THREE from 'three';
import { Enemy } from '../enemies/Enemy.js';
import { rand } from '../core/utils.js';

// Gorrath, the Stone Titan: slam, rock throw, charge; enrages at 35% HP.
export class Gorrath extends Enemy {
  constructor(game, type, level, spawn) {
    super(game, type, level, spawn);
    this.pattern = 0;
  }
  chooseAttack(d) {
    const p = this.player;
    if (!this.enraged && this.hp < this.maxHp * 0.35) {
      this.enraged = true;
      this.game.ui.bossBanner('Gorrat G\'AZABLANDI!');
      this.game.audio.play('roar');
      for (const m of this.model.mats) m.color.lerp(new THREE.Color(0xff5533), 0.35);
      this.game.effects.ring(this.pos, 0xff5533, 1, 12, 0.8, 0.3);
      this.game.cameraCtl.shake(0.5);
    }
    this.pattern++;
    const roll = Math.random();
    if (d < 6.5 && roll < 0.55) {
      this.game.effects.telegraph({ x: this.pos.x, z: this.pos.z, radius: 7.5, duration: this.enraged ? 1.0 : 1.3, color: 0xff4020 });
      this.beginAttack({ kind: 'titanSlam', windup: this.enraged ? 1.0 : 1.3, recover: 0.8 });
      return true;
    }
    if (d > 9 && roll < 0.45) {
      const yaw = Math.atan2(p.pos.x - this.pos.x, p.pos.z - this.pos.z);
      this.yaw = yaw;
      this.game.effects.telegraph({ x: this.pos.x, z: this.pos.z, kind: 'rect', yaw, length: 26, width: 5, duration: 1.1, color: 0xff6030 });
      this.beginAttack({ kind: 'charge', windup: 1.1, active: 0.95, yaw, hitDone: false, recover: 0.9 });
      return true;
    }
    // rock barrage at the player's position (more rocks when enraged)
    const n = this.enraged ? 3 : 1;
    const targets = [];
    for (let i = 0; i < n; i++) {
      const tx = p.pos.x + (i ? rand(-6, 6) : 0), tz = p.pos.z + (i ? rand(-6, 6) : 0);
      targets.push([tx, tz]);
      this.game.effects.telegraph({ x: tx, z: tz, radius: 3.5, duration: 1.4, color: 0xff8040 });
    }
    this.beginAttack({ kind: 'rocks', windup: 0.6, active: 0.2, recover: 0.6, targets, anim: 'throw' });
    return true;
  }
  executeAttack() {
    const a = this.atkState, g = this.game;
    if (a.kind === 'titanSlam') {
      this.circleHit(this.pos.x, this.pos.z, 7.5, 2.0);
      g.effects.ring(this.pos, 0xffaa66, 1, 8, 0.6, 0.2);
      g.effects.ring(this.pos, 0xff6633, 1, 11, 0.8, 0.2);
      g.particles.emit(this.pos, { count: 80, color: 0xb0a080, speed: 12, life: 0.9, radius: 3 });
      g.cameraCtl.shake(0.8);
      g.audio.play('explode');
    } else if (a.kind === 'rocks') {
      for (const [tx, tz] of a.targets) {
        const from = new THREE.Vector3(this.pos.x, this.pos.y + 6, this.pos.z);
        const to = new THREE.Vector3(tx, g.world.getHeight(tx, tz), tz);
        const flight = 0.8;
        const dir = to.clone().sub(from); dir.y = 0;
        const horiz = dir.length();
        g.combat.spawnProjectile({ owner: 'enemy', pos: from, dir: dir.normalize(), speed: horiz / flight, range: horiz + 0.5, radius: 0.1, dmg: 0, shape: 'rock', color: 0x8a8478, gravity: 20, vy: (to.y - from.y + 0.5 * 20 * flight * flight) / flight, trail: false });
        g.combat.after(flight, () => {
          this.circleHit(tx, tz, 3.5, 1.5);
          g.effects.ring(to, 0xff8040, 0.5, 3.5, 0.4, 0.2);
          g.particles.emit(to, { count: 30, color: 0x9a9080, speed: 9, life: 0.7 });
          g.audio.play('impact');
          g.cameraCtl.shake(0.25);
        });
      }
    }
  }
  onReset() { this.enraged = false; for (const m of this.model.mats) m.color.set(m === this.model.mats[0] ? this.def.color : 0x5a554d); }
}
