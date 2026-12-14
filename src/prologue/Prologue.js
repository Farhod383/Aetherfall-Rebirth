import * as THREE from 'three';
import { HumanCharacter } from '../player/HumanCharacter.js';
import { makeProp } from '../world/place.js';
import { pbr } from '../assets/Materials.js';
import { treeInstances, windUniform } from '../world/Trees.js';
import { CineDialog } from '../ui/CineDialog.js';

// Cinematic prologue, part 1:  the ordinary world -> the divine encounter ->
// character creation. Rendered in its own scenes (not the open world), then
// hands over to ForestPrologue (awakening + tutorial) through Game.startNew.

const ORIGINS = {
  farmer: { text: 'Dehqon edim. Yer bilan yashardim.', classId: 'swordsman', body: { m: 'peasant_m', f: 'peasant_f' }, reply: 'Sabrli qo\'llar. Ular qilichni ham xuddi ketmondek ishonch bilan tutadi.' },
  guard: { text: 'Qishloq soqchisi edim. Boshqalarni himoya qilardim.', classId: 'knight', body: { m: 'knight', f: 'rogue' }, reply: 'Himoya qilishni bilgan yurak — eng mustahkam qalqon.' },
  scholar: { text: 'Kitobxon edim. Bilimni sevardim.', classId: 'mage', body: { m: 'mage', f: 'rogue_hooded' }, reply: 'Bilim — bu olamda sehrning o\'zi. Undan qo\'rqma.' },
  hunter: { text: 'Ovchi edim. O\'rmon — mening uyim edi.', classId: 'archer', body: { m: 'barbarian', f: 'rogue_hooded' }, reply: 'O\'tkir ko\'z va sokin nafas. Aetherfall o\'rmonlari seni taniydi.' },
};
const VOWS = {
  guardian: { text: 'Men kabi oddiy odamlarni himoya qilish uchun.', reply: 'Unda senga chidamlilik beraman. (+8% maks. HP)' },
  seeker: { text: 'Bu dunyoning sirini bilish uchun.', reply: 'Unda ko\'zlaring tezroq o\'rganadi. (+10% tajriba)' },
  will: { text: 'Kuchli bo\'lish uchun. Endi hech qachon ojiz bo\'lmayman.', reply: 'Iroda — o\'tkir pichoq. Ehtiyot bo\'l, u ikki tomonlama. (+5% hujum)' },
};
const GOD = 'YARATUVCHI';

function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,240,210,.6)'); g.addColorStop(1, 'rgba(255,220,160,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function skyDome(top, horizon, bottom) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(top) }, hor: { value: new THREE.Color(horizon) }, bot: { value: new THREE.Color(bottom) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 hor; uniform vec3 bot; varying vec3 vP; void main(){ float h = vP.y; vec3 c = h > 0.0 ? mix(hor, top, pow(h, 0.55)) : mix(hor, bot, pow(-h, 0.4)); gl_FragColor = vec4(c, 1.0); }',
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), m);
  s.renderOrder = -10;
  return s;
}
// soft additive light shaft
function shaftMaterial(color, strength = 0.22) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { col: { value: new THREE.Color(color) }, t: { value: 0 }, k: { value: strength } },
    vertexShader: 'varying vec2 vUv; varying float vF; void main(){ vUv = uv; vec3 n = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position,1.0); vF = abs(dot(n, normalize(-mv.xyz))); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 col; uniform float t; uniform float k; varying vec2 vUv; varying float vF; void main(){ float a = smoothstep(0.0, 0.25, vUv.y) * pow(1.0 - vUv.y, 0.6) * pow(vF, 2.0) * k * (0.85 + 0.15 * sin(t * 0.7 + vUv.x * 12.0)); gl_FragColor = vec4(col * a, a); }',
  });
}

export class Prologue {
  constructor(game) {
    this.game = game;
    this.active = false;
    this.previewSpot = new THREE.Vector3(0, 0.42, 3.6);
    this.glow = glowTexture();
  }
  // ------------------------------------------------------------------ flow
  start() {
    const g = this.game;
    this.active = true;
    g.state = 'prologue';
    g.flags = {};
    this.cine = this.cine || new CineDialog(g.ui);
    this.cine.show(true);
    this.cine.letterbox(true);
    this.cine.skipVisible(true);
    this.cine.fadeEl.style.transition = 'none'; this.cine.fadeEl.style.opacity = '1';
    this.cine.onSkip = () => this.skip();
    g.audio.init();
    g.audio.setMood('home');
    this._buildOrdinary();
    this.phase = 'ordinary';
    this.t = 0;
    this.cine.fade(false, '#000', 1800);
    this.cine.title('AETHERFALL', 'Bir paytlar, boshqa bir dunyoda...');
  }
  skip() {
    if (this.phase === 'ordinary') this._toDivine();
    else if (this.phase === 'divine' && !this.origin) this._node('origin');
  }
  update(dt) {
    this.t += dt;
    windUniform.value += dt;
    if (this.phase === 'ordinary') this._updOrdinary(dt);
    else this._updDivine(dt);
    if (this.phase === 'create') this.game._updatePreview(dt);
    const cf = this.game.camFix;   // fixed camera (marketing captures / debugging)
    if (cf) { this.game.camera.position.set(...cf.p); this.game.camera.lookAt(...cf.l); }
    this.game.renderer.render(this.scene, this.game.camera);
  }

  // ------------------------------------------------- scene 1: ordinary life
  _buildOrdinary() {
    const S = new THREE.Scene();
    this.sceneA = S; this.scene = S;
    S.environment = this.game.scene.environment;
    S.environmentIntensity = 0.55;
    S.fog = new THREE.Fog(0xc9b59a, 70, 260);
    this.skyA = skyDome(0x5d7fb3, 0xf2c08a, 0x6b5a48);
    S.add(this.skyA);
    this.hemi = new THREE.HemisphereLight(0xffe2bf, 0x4a3f30, 0.9);
    S.add(this.hemi);
    const sun = new THREE.DirectionalLight(0xffc88a, 2.6);
    sun.position.set(-30, 18, 20);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 120 });
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
    S.add(sun); this.sunA = sun;
    // ground + road
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), pbr('grass', { repeat: 60, color: 0x9fb37a }));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; S.add(ground);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 120), pbr('dirt', { repeat: 2, repeatY: 30 }));
    road.rotation.x = -Math.PI / 2; road.position.y = 0.02; road.receiveShadow = true; S.add(road);
    const add = (id, x, z, rot = 0, sc = 1) => { const p = makeProp(id, { scale: sc }); p.position.set(x, 0, z); p.rotation.y = rot; p.traverse((n) => { if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; } }); S.add(p); return p; };
    // houses along both sides of the village road
    const L = ['House_2', 'House_1', 'Inn', 'House_4', 'House_3'], R = ['House_3', 'Blacksmith', 'House_1', 'House_2', 'Stable'];
    L.forEach((id, i) => add(id, -15, 34 - i * 17, Math.PI / 2));
    R.forEach((id, i) => add(id, 15, 40 - i * 17, -Math.PI / 2));
    // home of the protagonist: left, at z ~ -8
    add('Fence', -6, -2, Math.PI / 2); add('Fence', -6, -12, Math.PI / 2);
    add('Well', 6, 4); add('Cart', 5.5, 18, 0.4); add('Hay', 7, 22); add('Barrel', -5.5, 8); add('Barrel', -5.8, 9.2); add('Crate', 5.6, -10);
    add('MarketStand_1', 6, 12, -Math.PI / 2); add('Bench_1', 5.2, -16, -Math.PI / 2); add('Bags', -5.6, 7.4);
    add('Bell_Tower', -24, -36, 0.3); add('Mill', 30, -30, -0.5);
    // trees behind the houses
    const T = (list, variant) => { const ms = list.map(([x, z, s, r]) => new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r), new THREE.Vector3(s, s, s))); for (const im of treeInstances(variant, ms)) S.add(im); };
    const rnd = (a, b) => a + Math.random() * (b - a);
    const oaks = [], aspens = [], bushes = [];
    for (let i = 0; i < 26; i++) { const side = i % 2 ? 1 : -1; oaks.push([side * rnd(24, 48), rnd(-60, 50), rnd(0.8, 1.15), rnd(0, 6)]); }
    for (let i = 0; i < 14; i++) { const side = i % 2 ? 1 : -1; aspens.push([side * rnd(20, 40), rnd(-50, 45), rnd(0.8, 1.1), rnd(0, 6)]); }
    for (let i = 0; i < 30; i++) { const side = i % 2 ? 1 : -1; bushes.push([side * rnd(6.5, 20), rnd(-50, 45), rnd(0.7, 1.2), rnd(0, 6)]); }
    T(oaks, 'oak'); T(aspens, 'aspen'); T(bushes, 'bush');
    // warm lantern at the home gate
    const lamp = new THREE.PointLight(0xffb56b, 6, 12, 2); lamp.position.set(-5.4, 2.6, -6.5); S.add(lamp);
    const lampGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color: 0xffc88a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    lampGlow.position.copy(lamp.position); lampGlow.scale.setScalar(1.2); S.add(lampGlow);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.6, 8), pbr('planks')); post.position.set(-5.4, 1.3, -6.5); post.castShadow = true; S.add(post);
    // villagers living their evening
    this.npcs = [];
    const npc = (look, x, z, yaw, clip, extra = {}) => {
      const c = new HumanCharacter({ ...look });
      c.root.position.set(x, 0, z); c.root.rotation.y = yaw; S.add(c.root);
      c._play(clip, 0); c.mixer.update(Math.random() * 2);
      const n = { c, clip, ...extra }; this.npcs.push(n); return n;
    };
    npc({ body: 'peasant_f', hair: 'buns', hairColor: '#5a3a22' }, -8.2, 14, Math.PI / 2, 'Farm_Watering');
    npc({ body: 'barbarian', showHelmet: false, weapon: 'axe' }, 9, 27, -Math.PI / 2, 'TreeChopping_Loop');
    npc({ body: 'peasant_m', hair: 'buzzed', beard: true, hairColor: '#d8d2c4' }, 5.9, -15.4, -Math.PI / 2, 'Sitting_Talking_Loop', { seatY: 0.42 });
    npc({ body: 'peasant_f', hair: 'long', hairColor: '#2a1d14', alt: true }, 5.9, -17, -Math.PI / 2, 'Sitting_Idle_Loop', { seatY: 0.42 });
    this.neighbor = npc({ body: 'peasant_m', hair: 'simpleparted', hairColor: '#8a5a2b', alt: true }, 3.2, 2.5, -Math.PI / 2, 'Idle_Talking_Loop');
    this.walker = npc({ body: 'peasant_f', hair: 'long', hairColor: '#8a5a2b' }, 1.3, -30, 0, 'Walk_Loop', { walk: 1.15 });
    for (const n of this.npcs) if (n.seatY) n.c.root.position.y = n.seatY;
    // the protagonist (before rebirth): an ordinary villager carrying the day's harvest
    this.hero = new HumanCharacter({ body: 'peasant_m', hair: 'simpleparted', hairColor: '#3a2616' });
    this.hero.root.position.set(-0.8, 0, 26); this.hero.root.rotation.y = Math.PI;
    this.hero._play('Walk_Carry_Loop', 0);
    S.add(this.hero.root);
    // dust in the evening light (it freezes when time stops)
    this.dust = this._motes(S, 220, new THREE.Vector3(0, 2, 0), 18, 0xffe4b0, 0.07);
    // the column of light that ends this life
    this.pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 60, 24, 1, true), shaftMaterial(0xfff1d0, 0));
    this.pillar.position.set(-2.4, 30, -6); this.pillar.visible = false; S.add(this.pillar);
    this.pillarLight = new THREE.PointLight(0xfff0d0, 0, 25, 1.5); this.pillarLight.position.set(-2.4, 3, -6); S.add(this.pillarLight);
    this.timeScale = 1;
    this.camPos = new THREE.Vector3(20, 10, 36); this.camLook = new THREE.Vector3(0, 1, 14);
  }
  _motes(S, n, center, r, color, size) {
    const geo = new THREE.BufferGeometry(), pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { pos[i * 3] = center.x + (Math.random() - 0.5) * r * 2; pos[i * 3 + 1] = center.y + Math.random() * 6 - 1.5; pos[i * 3 + 2] = center.z + (Math.random() - 0.5) * r * 2; }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const m = new THREE.PointsMaterial({ map: this.glow, color, size, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
    const p = new THREE.Points(geo, m); S.add(p);
    return { p, pos, n, center, r };
  }
  _driftMotes(m, dt, up = 0.12) {
    for (let i = 0; i < m.n; i++) {
      m.pos[i * 3 + 1] += up * dt * (0.5 + (i % 7) / 7);
      m.pos[i * 3] += Math.sin(this.t * 0.3 + i) * dt * 0.08;
      if (m.pos[i * 3 + 1] > m.center.y + 6) m.pos[i * 3 + 1] = m.center.y - 1.5;
    }
    m.p.geometry.attributes.position.needsUpdate = true;
  }
  _updOrdinary(dt) {
    const t = this.t, h = this.hero, cam = this.game.camera, au = this.game.audio;
    // the world slows to a stop after t=16
    if (t > 16) this.timeScale = Math.max(0, this.timeScale - dt * 0.45);
    const tdt = dt * this.timeScale;
    for (const n of this.npcs) {
      n.c.mixer.update(tdt);
      if (n.walk) { n.c.root.position.z += n.walk * tdt; if (n.c.root.position.z > 34) n.c.root.position.z = -34; }
    }
    if (this.timeScale > 0) this._driftMotes(this.dust, tdt);
    // the protagonist walks home along the road
    const hp = h.root.position;
    if (t < 14.5) { hp.z = Math.max(-5.5, 26 - t * 2.15); hp.x = -0.8 - Math.max(0, (t - 12.5)) * 0.6; if (hp.z <= -5.5 || t > 13.8) h._play('Idle_Loop', 0.4); else h._play('Walk_Carry_Loop', 0.2); }
    else if (t < 16) { h._play('Interact', 0.3, true); }
    else { h._play('Idle_Loop', 0.5); h.root.rotation.y += (Math.atan2(-2.4 - hp.x, -6 - hp.z) - h.root.rotation.y) * Math.min(1, dt * 1.5); }
    h.mixer.update(t > 16 ? dt * Math.max(0.35, this.timeScale) : dt);
    // subtitles
    const once = (k, at, fn) => { if (t >= at && !this['_o' + k]) { this['_o' + k] = 1; fn(); } };
    once('s1', 4.5, () => this.cine.subtitle('Hammasi oddiy bir kundan boshlangan edi.', 3800));
    once('s2', 8.6, () => this.cine.subtitle('Qo\'shni: — Kech qolding-ku! Ertaga bozorga borasanmi?', 3200));
    once('s3', 11.6, () => this.cine.subtitle('— Albatta. Bu yil hosil yaxshi bo\'ldi.', 3000));
    once('s4', 17.2, () => { this.cine.subtitle('...va shu oqshom dunyo to\'xtadi.', 4000); au.stopMusic(); au.play('divine'); });
    once('flash', 22.5, () => this._toDivine());
    // sky drains of colour, a column of light descends
    if (t > 16) {
      const k = Math.min(1, (t - 16) / 5);
      this.sunA.intensity = 2.6 * (1 - k * 0.8);
      this.hemi.color.setRGB(1 - k * 0.2, 0.89 - k * 0.05, 0.75 + k * 0.2);
      this.skyA.material.uniforms.hor.value.setRGB(0.95 - k * 0.35, 0.75 - k * 0.2, 0.54 + k * 0.3);
      this.skyA.material.uniforms.top.value.setRGB(0.36 - k * 0.2, 0.5 - k * 0.3, 0.7 - k * 0.2);
      this.pillar.visible = true;
      this.pillar.material.uniforms.k.value = k * 0.9;
      this.pillar.material.uniforms.t.value = t;
      this.pillarLight.intensity = k * 40;
    }
    // camera: crane, follow, then a low look up into the light
    let P, Lk;
    if (t < 5) { const a = t / 5; P = new THREE.Vector3(20 - a * 10, 10 - a * 5, 36 - a * 4); Lk = new THREE.Vector3(0, 1.2, 18 - a * 4); }
    else if (t < 14.5) { P = hp.clone().add(new THREE.Vector3(2.4, 1.85, 4.2)); Lk = hp.clone().add(new THREE.Vector3(0, 1.3, -3)); }
    else if (t < 16.5) { P = hp.clone().add(new THREE.Vector3(2.2, 1.6, -3.2)); Lk = hp.clone().add(new THREE.Vector3(0, 1.4, 0)); }
    else { const a = Math.min(1, (t - 16.5) / 5); P = hp.clone().add(new THREE.Vector3(2.6 + a, 0.7, 1.2 + a * 2)); Lk = new THREE.Vector3(-2.4, 2 + a * 9, -6); }
    this.camPos.lerp(P, this.snap ? 1 : Math.min(1, dt * 2.2)); this.camLook.lerp(Lk, this.snap ? 1 : Math.min(1, dt * 2.6));
    cam.position.copy(this.camPos); cam.lookAt(this.camLook);
    au.setAmbient?.({ rain: 0, night: false, indoor: false, dungeon: false, tavern: false });
  }

  // ------------------------------------------------ scene 2: the encounter
  async _toDivine() {
    if (this.phase !== 'ordinary' || this._leaving) return;
    this._leaving = true;
    this.game.audio.play('flash');
    await this.cine.fade(true, '#fff8ea', 1400);
    this.cine.subtitle('');
    this._buildDivine();
    this._disposeScene(this.sceneA);
    this.phase = 'divine';
    this.t = 0;
    this.game.audio.setMood('divine');
    this.cine.skipVisible(true);
    await this.cine.fade(false, '#fff8ea', 2600);
    setTimeout(() => this._node('start'), 1200);
  }
  _buildDivine() {
    const S = new THREE.Scene();
    this.sceneB = S; this.scene = S;
    S.environment = this.game.scene.environment;
    S.environmentIntensity = 0.35;
    S.fog = new THREE.FogExp2(0x0d1328, 0.028);
    this.skyB = skyDome(0x050816, 0x1e2a52, 0x070a14);
    S.add(this.skyB);
    // stars
    const sg = new THREE.BufferGeometry(), sp = new Float32Array(1500 * 3);
    for (let i = 0; i < 1500; i++) { const v = new THREE.Vector3().randomDirection(); v.y = Math.abs(v.y) * 0.9 + 0.05; v.normalize().multiplyScalar(380); sp.set([v.x, v.y, v.z], i * 3); }
    sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    S.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xcfd8ff, size: 1.3, sizeAttenuation: false, fog: false })));
    S.add(new THREE.HemisphereLight(0x8aa0ff, 0x101020, 0.5));
    const key = new THREE.DirectionalLight(0xffe7c4, 2.2); key.position.set(4, 14, 6); key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 40 });
    S.add(key);
    const rim = new THREE.DirectionalLight(0x8fb0ff, 1.4); rim.position.set(-6, 5, -8); S.add(rim);
    // still, mirror-like water to the horizon
    const water = new THREE.Mesh(new THREE.CircleGeometry(160, 64), new THREE.MeshPhysicalMaterial({ color: 0x0a1222, roughness: 0.06, metalness: 0.4, clearcoat: 1, clearcoatRoughness: 0.05 }));
    water.rotation.x = -Math.PI / 2; water.receiveShadow = true; S.add(water);
    // circular stone dais with a slowly turning ring of light
    const stone = pbr('plaster', { color: 0xe8e2d4 });
    const dais = new THREE.Mesh(new THREE.CylinderGeometry(6, 6.4, 0.42, 64), stone); dais.position.y = 0.21; dais.receiveShadow = true; dais.castShadow = true; S.add(dais);
    const step = new THREE.Mesh(new THREE.CylinderGeometry(6.9, 7.3, 0.2, 64), stone); step.position.y = 0.1; step.receiveShadow = true; S.add(step);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xffd79a, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
    this.rings = [5.4, 3.1].map((r, i) => { const m = new THREE.Mesh(new THREE.RingGeometry(r, r + 0.06 + i * 0.03, 96), ringMat); m.rotation.x = -Math.PI / 2; m.position.y = 0.44; S.add(m); return m; });
    // runes around the outer ring
    this.runes = new THREE.Group();
    for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; const r = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.4), ringMat); r.rotation.x = -Math.PI / 2; r.rotation.z = -a; r.position.set(Math.cos(a) * 4.6, 0.445, Math.sin(a) * 4.6); this.runes.add(r); }
    S.add(this.runes);
    // broken pillars and floating stone around the dais
    const pil = new THREE.MeshStandardMaterial({ color: 0xbdb6a8, roughness: 0.85 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2, h = i % 3 === 0 ? 3.2 : 7.5;
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, h, 14), pil); c.position.set(Math.cos(a) * 9.5, h / 2, Math.sin(a) * 9.5); c.castShadow = true; c.receiveShadow = true; S.add(c);
    }
    this.floaters = [];
    for (let i = 0; i < 9; i++) {
      const p = makeProp(['Rock_1', 'Rock_2', 'Rock_3'][i % 3], { scale: 0.9 + Math.random() * 1.4 });
      let a = Math.random() * Math.PI * 2; if (Math.abs(Math.atan2(Math.sin(a + Math.PI / 2), Math.cos(a + Math.PI / 2))) < 0.8) a += 1.6; const r = 22 + Math.random() * 16;
      p.position.set(Math.cos(a) * r, 4 + Math.random() * 9, Math.sin(a) * r);
      p.rotation.set(Math.random(), Math.random() * 6, Math.random());
      p.traverse((n) => { if (n.isMesh) n.castShadow = true; });
      S.add(p); this.floaters.push({ p, a, r, y: p.position.y, s: 0.02 + Math.random() * 0.03 });
    }
    // god rays from above
    this.shafts = [];
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.6 + i * 0.25, 2.4 + i * 0.5, 34, 24, 1, true), shaftMaterial(i < 2 ? 0xffe6bb : 0xaec2ff, i < 2 ? 0.3 : 0.14));
      m.position.set((i - 2.5) * 2.2, 17, -2 + (i % 2) * 2.5); m.rotation.z = (i - 2.5) * 0.06; m.rotation.x = 0.12;
      S.add(m); this.shafts.push(m);
    }
    this.motes = this._motes(S, 500, new THREE.Vector3(0, 1.5, 0), 14, 0xffe8c0, 0.09);
    // the Creator: tall, hooded, robed in light; the face stays in shadow
    // alabaster-and-light figure: textures removed, surface relief (normal maps) kept
    const god = new HumanCharacter({ body: 'mage', showHelmet: true, alt: false, scale: 1.3 });
    for (const m of god.mats) {
      m.map = null; m.color.set(/Eye/.test(m.name) ? '#fffaf0' : '#efe8dc');
      m.roughness = 0.45; m.metalness = 0;
      m.emissive.set('#ffd9a6'); m.emissiveIntensity = 0.1;
      if (m.sheen !== undefined) { m.sheen = 0.6; m.sheenColor?.set('#fff0d0'); }
      m.needsUpdate = true;
    }
    god.root.position.set(0, 0.95, -1.6); god.root.rotation.y = 0;
    god._play('Idle_Loop', 0);
    S.add(god.root); this.god = god;
    const halo = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.018, 8, 96), new THREE.MeshBasicMaterial({ color: 0xffe2a8 }));
    halo.position.set(0, 3.15, -1.95); S.add(halo); this.halo = halo;
    const aura = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color: 0xffdca0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.85 }));
    aura.position.set(0, 2.8, -2.1); aura.scale.set(5.5, 6.5, 1); S.add(aura); this.aura = aura;
    const gl = new THREE.PointLight(0xffd7a0, 22, 14, 1.6); gl.position.set(0, 2.6, -0.4); S.add(gl); this.godLight = gl;
    // the protagonist, as they were
    this.hero2 = new HumanCharacter({ body: 'peasant_m', hair: 'simpleparted', hairColor: '#3a2616' });
    this.hero2.root.position.copy(this.previewSpot); this.hero2.root.rotation.y = Math.PI;
    this.hero2._play('Idle_Loop', 0);
    S.add(this.hero2.root);
    this.shot = 'wide';
    this.camPos = new THREE.Vector3(0, 4.5, 18); this.camLook = new THREE.Vector3(0, 2, 0);
  }
  _updDivine(dt) {
    const t = this.t, cam = this.game.camera;
    this.god.root.position.y = 0.95 + Math.sin(t * 0.8) * 0.08;
    this.god._play(this.speaking ? 'Idle_Talking_Loop' : 'Idle_Loop', 0.6);
    this.god.mixer.update(dt * 0.85);
    if (this.hero2.root.visible) this.hero2.mixer.update(dt);
    this.halo.rotation.z += dt * 0.15;
    this.halo.position.y = this.god.root.position.y + 2.2;
    this.aura.material.opacity = 0.75 + Math.sin(t * 1.3) * 0.1;
    this.rings[0].rotation.z += dt * 0.05; this.rings[1].rotation.z -= dt * 0.09; this.runes.rotation.y += dt * 0.03;
    for (const s of this.shafts) s.material.uniforms.t.value = t;
    for (const f of this.floaters) { f.a += f.s * dt; f.p.position.set(Math.cos(f.a) * f.r, f.y + Math.sin(t * 0.4 + f.r) * 0.4, Math.sin(f.a) * f.r); f.p.rotation.y += dt * 0.05; }
    this._driftMotes(this.motes, dt, 0.18);
    // camera shots
    const hero = this.previewSpot, godP = this.god.root.position;
    let P, L;
    if (this.phase === 'create') return;
    if (this.shot === 'wide') { const a = t * 0.05; P = new THREE.Vector3(Math.sin(a) * 11, 3.2, 12 + Math.cos(a) * 2); L = new THREE.Vector3(0, 2.2, 0); }
    else if (this.shot === 'god') { P = new THREE.Vector3(hero.x + 0.75, hero.y + 1.78, hero.z + 1.5); L = new THREE.Vector3(godP.x, godP.y + 2.0, godP.z); }
    else if (this.shot === 'hero') { P = new THREE.Vector3(hero.x - 0.6, hero.y + 1.85, hero.z - 2.2); L = new THREE.Vector3(hero.x, hero.y + 1.55, hero.z); }
    else { P = new THREE.Vector3(2.2, 1.0, 7.5); L = new THREE.Vector3(0, 2.6, -1.6); }   // low, looking up at the Creator
    this.camPos.lerp(P, this.snap ? 1 : Math.min(1, dt * 1.4)); this.camLook.lerp(L, this.snap ? 1 : Math.min(1, dt * 1.8));
    cam.position.copy(this.camPos); cam.lookAt(this.camLook);
  }
  // ---------------------------------------------------------- dialogue
  _say(text, shot, then, options) {
    this.shot = shot; this.speaking = true;
    this.cine.say({ who: GOD, text, then: () => { this.speaking = false; then?.(); }, options: options?.map((o) => ({ ...o, then: () => { this.speaking = false; o.then(); } })) });
  }
  _node(id) {
    const g = this.game;
    if (id === 'start') {
      this.cine.skipVisible(false);
      g.audio.play('divine');
      return this._say('Qo\'rqma. Vaqt to\'xtagani yo\'q — u shunchaki seni kutib turibdi.', 'low', null, [
        { text: 'Sen kimsan?', then: () => this._say('Menga ko\'p nom berishgan. Men — olamlarni to\'qigan Ovozman. Sen meni Yaratuvchi deb atashing mumkin.', 'god', () => this._node('world')) },
        { text: 'Men... o\'ldimmi?', then: () => this._say('Yo\'q. Taning o\'sha oqshom, uyingning ostonasida qoldi. Ruhing esa — men bilan, ikki dunyo chegarasida.', 'god', () => this._node('world')) },
        { text: '(Indamay qarab turish)', then: () => this._say('Sukut — dono javob. Ko\'pchilik avval qichqiradi.', 'god', () => this._node('world')) },
      ]);
    }
    if (id === 'world') return this._say('Uzoqda Aetherfall degan dunyo bor. Uning yuragi so\'nib bormoqda — va unga yangi qalb kerak.', 'wide', () => this._node('origin'));
    if (id === 'origin') {
      this.cine.skipVisible(false);
      return this._say('Ayt-chi, o\'z dunyongda kim eding?', 'god', null, Object.entries(ORIGINS).map(([k, o]) => ({ text: o.text, then: () => { this.origin = k; this._say(o.reply, 'god', () => this._node('vow')); } })));
    }
    if (id === 'vow') return this._say('Nega qaytishni xohlaysan?', 'hero', null, Object.entries(VOWS).map(([k, v]) => ({ text: v.text, then: () => { this.vow = k; this._say(v.reply, 'god', () => this._node('shape')); } })));
    if (id === 'shape') return this._say('Unda yangi qiyofangni o\'zing tanla. Eski taning o\'sha oqshomda qoladi.', 'god', () => this._openCreation());
  }
  _openCreation() {
    const g = this.game;
    this.phase = 'create';
    this.cine.letterbox(false);
    this.hero2.root.visible = false;
    g.previewYaw = 0; g.previewZoom = 1; g.previewCam = 'body';
    g.audio.play('flash');
    const o = ORIGINS[this.origin || 'farmer'];
    const gender = g.ui.creation.state.gender === 'female' ? 'f' : 'm';
    g.ui.creation.show({ prologue: true, classId: o.classId, body: o.body[gender] });
  }
  onCreated(data) {
    const g = this.game;
    g.ui.creation.hide();
    this.created = data;
    this.phase = 'divine';
    this.cine.letterbox(true);
    // the new body stays on the dais; the Creator speaks the name
    this.shot = 'hero';
    this._say(`${data.name}... Yaxshi ism. Aetherfall seni kutmoqda.`, 'hero', () => this._say('Endi — uyg\'on.', 'low', () => this._finish()));
  }
  async _finish() {
    const g = this.game;
    g.audio.play('flash');
    await this.cine.fade(true, '#fff8ea', 1600);
    g.clearPreview();
    this._disposeScene(this.sceneB);
    this.active = false;
    this.cine.letterbox(false);
    const d = this.created;
    g.startNew({ ...d, prologue: { origin: this.origin || 'farmer', perk: this.vow || 'guardian' } });
    await this.cine.fade(false, '#fff8ea', 200);
    this.cine.show(false);
  }
  _disposeScene(S) {
    if (!S) return;
    // geometry is shared with the asset cache (props, characters): only detach
    S.clear();
  }
}
