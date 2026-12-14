import * as THREE from 'three';
import { el } from '../ui/dom.js';
import { makeProp } from '../world/place.js';
import { makeMaterial, generateEquipment, makeConsumable } from '../data/items.js';
import { CLASSES } from '../data/classes.js';
import { bus } from '../core/EventBus.js';
import { CineDialog } from '../ui/CineDialog.js';

// Prologue, part 2: awakening in Yashilzor forest, a contextual tutorial taught
// through real gameplay, the hunter's camp, and the first view of Nurobod.
// Progress lives in game.flags.prologue.step, so a reload resumes the same step.

export const WAKE = { x: 131, z: -38, yaw: Math.atan2(-6, 6) };   // facing north-west, toward the camp
const LOG = { x: 125.5, z: -32.5 };
const HERB = { x: 119.5, z: -27.5 };
const BAG = { x: 118.2, z: -25.6 };
const FOE = { x: 113, z: -22 };
const CAMP = { x: 103, z: -16.5 };
const GATE = { x: 64, z: 0 };

const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function shaft(color, opacity) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { col: { value: new THREE.Color(color) }, k: { value: opacity }, t: { value: 0 } },
    vertexShader: 'varying vec2 vUv; varying float vF; void main(){ vUv = uv; vec3 n = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position,1.0); vF = abs(dot(n, normalize(-mv.xyz))); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 col; uniform float k; uniform float t; varying vec2 vUv; varying float vF; void main(){ float a = pow(1.0 - vUv.y, 1.4) * pow(vF, 1.6) * k * (0.8 + 0.2 * sin(t * 2.0)); gl_FragColor = vec4(col * a, a); }',
  });
}

export class ForestPrologue {
  constructor(game, { fresh }) {
    this.game = game;
    this.f = game.flags.prologue || (game.flags.prologue = { step: 0 });
    this.peaceful = true;            // forest creatures ignore the newcomer, except the tutorial one
    this.objs = [];
    this.t = 0;
    this.hintEl = el('<div class="hint-card hidden"><div class="ht"></div><div class="hd"></div><div class="hp"></div></div>');
    game.ui.root.appendChild(this.hintEl);
    this._buildProps();
    this._onKill = (e) => { if (e === this.foe) this.foeDead = true; };
    bus.on('enemyKilled', this._onKill);
    game.audio.setMood('forest');
    this._clearPath();
    if (fresh || !this.f.step) this._startWake();
    else { this._enter(this.f.step); }
  }
  // ------------------------------------------------------------ world dressing
  _buildProps() {
    const g = this.game, w = g.world, S = w.root || g.scene;
    const put = (id, p, o = {}) => {
      const m = makeProp(id, o);
      m.position.set(p.x, w.getHeight(p.x, p.z) + (o.dy || 0), p.z);
      m.rotation.y = o.rot || 0;
      m.traverse((n) => { if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; } });
      S.add(m); this.objs.push(m);
      return m;
    };
    // fallen tree across the path
    put('WoodLog', LOG, { scale: 2.6, rot: Math.atan2(6, 6) + Math.PI / 2 });
    put('TreeStump', { x: LOG.x + 3.6, z: LOG.z + 3.0 }, { scale: 1.0 });
    put('Rock_Moss_1', { x: WAKE.x + 3.5, z: WAKE.z - 2.5 }, { scale: 0.55 });
    put('Rock_Moss_2', { x: WAKE.x - 4, z: WAKE.z - 3.2 }, { scale: 0.7 });
    // the glowing moon-lily
    this.herb = put('Flowers', HERB, { scale: 1.6 });
    this.herb.traverse((n) => { if (n.isMesh) { n.material = n.material.clone(); n.material.emissive = new THREE.Color(0x7fe6ff); n.material.emissiveIntensity = 0.9; } });
    this.herbLight = new THREE.PointLight(0x8fe8ff, 5, 7, 2);
    this.herbLight.position.set(HERB.x, w.getHeight(HERB.x, HERB.z) + 0.8, HERB.z);
    S.add(this.herbLight); this.objs.push(this.herbLight);
    // abandoned satchel
    this.bag = put('Bags', BAG, { scale: 0.9, rot: 0.6 });
    // hunter's camp: fire, seats, crates, rising smoke as a landmark
    put('Bonfire_Lit', CAMP, { scale: 1.1 });
    put('WoodLog', { x: CAMP.x + 2.2, z: CAMP.z + 0.4 }, { scale: 1.1, rot: 1.3 });
    put('WoodLog', { x: CAMP.x - 0.6, z: CAMP.z + 2.3 }, { scale: 1.1, rot: 0.1 });
    put('Crate', { x: CAMP.x - 2.6, z: CAMP.z - 1.6 }, { rot: 0.4 });
    put('Barrel', { x: CAMP.x - 3.2, z: CAMP.z - 0.4 });
    put('Bags', { x: CAMP.x - 2.2, z: CAMP.z - 2.8 }, { rot: 1.2 });
    put('Cart', { x: CAMP.x - 4.5, z: CAMP.z + 3.5 }, { rot: 2.2 });
    this.fireLight = new THREE.PointLight(0xff9a4a, 14, 14, 2);
    this.fireLight.position.set(CAMP.x, w.getHeight(CAMP.x, CAMP.z) + 1.2, CAMP.z);
    S.add(this.fireLight); this.objs.push(this.fireLight);
    // objective beacon: a faint column of light over the current goal
    this.beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 1.4, 40, 20, 1, true), shaft(0xffe2a0, 0.35));
    this.beacon.visible = false;
    S.add(this.beacon); this.objs.push(this.beacon);
    // the hunter sits by the fire
    this.hunter = g.city?._add({ kind: 'staff', x: CAMP.x + 2.2, z: CAMP.z + 0.9, yaw: -1.9, pose: 'sit', static: true,
      look: { body: 'barbarian', showHelmet: false, hair: 'buzzed', beard: true, hairColor: '#5a3a22', alt: true }, weapon: 'bow',
      name: 'Ovchi Bekmurod', title: 'Qarorgoh', color: '#ffd23f', talk: () => this._talkHunter() });
    // interactions
    this.iHerb = { x: HERB.x, z: HERB.z, r: 2.6, label: 'Oy nilufarini terish', action: () => this._pickHerb(), cond: () => !this.f.herb && this.f.step >= 5 };
    this.iBag = { x: BAG.x, z: BAG.z, r: 2.4, label: 'Tashlab ketilgan xaltani ochish', action: () => this._openBag(), cond: () => !this.f.bag && this.f.step >= 5 };
    w.interactables.push(this.iHerb, this.iBag);
  }
  // monsters near the tutorial path wait until the prologue is over
  _clearPath() {
    const em = this.game.enemies, pts = [WAKE, LOG, HERB, FOE, CAMP, { x: 90, z: -6 }, { x: 76, z: -3 }];
    this.held = [];
    for (let i = em.list.length - 1; i >= 0; i--) {
      const e = em.list[i];
      if (e.tutorial || e.fixed || e.tier === 'boss') continue;
      if (!pts.some((q) => Math.hypot(e.pos.x - q.x, e.pos.z - q.z) < 34)) continue;
      const r = { t: 1e9, type: e.type, level: e.level, spawn: e.spawn.clone(), spawner: e.spawner };
      em.respawnQueue.push(r); this.held.push(r);
      e.dispose(); em.list.splice(i, 1);
    }
  }
  respawnPoint() { return this.f.step >= 9 ? { x: CAMP.x + 3, z: CAMP.z + 3 } : { x: WAKE.x - 1, z: WAKE.z + 1 }; }

  // ------------------------------------------------------------ awakening
  _startWake() {
    const g = this.game, p = g.player;
    this.f.step = 0;
    g.cinematic = true;
    p.pose = { kind: 'wake', x: WAKE.x, z: WAKE.z, yaw: WAKE.yaw, y: 0, t: 0, wakeT: 0 };
    p.yaw = WAKE.yaw;
    g.ui.hud.root?.classList.add('hidden');
    g.ui.chat.root.classList.add('hidden');
    this.lids = el('<div class="eyelids"><i class="t"></i><i class="b"></i></div>');
    g.ui.root.appendChild(this.lids);
    this.wakeT = 0;
    this.camPos = new THREE.Vector3(); this.camLook = new THREE.Vector3();
    g.camOverride = (dt) => this._wakeCam(dt);
  }
  _lids(open) {
    const [t, b] = this.lids.querySelectorAll('i');
    t.style.transform = `translateY(${-100 * open}%)`; b.style.transform = `translateY(${100 * open}%)`;
  }
  _updWake(dt) {
    const g = this.game, p = g.player, ps = p.pose, t = (this.wakeT += dt);
    const once = (k, at, fn) => { if (t >= at && !this['_w' + k]) { this['_w' + k] = 1; fn(); } };
    once('a', 0.05, () => { this._lids(0); g.audio.play('wake'); });
    once('b', 1.2, () => this._lids(0.35));
    once('c', 2.0, () => this._lids(0.05));
    once('d', 2.6, () => this._lids(1));
    once('e', 3.4, () => g.ui.questToast('Qayerdaman...?', 'Notanish o\'rmon. Havo nam, qushlar sayramoqda.'));
    // hands stir (start of the get-up clip, scrubbed back and forth), then rise
    if (ps) {
      if (t < 4.2) ps.wakeT = 0;
      else if (t < 6.2) ps.wakeT = 0.07 * (0.5 - 0.5 * Math.cos((t - 4.2) * Math.PI * 1.5));
      else ps.wakeT = Math.min(1, 0.07 + (t - 6.2) / 1.7);
    }
    once('up', 8.0, () => { p.pose = null; p.yaw = WAKE.yaw; g.cameraCtl.yaw = WAKE.yaw; this.blendT = 0; this.blendFrom = g.camera.position.clone(); this.blendLook = this.camLook.clone(); });
    once('done', 9.6, () => {
      this.lids.remove(); this.lids = null;
      g.cinematic = false; g.camOverride = null;
      g.ui.hud.root?.classList.remove('hidden');
      g.ui.chat.show();
      g.ui.banner('YASHILZOR O\'RMONI', 'Yangi dunyo. Yangi tana.');
      this._enter(1);
    });
  }
  _wakeCam(dt) {
    const g = this.game, p = g.player, cam = g.camera;
    const head = new THREE.Vector3();
    (p.model.bones?.Head || p.model.root).getWorldPosition(head);
    const t = this.wakeT;
    const fwd = new THREE.Vector3(Math.sin(WAKE.yaw), 0, Math.cos(WAKE.yaw));
    const side = new THREE.Vector3(fwd.z, 0, -fwd.x);
    let P, L;
    if (t < 4.0) { P = head.clone().add(new THREE.Vector3(0, 0.32, 0)); L = head.clone().add(new THREE.Vector3(0.6, 9, 1.2)).add(side.clone().multiplyScalar(Math.sin(t * 0.4) * 1.5)); }
    else if (t < 6.2) { P = head.clone().addScaledVector(side, 1.6).add(new THREE.Vector3(0, 0.55, 0)); L = p.pos.clone().add(new THREE.Vector3(0, 0.3, 0)); }
    else if (t < 8.0) { P = p.pos.clone().addScaledVector(side, 2.2).addScaledVector(fwd, 1.2).add(new THREE.Vector3(0, 1.3, 0)); L = p.pos.clone().add(new THREE.Vector3(0, 1.0, 0)); }
    if (P) {
      if (!this._camInit) { this._camInit = true; this.camPos.copy(P); this.camLook.copy(L); }
      const k = this.snap || t < 4 ? 1 : Math.min(1, dt * 2);
      this.camPos.lerp(P, k); this.camLook.lerp(L, k);
      cam.position.copy(this.camPos); cam.lookAt(this.camLook);
      return;
    }
    // blend into the normal third-person camera
    if (!this.blendFrom) { this.blendT = 0; this.blendFrom = cam.position.clone(); this.blendLook = this.camLook.clone(); }
    g.cameraCtl.update(dt, g.input, p.pos);
    this.blendT = Math.min(1, this.blendT + dt / 1.5);
    const k = sm(0, 1, this.blendT);
    const target = cam.position.clone();
    cam.position.lerpVectors(this.blendFrom, target, k);
    const look = new THREE.Vector3().lerpVectors(this.blendLook, p.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), k);
    if (k < 1) cam.lookAt(look);
  }

  // ------------------------------------------------------------ tutorial steps
  _hint(title, html) {
    this.hintEl.classList.remove('hidden', 'done');
    this.hintEl.querySelector('.ht').textContent = title;
    this.hintEl.querySelector('.hd').innerHTML = html;
    this.hintEl.querySelector('.hp').textContent = '';
    this.hintEl.style.animation = 'none'; void this.hintEl.offsetWidth; this.hintEl.style.animation = '';
  }
  _prog(text) { this.hintEl.querySelector('.hp').textContent = text; }
  _enter(step) {
    const g = this.game, p = g.player;
    this.f.step = step;
    this.stepT = 0;
    this._pending = false;
    this.beacon.visible = false;
    const beaconAt = (q) => { this.beacon.visible = true; this.beacon.position.set(q.x, g.world.getHeight(q.x, q.z) + 20, q.z); };
    switch (step) {
      case 1: this.start = p.pos.clone(); this._hint('HARAKAT', '<kbd>W</kbd> — oldinga yurish'); break;
      case 2: this.acc = 0; this.lastYaw = g.cameraCtl.yaw; this._hint('ATROFGA QARANG', 'Sichqonchani suring — kamera aylanadi'); break;
      case 3: this.run = 0; this.dirs = new Set(); this._hint('YURISH VA YUGURISH', '<kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> — boshqa yo\'nalishlar · <kbd>Shift</kbd> ni bosib turing — yugurish'); break;
      case 4: beaconAt(LOG); this.jumped = false; this._hint('SAKRASH', 'Oldinda yiqilgan daraxt bor. Yaqinlashib <kbd>Space</kbd> — sakrab o\'ting'); break;
      case 5: beaconAt(HERB); this._hint('O\'ZARO TA\'SIR', 'Yorug\' o\'simlik yoniga boring va <kbd>E</kbd> ni bosing'); break;
      case 6: this.opened = false; this._hint('INVENTAR', '<kbd>I</kbd> — inventarni oching. Terilgan narsalar shu yerda saqlanadi.'); break;
      case 7: this._spawnFoe(); this._hint('BIRINCHI JANG', '<b>Chap tugma</b> — hujum · <kbd>Shift</kbd> qisqa bosish — chetlanish · <kbd>Q</kbd> bosib turish — blok'); break;
      case 8: this._reward(); this._hint('G\'ALABA', 'Yangi qurol inventarda! <kbd>I</kbd> ni oching va unga <b>o\'ng tugma</b> bilan bosib taqing · <kbd>C</kbd> — qahramon holati'); break;
      case 9: beaconAt(CAMP); this._hint('QUEST', 'Yangi vazifa: <b>aholi punktiga olib boruvchi yo\'lni toping</b>.<br>Daraxtlar ortidagi tutunga qarab yuring · <kbd>M</kbd> — xarita'); g.ui.questToast('Yangi vazifa', 'Aholi punktiga boradigan yo\'lni toping'); g.audio.play('questAccept'); break;
      case 10: this._hint('QARORGOH', 'Gulxan yonidagi ovchi bilan gaplashing — <kbd>E</kbd>'); break;
      case 11: beaconAt(GATE); this._hint('YO\'L', 'Yo\'l bo\'ylab g\'arbga — Nurobod darvozasiga boring · <kbd>J</kbd> — quest jurnali'); break;
      default: break;
    }
    g.ui.onQuestsChanged?.();
    g.save?.save?.(true);
  }
  _done() {
    if (this._pending) return;
    this._pending = true;
    this.hintEl.classList.add('done');
    this._prog('✓ Bajarildi');
    this.game.audio.play('questAccept');
    setTimeout(() => this._enter(this.f.step + 1), 900);
  }
  update(dt) {
    const g = this.game, p = g.player, inp = g.input;
    this.t += dt;
    this.beacon.material.uniforms.t.value = this.t;
    this.herbLight.intensity = this.f.herb ? 0 : 4 + Math.sin(this.t * 2.2) * 1.2;
    this.fireLight.intensity = 12 + Math.sin(this.t * 13) * 1.6 + Math.sin(this.t * 7.3) * 1.2;
    // ambient particles: sparkles on the lily, smoke over the camp
    if (!this.f.herb && Math.random() < 0.3) g.particles.emit(new THREE.Vector3(HERB.x + (Math.random() - 0.5), g.world.getHeight(HERB.x, HERB.z) + 0.6, HERB.z + (Math.random() - 0.5)), { count: 1, color: 0x9ff0ff, speed: 0.4, up: 0.8, gravity: -0.2, life: 1.6, size: 0.12 });
    if (Math.random() < 0.35) g.particles.emit(new THREE.Vector3(CAMP.x, g.world.getHeight(CAMP.x, CAMP.z) + 1.6, CAMP.z), { count: 1, color: 0x8a8a88, speed: 0.3, up: 2.2, gravity: -0.4, life: 4, size: 0.9 });
    if (this.f.step === 0) { this._updWake(dt); return; }
    if (g.cinematic) { this._updArrival(dt); return; }
    this.stepT += dt;
    if (this._pending) return;
    switch (this.f.step) {
      case 1: { const d = p.pos.distanceTo(this.start); this._prog(`${Math.min(3, d).toFixed(1)} / 3 m`); if (d > 3) this._done(); break; }
      case 2: {
        if (!inp.locked) this._prog('Avval o\'yin oynasiga bir marta bosing');
        this.acc += Math.abs(g.cameraCtl.yaw - this.lastYaw); this.lastYaw = g.cameraCtl.yaw;
        if (inp.locked) this._prog(`${Math.round(Math.min(1, this.acc / 1.2) * 100)}%`);
        if (this.acc > 1.2) this._done();
        break;
      }
      case 3: {
        for (const k of ['KeyA', 'KeyS', 'KeyD']) if (inp.isDown(k)) this.dirs.add(k);
        if (p.sprinting) this.run += dt;
        this._prog(`${this.dirs.size >= 2 ? '✓' : '○'} Yo'nalishlar   ${this.run > 1.5 ? '✓' : '○'} Yugurish`);
        if (this.dirs.size >= 2 && this.run > 1.5) this._done();
        break;
      }
      case 4: {
        const d = Math.hypot(p.pos.x - LOG.x, p.pos.z - LOG.z);
        if (!p.grounded && p.vel.y > 1 && d < 4.5) this.jumped = true;
        this._prog(d > 4.5 ? `Daraxtgacha: ${Math.round(d)} m` : 'Space!');
        if (this.jumped) this._done();
        break;
      }
      case 5: if (this.f.herb) this._done(); break;
      case 6: if (g.ui.panels.current === 'inventory') this.opened = true; this._prog(this.opened ? 'Esc bilan yoping' : ''); if (this.opened && !g.ui.panels.isOpen()) this._done(); break;
      case 7: {
        if (this.foe && !this.foeDead) this._prog(`${this.foe.name || 'Maxluq'}: ${Math.max(0, Math.round(this.foe.hp))} HP`);
        if (this.foeDead) this._done();
        break;
      }
      case 8: if (g.inventory.equipment.weapon !== this.oldWeapon || g.ui.panels.current === 'character' || this.stepT > 14) this._done(); break;
      case 9: { const d = Math.hypot(p.pos.x - CAMP.x, p.pos.z - CAMP.z); this._prog(`Tutungacha: ${Math.round(d)} m`); if (d < 9) this._done(); break; }
      case 10: if (this.f.talked) this._done(); break;
      case 11: { const d = Math.hypot(p.pos.x - GATE.x, p.pos.z - GATE.z); this._prog(`Darvozagacha: ${Math.round(d)} m`); if (d < 15) this._startArrival(); break; }
      default: break;
    }
  }
  // ------------------------------------------------------------ interactions
  _pickHerb() {
    const g = this.game;
    this.f.herb = true;
    g.audio.play('pickup');
    const it = makeMaterial('moon_lily', 1);
    g.inventory.addItem(it);
    this.herb.visible = false;
    g.ui.questToast('Oy nilufari', 'Yorug\'lik taratuvchi sirli o\'simlik — inventarga tushdi');
  }
  _openBag() {
    const g = this.game;
    this.f.bag = true;
    g.audio.play('pickup');
    g.inventory.addItem(makeConsumable('hp_potion', 2));
    g.inventory.addGold(15);
    g.ui.questToast('Xalta', 'HP iksiri x2 · 15 oltin. Kimdir shoshilib qochgan...');
  }
  _spawnFoe() {
    const g = this.game, p = g.player;
    const a = Math.atan2(FOE.x - p.pos.x, FOE.z - p.pos.z);
    const pos = new THREE.Vector3(p.pos.x + Math.sin(a) * 7, 0, p.pos.z + Math.cos(a) * 7);
    pos.y = g.world.getHeight(pos.x, pos.z);
    this.foeDead = false;
    this.foe = g.enemies.spawn('moss_blob', 1, pos, { tutorial: true, noRespawn: true });
    this.foe.atk = Math.max(3, Math.round(this.foe.atk * 0.6));
    this.foe.aggro?.(p);
    g.audio.play('roar');
  }
  _reward() {
    const g = this.game;
    g.player.gainXP(60);
    this.oldWeapon = g.inventory.equipment.weapon;
    const w = generateEquipment(1, { rarity: 'uncommon', slot: 'weapon', wtype: CLASSES[g.player.classId].weapon });
    g.inventory.addItem(w);
    g.ui.questToast('Birinchi g\'alaba!', `+60 XP · ${w.name}`);
    g.audio.play('questComplete');
  }
  _talkHunter() {
    const g = this.game, d = g.ui.dialog, who = { name: 'Ovchi Bekmurod', title: 'Tashlab ketilgan qarorgoh' };
    if (this.f.step < 10) { d.openCustom(who, 'Hoy, sayyoh! Gulxanga yaqinroq kel, o\'rmonda tun sovuq bo\'ladi.', [['Rahmat', () => d.close()]]); return; }
    if (this.f.talked) { d.openCustom(who, 'Yo\'l g\'arbga ketadi. Nurobod darvozasini o\'tkazib yubormaysan — u katta.', [['Rahmat', () => d.close()]]); return; }
    d.openCustom(who, 'Hm... Qizig\'i, men seni bu yerga kelganingni ko\'rmadim. Oyoqlaring toza, kiyiming yangi — xuddi osmondan tushgandeksan.', [
      ['Men o\'rmonda uyg\'ondim. Bu qanday joy?', () => d.openCustom(who, 'Yashilzor o\'rmoni. Bu yerdan g\'arbga, yo\'l bo\'ylab yursang — Nurobod poytaxtiga chiqasan. Darvozada soqchilar turadi; ularga Bekmurod yubordi deb ayt.', [
        ['Rahmat. Yo\'lga chiqaman.', () => { this.f.talked = true; d.close(); g.discovered.wp_forest = true; g.ui.questToast('Vazifa yangilandi', 'Nurobod darvozasiga yeting'); }],
      ])],
      ['Sen bu yerda nima qilyapsan?', () => d.openCustom(who, 'Ov qilaman, gulxanni o\'chirmay turaman. So\'nggi paytlarda o\'rmon notinch. Lekin sen uchun eng muhimi — yo\'l. G\'arbga yur, Nurobodga chiqasan.', [
        ['Tushundim, rahmat.', () => { this.f.talked = true; d.close(); g.discovered.wp_forest = true; g.ui.questToast('Vazifa yangilandi', 'Nurobod darvozasiga yeting'); }],
      ])],
    ]);
  }
  // ------------------------------------------------------------ arrival at the city
  _startArrival() {
    const g = this.game, p = g.player;
    g.cinematic = true;
    this.hintEl.classList.add('hidden');
    this.arrT = 0;
    this.beacon.visible = false;
    g.audio.setMood('city');
    g.audio.play('divine');
    this.camPos = g.camera.position.clone();
    this.camLook = p.pos.clone().add(new THREE.Vector3(0, 1.5, 0));
    g.camOverride = (dt) => this._arrivalCam(dt);
    g.ui.hud.root?.classList.add('hidden');
    p.vel.set(0, 0, 0);
    this.cine = g.prologue.cine || (g.prologue.cine = new CineDialog(g.ui));
    if (this.cine) { this.cine.show(true); this.cine.skipVisible(false); this.cine.letterbox(true); }
  }
  _arrivalCam(dt) {
    const g = this.game, cam = g.camera, t = this.arrT, p = g.player;
    let P, L;
    if (t < 3) { P = new THREE.Vector3(GATE.x + 12, 8, 9); L = new THREE.Vector3(GATE.x - 4, 5, 0); }
    else if (t < 7) { const a = sm(3, 7, t); P = new THREE.Vector3(GATE.x + 10 - a * 22, 8 + a * 9, 6 - a * 4); L = new THREE.Vector3(8 - a * 8, 6, -2); }
    else { g.cameraCtl.update(dt, g.input, p.pos); const target = cam.position.clone(); const k = sm(7, 8.6, t); cam.position.lerpVectors(this.camPos, target, k); if (k < 1) cam.lookAt(new THREE.Vector3().lerpVectors(this.camLook, p.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), k)); return; }
    this.camPos.lerp(P, Math.min(1, dt * (t < 3 ? 1.2 : 2))); this.camLook.lerp(L, Math.min(1, dt * 1.6));
    cam.position.copy(this.camPos); cam.lookAt(this.camLook);
  }
  _updArrival(dt) {
    const g = this.game;
    this.arrT += dt;
    const t = this.arrT;
    const once = (k, at, fn) => { if (t >= at && !this['_a' + k]) { this['_a' + k] = 1; fn(); } };
    once('t', 2.2, () => (this.cine ? this.cine.title('NUROBOD', 'Tong shahri — darvozalari siz uchun ochiq') : g.ui.banner('NUROBOD', 'Tong shahri')));
    once('lb', 7.4, () => this.cine?.letterbox(false));
    once('end', 8.6, () => this._complete());
  }
  _complete() {
    const g = this.game;
    g.cinematic = false; g.camOverride = null;
    g.ui.hud.root?.classList.remove('hidden');
    if (this.cine) setTimeout(() => this.cine.show(false), 1000);
    this.f.step = 12;
    g.flags.prologueDone = true;
    this.peaceful = false;
    for (const r of this.held || []) r.t = 20 + Math.random() * 40;
    g.discovered.wp_city = true;
    g.ui.questToast('Prolog tugadi', 'Asosiy hikoya boshlandi');
    g.ui.chat.system('Prolog tugadi. Sariq ! belgisi bor odamlar topshiriq beradi — favvora yonidagi Oqsoqol Marjonadan boshlang.', 'quest');
    this._hint('ASOSIY QUESTLAR', 'Sariq <b style="color:#ffd23f">!</b> belgili odamlar topshiriq beradi. <b>Oqsoqol Marjona</b> favvora yonida kutmoqda · <kbd>J</kbd> — jurnal');
    setTimeout(() => this.dispose(), 12000);
    g.ui.onQuestsChanged?.();
    g.save.save(true);
  }
  trackerLines() {
    const s = this.f.step;
    if (s >= 12 || s < 1) return [];
    if (s >= 11) return [{ name: 'Prolog: Yangi dunyo', line: 'Nurobod darvozasiga yeting' }];
    if (s >= 9) return [{ name: 'Prolog: Yangi dunyo', line: s === 9 ? 'Aholi punktiga boradigan yo\'lni toping' : 'Ovchi bilan gaplashing' }];
    return [{ name: 'Prolog: Uyg\'onish', line: 'O\'rmonni o\'rganing' }];
  }
  dispose() {
    const g = this.game;
    this.hintEl.remove();
    bus.off?.('enemyKilled', this._onKill);
    this.beacon.removeFromParent();
    g.world.interactables = g.world.interactables.filter((i) => i !== this.iHerb && i !== this.iBag);
    if (g.forest === this) g.forest = null;
  }
}
