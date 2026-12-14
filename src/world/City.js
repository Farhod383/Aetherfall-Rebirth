import * as THREE from 'three';
import { placeProp, makeProp } from './place.js';
import { pbr } from '../assets/Materials.js';
import { CITY_R, INTERIOR_X } from '../data/world.js';
import { mulberry32 } from '../core/utils.js';
import { buildFountain, buildLantern, buildPlanter, buildPlazaFloor } from './Plaza.js';

// Nurobod — the capital. Districts: central plaza, adventurers' guild,
// market, blacksmith quarter, tavern, inn, player-guild hall, residences.
export function buildCity(w) {
  const R = CITY_R;
  const stone = pbr('stonewall', { triplanar: 0.3 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x2a2a2e, roughness: 0.45, metalness: 0.8 });

  // ---- city walls with four gates and towers ----
  const gateAngles = [0, Math.PI / 2, Math.PI, Math.PI * 1.5];
  const segLen = 6;
  const n = Math.floor((2 * Math.PI * R) / segLen);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    if (gateAngles.some((g) => Math.abs(Math.atan2(Math.sin(a - g), Math.cos(a - g))) < 0.13)) continue;
    const x = Math.cos(a) * R, z = Math.sin(a) * R;
    placeProp(w, 'WallBricks', x, z, { rot: -a + Math.PI / 2, y: w.getHeight(x, z) - 0.2 });
    w.collision.addCircle(x, z, 3.1);
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    placeProp(w, 'SmallSquareTowerBricks', Math.cos(a) * R, Math.sin(a) * R, { rot: -a, collide: true });
  }
  for (const g of gateAngles) for (const s of [-1, 1]) {
    const a = g + s * 0.17;
    const x = Math.cos(a) * R, z = Math.sin(a) * R;
    placeProp(w, 'LargeSquareTowerBricks', x, z, { rot: -g, collide: true });
    const b = placeProp(w, 'Banner', Math.cos(a) * (R - 3.5), Math.sin(a) * (R - 3.5), { rot: -g - Math.PI / 2, dy: 4.5 });
  }

  // ---- central plaza: patterned floor, carved fountain, planters, benches ----
  buildPlazaFloor(w, 0, 0, 17);
  buildFountain(w, 0, 0);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    if (i % 2) placeProp(w, 'Bench_1', Math.cos(a) * 11.2, Math.sin(a) * 11.2, { rot: -a - Math.PI / 2, collide: true });
    else buildPlanter(w, Math.cos(a) * 12.4, Math.sin(a) * 12.4, i % 4 ? 'flowers' : 'tree', -a + Math.PI / 2);
  }
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4; buildLantern(w, Math.cos(a) * 9.2, Math.sin(a) * 9.2, -a + Math.PI, true); }

  // ---- Adventurers' Guild HQ (north) ----
  placeProp(w, 'rts_TownCenter_SecondAge_Level3', -14, -44, { rot: 0, collide: true });
  placeProp(w, 'Bell_Tower', 16, -32, { rot: Math.PI, collide: true });
  // ---- player-guild hall (north-east) ----
  w.guildHall = placeProp(w, 'rts_Temple_SecondAge_Level3', 34, -34, { rot: -Math.PI / 4, collide: true });
  w.guildBanners = [];
  for (const [x, z] of [[26, -26], [42, -42], [24, -36], [36, -24]]) w.guildBanners.push(placeProp(w, 'Banner', x, z, { rot: -Math.PI / 4, dy: 1, dynamic: true }));

  // ---- market (east) ----
  placeProp(w, 'rts_Market_SecondAge_Level3', 42, -16, { rot: Math.PI / 2, collide: true });
  const stalls = [[24, -10, 0], [30, -10, 0], [36, -10, 0], [24, 10, Math.PI], [30, 10, Math.PI], [36, 10, Math.PI], [44, 10, Math.PI]];
  stalls.forEach(([x, z, r], i) => placeProp(w, i % 2 ? 'MarketStand_2' : 'MarketStand_1', x, z, { rot: r, collide: true }));
  for (const [x, z] of [[20, -14], [40, 14], [46, 6], [27, 14]]) placeProp(w, 'Crate', x, z, { collide: true });
  for (const [x, z] of [[21, -13], [47, 8], [26, 15]]) placeProp(w, 'Barrel', x, z, { collide: true });
  placeProp(w, 'Cart', 48, -4, { rot: 0.4, collide: true });

  // ---- blacksmith quarter (south-east) ----
  placeProp(w, 'Blacksmith', 33, 34, { rot: -Math.PI / 2, collide: true });
  placeProp(w, 'Cauldron', 25, 34, { collide: true });
  placeProp(w, 'Bonfire_Lit', 27, 28, { collide: true });
  w.addLamp(27, 28, 2, 0xff7a2a, 30, 14).userData.base = 30;
  const forgeLight = new THREE.PointLight(0xff7a2a, 14, 12, 2); forgeLight.position.set(27, 2, 28); w.root.add(forgeLight);
  w.animated.push({ update: (t) => { forgeLight.intensity = 12 + Math.sin(t * 13) * 2 + Math.sin(t * 7.3) * 2; } });
  for (const [x, z] of [[38, 26], [39, 27.5], [22, 38]]) placeProp(w, 'Barrel', x, z, { collide: true });
  placeProp(w, 'Sawmill', 44, 44, { rot: -2.3, collide: true });

  // ---- tavern (west) & inn (north-west) with real interiors ----
  placeProp(w, 'Inn', -38, -4, { rot: Math.PI / 2, collide: true, collidePad: 0.9 });
  sign(w, -30.5, -4, 'OLTIN QADAH', 'tavernasi');
  w.interactables.push({ x: -30, z: -4, r: 3.5, label: 'Tavernaga kirish', action: () => w.game.teleport(INTERIOR_X, 10, 'indoor') });
  placeProp(w, 'House_2', -32, -32, { rot: Math.PI / 4, collide: true, scale: 1.25 });
  sign(w, -25, -25, 'OSUDA TUN', 'mehmonxonasi');
  w.interactables.push({ x: -25, z: -25, r: 3.5, label: 'Mehmonxonaga kirish', action: () => w.game.teleport(INTERIOR_X, 92, 'indoor') });

  // ---- residences ----
  const rnd = mulberry32(11);
  const houseSpots = [[-20, 30], [-32, 22], [-42, 16], [-12, 44], [-26, 42], [-40, 32], [12, 46], [-48, -18], [-46, 4], [10, -50], [-32, -46], [50, -20], [46, 24], [18, 22], [-16, 20]];
  houseSpots.forEach(([x, z], i) => {
    if (Math.hypot(x, z) > R - 7) return;
    const id = ['House_1', 'House_3', 'House_4', 'House_1', 'House_2'][i % 5];
    const rot = Math.atan2(-x, -z) + (rnd() - 0.5) * 0.3; // face the plaza
    placeProp(w, id, x, z, { rot, collide: true, scale: 0.95 + rnd() * 0.2 });
  });
  placeProp(w, 'Well', -12, 12, { collide: true });
  placeProp(w, 'Gazebo', 14, 18, { collide: true });
  placeProp(w, 'Stable', -50, -30, { rot: Math.PI / 2, collide: true });
  for (const [x, z] of [[-46, -26], [-47, -24]]) placeProp(w, 'Hay', x, z, { collide: true });

  // ---- street lamps (glow and light up at night) ----
  const glassMat = w.nightGlow(0xffc070, 1.2);
  const lampSpots = [];
  for (const g of gateAngles) for (const r of [14, 30, 46]) for (const s of [-1, 1]) {
    lampSpots.push([Math.cos(g) * r + Math.cos(g + Math.PI / 2) * 5.5 * s, Math.sin(g) * r + Math.sin(g + Math.PI / 2) * 5.5 * s]);
  }
  lampSpots.forEach(([x, z], i) => {
    // arm points toward the street centre line
    const g = Math.atan2(z, x);
    const side = Math.sign(Math.sin(Math.atan2(z, x) - Math.round(g / (Math.PI / 2)) * (Math.PI / 2))) || 1;
    buildLantern(w, x, z, -(Math.round(g / (Math.PI / 2)) * (Math.PI / 2)) + (side > 0 ? -Math.PI / 2 : Math.PI / 2), i % 3 === 0);
  });
}

// wooden sign with painted text
function sign(w, x, z, big, small) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 160;
  const c = cv.getContext('2d');
  c.fillStyle = '#4a2f1a'; c.fillRect(0, 0, 512, 160);
  c.strokeStyle = '#c9a227'; c.lineWidth = 10; c.strokeRect(6, 6, 500, 148);
  c.fillStyle = '#f2d06b'; c.font = 'bold 64px Georgia'; c.textAlign = 'center'; c.fillText(big, 256, 82);
  c.font = 'italic 36px Georgia'; c.fillStyle = '#e8d8b0'; c.fillText(small, 256, 132);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
  const g = new THREE.Group();
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.15, 3.4, 0.15), new THREE.MeshStandardMaterial({ color: 0x3a2614 }));
  post.position.y = 1.7; post.castShadow = true;
  m.position.set(0, 2.9, 0.1);
  const back = m.clone(); back.rotation.y = Math.PI; back.position.z = -0.02;
  g.add(post, m, back);
  g.position.set(x, w.getHeight(x, z), z);
  g.rotation.y = Math.atan2(-x, -z);
  w.root.add(g);
}
