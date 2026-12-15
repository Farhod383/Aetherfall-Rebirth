import * as THREE from 'three';
import { GLBCharacter } from '../player/GLBCharacter.js';
import { makeLabelSprite } from '../world/Props.js';
import { ROLES } from '../data/roster.js';
import { clamp, dampAngle, wrapAngle, pick, rand } from '../core/utils.js';
import { bus } from '../core/EventBus.js';

// An AI fighter built on the same GLB rig as the player.
//  team 'A' — the player's side (party companions, arena allies)
//  team 'B' — hostile PvP opponents; they also live in game.enemies.list so
//             every player attack, skill and projectile can hit them.
export class Companion {
  constructor(game, id, def, o = {}) {
    this.game = game;
    this.id = id;
    this.cdef = def;
    this.team = o.team || 'A';
    this.name = o.name || def.name;
    this.role = def.role;
    this.level = o.level || game.player.level;
    this.pos = new THREE.Vector3(o.x ?? game.player.pos.x, 0, o.z ?? game.player.pos.z);
    this.vel = new THREE.Vector3();
    this.yaw = o.yaw ?? game.player.yaw;
    this.slot = o.slot ?? 0;
    this.buffs = [];
    this.cds = {};
    this.atkCd = rand(0.2, 0.8);
    this.action = null;
    this.combo = 0;
    this.dead = false; this.deadT = 0;
    this.stunT = 0; this.slowT = 0; this.hitT = 0;
    this.shieldAmt = 0;
    this.spawned = true;
    this.talkT = rand(20, 50);
    this.lastCombat = -99;
    this.power = o.power || 1;
    this.model = new GLBCharacter({ ...def.look, weapon: def.weapon });
    if (def.offhand) this.model.setOffhand(true, def.offhand);
    game.scene.add(this.model.root);
    const roleCol = this.team === 'B' ? '#ff7a6a' : ROLES[def.role].color;
    this.label = makeLabelSprite(this.name, `${ROLES[def.role].icon} ${ROLES[def.role].name} · Lv ${this.level}`, roleCol);
    game.scene.add(this.label);
    this.recalc();
    this.hp = o.hp != null ? Math.min(o.hp, this.maxHp) : this.maxHp;
    this.pos.y = game.world.getHeight(this.pos.x, this.pos.z);
    // --- enemy-compatible surface (team B) ---
    this.radius = 0.5; this.height = 2.0; this.targetable = true; this.tier = 'normal';
    this.type = 'pvp_' + id; this.spawn = this.pos.clone(); this.noRespawn = true; this.pvp = this.team === 'B';
    this.def = { style: 'pvp', aggro: 60, color: 0xff7a6a, name: this.name, xp: 0, gold: [0, 0] };
    this.target = null;
  }
  get stats() { return this._stats; }
  get defense() { return this._stats.def; }
  get maxHp() { return this._stats.maxHp; }
  get atk() { return this._stats.atk; }
  recalc() {
    const b = this.cdef.base, l = this.level - 1, pw = this.power;
    const bf = { atk: 0, def: 0 };
    for (const x of this.buffs) for (const k in x.buff) bf[k] = (bf[k] || 0) + x.buff[k];
    this._stats = {
      maxHp: Math.round((210 + 30 * l) * b.hp * pw),
      atk: Math.round((15 + 2.8 * l) * b.atk * pw * (1 + bf.atk)),
      def: Math.round((9 + 1.7 * l) * b.def * (1 + bf.def)),
      crit: (this.cdef.crit || 0.1) + (bf.crit || 0), lifesteal: 0,
    };
    if (this.hp > this._stats.maxHp) this.hp = this._stats.maxHp;
  }
  setLevel(l) { if (l === this.level) return; this.level = l; const f = this.hp / this.maxHp; this.recalc(); this.hp = this.maxHp * f; this._relabel(); }
  _relabel() {
    this.game.scene.remove(this.label);
    const roleCol = this.team === 'B' ? '#ff7a6a' : ROLES[this.role].color;
    this.label = makeLabelSprite(this.name, `${ROLES[this.role].icon} ${ROLES[this.role].name} · Lv ${this.level}`, roleCol);
    this.game.scene.add(this.label);
  }
  addBuff(b) { const ex = this.buffs.find((x) => x.id === b.id); if (ex) ex.t = b.dur; else this.buffs.push({ ...b, t: b.dur }); this.recalc(); }
  say(kind, force = false) {
    const lines = this.cdef.lines?.[kind];
    if (!lines || this.team === 'B') return;
    if (!force && this.game.time - (this._saidT || -99) < 9) return;
    this._saidT = this.game.time;
    this.game.ui.chat.party(this.name, pick(lines), ROLES[this.role].color);
  }

  // ---------------- damage in / out ----------------
  // supports both call styles: (dmg, fromVec, opts) from enemies and (dmg, opts) from the player
  takeDamage(dmg, a, b) {
    if (this.dead) return 0;
    const from = a && a.isVector3 ? a : null;
    const o = (a && a.isVector3 ? b : a) || {};
    if (this.team === 'B') {
      // already defence-reduced by Combat.hitEnemy
      this.hp -= dmg; this.hitT = 0.15;
      if (o.stun) this.stun(o.stun);
      if (o.slow) this.slowT = Math.max(this.slowT, o.slow);
      if (o.kbDir && o.knockback) this.vel.addScaledVector(o.kbDir, o.knockback * 0.5);
      if (o.source && !this.target) this.target = o.source;
    } else {
      if (this.game.godMode && this.team === 'A' && this.game.flags.godParty) return 0;
      dmg = Math.max(1, Math.round(dmg * (60 / (60 + this.stats.def)) * (0.9 + Math.random() * 0.2)));
      if (this.shieldAmt > 0) { const ab = Math.min(this.shieldAmt, dmg); this.shieldAmt -= ab; dmg -= ab; if (this.shieldAmt <= 0 && this.shieldFx) { this.game.effects.remove(this.shieldFx); this.shieldFx = null; } }
      if (dmg <= 0) return 0;
      this.hp -= dmg; this.hitT = 0.15;
      if (o.slow) this.slowT = o.slow;
      this.game.ui.damageNumber(this.pos.x, this.pos.y + 2.2, this.pos.z, dmg, 'allytaken');
      if (o.attacker && !this.focus) this.focus = o.attacker;
    }
    void from;
    this.lastCombat = this.game.time;
    if (this.hp < this.maxHp * 0.3 && !this._lowSaid) { this._lowSaid = true; this.say('lowhp', true); }
    if (this.hp <= 0) this.die();
    return dmg;
  }
  heal(v, quiet = false) {
    if (this.dead) return;
    const before = this.hp;
    this.hp = Math.min(this.maxHp, this.hp + v);
    if (this.hp > this.maxHp * 0.5) this._lowSaid = false;
    const d = Math.round(this.hp - before);
    if (d > 0 && !quiet) this.game.ui.damageNumber(this.pos.x, this.pos.y + 2.3, this.pos.z, d, 'heal');
  }
  stun(t) { this.stunT = Math.max(this.stunT, t); this.action = null; }
  loseAggro() { if (this.team === 'B') return; this.focus = null; }
  aggro(by) { if (this.team === 'B' && !this.target) this.target = by; }
  die() {
    this.hp = 0; this.dead = true; this.deadT = 0; this.action = null; this.targetable = false;
    this.game.particles.emit(new THREE.Vector3(this.pos.x, this.pos.y + 1, this.pos.z), { count: 25, color: this.team === 'B' ? 0xff7a6a : 0x9fd8ff, speed: 5, life: 0.8 });
    if (this.team === 'A') this.game.ui.chat.system(`${this.name} yiqildi!`, 'warn');
    if (this.team === 'B') bus.emit('enemyKilled', this);
    bus.emit('fighterDown', this);
  }
  revive(frac = 0.4) {
    this.dead = false; this.hp = this.maxHp * frac; this.targetable = true; this.deadT = 0;
    this.game.effects.pillar(this.pos, 0xffd76b, 1.2, 4, 0.8);
    this.game.ui.chat.system(`${this.name} oyoqqa turdi.`, 'quest');
  }

  // ---------------- targeting ----------------
  foes() {
    if (this.team === 'B') return this.game.actors();
    return this.game.enemies.list.filter((e) => !e.dead && e.targetable && e.def?.style !== 'dummy' && e.team !== 'A');
  }
  _pickTarget() {
    const g = this.game, p = g.player;
    const party = g.party;
    const mode = this.team === 'B' ? 'attack' : party?.mode || 'follow';
    const anchor = this.team === 'B' || mode === 'hold' ? this.pos : p.pos;
    const foes = this.foes();
    const near = (e, r) => Math.hypot(e.pos.x - anchor.x, e.pos.z - anchor.z) < r;
    if (this.team === 'B') {
      if (this.target && !this.target.dead) return this.target;
      let best = null, bd = 1e9;
      for (const f of foes) { if (f.dead) continue; const d = Math.hypot(f.pos.x - this.pos.x, f.pos.z - this.pos.z) - (f.role === 'healer' ? 4 : 0); if (d < bd) { bd = d; best = f; } }
      return best;
    }
    if (this.focus && !this.focus.dead && near(this.focus, 26)) return this.focus;
    const ht = g.ui.hud.target;
    if (ht && !ht.dead && ht.targetable && near(ht, 26) && g.ui.hud.targetT > 0) return ht;
    let best = null, bd = 1e9;
    for (const e of foes) {
      const engaged = e.target && !e.target.dead;
      if (mode === 'follow' && !engaged) continue;
      if (!near(e, mode === 'hold' ? 16 : mode === 'attack' ? 22 : 20)) continue;
      let d = Math.hypot(e.pos.x - this.pos.x, e.pos.z - this.pos.z);
      // tanks peel enemies off squishy allies, assassins prefer casters
      if (this.role === 'tank' && e.target && e.target !== this) d -= 8;
      if (this.role === 'assassin' && (e.def?.style === 'caster' || e.def?.style === 'ranged')) d -= 6;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  allies() { return this.team === 'B' ? this.game.pvp?.teamB.filter((f) => !f.dead) || [this] : this.game.actors().filter((a) => !a.dead); }

  // ---------------- attacks ----------------
  _hit(e, mult, extra = {}) {
    if (!e || e.dead) return;
    if (this.team === 'A') this.game.combat.hitEnemy(e, mult, { source: this, kbFrom: this.pos, knockback: extra.kb || 1.5, ...extra });
    else this.game.combat.hitPlayer(this.stats.atk * mult * (Math.random() < this.stats.crit ? 1.7 : 1), this.pos, { attacker: this, victim: e, ...extra });
  }
  _foesInRadius(x, z, r) { return this.foes().filter((f) => !f.dead && Math.hypot(f.pos.x - x, f.pos.z - z) < r + (f.radius || 0.5)); }
  _shoot(target, mult, o = {}) {
    const from = new THREE.Vector3(this.pos.x + Math.sin(this.yaw) * 0.7, this.pos.y + 1.3, this.pos.z + Math.cos(this.yaw) * 0.7);
    const to = new THREE.Vector3(target.pos.x, target.pos.y + (target.height || 2) * 0.55, target.pos.z);
    const dir = to.sub(from).normalize();
    if (o.spread) dir.applyAxisAngle(new THREE.Vector3(0, 1, 0), o.spread);
    const caster = this.cdef.caster;
    const shape = o.shape || (caster ? 'orb' : 'arrow');
    const color = o.color ?? (this.role === 'healer' ? 0xfff2a8 : caster ? 0xff7a2a : 0xe8f4ff);
    if (this.team === 'A') this.game.combat.spawnProjectile({ owner: 'player', pos: from, dir, speed: caster ? 26 : 42, range: 34, radius: 0.5, mult, shape, color, pierce: !!o.pierce, explode: o.explode || 0, opts: { source: this, burn: o.burn } });
    else this.game.combat.spawnProjectile({ owner: 'enemy', pos: from, dir, speed: caster ? 24 : 38, range: 34, radius: 0.5, dmg: this.stats.atk * mult, shape, color, explode: o.explode || 0, opts: { attacker: this } });
    this.game.audio.play(caster ? 'magic' : 'bow');
  }
  _begin(anim, dur, hitAt, onHit, moveMul = 0) { this.action = { anim, t: 0, dur, hitAt, onHit, hitDone: false, combo: this.combo, moveMul }; }
  _basic(t, d) {
    const c = this.cdef;
    if (c.ranged) {
      if (this.role === 'healer') this._begin('cast', 0.7, 0.6, () => this._shoot(t, 0.7));
      else this._begin(c.caster ? 'cast' : 'shoot', 0.75, 0.6, () => this._shoot(t, 1.0));
      this.atkCd = c.caster ? 1.2 : 1.0;
    } else {
      if (d > c.range + (t.radius || 0.5) + 0.3) return false;
      this._begin('slash', 0.55, 0.5, () => {
        for (const f of this._foesInRadius(this.pos.x + Math.sin(this.yaw) * 1.1, this.pos.z + Math.cos(this.yaw) * 1.1, 1.7)) this._hit(f, 1.0);
        this.game.audio.play('swing');
      });
      this.combo++;
      this.atkCd = this.role === 'assassin' ? 0.5 : 0.75;
    }
    return true;
  }
  _skill(t, d) {
    const g = this.game, c = this.cdef;
    for (const sk of c.skills) {
      if ((this.cds[sk.id] || 0) > 0) continue;
      let ok = false;
      switch (sk.kind) {
        case 'cleave': if (d < (sk.r || 4)) { this._begin('heavy', 0.8, 0.55, () => { for (const f of this._foesInRadius(this.pos.x, this.pos.z, sk.r || 4)) this._hit(f, sk.mult, { kb: 4 }); g.effects.ring(this.pos, 0xffd0a0, 0.5, sk.r || 4, 0.35); g.audio.play('heavy'); }); ok = true; } break;
        case 'burst': if (d < c.range + 1) { this._begin('thrust', 0.6, 0.5, () => this._hit(t, sk.mult, { stun: 0.6 })); ok = true; } break;
        case 'volley': if (d < 22) { this._begin('shoot', 0.9, 0.5, () => { for (let i = 0; i < sk.n; i++) this._shoot(t, sk.mult, { spread: (i - (sk.n - 1) / 2) * 0.12 }); }); ok = true; } break;
        case 'snipe': if (d < 28) { this._begin('shoot', 1.0, 0.75, () => this._shoot(t, sk.mult, { pierce: true, shape: 'bullet', color: 0x9fd8ff })); ok = true; } break;
        case 'bolt': if (d < 20) { this._begin('cast', 0.6, 0.5, () => this._shoot(t, sk.mult, { burn: 3, color: 0xff6a1a })); ok = true; } break;
        case 'aoe': if (d < 20) {
          const tx = t.pos.x, tz = t.pos.z, r = sk.r;
          g.effects.telegraph({ x: tx, z: tz, radius: r, duration: 0.9, color: this.team === 'A' ? 0xff9a3a : 0xff3030 });
          this._begin('cast', 0.9, 0.3, () => g.combat.after(0.6, () => { if (this.dead) return; for (const f of this._foesInRadius(tx, tz, r)) this._hit(f, sk.mult, { burn: 3 }); g.effects.pillar(new THREE.Vector3(tx, g.world.getHeight(tx, tz), tz), 0xff7a2a, r * 0.6, 7, 0.5); g.particles.emit(new THREE.Vector3(tx, g.world.getHeight(tx, tz) + 0.5, tz), { count: 40, color: 0xff7a2a, speed: 9, life: 0.7 }); g.audio.play('explode'); }));
          ok = true;
        } break;
        case 'blink': if (d < 14 && d > 2.5) {
          const bx = t.pos.x - Math.sin(t.yaw || 0) * 1.4, bz = t.pos.z - Math.cos(t.yaw || 0) * 1.4;
          g.particles.emit(new THREE.Vector3(this.pos.x, this.pos.y + 1, this.pos.z), { count: 18, color: 0x6a3aa0, speed: 4, life: 0.5 });
          this.pos.x = bx; this.pos.z = bz; this.yaw = Math.atan2(t.pos.x - bx, t.pos.z - bz);
          this._begin('slash', 0.45, 0.4, () => this._hit(t, sk.mult, { critBonus: 0.5 }));
          ok = true;
        } break;
        case 'poison': if (d < c.range + 1) { this._begin('slash', 0.5, 0.45, () => this._hit(t, sk.mult, { poison: 5 })); ok = true; } break;
        case 'gamble': if (d < c.range + 1) {
          const roll = Math.random();
          const mult = roll < 0.2 ? 0.3 : roll < 0.75 ? 1.8 : 4.0;
          this._begin('slam', 0.7, 0.55, () => { this._hit(t, mult, { kb: 3 }); g.ui.damageNumber(this.pos.x, this.pos.y + 2.8, this.pos.z, mult >= 4 ? 'JEKPOT!' : mult < 1 ? 'Omadsiz...' : 'Omad!', mult >= 4 ? 'crit' : 'miss'); });
          ok = true;
        } break;
        case 'rally': if (this.game.time - this.lastCombat < 3) {
          this._begin('cheer_a', 0.9, 0.4, () => {
            for (const a of this.allies()) { a.addBuff({ id: 'rally', name: 'Strateg buyrug\'i', icon: '📯', dur: sk.dur, buff: sk.buff }); g.effects.ring(a.pos, 0xf1c40f, 0.3, 1.6, 0.5); }
            this.say('combat', true);
          });
          ok = true;
        } break;
        case 'slowall': if (d < sk.r) { this._begin('slam', 0.6, 0.5, () => { for (const f of this._foesInRadius(this.pos.x, this.pos.z, sk.r)) this._hit(f, 0.6, { slow: 3 }); g.effects.ring(this.pos, 0xf1c40f, 0.5, sk.r, 0.5); }); ok = true; } break;
        case 'taunt': {
          const n = this._foesInRadius(this.pos.x, this.pos.z, sk.r);
          if (n.length && (n.some((f) => f.target && f.target !== this) || this.team === 'B')) {
            this._begin('cheer_a', 0.6, 0.3, () => { for (const f of n) { if (this.team === 'A') { f.target = this; f.state = 'chase'; } } g.effects.ring(this.pos, 0xe0533f, 0.5, sk.r, 0.5); g.audio.play('roar'); this.say('combat', true); });
            ok = true;
          }
        } break;
        case 'fortify': if (this.hp < this.maxHp * 0.6) { this.addBuff({ id: 'fortify', name: 'Temir devor', dur: sk.dur, buff: { def: 1.0 } }); g.effects.ring(this.pos, 0x9fb8ff, 0.4, 2, 0.6); ok = true; } break;
        case 'groupheal': {
          const hurt = this.allies().filter((a) => a.hp < (a.stats?.maxHp || a.maxHp) * 0.65);
          if (hurt.length) { this._begin('cast', 0.9, 0.6, () => { for (const a of this.allies()) { a.heal((a.stats?.maxHp || a.maxHp) * sk.heal); g.effects.pillar(a.pos, 0xfff2a8, 0.8, 3, 0.6); } g.audio.play('heal'); }); ok = true; }
        } break;
        case 'shield': {
          const low = this.allies().filter((a) => a.hp < (a.stats?.maxHp || a.maxHp) * 0.4).sort((x, y) => x.hp - y.hp)[0];
          if (low) { this._begin('cast', 0.6, 0.5, () => { const amt = (low.stats?.maxHp || low.maxHp) * sk.amount; if (low.addShield) low.addShield(amt, 8, 0xfff2a8); else { low.shieldAmt = amt; low.shieldFx = g.effects.bubble(low.model.root, 0xfff2a8, 1.3); } }); ok = true; }
        } break;
        default: break;
      }
      if (ok) { this.cds[sk.id] = sk.cd * rand(0.9, 1.2); return true; }
    }
    return false;
  }
  _healerThink() {
    // keep everyone alive first
    const allies = this.allies();
    const low = allies.filter((a) => a.hp < (a.stats?.maxHp || a.maxHp) * 0.72).sort((a, b) => a.hp / (a.stats?.maxHp || a.maxHp) - b.hp / (b.stats?.maxHp || b.maxHp))[0];
    if (low && (this.cds.heal || 0) <= 0) {
      const d = Math.hypot(low.pos.x - this.pos.x, low.pos.z - this.pos.z);
      if (d < 16) {
        this.yaw = Math.atan2(low.pos.x - this.pos.x, low.pos.z - this.pos.z);
        this._begin('cast', 0.8, 0.65, () => {
          const amt = (low.stats?.maxHp || low.maxHp) * 0.22 + this.stats.atk * 1.5;
          low.heal(amt);
          this.game.effects.pillar(low.pos, 0x8affb0, 0.7, 3.5, 0.5);
          this.game.particles.emit(new THREE.Vector3(low.pos.x, low.pos.y + 1, low.pos.z), { count: 16, color: 0x8affb0, speed: 2, life: 0.8, up: 3 });
        });
        this.cds.heal = 2.6;
        return true;
      }
      return 'move:' + low.pos.x + ':' + low.pos.z;
    }
    return false;
  }

  // ---------------- update ----------------
  update(dt) {
    const g = this.game, p = g.player;
    for (const k in this.cds) this.cds[k] -= dt;
    this.atkCd -= dt; this.stunT -= dt; this.slowT -= dt; this.hitT -= dt;
    let dirty = false;
    for (let i = this.buffs.length - 1; i >= 0; i--) { const b = this.buffs[i]; b.t -= dt; if (b.t <= 0) { this.buffs.splice(i, 1); dirty = true; } }
    if (dirty) this.recalc();
    if (this.dead) {
      this.deadT += dt;
      this.model.animate(dt, { dead: true });
      this.label.visible = false;
      if (this.team === 'A' && !g.pvp?.active && this.deadT > 15 && g.time - p.lastCombat > 6) this.revive(0.4);
      return;
    }
    const inCombat = g.time - this.lastCombat < 5;
    if (!inCombat && this.team === 'A') this.heal(this.maxHp * 0.03 * dt, true);
    let speed = 0, mvx = 0, mvz = 0;
    // action progression
    const a = this.action;
    if (a) {
      a.t += dt / a.dur;
      if (!a.hitDone && a.t >= a.hitAt) { a.hitDone = true; a.onHit?.(); }
      if (a.t >= 1) this.action = null;
    }
    if (this.stunT <= 0 && !this.action) {
      let target = this._pickTarget();
      this._hasTarget = !!target;
      let moveTo = null;
      if (this.role === 'healer') {
        const h = this._healerThink();
        if (typeof h === 'string') { const [, x, z] = h.split(':'); moveTo = { x: +x, z: +z, stop: 10 }; }
        else if (h) target = null;
      }
      if (target && !this.action) {
        this.lastCombat = g.time; if (this.team === 'A') p.lastCombat = Math.max(p.lastCombat || 0, g.time - 3);
        const d = Math.hypot(target.pos.x - this.pos.x, target.pos.z - this.pos.z);
        const want = Math.atan2(target.pos.x - this.pos.x, target.pos.z - this.pos.z);
        this.yaw = dampAngle(this.yaw, want, 10, dt);
        const facing = Math.abs(wrapAngle(want - this.yaw)) < 0.5;
        if (facing && this._skill(target, d)) { /* skill started */ }
        else if (facing && this.atkCd <= 0 && (this.cdef.ranged ? d < this.cdef.range : d < this.cdef.range + (target.radius || 0.5) + 0.2)) this._basic(target, d);
        if (!this.action) {
          const keep = this.cdef.ranged ? this.cdef.range * 0.7 : 0;
          if (this.cdef.ranged && d < keep * 0.45) moveTo = { x: this.pos.x - (target.pos.x - this.pos.x), z: this.pos.z - (target.pos.z - this.pos.z), stop: 0 };
          else if (d > (this.cdef.ranged ? keep : this.cdef.range + (target.radius || 0.5) - 0.3)) moveTo = { x: target.pos.x, z: target.pos.z, stop: this.cdef.ranged ? keep : this.cdef.range * 0.6 };
        }
        if (this.team === 'A' && !this._engaged) { this._engaged = true; if (Math.random() < 0.5) this.say('combat'); }
      } else if (!moveTo && this.team === 'A') {
        this._engaged = false;
        // formation behind the leader
        const mode = g.party?.mode;
        if (mode !== 'hold') {
          // formation behind the leader; big groups (a summoned guild) form rings
          const ring = Math.floor(this.slot / 8), k = this.slot % 8;
          const ang = p.yaw + Math.PI + (ring ? (k - 3.5) * 0.4 : (this.slot - 1.5) * 0.55);
          const r = 2.6 + ring * 1.7 + (this.slot % 2) * 0.9;
          const fp = { x: p.pos.x + Math.sin(ang) * r, z: p.pos.z + Math.cos(ang) * r };
          g.world.collision.resolve(fp, 0.5); // formation spot inside a wall → nearest free spot
          const fx = fp.x, fz = fp.z;
          const df = Math.hypot(fx - this.pos.x, fz - this.pos.z);
          if (df > 1.2) moveTo = { x: fx, z: fz, stop: 0.6, run: df > 7 };
          // ambient chatter
          this.talkT -= dt;
          if (this.talkT <= 0) { this.talkT = rand(60, 140); if (Math.random() < 0.4) this.say('idle', true); }
        }
        // catch up if stranded
        if (Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z) > 45 && mode !== 'hold') this.placeNear(p.pos);
      }
      if (moveTo) {
        const dx = moveTo.x - this.pos.x, dz = moveTo.z - this.pos.z;
        const d = Math.hypot(dx, dz);
        if (d > (moveTo.stop || 0.3)) {
          speed = (moveTo.run || d > 8 || this.team === 'B' ? 8.2 : 6.0) * (this.slowT > 0 ? 0.55 : 1);
          mvx = (dx / d) * speed; mvz = (dz / d) * speed;
          // blocked by a wall: slide along it for a moment instead of pressing into it
          if (this._detourT > 0) { this._detourT -= dt; const c = Math.cos(this._detourA), s = Math.sin(this._detourA); [mvx, mvz] = [mvx * c - mvz * s, mvx * s + mvz * c]; }
          if (!target) this.yaw = dampAngle(this.yaw, Math.atan2(dx, dz), 10, dt);
        }
      }
    }
    if (this.action) { mvx *= this.action.moveMul; mvz *= this.action.moveMul; }
    this.vel.x = mvx + this.vel.x * Math.pow(0.001, dt) * 0; this.vel.z = mvz;
    this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt;
    const wantX = this.pos.x, wantZ = this.pos.z;
    const blocked = g.world.collision.resolve(this.pos, 0.42);
    // stuck detection: wanted to move but the wall ate most of the step
    const want = Math.hypot(mvx, mvz) * dt;
    if (want > 0.01) {
      const got = Math.hypot(this.pos.x - (wantX - mvx * dt), this.pos.z - (wantZ - mvz * dt));
      if (blocked && got < want * 0.35) this._stuckT = (this._stuckT || 0) + dt; else this._stuckT = Math.max(0, (this._stuckT || 0) - dt * 2);
      if (this._stuckT > 0.35 && !(this._detourT > 0)) { this._detourA = (Math.random() < 0.5 ? 1 : -1) * rand(1.1, 1.6); this._detourT = rand(0.6, 1.1); }
      // hopelessly wedged and the leader is away: rejoin beside the leader
      if (this._stuckT > 2.5 && this.team === 'A' && !this._hasTarget) {
        const lp = g.player.pos;
        if (Math.hypot(lp.x - this.pos.x, lp.z - this.pos.z) > 5) this.placeNear(lp);
        this._stuckT = 0;
      }
    } else this._stuckT = 0;
    // not getting any closer to a far-away leader for 3 s (walled in, wrong side of a
    // building): rejoin beside the leader instead of pressing against the wall
    if (this.team === 'A' && !this._hasTarget && g.party?.mode !== 'hold') {
      const dl = Math.hypot(g.player.pos.x - this.pos.x, g.player.pos.z - this.pos.z);
      if (dl > 12) {
        if (this._bestD === undefined || dl < this._bestD - 0.5) { this._bestD = dl; this._noGainT = 0; }
        else if ((this._noGainT = (this._noGainT || 0) + dt) > 3) { this.placeNear(g.player.pos); this._bestD = undefined; this._noGainT = 0; }
      } else { this._bestD = undefined; this._noGainT = 0; }
    }
    this.pos.y = g.world.getHeight(this.pos.x, this.pos.z);
    // model
    this.model.root.position.copy(this.pos);
    this.model.root.rotation.y = this.yaw;
    const hs = Math.hypot(this.vel.x, this.vel.z);
    const act = this.action;
    let anim = act?.anim;
    if (anim === 'cheer_a') anim = null;
    this.model.animate(dt, {
      speed: clamp(hs / 7, 0, 1.2), grounded: true, action: anim || (this.hitT > 0 ? 'hit' : null), t: act ? act.t : 0.3,
      combo: act?.combo, style: this.cdef.weapon, combat: inCombat, pose: act?.anim === 'cheer_a' ? 'cheer' : null,
    });
    const flash = this.hitT > 0;
    if (flash !== this._flash) { this._flash = flash; this.model.flash(flash); }
    this.label.position.set(this.pos.x, this.pos.y + 2.65, this.pos.z);
    this.label.visible = Math.hypot(this.pos.x - g.camera.position.x, this.pos.z - g.camera.position.z) < 45;
  }
  placeNear(pos) {
    // try several spots around the leader, keep the first that is not inside a wall
    const col = this.game.world.collision;
    for (let k = 0; k < 10; k++) {
      const ang = Math.random() * Math.PI * 2, r = 2 + Math.random() * 2.5;
      this.pos.set(pos.x + Math.cos(ang) * r, 0, pos.z + Math.sin(ang) * r);
      const t = { x: this.pos.x, z: this.pos.z };
      if (!col.resolve(t, 0.5)) break;
      if (k === 9) this.pos.set(t.x, 0, t.z);
    }
    col.resolve(this.pos, 0.42);
    this.pos.y = this.game.world.getHeight(this.pos.x, this.pos.z);
  }
  setVisible(v) { this.model.root.visible = v; this.label.visible = v; this.spawned = v; }
  dispose() {
    this.model.dispose();
    this.game.scene.remove(this.label);
    if (this.shieldFx) this.game.effects.remove(this.shieldFx);
  }
}
