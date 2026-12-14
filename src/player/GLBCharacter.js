import * as THREE from 'three';
import { Assets } from '../assets/AssetManager.js';
import { CHARACTERS } from '../assets/manifest.js';
import { BODY_PRESETS } from '../assets/humans.js';
import { HumanCharacter } from './HumanCharacter.js';

// Skinned, skeletal-animated character built from a GLB in the asset
// manifest. Exposes the same interface the old procedural CharacterModel had
// (root, animate, setWeapon, setOffhand, setOpacity, mats) so gameplay code
// works unchanged with any body — including user-supplied GLB files.

// Weapon placement tweaks for meshes that weren't authored for the rig's hand slot
const WEAPON_ADJUST = {
  myriad_lance: { rot: [Math.PI / 2, 0, 0], scale: 1.1, pos: [0, 0, 0] },
  myriad_scythe: { rot: [Math.PI / 2, 0, 0], scale: 1.0, pos: [0, 0, 0] },
};
const STYLE_IDLE = { greatsword: '2H_Melee_Idle', myriad_blade: '2H_Melee_Idle', myriad_scythe: '2H_Melee_Idle', myriad_lance: '2H_Melee_Idle', bow: '2H_Ranged_Aiming', myriad_cannon: '2H_Ranged_Aiming' };

function slashClip(style, combo) {
  const two = style === 'greatsword' || style === 'myriad_blade' || style === 'myriad_scythe';
  if (style === 'dagger') return ['Dualwield_Melee_Attack_Slice', 'Dualwield_Melee_Attack_Chop', 'Dualwield_Melee_Attack_Stab', 'Dualwield_Melee_Attack_Slice'][combo % 4];
  if (two) return ['2H_Melee_Attack_Slice', '2H_Melee_Attack_Chop', '2H_Melee_Attack_Stab'][combo % 3];
  return ['1H_Melee_Attack_Slice_Diagonal', '1H_Melee_Attack_Slice_Horizontal', '1H_Melee_Attack_Chop'][combo % 3];
}
function actionClip(st) {
  const s = st.style || 'sword';
  switch (st.action) {
    case 'slash': return slashClip(s, st.combo || 0);
    case 'thrust': return s === 'myriad_lance' || s === 'greatsword' ? '2H_Melee_Attack_Stab' : s === 'dagger' ? 'Dualwield_Melee_Attack_Stab' : '1H_Melee_Attack_Stab';
    case 'heavy': return '2H_Melee_Attack_Spin';
    case 'spin': return '2H_Melee_Attack_Spinning';
    case 'slam': return '1H_Melee_Attack_Jump_Chop';
    case 'cast': return 'Spellcast_Shoot';
    case 'shoot': return s === 'gun' ? '1H_Ranged_Shoot' : s === 'staff' ? 'Spellcast_Shoot' : '2H_Ranged_Shoot';
    case 'dodge': return st.back ? 'Dodge_Backward' : 'Dodge_Forward';
    case 'hit': return 'Hit_A';
    case 'windup': return null;
    default: return null;
  }
}

export class GLBCharacter {
  constructor(o = {}) {
    // humans use the realistic modular characters; skeletons and user GLBs keep this path
    if (!o.body || BODY_PRESETS[o.body]) {
      if (Assets.has('human:head_m')) return new HumanCharacter(o);
    }
    this.o = { body: 'knight', scale: 1, showHelmet: true, showCape: true, capeColor: null, tint: null, glow: null, opacity: 1, ...o };
    const def = CHARACTERS[this.o.body] || CHARACTERS.knight;
    this.def = def;
    const c = Assets.clone('char:' + this.o.body) || Assets.clone('char:knight');
    this.root = new THREE.Group();
    this.model = c.root;
    this.root.add(this.model);
    this.root.scale.setScalar(this.o.scale);
    this.mats = [];
    this.bones = {};
    this.model.traverse((n) => {
      if (n.isBone || n.type === 'Bone' || n.name.startsWith('handslot')) this.bones[n.name] = n;
      if (n.isMesh) {
        n.material = n.material.clone();
        n.material.metalness = Math.min(n.material.metalness ?? 0, 0.3);
        if (this.o.tint) n.material.color.multiply(new THREE.Color(this.o.tint));
        if (this.o.glow) { n.material.emissive = new THREE.Color(this.o.glow); n.material.emissiveIntensity = 0.35; }
        n.material.userData.baseEmissive = n.material.emissive.getHex();
        n.material.userData.baseEI = n.material.emissiveIntensity;
        this.mats.push(n.material);
        n.frustumCulled = false; // skinned bounds are unreliable when animating
      }
    });
    this.setPart('helmet', this.o.showHelmet);
    this.setPart('cape', this.o.showCape);
    if (this.o.capeColor) this.setCapeColor(this.o.capeColor);
    // hand slots (KayKit rig) or best guess for other rigs
    this.handR = this.bones['handslot.r'] || this._findBone(/hand.*(r|right)$/i) || this.model;
    this.handL = this.bones['handslot.l'] || this._findBone(/hand.*(l|left)$/i) || this.model;
    // animation set: shared library for KayKit rigs, own clips otherwise
    this.mixer = new THREE.AnimationMixer(this.model);
    this.ownClips = c.animations || [];
    this.kaykit = !!this.bones['handslot.r'];
    this.actions = new Map();
    this.current = null;
    this.currentName = '';
    this.height = 2.0 * this.o.scale;
    this.time = 0;
    if (this.o.opacity < 1) this.setOpacity(this.o.opacity);
    if (this.o.weapon) this.setWeapon(this.o.weapon);
    if (this.o.offhand) this.setOffhand(true);
    this._play('Idle', 0);
  }
  _findBone(re) { return Object.values(this.bones).find((b) => re.test(b.name)); }
  _clip(name) {
    if (this.kaykit) return Assets.clip(name);
    // custom rigs: fuzzy match by keyword
    const k = name.toLowerCase();
    const pick = (re) => this.ownClips.find((c) => re.test(c.name));
    if (k.includes('idle')) return pick(/idle/i) || this.ownClips[0];
    if (k.includes('walk')) return pick(/walk/i) || pick(/run/i);
    if (k.includes('run')) return pick(/run/i) || pick(/walk/i);
    if (k.includes('death')) return pick(/death|die/i);
    if (k.includes('attack') || k.includes('cast') || k.includes('shoot')) return pick(/attack|punch|slash|sword/i);
    return pick(new RegExp(name, 'i'));
  }
  _action(name) {
    if (this.actions.has(name)) return this.actions.get(name);
    const clip = this._clip(name);
    const a = clip ? this.mixer.clipAction(clip) : null;
    this.actions.set(name, a);
    return a;
  }
  // play a looping or one-shot clip with a short cross-fade
  _play(name, fade = 0.15, once = false) {
    if (this.currentName === name) return this.current;
    const a = this._action(name);
    if (!a) return this.current;
    a.reset();
    a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    a.clampWhenFinished = once;
    a.enabled = true;
    a.setEffectiveWeight(1);
    a.setEffectiveTimeScale(1);
    if (this.current && fade > 0) a.crossFadeFrom(this.current, fade, false); else if (this.current) this.current.stop();
    a.play();
    this.current = a; this.currentName = name;
    return a;
  }
  setPart(part, on) {
    const nm = this.def.parts?.[part];
    if (!nm) return;
    this.model.traverse((n) => { if (n.name === nm || n.name.startsWith(nm)) n.visible = on; });
  }
  setCapeColor(col) {
    const nm = this.def.parts?.cape;
    if (!nm) return;
    this.model.traverse((n) => { if (n.isMesh && (n.name.startsWith(nm) || n.parent?.name?.startsWith(nm))) { n.material = n.material.clone(); n.material.color.set(col); this.mats.push(n.material); } });
  }
  setColors() { /* kept for API compatibility */ }
  _attach(hand, key, rarityColor) {
    const c = Assets.clone('weapon:' + key);
    if (!c) return null;
    const w = c.root;
    const adj = WEAPON_ADJUST[key];
    if (adj) { w.rotation.set(...adj.rot); w.scale.setScalar(adj.scale); w.position.set(...adj.pos); }
    if (rarityColor && rarityColor !== '#d0d0d0') w.traverse((m) => { if (m.isMesh) { m.material = m.material.clone(); m.material.emissive = new THREE.Color(rarityColor); m.material.emissiveIntensity = key.startsWith('myriad') ? 0.6 : 0.18; } });
    if (key.startsWith('myriad')) w.traverse((m) => { if (m.isMesh) { m.material = m.material.clone(); m.material.emissive = new THREE.Color(rarityColor || 0x7fe0ff); m.material.emissiveIntensity = 0.55; } });
    hand.add(w);
    return w;
  }
  setWeapon(type, rarityColor = null) {
    if (this.weaponMesh) this.weaponMesh.removeFromParent();
    if (this.offMesh && this.weaponType !== type) { /* keep shield */ }
    this.weaponType = type;
    this.weaponMesh = null;
    if (!type) return;
    this.weaponMesh = this._attach(this.handR, type, rarityColor);
    if (type === 'dagger' && !this.offDagger) this.offDagger = this._attach(this.handL, 'dagger');
    if (type !== 'dagger' && this.offDagger) { this.offDagger.removeFromParent(); this.offDagger = null; }
  }
  setOffhand(on, kind = 'shield') {
    if (this.offMesh) { this.offMesh.removeFromParent(); this.offMesh = null; }
    if (on) this.offMesh = this._attach(this.handL, kind);
  }
  setOpacity(a) {
    for (const m of this.mats) { m.transparent = a < 1; m.opacity = a; m.depthWrite = a >= 1; }
  }
  flash(on) {
    for (const m of this.mats) {
      if (on) { m.emissive.setHex(0xffffff); m.emissiveIntensity = 0.45; }
      else { m.emissive.setHex(m.userData.baseEmissive ?? 0); m.emissiveIntensity = m.userData.baseEI ?? 1; }
    }
  }

  // st: { speed, grounded, action, t, combo, style, blocking, dead, hit, back, pose }
  animate(dt, st) {
    this.time += dt;
    const actName = st.action ? actionClip(st) : null;
    if (st.dead) {
      const a = this._play('Death_A', 0.1, true);
      this.mixer.update(dt);
      return;
    }
    if (actName) {
      // one-shot: drive the clip time from the gameplay action's progress so
      // the animation's impact frame lines up with the damage frame
      const a = this._play(actName, 0.08, true);
      if (a) {
        const dur = a.getClip().duration;
        const loopy = actName === '2H_Melee_Attack_Spinning';
        a.time = loopy ? ((st.t || 0) * dur * 2) % dur : Math.min(dur * 0.98, (st.t || 0) * dur);
        a.setEffectiveTimeScale(0);
      }
      this.mixer.update(dt);
      return;
    }
    let name;
    if (st.pose === 'sit') name = 'Sit_Chair_Idle';
    else if (st.pose === 'sleep') name = 'Lie_Idle';
    else if (st.pose === 'cheer') name = 'Cheer';
    else if (st.pose === 'interact') name = 'Interact';
    else if (st.pose === 'sitfloor') name = 'Sit_Floor_Idle';
    else if (st.blocking) name = 'Blocking';
    else if (st.grounded === false) name = 'Jump_Idle';
    else if (st.speed > 0.55) name = 'Running_A';
    else if (st.speed > 0.06) name = 'Walking_A';
    else name = STYLE_IDLE[st.style] && st.combat ? STYLE_IDLE[st.style] : 'Idle';
    const a = this._play(name, 0.18);
    if (a) {
      a.setEffectiveTimeScale(name === 'Running_A' ? Math.max(0.7, st.speed) : name === 'Walking_A' ? Math.max(0.6, st.speed * 1.8) : 1);
    }
    if (st.hit > 0.1 && this.currentName !== 'Hit_A') this.flashT = 0.12;
    this.mixer.update(dt);
  }
  dispose() { this.mixer.stopAllAction(); this.root.removeFromParent(); }
}
