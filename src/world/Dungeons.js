import * as THREE from 'three';
import { placeProp, makeProp } from './place.js';
import { pbr } from '../assets/Materials.js';
import { DUNGEON_X } from '../data/world.js';
import { generateEquipment, makeMaterial, makeConsumable } from '../data/items.js';
import { chance, randInt } from '../core/utils.js';
import { bus } from '../core/EventBus.js';

// Two instanced dungeons living far from the overworld:
//  1) Tubsizlik qa'ri (Abyssal Depths)      — Nyxara
//  2) Unutilgan katakombalar (Crypt)          — traps, secret room, mini-boss, Bone Lord
export function buildDungeons(w) {
  w.chests = [];
  w.traps = [];
  const wallMat = pbr('mossystone', { triplanar: 0.25 });
  const darkWall = pbr('stonewall', { triplanar: 0.25 });
  const floorMat = pbr('cobble', { repeat: 1 });
  const X = DUNGEON_X;

  // generic room builder: axis-aligned walls with door gaps
  const wall = (x1, z1, x2, z2, h = 8, mat = wallMat) => {
    const minX = Math.min(x1, x2) - 0.6, maxX = Math.max(x1, x2) + 0.6, minZ = Math.min(z1, z2) - 0.6, maxZ = Math.max(z1, z2) + 0.6;
    const m = new THREE.Mesh(new THREE.BoxGeometry(maxX - minX, h, maxZ - minZ), mat);
    m.position.set(X + (minX + maxX) / 2, h / 2, (minZ + maxZ) / 2);
    m.castShadow = m.receiveShadow = true;
    w.root.add(m);
    return { mesh: m, col: w.collision.addBox(X + minX, minZ, X + maxX, maxZ) };
  };
  const floor = (z0, z1, width, mat = floorMat) => {
    const geo = new THREE.PlaneGeometry(width, Math.abs(z1 - z0));
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * width / 4, uv.getY(i) * Math.abs(z1 - z0) / 4);
    const f = new THREE.Mesh(geo, mat.clone());
    for (const t of [f.material.map, f.material.normalMap, f.material.roughnessMap]) if (t) t.repeat.set(1, 1);
    f.rotation.x = -Math.PI / 2; f.position.set(X, 0.01, (z0 + z1) / 2); f.receiveShadow = true;
    w.root.add(f);
  };
  const rooms = (list, corridor, mat) => list.forEach((r, i) => {
    const hw = r.w / 2;
    floor(r.z0, r.z1, r.w); if (i < list.length - 1) floor(r.z1, list[i + 1].z0, corridor * 2 + 1);
    if (r.gapW) { wall(-hw, r.z0, -hw, r.gapW[0], 8, mat); wall(-hw, r.gapW[1], -hw, r.z1, 8, mat); } else wall(-hw, r.z0, -hw, r.z1, 8, mat);
    wall(hw, r.z0, hw, r.z1, 8, mat);
    const dir = Math.sign(r.z1 - r.z0);
    if (i === 0) wall(-hw, r.z0, hw, r.z0, 8, mat); else { wall(-hw, r.z0, -corridor, r.z0, 8, mat); wall(corridor, r.z0, hw, r.z0, 8, mat); }
    if (i === list.length - 1) wall(-hw, r.z1, hw, r.z1, 8, mat);
    else {
      wall(-hw, r.z1, -corridor, r.z1, 8, mat); wall(corridor, r.z1, hw, r.z1, 8, mat);
      const nx = list[i + 1];
      wall(-corridor, r.z1, -corridor, nx.z0, 8, mat); wall(corridor, r.z1, corridor, nx.z0, 8, mat);
    }
    // columns & torches
    for (const s of [-1, 1]) for (let k = 0; k < 2; k++) {
      const pz = r.z0 + (r.z1 - r.z0) * (0.3 + k * 0.4);
      if (r.w > 20) placeProp(w, k ? 'd_Column' : 'd_Column_Broken', X + s * (hw - 4), pz, { y: 0, collide: true, scale: 1.2 });
      const t = makeProp('d_Torch_wall'); t.position.set(X + s * (hw - 0.7), 2.4, pz); t.rotation.y = s > 0 ? Math.PI : 0; w.root.add(t);
    }
    void dir;
  });

  // ================= 1) Abyssal Depths =================
  const abyss = [{ z0: 10, z1: -20, w: 16 }, { z0: -26, z1: -56, w: 26 }, { z0: -62, z1: -90, w: 26 }, { z0: -96, z1: -146, w: 46 }];
  rooms(abyss, 4, darkWall);
  const bz = -121;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const c = placeProp(w, 'rpg_Crystal3', X + Math.cos(a) * 18, bz + Math.sin(a) * 18, { y: 1.5, scale: 1.6, dynamic: true });
    c.traverse((m) => { if (m.isMesh) m.material = new THREE.MeshStandardMaterial({ color: 0x9d4edd, emissive: 0x7b2cbf, emissiveIntensity: 1.2, roughness: 0.2 }); });
    w.animated.push({ update: (t) => { c.position.y = 1.5 + Math.sin(t * 1.5 + i) * 0.5; c.rotation.y = t + i; } });
  }
  const rune = new THREE.Mesh(new THREE.RingGeometry(9, 9.6, 64), new THREE.MeshStandardMaterial({ color: 0xc77dff, emissive: 0xc77dff, emissiveIntensity: 1.5 }));
  rune.rotation.x = -Math.PI / 2; rune.position.set(X, 0.05, bz); rune.userData.dynamic = true; w.root.add(rune);
  w.animated.push({ update: (t) => { rune.rotation.z = t * 0.2; } });
  [[0, -5, 0xff8a2a], [0, -41, 0xff8a2a], [0, -76, 0x9d4edd], [0, -121, 0xb36bff]].forEach(([lx, lz, c]) => { const l = new THREE.PointLight(c, 45, 34, 1.8); l.position.set(X + lx, 6, lz); w.root.add(l); });
  portal(w, X, 7, 'Yer yuzasiga qaytish', () => w.game.teleport(-150, -132, false));
  portal(w, X, -140, 'Yer yuzasiga qaytish', () => w.game.teleport(-150, -132, false), () => w.game.flags.nyxaraDefeated);
  addChest(w, X + 8, -138, 'epic', () => w.game.flags.nyxaraDefeated, 20);
  addChest(w, X - 10, -50, 'rare', null, 16);

  // ================= 2) Forgotten Crypt =================
  const Z = 240;
  const crypt = [{ z0: Z, z1: Z + 18, w: 18 }, { z0: Z + 22, z1: Z + 52, w: 30, gapW: [Z + 33, Z + 39] }, { z0: Z + 60, z1: Z + 90, w: 26 }, { z0: Z + 98, z1: Z + 118, w: 30 }, { z0: Z + 125, z1: Z + 165, w: 44 }];
  rooms(crypt, 3, wallMat);
  // secret treasure room (west of hall A) behind a cracked wall
  const sx0 = -27, sx1 = -15;
  { const f = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), floorMat); f.rotation.x = -Math.PI / 2; f.position.set(X - 21, 0.01, Z + 36); w.root.add(f); }
  wall(sx0, Z + 30, sx1, Z + 30); wall(sx0, Z + 42, sx1, Z + 42); wall(sx0, Z + 30, sx0, Z + 42);
  const secret = wall(-15.1, Z + 33, -15.1, Z + 39, 8, darkWall); // overlaps the hall wall: the "crack"
  secret.mesh.material = darkWall.clone(); secret.mesh.material.color = new THREE.Color(0.75, 0.7, 0.65);
  // hall A west wall has a gap where the secret wall sits
  w.interactables.push({
    x: X - 14, z: Z + 36, r: 3.2, label: 'Devordagi g\'alati yoriqni tekshirish', cond: () => !secret.opened,
    action: () => {
      secret.opened = true; secret.mesh.visible = false; secret.col.disabled = true;
      w.game.ui.banner('YASHIRIN XONA!', 'Devor qulab tushdi...'); w.game.audio.play('explode');
      w.game.particles.emit(new THREE.Vector3(X - 15, 2, Z + 36), { count: 60, color: 0x8a7a6a, speed: 7, life: 1 });
    },
  });
  addChest(w, X - 24, Z + 36, 'epic', () => secret.opened, 30, true);
  placeProp(w, 'd1_Coin_Pile', X - 20, Z + 33, { y: 0 }); placeProp(w, 'rpg_Gold_Ingots', X - 22, Z + 39, { y: 0 });
  // spike traps in corridors and halls
  for (const [tx, tz] of [[0, Z + 19.5], [0, Z + 55], [0, Z + 57], [0, Z + 94], [-8, Z + 70], [8, Z + 80], [0, Z + 121], [-10, Z + 108], [10, Z + 104]]) addTrap(w, X + tx, tz);
  // decorations
  for (const [dx, dz, id, r] of [[-12, Z + 26, 'd1_Cobweb', 0], [12, Z + 48, 'd1_Cobweb', Math.PI], [-10, Z + 64, 'd_Bones', 0.4], [9, Z + 86, 'd_Bones', 2], [0, Z + 140, 'd1_Pedestal', 0], [-18, Z + 150, 'd_Bones', 1], [16, Z + 132, 'd1_Cobweb', 2], [-13, Z + 112, 'd1_Table_Big', 0]]) placeProp(w, id, X + dx, dz, { y: 0, rot: r, collide: id !== 'd1_Cobweb' && id !== 'd_Bones' });
  for (const [dx, dz] of [[-14.4, Z + 70], [14.4, Z + 70], [-21.6, Z + 140], [21.6, Z + 140]]) { const b = makeProp('d1_Banner_wall'); b.position.set(X + dx, 6, dz); b.rotation.y = dx < 0 ? Math.PI / 2 : -Math.PI / 2; w.root.add(b); }
  [[0, Z + 8, 0xff8a2a], [0, Z + 37, 0xff8a2a], [0, Z + 75, 0x8affc8], [0, Z + 108, 0xff8a2a], [0, Z + 145, 0x3affa8]].forEach(([lx, lz, c]) => { const l = new THREE.PointLight(c, 45, 34, 1.8); l.position.set(X + lx, 6, lz); w.root.add(l); });
  portal(w, X, Z + 2, 'Yer yuzasiga qaytish', () => w.game.teleport(-100, 92, false));
  portal(w, X, Z + 162, 'Yer yuzasiga qaytish', () => w.game.teleport(-100, 92, false), () => w.game.flags.bone_lordDefeated);
  addChest(w, X + 8, Z + 86, 'rare', () => w.game.flags.crypt_guardDefeated, 14);
  addChest(w, X - 10, Z + 160, 'legendary_try', () => w.game.flags.bone_lordDefeated, 20);
}

function portal(w, x, z, label, action, cond) {
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.25, 8, 32), new THREE.MeshStandardMaterial({ color: 0x7fe0ff, emissive: 0x3ab0ff, emissiveIntensity: 2 }));
  ring.position.set(x, 2.6, z); ring.userData.dynamic = true;
  const fill = new THREE.Mesh(new THREE.CircleGeometry(2.1, 24), new THREE.MeshBasicMaterial({ color: 0x7fe0ff, transparent: true, opacity: 0.35, side: THREE.DoubleSide }));
  fill.position.copy(ring.position); fill.userData.dynamic = true;
  w.root.add(ring, fill);
  w.animated.push({ update: (t) => { const on = !cond || cond(); ring.visible = fill.visible = on; ring.rotation.z = t * 1.5; } });
  w.interactables.push({ x, z, r: 3.5, label, action, cond });
}

// Lootable chests: E to open; refill after `refill` minutes
function addChest(w, x, z, rarity, cond, refillMin = 15, hidden = false) {
  const closed = makeProp('rpg_Chest_Closed'), open = makeProp('rpg_Chest_Open');
  const g = new THREE.Group(); g.add(closed, open); open.visible = false;
  g.position.set(x, 0, z); g.rotation.y = Math.atan2(-(x - Math.round(x / 1000) * 1000), 1) * 0.3;
  g.userData.dynamic = true;
  w.root.add(g);
  w.collision.addCircle(x, z, 0.8);
  const ch = { x, z, opened: false, until: 0 };
  w.chests.push(ch);
  w.interactables.push({
    x, z, r: 2.6, label: hidden ? 'Yashirin xazinani ochish' : 'Xazina sandig\'ini ochish', cond: () => (!cond || cond()) && !ch.opened,
    action: () => {
      const game = w.game, p = game.player;
      ch.opened = true; closed.visible = false; open.visible = true;
      game.audio.play('levelup');
      game.particles.emit(new THREE.Vector3(x, 1, z), { count: 40, color: 0xffd76b, speed: 5, life: 1 });
      const r = rarity === 'legendary_try' ? (chance(0.25) ? 'legendary' : 'epic') : rarity;
      const at = new THREE.Vector3(x, 0, z);
      game.loot.drop(generateEquipment(p.level, { rarity: r, classId: p.classId }), at, 0);
      game.loot.drop(makeMaterial(chance(0.5) ? 'spirit_essence' : 'arcane_dust', randInt(1, 3)), at, 1);
      game.loot.drop(makeConsumable('hp_potion', 2), at, 2);
      const gold = 60 * p.level * (r === 'epic' ? 2 : r === 'legendary' ? 4 : 1);
      game.inventory.addGold(gold);
      game.ui.damageNumber(x, 2, z, `+${gold}g`, 'gold');
      game.guild?.addRep(10);
      bus.emit('chestOpened');
      setTimeout(() => { ch.opened = false; closed.visible = true; open.visible = false; }, refillMin * 60000);
    },
  });
}

// Pressure spike trap: cycles up/down, hurts anyone standing on it while raised
function addTrap(w, x, z) {
  const base = makeProp('d1_Trap_empty'); base.position.set(x, 0.02, z); w.root.add(base);
  const spikes = makeProp('d1_Spikes', { scale: 0.95 }); spikes.position.set(x, -1.2, z); spikes.userData.dynamic = true; w.root.add(spikes);
  const trap = { x, z, t: Math.random() * 3, up: false };
  w.traps.push(trap);
  w.animated.push({ update: (time, dt) => {
    trap.t += dt;
    const ph = trap.t % 3.2;
    const target = ph > 2.0 ? 0 : -1.2;
    spikes.position.y += (target - spikes.position.y) * Math.min(1, dt * 18);
    const upNow = ph > 2.05 && ph < 3.1;
    if (upNow && !trap.up) {
      w.game.audio.play('block');
      for (const a of (w.game.player ? w.game.actors() : [])) {
        if (a.dead) continue;
        if (Math.abs(a.pos.x - x) < 1.1 && Math.abs(a.pos.z - z) < 1.1) a.takeDamage(Math.round((a.stats?.maxHp || a.maxHp || 200) * 0.18), new THREE.Vector3(x, 0, z), { trap: true });
      }
    }
    trap.up = upNow;
  } });
}
