import { buildObelisk } from './Plaza.js';
import { windUniform } from './Trees.js';
import * as THREE from 'three';
import { Terrain } from './Terrain.js';
import { Collision } from './Collision.js';
import { Environment } from './Environment.js';
import { buildCity } from './City.js';
import { buildOutlands } from './Outlands.js';
import { buildNature } from './Nature.js';
import { buildDungeons } from './Dungeons.js';
import { buildInteriors } from './Interiors.js';
import { batchStatic } from './StaticBatcher.js';
import { Assets } from '../assets/AssetManager.js';
import { WORLD_HALF, WATER_LEVEL, ZONES, DUNGEON_X, INTERIOR_X, WAYPOINTS } from '../data/world.js';
import { placeProp } from './place.js';

export class World {
  constructor(game) {
    this.game = game;
    this.scene = game.scene;
    this.collision = new Collision();
    this.interactables = [];
    this.animated = [];
    this.nightLights = [];
    this.nightMats = [];
    this.seats = [];      // {x,z,yaw,y,kind:'chair'|'bed', taken}
    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.inDungeon = false;
    this.indoor = false;

    this._lights();
    this.terrain = new Terrain();
    this.terrain.mesh.userData.noBatch = true;
    this.root.add(this.terrain.mesh);
    this._water();
    this.env = new Environment(this);
    buildCity(this);
    buildOutlands(this);
    buildDungeons(this);
    buildInteriors(this);
    this._waypoints();
    // every free chair can be sat on
    for (const seat of this.seats) if (seat.kind === 'chair') this.interactables.push({ x: seat.x, z: seat.z, r: 1.4, label: 'O\'tirish', cond: () => !seat.taken, action: () => this.game.player.sitAt(seat) });
    this.natureGroup = buildNature(this); // instanced, chunked (not batched)
    this.batchInfo = batchStatic(this.root);
    this._lightPool();
    this.mapCanvas = this.terrain.makeMapCanvas(256);
  }

  getHeight(x, z) {
    if (x > DUNGEON_X - 300) return 0; // dungeons & interiors have flat floors at y=0
    let h = this.terrain.getHeight(x, z);
    if (Math.abs(x) < 2.6 && Math.abs(z - 78) < 10) h = Math.max(h, 0.55); // bridge deck
    if (x > 20 && x < 52 && z > 68 && z < 79) h = Math.max(h, 0.45);      // port pier
    return h;
  }
  zoneAt(x, z) {
    let best = null, bd = 1e9;
    for (const zn of ZONES) {
      const d = Math.hypot(x - zn.x, z - zn.z);
      if (d < zn.r && d < bd) { bd = d; best = zn; }
    }
    return best || { id: 'wilds', name: 'Yovvoyi yerlar', color: '#cfd8dc' };
  }

  _lights() {
    const s = this.scene;
    this.hemi = new THREE.HemisphereLight(0xd8efff, 0x5a6a4a, 0.9);
    s.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff4e0, 3);
    this.sun.castShadow = true;
    const sc = this.sun.shadow.camera;
    sc.left = -42; sc.right = 42; sc.top = 42; sc.bottom = -42; sc.near = 1; sc.far = 320;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.05;
    s.add(this.sun); s.add(this.sun.target);
    this.sunOffset = new THREE.Vector3(60, 90, 40);
    this.fogDungeon = new THREE.Color('#0d0618');
    this.fogIndoor = new THREE.Color('#1a120a');
    s.fog = new THREE.Fog(new THREE.Color(0.72, 0.8, 0.9), 70, 330);
    s.background = null;
  }
  setViewDistance() { /* handled by Environment each frame */ }

  _water() {
    const geo = new THREE.PlaneGeometry(WORLD_HALF * 2, WORLD_HALF * 2, 1, 1);
    geo.rotateX(-Math.PI / 2);
    const nor = Assets.texture('water', 'nor');
    if (nor) nor.repeat.set(60, 60);
    this.waterMat = new THREE.MeshStandardMaterial({ color: 0x1d5a78, roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.86, normalMap: nor || null, normalScale: new THREE.Vector2(0.6, 0.6), envMapIntensity: 1.6 });
    this.water = new THREE.Mesh(geo, this.waterMat);
    this.water.position.y = WATER_LEVEL;
    this.water.receiveShadow = true;
    this.water.userData.noBatch = true;
    this.root.add(this.water);
  }
  addLamp(x, z, y, color = 0xffc070, base = 18, dist = 16) {
    const l = new THREE.PointLight(color, 0, dist, 2);
    l.position.set(x, y, z);
    l.userData.base = base;
    this.root.add(l);
    this.nightLights.push(l);
    return l;
  }
  // a glowing material that brightens at night
  nightGlow(color, base = 1.6) {
    const m = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: base, roughness: 0.4 });
    m.userData.baseEI = base;
    this.nightMats.push(m);
    return m;
  }

  _waypoints() {
    for (const wp of WAYPOINTS) {
      buildObelisk(this, wp.x, wp.z);
      this.collision.addCircle(wp.x, wp.z, 1.5);
      this.interactables.push({ x: wp.x, z: wp.z, r: 3.5, label: `Teleport toshi: ${wp.name}`, action: () => this.game.ui.panels.open('map', { travel: true }) });
    }
  }

  setDungeonMode(on) { this.inDungeon = on; this._applyIndoor(); }
  _applyIndoor() {
    const s = this.scene;
    if (this.inDungeon) { s.fog.color.copy(this.fogDungeon); s.fog.near = 15; s.fog.far = 95; s.background = this.fogDungeon.clone(); }
    else if (this.indoor) { s.fog.color.copy(this.fogIndoor); s.fog.near = 25; s.fog.far = 120; s.background = this.fogIndoor.clone(); }
    else s.background = null;
  }

  // Forward rendering pays for every point light on every pixel, so the
  // scene keeps a fixed pool of 8 real lights that follow the nearest of the
  // (many) light sources placed in the world. The count never changes, so no
  // shader recompiles happen while moving around.
  _lightPool() {
    this.root.updateMatrixWorld(true);
    this.lightSources = [];
    const found = [];
    this.root.traverse((o) => { if (o.isPointLight) found.push(o); });
    for (const l of found) {
      const wp = new THREE.Vector3(); l.getWorldPosition(wp);
      l.removeFromParent();
      this.lightSources.push({ l, pos: wp });
    }
    this.pool = [];
    for (let i = 0; i < 8; i++) { const pl = new THREE.PointLight(0xffffff, 0, 10, 2); this.scene.add(pl); this.pool.push(pl); }
  }
  _updateLightPool(cam) {
    const src = this.lightSources;
    for (const s of src) s.d = (s.pos.x - cam.x) ** 2 + (s.pos.z - cam.z) ** 2 + (s.l.intensity > 0 ? 0 : 1e12);
    src.sort((a, b) => a.d - b.d);
    for (let i = 0; i < this.pool.length; i++) {
      const pl = this.pool[i], s = src[i];
      if (!s || s.d > 120 * 120) { pl.intensity = 0; continue; }
      pl.position.copy(s.pos); pl.color.copy(s.l.color); pl.distance = s.l.distance; pl.decay = s.l.decay;
      // fade lights in/out at the edge of the pool radius
      const fade = Math.min(1, Math.max(0, (120 - Math.sqrt(s.d)) / 30));
      pl.intensity = s.l.intensity * fade;
    }
  }

  update(dt, t, focus) {
    windUniform.value = t;
    for (const a of this.animated) a.update(t, dt);
    if (this.pool) this._updateLightPool(this.game.camera.position);
    const indoorNow = focus.x > INTERIOR_X - 300;
    const dunNow = focus.x > DUNGEON_X - 300 && !indoorNow;
    if (indoorNow !== this.indoor || dunNow !== this.inDungeon) { this.indoor = indoorNow; this.inDungeon = dunNow; this._applyIndoor(); }
    this.env.update(dt, focus, this.indoor || this.inDungeon);
    this.sun.position.copy(focus).add(this.sunOffset);
    this.sun.target.position.copy(focus);
    if (this.waterMat.normalMap) { this.waterMat.normalMap.offset.x = t * 0.004; this.waterMat.normalMap.offset.y = t * 0.0025; }
    if (this.natureGroup) {
      const vd = this.game.settings.viewDistance + 40;
      const out = !this.inDungeon && !this.indoor;
      for (const ch of this.natureGroup.children) {
        const d = Math.hypot(ch.userData.cx - focus.x, ch.userData.cz - focus.z);
        ch.visible = out && d < vd;
        if (ch.userData.near) { const isNear = d < 72; ch.userData.near.visible = isNear; ch.userData.far.visible = !isNear; }
        if (ch.userData.detail) ch.userData.detail.visible = ch.visible && d < 110 && this.game.settings.grass !== false;
      }
    }
  }
}
export { placeProp };
