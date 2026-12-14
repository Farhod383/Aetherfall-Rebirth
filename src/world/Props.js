import * as THREE from 'three';
import { pbrMat } from '../core/pbr.js';

// Shared low-poly materials (cached so we don't create hundreds)
const matCache = new Map();
export function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  let m = matCache.get(key);
  if (!m) {
    const { basic, ...rest } = opts;
    m = basic ? new THREE.MeshBasicMaterial({ color, ...rest })
      : pbrMat({ color, flatShading: true, ...rest });
    matCache.set(key, m);
  }
  return m;
}
export function glow(color, intensity = 1.5) {
  return mat(color, { emissive: color, emissiveIntensity: intensity });
}

export function box(w, h, d, color, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof color === 'object' ? color : mat(color));
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
export function cyl(rt, rb, h, color, seg = 8, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), typeof color === 'object' ? color : mat(color));
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
export function cone(r, h, color, seg = 8, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), typeof color === 'object' ? color : mat(color));
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

const WALLS = ['#fff4e0', '#f6ead2', '#fbe9dc', '#eef3ff', '#f7e6c4'];
const ROOFS = ['#e0523f', '#3f7fe0', '#4fb06a', '#9a5fd0', '#f08a3a', '#2fb8c8'];
// A medieval house. Returns group; footprint w x d
export function house(w, d, h, seed = 0) {
  const g = new THREE.Group();
  const wall = WALLS[seed % WALLS.length], roof = ROOFS[(seed * 7) % ROOFS.length];
  g.add(box(w, h, d, wall, 0, h / 2, 0));
  // timber frame beams
  const beam = mat('#5a3d24');
  g.add(box(w + 0.1, 0.25, d + 0.1, beam, 0, h * 0.5, 0));
  g.add(box(w + 0.1, 0.3, d + 0.1, beam, 0, h, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(box(0.3, h, 0.3, beam, sx * w / 2, h / 2, sz * d / 2));
  // roof (4-sided pyramid stretched)
  const r = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.78, h * 0.9, 4), mat(roof));
  r.rotation.y = Math.PI / 4;
  r.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d));
  r.position.y = h + h * 0.45;
  r.castShadow = true;
  g.add(r);
  // door & windows
  g.add(box(1.2, 2, 0.15, '#4a2f1a', 0, 1, d / 2 + 0.05));
  const win = glow('#ffcf6b', 0.6);
  for (const sx of [-1, 1]) g.add(box(0.8, 0.8, 0.12, win, sx * w * 0.3, h * 0.68, d / 2 + 0.05));
  if (seed % 3 === 0) g.add(box(0.7, 2.2, 0.7, '#6d6d6d', w * 0.3, h + h * 0.6, -d * 0.2)); // chimney
  return g;
}

export function lampPost() {
  const g = new THREE.Group();
  g.add(cyl(0.08, 0.12, 3.2, '#2d2d2d', 6, 0, 1.6, 0));
  g.add(box(0.5, 0.5, 0.5, glow('#ffd27a', 1.4), 0, 3.35, 0));
  g.add(cone(0.45, 0.4, '#2d2d2d', 4, 0, 3.8, 0));
  return g;
}

export function tower(r, h, roofColor = '#9c3b2e') {
  const g = new THREE.Group();
  g.add(cyl(r, r * 1.1, h, '#b9ad98', 10, 0, h / 2, 0));
  g.add(cyl(r * 1.15, r * 1.15, 0.8, '#a89c86', 10, 0, h + 0.4, 0));
  g.add(cone(r * 1.35, r * 2.2, roofColor, 10, 0, h + 0.8 + r * 1.1, 0));
  return g;
}

export function banner(color) {
  const g = new THREE.Group();
  g.add(cyl(0.06, 0.06, 5, '#3a2a1a', 5, 0, 2.5, 0));
  const flag = box(1.4, 2.2, 0.06, mat(color, { side: THREE.DoubleSide }), 0.72, 3.8, 0);
  g.add(flag);
  g.userData.flag = flag;
  return g;
}

export function column(h = 6, broken = false) {
  const g = new THREE.Group();
  g.add(box(1.4, 0.5, 1.4, '#9a9284', 0, 0.25, 0));
  const hh = broken ? h * (0.35 + Math.random() * 0.4) : h;
  g.add(cyl(0.5, 0.55, hh, '#aaa294', 8, 0, 0.5 + hh / 2, 0));
  if (!broken) g.add(box(1.3, 0.45, 1.3, '#9a9284', 0, h + 0.7, 0));
  return g;
}

export function stall(canopy) {
  const g = new THREE.Group();
  g.add(box(3, 1, 1.6, '#7a5230', 0, 0.5, 0));
  for (const sx of [-1.4, 1.4]) for (const sz of [-0.7, 0.7]) g.add(cyl(0.07, 0.07, 2.6, '#5a3d24', 5, sx, 1.3, sz));
  const c = box(3.4, 0.15, 2.2, canopy, 0, 2.65, 0);
  c.rotation.x = 0.12;
  g.add(c);
  // goods
  const goods = ['#d94c3b', '#f2c14e', '#6fb04a', '#5b8def'];
  for (let i = 0; i < 4; i++) g.add(box(0.45, 0.35, 0.45, goods[i], -1 + i * 0.66, 1.18, 0));
  return g;
}

export function crystal(color, size = 1) {
  const m = new THREE.Mesh(new THREE.OctahedronGeometry(size, 0), mat(color, { emissive: color, emissiveIntensity: 0.8, transparent: true, opacity: 0.9 }));
  m.scale.y = 1.8;
  m.castShadow = true;
  return m;
}

export function torch() {
  const g = new THREE.Group();
  g.add(cyl(0.08, 0.1, 1.6, '#3a2a1a', 5, 0, 0.8, 0));
  const f = cone(0.22, 0.6, glow('#ff8a2a', 2), 6, 0, 1.85, 0);
  f.castShadow = false;
  g.add(f);
  g.userData.flame = f;
  return g;
}

export function makeLabelSprite(text, sub, color = '#ffe9a8') {
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 128;
  const ctx = cv.getContext('2d');
  ctx.font = 'bold 44px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(0,0,0,0.85)';
  ctx.strokeText(text, 256, 56); ctx.fillStyle = color; ctx.fillText(text, 256, 56);
  if (sub) {
    ctx.font = 'italic 30px Georgia, serif';
    ctx.strokeText('<' + sub + '>', 256, 102); ctx.fillStyle = '#cfd8dc'; ctx.fillText('<' + sub + '>', 256, 102);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true }));
  s.scale.set(2.8, 0.7, 1);
  return s;
}
export function makeIconSprite(ch, color) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const ctx = cv.getContext('2d');
  ctx.font = 'bold 110px Georgia, serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 10; ctx.strokeStyle = '#000';
  ctx.strokeText(ch, 64, 68); ctx.fillStyle = color; ctx.fillText(ch, 64, 68);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true }));
  s.scale.set(1.1, 1.1, 1);
  return s;
}

// Procedural cobblestone texture for plazas
export function cobbleTexture(base = '#8d8778') {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#5e594f'; ctx.fillRect(0, 0, 256, 256);
  const c = new THREE.Color(base);
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < 8; x++) {
      const off = (y % 2) * 16;
      const v = 0.85 + Math.random() * 0.3;
      ctx.fillStyle = `rgb(${c.r * 255 * v | 0},${c.g * 255 * v | 0},${c.b * 255 * v | 0})`;
      const px = x * 32 + off + 2, py = y * 32 + 2;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(px, py, 28, 28, 6) : ctx.rect(px, py, 28, 28);
      ctx.fill();
      if (px + 32 > 256) { ctx.beginPath(); ctx.rect(px - 256, py, 28, 28); ctx.fill(); }
    }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
