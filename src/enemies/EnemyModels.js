import * as THREE from 'three';
import { Assets } from '../assets/AssetManager.js';
import { MONSTERS } from '../assets/manifest.js';
import { GLBCharacter } from '../player/GLBCharacter.js';
import { reskin } from '../assets/Materials.js';

// Monster visuals. Every builder returns { root, animate(dt, st), height, radius, mats, flash(on) }.
// Humanoid monsters use the shared KayKit rig + animation library; beasts use
// their own skeletal clips (Quaternius), matched by keyword.
// Humanoid enemies are realistic humans (bandits, cultists, risen dead,
// dark knights) built from the same modular CC0 parts as the player; beasts are
// Quaternius animals with their own skeletal clips.
const SPECS = {
  slime:     { beast: 'fox', height: 1.0, radius: 0.7 },
  wolf:      { beast: 'wolf', height: 1.3, radius: 0.7 },
  goblin:    { look: { body: 'peasant_m', alt: true, hair: 'buzzed', beard: true, hairColor: '#2a1d14', tint: '#9a8a72' }, weapon: 'dagger', style: 'dagger', attack: 'slash', height: 1.85, radius: 0.5 },
  skeleton:  { look: { body: 'rogue_hooded', tint: '#6a6a58' }, weapon: 'bow', style: 'bow', attack: 'shoot', height: 1.85, radius: 0.5 },
  mushroom:  { look: { body: 'mage', tint: '#8a3434', beard: true }, weapon: 'staff', style: 'staff', attack: 'cast', height: 1.85, radius: 0.5, glow: 0x3a0a0a },
  boar:      { beast: 'bull', height: 2.0, radius: 1.3 },
  knight:    { look: { body: 'knight', alt: true, tint: '#5a5a66', hair: 'buzzed', beard: true, skin: 'light' }, weapon: 'sword', offhand: 'shield', style: 'sword', attack: 'slam', scale: 1.12, height: 2.1, radius: 0.6 },
  wraith:    { look: { body: 'rogue_hooded', tint: '#bfe6ff', skin: 'light' }, weapon: 'staff', style: 'staff', attack: 'cast', scale: 1.15, height: 2.1, radius: 0.6, glow: 0x2a98cf, opacity: 0.72, float: 0.35 },
  golem:     { look: { body: 'barbarian', tint: '#8a857a', skin: 'light', beard: true }, weapon: 'greatsword', style: 'greatsword', attack: 'slam', scale: 3.6, height: 6.6, radius: 2.2, glow: 0x3a1000, stone: true },
  sorceress: { look: { body: 'rogue_hooded', tint: '#b07ad8', skin: 'light' }, weapon: 'staff', style: 'staff', attack: 'cast', scale: 2.2, height: 4.0, radius: 1.2, glow: 0x4a0a7a, float: 0.4 },
  voidling:  { look: { body: 'rogue_hooded', tint: '#3a2a5a' }, weapon: 'sword', style: 'sword', attack: 'slash', height: 1.85, radius: 0.55, glow: 0x5a0aa0, opacity: 0.88 },
  snake:     { look: { body: 'peasant_f', alt: true, hair: 'buzzedfemale', tint: '#8a8070' }, weapon: 'dagger', style: 'dagger', attack: 'slash', height: 1.75, radius: 0.5 },
  wasp:      { beast: 'fox', height: 1.0, radius: 0.7 },
  spider_big:{ look: { body: 'peasant_m', tint: '#8f9a84', skin: 'light', hair: 'long', hairColor: '#d8d2c4' }, weapon: 'dagger', style: 'dagger', attack: 'slash', height: 1.85, radius: 0.55, glow: 0x0a2a0a },
  bone_lord: { look: { body: 'mage', tint: '#d8d0b8', skin: 'light', hairColor: '#e8e4da' }, weapon: 'staff', style: 'staff', attack: 'cast', scale: 2.8, height: 5.2, radius: 1.6, glow: 0x00785a },
  crypt_guard:{ look: { body: 'knight', alt: true, tint: '#6a6660', skin: 'light', hair: 'buzzed', beard: true }, weapon: 'greatsword', style: 'greatsword', attack: 'slam', scale: 1.5, height: 2.8, radius: 0.85, glow: 0x3a0000 },
  dummy:     { prop: 'Dummy', height: 2.0, radius: 0.5 },
  // story bosses
  dire_wolf: { beast: 'wolf', height: 4.4, radius: 2.4, tint: '#3a3036', glow: 0x5a0010 },
  fallen_knight: { look: { body: 'knight', alt: true, tint: '#2c2c36', weaponFinish: 'dark', hair: 'long', hairColor: '#d8d2c4', beard: true, skin: 'light', wear: { pauldron: true, bracers: true, belt: true } }, weapon: 'greatsword', offhand: 'shield', style: 'greatsword', attack: 'slam', scale: 2.1, height: 3.9, radius: 1.2, glow: 0x1a0800 },
  dimmed_light: { look: { body: 'rogue_hooded', tint: '#e6eefa', skin: 'light' }, weapon: 'staff', style: 'staff', attack: 'cast', scale: 2.3, height: 4.2, radius: 1.2, glow: 0x2a4a7a, opacity: 0.82, float: 0.12 },
};
export const ENEMY_SPECS = SPECS;

const cache = new Map();
class AnimatedBeast {
  constructor(spec) {
    const def = MONSTERS[spec.beast];
    const c = Assets.clone('monster:' + spec.beast);
    this.root = new THREE.Group();
    this.model = c.root;
    this.root.add(this.model);
    // normalise: fit the beast so its largest dimension matches the gameplay
    // footprint (height for upright beasts, ~2x radius for wide ones)
    this.model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(this.model);
    const sz = box.getSize(new THREE.Vector3());
    const want = Math.max(spec.height, spec.radius * 2.4);
    const have = Math.max(sz.x, sz.y, sz.z) || 1;
    if (!cache.has(spec.beast + spec.height)) cache.set(spec.beast + spec.height, want / have);
    this.model.scale.multiplyScalar(cache.get(spec.beast + spec.height) * (def?.scale || 1) * 0.95);
    void spec.scale;
    this.mats = [];
    this.model.traverse((n) => {
      if (n.isMesh) {
        n.material = new THREE.MeshStandardMaterial({ color: n.material.color, roughness: 0.8, metalness: 0 });
        if (spec.tint) n.material.color.multiply(new THREE.Color(spec.tint)).multiplyScalar(1.6);
        if (spec.glow) { n.material.emissive = new THREE.Color(spec.glow); n.material.emissiveIntensity = 0.5; }
        this.mats.push(n.material); n.frustumCulled = false;
      }
    });
    this.mixer = new THREE.AnimationMixer(this.model);
    this.clips = c.animations;
    const find = (...res) => { for (const re of res) { const c2 = this.clips.find((c3) => re.test(c3.name)); if (c2) return c2; } return null; };
    this.map = {
      idle: find(/\|Idle$/, /Idle/), walk: find(/Walk/), run: find(/Gallop$/, /Run/, /Walk/), attack: find(/Attack_Headbutt/, /Attack/),
      death: find(/Death/), hit: find(/HitReact/, /Hit/),
    };
    this.cur = null; this.curName = '';
    this.height = spec.height; this.radius = spec.radius;
  }
  play(name, once = false, fade = 0.15) {
    if (this.curName === name) return this.cur;
    const clip = this.map[name] || this.map.idle;
    if (!clip) return null;
    const a = this.mixer.clipAction(clip);
    a.reset(); a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); a.clampWhenFinished = once; a.setEffectiveTimeScale(1); a.setEffectiveWeight(1);
    if (this.cur) a.crossFadeFrom(this.cur, fade, false);
    a.play(); this.cur = a; this.curName = name;
    return a;
  }
  flash(on) { for (const m of this.mats) { m.emissive.setHex(on ? 0xffffff : 0); m.emissiveIntensity = on ? 0.4 : 1; } }
  animate(dt, st) {
    if (st.dead) { this.play('death', true, 0.1); this.mixer.update(dt); return; }
    if (st.action === 'attack' || st.action === 'windup') {
      const a = this.play('attack', true, 0.08);
      if (a) { const d = a.getClip().duration; a.time = (st.action === 'windup' ? st.t * 0.4 : 0.4 + st.t * 0.6) * d * 0.98; a.setEffectiveTimeScale(0); }
      this.mixer.update(dt); return;
    }
    const n = st.speed > 0.6 ? 'run' : st.speed > 0.05 ? 'walk' : 'idle';
    const a = this.play(n);
    if (a) a.setEffectiveTimeScale(n === 'idle' ? 1 : Math.max(0.6, st.speed * 1.3));
    this.mixer.update(dt);
  }
}

export function buildEnemyModel(kind) {
  const spec = SPECS[kind] || SPECS.slime;
  if (spec.prop) {
    const c = Assets.clone('prop:' + spec.prop);
    const root = new THREE.Group();
    reskin(c.root);
    c.root.scale.setScalar(1.2);
    root.add(c.root);
    let wob = 0;
    return { root, height: spec.height, radius: spec.radius, mats: [], flash() {}, animate(dt, st) {
      if (st.hit > 0) wob = 0.4;
      wob *= Math.pow(0.03, dt);
      c.root.rotation.x = Math.sin(performance.now() * 0.025) * wob;
      if (st.dead) c.root.rotation.x = Math.min(1.5, st.deadT * 4);
    } };
  }
  if (spec.beast) {
    const b = new AnimatedBeast(spec);
    if (spec.float) b.model.position.y = spec.float;
    return b;
  }
  const cm = new GLBCharacter({ ...(spec.look || { body: spec.body }), scale: spec.scale || 1, glow: spec.glow, opacity: spec.opacity ?? 1, weapon: spec.weapon, stone: spec.stone });
  if (spec.offhand) cm.setOffhand(true, spec.offhand);
  if (spec.float) cm.model.position.y = spec.float;
  const atk = spec.attack || 'slash';
  return {
    root: cm.root, height: spec.height, radius: spec.radius, mats: cm.mats, cm, flash: (on) => cm.flash(on),
    animate(dt, st) {
      let action = null, t = 0;
      if (st.action === 'windup') { action = st.anim === 'throw' ? 'cast' : st.anim || atk; t = st.t * 0.4; }
      else if (st.action === 'attack') { action = st.anim === 'throw' ? 'cast' : st.anim || atk; t = 0.4 + st.t * 0.6; }
      cm.animate(dt, { speed: Math.min(1.2, st.speed), grounded: true, action, t, combo: st.combo || 0, style: spec.style, dead: st.dead, combat: true });
    },
  };
}
