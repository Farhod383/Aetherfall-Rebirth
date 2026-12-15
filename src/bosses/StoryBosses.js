import * as THREE from 'three';
import { Enemy } from '../enemies/Enemy.js';
import { rand } from '../core/utils.js';

// Story bosses of chapter 1, "The Fading Heart". Each one drains a part of
// Aetherfall's heart; the Creator speaks when one falls (see EnemyManager).
// They are added beside the existing bosses (Gorrath, Morvan, Nyxara).

// ---------------------------------------------------------------- Vargul
// Vargul, the Shadow Wolf of Yashilzor: pounces, howls up its pack, and at half
// health melts into shadow and strikes from three sides.
export class Vargul extends Enemy {
  constructor(game, type, level, spawn) { super(game, type, level, spawn); this.howlCd = 4; }
  think(dt, d) { this.howlCd -= dt; super.think(dt, d); }
  chooseAttack(d) {
    const g = this.game, p = this.target || this.player;
    if (!this.enraged && this.hp < this.maxHp * 0.5) {
      this.enraged = true;
      g.ui.bossBanner('Vargul soyaga singdi!'); g.audio.play('roar'); g.cameraCtl.shake(0.4);
      this.model.root.traverse((n) => { if (n.isMesh) { n.material.transparent = true; n.material.opacity = 0.75; } });
    }
    if (this.howlCd <= 0) {
      this.howlCd = this.enraged ? 14 : 20;
      this.beginAttack({ kind: 'howl', windup: 1.0, recover: 0.5 });
      return true;
    }
    if (this.enraged && Math.random() < 0.35) {
      const pts = [0, 1, 2].map((i) => { const a = Math.random() * Math.PI * 2 + i * 2.1; return [p.pos.x + Math.sin(a) * 6, p.pos.z + Math.cos(a) * 6]; });
      for (const [x, z] of pts) g.effects.telegraph({ x, z, kind: 'rect', yaw: Math.atan2(p.pos.x - x, p.pos.z - z), length: 12, width: 2.4, duration: 1.0, color: 0x9a2030 });
      this.beginAttack({ kind: 'shadowRush', windup: 1.0, recover: 0.6, pts, tx: p.pos.x, tz: p.pos.z });
      return true;
    }
    if (d > 5 && d < 16 && Math.random() < 0.55) {
      const tx = p.pos.x, tz = p.pos.z;
      g.effects.telegraph({ x: tx, z: tz, radius: 3.4, duration: 0.9, color: 0xc03030 });
      this.beginAttack({ kind: 'pounce', windup: 0.9, active: 0.35, recover: 0.6, tx, tz, fx: this.pos.x, fz: this.pos.z });
      return true;
    }
    if (d <= 4.5) { this.beginAttack({ kind: 'bite', windup: 0.45, recover: 0.4 }); return true; }
    return false;
  }
  executeAttack() {
    const a = this.atkState, g = this.game;
    if (a.kind === 'bite') { this.meleeHit(4.8, 110, 1.3); g.audio.play('impact'); }
    else if (a.kind === 'pounce') {
      this.pos.x = a.tx; this.pos.z = a.tz;
      this.circleHit(a.tx, a.tz, 3.4, 1.7);
      g.effects.ring(this.pos, 0xc03030, 0.5, 4, 0.4, 0.2);
      g.particles.emit(this.pos, { count: 30, color: 0x5a4a3a, speed: 8, life: 0.6 });
      g.cameraCtl.shake(0.35); g.audio.play('impact');
    } else if (a.kind === 'shadowRush') {
      for (const [x, z] of a.pts) {
        const yaw = Math.atan2(a.tx - x, a.tz - z);
        this.lineHit(x, z, yaw, 12, 2.4, 1.2);
        g.effects.beam(new THREE.Vector3(x, this.pos.y, z), yaw, 12, 2.4, 0x7a1020, 0.4);
      }
      g.audio.play('slash');
    } else if (a.kind === 'howl') {
      g.ui.bossBanner('Vargul galani chaqirdi!'); g.audio.play('roar');
      g.effects.ring(this.pos, 0x9a2030, 1, 14, 0.9, 0.2);
      for (let i = 0; i < (this.enraged ? 3 : 2); i++) {
        const sp = new THREE.Vector3(this.pos.x + rand(-6, 6), 0, this.pos.z + rand(-6, 6));
        sp.y = g.world.getHeight(sp.x, sp.z);
        const e = g.enemies.spawn('thornfang', Math.max(1, this.level - 2), sp, { noRespawn: true });
        e.packOf = this; e.aggro?.(this.target || this.player);
      }
    }
  }
  die() { super.die(); for (const e of this.game.enemies.list) if (e.packOf === this && !e.dead) e.die(); }
  onReset() { this.enraged = false; this.model.root.traverse((n) => { if (n.isMesh) n.material.opacity = 1; }); }
}

// ---------------------------------------------------------------- Ser Aldren
// Ser Aldren, the Fallen Champion: the one the Creator chose before you. A heavy
// greatsword fighter; raises his shield (frontal hits glance off), cleaves in
// wide arcs, and at 40% calls down a ring of broken oaths.
export class Aldren extends Enemy {
  constructor(game, type, level, spawn) { super(game, type, level, spawn); this.guardT = 0; this.guardCd = 6; this.said = false; }
  think(dt, d) {
    this.guardT -= dt; this.guardCd -= dt;
    if (!this.said && this.target) { this.said = true; this.game.ui.chat.system('Ser Aldren: "Sen ham uni eshitdingmi? Uning va\'dalari bo\'sh. Men ham bir paytlar tanlangan edim."', 'quest'); }
    super.think(dt, d);
  }
  takeDamage(dmg, o = {}) {
    if (this.guardT > 0 && o.source) {
      const s = o.source.pos || o.source;
      const toSrc = Math.atan2(s.x - this.pos.x, s.z - this.pos.z);
      const diff = Math.abs(Math.atan2(Math.sin(toSrc - this.yaw), Math.cos(toSrc - this.yaw)));
      if (diff < 1.2) { dmg *= 0.15; this.game.effects.ring(this.pos, 0xd0d8ff, 0.4, 1.6, 0.25, 1.4); }
    }
    return super.takeDamage(dmg, o);
  }
  chooseAttack(d) {
    const g = this.game, p = this.target || this.player;
    if (!this.enraged && this.hp < this.maxHp * 0.4) {
      this.enraged = true;
      g.ui.bossBanner('Ser Aldren: "Qasamim sindi — sen ham sindirasan!"'); g.audio.play('roar'); g.cameraCtl.shake(0.5);
      for (const m of this.model.mats) { m.emissive?.set(0xff5a2a); m.emissiveIntensity = 0.35; m.userData.baseEmissive = 0xff5a2a; m.userData.baseEI = 0.35; }
    }
    const yaw = Math.atan2(p.pos.x - this.pos.x, p.pos.z - this.pos.z);
    if (this.guardCd <= 0 && Math.random() < 0.5) {
      this.guardCd = 9; this.guardT = 3.5;
      g.ui.bossBanner('Ser Aldren qalqonini ko\'tardi — orqasidan uring!');
      this.beginAttack({ kind: 'guard', windup: 0.2, recover: 0.3, anim: 'block' });
      return true;
    }
    if (this.enraged && Math.random() < 0.3) {
      const targets = [];
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; targets.push([p.pos.x + Math.sin(a) * 4.5, p.pos.z + Math.cos(a) * 4.5]); }
      targets.push([p.pos.x, p.pos.z]);
      for (const [x, z] of targets) g.effects.telegraph({ x, z, radius: 2.4, duration: 1.3, color: 0xffb060 });
      this.beginAttack({ kind: 'oaths', windup: 1.3, recover: 0.6, targets, anim: 'cast' });
      return true;
    }
    if (d < 7.5) {
      this.yaw = yaw;
      g.effects.telegraph({ x: this.pos.x, z: this.pos.z, kind: 'rect', yaw, length: 8, width: 7, duration: 0.85, color: 0xff6040 });
      this.beginAttack({ kind: 'cleave', windup: 0.85, recover: 0.6, yaw, combo: this.enraged ? 2 : 1 });
      return true;
    }
    if (d < 18 && Math.random() < 0.5) {
      this.yaw = yaw;
      g.effects.telegraph({ x: this.pos.x, z: this.pos.z, kind: 'rect', yaw, length: 18, width: 3.2, duration: 1.0, color: 0xff6040 });
      this.beginAttack({ kind: 'charge', windup: 1.0, active: 0.7, yaw, hitDone: false, recover: 0.7 });
      return true;
    }
    return false;
  }
  executeAttack() {
    const a = this.atkState, g = this.game;
    if (a.kind === 'cleave') {
      this.lineHit(this.pos.x, this.pos.z, a.yaw, 8, 7, 1.6);
      g.effects.beam(this.pos, a.yaw, 8, 7, 0xffa060, 0.3); g.audio.play('slash'); g.cameraCtl.shake(0.25);
      if (a.combo > 1) { a.combo--; this.combo = (this.combo || 0) + 1; this.game.combat.after(0.55, () => { if (!this.dead) { this.lineHit(this.pos.x, this.pos.z, this.yaw, 8, 7, 1.4); g.effects.beam(this.pos, this.yaw, 8, 7, 0xffa060, 0.3); g.audio.play('slash'); } }); }
    } else if (a.kind === 'oaths') {
      for (const [x, z] of a.targets) {
        this.circleHit(x, z, 2.4, 1.3);
        const v = new THREE.Vector3(x, g.world.getHeight(x, z), z);
        g.effects.ring(v, 0xffc070, 0.3, 2.6, 0.5, 0.2);
        g.particles.emit(v, { count: 14, color: 0xffd090, speed: 6, up: 6, life: 0.6 });
      }
      g.audio.play('explode'); g.cameraCtl.shake(0.4);
    } else if (a.kind === 'guard') {
      g.effects.ring(this.pos, 0xd0d8ff, 0.5, 2.2, 0.4, 1.2);
    }
  }
  onReset() { this.enraged = false; this.guardT = 0; this.said = false; for (const m of this.model.mats) { m.emissiveIntensity = 0; m.userData.baseEI = 0; } }
}

// ---------------------------------------------------------------- Ilvira
// Ilvira, the Dimmed Light: a shard of the Creator's own light gone cold. Sweeping
// beams, falling stars, and at half health she splits off a mirrored echo.
export class Ilvira extends Enemy {
  constructor(game, type, level, spawn) { super(game, type, level, spawn); this.floatY = 0.15; this.echoes = []; }
  chooseAttack(d) {
    const g = this.game, p = this.target || this.player;
    if (!this.enraged && this.hp < this.maxHp * 0.5) {
      this.enraged = true;
      g.ui.bossBanner('Ilvira ikkiga bo\'lindi!'); g.audio.play('summon'); g.cameraCtl.shake(0.4);
      for (let i = 0; i < 2; i++) {
        const sp = new THREE.Vector3(this.pos.x + (i ? 7 : -7), 0, this.pos.z + rand(-3, 3));
        sp.y = g.world.getHeight(sp.x, sp.z);
        const e = g.enemies.spawn('void_spawn', this.level, sp, { noRespawn: true });
        e.name = 'Ilvira aksi'; e.maxHp = e.hp = Math.round(this.maxHp * 0.08);
        e.echoOf = this; e.aggro?.(this.target || this.player); this.echoes.push(e);
      }
    }
    const yaw = Math.atan2(p.pos.x - this.pos.x, p.pos.z - this.pos.z);
    const r = Math.random();
    if (r < 0.3) {
      const offs = this.enraged ? [-0.7, 0, 0.7] : [-0.35, 0.35];
      for (const o of offs) g.effects.telegraph({ x: this.pos.x, z: this.pos.z, kind: 'rect', yaw: yaw + o, length: 24, width: 2.6, duration: 1.1, color: 0xfff0c0 });
      this.beginAttack({ kind: 'beams', windup: 1.1, recover: 0.6, yaw, offs, anim: 'cast' });
      return true;
    }
    if (r < 0.6) {
      const n = this.enraged ? 5 : 3, targets = [];
      for (let i = 0; i < n; i++) { const tx = p.pos.x + (i ? rand(-7, 7) : 0), tz = p.pos.z + (i ? rand(-7, 7) : 0); targets.push([tx, tz]); g.effects.telegraph({ x: tx, z: tz, radius: 3, duration: 1.2, color: 0xffe08a }); }
      this.beginAttack({ kind: 'stars', windup: 1.2, recover: 0.4, targets, anim: 'cast' });
      return true;
    }
    if (d < 9) {
      g.effects.telegraph({ x: this.pos.x, z: this.pos.z, radius: 8, duration: 1.0, color: 0xbfe8ff });
      this.beginAttack({ kind: 'nova', windup: 1.0, recover: 0.5, anim: 'cast' });
      return true;
    }
    this.beginAttack({ kind: 'orbs', windup: 0.6, recover: 0.4, anim: 'cast' });
    return true;
  }
  executeAttack() {
    const a = this.atkState, g = this.game;
    if (a.kind === 'beams') {
      for (const o of a.offs) { this.lineHit(this.pos.x, this.pos.z, a.yaw + o, 24, 2.6, 1.6); g.effects.beam(this.pos, a.yaw + o, 24, 2.6, 0xfff0c0, 0.5); }
      g.audio.play('magic');
    } else if (a.kind === 'stars') {
      for (const [x, z] of a.targets) {
        this.circleHit(x, z, 3, 1.5);
        const v = new THREE.Vector3(x, g.world.getHeight(x, z), z);
        g.effects.ring(v, 0xffe08a, 0.4, 3.2, 0.5, 0.2);
        g.particles.emit(v, { count: 24, color: 0xfff2c0, speed: 8, up: 4, life: 0.7 });
      }
      g.audio.play('explode');
    } else if (a.kind === 'nova') {
      this.circleHit(this.pos.x, this.pos.z, 8, 1.4);
      g.effects.ring(this.pos, 0xbfe8ff, 1, 9, 0.6, 0.2); g.audio.play('magic');
    } else if (a.kind === 'orbs') {
      const n = this.enraged ? 7 : 5;
      for (let i = 0; i < n; i++) this.shoot({ shape: 'orb', speed: 16, color: 0xfff0c0 }, 0.6, (i - (n - 1) / 2) * 0.16, { size: 1.1 });
      g.audio.play('magic');
    }
  }
  die() { super.die(); for (const e of this.echoes) if (!e.dead) e.die(); this.echoes = []; }
  onReset() { this.enraged = false; for (const e of this.echoes) if (!e.dead) e.die(); this.echoes = []; }
}

// what the Creator says when each one falls
export const CREATOR_LINES = {
  vargul: ['Bitta soya kamaydi. O\'rmon yana nafas olyapti.', 'Lekin yurakni so\'rayotganlar hali ko\'p.'],
  aldren: ['Aldren... Men uni ham chaqirgan edim. U yolg\'izlikni tanladi.', 'Sen esa yolg\'iz emassan. Buni unutma.'],
  ilvira: ['Bu mening nurimning bir parchasi edi — sovib, adashgan.', 'Uni qaytarding. Aetherfall yuragi yana urmoqda.'],
};
