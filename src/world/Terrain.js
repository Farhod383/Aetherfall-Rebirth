import * as THREE from 'three';
import { terrainMaterial } from '../assets/Materials.js';
import { fbm, smoothstep, lerp, distToSegment, clamp } from '../core/utils.js';
import { WORLD_HALF, ROADS, ZONES, riverZ, DUNGEON_X } from '../data/world.js';

const SEG = 230; // 2 units per cell
const SIZE = WORLD_HALF * 2;

function flatten(h, x, z, cx, cz, r, target, feather) {
  const d = Math.hypot(x - cx, z - cz);
  const w = 1 - smoothstep(r, r + feather, d);
  return lerp(h, target, w);
}
function roadDist(x, z) {
  let best = 1e9;
  for (const r of ROADS) for (let i = 0; i < r.length - 2; i += 2) {
    const d = distToSegment(x, z, r[i], r[i + 1], r[i + 2], r[i + 3]);
    if (d < best) best = d;
  }
  return best;
}

export function rawHeight(x, z) {
  let h = (fbm(x * 0.018 + 3.1, z * 0.018 + 7.7) - 0.5) * 9 + 2.4;
  h += (fbm(x * 0.06 + 11, z * 0.06 - 4) - 0.5) * 1.6;
  const d = Math.max(Math.abs(x), Math.abs(z));
  const m = smoothstep(160, 218, d);
  h += m * (16 + fbm(x * 0.03, z * 0.03) * 46);
  // north-west massif around the Abyssal Gate
  const dg = Math.hypot(x + 192, z + 175);
  h += (1 - smoothstep(15, 70, dg)) * (22 + fbm(x * 0.05, z * 0.05) * 25);
  // eastern ridge on the far side of the forest
  h += (1 - smoothstep(10, 40, Math.hypot(x - 175, z - 95))) * 14;
  // flatten gameplay areas
  h = flatten(h, x, z, 0, 0, 66, 0, 22);
  h = flatten(h, x, z, -82, -72, 28, 0.4, 14);   // Glory Coliseum (PvP)
  h = flatten(h, x, z, 150, 62, 30, 1.2, 16);    // Tegirmonqishloq village
  h = flatten(h, x, z, 40, 66, 14, 0.2, 10);     // port quay
  h = flatten(h, x, z, 0, -88, 24, 0.2, 14);
  h = flatten(h, x, z, 95, 152, 24, 1.0, 10);
  h = flatten(h, x, z, -155, -140, 14, 2.0, 14);
  // roads are gentler
  const rd = roadDist(x, z);
  h = lerp(h, h * 0.35, 1 - smoothstep(2, 7, rd));
  // river
  if (Math.abs(x) < 222) {
    const dr = Math.abs(z - riverZ(x));
    h = lerp(h, -2.4, 1 - smoothstep(3.5, 10, dr));
  }
  return h;
}

const C = (hex) => new THREE.Color(hex);
const COL = {
  grassA: C('#5cbf3f'), grassB: C('#93dc5a'), forest: C('#3f9a3a'), ash: C('#a08a7a'), ashB: C('#87766e'),
  snow: C('#f2f8ff'), snowB: C('#d4e6f7'), road: C('#d1a66a'), sand: C('#f0dc9a'), rock: C('#8c8ca0'), rockB: C('#6e6f86'),
  city: C('#a7c36a'), hollow: C('#b8946a'), gate: C('#7a5fa0'),
};

function zoneWeight(x, z, zone, feather = 25) { return 1 - smoothstep(zone.r - feather * 0.4, zone.r + feather, Math.hypot(x - zone.x, z - zone.z)); }
const Z = Object.fromEntries(ZONES.map((z) => [z.id, z]));

export function colorAt(x, z, h, slope, out) {
  const n = fbm(x * 0.08, z * 0.08, 2);
  out.copy(COL.grassA).lerp(COL.grassB, n);
  out.lerp(COL.forest, zoneWeight(x, z, Z.forest) * 0.7);
  const ash = zoneWeight(x, z, Z.ruins);
  if (ash > 0) out.lerp(_t.copy(COL.ash).lerp(COL.ashB, n), ash * 0.85);
  const snow = Math.max(zoneWeight(x, z, Z.frost, 40), smoothstep(80, 125, z) * 0.6 * smoothstep(20, -60, x));
  if (snow > 0) out.lerp(_t.copy(COL.snow).lerp(COL.snowB, n), clamp(snow, 0, 1) * 0.9);
  out.lerp(COL.hollow, zoneWeight(x, z, Z.hollow, 8) * 0.8);
  out.lerp(COL.gate, zoneWeight(x, z, Z.gate, 12) * 0.6);
  out.lerp(COL.city, zoneWeight(x, z, Z.city, 6) * 0.5);
  // rock & snow by height / slope
  const rock = clamp(smoothstep(0.55, 1.1, slope) + smoothstep(9, 18, h), 0, 1);
  if (rock > 0) out.lerp(_t.copy(COL.rock).lerp(COL.rockB, n), rock);
  if (h > 26) out.lerp(COL.snow, smoothstep(26, 36, h));
  // sand at river banks
  if (h < 0.2) out.lerp(COL.sand, smoothstep(0.2, -0.8, h));
  // roads
  const rd = roadDist(x, z);
  if (rd < 4.2) out.lerp(COL.road, (1 - smoothstep(2.2, 4.2, rd)) * 0.9);
  return out;
}
const _t = new THREE.Color();

export class Terrain {
  constructor() {
    this.heights = new Float32Array((SEG + 1) * (SEG + 1));
    for (let iz = 0; iz <= SEG; iz++)
      for (let ix = 0; ix <= SEG; ix++) {
        const x = -WORLD_HALF + (ix / SEG) * SIZE, z = -WORLD_HALF + (iz / SEG) * SIZE;
        this.heights[iz * (SEG + 1) + ix] = rawHeight(x, z);
      }
    this.mesh = this._buildMesh();
  }
  _buildMesh() {
    const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const A = new Float32Array(pos.count * 4), B = new Float32Array(pos.count * 4);
    for (let i = 0; i < pos.count; i++) {
      const ix = i % (SEG + 1), iz = Math.floor(i / (SEG + 1));
      const h = this.heights[iz * (SEG + 1) + ix];
      pos.setY(i, h);
      const x = pos.getX(i), z = pos.getZ(i);
      const hx = this._h(ix + 1, iz) - this._h(ix - 1, iz), hz = this._h(ix, iz + 1) - this._h(ix, iz - 1);
      const slope = Math.hypot(hx, hz) / (2 * SIZE / SEG);
      const w = splatWeights(x, z, h, slope);
      A.set([w.grass, w.forest, w.dirt, w.rock], i * 4);
      B.set([w.sand, w.snow, w.cobble, w.ash], i * 4);
    }
    geo.setAttribute('splatA', new THREE.BufferAttribute(A, 4));
    geo.setAttribute('splatB', new THREE.BufferAttribute(B, 4));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, terrainMaterial());
    mesh.receiveShadow = true;
    mesh.name = 'terrain';
    return mesh;
  }
  _h(ix, iz) {
    ix = clamp(ix, 0, SEG); iz = clamp(iz, 0, SEG);
    return this.heights[iz * (SEG + 1) + ix];
  }
  // Exact height matching the rendered triangles
  getHeight(x, z) {
    if (x > DUNGEON_X - 300) return 0;
    const fx = ((x + WORLD_HALF) / SIZE) * SEG, fz = ((z + WORLD_HALF) / SIZE) * SEG;
    const ix = clamp(Math.floor(fx), 0, SEG - 1), iz = clamp(Math.floor(fz), 0, SEG - 1);
    const tx = clamp(fx - ix, 0, 1), tz = clamp(fz - iz, 0, 1);
    const a = this._h(ix, iz), b = this._h(ix + 1, iz), c = this._h(ix, iz + 1), d = this._h(ix + 1, iz + 1);
    // PlaneGeometry splits each quad (a,c,b) / (c,d,b)
    if (tx + tz <= 1) return a + (b - a) * tx + (c - a) * tz;
    return d + (c - d) * (1 - tx) + (b - d) * (1 - tz);
  }
  // Top-down colour image for minimap / world map
  makeMapCanvas(res = 256) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = res;
    const ctx = cv.getContext('2d');
    const img = ctx.createImageData(res, res);
    const col = new THREE.Color();
    for (let py = 0; py < res; py++)
      for (let px = 0; px < res; px++) {
        const x = -WORLD_HALF + (px / res) * SIZE, z = -WORLD_HALF + (py / res) * SIZE;
        const h = this.getHeight(x, z);
        const s = Math.abs(this.getHeight(x + 2, z) - h) + Math.abs(this.getHeight(x, z + 2) - h);
        colorAt(x, z, h, s / 2, col);
        if (h < -0.6) col.set('#3a78c9');
        const shade = clamp(1 + (this.getHeight(x - 2, z - 2) - h) * -0.08, 0.7, 1.25);
        const o = (py * res + px) * 4;
        img.data[o] = Math.min(255, col.r * 255 * shade);
        img.data[o + 1] = Math.min(255, col.g * 255 * shade);
        img.data[o + 2] = Math.min(255, col.b * 255 * shade);
        img.data[o + 3] = 255;
      }
    ctx.putImageData(img, 0, 0);
    return cv;
  }
}
export const TERRAIN_SIZE = SIZE;

// Texture blend weights for the PBR splat shader
export function splatWeights(x, z, h, slope) {
  const n = fbm(x * 0.05, z * 0.05, 2);
  const w = { grass: 1, forest: 0, dirt: 0, rock: 0, sand: 0, snow: 0, cobble: 0, ash: 0 };
  w.forest = clamp(zoneWeight(x, z, Z.forest) * 1.2 + (n - 0.55) * 1.5, 0, 1) * 1.2;
  w.grass = Math.max(0.05, 1 - w.forest * 0.9);
  const ash = zoneWeight(x, z, Z.ruins);
  w.dirt = ash * 0.9 + zoneWeight(x, z, Z.hollow, 8) + zoneWeight(x, z, Z.gate, 12) * 0.8 + clamp((n - 0.72) * 3, 0, 0.6);
  w.ash = ash * 0.6;
  w.rock = clamp(smoothstep(0.5, 1.0, slope) + smoothstep(10, 20, h), 0, 1) * 3;
  w.sand = h < 0.25 ? smoothstep(0.25, -0.7, h) * 3 : 0;
  w.snow = clamp(Math.max(zoneWeight(x, z, Z.frost, 40), smoothstep(85, 125, z) * 0.6 * smoothstep(20, -60, x)) + smoothstep(24, 34, h), 0, 1);
  const rd = roadDist(x, z);
  const city = 1 - smoothstep(60, 64, Math.hypot(x, z));
  const road = 1 - smoothstep(2.4, 4.4, rd);
  w.cobble = Math.max(city, road * smoothstep(110, 60, Math.hypot(x, z))) * 4 + (1 - smoothstep(20, 23, Math.hypot(x, z + 88))) * 4 + (1 - smoothstep(24, 27, Math.hypot(x + 82, z + 72))) * 4;
  w.dirt += road * 3 * (1 - city);
  if (w.snow > 0) { w.grass *= 1 - w.snow; w.forest *= 1 - w.snow; }
  if (w.cobble > 0) { const k = clamp(w.cobble, 0, 1); for (const key of ['grass', 'forest', 'dirt', 'ash']) w[key] *= 1 - k; }
  return w;
}
