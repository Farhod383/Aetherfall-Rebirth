import { el, esc } from './dom.js';
import { CLASSES, CLASS_ORDER, RESOURCE } from '../data/classes.js';
import { WEAPON_TYPES } from '../data/items.js';
import { CHARACTERS, PLAYABLE_BODIES } from '../assets/manifest.js';
import { Assets } from '../assets/AssetManager.js';
import { defaultLook } from '../player/Player.js';

import { BODY_PRESETS, BODY_NAMES, HAIRSTYLES, HAIR_NAMES, HAIR_COLORS } from '../assets/humans.js';
const HUMAN_BODIES = ['knight', 'barbarian', 'mage', 'rogue', 'rogue_hooded', 'peasant_m', 'peasant_f'];
const NAME_POOL = ['Akira', 'Ren', 'Yuna', 'Shiro', 'Temur', 'Kaito', 'Nilufar', 'Sora', 'Jahongir', 'Hikari', 'Zarina', 'Ryu'];

export class CharacterCreation {
  constructor(ui) {
    this.ui = ui;
    this.game = ui.game;
    this.state = { name: '', gender: 'male', classId: 'swordsman', body: 'knight', showHelmet: 'on', alt: 'off', hair: 'default', hairColor: '#3a2616', beard: 'default', skin: 'dark' };
    this.bodyTouched = false;
  }
  get style() { return CLASSES[this.state.classId].weapon; }
  show() {
    if (!this.root) this._build();
    this.root.classList.remove('hidden');
    this._update();
    setTimeout(() => this.root.querySelector('input').focus(), 50);
  }
  hide() { this.root?.classList.add('hidden'); }
  _build() {
    const s = this.state;
    this.root = el(`<div id="creation" class="hidden">
      <div class="left">
        <div class="panel">
          <h2>QAHRAMON YARATISH</h2>
          <label class="f">Ism</label>
          <div style="display:flex;gap:6px"><input type="text" maxlength="16" placeholder="Ism kiriting" /><button class="btn small" data-a="rand" title="Tasodifiy ism">🎲</button></div>
          <label class="f">Jins</label>
          <div class="seg" data-k="gender"><button data-v="male">Yigit</button><button data-v="female">Qiz</button></div>
          <label class="f">Qiyofa (3D model)</label>
          <div class="seg wrap" data-k="body"></div>
          <label class="f">Kapyushon</label>
          <div class="seg" data-k="showHelmet"><button data-v="on">Kiyish</button><button data-v="off">Yechish</button></div>
          <label class="f">Kiyim rangi</label>
          <div class="seg" data-k="alt"><button data-v="off">Asosiy</button><button data-v="on">Ikkinchi</button></div>
          <label class="f">Soch turmagi</label>
          <div class="seg wrap" data-k="hair"></div>
          <label class="f">Soch rangi</label><div class="swatches" data-k="hairColor">${HAIR_COLORS.map((c) => `<div class="swatch" data-v="${c}" style="background:${c}"></div>`).join('')}</div>
          <div class="beardrow"><label class="f">Soqol</label>
          <div class="seg" data-k="beard"><button data-v="default">Klass bo'yicha</button><button data-v="on">Bor</button><button data-v="off">Yo'q</button></div></div>
          <label class="f">Teri</label>
          <div class="seg" data-k="skin"><button data-v="dark">Bug'doyrang</button><button data-v="light">Oq</button></div>
          <label class="f">O'z modelingiz (.glb)</label>
          <div style="display:flex;gap:6px;align-items:center"><button class="btn small" data-a="upload">📁 GLB yuklash</button><span class="muted glbinfo" style="font-size:11px">Unreal/Quaternius skeletli yoki istalgan GLB</span></div>
          <input type="file" accept=".glb,.gltf" class="hidden glbfile" />
        </div>
        <div class="actions"><button class="btn" data-a="back">Orqaga</button><button class="btn primary" data-a="go">Dunyoga kirish</button></div>
      </div>
      <div class="right">
        <div class="panel">
          <h2>KLASS TANLANG</h2>
          <div class="class-grid">${CLASS_ORDER.map((id) => `<div class="class-card" data-c="${id}"><div class="ic">${CLASSES[id].icon}</div><div class="nm">${CLASSES[id].name}</div></div>`).join('')}</div>
        </div>
        <div class="panel class-info"></div>
      </div>
    </div>`);
    this.ui.root.appendChild(this.root);
    const input = this.root.querySelector('input');
    input.addEventListener('input', () => { s.name = input.value.replace(/[^\p{L}\p{N} _-]/gu, ''); });
    this.root.addEventListener('click', (e) => {
      const t = e.target;
      const grp = t.closest('[data-k]');
      if (grp && t.dataset.v !== undefined) {
        const k = grp.dataset.k;
        s[k] = t.dataset.v;
        if (k === 'body') this.bodyTouched = true;
        if (k === 'gender') { s.body = defaultLook(s.classId, s.gender).body; s.hair = 'default'; }
        this.game.audio.play('click');
        this._update();
      }
      const card = t.closest('.class-card');
      if (card) { s.classId = card.dataset.c; if (!this.bodyTouched) s.body = defaultLook(s.classId, s.gender).body; this.game.audio.play('click'); this._update(); }
      if (t.dataset.a === 'upload') this.root.querySelector('.glbfile').click();
      if (t.dataset.a === 'rand') { s.name = NAME_POOL[Math.floor(Math.random() * NAME_POOL.length)]; input.value = s.name; }
      if (t.dataset.a === 'back') this.ui.backToTitle();
      if (t.dataset.a === 'go') this._go();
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
  }
  look() {
    const s = this.state, c = CLASSES[s.classId];
    void c;
    const L = { body: s.body, showHelmet: s.showHelmet === 'on', alt: s.alt === 'on' ? true : undefined, hairColor: s.hairColor, skin: s.skin };
    if (s.hair !== 'default') L.hair = s.hair;
    if (s.beard !== 'default') L.beard = s.beard === 'on';
    if (L.alt === undefined) delete L.alt;
    return L;
  }
  _update() {
    const s = this.state, c = CLASSES[s.classId];
    const bodies = [...HUMAN_BODIES.filter((b) => (BODY_PRESETS[b].gender === 'f') === (s.gender === 'female')), ...Assets.customBodies()];
    if (!bodies.includes(s.body)) s.body = bodies[0];
    this.root.querySelector('[data-k=body]').innerHTML = bodies.map((b) => `<button data-v="${b}">${b === 'custom' ? 'Yuklangan GLB' : b === 'custom_file' ? 'Fayldan GLB' : BODY_NAMES[b]}</button>`).join('');
    const g = BODY_PRESETS[s.body]?.gender || 'm';
    if (s.hair !== 'default' && !HAIRSTYLES[g].includes(s.hair)) s.hair = 'default';
    this.root.querySelector('[data-k=hair]').innerHTML = `<button data-v="default">Asl</button>` + HAIRSTYLES[g].map((h) => `<button data-v="${h}">${HAIR_NAMES[h]}</button>`).join('');
    this.root.querySelector('.beardrow').style.display = g === 'm' ? '' : 'none';
    this.root.querySelectorAll('[data-k]').forEach((g) => g.querySelectorAll('[data-v]').forEach((b) => b.classList.toggle('on', String(s[g.dataset.k]) === b.dataset.v)));
    this.root.querySelectorAll('.class-card').forEach((b) => b.classList.toggle('on', b.dataset.c === s.classId));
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
    if (name.length < 2) { this.ui.toast('Iltimos, ism kiriting (kamida 2 ta harf)'); this.root.querySelector('input').focus(); return; }
    this.game.audio.play('levelup');
    this.game.startNew({ name, gender: s.gender, classId: s.classId, look: this.look() });
  }
}
