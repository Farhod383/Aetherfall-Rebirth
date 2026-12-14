import * as THREE from 'three';
import { GLBCharacter } from './GLBCharacter.js';
import { CLASSES, ATTACK_STYLES, HEAVY_STYLES, xpToNext, MAX_LEVEL, RESOURCE } from '../data/classes.js';
import { MYRIAD_FORMS, MYRIAD_STYLES, MYRIAD_HEAVY, rarityById } from '../data/items.js';
import { MYRIAD_FORM_MESH } from './Weapons.js';
import { WATER_LEVEL, WORLD_HALF, DUNGEON_X } from '../data/world.js';
import { clamp, damp, dampAngle, wrapAngle } from '../core/utils.js';
import { bus } from '../core/EventBus.js';

const GRAVITY = 26, JUMP_V = 9.5;

// Default body per class (any body can be chosen in character creation)
const CLASS_BODY = { swordsman: 'knight', knight: 'knight', mage: 'mage', healer: 'mage', elementalist: 'mage', archer: 'rogue', gunner: 'barbarian', assassin: 'rogue_hooded' };
export function defaultLook(classId, gender, old = {}) {
  let body = CLASS_BODY[classId] || 'knight';
  if (gender === 'female' && !['rogue', 'rogue_hooded'].includes(body)) body = classId === 'assassin' ? 'rogue_hooded' : 'rogue';
  return { body, showHelmet: true, showCape: true, capeColor: null, ...(old || {}), body: old?.body || body };
}

export class Player {
  constructor(game, data) {
    this.game = game;
    this.name = data.name;
    this.gender = data.gender;
    this.classId = data.classId;
    this.cls = CLASSES[data.classId];
    this.look = data.look;
    this.level = data.level || 1;
    this.xp = data.xp || 0;
    this.skillLevels = data.skillLevels || {};
    this.skillPoints = data.skillPoints ?? 0;
    this.form = data.form || 0;
    this.pos = new THREE.Vector3(data.x ?? 0, 0, data.z ?? 8);
    this.vel = new THREE.Vector3();
    this.yaw = data.yaw ?? Math.PI;
    this.grounded = true;
    this.dead = false;
    this.action = null;
    this.queued = null;
    this.combo = 0;
    this.lastAttackEnd = -10;
    this.dodgeCd = 0;
    this.airDodged = false;
    this.blocking = false;
    this.blockStart = 0;
    this.iframes = 0;
    this.hitFlash = 0;
    this.potionCd = 0;
    this.buffs = [];
    this.shield = null;
    this.chain = 0;
    this.chainTimer = 0;
    this.stealth = 0;
    this.statusSlow = 0;
    this.model = new GLBCharacter({ ...this.look });
    this.pose = null;
    game.scene.add(this.model.root);
    // unlocked skills start at level 1
    this.cls.skills.forEach((s) => { if (s.unlock <= this.level && !this.skillLevels[s.id]) this.skillLevels[s.id] = 1; });
    this.recalc();
    this.hp = data.hp ?? this.stats.maxHp;
    this.mp = data.mp ?? this.stats.maxMp;
    this.pos.y = game.world.getHeight(this.pos.x, this.pos.z);
  }
  get resource() { return this.cls.resource; }
  get position() { return this.model.root.position; }

  // ---------------- stats ----------------
  recalc() {
    const c = this.cls, l = this.level - 1;
    const eq = this.game.inventory ? this.game.inventory.equipStats() : {};
    const b = { atk: 0, def: 0, crit: 0, spd: 0, regen: 0, haste: 0 };
    for (const bf of this.buffs) for (const k in bf.buff) b[k] = (b[k] || 0) + bf.buff[k];
    const form = this.myriad ? MYRIAD_FORMS[this.form].bonus : {};
    // prologue vow (chosen in the divine encounter)
    const perk = this.game.flags?.perk;
    if (perk === 'will') b.atk += 0.05;
    const maxHp = Math.round((c.base.hp + c.grow.hp * l + (eq.hp || 0)) * (perk === 'guardian' ? 1.08 : 1));
    const maxMp = c.resource === 'mana' ? Math.round(c.base.mp + 9 * l + (eq.mp || 0)) : 100 + Math.round((eq.mp || 0) * 0.3);
    this.stats = {
      maxHp, maxMp,
      atk: Math.round((c.base.atk + c.grow.atk * l + (eq.atk || 0)) * (1 + b.atk + (form.atk || 0))),
      def: Math.round((c.base.def + c.grow.def * l + (eq.def || 0)) * (1 + b.def + (form.def || 0))),
      crit: clamp(c.base.crit + (eq.crit || 0) + b.crit + (form.crit || 0), 0, 1),
      spd: c.base.spd * (1 + (eq.spd || 0) * 0.5 + b.spd),
      regen: b.regen, haste: b.haste, lifesteal: form.lifesteal || 0,
    };
    if (this.hp !== undefined) { this.hp = Math.min(this.hp, maxHp); this.mp = Math.min(this.mp, maxMp); }
    this.game.ui?.hud?.dirty();
  }
  get myriad() { const w = this.game.inventory?.equipment.weapon; return w && w.wtype === 'myriad' ? w : null; }
  formsAvailable() { const m = this.myriad; return m ? (m.awakened ? 5 : 3) : 0; }
  weaponStyle() {
    if (this.myriad) {
      const f = MYRIAD_FORMS[this.form];
      return { key: f.style, mesh: MYRIAD_FORM_MESH[f.id], normal: f.style === 'sword' ? ATTACK_STYLES.sword : MYRIAD_STYLES[f.style], heavy: f.style === 'sword' ? HEAVY_STYLES.sword : MYRIAD_HEAVY[f.style] };
    }
    const w = this.game.inventory?.equipment.weapon;
    const t = w ? w.wtype : this.cls.weapon;
    return { key: t, mesh: t, normal: ATTACK_STYLES[t], heavy: HEAVY_STYLES[t] };
  }
  refreshVisuals() {
    const st = this.weaponStyle();
    const w = this.game.inventory?.equipment.weapon;
    const rc = w ? rarityById[w.rarity].color : null;
    const accent = new THREE.Color(this.cls.color).getHex();
    this.model.setWeapon(st.mesh, rc, accent);
    const off = this.game.inventory?.equipment.offhand;
    this.model.setOffhand(!!off && !this.myriad && st.key !== 'bow' && st.key !== 'gun' && st.key !== 'greatsword');
  }
  cycleForm() {
    const n = this.formsAvailable();
    if (!n) { this.game.ui.toast('Formani almashtirish uchun Ming Qiyofani taqing.'); return; }
    this.form = (this.form + 1) % n;
    const f = MYRIAD_FORMS[this.form];
    this.recalc();
    this.refreshVisuals();
    this.game.effects.ring(this.pos, f.color, 0.5, 3, 0.4, 1);
    this.game.particles.emit(this.handPos(), { count: 25, color: f.color, speed: 5, life: 0.5 });
    this.game.audio.play('transform');
    this.game.ui.toast(`${f.icon} ${f.name}`, f.color);
    this.game.ui.hud.dirty();
  }

  chainMultiplier() { return 1 + Math.max(0, this.chain - 1) * 0.12; }
  addBuff(b) {
    const ex = this.buffs.find((x) => x.id === b.id);
    if (ex) ex.t = b.dur; else this.buffs.push({ ...b, t: b.dur });
    this.recalc();
  }
  addShield(amount, dur, color) {
    if (this.shield?.fx) this.game.effects.remove(this.shield.fx);
    this.shield = { amount, max: amount, t: dur, fx: this.game.effects.bubble(this.model.root, color, 1.4) };
  }
  heal(v, quiet = false) {
    if (this.dead) return;
    const before = this.hp;
    this.hp = Math.min(this.stats.maxHp, this.hp + v);
    const d = Math.round(this.hp - before);
    if (d > 0 && !quiet) this.game.ui.damageNumber(this.pos.x, this.pos.y + 2.3, this.pos.z, d, 'heal');
  }
  restoreMp(v) { this.mp = Math.min(this.stats.maxMp, this.mp + v); }
  handPos() {
    const f = this.forward();
    return new THREE.Vector3(this.pos.x + f.x * 0.7, this.pos.y + 1.35, this.pos.z + f.z * 0.7);
  }
  forward(yaw = this.yaw) { return new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)); }

  // ---------------- XP ----------------
  gainXP(n) {
    if (this.level >= MAX_LEVEL) return;
    if (this.game.flags?.perk === 'seeker') n = Math.round(n * 1.1);
    this.xp += n;
    this.game.ui.chat.system(`+${n} XP`, 'xp');
    while (this.level < MAX_LEVEL && this.xp >= xpToNext(this.level)) {
      this.xp -= xpToNext(this.level);
      this.level++;
      this.skillPoints++;
      this.recalc();
      this.hp = this.stats.maxHp; this.mp = this.stats.maxMp;
      const unlocked = this.cls.skills.filter((s) => s.unlock === this.level);
      unlocked.forEach((s) => { if (!this.skillLevels[s.id]) this.skillLevels[s.id] = 1; });
      this.game.ui.levelUp(this.level, unlocked);
      this.game.effects.pillar(this.pos, 0xffd76b, 1.8, 8, 1.2);
      this.game.effects.ring(this.pos, 0xffd76b, 0.5, 6, 0.8, 0.2);
      this.game.particles.emit(new THREE.Vector3(this.pos.x, this.pos.y + 1, this.pos.z), { count: 60, color: 0xffd76b, speed: 6, life: 1.2, up: 5, size: 0.4 });
      this.game.audio.play('levelup');
      bus.emit('levelUp', this.level);
      this.game.save.save();
    }
    this.game.ui.hud.dirty();
  }

  // ---------------- damage ----------------
  takeDamage(dmg, from, o = {}) {
    if (this.pose) this.standUp();
    if (this.dead || this.game.godMode) return 0;
    if (this.iframes > 0 && !o.unavoidable) {
      this.game.ui.damageNumber(this.pos.x, this.pos.y + 2.2, this.pos.z, 'Dodge!', 'miss');
      return 0;
    }
    // frontal block / parry
    if (this.blocking && from) {
      const toSrc = Math.atan2(from.x - this.pos.x, from.z - this.pos.z);
      if (Math.abs(wrapAngle(toSrc - this.yaw)) < Math.PI * 0.6) {
        if (this.game.time - this.blockStart < 0.25) {
          this.game.ui.damageNumber(this.pos.x, this.pos.y + 2.2, this.pos.z, 'PARRY!', 'crit');
          this.game.audio.play('parry');
          this.game.effects.flash(this.handPos(), 0xffffff, 1.2, 0.15);
          o.attacker?.stun?.(1.4);
          return 0;
        }
        const aegis = this.myriad && MYRIAD_FORMS[this.form].id === 'aegis';
        dmg *= aegis ? 0.1 : 0.3;
        this.game.audio.play('block');
        this.game.particles.emit(this.handPos(), { count: 8, color: 0xffffff, speed: 5, life: 0.3 });
      }
    }
    dmg = dmg * (60 / (60 + this.stats.def)) * (0.9 + Math.random() * 0.2);
    dmg = Math.max(1, Math.round(dmg));
    if (this.shield) {
      const absorbed = Math.min(this.shield.amount, dmg);
      this.shield.amount -= absorbed; dmg -= absorbed;
      if (this.shield.amount <= 0) { this.game.effects.remove(this.shield.fx); this.shield = null; }
      if (dmg <= 0) { this.game.ui.damageNumber(this.pos.x, this.pos.y + 2.2, this.pos.z, 'Yutildi', 'miss'); return 0; }
    }
    this.hp -= dmg;
    this.hitFlash = 0.15;
    if (o.slow) this.statusSlow = o.slow;
    this.game.ui.damageNumber(this.pos.x, this.pos.y + 2.2, this.pos.z, dmg, 'taken');
    this.game.ui.hud.flashDamage();
    this.game.cameraCtl.shake(Math.min(0.35, dmg / this.stats.maxHp * 2));
    this.game.audio.play('hurt');
    if (this.hp <= 0) this.die();
    return dmg;
  }
  die() {
    this.hp = 0; this.dead = true; this.action = null; this.blocking = false;
    this.game.audio.play('death');
    bus.emit('playerDied');
    if (this.game.pvp?.active) { this.game.pvp.onPlayerDown(); return; }
    this.game.ui.showDeath();
  }
  respawn() {
    this.dead = false;
    this.hp = this.stats.maxHp; this.mp = this.stats.maxMp;
    const lost = Math.floor(this.game.inventory.gold * 0.05);
    this.game.inventory.gold -= lost;
    if (lost) this.game.ui.chat.system(`${lost} oltin yo\'qotdingiz.`, 'warn');
    const rp = this.game.forest?.respawnPoint?.();
    this.game.teleport(rp ? rp.x : 0, rp ? rp.z : 8, false);
    this.iframes = 2;
  }

  // ---------------- actions ----------------
  startAction(a) {
    const haste = 1 + (this.stats.haste || 0);
    this.action = { t: 0, hitDone: false, ...a, dur: a.dur / haste };
    if (a.faceAim !== false) this.yaw = a.yaw ?? this.aimYaw();
  }
  aimYaw() { return this.game.cameraCtl.yaw; }
  canAct() { return !this.dead && !(this.action && this.action.lock !== false && this.action.t < 1) && !this.stunned; }

  normalAttack() {
    const st = this.weaponStyle();
    const s = st.normal;
    if (this.action) { if (this.action.type === 'attack' && this.action.t > 0.45) this.queued = 'attack'; return; }
    if (this.game.time - this.lastAttackEnd > 0.7) this.combo = 0;
    const combo = this.combo % (s.combo || 1);
    const last = combo === (s.combo || 1) - 1 && (s.combo || 1) > 1;
    const anim = s.kind === 'ranged' ? (st.key === 'staff' ? 'cast' : 'shoot') : st.key === 'dagger' && combo === 3 ? 'thrust' : st.key === 'lance' ? 'thrust' : 'slash';
    this.attackCount = (this.attackCount || 0) + 1;
    this.startAction({
      type: 'attack', anim, dur: s.time, hitAt: s.hitAt, combo, style: st.key,
      onHit: () => this._doStrike(s, last ? 1.5 : 1, st, { color: this.myriad ? MYRIAD_FORMS[this.form].color : null }),
    });
    this.game.audio.play(s.sfx || 'swing');
  }
  heavyAttack() {
    if (this.action) return;
    const st = this.weaponStyle();
    const s = st.heavy;
    const anim = s.kind === 'ranged' ? (st.key === 'staff' ? 'cast' : 'shoot') : st.key === 'dagger' || st.key === 'lance' ? 'thrust' : s.arc >= 300 ? 'heavy' : 'slam';
    this.heavyCount = (this.heavyCount || 0) + 1;
    this.startAction({ type: 'heavy', anim, dur: s.time, hitAt: s.hitAt, style: st.key, onHit: () => this._doStrike(s, 1, st, { heavy: true }) });
    this.game.audio.play(s.sfx || 'swingHeavy');
  }
  _doStrike(s, multScale, st, extra = {}) {
    const combat = this.game.combat;
    const yaw = this.yaw;
    const color = extra.color ?? (s.color || new THREE.Color(this.cls.color).getHex());
    if (s.kind === 'melee') {
      const hits = combat.inArc(this.pos, yaw, s.range, s.arc);
      for (const e of hits) combat.hitEnemy(e, s.mult * multScale, { knockback: s.knockback, kbFrom: this.pos, critBonus: s.critBonus, stun: s.stun, heavy: extra.heavy, color });
      this.game.effects.slashArc(this.pos, yaw, s.range, s.arc, color, { tilt: (this.combo % 2 ? 0.25 : -0.25), life: extra.heavy ? 0.3 : 0.2 });
      if (hits.length && this.resource === 'energy') this.restoreMp(3 * hits.length);
    } else {
      const aim = combat.aimYaw(this.pos, yaw, s.range);
      this.yaw = aim;
      const n = s.count || 1;
      for (let i = 0; i < n; i++) {
        const off = n > 1 ? THREE.MathUtils.degToRad(-s.spread / 2 + (s.spread * i) / (n - 1)) : 0;
        const d = this.forward(aim + off);
        combat.spawnProjectile({ owner: 'player', pos: this.handPos(), dir: d, speed: s.speed, range: s.range, radius: 0.6, mult: s.mult * multScale, pierce: s.pierce, explode: s.explode, shape: s.shape, color, opts: { knockback: s.knockback, heavy: extra.heavy } });
      }
      if (this.resource === 'energy') this.restoreMp(2);
    }
  }
  dodge(back = false) {
    if (this.dead || this.dodgeCd > 0 || this.stunned) return;
    const inp = this.moveInput();
    let dir;
    if (inp.lengthSq() > 0) dir = inp.normalize(); else dir = this.forward().multiplyScalar(back ? -1 : 1);
    this.action = { type: 'dodge', anim: 'dodge', t: 0, dur: 0.42, dir, hitDone: true };
    this.yaw = Math.atan2(dir.x, dir.z);
    this.iframes = 0.36;
    this.dodgeCd = 0.55;
    this.queued = null;
    this.game.audio.play('dodge');
    this.game.particles.emit(new THREE.Vector3(this.pos.x, this.pos.y + 0.2, this.pos.z), { count: 10, color: 0xd8cfb8, speed: 3, life: 0.4, up: 1, gravity: 2 });
  }
  usePotion(kind) {
    if (this.dead || this.potionCd > 0) return;
    const inv = this.game.inventory;
    const id = kind === 'hp' ? 'hp_potion' : 'mp_potion';
    const idx = inv.items.findIndex((it) => it && it.id === id);
    if (idx < 0) { this.game.ui.toast(kind === 'hp' ? 'HP iksiri qolmadi!' : 'MP iksiri qolmadi!'); return; }
    inv.useItem(idx);
    this.potionCd = 1;
  }

  moveInput() {
    const inp = this.game.input;
    const yaw = this.game.cameraCtl.yaw;
    const f = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    const r = new THREE.Vector3(-Math.cos(yaw), 0, Math.sin(yaw));
    const v = new THREE.Vector3();
    if (inp.isDown('KeyW') || inp.isDown('ArrowUp')) v.add(f);
    if (inp.isDown('KeyS') || inp.isDown('ArrowDown')) v.sub(f);
    if (inp.isDown('KeyD') || inp.isDown('ArrowRight')) v.add(r);
    if (inp.isDown('KeyA') || inp.isDown('ArrowLeft')) v.sub(r);
    return v;
  }

  // ---------------- update ----------------
  update(dt) {
    const game = this.game, inp = game.input;
    const world = game.world;
    // timers
    this.dodgeCd -= dt; this.iframes -= dt; this.potionCd -= dt; this.hitFlash -= dt; this.statusSlow -= dt;
    if (this.chainTimer > 0) { this.chainTimer -= dt; if (this.chainTimer <= 0) { this.chain = 0; game.ui.hud.setChain(0); } }
    let dirty = false;
    for (let i = this.buffs.length - 1; i >= 0; i--) {
      const b = this.buffs[i];
      b.t -= dt;
      if (b.buff.regen) this.heal(this.stats.maxHp * b.buff.regen * dt, true);
      if (b.t <= 0) { this.buffs.splice(i, 1); dirty = true; if (b.stealth) this.model.setOpacity(1); }
    }
    if (dirty) this.recalc();
    if (this.shield) { this.shield.t -= dt; if (this.shield.t <= 0) { game.effects.remove(this.shield.fx); this.shield = null; } }
    if (!this.dead) {
      // passive regen (faster out of combat)
      const inCombat = game.time - (this.lastCombat || -99) < 5;
      const rr = this.resource === 'energy' ? 9 : this.stats.maxMp * 0.018 * (inCombat ? 1 : 2.5);
      this.restoreMp(rr * dt);
      if (!inCombat) this.heal(this.stats.maxHp * 0.015 * dt, true);
    }

    if (this.pose) { this._updatePose(dt); return; }
    const ctrl = game.controlsActive();
    // ---- input -> actions ----
    if (!this.dead && ctrl) {
      // Shift: tap = dodge roll, hold while moving = sprint
      const shiftDown = inp.isDown('ShiftLeft') || inp.isDown('ShiftRight');
      if (inp.wasPressed('ShiftLeft') || inp.wasPressed('ShiftRight')) this.shiftT = 0;
      if (shiftDown) this.shiftT = (this.shiftT || 0) + dt;
      if (!shiftDown && this.shiftT != null) {
        if (this.shiftT < 0.2) { this.action = null; this.dodge(); }
        this.shiftT = null;
      }
      this.sprinting = shiftDown && this.shiftT >= 0.2 && this.grounded && !this.blocking;
      if (inp.wasPressed('Space')) {
        if (this.grounded && (!this.action || this.action.type === 'dodge' && this.action.t > 0.7)) { this.vel.y = JUMP_V; this.grounded = false; this.airDodged = false; game.audio.play('jump'); }
        else if (!this.grounded && !this.airDodged) { this.airDodged = true; this.action = null; this.dodge(); this.vel.y = Math.max(this.vel.y, 3); }
      }
      const wasBlocking = this.blocking;
      this.blocking = inp.isDown('KeyQ') && (!this.action || this.action.type === 'block') && this.grounded;
      if (this.blocking && !wasBlocking) this.blockStart = game.time;
      if (!this.blocking) {
        if (inp.mouse.leftPressed || (inp.mouse.left && !this.action && inp.locked)) this.normalAttack();
        if (inp.mouse.rightPressed) this.heavyAttack();
      }
      if (inp.wasPressed('KeyZ')) this.usePotion('hp');
      if (inp.wasPressed('KeyX')) this.usePotion('mp');
      if (inp.wasPressed('Tab')) this.cycleForm();
    } else this.blocking = false;

    // ---- action progression ----
    const a = this.action;
    if (a) {
      a.t += dt / a.dur;
      if (!a.hitDone && a.t >= a.hitAt) { a.hitDone = true; a.onHit?.(); this.lastCombat = game.time; }
      if (a.t >= 1) {
        if (a.type === 'attack') { this.lastAttackEnd = game.time; this.combo++; }
        this.action = null;
        if (this.queued === 'attack' && !this.dead) { this.queued = null; this.normalAttack(); }
      }
    }
    // ---- movement ----
    let move = this.dead || !ctrl ? new THREE.Vector3() : this.moveInput();
    if (move.lengthSq() > 0) move.normalize();
    let speed = this.stats.spd;
    if (this.sprinting && !this.action) speed *= 1.3;
    if (this.statusSlow > 0) speed *= 0.55;
    const inWater = world.getHeight(this.pos.x, this.pos.z) < WATER_LEVEL - 0.4;
    if (inWater) speed *= 0.6;
    if (this.blocking) speed *= 0.35;
    if (this.action && this.action.type !== 'dodge') speed *= this.action.moveMul ?? 0.25;
    if (this.action?.type === 'dodge') {
      const k = 1 - this.action.t;
      this.vel.x = this.action.dir.x * 17 * (0.4 + k);
      this.vel.z = this.action.dir.z * 17 * (0.4 + k);
    } else if (this.action?.dash) {
      // skill dashes drive velocity directly
      const d = this.action.dash;
      this.vel.x = d.x; this.vel.z = d.z;
    } else {
      this.vel.x = damp(this.vel.x, move.x * speed, this.grounded ? 14 : 4, dt);
      this.vel.z = damp(this.vel.z, move.z * speed, this.grounded ? 14 : 4, dt);
    }
    // facing: toward movement unless attacking
    if (!this.action && move.lengthSq() > 0 && !this.blocking) this.yaw = dampAngle(this.yaw, Math.atan2(move.x, move.z), 14, dt);
    if (this.blocking) this.yaw = dampAngle(this.yaw, this.aimYaw(), 14, dt);

    this.vel.y -= GRAVITY * dt;
    this.pos.addScaledVector(this.vel, dt);
    // collisions
    world.collision.resolve(this.pos, 0.45);
    if (this.pos.x < DUNGEON_X - 300) {
      const lim = WORLD_HALF - 14;
      this.pos.x = clamp(this.pos.x, -lim, lim); this.pos.z = clamp(this.pos.z, -lim, lim);
    }
    const gh = world.getHeight(this.pos.x, this.pos.z);
    if (this.pos.y <= gh) {
      if (!this.grounded && this.vel.y < -14) game.audio.play('land');
      this.pos.y = gh; this.vel.y = 0; this.grounded = true; this.airDodged = false;
    } else if (this.pos.y > gh + 0.3) this.grounded = false;
    else if (this.vel.y <= 0) { this.pos.y = gh; this.vel.y = 0; this.grounded = true; }

    // ---- model ----
    this.model.root.position.copy(this.pos);
    this.model.root.rotation.y = this.yaw;
    const hs = Math.hypot(this.vel.x, this.vel.z);
    this.model.animate(dt, {
      combat: game.time - (this.lastCombat || -99) < 6,
      speed: this.dead ? 0 : clamp(hs / 7, 0, 1.2) * (this.action ? 0.3 : 1), grounded: this.grounded,
      action: this.action ? this.action.anim : this.hitFlash > 0 ? 'hit' : null, t: this.action ? this.action.t : clamp(1 - this.hitFlash / 0.15, 0, 1) * 0.5, combo: this.action?.combo,
      style: this.weaponStyle().mesh, blocking: this.blocking, dead: this.dead, back: this.action?.back,
      mps: this.action ? 0 : hs, vy: this.vel.y, sprint: this.sprinting,
    });
    if (this.stealth > 0) this.stealth -= dt;
  }

  // ---------------- sitting / sleeping ----------------
  sitAt(seat) {
    if (this.dead || this.action) return;
    this.pose = { kind: 'sit', seat, x: seat.x, z: seat.z, yaw: seat.yaw, y: seat.y ?? 0.15 };
    seat.taken = this;
    this.game.ui.toast('O\'tirdingiz · turish uchun istalgan yo\'nalish tugmasini bosing');
  }
  sleepAt(x, z, yaw) {
    if (this.dead) return;
    if (this.game.time - (this.lastCombat || -99) < 8) { this.game.ui.toast('Jang paytida uxlab bo\'lmaydi!'); return; }
    this.pose = { kind: 'sleep', x, z, yaw, y: 0.72, t: 0 };
    this.game.ui.sleepFade?.(true);
    this.game.audio.play('heal');
  }
  standUp() {
    const ps = this.pose;
    if (!ps) return;
    if (ps.seat) { ps.seat.taken = null; this.pos.x = ps.x + Math.sin(ps.yaw) * 1.0; this.pos.z = ps.z + Math.cos(ps.yaw) * 1.0; }
    if (ps.kind === 'sleep') {
      this.pos.x = ps.x + 1.6; this.game.ui.sleepFade?.(false);
      if (ps.t > 2.5) {
        this.hp = this.stats.maxHp; this.mp = this.stats.maxMp;
        this.addBuff({ id: 'rested', name: 'Dam olgan', icon: '🌙', dur: 600, buff: { atk: 0.05, regen: 0.003 } });
        this.game.ui.questToast('Yaxshi uxladingiz', 'HP/MP to\'ldi · "Dam olgan" buff (+5% hujum, 10 daqiqa)');
        this.game.world.env?.skipTime?.(6);
      }
    }
    this.pose = null;
  }
  _updatePose(dt) {
    const ps = this.pose, inp = this.game.input;
    ps.t = (ps.t || 0) + dt;
    this.pos.set(ps.x, this.game.world.getHeight(ps.x, ps.z), ps.z);
    this.vel.set(0, 0, 0); this.yaw = ps.yaw;
    this.model.root.position.set(ps.x, this.pos.y + ps.y, ps.z);
    this.model.root.rotation.y = ps.yaw;
    if (ps.kind === 'sleep') { this.heal(this.stats.maxHp * 0.08 * dt, true); this.restoreMp(this.stats.maxMp * 0.08 * dt); }
    this.model.animate(dt, { pose: ps.kind, speed: 0, grounded: true, wakeT: ps.wakeT });
    if (ps.kind === 'wake') return;
    const ctrl = this.game.controlsActive();
    if (ctrl && (ps.t > 0.4) && ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space'].some((k) => inp.wasPressed(k) || inp.isDown(k))) this.standUp();
    if (ps.kind === 'sleep' && ps.t > 6) this.standUp();
  }

  serialize() {
    return {
      name: this.name, gender: this.gender, classId: this.classId, look: this.look, level: this.level, xp: this.xp,
      skillLevels: this.skillLevels, skillPoints: this.skillPoints, form: this.form,
      x: this.pos.x, z: this.pos.z, yaw: this.yaw, hp: this.hp, mp: this.mp,
    };
  }
  dispose() { this.game.scene.remove(this.model.root); }
}
export { RESOURCE };
