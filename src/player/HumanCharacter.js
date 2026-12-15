import * as THREE from 'three';
import { applyFace, setFace, faceMasks } from './faceMorph.js';
import { patchFaceSkin, eyeMaterial } from './skinShader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { Assets } from '../assets/AssetManager.js';
import { BODY_PRESETS } from '../assets/humans.js';

// Realistic-proportion human assembled at runtime from modular CC0 parts:
//   outfit (full clothed body + skeleton)  +  head  +  hair / beard / brows.
// Every part shares the Unreal-style skeleton, so the extra parts are rebound
// to the outfit's bones by name, and one AnimationMixer drives them all with
// the Universal Animation Library clips.
// Public interface matches the old GLBCharacter (root, animate, setWeapon...).

const TARGET_HEIGHT = 1.82;

// weapon model per gameplay weapon type, with grip transform on hand_r
// (hand_r bone: +Y along the fingers, +Z out of the palm side)
const WEAPONS = {
  sword:        { id: 'prop:w_Sword_Big', len: 1.05 },
  greatsword:   { id: 'prop:w_Claymore', len: 1.55 },
  myriad_blade: { id: 'prop:w_Sword_Golden', len: 1.5, glow: true },
  dagger:       { id: 'weapon:dagger', len: 0.45 },
  axe:          { id: 'weapon:axe', len: 0.8, kay: true },
  axe2:         { id: 'weapon:axe2', len: 1.3, kay: true },
  staff:        { id: 'weapon:staff', len: 1.75, kay: true },
  wand:         { id: 'weapon:wand', len: 0.5, kay: true },
  bow:          { id: 'prop:w_Bow_Wooden', len: 1.35, bow: true, rot: [0, Math.PI, 0] },   // string toward the archer
  gun:          { id: 'weapon:gun', len: 0.7, kay: true, rot: [0, Math.PI, 0] },            // muzzle forward
  myriad_lance: { id: 'prop:w_Spear', len: 2.1, glow: true },
  myriad_scythe:{ id: 'prop:w_Scythe', len: 1.9, glow: true },
  myriad_cannon:{ id: 'weapon:myriad_cannon', len: 1.1, kay: true, glow: true },
  myriad_aegis: { id: 'prop:w_Shield_Heater', len: 0.95, shield: true, glow: true },
  shield:       { id: 'prop:w_Shield_Heater', len: 0.85, shield: true },
  shield_square:{ id: 'prop:w_Shield_Heater', len: 0.85, shield: true },
  shield_spikes:{ id: 'prop:w_Shield_Heater', len: 0.9, shield: true, tint: '#7a2020' },
  shield_badge: { id: 'prop:w_Shield_Heater', len: 0.9, shield: true, tint: '#c9a227' },
  spellbook:    { id: 'weapon:spellbook', len: 0.32, kay: true, book: true },
  mug:          { id: 'weapon:mug', len: 0.2, kay: true, mug: true },
};

const TWO_H = new Set(['greatsword', 'myriad_blade', 'myriad_scythe', 'myriad_lance', 'axe2']);
function clipFor(st) {
  const s = st.style || 'sword';
  const c = st.combo || 0;
  switch (st.action) {
    case 'slash':
      if (s === 'dagger') return ['Sword_Regular_A', 'Sword_Regular_B', 'Melee_Hook', 'Sword_Regular_C'][c % 4];
      if (TWO_H.has(s)) return ['Sword_Regular_B', 'Sword_Regular_C', 'Sword_Attack'][c % 3];
      if (s === 'staff' || s === 'wand') return 'Spell_Simple_Shoot';
      return ['Sword_Regular_A', 'Sword_Regular_B', 'Sword_Regular_C'][c % 3];
    case 'thrust': return 'Sword_Dash';
    case 'heavy': return TWO_H.has(s) ? 'Sword_Heavy_Combo' : 'Sword_Attack';
    case 'spin': return 'Sword_Heavy_Combo';
    case 'slam': return 'Sword_Attack';
    case 'cast': return 'Spell_Simple_Shoot';
    case 'shoot': return s === 'staff' || s === 'wand' ? 'Spell_Simple_Shoot' : 'Pistol_Shoot';
    case 'dodge': return 'Roll';
    case 'hit': return 'Hit_Chest';
    default: return null;
  }
}
// part of the clip used for one-shot actions (some clips are combos)
const CLIP_RANGE = {
  Sword_Heavy_Combo: [0, 0.55], Sword_Regular_Combo: [0, 0.4], Roll: [0, 0.92], Spell_Simple_Shoot: [0, 1], Sword_Dash: [0, 0.85],
};

// Cloth gets a soft sheen (fabric), skin a faint warm sheen; maps carried over
const _phys = new Map();
function toPhysical(src, kind) {
  const m = new THREE.MeshPhysicalMaterial({
    name: src.name, color: src.color.clone(), map: src.map, normalMap: src.normalMap, normalScale: src.normalScale?.clone(),
    roughnessMap: src.roughnessMap, metalnessMap: src.metalnessMap, aoMap: src.aoMap, aoMapIntensity: src.aoMapIntensity ?? 1,
    roughness: src.roughness, metalness: src.metalness, alphaTest: src.alphaTest, transparent: src.transparent, side: src.side,
  });
  if (kind === 'cloth') { m.sheen = 0.6; m.sheenRoughness = 0.75; m.sheenColor = new THREE.Color(0x8a8070); }
  else { m.sheen = 0.25; m.sheenRoughness = 0.5; m.sheenColor = new THREE.Color(0xffc9b0); m.roughness = Math.max(0.45, m.roughness); }
  void _phys;
  return m;
}

export class HumanCharacter {
  constructor(o = {}) {
    const preset = BODY_PRESETS[o.body] || BODY_PRESETS.knight;
    this.o = { scale: 1, opacity: 1, ...preset, ...o };
    if (o.hair == null) this.o.hair = preset.hair;
    if (o.showHelmet != null && preset.hood != null) this.o.hood = preset.hood && o.showHelmet;
    const g = this.o.gender === 'f' ? 'female' : 'male';
    this.root = new THREE.Group();
    // modular clothing: top (torso + arms), legs, feet and accessories can each come from a
    // different outfit of the same gender; the CC0 outfits share one skeleton
    const W0 = this.o.wear || {};
    const wear = this.wear = {
      top: W0.top || this.o.outfit || 'ranger', legs: W0.legs || W0.top || this.o.outfit || 'ranger', feet: W0.feet || W0.top || this.o.outfit || 'ranger',
      topAlt: W0.topAlt ?? !!this.o.alt, legsAlt: W0.legsAlt ?? W0.topAlt ?? !!this.o.alt, feetAlt: W0.feetAlt ?? W0.topAlt ?? !!this.o.alt,
      pauldron: W0.pauldron ?? null, bracers: W0.bracers ?? null, belt: W0.belt ?? null, dye: W0.dye || null,
    };
    const outfit = Assets.clone(`human:outfit_${g}_${wear.top}`) || Assets.clone(`human:outfit_${g}_ranger`);
    this.model = outfit.root;
    this.root.add(this.model);
    this.bones = {};
    this.model.traverse((n) => { if (n.isBone) this.bones[n.name] = n; });
    const slotOf = (name) => /_Legs/.test(name) ? 'legs' : /_Feet/.test(name) ? 'feet' : /Pauldron/.test(name) ? 'pauldron' : /Bracer/.test(name) ? 'bracers' : /Belt/.test(name) ? 'belt' : /Hood/.test(name) ? 'hood' : 'top';
    const want = { pauldron: wear.pauldron ?? wear.top === 'ranger', bracers: wear.bracers ?? wear.top === 'ranger', belt: wear.belt ?? wear.top === 'ranger', hood: !!this.o.hood };
    const have = new Set();
    this.model.traverse((n) => {
      if (!n.isSkinnedMesh) return;
      const sl = slotOf(n.name);
      n.userData.slot = sl;
      if ((sl === 'legs' || sl === 'feet') && wear[sl] !== wear.top) n.visible = false;
      else if (sl in want) { n.visible = want[sl]; if (want[sl]) have.add(sl); }
    });
    for (const sl of ['legs', 'feet']) if (wear[sl] !== wear.top) this._attachPart(`outfit_${g}_${wear[sl]}`, (n) => slotOf(n.name) === sl).forEach((m) => (m.userData.slot = sl));
    for (const sl of ['pauldron', 'bracers', 'belt', 'hood']) if (want[sl] && !have.has(sl)) this._attachPart(`outfit_${g}_ranger`, (n) => slotOf(n.name) === sl).forEach((m) => (m.userData.slot = sl));
    // attach head, hair, beard and brows to the outfit's skeleton
    const parts = ['head_' + this.o.gender];
    if (this.o.hair && !this.o.hood) parts.push('hair_' + this.o.hair);
    if (this.o.beard) parts.push('hair_beard');
    parts.push(this.o.gender === 'f' ? 'hair_eyebrows_female' : 'hair_eyebrows_regular');
    this.headMeshes = [];
    for (const p of parts) { const ms = this._attachPart(p); if (/eyebrows/.test(p)) ms.forEach((m) => (m.userData.brow = true)); this.headMeshes.push(...ms); }
    this.faceOn = applyFace(this.headMeshes, this.o.face, this.o.gender);
    // materials: clone, apply variants, prepare for flashes
    this.mats = [];
    const altFor = (mn, slot) => {
      const on = slot === 'legs' ? wear.legsAlt : slot === 'feet' ? wear.feetAlt : wear.topAlt;
      return on ? Assets.texture('htex', /Peasant/.test(mn) ? 'peasant_alt' : 'ranger_alt') : null;
    };
    const skin = Assets.texture('htex', `skin_${this.o.gender}${this.o.skin === 'light' ? '' : '_dark'}`);
    this.model.traverse((n) => {
      if (!n.isMesh) return;
      const mn = n.material.name || '';
      n.material = /Ranger|Peasant|Superhero|Regular/.test(mn) ? toPhysical(n.material, /Superhero|Regular/.test(mn) ? 'skin' : 'cloth') : n.material.clone();
      const alt = altFor(mn, n.userData.slot);
      if (alt && /Ranger|Peasant/.test(mn)) n.material.map = alt;
      if (this.o.tint && /Ranger|Peasant/.test(mn)) n.material.color.set(this.o.tint);
      if (wear.dye && /Ranger|Peasant/.test(mn)) n.material.color.set(wear.dye);
      if (skin && /Superhero/.test(mn)) { n.material.map = skin; if (this.o.skinTint) n.material.color.set(this.o.skinTint); }
      if (/Hair/.test(mn)) n.material.color.set(this.o.hairColor || (this.o.gender === 'f' ? '#6a4426' : '#3a2616'));
      if (/Eye/.test(mn) && !this.o.stone) n.material = eyeMaterial(n.material);
      if (/Hair|Eye/.test(mn)) { n.material.alphaTest = 0.35; n.castShadow = !/Eye/.test(mn); }
      // brows and lashes read a shade darker than the hair, as on real faces
      if (/Hair/.test(mn) && n.userData.brow) n.material.color.multiplyScalar(0.62);
      if (/Superhero/.test(mn) && !this.o.stone && !this.o.noFaceDetail && faceMasks(this.headMeshes, this.o.gender)) patchFaceSkin(n.material, { male: this.o.gender !== 'f' && !this.o.beard, stubble: this.o.stubble ?? 0.7, debug: !!this.o.faceDebug });
      n.material.envMapIntensity = 0.8;
      if (this.o.stone) { n.material.map = null; n.material.color.set(this.o.tint || '#8a857a'); n.material.roughness = 0.95; }
      if (this.o.glow) { n.material.emissive = new THREE.Color(this.o.glow); n.material.emissiveIntensity = 0.6; }
      n.material.userData.baseEmissive = n.material.emissive.getHex();
      n.material.userData.baseEI = n.material.emissiveIntensity;
      n.castShadow = true; n.receiveShadow = true;
      this.mats.push(n.material);
    });
    // normalise height (assets are ~1.8 m but be safe)
    this.model.updateMatrixWorld(true);
    const s = TARGET_HEIGHT / 1.8;
    // body proportions within realistic limits: height 0.94-1.06, build 0.92-1.1
    const hs = Math.min(1.06, Math.max(0.94, this.o.heightScale || 1));
    const bs = Math.min(1.1, Math.max(0.92, this.o.build || 1));
    this.model.scale.multiplyScalar(s * hs);
    this.model.scale.x *= bs; this.model.scale.z *= bs;
    this.root.scale.setScalar(this.o.scale);
    this.height = TARGET_HEIGHT * this.o.scale * hs;
    // frustum culling with one generous sphere per character (covers lying, jumping and
    // swinging poses) instead of drawing every character even when off-screen
    this.root.updateMatrixWorld(true);
    const bodySphere = new THREE.Sphere(new THREE.Vector3(0, this.height * 0.5, 0), this.height * 0.95);
    this.model.traverse((n) => {
      if (!n.isSkinnedMesh) return;
      n.boundingSphere = bodySphere.clone().applyMatrix4(n.matrixWorld.clone().invert());
      n.frustumCulled = true;
    });
    this.handR = this.bones.hand_r || this.model;
    this.handL = this.bones.hand_l || this.model;
    this._computeBackSlot();
    this.mixer = new THREE.AnimationMixer(this.model);
    this.actions = new Map();
    this.current = null; this.currentName = '';
    this.time = 0;
    if (this.o.opacity < 1) this.setOpacity(this.o.opacity);
    if (this.o.weapon) this.setWeapon(this.o.weapon);
    if (this.o.offhand) this.setOffhand(true, typeof this.o.offhand === 'string' ? this.o.offhand : 'shield');
    this._play('Idle_Loop', 0);
    this.mixer.update(Math.random() * 3);
  }
  _attachPart(key, filter) {
    const c = Assets.clone('human:' + key);
    if (!c) return [];
    const meshes = [];
    c.root.traverse((n) => { if (n.isSkinnedMesh && (!filter || filter(n))) meshes.push(n); });
    for (const m of meshes) {
      const bones = m.skeleton.bones.map((b) => this.bones[b.name] || b);
      const sk = new THREE.Skeleton(bones, m.skeleton.boneInverses);
      const bindMatrix = m.bindMatrix.clone();
      m.removeFromParent();
      this.model.add(m);
      m.bind(sk, bindMatrix);
    }
    return meshes;
  }
  // live customisation (character creator)
  setFace(face) { if (this.faceOn) setFace(this.headMeshes, face); }
  // --- animation ---
  _action(name) {
    if (this.actions.has(name)) return this.actions.get(name);
    const clip = Assets.humanClip(name);
    const a = clip ? this.mixer.clipAction(clip) : null;
    this.actions.set(name, a);
    return a;
  }
  _play(name, fade = 0.2, once = false) {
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
  // --- equipment ---
  _attach(hand, type, rarityColor, left = false) {
    const W = WEAPONS[type];
    if (!W) return null;
    const c = Assets.clone(W.id) || (type.startsWith('myriad') ? Assets.clone('weapon:sword') : null);
    if (!c) return null;
    const inner = c.root;
    // normalise length along the model's longest axis, then orient it so the
    // blade points along the hand bone's thumb direction
    inner.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(inner);
    const size = box.getSize(new THREE.Vector3());
    const longest = Math.max(size.x, size.y, size.z) || 1;
    const k = W.len / longest / this.model.scale.x;
    inner.scale.multiplyScalar(k);
    const grip = new THREE.Group();
    grip.add(inner);
    // Orient from the hand's own finger bones (rest pose, hand-local space):
    // the handle runs through the fist from the pinky knuckle to the index
    // knuckle, so the blade points out of the thumb side of the fist.
    const g = this._gripFrame(left);
    grip.quaternion.copy(g.q);
    grip.position.copy(g.pos);
    if (W.shield) {
      // shields sit on the forearm, face outward
      // long axis along the thumb direction, face away from the palm
      grip.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, g.palmSign > 0 ? Math.PI : 0, 0)));
      grip.position.addScaledVector(g.palm, -0.09 / this.model.scale.x);
    } else if (W.book || W.mug) {
      grip.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI / 2)));
    }
    // per-weapon correction for models whose front faces the other way
    const R = (typeof window !== 'undefined' && window.__wrot?.[type]) || W.rot;
    if (R) grip.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(R[0], R[1], R[2])));
    const metal = !W.kay;
    inner.traverse((m) => {
      if (!m.isMesh) return;
      m.castShadow = true;
      m.material = m.material.clone();
      const mn = m.material.name || '';
      if (metal && /Red/.test(mn)) m.material.color.setRGB(0.55, 0.57, 0.6); // claymore blade -> steel
      if (metal && /Steel|Red/.test(mn)) { m.material.metalness = 0.9; m.material.roughness = /Dark/.test(mn) ? 0.45 : 0.28; m.material.color.multiplyScalar(/Dark/.test(mn) ? 1.6 : 1.9); }
      if (metal && /Gold/.test(mn)) { m.material.metalness = 0.95; m.material.roughness = 0.3; m.material.color.setRGB(0.95, 0.72, 0.3); }
      if (/Wood/.test(mn)) m.material.roughness = 0.75;
      if (W.tint) m.material.color.multiply(new THREE.Color(W.tint));
      // weapon finish chosen by the player (character creator)
      const fin = this.o.weaponFinish;
      if (metal && fin && /Steel|Red|Gold/.test(mn)) {
        if (fin === 'gold') { m.material.color.setRGB(0.95, 0.72, 0.3); m.material.metalness = 0.95; m.material.roughness = 0.28; }
        else if (fin === 'dark') { m.material.color.setRGB(0.16, 0.16, 0.19); m.material.metalness = 0.85; m.material.roughness = 0.38; }
        else if (fin === 'bronze') { m.material.color.setRGB(0.62, 0.38, 0.2); m.material.metalness = 0.9; m.material.roughness = 0.34; }
        else if (fin === 'silver') { m.material.color.setRGB(0.92, 0.93, 0.96); m.material.metalness = 0.95; m.material.roughness = 0.18; }
      }
      if (W.glow || (rarityColor && rarityColor !== '#d0d0d0')) { m.material.emissive = new THREE.Color(rarityColor || 0x7fe0ff); m.material.emissiveIntensity = W.glow ? 0.45 : 0.15; }
    });
    hand.add(grip);
    return grip;
  }
  // Out of combat weapons are slung across the back (spine_03), like in most
  // PC MMORPGs; the slot transform is computed once in the rest pose.
  _computeBackSlot() {
    const spine = this.bones.spine_03 || this.bones.spine_02;
    if (!spine) return;
    this.model.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(spine.matrixWorld).invert();
    const rootW = this.model.matrixWorld;
    const s = this.model.scale.x;
    const mk = (pos, euler) => {
      const m = new THREE.Matrix4().compose(new THREE.Vector3(...pos).multiplyScalar(1), new THREE.Quaternion().setFromEuler(new THREE.Euler(...euler)), new THREE.Vector3(1, 1, 1));
      // model space -> spine local
      const world = new THREE.Matrix4().multiplyMatrices(rootW, m);
      return new THREE.Matrix4().multiplyMatrices(inv, world);
    };
    // character faces +Z: blade diagonal over the right shoulder, behind the back
    this.backSlot = { bone: spine, main: mk([0.05, 1.3 / s, -0.17 / s], [0, 0, 0.55 + Math.PI]), up: mk([0.0, 0.95 / s, -0.2 / s], [0, 0, -0.5]), shield: mk([0, 1.25 / s, -0.2 / s], [0, Math.PI, 0]) };
    void s;
  }
  _sheathe(on) {
    if (!this.backSlot || this.sheathed === on) return;
    this.sheathed = on;
    const place = (obj, hand, slot) => {
      if (!obj) return;
      if (on) {
        if (!obj.userData.handTf) obj.userData.handTf = { p: obj.position.clone(), q: obj.quaternion.clone() };
        this.backSlot.bone.add(obj);
        slot.decompose(obj.position, obj.quaternion, new THREE.Vector3());
      } else if (obj.userData.handTf) {
        hand.add(obj);
        obj.position.copy(obj.userData.handTf.p); obj.quaternion.copy(obj.userData.handTf.q);
      }
    };
    const t = this.weaponType;
    if (t && t !== 'mug' && t !== 'dagger' && t !== 'wand') place(this.weaponMesh, this.handR, /staff|lance|scythe|cannon/.test(t) ? this.backSlot.up : this.backSlot.main);
    if (this.offMesh && !/book/.test(this.offKind || '')) place(this.offMesh, this.handL, this.backSlot.shield);
  }
  // grip basis on the hand bone: Y = blade direction, X = knuckle direction
  _gripFrame(left) {
    const side = left ? 'l' : 'r';
    const hand = this.bones['hand_' + side];
    const key = side;
    this._grips ||= {};
    if (this._grips[key]) return this._grips[key];
    const P = (n) => { const b = this.bones[`${n}_${side}`]; return b ? b.position.clone() : null; };
    // finger base positions are direct children of the hand bone
    const idx = P('index_01'), pky = P('pinky_01'), mid = P('middle_01'), th = P('thumb_01');
    let q = new THREE.Quaternion(), pos = new THREE.Vector3(), palm = new THREE.Vector3(0, 0, 1);
    if (hand && idx && pky && mid) {
      const blade = idx.clone().sub(pky).normalize();
      const fingers = mid.clone().normalize();
      const x = fingers.clone().sub(blade.clone().multiplyScalar(fingers.dot(blade))).normalize();
      const z = new THREE.Vector3().crossVectors(x, blade).normalize();
      // make sure the blade leaves on the thumb side
      if (th && th.clone().sub(pky).dot(blade) < 0) blade.negate();
      const m = new THREE.Matrix4().makeBasis(x, blade, new THREE.Vector3().crossVectors(x, blade));
      q.setFromRotationMatrix(m);
      palm = z;
      // fist centre: a bit along the fingers, between index and pinky
      pos = idx.clone().add(pky).multiplyScalar(0.5).multiplyScalar(0.75);
      // push toward the palm (side where the thumb sits)
      if (th) { const tz = th.clone().normalize(); palm = tz.clone().sub(blade.clone().multiplyScalar(tz.dot(blade))).sub(x.clone().multiplyScalar(tz.dot(x))).normalize(); pos.addScaledVector(palm, mid.length() * 0.35); }
    }
    // which way the grip frame's +Z faces relative to the palm
    const zAxis = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
    return (this._grips[key] = { q, pos, palm, palmSign: Math.sign(zAxis.dot(palm)) || 1 });
  }
  setWeapon(type, rarityColor = null) {
    if (this.weaponMesh) this.weaponMesh.removeFromParent();
    this.sheathed = false;
    this.weaponType = type;
    this.weaponMesh = type ? this._attach(this.handR, type, rarityColor) : null;
    if (type === 'dagger' && !this.offDagger) this.offDagger = this._attach(this.handL, 'dagger', null, true);
    if (type !== 'dagger' && this.offDagger) { this.offDagger.removeFromParent(); this.offDagger = null; }
  }
  setOffhand(on, kind = 'shield') {
    if (this.offMesh) { this.offMesh.removeFromParent(); this.offMesh = null; }
    this.offKind = kind;
    if (on) this.offMesh = this._attach(this.handL, WEAPONS[kind] ? kind : 'shield', null, true);
    if (this.sheathed) { this.sheathed = false; this._sheathe(true); }
  }
  setPart(part, on) { if (part === 'helmet') this.model.traverse((n) => { if (n.isMesh && /Hood/i.test(n.name)) n.visible = on && !!this.o.hood; }); }
  setCapeColor() { /* outfits have no cape */ }
  setColors() {}
  setOpacity(a) { for (const m of this.mats) { m.transparent = a < 1; m.opacity = a; m.depthWrite = a >= 1; } }
  flash(on) {
    for (const m of this.mats) {
      if (on) { m.emissive.setHex(0xffffff); m.emissiveIntensity = 0.35; }
      else { m.emissive.setHex(m.userData.baseEmissive ?? 0); m.emissiveIntensity = m.userData.baseEI ?? 1; }
    }
  }
  // st: { speed, grounded, action, t, combo, style, blocking, dead, pose, combat }
  animate(dt, st) {
    this.time += dt;
    // draw weapons for combat, actions and blocking; sling them otherwise
    this._sheathe(!(st.combat || st.action || st.blocking || st.dead) && !this.o.alwaysArmed);
    if (st.dead) { this._play('Death01', 0.15, true); this.mixer.update(dt); return; }
    if (st.pose === 'wake') {
      // lying on the ground -> getting up, scrubbed by the prologue (wakeT 0..1)
      const a = this._play('LayToIdle', 0, true);
      if (a) { a.time = a.getClip().duration * Math.min(0.999, st.wakeT || 0); a.setEffectiveTimeScale(0); }
      this.mixer.update(dt);
      return;
    }
    const actName = st.action ? clipFor(st) : null;
    if (actName) {
      const a = this._play(actName, 0.1, true);
      if (a) {
        const dur = a.getClip().duration;
        const [r0, r1] = CLIP_RANGE[actName] || [0, 1];
        a.time = Math.min(dur * 0.99, dur * (r0 + (r1 - r0) * Math.min(1, st.t || 0)));
        a.setEffectiveTimeScale(0);
      }
      this.mixer.update(dt);
      return;
    }
    let name, scale = 1;
    const armed = st.style && st.style !== 'staff' && st.style !== 'wand' && st.style !== 'mug' && st.style !== 'bow' && st.style !== 'gun';
    // ground speed in m/s (players pass it; others pass a normalised speed)
    const mps = st.mps ?? (st.speed || 0) * 7;
    // landing: a short one-shot after a real fall
    if (st.grounded === false) { this.airT = (this.airT || 0) + dt; this.landT = 0; }
    else if (this.airT > 0.35) { this.landT = 0.3; this.airT = 0; }
    else this.airT = 0;
    if (this.landT > 0) this.landT -= dt;
    if (st.pose === 'sit') name = 'Sitting_Idle_Loop';
    else if (st.pose === 'talk') name = 'Sitting_Talking_Loop';
    else if (st.pose === 'sleep') name = 'LayToIdle';
    else if (st.pose === 'cheer') name = 'Idle_Talking_Loop';
    else if (st.pose === 'interact') name = 'Interact';
    else if (st.pose === 'arms') name = 'Idle_FoldArms_Loop';
    else if (st.pose === 'dance') name = 'Dance_Loop';
    else if (st.blocking) name = this.offMesh ? 'Idle_Shield_Loop' : 'Sword_Block';
    else if (st.grounded === false) name = (st.vy ?? -1) > 2.5 && this.airT < 0.45 ? 'Jump_Start' : 'Jump_Loop';
    else if (this.landT > 0 && mps < 3) name = 'Jump_Land';
    // locomotion: pick the clip by real speed and time-scale it so the feet
    // don't slide (clip ground speeds measured: walk ~1.2, jog ~3.2, sprint ~4.4 m/s)
    else if (mps > 5.2 || st.sprint) { name = 'Sprint_Loop'; scale = Math.min(1.85, Math.max(0.9, mps / 4.4)); }
    else if (mps > 2.0) { name = 'Jog_Fwd_Loop'; scale = Math.min(1.7, Math.max(0.75, mps / 3.2)); }
    else if (mps > 0.25) { name = 'Walk_Loop'; scale = Math.min(1.6, Math.max(0.6, mps / 1.2)); }
    else if (st.combat && armed) name = this.offMesh ? 'Idle_Shield_Loop' : 'Sword_Idle';
    else if (st.style === 'staff') name = 'Idle_Torch_Loop';
    else if (st.combat && st.style === 'wand') name = 'Spell_Simple_Idle_Loop';
    else if (st.combat && (st.style === 'gun' || st.style === 'bow')) name = 'Pistol_Idle_Loop';
    else name = 'Idle_Loop';
    const a = this._play(name, name.startsWith('Jump') ? 0.12 : 0.22, name === 'LayToIdle' || name === 'Jump_Start' || name === 'Jump_Land');
    if (a) {
      if (name === 'LayToIdle') { a.time = 0.02; a.setEffectiveTimeScale(0); }
      else a.setEffectiveTimeScale(scale);
    }
    this.mixer.update(dt);
  }
  dispose() { this.mixer.stopAllAction(); this.root.removeFromParent(); }
}
