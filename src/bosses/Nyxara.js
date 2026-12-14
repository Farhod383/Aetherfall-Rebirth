import * as THREE from 'three';
import { Enemy } from '../enemies/Enemy.js';
import { rand } from '../core/utils.js';
import { DUNGEON_X } from '../data/world.js';

// Nyxara, Void Matriarch: orb fans, shadow nova, blink, summons void spawn,
// void pools. Phase 2 below 50% HP.
export class Nyxara extends Enemy {
  constructor(game, type, level, spawn) {
    super(game, type, level, spawn);
    this.floatY = 0.4;
    this.summonCd = 12;
    this.phase2 = false;
  }
  think(dt, d) {
    this.summonCd -= dt;
    super.think(dt, d);
  }
  chooseAttack(d) {
    const g = this.game, p = this.player;
    if (!this.phase2 && this.hp < this.maxHp * 0.5) {
      this.phase2 = true; this.enraged = true;
      g.ui.bossBanner('Niksara: "Bo\'shliqqa g\'arq bo\'l!"');
      g.audio.play('roar');
      g.effects.ring(this.pos, 0x9d4edd, 1, 16, 1.0, 0.3);
      g.cameraCtl.shake(0.5);
    }
    if (!this.phase3 && this.hp < this.maxHp * 0.2) {
      // PHASE 3 — "Eclipse": brief invulnerability, then rotating void beams
      this.phase3 = true;
      g.ui.bossBanner('Niksara: "Tutilish boshlanadi!" — 3-FAZA');
      g.audio.play('roar');
      g.cameraCtl.shake(0.7);
      this.targetable = false;
      g.effects.bubble(this.model.root, 0x7b2cbf, 3);
      g.combat.after(3, () => { if (!this.dead) this.targetable = true; });
      this.beginAttack({ kind: 'eclipse', windup: 1.5, active: 4.5, recover: 0.8 });
      return true;
    }
    const roll = Math.random();
    if (this.phase3 && roll < 0.18) {
      this.beginAttack({ kind: 'eclipse', windup: 1.1, active: 3.5, recover: 0.8 });
      return true;
    }
    if (this.summonCd <= 0) {
      this.summonCd = this.phase2 ? 14 : 20;
      this.beginAttack({ kind: 'summon', windup: 1.0, recover: 0.5 });
      return true;
    }
    if (d < 7 && roll < 0.45) {
      g.effects.telegraph({ x: this.pos.x, z: this.pos.z, radius: 9, duration: 1.4, color: 0xb100ff });
      this.beginAttack({ kind: 'nova', windup: 1.4, recover: 0.6 });
      return true;
    }
    if (roll < 0.2) {
      this.beginAttack({ kind: 'blink', windup: 0.4, recover: 0.3 });
      return true;
    }
    if (roll < 0.45) {
      const n = this.phase2 ? 4 : 2;
      const targets = [];
      for (let i = 0; i < n; i++) {
        const tx = p.pos.x + (i ? rand(-7, 7) : 0), tz = p.pos.z + (i ? rand(-7, 7) : 0);
        targets.push([tx, tz]);
        g.effects.telegraph({ x: tx, z: tz, radius: 3.5, duration: 1.2, color: 0x9d4edd });
      }
      this.beginAttack({ kind: 'pools', windup: 1.2, recover: 0.4, targets });
      return true;
    }
    if (d <= this.def.range + 4) {
      this.beginAttack({ kind: 'orbs', windup: 0.7, recover: 0.5 });
      return true;
    }
    return false;
  }
  executeAttack() {
    const a = this.atkState, g = this.game, p = this.player;
    switch (a.kind) {
      case 'orbs': {
        const n = this.phase2 ? 9 : 7;
        for (let i = 0; i < n; i++) this.shoot({ shape: 'orb', speed: 17, color: 0xc77dff }, 0.8, (i - (n - 1) / 2) * 0.16, { size: 1.3 });
        if (this.phase2) g.combat.after(0.45, () => { if (!this.dead) for (let i = 0; i < 12; i++) this.shoot({ shape: 'orb', speed: 12, color: 0x7b2cbf }, 0.6, (i / 12) * Math.PI * 2); });
        g.audio.play('magic');
        break;
      }
      case 'nova':
        this.circleHit(this.pos.x, this.pos.z, 9, 2.2);
        g.effects.ring(this.pos, 0xb100ff, 1, 10, 0.6, 0.3);
        g.effects.flash(new THREE.Vector3(this.pos.x, this.pos.y + 2, this.pos.z), 0x9d4edd, 6, 0.3);
        g.particles.emit(new THREE.Vector3(this.pos.x, this.pos.y + 1, this.pos.z), { count: 80, color: 0xc77dff, speed: 14, life: 0.8 });
        g.cameraCtl.shake(0.6);
        g.audio.play('explode');
        break;
      case 'blink': {
        g.particles.emit(new THREE.Vector3(this.pos.x, this.pos.y + 2, this.pos.z), { count: 40, color: 0x9d4edd, speed: 5, life: 0.6 });
        const a2 = Math.random() * Math.PI * 2;
        this.pos.x = THREE.MathUtils.clamp(p.pos.x + Math.cos(a2) * 9, DUNGEON_X - 20, DUNGEON_X + 20);
        this.pos.z = THREE.MathUtils.clamp(p.pos.z + Math.sin(a2) * 9, -143, -99);
        g.particles.emit(new THREE.Vector3(this.pos.x, this.pos.y + 2, this.pos.z), { count: 40, color: 0x9d4edd, speed: 5, life: 0.6 });
        g.audio.play('blink');
        this.attackCd = 0.2;
        break;
      }
      case 'summon': {
        for (let i = 0; i < (this.phase2 ? 3 : 2); i++) {
          const a3 = (i / 3) * Math.PI * 2 + Math.random();
          const sp = new THREE.Vector3(this.pos.x + Math.cos(a3) * 4, 0, this.pos.z + Math.sin(a3) * 4);
          const e = g.enemies.spawn('void_spawn', 18, sp, { noRespawn: true });
          e.aggro();
          g.effects.pillar(sp, 0x9d4edd, 1.2, 5, 0.6);
        }
        g.ui.bossBanner('Bo\'shliq maxluqlari paydo bo\'ldi!');
        g.audio.play('summon');
        break;
      }
      case 'pools':
        for (const [tx, tz] of a.targets) {
          const handle = g.effects.zone(tx, tz, 3.5, 0x7b2cbf, 6);
          g.effects.pillar(new THREE.Vector3(tx, 0, tz), 0xc77dff, 2.5, 7, 0.5);
          g.combat.addZone({ duration: 6, interval: 0.5, fx: handle, onTick: () => { if (!this.dead) this.circleHit(tx, tz, 3.5, 0.35); } });
        }
        g.audio.play('impact');
        break;
      case 'eclipse': {
        // four void beams sweep around her; each beam damages along its line every 0.25 s
        const base = Math.random() * Math.PI;
        const dur = a.active;
        let t = 0;
        g.combat.addZone({ duration: dur, interval: 0.25, onTick: () => {
          if (this.dead) return;
          t += 0.25;
          for (let k = 0; k < 4; k++) {
            const yaw = base + k * Math.PI / 2 + t * 0.9;
            g.effects.beam(new THREE.Vector3(this.pos.x, this.pos.y + 1.2, this.pos.z), yaw, 22, 1.6, 0x9d4edd, 0.27);
            this.lineHit(this.pos.x, this.pos.z, yaw, 22, 2.2, 0.45);
          }
        } });
        g.audio.play('magic');
        break;
      }
      default: super.executeAttack();
    }
  }
  die() {
    super.die();
    this.game.flags.nyxaraDefeated = true;
    // banish remaining spawn
    for (const e of this.game.enemies.list) if (e.type === 'void_spawn' && !e.dead) e.die();
  }
}
