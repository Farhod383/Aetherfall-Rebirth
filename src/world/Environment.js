import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { Assets } from '../assets/AssetManager.js';
import { clamp, lerp, smoothstep, pick } from '../core/utils.js';

// Day/night cycle, atmospheric sky, image-based lighting, weather.
// One in-game day lasts DAY_LENGTH real seconds.
export const DAY_LENGTH = 24 * 60; // 24 minutes
const WEATHERS = [
  { id: 'clear', name: 'Ochiq havo', w: 5, fog: 1, light: 1, rain: 0, cloud: 0.1 },
  { id: 'cloudy', name: 'Bulutli', w: 3, fog: 0.75, light: 0.78, rain: 0, cloud: 0.6 },
  { id: 'rain', name: 'Yomg\'ir', w: 2, fog: 0.5, light: 0.55, rain: 1, cloud: 0.9 },
  { id: 'storm', name: 'Momaqaldiroq', w: 1, fog: 0.4, light: 0.42, rain: 1.6, cloud: 1 },
  { id: 'fog', name: 'Tuman', w: 1, fog: 0.28, light: 0.7, rain: 0, cloud: 0.5 },
];

export class Environment {
  constructor(world) {
    this.world = world;
    this.game = world.game;
    const s = world.scene;
    this.time = 0.36; // 0..1 (0.25 = sunrise, 0.5 = noon, 0.75 = sunset)
    this.weather = WEATHERS[0];
    this.weatherTarget = WEATHERS[0];
    this.weatherMix = 1;
    this.weatherTimer = 240;
    this.lightning = 0;

    // image based lighting from the HDRI
    const hdr = Assets.texture('sky', 'hdr');
    if (hdr) {
      const pm = new THREE.PMREMGenerator(this.game.renderer);
      this.envMap = pm.fromEquirectangular(hdr).texture;
      s.environment = this.envMap;
      pm.dispose();
    }
    // physical sky (Preetham)
    this.sky = new Sky();
    this.sky.scale.setScalar(4000);
    const u = this.sky.material.uniforms;
    u.turbidity.value = 6; u.rayleigh.value = 1.6; u.mieCoefficient.value = 0.004; u.mieDirectionalG.value = 0.82;
    this.sky.material.depthWrite = false;
    s.add(this.sky);
    // stars
    const sg = new THREE.BufferGeometry();
    const sp = new Float32Array(1800 * 3);
    for (let i = 0; i < 1800; i++) {
      const v = new THREE.Vector3().randomDirection(); v.y = Math.abs(v.y) * 0.9 + 0.05; v.normalize().multiplyScalar(1500);
      sp.set([v.x, v.y, v.z], i * 3);
    }
    sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
    s.add(this.stars);
    // moon
    this.moon = new THREE.Mesh(new THREE.SphereGeometry(40, 16, 12), new THREE.MeshBasicMaterial({ color: 0xe8ecff, fog: false }));
    s.add(this.moon);
    // rain
    const N = 2600;
    const rg = new THREE.BufferGeometry();
    this.rainPos = new Float32Array(N * 6);
    for (let i = 0; i < N; i++) this._resetDrop(i, true);
    rg.setAttribute('position', new THREE.BufferAttribute(this.rainPos, 3));
    this.rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0xa8c4e0, transparent: true, opacity: 0.45, depthWrite: false }));
    this.rain.frustumCulled = false;
    this.rain.visible = false;
    s.add(this.rain);
    this.sunDir = new THREE.Vector3();
  }
  _resetDrop(i, any) {
    const p = this.rainPos, c = this.game.camera.position;
    const x = c.x + (Math.random() - 0.5) * 70, z = c.z + (Math.random() - 0.5) * 70, y = c.y + (any ? Math.random() * 40 - 10 : 30 + Math.random() * 10);
    p.set([x, y, z, x + 0.05, y - 0.9, z + 0.05], i * 6);
  }
  get hours() { return (this.time * 24) % 24; }
  clockText() { const h = this.hours; return `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`; }
  isNight() { const h = this.hours; return h < 5.5 || h > 19.5; }
  setWeather(id) { const w = WEATHERS.find((x) => x.id === id); if (w) { this.weatherTarget = w; this.weatherMix = 0; } }
  daylight() {
    // 0 at night, 1 at full day
    const e = Math.sin((this.time - 0.25) * Math.PI * 2);
    return smoothstep(-0.12, 0.25, e);
  }
  update(dt, focus, indoor) {
    const g = this.game, w = this.world;
    this.time = (this.time + dt / DAY_LENGTH) % 1;
    // weather state machine
    this.weatherTimer -= dt;
    if (this.weatherTimer <= 0) {
      this.weatherTimer = 180 + Math.random() * 240;
      const tot = WEATHERS.reduce((s2, x) => s2 + x.w, 0);
      let r = Math.random() * tot; let pickW = WEATHERS[0];
      for (const x of WEATHERS) { if ((r -= x.w) <= 0) { pickW = x; break; } }
      if (pickW !== this.weatherTarget) { this.weatherTarget = pickW; this.weatherMix = 0; g.ui?.chat?.system(`Ob-havo o'zgarmoqda: ${pickW.name}`); }
    }
    if (this.weatherMix < 1) { this.weatherMix = Math.min(1, this.weatherMix + dt / 25); if (this.weatherMix >= 1) this.weather = this.weatherTarget; }
    const W = (k) => lerp(this.weather[k], this.weatherTarget[k], this.weatherMix);
    const rainAmt = indoor ? 0 : W('rain');
    const lightK = W('light');
    // sun position
    const ang = (this.time - 0.25) * Math.PI * 2;
    this.sunDir.set(Math.cos(ang) * 0.6, Math.sin(ang), Math.cos(ang) * 0.35 + 0.25).normalize();
    const day = this.daylight();
    const u = this.sky.material.uniforms;
    u.sunPosition.value.copy(this.sunDir);
    u.turbidity.value = lerp(2.6, 10, W('cloud'));
    u.rayleigh.value = lerp(2.0, 3.2, W('cloud')) * (0.4 + 0.6 * day);
    this.sky.position.copy(g.camera.position);
    this.stars.position.copy(g.camera.position);
    this.stars.material.opacity = (1 - day) * (1 - W('cloud') * 0.8);
    this.moon.position.copy(g.camera.position).addScaledVector(this.sunDir, -1400);
    this.moon.visible = day < 0.6;
    // lights
    const sun = w.sun;
    const lightDir = day > 0.02 ? this.sunDir : this.sunDir.clone().negate(); // moon light at night
    w.sunOffset.copy(lightDir).multiplyScalar(110);
    const warm = smoothstep(0.0, 0.35, this.sunDir.y);
    sun.color.setRGB(1, lerp(0.62, 0.96, warm), lerp(0.42, 0.9, warm));
    if (day < 0.02) sun.color.setRGB(0.55, 0.65, 1);
    sun.intensity = (day > 0.02 ? 3.6 * day : 0.35) * lightK * (indoor ? 0.15 : 1);
    w.hemi.intensity = (0.18 + 0.42 * day) * lerp(0.75, 1, lightK) * (indoor ? 0.6 : 1);
    w.hemi.color.setRGB(lerp(0.35, 0.8, day), lerp(0.42, 0.88, day), lerp(0.7, 1, day));
    this.game.scene.environmentIntensity = (0.1 + 0.45 * day) * lerp(0.6, 1, lightK) * (indoor ? 0.35 : 1);
    // lightning flashes during storms
    if (W('rain') > 1.2 && Math.random() < dt * 0.06) { this.lightning = 0.25; g.audio.play('thunder'); }
    if (this.lightning > 0) { this.lightning -= dt; w.hemi.intensity += 3 * Math.max(0, this.lightning) * 4; }
    // fog colour follows the sky
    if (!w.inDungeon && !indoor) {
      const dayFog = new THREE.Color(0.56, 0.7, 0.86), nightFog = new THREE.Color(0.05, 0.07, 0.12), duskFog = new THREE.Color(0.85, 0.6, 0.45);
      const fogC = nightFog.clone().lerp(dayFog, day).lerp(duskFog, (1 - Math.abs(this.sunDir.y) * 3.5) * 0.35 * day > 0 ? clamp((1 - Math.abs(this.sunDir.y) * 3.5) * 0.35, 0, 0.35) : 0);
      fogC.lerp(new THREE.Color(0.55, 0.58, 0.62), W('cloud') * 0.5 * day);
      w.scene.fog.color.copy(fogC);
      // aerial perspective only far away: keep the near world crisp and saturated
      const fk = W('fog');
      const far = g.settings.viewDistance * (0.55 + 0.75 * fk);
      w.scene.fog.far = far; w.scene.fog.near = far * (0.15 + 0.5 * fk);
      this.sky.visible = true;
    } else this.sky.visible = !w.inDungeon && !indoor;
    // street lamps & windows glow at night
    const night = 1 - day;
    for (const l of w.nightLights) l.intensity = l.userData.base * night;
    for (const m of w.nightMats) m.emissiveIntensity = (m.userData.baseEI ?? 1) * (0.15 + night * 1.6);
    // rain
    this.rain.visible = rainAmt > 0.05;
    if (this.rain.visible) {
      this.rain.material.opacity = 0.25 + 0.3 * Math.min(1, rainAmt);
      const p = this.rainPos, c = g.camera.position, n = p.length / 6, fall = (28 + 10 * rainAmt) * dt;
      for (let i = 0; i < n; i++) {
        const o = i * 6;
        p[o + 1] -= fall; p[o + 4] -= fall;
        if (p[o + 4] < c.y - 15 || Math.abs(p[o] - c.x) > 40 || Math.abs(p[o + 2] - c.z) > 40) this._resetDrop(i, false);
      }
      this.rain.geometry.attributes.position.needsUpdate = true;
    }
    g.audio.setAmbient?.({ rain: rainAmt, night, indoor: !!indoor, dungeon: w.inDungeon, tavern: !!indoor && g.player?.pos.z < 40 });
  }
  weatherName() { return { clear: 'Ochiq', cloudy: 'Bulutli', rain: 'Yomg\'ir', storm: 'Momaqaldiroq', fog: 'Tuman' }[this.weatherTarget?.id] || ''; }
  setHour(h) { this.time = ((h / 24) % 1 + 1) % 1; }
  skipTime(h) { this.time = (this.time + h / 24) % 1; }
  serialize() { return { time: this.time, weather: this.weatherTarget.id }; }
  load(d) { if (d) { this.time = d.time ?? this.time; this.setWeather(d.weather); this.weather = this.weatherTarget; this.weatherMix = 1; } }
}
export { WEATHERS };
