import { simplified } from '../assets/lod.js';
import * as THREE from 'three';
import { Assets } from '../assets/AssetManager.js';
import { reskin } from '../assets/Materials.js';

// Per-model scale so packs with different unit sizes match a ~1.8 m hero.
export const PROP_SCALE = {
  House_1: 2.6, House_2: 2.6, House_3: 2.8, House_4: 2.8, Inn: 3.2, Blacksmith: 3, Bell_Tower: 3, MarketStand_1: 2.6, MarketStand_2: 2.6,
  Well: 2.2, Stable: 2.6, Mill: 3, Barrel: 5, Crate: 5, Cart: 3, Bench_1: 2.6, Bonfire_Lit: 3, Hay: 6, Fence: 2.6, Gazebo: 3, Bags: 4, Cauldron: 4, Sawmill: 2.6,
  WallBricks: 4, WallEntranceBricks: 4, TallWallBricks: 4, LargeSquareTowerBricks: 4, SmallSquareTowerBricks: 4.5, Banner: 3, Dummy: 1.7, Target: 2.6, TargetWithArrows: 2.6,
  Bridge: 4, PointyTower: 3.5, LargeTower: 4, Watchtower: 3, WatchTowerWRoof: 3,
  Rock_1: 4, Rock_2: 4, Rock_3: 4, Rock_Moss_1: 4, Rock_Moss_2: 4, Rock_Snow_1: 4, Rock_Snow_2: 4, TreeStump: 1.6, WoodLog: 1.4,
  Grass: 0.7, Grass_2: 0.7, Grass_Short: 0.9, Flowers: 0.8, Plant_1: 1, Plant_2: 1, Bush_1: 1.3, Bush_2: 1.3, BushBerries_1: 1.3,
  rts_Barracks_SecondAge_Level3: 6, rts_Dock_FirstAge: 6, rts_Market_SecondAge_Level3: 6, rts_Port_SecondAge_Level3: 5, rts_Temple_SecondAge_Level3: 5,
  rts_TownCenter_SecondAge_Level3: 9, rts_WatchTower_SecondAge_Level3: 6, rts_Windmill_SecondAge: 6,
  in_Bed_King: 0.62, in_Bed_Single: 0.62, in_Bookshelf: 0.6, in_Carpet_1: 0.9, in_Carpet_Round: 0.9, in_Chair_1: 0.6, in_Chair_2: 0.6, in_Curtains_Double: 0.6,
  in_Door_1: 0.62, in_Drawer_1: 0.6, in_Fireplace: 0.85, in_Houseplant_1: 0.9, in_Light_Chandelier: 1.2, in_Light_Stand1: 0.7, in_NightStand_1: 0.6,
  in_Plate_1: 0.6, in_Shelf_Large: 0.6, in_Stool: 0.6, in_Table_RoundLarge: 0.75, in_Table_RoundSmall: 0.75, in_Window_Small1: 1.4,
  rpg_Chest_Closed: 1.2, rpg_Chest_Open: 1.2, rpg_Chest_Ingots: 1.2, rpg_Crystal1: 2, rpg_Crystal3: 3, rpg_Skull: 0.6, rpg_Chalice: 0.4, rpg_Book1_Closed: 0.5,
  rpg_Gold_Ingots: 0.8, rpg_Coin: 0.4, rpg_Crown: 0.5, rpg_Potion1_Filled: 0.4, rpg_Potion2_Filled: 0.35,
  d_Column: 1, d_Column_Broken: 1, d_Bars: 1.2, d_Bones: 1, d_Candelabrum_tall: 1.1, d_Chest_gold: 1.1, d_Entrance: 1.4, d_ModularFloor: 2, d_ModularStoneWall: 2, d_Torch_wall: 1,
  d1_Arch: 1.2, d1_Banner_wall: 1.2, d1_Cobweb: 1.4, d1_Coin_Pile: 5, d1_Floor_Modular: 2, d1_Pedestal: 1, d1_Spikes: 1.1, d1_Statue_Horse: 0.7, d1_Sword_WallMount: 1,
  d1_Table_Big: 1, d1_Trap_empty: 1, d1_Trap_spikes: 1, d1_Wall_Modular: 2, d1_Woodfire: 1.4,
  w_Sword_Golden: 0.4, w_Claymore: 0.4, w_Shield_Heater: 0.5,
};
const TREE_SCALE = 3.2;
export const scaleOf = (id) => PROP_SCALE[id] ?? (/Tree|Willow|Birch|Pine/.test(id) ? TREE_SCALE : 1);

const reskinned = new Map();
// Returns a new Object3D of a manifest prop, re-textured with PBR materials.
export function makeProp(id, { scale = 1, textured = true } = {}) {
  const c = Assets.clone('prop:' + id);
  if (!c) { const g = new THREE.Group(); g.userData.missing = id; return g; }
  if (textured) reskin(c.root);
  const g = new THREE.Group();
  c.root.scale.multiplyScalar(scaleOf(id) * scale);
  g.add(c.root);
  return g;
}

// Place a prop in the world with optional collision derived from its bounds.
export function placeProp(world, id, x, z, o = {}) {
  const g = makeProp(id, o);
  const y = o.y ?? world.getHeight(x, z);
  g.position.set(x, y + (o.dy || 0), z);
  g.rotation.y = o.rot || 0;
  (o.parent || world.root).add(g);
  if (o.collide !== false && o.collide !== undefined) {
    g.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(g.children[0]);
    const size = box.getSize(new THREE.Vector3());
    const pad = o.collidePad ?? 0.85;
    const lx = size.x * pad, lz = size.z * pad;
    // local footprint (rotation already baked into box via world matrix) → use axis-aligned when rot≈k·90°
    const k = Math.round((o.rot || 0) / (Math.PI / 2));
    if (Math.abs((o.rot || 0) - k * Math.PI / 2) < 0.05) {
      const c = box.getCenter(new THREE.Vector3());
      world.collision.addBox(c.x - lx / 2, c.z - lz / 2, c.x + lx / 2, c.z + lz / 2);
    } else {
      // measure unrotated footprint
      const rot = g.rotation.y; g.rotation.y = 0; g.updateMatrixWorld(true);
      const b2 = new THREE.Box3().setFromObject(g.children[0]); const s2 = b2.getSize(new THREE.Vector3()); const c2 = b2.getCenter(new THREE.Vector3());
      g.rotation.y = rot; g.updateMatrixWorld(true);
      const off = new THREE.Vector3(c2.x - x, 0, c2.z - z).applyAxisAngle(new THREE.Vector3(0, 1, 0), rot);
      world.collision.addRotatedBox(x + off.x, z + off.z, s2.x * pad, s2.z * pad, rot);
    }
  }
  if (o.dynamic) g.userData.dynamic = true;
  return g;
}

// Instanced scatter of a GLB (all of its sub-meshes) — trees, rocks, grass.
export function instancedProp(id, transforms, { shadows = true, scale = 1, lod = 0 } = {}) {
  const c = Assets.clone('prop:' + id);
  if (!c || !transforms.length) return null;
  reskin(c.root);
  c.root.updateMatrixWorld(true);
  const base = new THREE.Matrix4().makeScale(scaleOf(id) * scale, scaleOf(id) * scale, scaleOf(id) * scale);
  const group = new THREE.Group();
  const m = new THREE.Matrix4();
  c.root.traverse((o) => {
    if (!o.isMesh) return;
    const local = new THREE.Matrix4().multiplyMatrices(base, o.matrixWorld);
    const im = new THREE.InstancedMesh(lod ? simplified(o.geometry, lod) : o.geometry, o.material, transforms.length);
    transforms.forEach((t, i) => { m.multiplyMatrices(t, local); im.setMatrixAt(i, m); });
    im.castShadow = shadows; im.receiveShadow = true;
    im.computeBoundingSphere();
    group.add(im);
  });
  return group;
}
