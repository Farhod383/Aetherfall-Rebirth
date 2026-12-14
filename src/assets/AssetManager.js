import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { HUMAN_PARTS, HUMAN_ANIMS, HUMAN_TEX } from './humans.js';
import { CHARACTERS, ANIM_LIBRARY, WEAPON_MODELS, MONSTERS, PROPS, TEXTURE_SETS, TEXTURE_URL, WATER_NORMALS, SKY_HDR, CUSTOM_DIR } from './manifest.js';

// Loads every model/texture listed in the manifest once, then hands out
// cheap clones. Also supports runtime replacement of character bodies with
// user-supplied GLB files (see setCustomBody).
class AssetManagerImpl {
  constructor() {
    this.gltf = new GLTFLoader();
    this.gltf.setMeshoptDecoder(MeshoptDecoder);
    this.tex = new THREE.TextureLoader();
    this.models = new Map();   // id -> gltf
    this.textures = new Map(); // key -> texture
    this.clips = [];           // shared humanoid animation library
    this.clipByName = new Map();
    this.humanClips = new Map(); // Universal Animation Library clips
    this.ready = false;
    this.anisotropy = 4;
    this.failed = [];
  }
  async _loadGLTF(id, url, optional = false) {
    try {
      const g = await this.gltf.loadAsync(url);
      g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      this.models.set(id, g);
      return g;
    } catch (e) {
      if (!optional) { console.warn('Asset failed:', url, e?.message); this.failed.push(url); }
      return null;
    }
  }
  _loadTex(key, url, srgb) {
    return this.tex.loadAsync(url).then((t) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = this.anisotropy;
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      this.textures.set(key, t);
    }).catch(() => this.failed.push(url));
  }
  async loadAll(onProgress = () => {}) {
    const jobs = [];
    const add = (p) => jobs.push(p);
    add(this.gltf.loadAsync(ANIM_LIBRARY).then((g) => { this.clips = g.animations; for (const c of g.animations) this.clipByName.set(c.name, c); }));
    for (const [id, c] of Object.entries(CHARACTERS)) add(this._loadGLTF('char:' + id, c.url));
    for (const [id, url] of Object.entries(WEAPON_MODELS)) add(this._loadGLTF('weapon:' + id, url));
    for (const [id, m] of Object.entries(MONSTERS)) add(this._loadGLTF('monster:' + id, m.url));
    for (const [id, url] of Object.entries(PROPS)) add(this._loadGLTF('prop:' + id, url));
    for (const set of Object.keys(TEXTURE_SETS)) {
      add(this._loadTex(set + ':diff', TEXTURE_URL(set, 'diff'), true));
      add(this._loadTex(set + ':nor', TEXTURE_URL(set, 'nor_gl'), false));
      add(this._loadTex(set + ':arm', TEXTURE_URL(set, 'arm'), false));
    }
    add(this._loadTex('water:nor', WATER_NORMALS, false));
    for (const [id, url] of Object.entries(HUMAN_PARTS)) add(this._loadGLTF('human:' + id, url));
    for (const url of HUMAN_ANIMS) add(this.gltf.loadAsync(url).then((g) => { for (const c of g.animations) this.humanClips.set(c.name, c); }).catch(() => this.failed.push(url)));
    for (const [id, url] of Object.entries(HUMAN_TEX)) add(this.tex.loadAsync(url).then((t) => { t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = this.anisotropy; this.textures.set('htex:' + id, t); }).catch(() => this.failed.push(url)));
    add(new RGBELoader().loadAsync(SKY_HDR).then((t) => { t.mapping = THREE.EquirectangularReflectionMapping; this.textures.set('sky:hdr', t); }).catch(() => this.failed.push(SKY_HDR)));
    // optional user override: public/assets/custom/player.glb
    add(fetch(CUSTOM_DIR + 'player.glb', { method: 'HEAD' }).then((r) => {
      const ct = r.headers.get('content-type') || '';
      if (r.ok && !ct.includes('html')) return this._loadGLTF('char:custom_file', CUSTOM_DIR + 'player.glb', true);
    }).catch(() => {}));
    add(this.restoreCustomBody());
    let done = 0;
    jobs.forEach((p) => p.finally(() => onProgress(++done / jobs.length)));
    await Promise.all(jobs.map((p) => p.catch(() => {})));
    if (this.models.has('char:custom_file')) CHARACTERS.custom_file = { url: CUSTOM_DIR + 'player.glb', name: 'Maxsus (fayl)', gender: 'male', parts: {} };
    this.ready = true;
  }
  // ---- access ----
  texture(set, kind = 'diff') { return this.textures.get(set + ':' + kind); }
  has(id) { return this.models.has(id); }
  hasCustomBody() { return this.models.has('char:custom'); }
  customBodies() { return ['custom', 'custom_file'].filter((b) => this.models.has('char:' + b)); }
  clip(name) { return this.clipByName.get(name); }
  humanClip(name) { return this.humanClips.get(name); }
  // deep clone with independent skeleton
  clone(id) {
    const g = this.models.get(id);
    if (!g) return null;
    const root = SkeletonUtils.clone(g.scene);
    return { root, animations: g.animations };
  }
  // Replace/add a character body from a user GLB (File/Blob). Persisted in IndexedDB.
  async setCustomBody(file) {
    const url = URL.createObjectURL(file);
    const g = await this.gltf.loadAsync(url);
    g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    this.models.set('char:custom', g);
    CHARACTERS.custom = { url, name: 'Maxsus GLB', gender: 'male', parts: {} };
    try { await idbPut('customBody', file); } catch { /* optional */ }
    return true;
  }
  async restoreCustomBody() {
    try { const f = await idbGet('customBody'); if (f) await this.setCustomBody(f); } catch { /* none */ }
  }
}

// --- tiny IndexedDB helper for persisting the custom GLB ---
function idb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open('aetherfall', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('files');
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
async function idbPut(k, v) { const db = await idb(); return new Promise((res, rej) => { const tx = db.transaction('files', 'readwrite'); tx.objectStore('files').put(v, k); tx.oncomplete = res; tx.onerror = rej; }); }
async function idbGet(k) { const db = await idb(); return new Promise((res, rej) => { const rq = db.transaction('files').objectStore('files').get(k); rq.onsuccess = () => res(rq.result); rq.onerror = rej; }); }

export const Assets = new AssetManagerImpl();
