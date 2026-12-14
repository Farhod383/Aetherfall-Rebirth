import * as THREE from 'three';
import { placeProp, makeProp } from './place.js';
import { pbr } from '../assets/Materials.js';
import { mulberry32, distToSegment } from '../core/utils.js';
import { DUNGEON_X, ROADS } from '../data/world.js';

const nearRoad = (x, z, r) => ROADS.some((rd) => { for (let i = 0; i < rd.length - 2; i += 2) if (distToSegment(x, z, rd[i], rd[i + 1], rd[i + 2], rd[i + 3]) < r) return true; return false; });

export function buildOutlands(w) {
  const stone = pbr('stonewall', { triplanar: 0.3 });
  const planks = pbr('planks', { triplanar: 0.6 });

  // ---- training arena ----
  {
    const cx = 0, cz = -88;
    const n = 22;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      if (Math.abs(a - Math.PI / 2) < 0.3) continue; // opening toward the city
      placeProp(w, 'WallBricks', cx + Math.cos(a) * 21, cz + Math.sin(a) * 21, { rot: -a + Math.PI / 2 });
      w.collision.addCircle(cx + Math.cos(a) * 21, cz + Math.sin(a) * 21, 3);
    }
    for (const [x, z] of [[-12, -100], [12, -100], [-16, -84], [16, -84]]) placeProp(w, 'TargetWithArrows', cx + x, z, { rot: Math.atan2(-x, -(z - cz)), collide: true });
    for (const a of [0, Math.PI, -Math.PI / 2]) placeProp(w, 'Banner', cx + Math.cos(a) * 19, cz + Math.sin(a) * 19, { rot: -a + Math.PI / 2, dy: 3 });
  }

  // ---- Glory Coliseum (PvP) ----
  {
    const cx = -82, cz = -72, R = 25;
    w.coliseum = { x: cx, z: cz, r: R - 3 };
    const n = 26;
    const entry = Math.atan2(-44 - cz, -44 - cx); // toward the city road
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      if (Math.abs(Math.atan2(Math.sin(a - entry), Math.cos(a - entry))) < 0.2) continue;
      placeProp(w, 'TallWallBricks', cx + Math.cos(a) * R, cz + Math.sin(a) * R, { rot: -a + Math.PI / 2 });
      w.collision.addCircle(cx + Math.cos(a) * R, cz + Math.sin(a) * R, 3.2);
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      placeProp(w, 'LargeTower', cx + Math.cos(a) * (R + 2), cz + Math.sin(a) * (R + 2), { collide: true });
    }
    // tiered stands (stone steps) just outside the wall
    for (let t = 0; t < 3; t++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(R + 4 + t * 2.4, 1.2, 4, 48), stone);
      ring.rotation.x = Math.PI / 2; ring.position.set(cx, 1.4 + t * 2.2, cz); ring.scale.z = 1.6; ring.receiveShadow = ring.castShadow = true;
      w.root.add(ring);
    }
    const emblem = new THREE.Mesh(new THREE.RingGeometry(6, 6.6, 48), new THREE.MeshStandardMaterial({ color: 0xc9a227, metalness: 0.8, roughness: 0.3 }));
    emblem.rotation.x = -Math.PI / 2; emblem.position.set(cx, w.getHeight(cx, cz) + 0.05, cz);
    w.root.add(emblem);
    for (const s of [-1, 1]) placeProp(w, 'Banner', cx + Math.cos(entry + s * 0.3) * (R + 1), cz + Math.sin(entry + s * 0.3) * (R + 1), { rot: -entry - Math.PI / 2, dy: 5 });
  }

  // ---- river port ----
  {
    placeProp(w, 'rts_Port_SecondAge_Level3', 42, 62, { rot: Math.PI, collide: true });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(32, 0.4, 9), planks);
    deck.position.set(36, 0.25, 73.5); deck.receiveShadow = deck.castShadow = true;
    w.root.add(deck);
    for (let i = 0; i < 9; i++) for (const z of [69.3, 77.7]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 3, 8), planks); p.position.set(21 + i * 3.8, -0.6, z); p.castShadow = true; w.root.add(p); }
    for (const [x, z] of [[26, 70], [27.5, 70.5], [44, 71], [45, 72.2], [50, 70]]) placeProp(w, 'Crate', x, z, { y: 0.45, collide: true });
    for (const [x, z] of [[30, 70.5], [48, 75]]) placeProp(w, 'Barrel', x, z, { y: 0.45, collide: true });
    // simple moored boats
    for (const [x, z, r] of [[30, 80, 0.1], [44, 81, -0.15]]) {
      const b = new THREE.Group();
      const hull = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.2, 8, 12, 1, true, 0, Math.PI), planks);
      hull.rotation.z = Math.PI / 2; hull.rotation.y = Math.PI / 2; hull.scale.set(1, 1, 0.8);
      hull.material = planks; hull.castShadow = true;
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 6, 8), planks); mast.position.y = 3;
      const sail = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.4), new THREE.MeshStandardMaterial({ color: 0xe8e0cc, side: THREE.DoubleSide, roughness: 0.9 }));
      sail.position.set(0, 3.6, 0.3);
      b.add(hull, mast, sail);
      b.position.set(x, -0.4, z); b.rotation.y = r;
      b.userData.dynamic = true;
      w.root.add(b);
      w.animated.push({ update: (t) => { b.position.y = -0.4 + Math.sin(t * 1.2 + x) * 0.08; b.rotation.z = Math.sin(t * 0.9 + x) * 0.03; } });
    }
  }

  // ---- Tegirmonqishloq village ----
  {
    const vx = 150, vz = 62;
    placeProp(w, 'Mill', vx + 10, vz - 8, { rot: -0.6, collide: true });
    placeProp(w, 'rts_Windmill_SecondAge', vx - 14, vz - 10, { rot: 0.4, collide: true });
    placeProp(w, 'House_3', vx - 6, vz + 10, { rot: Math.PI, collide: true });
    placeProp(w, 'House_4', vx + 8, vz + 12, { rot: Math.PI + 0.4, collide: true });
    placeProp(w, 'House_1', vx - 18, vz + 4, { rot: Math.PI / 2, collide: true });
    placeProp(w, 'Stable', vx + 18, vz + 2, { rot: -Math.PI / 2, collide: true });
    placeProp(w, 'Well', vx, vz, { collide: true });
    placeProp(w, 'Cart', vx + 4, vz - 4, { rot: 1, collide: true });
    for (let i = 0; i < 10; i++) placeProp(w, 'Fence', vx - 20 + i * 2.1, vz + 22, { rot: 0, collide: true });
    for (const [x, z] of [[vx + 14, vz + 8], [vx + 15, vz + 9.5], [vx - 10, vz - 2]]) placeProp(w, 'Hay', x, z, { collide: true });
  }

  // ---- wooden bridge over the river ----
  {
    const g = new THREE.Group();
    const deck = new THREE.Mesh(new THREE.BoxGeometry(5, 0.35, 20), planks); deck.position.y = 0.38; g.add(deck);
    for (const sx of [-2.4, 2.4]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 20), planks); rail.position.set(sx, 1.5, 0); g.add(rail);
      for (let i = 0; i <= 5; i++) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.6, 0.25), planks); p.position.set(sx, 0.8, -10 + i * 4); g.add(p); }
    }
    g.traverse((m) => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; } });
    g.position.set(0, 0, 78);
    w.root.add(g);
    for (let i = 0; i <= 10; i++) { w.collision.addCircle(-2.9, 68 + i * 2, 0.4); w.collision.addCircle(2.9, 68 + i * 2, 0.4); }
  }

  // ---- Ashen ruins ----
  {
    const rnd = mulberry32(13);
    for (let i = 0; i < 30; i++) {
      const x = -120 + (rnd() - 0.5) * 100, z = 25 + (rnd() - 0.5) * 90;
      if (nearRoad(x, z, 5)) continue;
      placeProp(w, rnd() < 0.55 ? 'd_Column_Broken' : 'd_Column', x, z, { rot: rnd() * 6, collide: true, scale: 1.3, dy: -0.2 });
    }
    for (let i = 0; i < 12; i++) {
      const x = -120 + (rnd() - 0.5) * 90, z = 25 + (rnd() - 0.5) * 80;
      if (nearRoad(x, z, 6)) continue;
      const len = 3 + Math.floor(rnd() * 3), r = rnd() * Math.PI;
      for (let k = 0; k < len; k++) {
        if (rnd() < 0.25) continue;
        placeProp(w, 'WallBricks', x + Math.cos(r) * k * 6, z - Math.sin(r) * k * 6, { rot: r, dy: -rnd() * 2.5, collide: true });
      }
    }
    for (const [x, z] of [[-100, 10], [-140, 40], [-160, 55], [-115, -10]]) {
      placeProp(w, 'd_Candelabrum_tall', x, z, { collide: true, scale: 1.4 });
      w.addLamp(x, z, 2.5, 0xb04cff, 12, 12).userData.base = 12;
    }
    placeProp(w, 'd1_Statue_Horse', -128, 28, { rot: 0.5, collide: true });
  }

  // ---- Titan's Hollow: ring of broken towers ----
  {
    const cx = 95, cz = 152;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      if (Math.abs(a - Math.PI * 1.25) < 0.3) continue;
      placeProp(w, i % 2 ? 'd_Column' : 'd_Column_Broken', cx + Math.cos(a) * 24, cz + Math.sin(a) * 24, { scale: 2.4, rot: a, collide: true });
    }
    placeProp(w, 'd_Bones', cx + 6, cz - 4, { scale: 2 });
    placeProp(w, 'd_Bones', cx - 8, cz + 6, { scale: 2, rot: 2 });
  }

  // ---- Frostpeak crystals ----
  {
    const rnd = mulberry32(55);
    for (let i = 0; i < 26; i++) {
      const x = -40 + (rnd() - 0.5) * 110, z = 150 + (rnd() - 0.5) * 70;
      if (nearRoad(x, z, 4) || Math.abs(x) > 215 || z > 215) continue;
      const c = placeProp(w, rnd() < 0.5 ? 'rpg_Crystal1' : 'rpg_Crystal3', x, z, { scale: 1 + rnd() * 1.4, rot: rnd() * 6, collide: true });
      c.traverse((m) => { if (m.isMesh) { m.material = new THREE.MeshStandardMaterial({ color: 0xbff4ff, emissive: 0x3ab0ff, emissiveIntensity: 0.5, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.85 }); } });
    }
  }

  // ---- Abyssal Gate (dungeon 1 entrance) ----
  {
    const x = -158, z = -143, y = w.getHeight(x, z);
    const g = new THREE.Group();
    for (const s of [-1, 1]) { const c = makeProp('d_Column', { scale: 2 }); c.position.x = s * 4.5; g.add(c); }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(12, 1.6, 2.4), stone); lintel.position.y = 10; g.add(lintel);
    const portalMat = new THREE.MeshBasicMaterial({ color: 0x9d4edd, transparent: true, opacity: 0.75, side: THREE.DoubleSide });
    const portal = new THREE.Mesh(new THREE.CircleGeometry(3.4, 32), portalMat); portal.position.set(0, 4.8, 0); portal.scale.y = 1.35; portal.userData.dynamic = true;
    const swirl = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.25, 8, 40), new THREE.MeshStandardMaterial({ color: 0xe0aaff, emissive: 0xb04cff, emissiveIntensity: 2 }));
    swirl.position.copy(portal.position); swirl.scale.y = 1.35; swirl.userData.dynamic = true;
    g.add(portal, swirl);
    g.position.set(x, y, z); g.rotation.y = Math.PI / 4;
    w.root.add(g);
    w.collision.addCircle(x + Math.cos(Math.PI / 4) * 4.5, z - Math.sin(Math.PI / 4) * 4.5, 2);
    w.collision.addCircle(x - Math.cos(Math.PI / 4) * 4.5, z + Math.sin(Math.PI / 4) * 4.5, 2);
    const pl = new THREE.PointLight(0xb48cff, 25, 20, 2); pl.position.set(x + 2, y + 4, z + 2); w.root.add(pl);
    w.animated.push({ update: (t) => { swirl.rotation.z = t * 2; portalMat.opacity = 0.6 + Math.sin(t * 3) * 0.15; } });
    w.interactables.push({ x: x + 2, z: z + 2, r: 4.5, label: 'Tubsizlik qa\'riga kirish (Dungeon, Lv 15+)', action: () => w.game.enterDungeon(DUNGEON_X, -6) });
  }

  // ---- Crypt entrance (dungeon 2) south of the ruins ----
  {
    const x = -104, z = 98, y = w.getHeight(x, z);
    const g = new THREE.Group();
    const arch = makeProp('d1_Arch', { scale: 1.6 }); g.add(arch);
    const dark = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 5), new THREE.MeshBasicMaterial({ color: 0x050505 }));
    dark.position.set(0, 2.5, -0.1); g.add(dark);
    for (const s of [-1, 1]) { const t = makeProp('d_Torch_wall'); t.position.set(s * 3.8, 3, 0.6); g.add(t); }
    g.position.set(x, y, z); g.rotation.y = Math.PI * 0.8;
    w.root.add(g);
    w.addLamp(x, z, 3.5, 0xff8a2a, 18, 12).userData.base = 18;
    w.interactables.push({ x, z, r: 4.5, label: 'Unutilgan katakombalarga tushish (Dungeon, Lv 9+)', action: () => w.game.enterDungeon(DUNGEON_X, 248, 0) });
  }
}
