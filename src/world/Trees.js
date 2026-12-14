import * as THREE from 'three';
import { Tree } from '@dgreenheck/ez-tree';
import { simplified } from '../assets/lod.js';

// Realistic procedural trees (EZ-Tree by Daniel Greenheck, MIT) generated once
// at load, baked to a target height and drawn as InstancedMeshes.
//  near LOD: full bark mesh + leaf cards with wind sway, casts shadows
//  far LOD : simplified bark + every 3rd leaf card (scaled up), no shadows
export const windUniform = { value: 0 };

const VARIANTS = {
  oak:       { preset: 'Oak Medium', h: 13, seed: 11 },
  oak_big:   { preset: 'Oak Large', h: 17, seed: 3 },
  ash:       { preset: 'Ash Medium', h: 15, seed: 21 },
  aspen:     { preset: 'Aspen Medium', h: 14, seed: 7 },
  pine:      { preset: 'Pine Medium', h: 15, seed: 5 },
  pine_big:  { preset: 'Pine Large', h: 20, seed: 9 },
  autumn:    { preset: 'Oak Medium', h: 12, seed: 77, leafTint: 0xd8782a },
  birch_aut: { preset: 'Aspen Medium', h: 13, seed: 31, leafTint: 0xe0a030 },
  snowpine:  { preset: 'Pine Medium', h: 14, seed: 15, leafTint: 0xc8d8e0 },
  dead:      { preset: 'Ash Medium', h: 12, seed: 41, noLeaves: true, barkTint: 0x8a8070 },
  bush:      { preset: 'Bush 2', h: 1.8, seed: 4 },
  bush_big:  { preset: 'Bush 1', h: 2.4, seed: 8 },
};
// Quaternius nature ids used by the scatterer -> realistic variant
export const TREE_FOR_PROP = {
  CommonTree_1: 'oak', CommonTree_2: 'ash', CommonTree_3: 'oak_big', CommonTree_4: 'ash', CommonTree_5: 'oak',
  BirchTree_1: 'aspen', BirchTree_2: 'aspen', BirchTree_Autumn_1: 'birch_aut', Willow_1: 'oak_big',
  PineTree_1: 'pine', PineTree_2: 'pine_big', PineTree_3: 'pine', PineTree_4: 'pine_big',
  PineTree_Snow_1: 'snowpine', PineTree_Snow_2: 'snowpine', PineTree_Snow_3: 'snowpine',
  CommonTree_Dead_1: 'dead', CommonTree_Dead_2: 'dead',
  Bush_1: 'bush', Bush_2: 'bush_big', BushBerries_1: 'bush',
};

const lib = new Map();

function leafMaterial(src, tint) {
  const m = new THREE.MeshStandardMaterial({
    map: src.map, color: new THREE.Color(tint ?? src.color.getHex()), alphaTest: 0.5, side: THREE.DoubleSide,
    roughness: 0.85, metalness: 0,
  });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uWind = windUniform;
    sh.vertexShader = 'uniform float uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 wp = (instanceMatrix * vec4(transformed, 1.0)).xyz;
      #else
        vec3 wp = transformed;
      #endif
      float ph = dot(wp, vec3(0.17, 0.05, 0.13));
      float sway = uv.y * (0.5 * sin(uWind * 1.7 + ph) + 0.3 * sin(uWind * 3.1 + ph * 1.7));
      transformed.x += sway * 0.12;
      transformed.z += sway * 0.08;`);
  };
  m.customProgramCacheKey = () => 'ezleaf';
  return m;
}
function barkMaterial(src, tint) {
  const m = new THREE.MeshStandardMaterial({
    map: src.map, normalMap: src.normalMap, roughnessMap: src.roughnessMap, aoMap: src.aoMap,
    color: new THREE.Color(tint ?? 0xffffff), roughness: 1, metalness: 0,
  });
  if (m.normalMap) m.normalScale = new THREE.Vector2(1, 1);
  return m;
}
// keep every nth leaf card (4 verts / 6 indices each) and enlarge it
function thinLeaves(geo, n = 3, grow = 1.5) {
  const idx = geo.index.array, pos = geo.attributes.position;
  const out = [];
  const quads = idx.length / 6;
  const g = geo.clone();
  const p = g.attributes.position;
  for (let q = 0; q < quads; q += n) {
    const base = q * 6;
    // grow the card around its centre
    const vs = new Set([idx[base], idx[base + 1], idx[base + 2], idx[base + 3], idx[base + 4], idx[base + 5]]);
    const c = new THREE.Vector3();
    for (const v of vs) c.add(new THREE.Vector3(pos.getX(v), pos.getY(v), pos.getZ(v)));
    c.multiplyScalar(1 / vs.size);
    for (const v of vs) p.setXYZ(v, c.x + (pos.getX(v) - c.x) * grow, c.y + (pos.getY(v) - c.y) * grow, c.z + (pos.getZ(v) - c.z) * grow);
    for (let k = 0; k < 6; k++) out.push(idx[base + k]);
  }
  g.setIndex(out);
  return g;
}

export function initTrees() {
  if (lib.size) return lib;
  for (const [id, v] of Object.entries(VARIANTS)) {
    const t = new Tree();
    t.loadPreset(v.preset);
    const o = t.options;
    o.seed = v.seed;
    // trim the polygon budget: fewer, larger leaf cards and coarser branches
    o.leaves.count = Math.max(4, Math.round(o.leaves.count * 0.6));
    o.leaves.size *= 1.25;
    for (const k of Object.keys(o.branch.sections)) o.branch.sections[k] = Math.max(3, o.branch.sections[k] - 2);
    for (const k of Object.keys(o.branch.segments)) o.branch.segments[k] = Math.max(2, o.branch.segments[k] - 1);
    if (v.noLeaves) o.leaves.count = 0;
    t.generate();
    t.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(t.branchesMesh);
    const height = box.max.y - box.min.y || 1;
    const s = v.h / height;
    const bake = (g) => { const c = g.clone(); c.scale(s, s, s); c.translate(0, -box.min.y * s, 0); return c; };
    const bark = bake(t.branchesMesh.geometry);
    const leaves = !v.noLeaves && t.leavesMesh.geometry.index?.count ? bake(t.leavesMesh.geometry) : null;
    const entry = {
      height: v.h,
      bark, leaves,
      barkFar: simplified(bark, 0.18),
      leavesFar: leaves ? thinLeaves(leaves, 3, 1.55) : null,
      barkMat: barkMaterial(t.branchesMesh.material, v.barkTint),
      leafMat: leaves ? leafMaterial(t.leavesMesh.material, v.leafTint) : null,
      radius: Math.max(0.35, v.h * 0.035),
    };
    // leaf depth material so shadows respect the alpha cut-out
    if (entry.leafMat) entry.leafDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: entry.leafMat.map, alphaTest: 0.5 });
    lib.set(id, entry);
  }
  return lib;
}

// InstancedMeshes for one chunk's list of transforms
export function treeInstances(variant, transforms, far = false) {
  const e = lib.get(variant);
  if (!e) return [];
  const out = [];
  const mk = (geo, mat, shadow) => {
    if (!geo) return;
    const im = new THREE.InstancedMesh(geo, mat, transforms.length);
    transforms.forEach((m, i) => im.setMatrixAt(i, m));
    im.instanceMatrix.needsUpdate = true;
    im.castShadow = shadow; im.receiveShadow = !far;
    im.computeBoundingSphere();
    if (mat === e.leafMat && e.leafDepth) im.customDepthMaterial = e.leafDepth;
    out.push(im);
  };
  if (far) { mk(e.barkFar, e.barkMat, false); mk(e.leavesFar, e.leafMat, false); }
  else { mk(e.bark, e.barkMat, true); mk(e.leaves, e.leafMat, true); }
  return out;
}
