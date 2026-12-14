import { el, esc } from './dom.js';
import { CLASSES, CLASS_ORDER, RESOURCE } from '../data/classes.js';
import { WEAPON_TYPES } from '../data/items.js';
import { Assets } from '../assets/AssetManager.js';
import { defaultLook } from '../player/Player.js';
import { BODY_PRESETS, BODY_NAMES, HAIRSTYLES, HAIR_NAMES, HAIR_COLORS } from '../assets/humans.js';
import { FACE_KEYS, FACE_NAMES } from '../player/faceMorph.js';

const HUMAN_BODIES = ['knight', 'barbarian', 'mage', 'rogue', 'rogue_hooded', 'peasant_m', 'peasant_f'];
const OUTFIT_NAMES = { knight: 'Sayyoh kiyimi', barbarian: 'Ovchi kiyimi', mage: 'Kapyushonli chopon', rogue: 'Sayyoh kiyimi', rogue_hooded: 'Kapyushonli plash', peasant_m: 'Oddiy kiyim', peasant_f: 'Oddiy kiyim' };
const NAME_POOL = ['Akira', 'Ren', 'Yuna', 'Shiro', 'Temur', 'Kaito', 'Nilufar', 'Sora', 'Jahongir', 'Hikari', 'Zarina', 'Ryu'];
// skin tone = base albedo texture (light/dark) x tint
export const SKIN_TONES = [
  { skin: 'light', tint: '#ffffff', sw: '#f1d2bd' }, { skin: 'light', tint: '#f0d2bd', sw: '#e2b99b' }, { skin: 'light', tint: '#e2b896', sw: '#cf9f7b' },
  { skin: 'dark', tint: '#ffffff', sw: '#b88566' }, { skin: 'dark', tint: '#d9ae8e', sw: '#946447' }, { skin: 'dark', tint: '#a9806a', sw: '#6e4a36' },
];
const rnd = (a, b) => a + Math.random() * (b - a);
const DYES = ['#c9c2b4', '#8b2f2a', '#2f4a7a', '#3e5a34', '#5b3a6e', '#3a3a40', '#a8823c'];
const getK = (o, k) => k.split('.').reduce((a, p) => a?.[p], o);
const setK = (o, k, v) => { const ps = k.split('.'); const last = ps.pop(); ps.reduce((a, p) => a[p], o)[last] = v; };

export class CharacterCreation {
  constructor(ui) {
    this.ui = ui;
    this.game = ui.game;
    this.state = { name: '', gender: 'male', classId: 'swordsman', body: 'knight', showHelmet: 'on', alt: 'off', hair: 'default', hairColor: '#3a2616', beard: 'default', tone: 3, heightScale: 1, build: 1, finish: 'steel', wear: { top: 'ranger', legs: 'ranger', feet: 'ranger', topAlt: 'off', legsAlt: 'off', feetAlt: 'off', pauldron: 'on', bracers: 'on', belt: 'on', dye: 'none' }, face: Object.fromEntries(FACE_KEYS.map((k) => [k, 0])) };
    this.bodyTouched = false;
    this.prologue = false;
  }
  get style() { return CLASSES[this.state.classId].weapon; }
  // opts: { prologue, classId, body } — the divine encounter pre-selects from the player's origin
  show(opts = {}) {
    this.prologue = !!opts.prologue;
    if (opts.classId) this.state.classId = opts.classId;
    if (opts.body) { this.state.body = opts.body; this.bodyTouched = true; this._wearFromBody(); }
    if (!this.root) this._build();
    this.root.classList.toggle('prologue', this.prologue);
    this.root.querySelector('h2.ttl').textContent = this.prologue ? 'YANGI QIYOFA' : 'QAHRAMON YARATISH';
    this.root.querySelector('[data-a=back]').style.display = this.prologue ? 'none' : '';
    this.root.querySelector('[data-a=go]').textContent = this.prologue ? 'Qayta tug\'ilish' : 'Dunyoga kirish';
    this.root.classList.remove('hidden');
    this._update();
    setTimeout(() => this.root.querySelector('input').focus(), 50);
  }
  hide() { this.root?.classList.add('hidden'); }
  _build() {
    const s = this.state;
    const slider = (k, label, min, max, val) => `<div class="sl"><span>${label}</span><input type="range" data-s="${k}" min="${min}" max="${max}" value="${val}"><b data-sv="${k}"></b></div>`;
    this.root = el(`<div id="creation" class="hidden">
      <div class="left">
        <div class="panel scroll">
          <h2 class="ttl">QAHRAMON YARATISH</h2>
          <label class="f">Ism</label>
          <div style="display:flex;gap:6px"><input type="text" maxlength="16" placeholder="Ism kiriting" /><button class="btn small" data-a="rand" title="Tasodifiy ism">🎲</button></div>
          <div class="ctabs"><button data-t="body" class="on">Gavda</button><button data-t="face">Yuz</button><button data-t="hair">Soch</button><button data-t="wear">Kiyim</button></div>
          <div class="ctab" data-tab="body">
            <label class="f">Jins</label>
            <div class="seg" data-k="gender"><button data-v="male">Erkak</button><button data-v="female">Ayol</button></div>
            <label class="f">Teri rangi</label>
            <div class="swatches" data-k="tone">${SKIN_TONES.map((t, i) => `<div class="swatch" data-v="${i}" style="background:${t.sw}"></div>`).join('')}</div>
            <label class="f">Tana proporsiyalari</label>
            ${slider('heightScale', 'Bo\'y', 94, 106, 100)}${slider('build', 'Gavda', 92, 110, 100)}
          </div>
          <div class="ctab hidden" data-tab="face">
            <label class="f">Yuz tuzilishi</label>
            ${FACE_KEYS.map((k) => slider('face.' + k, FACE_NAMES[k], -100, 100, 0)).join('')}
            <div class="muted" style="font-size:11px;margin-top:6px">Yuz shakli real vaqtda 3D modelda o'zgaradi. Sichqoncha bilan personajni aylantiring, g'ildirak bilan yaqinlashtiring.</div>
          </div>
          <div class="ctab hidden" data-tab="hair">
            <label class="f">Soch turmagi</label>
            <div class="seg wrap" data-k="hair"></div>
            <label class="f">Soch rangi</label><div class="swatches" data-k="hairColor">${HAIR_COLORS.map((c) => `<div class="swatch" data-v="${c}" style="background:${c}"></div>`).join('')}</div>
            <div class="beardrow"><label class="f">Soqol</label>
            <div class="seg" data-k="beard"><button data-v="default">Kiyim bo'yicha</button><button data-v="on">Bor</button><button data-v="off">Yo'q</button></div></div>
          </div>
          <div class="ctab hidden" data-tab="wear">
            <label class="f">Boshlang'ich kiyim</label>
            <div class="seg wrap" data-k="body"></div>
            <label class="f">Ustki kiyim (ko'ylak va yenglar)</label>
            <div class="seg" data-k="wear.top"><button data-v="ranger">Sayyoh</button><button data-v="peasant">Oddiy</button></div>
            <div class="seg" data-k="wear.topAlt"><button data-v="off">1-rang</button><button data-v="on">2-rang</button></div>
            <label class="f">Shim</label>
            <div class="seg" data-k="wear.legs"><button data-v="ranger">Sayyoh</button><button data-v="peasant">Oddiy</button></div>
            <div class="seg" data-k="wear.legsAlt"><button data-v="off">1-rang</button><button data-v="on">2-rang</button></div>
            <label class="f">Poyabzal</label>
            <div class="seg" data-k="wear.feet"><button data-v="ranger">Etik</button><button data-v="peasant">Oddiy</button></div>
            <label class="f">Aksessuarlar</label>
            <div class="seg wrap"><button class="tg" data-tg="pauldron">Yelka zirhi</button><button class="tg" data-tg="bracers">Bilakuzuk</button><button class="tg" data-tg="belt">Kamarlar</button></div>
            <label class="f">Bo'yoq</label>
            <div class="swatches" data-k="wear.dye"><div class="swatch none" data-v="none" title="Asl rang"></div>${DYES.map((d) => `<div class="swatch" data-v="${d}" style="background:${d}"></div>`).join('')}</div>
            <label class="f">Qurol bezagi</label>
            <div class="seg wrap" data-k="finish"><button data-v="steel">Po'lat</button><button data-v="silver">Kumush</button><button data-v="gold">Oltin</button><button data-v="bronze">Bronza</button><button data-v="dark">Qora</button></div>
            <label class="f">Kapyushon</label>
            <div class="seg" data-k="showHelmet"><button data-v="on">Kiyish</button><button data-v="off">Yechish</button></div>
            <div class="cglb"><label class="f">O'z modelingiz (.glb)</label>
            <div style="display:flex;gap:6px;align-items:center"><button class="btn small" data-a="upload">📁 GLB yuklash</button><span class="muted glbinfo" style="font-size:11px">Unreal/Quaternius skeletli GLB</span></div>
            <input type="file" accept=".glb,.gltf" class="hidden glbfile" /></div>
          </div>
          <div style="display:flex;gap:6px;margin-top:12px"><button class="btn small" data-a="randlook" style="flex:1">🎲 Tasodifiy qiyofa</button><button class="btn small" data-a="resetface">↺ Yuzni tiklash</button></div>
        </div>
        <div class="actions"><button class="btn" data-a="back">Orqaga</button><button class="btn primary" data-a="go">Dunyoga kirish</button></div>
      </div>
      <div class="camctl"><button data-cam="face">Yuz</button><button data-cam="body">Butun gavda</button><span>Sichqoncha — aylantirish · G'ildirak — yaqinlashtirish</span></div>
      <div class="right">
        <div class="panel">
          <h2>KLASS TANLANG</h2>
          <div class="class-grid">${CLASS_ORDER.map((id) => `<div class="class-card" data-c="${id}"><div class="ic">${CLASSES[id].icon}</div><div class="nm">${CLASSES[id].name}</div></div>`).join('')}</div>
        </div>
        <div class="panel class-info"></div>
      </div>
    </div>`);
    this.ui.root.appendChild(this.root);
    const input = this.root.querySelector('input[type=text]');
    input.addEventListener('input', () => { s.name = input.value.replace(/[^\p{L}\p{N} _-]/gu, ''); });
    this.root.addEventListener('click', (e) => {
      const t = e.target;
      const grp = t.closest('[data-k]');
      if (grp && t.dataset.v !== undefined) {
        const k = grp.dataset.k;
        setK(s, k, k === 'tone' ? Number(t.dataset.v) : t.dataset.v);
        if (k === 'body') { this.bodyTouched = true; this._wearFromBody(); }
        if (k === 'gender') { s.body = this.bodyTouched && BODY_PRESETS[s.body]?.gender === (s.gender === 'female' ? 'f' : 'm') ? s.body : defaultLook(s.classId, s.gender).body; s.hair = 'default'; this._wearFromBody(); }
        this.game.audio.play('click');
        this._update();
      }
      if (t.dataset.tg) { s.wear[t.dataset.tg] = s.wear[t.dataset.tg] === 'on' ? 'off' : 'on'; this.game.audio.play('click'); this._update(); }
      if (t.dataset.t) {
        this.root.querySelectorAll('.ctabs button').forEach((b) => b.classList.toggle('on', b === t));
        this.root.querySelectorAll('.ctab').forEach((c) => c.classList.toggle('hidden', c.dataset.tab !== t.dataset.t));
        if (t.dataset.t === 'face' || t.dataset.t === 'hair') this.game.previewCam = 'face';
        else this.game.previewCam = 'body';
      }
      if (t.dataset.cam) this.game.previewCam = t.dataset.cam;
      const card = t.closest('.class-card');
      if (card) { s.classId = card.dataset.c; if (!this.bodyTouched) { s.body = defaultLook(s.classId, s.gender).body; this._wearFromBody(); } this.game.audio.play('click'); this._update(); }
      if (t.dataset.a === 'upload') this.root.querySelector('.glbfile').click();
      if (t.dataset.a === 'rand') { s.name = NAME_POOL[Math.floor(Math.random() * NAME_POOL.length)]; input.value = s.name; }
      if (t.dataset.a === 'randlook') this._randomLook();
      if (t.dataset.a === 'resetface') { for (const k of FACE_KEYS) s.face[k] = 0; this._syncSliders(); this._update(); }
      if (t.dataset.a === 'back') this.ui.backToTitle();
      if (t.dataset.a === 'go') this._go();
    });
    // sliders: face values update the morph live; body values rebuild on release
    this.root.querySelectorAll('input[type=range]').forEach((r) => {
      r.addEventListener('input', () => {
        const k = r.dataset.s, v = Number(r.value);
        if (k.startsWith('face.')) { s.face[k.slice(5)] = v / 100; this.game.previewModel?.setFace?.({ ...s.face }); }
        else s[k] = v / 100;
        this._syncSliders();
      });
      r.addEventListener('change', () => { if (!r.dataset.s.startsWith('face.')) this._update(); });
    });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') this._go(); });
    const file = this.root.querySelector('.glbfile');
    file.addEventListener('change', async () => {
      const f = file.files[0];
      if (!f) return;
      const info = this.root.querySelector('.glbinfo');
      info.textContent = 'Yuklanmoqda...';
      try {
        await Assets.setCustomBody(f);
        s.body = 'custom'; this.bodyTouched = true;
        info.textContent = `✓ ${f.name} yuklandi`;
        this._update();
      } catch (err) { console.warn(err); info.textContent = '✗ Faylni o\'qib bo\'lmadi'; }
    });
    // orbit the 3D preview: drag anywhere outside the panels, wheel to zoom
    let drag = null;
    const canvas = this.game.canvas;
    canvas.addEventListener('pointerdown', (e) => { if (this.root.classList.contains('hidden')) return; drag = e.clientX; });
    window.addEventListener('pointerup', () => { drag = null; });
    window.addEventListener('pointermove', (e) => { if (drag == null) return; this.game.previewYaw = (this.game.previewYaw || 0) + (e.clientX - drag) * 0.01; drag = e.clientX; });
    canvas.addEventListener('wheel', (e) => { if (this.root.classList.contains('hidden')) return; this.game.previewZoom = Math.min(1.6, Math.max(0.55, (this.game.previewZoom || 1) * (e.deltaY > 0 ? 1.08 : 0.92))); }, { passive: true });
  }
  // a body preset sets every clothing slot; the player can then change slots one by one
  _wearFromBody() {
    const p = BODY_PRESETS[this.state.body];
    if (!p) return;
    const o = p.outfit || 'ranger', a = p.alt ? 'on' : 'off', acc = o === 'ranger' ? 'on' : 'off';
    Object.assign(this.state.wear, { top: o, legs: o, feet: o, topAlt: a, legsAlt: a, feetAlt: a, pauldron: acc, bracers: acc, belt: acc });
  }
  _randomLook() {
    const s = this.state;
    for (const k of FACE_KEYS) s.face[k] = Math.round(rnd(-0.7, 0.7) * 100) / 100;
    s.tone = Math.floor(Math.random() * SKIN_TONES.length);
    s.hairColor = HAIR_COLORS[Math.floor(Math.random() * HAIR_COLORS.length)];
    const g = BODY_PRESETS[s.body]?.gender || 'm';
    s.hair = HAIRSTYLES[g][Math.floor(Math.random() * HAIRSTYLES[g].length)];
    s.heightScale = Math.round(rnd(0.96, 1.04) * 100) / 100;
    s.build = Math.round(rnd(0.95, 1.06) * 100) / 100;
    if (g === 'm') s.beard = Math.random() < 0.4 ? 'on' : 'off';
    this._syncSliders();
    this._update();
  }
  _syncSliders() {
    const s = this.state;
    this.root.querySelectorAll('input[type=range]').forEach((r) => {
      const k = r.dataset.s, v = k.startsWith('face.') ? s.face[k.slice(5)] : s[k];
      r.value = Math.round(v * 100);
      const lab = this.root.querySelector(`[data-sv="${k}"]`);
      if (lab) lab.textContent = k.startsWith('face.') ? (v > 0 ? '+' : '') + Math.round(v * 100) : k === 'heightScale' ? `${Math.round(178 * v * (BODY_PRESETS[s.body]?.gender === 'f' ? 0.95 : 1))} sm` : Math.round(v * 100) + '%';
    });
  }
  look(live = true) {
    const s = this.state;
    const tone = SKIN_TONES[s.tone] || SKIN_TONES[3];
    const L = { body: s.body, showHelmet: s.showHelmet === 'on', hairColor: s.hairColor, skin: tone.skin, skinTint: tone.tint, heightScale: s.heightScale, build: s.build, face: { ...s.face } };
    if (live) L.face._live = true;
    const w = s.wear;
    if (BODY_PRESETS[s.body]) L.wear = { top: w.top, legs: w.legs, feet: w.feet, topAlt: w.topAlt === 'on', legsAlt: w.legsAlt === 'on', feetAlt: w.feetAlt === 'on', pauldron: w.pauldron === 'on', bracers: w.bracers === 'on', belt: w.belt === 'on', dye: w.dye === 'none' ? null : w.dye };
    if (s.finish !== 'steel') L.weaponFinish = s.finish;
    if (s.hair !== 'default') L.hair = s.hair;
    if (s.beard !== 'default') L.beard = s.beard === 'on';
    return L;
  }
  _update() {
    const s = this.state, c = CLASSES[s.classId];
    const want = s.gender === 'female' ? 'f' : 'm';
    const bodies = [...HUMAN_BODIES.filter((b) => BODY_PRESETS[b].gender === want), ...Assets.customBodies()];
    if (!bodies.includes(s.body)) s.body = bodies[0];
    this.root.querySelector('[data-k=body]').innerHTML = bodies.map((b) => `<button data-v="${b}">${b === 'custom' ? 'Yuklangan GLB' : b === 'custom_file' ? 'Fayldan GLB' : OUTFIT_NAMES[b] || BODY_NAMES[b]}</button>`).join('');
    const g = BODY_PRESETS[s.body]?.gender || 'm';
    if (s.hair !== 'default' && !HAIRSTYLES[g].includes(s.hair)) s.hair = 'default';
    this.root.querySelector('[data-k=hair]').innerHTML = `<button data-v="default">Kiyimga mos</button>` + HAIRSTYLES[g].map((h) => `<button data-v="${h}">${HAIR_NAMES[h]}</button>`).join('');
    this.root.querySelector('.beardrow').style.display = g === 'm' ? '' : 'none';
    this.root.querySelector('.cglb').style.display = this.prologue ? 'none' : '';
    this.root.querySelectorAll('[data-k]').forEach((grp) => grp.querySelectorAll('[data-v]').forEach((b) => b.classList.toggle('on', String(getK(s, grp.dataset.k)) === b.dataset.v)));
    this.root.querySelectorAll('[data-tg]').forEach((b) => b.classList.toggle('on', s.wear[b.dataset.tg] === 'on'));
    this.root.querySelectorAll('.class-card').forEach((b) => b.classList.toggle('on', b.dataset.c === s.classId));
    this._syncSliders();
    const max = { hp: 230, atk: 26, def: 16, crit: 0.18, spd: 7.9 };
    const bar = (lbl, v, m) => `<div class="statbar"><span>${lbl}</span><div class="b"><i style="width:${Math.round((v / m) * 100)}%"></i></div></div>`;
    this.root.querySelector('.class-info').innerHTML = `
      <h2 style="margin-bottom:4px">${c.icon} ${c.name}</h2>
      <div class="muted">Qurol: ${c.allowed.map((w) => WEAPON_TYPES[w].name).join(' / ')}${c.offhand ? ' + Qalqon' : ''} · Resurs: <span style="color:${RESOURCE[c.resource].color}">${RESOURCE[c.resource].name}</span></div>
      <div class="desc">${esc(c.desc)}</div>
      ${bar('HP', c.base.hp, max.hp)}${bar('Hujum', c.base.atk, max.atk)}${bar('Himoya', c.base.def, max.def)}${bar('Krit', c.base.crit, max.crit)}${bar('Tezlik', c.base.spd, max.spd)}
      <h3>Skillar</h3>
      <div class="skill-preview">${c.skills.map((sk) => `<div title="${esc(sk.name)} (Lv ${sk.unlock}): ${esc(sk.desc)}">${sk.icon}</div>`).join('')}</div>`;
    this.game.setPreview({ classId: s.classId, gender: s.gender, look: this.look() });
  }
  _go() {
    const s = this.state;
    const name = s.name.trim();
    if (name.length < 2) { this.ui.toast('Iltimos, ism kiriting (kamida 2 ta harf)'); this.root.querySelector('input[type=text]').focus(); return; }
    this.game.audio.play('levelup');
    const data = { name, gender: s.gender, classId: s.classId, look: this.look(false) };
    if (this.prologue) this.game.prologue.onCreated(data);
    else this.game.startNew(data);
  }
}
