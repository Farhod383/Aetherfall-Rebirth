import * as THREE from 'three';
import { pbr } from '../assets/Materials.js';
import { Assets } from '../assets/AssetManager.js';
import { placeProp, makeProp } from './place.js';
import { HumanCharacter } from '../player/HumanCharacter.js';
import { initTrees, treeInstances } from './Trees.js';

// Hand-crafted showpiece geometry for the capital's central plaza:
// a three-tier carved fountain with animated water and a bronze hero statue,
// wrought-iron street lanterns, stone planters, a patterned plaza floor and
// carved waypoint obelisks. Everything uses PBR materials.

const lathe = (pts, seg = 48) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);

let _mats = null;
function mats() {
  if (_mats) return _mats;
  const stone = pbr('stonewall', { triplanar: 0.45 });
  // pale limestone: plain albedo with the stone wall's normal detail
  const marble = new THREE.MeshStandardMaterial({ color: 0xcfc6b4, roughness: 0.6, metalness: 0 });
  const sn = Assets.texture('stonewall', 'nor');
  if (sn) { marble.normalMap = sn; marble.normalScale = new THREE.Vector2(0.35, 0.35); }
  const carved = pbr('mossystone', { triplanar: 0.4 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x4a4540, roughness: 0.5, metalness: 0.85 });
  const bronze = new THREE.MeshStandardMaterial({ color: 0x9a6a3a, roughness: 0.32, metalness: 1.0 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xd8a640, roughness: 0.28, metalness: 1.0 });
  const nor = Assets.texture('water', 'nor');
  const water = new THREE.MeshStandardMaterial({ color: 0x1f6f86, roughness: 0.04, metalness: 0.15, transparent: true, opacity: 0.82, normalMap: nor || null, normalScale: new THREE.Vector2(0.35, 0.35), envMapIntensity: 1.4 });
  if (water.normalMap) { water.normalMap = nor.clone(); water.normalMap.wrapS = water.normalMap.wrapT = THREE.RepeatWrapping; water.normalMap.repeat.set(2, 2); water.normalMap.needsUpdate = true; }
  const glass = new THREE.MeshStandardMaterial({ color: 0xfff0cc, emissive: 0xffb060, emissiveIntensity: 1.2, roughness: 0.15, transparent: true, opacity: 0.85 });
  const soil = new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 1 });
  _mats = { stone, marble, carved, iron, bronze, gold, water, glass, soil };
  return _mats;
}
function add(parent, geo, mat, x = 0, y = 0, z = 0, cast = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = cast; m.receiveShadow = true;
  parent.add(m);
  return m;
}

// ---------------------------------------------------------------- fountain
export function buildFountain(w, cx = 0, cz = 0) {
  const M = mats();
  const g = new THREE.Group();
  const y0 = w.getHeight(cx, cz);
  // stepped octagonal platform
  add(g, new THREE.CylinderGeometry(7.6, 7.9, 0.22, 8), M.stone, 0, 0.11, 0);
  add(g, new THREE.CylinderGeometry(7.0, 7.2, 0.22, 8), M.stone, 0, 0.33, 0);
  // lower basin: carved rim profile
  add(g, lathe([[0, 0.3], [5.9, 0.3], [6.05, 0.45], [6.15, 0.95], [6.4, 1.05], [6.4, 1.22], [6.0, 1.28], [5.8, 1.15], [5.75, 0.55], [0, 0.55]], 64), M.marble, 0, 0, 0);
  const pool = add(g, new THREE.CircleGeometry(5.78, 64), M.water, 0, 1.0, 0, false);
  pool.rotation.x = -Math.PI / 2;
  // central column with carved rings
  add(g, lathe([[0, 0.5], [1.25, 0.5], [1.3, 0.8], [0.95, 1.0], [0.7, 1.4], [0.62, 2.6], [0.85, 2.85], [0.85, 3.0], [0, 3.0]], 32), M.carved, 0, 0, 0);
  // middle bowl
  add(g, lathe([[0, 2.95], [0.75, 2.95], [2.6, 3.35], [3.05, 3.55], [3.1, 3.75], [2.9, 3.8], [2.75, 3.6], [0, 3.45]], 48), M.marble, 0, 0, 0);
  const pool2 = add(g, new THREE.CircleGeometry(2.78, 48), M.water, 0, 3.62, 0, false);
  pool2.rotation.x = -Math.PI / 2;
  // upper stem + small bowl
  add(g, lathe([[0, 3.5], [0.45, 3.5], [0.35, 4.6], [0.55, 4.8], [1.35, 5.05], [1.4, 5.2], [1.2, 5.22], [0, 5.05]], 32), M.marble, 0, 0, 0);
  // falling water sheets from the bowls
  const sheetMat = M.water.clone(); sheetMat.color = new THREE.Color(0xcfeeff); sheetMat.opacity = 0.16; sheetMat.roughness = 0.1; sheetMat.side = THREE.DoubleSide; sheetMat.depthWrite = false;
  // thin translucent curtains of falling water just outside each bowl lip
  const sheet1 = add(g, new THREE.CylinderGeometry(3.12, 3.3, 2.6, 64, 1, true), sheetMat, 0, 2.35, 0, false);
  const sheet2 = add(g, new THREE.CylinderGeometry(1.42, 1.48, 1.35, 48, 1, true), sheetMat, 0, 4.42, 0, false);
  // eight carved lion-head spouts (simplified as gold rosettes) on the lower rim
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const r = add(g, new THREE.TorusKnotGeometry(0.16, 0.05, 32, 6), M.gold, Math.cos(a) * 6.3, 1.1, Math.sin(a) * 6.3);
    r.rotation.y = -a;
  }
  // bronze statue of the first champion on top
  const st = makeStatue(w);
  if (st) { st.position.set(0, 5.2, 0); st.userData.dynamic = true; st.traverse((n) => (n.userData.noBatch = true)); g.add(st); }
  g.position.set(cx, y0, cz);
  w.root.add(g);
  // the animated parts must not be merged by the static batcher
  for (const m of [pool, pool2, sheet1, sheet2]) m.userData.dynamic = true;
  w.animated.push({ update: (t) => {
    if (M.water.normalMap) M.water.normalMap.offset.set(t * 0.03, t * 0.02);
    sheetMat.opacity = 0.14 + Math.sin(t * 3) * 0.03;
    if (sheetMat.normalMap) sheetMat.normalMap.offset.set(0, t * 0.4);
  } });
  w.collision.addCircle(cx, cz, 6.5);
  w.fountainPos = new THREE.Vector3(cx, y0 + 5.4, cz);
  return g;
}

// A bronze casting of a human hero, frozen mid-salute
function makeStatue() {
  if (!Assets.has('human:head_m')) return null;
  const h = new HumanCharacter({ body: 'knight', hood: false, hair: 'long', beard: true, weapon: 'greatsword' });
  h.animate(0.01, { action: 'slam', t: 0.32, style: 'greatsword' });
  const M = mats();
  h.root.traverse((n) => { if (n.isMesh) { n.material = M.bronze; n.castShadow = true; } });
  h.root.scale.setScalar(1.35);
  // frozen pose: the mixer is simply never updated again
  return h.root;
}

// ---------------------------------------------------------------- lantern
let _lampGeo = null;
export function buildLantern(w, x, z, rot = 0, withLight = false) {
  const M = mats();
  _lampGeo ||= {
    base: lathe([[0, 0], [0.32, 0], [0.32, 0.12], [0.22, 0.2], [0.18, 0.45], [0.12, 0.55], [0.0, 0.55]], 12),
    post: lathe([[0.075, 0.5], [0.055, 3.4], [0.09, 3.5], [0.09, 3.6], [0, 3.6]], 10),
    arm: new THREE.TorusGeometry(0.42, 0.028, 6, 16, Math.PI / 2),
    cap: lathe([[0, 0.45], [0.34, 0.08], [0.38, 0.0], [0, 0.0]], 6),
    cage: new THREE.CylinderGeometry(0.27, 0.2, 0.55, 6, 1, true),
    glass: new THREE.CylinderGeometry(0.23, 0.17, 0.5, 6),
    finial: new THREE.SphereGeometry(0.06, 8, 6),
  };
  const G = _lampGeo;
  const l = new THREE.Group();
  add(l, G.base, M.iron);
  add(l, G.post, M.iron);
  const arm = add(l, G.arm, M.iron, 0.42, 3.3, 0); arm.rotation.z = 0; arm.rotation.y = 0;
  const lan = new THREE.Group(); lan.position.set(0.84, 3.05, 0);
  add(lan, G.cage, M.iron, 0, 0, 0);
  add(lan, G.glass, w.nightGlow ? M.glass : M.glass, 0, 0, 0, false);
  const cap = add(lan, G.cap, M.iron, 0, 0.2, 0);
  add(lan, G.finial, M.iron, 0, 0.62, 0);
  void cap;
  l.add(lan);
  l.position.set(x, w.getHeight(x, z), z);
  l.rotation.y = rot;
  w.root.add(l);
  w.collision.addCircle(x, z, 0.3);
  if (!w._lanternGlassRegistered) { w._lanternGlassRegistered = true; M.glass.userData.baseEI = 1.2; w.nightMats.push(M.glass); }
  if (withLight) {
    const lx = x + Math.cos(-rot) * 0.84, lz = z + Math.sin(-rot) * 0.84;
    w.addLamp(lx, lz, 3.0, 0xffc070, 16, 15);
  }
  return l;
}

// ---------------------------------------------------------------- planter
export function buildPlanter(w, x, z, kind = 'flowers', rot = 0) {
  const M = mats();
  const g = new THREE.Group();
  add(g, new THREE.BoxGeometry(2.4, 0.6, 1.2), M.stone, 0, 0.3, 0);
  add(g, new THREE.BoxGeometry(2.55, 0.1, 1.35), M.marble, 0, 0.63, 0);
  add(g, new THREE.BoxGeometry(2.2, 0.08, 1.0), M.soil, 0, 0.62, 0, false);
  g.position.set(x, w.getHeight(x, z), z);
  g.rotation.y = rot;
  w.root.add(g);
  w.collision.addBox(x - 1.3, z - 1.3, x + 1.3, z + 1.3);
  const y = w.getHeight(x, z) + 0.6;
  initTrees();
  const put = (variant, px, pz, sc, r = 0) => {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(px, y, pz), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r), new THREE.Vector3(sc, sc, sc));
    for (const im of treeInstances(variant, [m])) w.root.add(im);
  };
  if (kind === 'tree') put('aspen', x, z, 0.42, x);
  else {
    for (let i = -1; i <= 1; i++) {
      const ox = Math.cos(rot) * i * 0.75, oz = -Math.sin(rot) * i * 0.75;
      if (i === 0) put('bush', x + ox, z + oz, 0.38, i + x);
      else placeProp(w, 'Flowers', x + ox, z + oz, { y, scale: 0.9, rot: i });
    }
  }
}

// ---------------------------------------------------------------- floor
export function buildPlazaFloor(w, cx, cz, r) {
  const M = mats();
  const y = w.getHeight(cx, cz) + 0.03;
  // decorative inner disc in a different cobble with a marble curb ring
  const cob = pbr('cobble', { repeat: 1 });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(r, 64), cob);
  const uv = disc.geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * r / 2.2, uv.getY(i) * r / 2.2);
  disc.material = cob.clone(); disc.material.color = new THREE.Color(0.86, 0.8, 0.74);
  disc.rotation.x = -Math.PI / 2; disc.position.set(cx, y, cz); disc.receiveShadow = true;
  w.root.add(disc);
  for (const [r0, r1, h] of [[r, r + 0.45, 0.06], [r * 0.62, r * 0.62 + 0.3, 0.05]]) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 96), M.marble);
    ring.rotation.x = -Math.PI / 2; ring.position.set(cx, y + h, cz); ring.receiveShadow = true;
    w.root.add(ring);
  }
  // eight radial marble inlays like a compass rose
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const s = new THREE.Mesh(new THREE.PlaneGeometry(0.35, r * 0.38), M.marble);
    s.rotation.x = -Math.PI / 2; s.rotation.z = -a;
    const rm = r * 0.81;
    s.position.set(cx + Math.sin(a) * rm, y + 0.05, cz + Math.cos(a) * rm);
    s.receiveShadow = true;
    w.root.add(s);
  }
}

// ---------------------------------------------------------------- waypoint obelisk
export function buildObelisk(w, x, z) {
  const M = mats();
  const g = new THREE.Group();
  add(g, new THREE.CylinderGeometry(1.5, 1.7, 0.35, 8), M.stone, 0, 0.17, 0);
  add(g, new THREE.CylinderGeometry(1.15, 1.3, 0.3, 8), M.marble, 0, 0.5, 0);
  // tapered obelisk with a pyramidion
  const ob = add(g, new THREE.CylinderGeometry(0.32, 0.5, 3.2, 4), M.carved, 0, 2.25, 0);
  ob.rotation.y = Math.PI / 4;
  const tip = add(g, new THREE.ConeGeometry(0.33, 0.5, 4), M.gold, 0, 4.1, 0);
  tip.rotation.y = Math.PI / 4;
  // glowing runes on four faces
  const runeMat = new THREE.MeshStandardMaterial({ color: 0x7fe0ff, emissive: 0x3ab0ff, emissiveIntensity: 2.2, transparent: true, opacity: 0.9 });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const p = add(g, new THREE.PlaneGeometry(0.22, 2.2), runeMat, Math.sin(a) * 0.43, 2.2, Math.cos(a) * 0.43, false);
    p.rotation.y = a;
    p.rotation.x = -0.055;
  }
  // a floating crystal shard
  const cr = makeProp('rpg_Crystal1', { scale: 1.1 });
  cr.traverse((m) => { if (m.isMesh) m.material = new THREE.MeshStandardMaterial({ color: 0x9fe8ff, emissive: 0x3ab0ff, emissiveIntensity: 1.6, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.9 }); });
  cr.position.y = 5.0; cr.userData.dynamic = true;
  g.add(cr);
  g.position.set(x, w.getHeight(x, z), z);
  w.root.add(g);
  w.animated.push({ update: (t) => { cr.position.y = 5.0 + Math.sin(t * 1.6 + x) * 0.2; cr.rotation.y = t * 0.8; runeMat.emissiveIntensity = 1.8 + Math.sin(t * 2.2 + z) * 0.6; } });
  return g;
}
