import * as THREE from 'three';
import { placeProp, makeProp } from './place.js';
import { pbr } from '../assets/Materials.js';
import { Assets } from '../assets/AssetManager.js';
import { INTERIOR_X } from '../data/world.js';

// Explorable interiors: "Oltin Qadah" tavern and "Osuda Tun" inn with
// lockable bedrooms, beds you can sleep in and storage chests.
export function buildInteriors(w) {
  w.doors = [];
  const X = INTERIOR_X;
  const floorMat = pbr('woodfloor', { repeat: 1 });
  const plankWall = pbr('planks', { triplanar: 0.45 });
  const stoneWall = pbr('stonewall', { triplanar: 0.3 });
  const plaster = pbr('plaster', { triplanar: 0.3 });

  const floor = (cx, cz, sx, sz) => {
    const geo = new THREE.PlaneGeometry(sx, sz);
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * sx / 3, uv.getY(i) * sz / 3);
    const f = new THREE.Mesh(geo, floorMat); f.rotation.x = -Math.PI / 2; f.position.set(cx, 0.02, cz); f.receiveShadow = true; w.root.add(f);
  };
  const wallSeg = (x1, z1, x2, z2, mat = plankWall, h = 6) => {
    const minX = Math.min(x1, x2) - 0.25, maxX = Math.max(x1, x2) + 0.25, minZ = Math.min(z1, z2) - 0.25, maxZ = Math.max(z1, z2) + 0.25;
    const m = new THREE.Mesh(new THREE.BoxGeometry(maxX - minX, h, maxZ - minZ), mat);
    m.position.set((minX + maxX) / 2, h / 2, (minZ + maxZ) / 2); m.castShadow = m.receiveShadow = true; w.root.add(m);
    return w.collision.addBox(minX, minZ, maxX, maxZ);
  };
  const beam = (x, z, len, rot = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(len, 0.4, 0.4), plankWall); b.position.set(x, 5.8, z); b.rotation.y = rot; b.castShadow = true; w.root.add(b); };
  const warm = (x, z, y = 4.6, i = 26, d = 18) => { const l = new THREE.PointLight(0xffb060, i, d, 1.8); l.position.set(x, y, z); w.root.add(l); return l; };
  const seat = (x, z, yaw, zone) => { w.seats.push({ x, z, yaw, kind: 'chair', zone, taken: null }); };

  // ====================== TAVERN ======================
  {
    const cx = X, cz = 0, hw = 16, hd = 12;
    floor(cx, cz, hw * 2, hd * 2);
    wallSeg(cx - hw, cz - hd, cx + hw, cz - hd, stoneWall);
    wallSeg(cx - hw, cz - hd, cx - hw, cz + hd, stoneWall);
    wallSeg(cx + hw, cz - hd, cx + hw, cz + hd, stoneWall);
    wallSeg(cx - hw, cz + hd, cx - 2.2, cz + hd, plankWall); wallSeg(cx + 2.2, cz + hd, cx + hw, cz + hd, plankWall);
    for (let i = -3; i <= 3; i++) beam(cx + i * 4.6, cz, hd * 2, Math.PI / 2);
    // bar counter
    const bar = new THREE.Mesh(new THREE.BoxGeometry(14, 1.2, 1.4), plankWall); bar.position.set(cx + 4, 0.6, cz - 7.5); bar.castShadow = bar.receiveShadow = true; w.root.add(bar);
    const top = new THREE.Mesh(new THREE.BoxGeometry(14.4, 0.12, 1.7), new THREE.MeshStandardMaterial({ color: 0x5a3418, roughness: 0.35 })); top.position.set(cx + 4, 1.25, cz - 7.5); w.root.add(top);
    w.collision.addBox(cx - 3.2, cz - 8.3, cx + 11.2, cz - 6.7);
    placeProp(w, 'in_Shelf_Large', cx + 4, cz - 11.3, { y: 0, collide: false });
    for (let i = 0; i < 6; i++) { const m = Assets.clone('weapon:mug'); if (m) { m.root.position.set(cx - 1 + i * 2, 1.45, cz - 7.4); m.root.scale.setScalar(0.5); w.root.add(m.root); } }
    for (let i = 0; i < 5; i++) placeProp(w, 'Barrel', cx + 13.5, cz - 10 + i * 1.4, { y: 0, collide: true });
    // fireplace on the west wall
    placeProp(w, 'in_Fireplace', cx - 15.2, cz - 2, { y: 0, rot: Math.PI / 2, collide: true });
    const fire = warm(cx - 13.8, cz - 2, 1.2, 30, 14);
    w.animated.push({ update: (t) => { fire.intensity = 24 + Math.sin(t * 11) * 4 + Math.sin(t * 7.1) * 3; } });
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.1, 8), new THREE.MeshStandardMaterial({ color: 0xff8a2a, emissive: 0xff6a1a, emissiveIntensity: 3 }));
    flame.position.set(cx - 14.4, 0.7, cz - 2); flame.userData.dynamic = true; w.root.add(flame);
    w.animated.push({ update: (t) => { flame.scale.y = 1 + Math.sin(t * 10) * 0.2; } });
    // tables with chairs
    const tables = [[-8, 3], [-1, 6], [6, 3], [-8, -3], [9, 7]];
    for (const [tx, tz] of tables) {
      placeProp(w, 'in_Table_RoundSmall', cx + tx, cz + tz, { y: 0, collide: true, collidePad: 0.7 });
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2;
        const sx = cx + tx + Math.cos(a) * 1.6, sz = cz + tz + Math.sin(a) * 1.6;
        const yaw = Math.atan2(cx + tx - sx, cz + tz - sz);
        placeProp(w, 'in_Chair_1', sx, sz, { y: 0, rot: yaw });
        seat(sx, sz, yaw, 'tavern');
      }
      const m = Assets.clone('weapon:mug'); if (m) { m.root.position.set(cx + tx + 0.3, 0.9, cz + tz); m.root.scale.setScalar(0.5); w.root.add(m.root); }
      placeProp(w, 'in_Plate_1', cx + tx - 0.3, cz + tz + 0.2, { y: 0.86 });
    }
    // chandeliers
    for (const [lx, lz] of [[-6, 0], [6, 0]]) { const c = makeProp('in_Light_Chandelier'); c.position.set(cx + lx, 5.6, cz + lz); w.root.add(c); warm(cx + lx, cz + lz, 4.6, 30, 22); }
    // notice boards
    board(w, cx + 15.7, cz + 3, -Math.PI / 2, 'QUEST DOSKASI', ['Kunlik vazifalar', 'Mukofotli ovlar', 'Gildiya topshiriqlari']);
    board(w, cx + 15.7, cz - 3, -Math.PI / 2, 'GILDIYAGA YOLLASH', ['Sarguzashtchilar', 'jamoa izlamoqda!', '— Gildiya ustasi']);
    w.interactables.push({ x: cx + 14.5, z: cz + 3, r: 2.6, label: 'Topshiriqlar doskasi (hamma uchun)', action: () => w.game.ui.panels.open('missions') });
    w.interactables.push({ x: cx + 14.5, z: cz - 3, r: 2.6, label: 'Yollash doskasi (hamroh yollash)', action: () => w.game.ui.panels.open('recruit') });
    w.interactables.push({ x: cx, z: cz + 10.5, r: 2.6, label: 'Tashqariga chiqish', action: () => w.game.teleport(-28, -4, false) });
    w.tavern = { x: cx, z: cz, bartender: { x: cx + 4, z: cz - 9.6 } };
  }

  // ====================== INN ======================
  {
    const cx = X, base = 80;
    // lobby z 84..100
    floor(cx, base + 12, 22, 16);
    wallSeg(cx - 11, base + 4, cx - 11, base + 20, plaster); wallSeg(cx + 11, base + 4, cx + 11, base + 20, plaster);
    wallSeg(cx - 11, base + 20, cx - 2, base + 20, plaster); wallSeg(cx + 2, base + 20, cx + 11, base + 20, plaster);
    wallSeg(cx - 11, base + 4, cx - 2.5, base + 4, plaster); wallSeg(cx + 2.5, base + 4, cx + 11, base + 4, plaster);
    const desk = new THREE.Mesh(new THREE.BoxGeometry(6, 1.2, 1.2), plankWall); desk.position.set(cx + 6, 0.6, base + 9); desk.castShadow = true; w.root.add(desk);
    w.collision.addBox(cx + 3, base + 8.4, cx + 9, base + 9.6);
    placeProp(w, 'in_Carpet_1', cx, base + 13, { y: 0.03, rot: Math.PI / 2 });
    placeProp(w, 'in_Houseplant_1', cx - 9.5, base + 18.5, { y: 0, collide: true });
    placeProp(w, 'in_Bookshelf', cx - 10.4, base + 10, { y: 0, rot: Math.PI / 2, collide: true });
    warm(cx, base + 12, 4.6, 26, 20);
    w.interactables.push({ x: cx, z: base + 19, r: 2.6, label: 'Tashqariga chiqish', action: () => w.game.teleport(-23, -23, false) });
    w.inn = { innkeeper: { x: cx + 6, z: base + 7.8 } };
    // corridor z 56..84, rooms either side
    floor(cx, base - 10, 5, 28);
    wallSeg(cx - 2.5, base - 24, cx + 2.5, base - 24, plaster);
    const rooms = [[-1, base - 17], [-1, base - 3], [1, base - 17], [1, base - 3]];
    rooms.forEach(([side, rz], i) => {
      const x0 = side < 0 ? cx - 14 : cx + 2.5, x1 = side < 0 ? cx - 2.5 : cx + 14;
      const rx = (x0 + x1) / 2;
      floor(rx, rz, 11.5, 14);
      wallSeg(x0, rz - 7, x1, rz - 7, plaster); wallSeg(x0, rz + 7, x1, rz + 7, plaster);
      const outer = side < 0 ? x0 : x1, inner = side < 0 ? x1 : x0;
      wallSeg(outer, rz - 7, outer, rz + 7, plaster);
      wallSeg(inner, rz - 7, inner, rz - 1.3, plaster); wallSeg(inner, rz + 1.3, inner, rz + 7, plaster);
      // door that swings open
      const door = makeProp('in_Door_1');
      const pivot = new THREE.Group(); pivot.position.set(inner, 0, rz - 1.25); pivot.add(door); door.position.set(0, 0, 0); door.rotation.y = side < 0 ? -Math.PI / 2 : Math.PI / 2;
      door.position.z = side < 0 ? 0 : 0;
      pivot.userData.dynamic = true;
      w.root.add(pivot);
      const col = w.collision.addBox(inner - 0.2, rz - 1.3, inner + 0.2, rz + 1.3);
      const d = { open: false, pivot, col, target: 0, num: i + 1 };
      w.doors.push(d);
      w.animated.push({ update: (t, dt) => { pivot.rotation.y += (d.target - pivot.rotation.y) * Math.min(1, dt * 8); } });
      w.interactables.push({ x: inner + (side < 0 ? 1 : -1), z: rz, r: 2.2, label: () => (d.open ? `${d.num}-xona eshigini yopish` : `${d.num}-xona eshigini ochish`), action: () => { d.open = !d.open; d.target = d.open ? (side < 0 ? -1.6 : 1.6) : 0; d.col.disabled = d.open; w.game.audio.play('open'); } });
      // furniture
      const bedX = side < 0 ? x0 + 3 : x1 - 3;
      placeProp(w, i % 2 ? 'in_Bed_King' : 'in_Bed_Single', bedX, rz - 2.5, { y: 0, rot: 0, collide: true, collidePad: 0.75 });
      w.seats.push({ x: bedX, z: rz - 2.6, yaw: Math.PI, kind: 'bed', zone: 'inn', taken: null, y: 0.9 });
      w.interactables.push({ x: bedX, z: rz + 0.4, r: 2.2, label: 'To\'shakda uxlash (dam olish)', action: () => w.game.player.sleepAt(bedX, rz - 2.2, Math.PI) });
      placeProp(w, 'in_NightStand_1', bedX + (side < 0 ? 2.2 : -2.2), rz - 5.6, { y: 0, collide: true });
      placeProp(w, 'in_Carpet_Round', rx, rz + 2, { y: 0.03 });
      placeProp(w, 'in_Light_Stand1', outer + (side < 0 ? 0.8 : -0.8), rz + 5.6, { y: 0, collide: true });
      const chestX = side < 0 ? x0 + 1.2 : x1 - 1.2;
      placeProp(w, 'rpg_Chest_Closed', chestX, rz + 3.6, { y: 0, rot: side < 0 ? Math.PI / 2 : -Math.PI / 2, collide: true });
      w.interactables.push({ x: chestX, z: rz + 3.6, r: 2, label: 'Xona sandig\'i (saqlash)', action: () => w.game.ui.panels.open('stash') });
      placeProp(w, 'in_Drawer_1', rx + (side < 0 ? 1.5 : -1.5), rz + 6.3, { y: 0, rot: Math.PI, collide: true });
      warm(rx, rz, 4.4, 14, 12);
    });
  }
}

function board(w, x, z, rot, title, lines) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 384;
  const c = cv.getContext('2d');
  c.fillStyle = '#6b4a2b'; c.fillRect(0, 0, 512, 384);
  c.strokeStyle = '#3a2614'; c.lineWidth = 16; c.strokeRect(8, 8, 496, 368);
  c.fillStyle = '#f2d06b'; c.font = 'bold 44px Georgia'; c.textAlign = 'center'; c.fillText(title, 256, 70);
  lines.forEach((l, i) => { c.fillStyle = '#efe4c8'; c.fillRect(70 + (i % 2) * 20, 105 + i * 85, 372, 70); c.fillStyle = '#3a2614'; c.font = '30px Georgia'; c.fillText(l, 256 + (i % 2) * 20, 150 + i * 85); });
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(3, 2.25), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }));
  m.position.set(x, 2.6, z); m.rotation.y = rot;
  w.root.add(m);
}
