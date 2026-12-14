import * as THREE from 'three';
import { Input } from './Input.js';
import { bus } from './EventBus.js';
import { PostFX, PRESETS } from './PostFX.js';
import { World } from '../world/World.js';
import { Particles } from '../combat/Particles.js';
import { Effects } from '../combat/Effects.js';
import { Combat } from '../combat/Combat.js';
import { Player, defaultLook } from '../player/Player.js';
import { GLBCharacter } from '../player/GLBCharacter.js';
import { ThirdPersonCamera } from '../camera/ThirdPersonCamera.js';
import { SkillSystem } from '../skills/SkillSystem.js';
import { EnemyManager } from '../enemies/EnemyManager.js';
import { Inventory } from '../inventory/Inventory.js';
import { Loot } from '../inventory/Loot.js';
import { QuestSystem } from '../quests/QuestSystem.js';
import { Bounties } from '../quests/Bounties.js';
import { NPCManager } from '../npc/NPCManager.js';
import { CityLife } from '../npc/CityLife.js';
import { GuildSystem } from '../social/GuildSystem.js';
import { PartySystem } from '../social/PartySystem.js';
import { PvPSystem } from '../pvp/PvPSystem.js';
import { SaveSystem } from '../save/SaveSystem.js';
import { AudioManager } from '../audio/AudioManager.js';
import { UI } from '../ui/UI.js';
import { Prologue } from '../prologue/Prologue.js';
import { ForestPrologue, WAKE } from '../prologue/ForestPrologue.js';
import { CLASSES } from '../data/classes.js';
import { PLAYER_SPAWN, WAYPOINTS } from '../data/world.js';
import { DEFAULT_SETTINGS } from './settings.js';
export { DEFAULT_SETTINGS };

export class Game {
  constructor(container) {
    this.container = container;
    const saved = SaveSystem.loadSettings() || {};
    // v3 changed the renderer: old graphics settings are reset once
    if (!saved.v3) for (const k of ['quality', 'shadows', 'renderScale', 'viewDistance', 'bloom', 'ao', 'npcCount', 'grass']) delete saved[k];
    this.settings = { ...DEFAULT_SETTINGS, ...saved, v3: true };
    this.state = 'title';
    this.time = 0;
    this.playTime = 0;
    this.flags = {};
    this.discovered = {};
    this.hitStopT = 0;
    this.godMode = false;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);
    this.canvas = this.renderer.domElement;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(60, 1, 0.1, 5000);

    this.input = new Input(this.canvas);
    this.audio = new AudioManager();
    this.world = new World(this);
    this.particles = new Particles(this.scene);
    this.effects = new Effects(this);
    this.combat = new Combat(this);
    this.cameraCtl = new ThirdPersonCamera(this, this.camera);
    this.save = new SaveSystem(this);
    this.post = new PostFX(this);
    this.ui = new UI(this);
    this.prologue = new Prologue(this);
    this.applySettings();

    window.addEventListener('resize', () => this.resize());
    this.resize();
    this.clock = new THREE.Clock();
    this.previewSpot = new THREE.Vector3(0, 0, 14);
    this.ui.showTitle();
    this.renderer.setAnimationLoop(() => this.loop());
    window.__game = this; // debug/test hook
  }

  // Dynamic resolution: keep the frame rate near the 45-60 FPS target by
  // lowering/raising the internal render scale (only while actually playing).
  autoResolution(fps) {
    if (this.state !== 'playing' || this.settings.autoRes === false || this.paused) return;
    this._fpsHist = (this._fpsHist || []).concat(fps).slice(-6);
    if (this._fpsHist.length < 6) return;
    const avg = this._fpsHist.reduce((a, b) => a + b, 0) / 6;
    const cur = this.dynScale ?? 1;
    let next = cur;
    if (avg < 42 && cur > 0.6) next = Math.max(0.6, cur - 0.1);
    else if (avg > 58 && cur < 1) next = Math.min(1, cur + 0.05);
    if (next !== cur) {
      this.dynScale = next; this._fpsHist = [];
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25) * this.settings.renderScale * next);
      this.resize();
    }
  }
  // warn when the browser runs on the integrated GPU instead of the NVIDIA card
  checkGPU() {
    try {
      const gl = this.renderer.getContext();
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const name = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '';
      this.gpuName = name;
      if (/intel|uhd|iris/i.test(name) && !/nvidia|geforce|rtx/i.test(name)) {
        setTimeout(() => this.ui.chat?.system(`⚠ Brauzer ichki grafikada ishlayapti (${name}). FPS past bo'ladi: Windows Sozlamalari → Displey → Grafika → Chrome/Edge → "Yuqori unumdorlik" (NVIDIA) ni tanlang va brauzerni qayta oching.`, 'warn'), 3000);
      }
    } catch { /* ignore */ }
  }
  applyPreset(name) {
    const p = PRESETS[name];
    if (!p) return;
    Object.assign(this.settings, p, { quality: name });
    this.applySettings();
  }
  applySettings() {
    const s = this.settings;
    const pr = Math.min(window.devicePixelRatio || 1, 1.25) * s.renderScale * (this.dynScale ?? 1);
    this.renderer.setPixelRatio(pr);
    this.renderer.shadowMap.enabled = s.shadows !== 'off';
    this.world.sun.castShadow = s.shadows !== 'off';
    const size = s.shadows === 'high' ? 2048 : 1024;
    if (this.world.sun.shadow.mapSize.x !== size) {
      this.world.sun.shadow.mapSize.set(size, size);
      this.world.sun.shadow.map?.dispose(); this.world.sun.shadow.map = null;
    }
    this.scene.traverse((o) => { if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach((m) => (m.needsUpdate = true)); } });
    this.world.setViewDistance?.(s.viewDistance);
    this.cameraCtl.sensitivity = s.sensitivity;
    this.cameraCtl.invertY = s.invertY;
    this.particles.quality = s.particles;
    this.audio.master = s.master; this.audio.sfxVol = s.sfx; this.audio.musicVol = s.music; this.audio.ambVol = s.ambient ?? 0.6;
    this.audio.applyVolumes();
    if (this.state === 'playing') { if (s.musicOn) this.audio.startMusic(); else this.audio.stopMusic(); }
    this.post.configure({ bloom: !!s.bloom, ao: !!s.ao, smaa: false });
    SaveSystem.saveSettings(s);
    this.resize();
  }
  resize() {
    const w = this.container.clientWidth || window.innerWidth, h = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.particles.setViewportHeight(h * this.renderer.getPixelRatio());
    this.post?.resize();
  }

  // ---------------- character creation preview ----------------
  setPreview(opts) {
    if (this.previewModel) this.previewModel.dispose();
    const cls = CLASSES[opts.classId];
    this.previewModel = new GLBCharacter({ ...opts.look, weapon: cls.weapon });
    if (cls.offhand && cls.weapon !== 'staff') this.previewModel.setOffhand(true);
    const pro = this.prologue?.active ? this.prologue : null;
    const spot = pro ? pro.previewSpot : this.previewSpot;
    this.previewModel.root.position.set(spot.x, pro ? spot.y : this.world.getHeight(spot.x, spot.z), spot.z);
    (pro ? pro.scene : this.scene).add(this.previewModel.root);
    this.previewAnimT = 0;
    this.previewStyle = cls.weapon;
  }
  clearPreview() { if (this.previewModel) { this.previewModel.dispose(); this.previewModel = null; } }
  _updatePreview(dt) {
    if (!this.previewModel) {
      // entry screen: a slow, low crane around Nurobod in the golden hour
      if (!this._titleLit) { this._titleLit = true; this.world.env?.setHour?.(17.4); }
      const a = 0.6 + this.time * 0.022;
      const r = 54 + Math.sin(this.time * 0.05) * 8;
      this.camera.position.set(Math.sin(a) * r, 15 + Math.sin(this.time * 0.07) * 4, Math.cos(a) * r);
      this.camera.lookAt(Math.sin(a + 0.6) * 6, 7, Math.cos(a + 0.6) * 6);
      return;
    }
    this.previewAnimT += dt;
    this.previewModel.root.rotation.y = this.previewYaw || 0;
    const cyc = this.previewAnimT % 7;
    const st = this.previewStyle;
    const faceCam = this.previewCam === 'face';
    const action = !faceCam && cyc > 5.5 && cyc < 6.4 ? (st === 'staff' ? 'cast' : st === 'bow' || st === 'gun' ? 'shoot' : 'slash') : null;
    this.previewModel.animate(dt, { speed: 0, grounded: true, action, t: (cyc - 5.5) / 0.9, style: st, combat: !faceCam });
    // orbit camera: smooth between full-body and face close-up
    const p = this.previewModel.root.position, h = this.previewModel.height || 1.82;
    const k = (this._pcK ?? 0) + ((faceCam ? 1 : 0) - (this._pcK ?? 0)) * Math.min(1, dt * 4); this._pcK = k;
    const z = this.previewZoom || 1;
    const dist = (4.6 - 3.55 * k) * z, ty = h * (0.6 + 0.33 * k), cy = h * (0.88 + 0.06 * k);
    this.camera.position.set(p.x, p.y + cy, p.z + dist);
    this.camera.lookAt(p.x, p.y + ty, p.z);
  }

  // ---------------- session ----------------
  startNew({ name, gender, classId, look, prologue }) {
    SaveSystem.deleteSave();
    this.flags = {};
    this.discovered = { wp_city: true };
    if (prologue) {
      // reborn in the forest: the prologue tutorial continues there
      this.flags = { origin: prologue.origin, perk: prologue.perk, prologue: { step: 0 } };
      this.discovered = {};
      this._begin({ player: { name, gender, classId, look, x: WAKE.x, z: WAKE.z, yaw: WAKE.yaw }, isNew: true });
      this.forest = new ForestPrologue(this, { fresh: true });
      return;
    }
    this._begin({ player: { name, gender, classId, look, x: PLAYER_SPAWN.x, z: PLAYER_SPAWN.z, yaw: Math.PI }, isNew: true });
  }
  inPrologue() { return !!(this.flags?.prologue && !this.flags.prologueDone); }
  continueGame() {
    const data = this.save.load();
    if (!data) return false;
    this.flags = data.flags || {};
    this.discovered = data.discovered || { wp_city: true };
    this.playTime = data.playTime || 0;
    this._begin({ ...data, isNew: false });
    if (this.inPrologue()) this.forest = new ForestPrologue(this, { fresh: false });
    return true;
  }
  _begin(data) {
    this.audio.init();
    this.clearPreview();
    if (!data.player.look?.body) data.player.look = defaultLook(data.player.classId, data.player.gender, data.player.look);
    this.inventory = new Inventory(this, data.inventory);
    this.player = new Player(this, data.player);
    if (data.isNew) this.inventory.starterKit(data.player.classId);
    this.player.recalc();
    if (data.isNew) { this.player.hp = this.player.stats.maxHp; this.player.mp = this.player.stats.maxMp; }
    this.player.refreshVisuals();
    this.skills = new SkillSystem(this);
    this.enemies = new EnemyManager(this);
    this.loot = new Loot(this);
    this.quests = new QuestSystem(this, data.quests);
    this.bounties = new Bounties(this, data.bounties);
    this.npcs = new NPCManager(this);
    this.party = new PartySystem(this, data.party);
    this.city = new CityLife(this);
    this.guild = new GuildSystem(this, data.guild);
    this.pvp = new PvPSystem(this, data.pvp);
    this.world.env.load?.(data.env);
    this.stash = data.stash || new Array(24).fill(null);
    this.state = 'playing';
    this.cameraCtl.yaw = this.player.yaw;
    this.cameraCtl.focus.set(0, 0, 0);
    this.ui.startGame(data.isNew);
    this.checkGPU();
    if (this.settings.musicOn) this.audio.startMusic();
    bus.on('inventoryChanged', () => this.ui.onInventoryChanged());
    bus.on('questsChanged', () => this.ui.onQuestsChanged());
    this.world.update(0, this.time, this.player.pos);
    this.save.save(true);
  }
  // every friendly combatant: player, party companions, arena allies
  actors() {
    const out = [this.player];
    if (this.party) for (const m of this.party.members) if (m.spawned) out.push(m);
    if (this.pvp && !this.pvp.spectating) for (const a of this.pvp.allies) out.push(a);
    if (this.guild) for (const a of this.guild.summoned) out.push(a);
    return out;
  }
  enterDungeon(x, z, yaw = Math.PI) {
    const n = (this.party?.members.length || 0) + (this.guild?.summoned.length || 0);
    if (n) this.ui.chat.system(`Jamoa${this.guild?.summoned.length ? ' va gildiya' : ''} (${n + 1} kishi) dungeonga kirmoqda!`, 'quest');
    this.teleport(x, z, true, yaw);
  }
  teleport(x, z, mode, yaw) {
    const p = this.player;
    this.audio.play('portal');
    this.ui.fade(() => {
      if (p.pose) p.standUp();
      p.pos.set(x, this.world.getHeight(x, z), z);
      p.vel.set(0, 0, 0);
      p.yaw = yaw ?? (mode ? Math.PI : Math.PI * 1.25);
      this.cameraCtl.yaw = p.yaw;
      this.cameraCtl.focus.set(0, 0, 0);
      this.enemies.resetAggro();
      this.combat.clearAll();
      this.party?.teleportAll(p.pos);
      this.guild?.teleportAll(p.pos);
      this.world.update(0, this.time, p.pos);
      if (mode === true) this.ui.chat.system('Dungeonga tushdingiz... Ehtiyot bo\'ling!', 'quest');
    });
  }
  travelTo(wpId) {
    const wp = WAYPOINTS.find((w) => w.id === wpId);
    if (!wp || !this.discovered[wpId]) return;
    this.ui.panels.closeAll();
    this.teleport(wp.x + 2.5, wp.z + 2.5, false);
  }
  controlsActive() { return this.state === 'playing' && !this.cinematic && !this.ui.modalOpen() && !this.ui.chat.focused && !this.paused && !this.pvp?.spectating; }
  hitStop(t) { this.hitStopT = Math.max(this.hitStopT, t); }

  // ---------------- main loop ----------------
  loop() {
    let dt = Math.min(this.clock.getDelta(), 0.05);
    this.ui.fps(dt);
    if (this.state === 'title') {
      this.time += dt;
      this._updatePreview(dt);
      this.world.update(dt, this.time, this.previewSpot);
      this.input.endFrame();
      this.post.render();
      return;
    }
    if (this.state === 'prologue') {
      this.time += dt;
      this.prologue.update(dt);
      this.input.endFrame();
      return;
    }
    if (this.paused) { this.input.endFrame(); this.ui.update(0); this.post.render(); return; }
    if (this.hitStopT > 0) { this.hitStopT -= dt; dt *= 0.08; }
    this.time += dt;
    this.playTime += dt;
    const inp = this.input;
    const p = this.player;

    if (this.controlsActive() && !p.dead) {
      for (let i = 0; i < 8; i++) if (inp.wasPressed('Digit' + (i + 1)) || inp.wasPressed('Numpad' + (i + 1))) this.skills.tryCast(i);
      if (inp.wasPressed('KeyR')) this.skills.tryFormArt();
      if (inp.wasPressed('KeyE') && this.nearInteract) this.nearInteract.action();
      if (inp.wasPressed('KeyF') && this.party.members.length) this.party.command(this.party.mode === 'follow' ? 'attack' : this.party.mode === 'attack' ? 'hold' : 'follow');
    }
    const focus = this.pvp.spectating ? this.pvp.spectateFocus() : p.pos;
    if (this.camOverride) this.camOverride(dt);
    else this.cameraCtl.update(dt, inp, focus);
    p.update(dt);
    this.forest?.update(dt);
    this.skills.update(dt);
    this.enemies.update(dt);
    this.party.update(dt);
    this.pvp.update(dt);
    this.combat.update(dt);
    this.loot.update(dt);
    this.npcs.update(dt);
    this.city.update(dt);
    this.guild.update(dt);
    this.particles.update(dt);
    this.effects.update(dt);
    this.world.update(dt, this.time, focus);
    this.save.update(dt);
    // waypoint discovery
    for (const wp of WAYPOINTS) if (!this.discovered[wp.id] && Math.hypot(p.pos.x - wp.x, p.pos.z - wp.z) < 12) {
      this.discovered[wp.id] = true;
      this.ui.questToast('Teleport toshi topildi', wp.name);
      this.audio.play('questAccept');
    }
    // interaction prompt
    let best = null, bd = 1e9;
    for (const it of this.world.interactables) {
      if (it.cond && !it.cond()) continue;
      const d = Math.hypot(p.pos.x - it.x, p.pos.z - it.z);
      if (d < it.r && d < bd) { bd = d; best = it; }
    }
    this.nearInteract = p.dead || p.pose ? null : best;
    this.ui.update(dt);
    if (this.world.fountainPos && Math.random() < 0.5 && Math.hypot(p.pos.x, p.pos.z) < 60) this.particles.emit(this.world.fountainPos, { count: 1, color: 0xbfe6ff, speed: 1.5, up: 4, gravity: 9, life: 0.9, size: 0.25 });
    inp.endFrame();
    if (this.camFix) { this.camera.position.set(...this.camFix.p); this.camera.lookAt(...this.camFix.l); }
    this.post.render();
  }
}
