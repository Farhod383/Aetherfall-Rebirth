import * as THREE from 'three';
import { instancedProp } from './place.js';
import { initTrees, treeInstances, TREE_FOR_PROP } from './Trees.js';
import { mulberry32, distToSegment } from '../core/utils.js';
import { ROADS, riverZ, CITY_R } from '../data/world.js';

// Trees, rocks, bushes and grass scattered over the overworld as instanced
// meshes, grouped in spatial chunks so whole chunks can be frustum- and
// distance-culled (World.update toggles chunk visibility).
const CHUNK = 96;
const FOREST = ['CommonTree_1', 'CommonTree_2', 'CommonTree_3', 'CommonTree_4', 'CommonTree_5', 'BirchTree_1', 'BirchTree_2', 'PineTree_2'];
const MEADOW = ['CommonTree_1', 'CommonTree_3', 'BirchTree_Autumn_1', 'Willow_1', 'PineTree_1'];
const SNOW = ['PineTree_Snow_1', 'PineTree_Snow_2', 'PineTree_Snow_3'];
const DEAD = ['CommonTree_Dead_1', 'CommonTree_Dead_2'];
const MOUNTAIN = ['PineTree_1', 'PineTree_3', 'PineTree_4'];

export function buildNature(w) {
  initTrees();
  const rnd = mulberry32(2024);
  const nearRoad = (x, z, r) => ROADS.some((rd) => { for (let i = 0; i < rd.length - 2; i += 2) if (distToSegment(x, z, rd[i], rd[i + 1], rd[i + 2], rd[i + 3]) < r) return true; return false; });
  const blocked = (x, z) => {
    if (Math.abs(x) > 212 || Math.abs(z) > 212) return true;
    if (Math.hypot(x, z) < CITY_R + 10) return true;
    for (const [cx, cz, r] of [[0, -88, 28], [-82, -72, 34], [95, 152, 30], [-155, -140, 18], [150, 62, 34], [40, 68, 22], [-104, 98, 8]]) if (Math.hypot(x - cx, z - cz) < r) return true;
    if (nearRoad(x, z, 5)) return true;
    if (Math.abs(z - riverZ(x)) < 11) return true;
    const h = w.getHeight(x, z);
    return h < 0.15 || h > 32;
  };
  const chunks = new Map();
  const chunkOf = (x, z) => {
    const k = Math.floor(x / CHUNK) + ',' + Math.floor(z / CHUNK);
    let c = chunks.get(k);
    if (!c) chunks.set(k, (c = { cx: (Math.floor(x / CHUNK) + 0.5) * CHUNK, cz: (Math.floor(z / CHUNK) + 0.5) * CHUNK, items: new Map(), detail: new Map() }));
    return c;
  };
  const push = (map, id, x, y, z, s, r) => {
    if (!map.has(id)) map.set(id, []);
    map.get(id).push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r), new THREE.Vector3(s, s * (0.9 + rnd() * 0.25), s)));
  };
  let trees = 0;
  for (let i = 0; i < 5200 && trees < 760; i++) {
    const x = (rnd() - 0.5) * 430, z = (rnd() - 0.5) * 430;
    const zone = w.zoneAt(x, z).id;
    const density = zone === 'forest' ? 1 : zone === 'ruins' ? 0.12 : zone === 'frost' ? 0.45 : zone === 'mountains' ? 0.4 : 0.22;
    if (rnd() > density || blocked(x, z)) continue;
    const y = w.getHeight(x, z);
    const snowy = zone === 'frost' || z > 118;
    const list = snowy ? SNOW : zone === 'ruins' ? DEAD : zone === 'forest' ? FOREST : zone === 'mountains' || y > 14 ? MOUNTAIN : MEADOW;
    const id = list[Math.floor(rnd() * list.length)];
    const s = 0.8 + rnd() * 0.55;
    push(chunkOf(x, z).items, id, x, y - 0.1, z, s, rnd() * 6.28);
    w.collision.addCircle(x, z, 0.55 * s + 0.2);
    trees++;
  }
  // rocks & bushes
  for (let i = 0; i < 1400; i++) {
    const x = (rnd() - 0.5) * 430, z = (rnd() - 0.5) * 430;
    if (blocked(x, z)) continue;
    const zone = w.zoneAt(x, z).id;
    const y = w.getHeight(x, z);
    if (rnd() < 0.45) {
      const id = zone === 'frost' || z > 118 ? (rnd() < 0.5 ? 'Rock_Snow_1' : 'Rock_Snow_2') : zone === 'forest' ? (rnd() < 0.5 ? 'Rock_Moss_1' : 'Rock_Moss_2') : ['Rock_1', 'Rock_2', 'Rock_3'][Math.floor(rnd() * 3)];
      const s = 0.5 + rnd() * 1.2;
      push(chunkOf(x, z).items, id, x, y - 0.2, z, s, rnd() * 6.28);
      if (s > 0.9) w.collision.addCircle(x, z, s * 0.9);
    } else if (zone !== 'frost' && zone !== 'ruins' && z < 118) {
      push(chunkOf(x, z).items, ['Bush_1', 'Bush_2', 'BushBerries_1', 'TreeStump', 'WoodLog'][Math.floor(rnd() * 5)], x, y - 0.05, z, 0.8 + rnd() * 0.5, rnd() * 6.28);
    }
  }
  // grass & flowers (only rendered close to the camera)
  for (let i = 0; i < 9000; i++) {
    const x = (rnd() - 0.5) * 430, z = (rnd() - 0.5) * 430;
    const zone = w.zoneAt(x, z).id;
    if (zone === 'frost' || zone === 'ruins' || z > 112 || blocked(x, z)) continue;
    push(chunkOf(x, z).detail, rnd() < 0.12 ? 'Flowers' : ['Grass', 'Grass_2', 'Grass_Short'][Math.floor(rnd() * 3)], x, w.getHeight(x, z) - 0.05, z, 0.7 + rnd() * 0.6, rnd() * 6.28);
  }
  const root = new THREE.Group();
  for (const c of chunks.values()) {
    const g = new THREE.Group();
    g.userData.cx = c.cx; g.userData.cz = c.cz;
    // two LOD levels per chunk: full detail with shadows near, simplified far
    const near = new THREE.Group(), far = new THREE.Group();
    for (const [id, list] of c.items) {
      const tv = TREE_FOR_PROP[id];
      if (tv) {
        for (const m of treeInstances(tv, list, false)) near.add(m);
        for (const m of treeInstances(tv, list, true)) far.add(m);
        continue;
      }
      const m = instancedProp(id, list, { shadows: true }); if (m) near.add(m);
      const f = instancedProp(id, list, { shadows: false, lod: 0.25 }); if (f) far.add(f);
    }
    g.add(near, far);
    g.userData.near = near; g.userData.far = far;
    if (c.detail.size) {
      const d = new THREE.Group();
      for (const [id, list] of c.detail) { const m = instancedProp(id, list, { shadows: false }); if (m) d.add(m); }
      g.add(d);
      g.userData.detail = d;
    }
    root.add(g);
  }
  w.scene.add(root);
  return root;
}
