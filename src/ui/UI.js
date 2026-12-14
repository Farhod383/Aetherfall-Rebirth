import * as THREE from 'three';
import { HUD } from './HUD.js';
import { Chat } from './Chat.js';
import { CharacterCreation } from './CharacterCreation.js';
import { Panels } from './Panels.js';
import { Dialog } from './Dialog.js';
import { Tooltip } from './Tooltip.js';
import { Tutorial } from './Tutorial.js';
import { SaveSystem } from '../save/SaveSystem.js';
import { CLASSES } from '../data/classes.js';

import { el, esc } from './dom.js';
export { el, esc };

const _v = new THREE.Vector3();

export class UI {
  constructor(game) {
    this.game = game;
    this.root = document.getElementById('ui');
    this.tooltip = new Tooltip(this);
    this.creation = new CharacterCreation(this);
    this.hud = new HUD(this);
    this.chat = new Chat(this);
    this.panels = new Panels(this);
    this.dialog = new Dialog(this);
    this.tutorial = new Tutorial(this);
    this.floatLayer = el('<div class="pass" style="position:absolute;inset:0;overflow:hidden"></div>');
    this.root.prepend(this.floatLayer);
    this.floats = [];
    this.bars = new Map();
    this.fadeEl = el('<div id="fade"></div>');
    this.root.appendChild(this.fadeEl);
    this.fpsAcc = 0; this.fpsN = 0;
    game.input.onKey = (code, e) => this.onKey(code, e);
    // clicking the 3D view grabs the mouse for camera control
    game.canvas.addEventListener('click', () => {
      if (game.state === 'playing' && !this.modalOpen() && !game.player.dead) game.input.requestLock();
    });
    document.addEventListener('pointerlockchange', () => this.hud.lockHint(!game.input.locked && game.state === 'playing' && !this.modalOpen()));
  }

  // ---------------- title ----------------
  showTitle() {
    const has = SaveSystem.hasSave();
    const save = has ? SaveSystem.peek() : null;
    this.title = el(`<div id="title">
      <div class="t-shade"></div>
      <div class="t-main">
        <img class="t-emblem" src="${import.meta.env.BASE_URL}brand/emblem.svg" alt="" />
        <h1 class="logo">AETHERFALL</h1>
        <div class="sub">QAYTA TUG\'ILISH</div>
        <div class="t-slogan">Bu shunchaki o\'yin emas. Bu — qurilayotgan dunyo.</div>
        <div class="t-chips"><span>Mustaqil (indie) loyiha</span><span>O\'zbekistonda yaratilmoqda</span><span>Early Access sari</span></div>
        <div class="menu">
          ${has ? '<button class="btn primary" data-a="continue">Davom etish</button>' : ''}
          <button class="btn ${has ? '' : 'primary'}" data-a="new">Yangi o'yin — Prolog</button>
          <button class="btn small" data-a="quick">Prologsiz boshlash</button>
          <button class="btn" data-a="controls">Boshqaruv</button>
          ${has ? '<button class="btn danger small" data-a="delete">Saqlanganni o\'chirish</button>' : ''}
        </div>
        <div class="save-info">${save ? `Oxirgi saqlanish: <b class="gold">${esc(save.player.name)}</b> — Lv ${save.player.level} ${CLASSES[save.player.classId].name}` : ''}</div>
      </div>
      <div class="t-news">
        <div class="t-news-h">YANGILANISH 0.3 · PROLOG</div>
        <div class="t-card"><b>Ikkinchi hayot</b><span>Oddiy qishloqdan Yaratuvchi huzuriga — o\'yin endi kinematik prolog bilan boshlanadi.</span></div>
        <div class="t-card"><b>Yangi qiyofa</b><span>Yuz shakli, teri, soch, tana va kiyimning har bir qismi — 3D ko\'rinishda.</span></div>
        <div class="t-card"><b>Yashilzor o\'rmonida uyg\'onish</b><span>O\'yinni o\'ynab o\'rganasiz: harakat, jang, inventar va birinchi quest.</span></div>
        <div class="t-card"><b>Topshiriqlar doskasi</b><span>Bosssiz ov ishlari va hamma uchun ochiq gildiya topshiriqlari.</span></div>
      </div>
      <div class="foot">AETHERFALL · Mustaqil fantasy MMORPG · Ishlab chiqilmoqda · O\'yindagi barcha kadrlar real vaqtda chizilgan</div>
    </div>`);
    this.root.appendChild(this.title);
    this.title.addEventListener('click', (e) => {
      const a = e.target.dataset.a;
      if (!a) return;
      this.game.audio.init();
      this.game.audio.play('click');
      if (a === 'continue') { this.title.remove(); this.game.continueGame(); }
      if (a === 'new') { if (has && !confirm('Yangi o\'yin saqlangan qahramonni almashtiradi. Davom etilsinmi?')) return; this.title.classList.add('hidden'); this.game.prologue.start(); }
      if (a === 'quick') { this.title.classList.add('hidden'); this.creation.show(); }
      if (a === 'controls') this.panels.open('settings', { controlsOnly: true });
      if (a === 'delete' && confirm('Saqlangan qahramon o\'chirilsinmi? Buni qaytarib bo\'lmaydi.')) { SaveSystem.deleteSave(); this.title.remove(); this.showTitle(); }
    });
  }
  backToTitle() { this.creation.hide(); this.title?.classList.remove('hidden'); }

  startGame(isNew) {
    this.title?.remove();
    this.creation.hide();
    this.hud.show();
    this.chat.show();
    const p = this.game.player;
    if (this.game.inPrologue()) { this.hud.lockHint(true); this.onQuestsChanged(); return; }
    this.chat.system(`Nurobodga xush kelibsiz, ${p.name} (${p.cls.name})!`, 'quest');
    if (isNew) {
      this.chat.system('Maslahat: kamerani boshqarish uchun dunyoga bosing. Favvora yonidagi Oqsoqol Marjona (sariq !) bilan E tugmasi orqali gaplashing.');
      this.chat.system('WASD yurish · Chap tugma hujum · O\'ng tugma og\'ir hujum · 1-8 skill · Space sakrash · Shift dodge · Q blok');
      this.banner('NUROBOD', 'Tong shahri');
    } else this.banner(this.game.world.zoneAt(p.pos.x, p.pos.z).name.toUpperCase(), `Qaytganingiz bilan, ${p.name}`);
    this.hud.lockHint(true);
    this.onQuestsChanged();
    if (isNew) setTimeout(() => this.tutorial.start(), 1200);
  }

  // ---------------- input ----------------
  modalOpen() { return this.panels.isOpen() || this.dialog.isOpen() || this.game.state !== 'playing' || !!this.deathEl; }
  onKey(code, e) {
    const g = this.game;
    if (g.state !== 'playing') return false;
    if (this.chat.focused) {
      if (code === 'Enter') { this.chat.send(); return true; }
      if (code === 'Escape') { this.chat.blur(); return true; }
      return false;
    }
    if (code === 'Escape') {
      if (g.pvp?.spectating) return true;
      if (this.dialog.isOpen()) { this.dialog.close(); return true; }
      if (this.panels.isOpen()) { this.panels.closeAll(); return true; }
      this.panels.open('settings');
      return true;
    }
    if (code === 'Enter') { if (this.tutorial.waitingButton() && !this.modalOpen()) { this.tutorial.next(); return true; } this.chat.focus(); return true; }
    if (this.deathEl) return false;
    const map = { KeyI: 'inventory', KeyC: 'character', KeyK: 'skills', KeyJ: 'quests', KeyM: 'map', KeyG: 'guild', KeyP: 'party', KeyB: 'missions' };
    if (map[code]) { this.panels.toggle(map[code]); return true; }
    return false;
  }
  afterModalChange() {
    const open = this.modalOpen();
    if (open) this.game.input.exitLock();
    this.hud.lockHint(!open && !this.game.input.locked && this.game.state === 'playing');
    this.tooltip.hide();
  }

  // ---------------- floating combat text ----------------
  damageNumber(x, y, z, value, kind = 'dealt') {
    let f = this.floats.find((o) => !o.alive);
    if (!f) {
      if (this.floats.length > 80) f = this.floats[0]; else { f = { el: el('<div class="fl"></div>') }; this.floatLayer.appendChild(f.el); this.floats.push(f); }
    }
    f.alive = true; f.t = 0; f.life = kind === 'crit' ? 1.1 : kind === 'say' ? 3.2 : 0.9;
    f.pos = new THREE.Vector3(x + (Math.random() - 0.5) * 0.6, y, z + (Math.random() - 0.5) * 0.6);
    f.vx = kind === 'say' ? 0 : (Math.random() - 0.5) * 40;
    f.el.className = 'fl ' + kind;
    f.el.textContent = kind === 'crit' && typeof value === 'number' ? value + '!' : kind === 'heal' ? '+' + value : value;
    f.el.style.display = 'block';
  }
  alertMark(e) { this.damageNumber(e.pos.x, e.pos.y + e.height + 0.6, e.pos.z, '!', 'alert'); }
  _updateFloats(dt) {
    const cam = this.game.camera, w = innerWidth, h = innerHeight;
    for (const f of this.floats) {
      if (!f.alive) continue;
      f.t += dt;
      if (f.t >= f.life) { f.alive = false; f.el.style.display = 'none'; continue; }
      _v.copy(f.pos).project(cam);
      if (_v.z > 1) { f.el.style.display = 'none'; continue; }
      f.el.style.display = 'block';
      const k = f.t / f.life;
      const sx = (_v.x * 0.5 + 0.5) * w + f.vx * k, sy = (-_v.y * 0.5 + 0.5) * h - 60 * k - (k < 0.15 ? (0.15 - k) * 60 : 0);
      const sc = k < 0.12 ? 1.5 - k * 4 : 1;
      f.el.style.transform = `translate(${sx}px, ${sy}px) translate(-50%, -50%) scale(${sc})`;
      f.el.style.opacity = k > 0.7 ? (1 - k) / 0.3 : 1;
    }
  }
  // enemy nameplates + health bars projected over heads
  _updateBars() {
    const g = this.game, cam = g.camera, p = g.player, w = innerWidth, h = innerHeight;
    const seen = new Set();
    for (const e of g.enemies.list) {
      if (e.dead || e.tier === 'boss') continue;
      const d = Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z);
      if (d > 38 || !e.model.root.visible) continue;
      _v.set(e.pos.x, e.pos.y + e.height + 0.5, e.pos.z).project(cam);
      if (_v.z > 1 || Math.abs(_v.x) > 1.1 || Math.abs(_v.y) > 1.1) continue;
      let b = this.bars.get(e);
      if (!b) {
        b = el(`<div class="ebar ${e.tier}"><div class="en">${esc(e.name)} <span style="opacity:.7">Lv${e.level}</span></div><div class="eb"><i></i></div></div>`);
        b.fill = b.querySelector('i');
        this.floatLayer.appendChild(b);
        this.bars.set(e, b);
      }
      seen.add(e);
      const sx = (_v.x * 0.5 + 0.5) * w, sy = (-_v.y * 0.5 + 0.5) * h;
      b.style.transform = `translate(${sx - 48}px, ${sy - 24}px)`;
      b.style.opacity = d > 30 ? (38 - d) / 8 : 1;
      b.fill.style.transform = `scaleX(${Math.max(0, e.hp / e.maxHp)})`;
    }
    for (const [e, b] of this.bars) if (!seen.has(e)) { b.remove(); this.bars.delete(e); }
  }

  // ---------------- messages ----------------
  toast(msg, color) {
    const t = el(`<div class="toast">${esc(msg)}</div>`);
    if (color) t.style.color = typeof color === 'number' ? '#' + color.toString(16).padStart(6, '0') : color;
    this.root.querySelectorAll('.toast').forEach((x) => x.remove());
    this.root.appendChild(t);
    setTimeout(() => t.remove(), 2000);
  }
  banner(big, small, boss = false) {
    const b = el(`<div class="banner ${boss ? 'boss' : ''}"><div class="big">${esc(big)}</div>${small ? `<div class="small">${esc(small)}</div>` : ''}</div>`);
    this.root.querySelectorAll('.banner').forEach((x) => x.remove());
    this.root.appendChild(b);
    setTimeout(() => b.remove(), 3300);
  }
  bossBanner(text) { this.banner(text, '', true); }
  levelUp(level, unlocked) {
    this.banner(`LEVEL UP! Lv ${level}`, unlocked.length ? `Yangi skill ochildi: ${unlocked.map((s) => s.icon + ' ' + s.name).join(', ')}` : 'Skill ochkosi oldingiz (K)');
    this.chat.system(`Siz ${level}-darajaga chiqdingiz! +1 skill ochkosi.`, 'quest');
    this.hud.notifySkills(true);
  }
  questToast(title, name) {
    let box = this.root.querySelector('.qtoasts');
    if (!box) { box = el('<div class="qtoasts"></div>'); this.root.appendChild(box); }
    const t = el(`<div class="qtoast panel"><div class="t">${esc(title)}</div><div class="n">${esc(name)}</div></div>`);
    box.appendChild(t);
    setTimeout(() => t.remove(), 4000);
  }
  saveIndicator() { this.hud.saved(); }
  sleepFade(on) { this.fadeEl.classList.toggle('sleep', on); }
  fade(mid) {
    this.fadeEl.classList.add('on');
    setTimeout(() => { mid(); setTimeout(() => this.fadeEl.classList.remove('on'), 120); }, 380);
  }
  showDeath() {
    this.game.input.exitLock();
    this.deathEl = el(`<div id="death"><h1>SIZ YIQILDINGIZ</h1><p class="muted">Ruhingiz Nurobodga qaytadi. Oltiningizning 5% i yo\'qoladi.</p><button class="btn primary">Qayta tirilish</button></div>`);
    this.deathEl.querySelector('button').onclick = () => { this.deathEl.remove(); this.deathEl = null; this.game.player.respawn(); this.afterModalChange(); };
    this.root.appendChild(this.deathEl);
    this.afterModalChange();
  }
  fps(dt) {
    this.fpsAcc += dt; this.fpsN++;
    if (this.fpsAcc >= 0.5) {
      const fps = this.fpsN / this.fpsAcc;
      this.hud.setFps(Math.round(fps));
      this.game.autoResolution?.(fps);
      this.fpsAcc = 0; this.fpsN = 0;
    }
  }

  onInventoryChanged() { this.panels.refresh(); this.dialog.refresh(); this.hud.dirty(); }
  onQuestsChanged() { this.hud.renderTracker(); this.panels.refresh(); }

  update(dt) {
    if (this.game.state !== 'playing') return;
    this.hud.update(dt);
    this.tutorial.update();
    this._updateFloats(dt);
    this._updateBars();
  }
}
