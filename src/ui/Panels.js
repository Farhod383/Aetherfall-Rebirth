import { el, esc } from './dom.js';
import { fmtStat } from './Tooltip.js';
import { SLOTS, SLOT_NAMES } from '../inventory/Inventory.js';
import { rarityById, MYRIAD_FORMS } from '../data/items.js';
import { QUESTS } from '../data/quests.js';
import { ENEMIES } from '../data/enemies.js';
import { RESOURCE, xpToNext, SKILL_MAX_LEVEL } from '../data/classes.js';
import { SaveSystem } from '../save/SaveSystem.js';
import { DEFAULT_SETTINGS } from '../core/settings.js';

export const TITLES = { inventory: 'Inventar', character: 'Qahramon', skills: 'Skill daraxti', quests: 'Questlar', map: 'Dunyo xaritasi', settings: 'Sozlamalar' };
export const CONTROLS = [
  ['W A S D', 'Yurish'], ['Sichqoncha', 'Kamerani burish (avval dunyoga bosing)'], ['G\'ildirak', 'Yaqinlashtirish'], ['Chap tugma', 'Oddiy hujum (combo)'],
  ['O\'ng tugma', 'Og\'ir hujum'], ['Space', 'Sakrash (havoda yana bossangiz — dodge)'], ['Shift', 'Dodge (zarar o\'tmaydi)'], ['Q (bosib turish)', 'Blok · zarbadan oldin bossangiz — Parry'],
  ['1 – 8', 'Skillar'], ['Z / X', 'HP iksiri / MP iksiri'], ['E', 'Gaplashish / foydalanish'], ['Tab', 'Ming Qiyofa: formani almashtirish'], ['R', 'Ming Qiyofa: Forma San\'ati'],
  ['F', 'Jamoaga buyruq (ergash / hujum / tur)'], ['G', 'Gildiya'], ['P', 'Jamoa'], ['B', 'Topshiriqlar doskasi'], ['I', 'Inventar'], ['C', 'Qahramon'], ['K', 'Skill daraxti'], ['J', 'Questlar'], ['M', 'Dunyo xaritasi'], ['Enter', 'Chat'], ['Esc', 'Sozlamalar / oynalarni yopish'],
];

export class Panels {
  constructor(ui) {
    this.ui = ui;
    this.game = ui.game;
    this.current = null;
    this.win = null;
    this.selQuest = null;
  }
  isOpen() { return !!this.win; }
  toggle(name) { if (this.current === name) this.closeAll(); else this.open(name); }
  open(name, opts = {}) {
    this.closeAll(true);
    this.ui.dialog.close(true);
    this.current = name; this.opts = opts;
    this.win = el(`<div class="window panel"><div class="window-head"><h2>${TITLES[name]}</h2><button class="x-btn">✕</button></div><div class="window-body"></div></div>`);
    this.win.querySelector('.x-btn').onclick = () => this.closeAll();
    this.body = this.win.querySelector('.window-body');
    this.ui.root.appendChild(this.win);
    this.game.audio.play('open');
    if (name === 'settings' && this.game.state === 'playing') this.game.paused = true;
    this.refresh();
    this.ui.afterModalChange();
  }
  closeAll(silent = false) {
    if (!this.win) return;
    this.win.remove(); this.win = null; this.current = null;
    this.game.paused = false;
    if (this.mapRaf) cancelAnimationFrame(this.mapRaf);
    if (!silent) this.ui.afterModalChange();
    this.ui.tooltip.hide();
  }
  refresh() {
    if (!this.win) return;
    const fn = this['_' + this.current];
    if (fn) fn.call(this);
  }

  // ---------------- inventory ----------------
  itemSlot(it, attrs = '') {
    if (!it) return `<div class="islot" ${attrs}></div>`;
    return `<div class="islot r-${it.rarity}" ${attrs}>${it.icon}${it.qty > 1 ? `<span class="q">${it.qty}</span>` : ''}${it.upgrade ? `<span class="u">+${it.upgrade}</span>` : ''}</div>`;
  }
  _inventory() {
    const inv = this.game.inventory;
    this.body.innerHTML = `<div class="equip-wrap">
      <div><h3 style="margin-top:0">Jihozlar</h3><div class="paperdoll">${SLOTS.map((s) => `<div class="eslot">${this.itemSlot(inv.equipment[s], `data-eq="${s}"`)}<div><div class="lbl">${SLOT_NAMES[s]}</div><div class="nm" style="color:${inv.equipment[s] ? rarityById[inv.equipment[s].rarity].color : '#666'}">${inv.equipment[s] ? esc(inv.equipment[s].name) : '— bo\'sh —'}</div></div></div>`).join('')}</div>
      <div class="muted" style="margin-top:12px;font-size:11px;line-height:1.5">Taqish / ishlatish — o\'ng tugma.<br>Taqilgan jihozni yechish — o\'ng tugma.<br>Iksirlar: Z / X</div></div>
      <div><h3 style="margin-top:0">Sumka</h3><div class="grid">${inv.items.map((it, i) => this.itemSlot(it, `data-i="${i}"`)).join('')}</div>
      <div class="inv-foot"><span class="gold" style="font-size:15px">🪙 ${inv.gold.toLocaleString()}</span><span class="muted">${inv.freeSlots()} bo\'sh</span><button class="btn small" data-a="sort">Saralash</button></div></div>
    </div>`;
    this._bindItems(this.body, {
      onUse: (i) => inv.useItem(i),
      onEquipped: (slot) => inv.unequip(slot),
      hint: (it) => (it.kind === 'equipment' ? 'Taqish — o\'ng tugma' : it.kind === 'consumable' ? 'Ishlatish — o\'ng tugma' : ''),
    });
    this.body.querySelector('[data-a=sort]').onclick = () => inv.sort();
  }
  _bindItems(root, { onUse, onEquipped, onClick, hint }) {
    const inv = this.game.inventory;
    const getItem = (t) => (t.dataset.i !== undefined ? inv.items[+t.dataset.i] : t.dataset.eq ? inv.equipment[t.dataset.eq] : null);
    root.querySelectorAll('.islot').forEach((s) => {
      s.addEventListener('mouseenter', (e) => { const it = getItem(s); if (it) this.ui.tooltip.showItem(it, e, hint ? hint(it, s) : ''); });
      s.addEventListener('mousemove', (e) => { if (!this.ui.tooltip.el.classList.contains('hidden')) this.ui.tooltip._place(e); });
      s.addEventListener('mouseleave', () => this.ui.tooltip.hide());
      s.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        this.ui.tooltip.hide();
        if (s.dataset.i !== undefined) onUse?.(+s.dataset.i); else if (s.dataset.eq) onEquipped?.(s.dataset.eq);
      });
      s.addEventListener('dblclick', () => { if (s.dataset.i !== undefined) onUse?.(+s.dataset.i); });
      s.addEventListener('click', () => onClick?.(s, getItem(s)));
    });
  }

  // ---------------- character ----------------
  _character() {
    const p = this.game.player, st = p.stats, inv = this.game.inventory;
    const res = RESOURCE[p.resource];
    const f = p.myriad ? MYRIAD_FORMS[p.form] : null;
    this.body.innerHTML = `<div style="display:flex;gap:18px;min-width:620px">
      <div style="flex:1">
        <div style="display:flex;gap:12px;align-items:center;margin-bottom:10px">
          <div class="portrait" style="width:72px;height:72px;font-size:34px">${p.cls.icon}</div>
          <div><div style="font-family:var(--font-title);font-size:20px;color:var(--gold)">${esc(p.name)}</div>
          <div class="muted">Lv ${p.level} · ${p.cls.name} · ${p.gender === 'female' ? 'Qiz' : 'Yigit'}</div>
          <div class="muted" style="font-size:11px">XP ${p.xp} / ${xpToNext(p.level)} · O\'ynalgan: ${Math.floor(this.game.playTime / 60)} daq.</div></div>
        </div>
        <h3>Xususiyatlar</h3>
        <div class="stats-grid">
          <div><span>HP</span><b>${Math.ceil(p.hp)} / ${st.maxHp}</b></div>
          <div><span>${res.name}</span><b>${Math.floor(p.mp)} / ${st.maxMp}</b></div>
          <div><span>Hujum</span><b>${st.atk}</b></div>
          <div><span>Himoya</span><b>${st.def}</b></div>
          <div><span>Krit ehtimoli</span><b>${(st.crit * 100).toFixed(1)}%</b></div>
          <div><span>Yurish tezligi</span><b>${st.spd.toFixed(2)}</b></div>
          <div><span>Zarar kamayishi</span><b>${((1 - 60 / (60 + st.def)) * 100).toFixed(1)}%</b></div>
          <div><span>Hayot so\'rish</span><b>${(st.lifesteal * 100).toFixed(0)}%</b></div>
          <div><span>Oltin</span><b>${inv.gold.toLocaleString()}</b></div>
          <div><span>Skill ochkolari</span><b>${p.skillPoints}</b></div>
        </div>
        ${f ? `<h3>Ming Qiyofa</h3><div>${f.icon} <b style="color:#${f.color.toString(16)}">${f.name}</b> — ${esc(f.desc)}</div>` : ''}
        <h3>Klass</h3><div class="muted" style="line-height:1.5">${esc(p.cls.desc)}</div>
      </div>
      <div style="width:230px"><h3 style="margin-top:0">Jihozlar</h3>
        <div class="paperdoll" style="grid-template-columns:1fr">${SLOTS.map((s) => `<div class="eslot">${this.itemSlot(inv.equipment[s], `data-eq="${s}"`)}<div><div class="lbl">${SLOT_NAMES[s]}</div><div class="nm" style="color:${inv.equipment[s] ? rarityById[inv.equipment[s].rarity].color : '#666'}">${inv.equipment[s] ? esc(inv.equipment[s].name) + (inv.equipment[s].upgrade ? ' +' + inv.equipment[s].upgrade : '') : '— bo\'sh —'}</div></div></div>`).join('')}</div>
      </div></div>`;
    this._bindItems(this.body, { onEquipped: (slot) => inv.unequip(slot), hint: () => 'Yechish — o\'ng tugma' });
  }

  // ---------------- skills ----------------
  _skills() {
    const g = this.game, p = g.player, sk = g.skills;
    this.ui.hud.notifySkills(p.skillPoints > 0);
    this.body.innerHTML = `<div style="width:560px">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
        <div>Skill ochkolari: <b class="gold" style="font-size:16px">${p.skillPoints}</b> <span class="muted">(har levelda +1)</span></div>
        <button class="btn small" data-a="reset">Ranklarni tiklash</button></div>
      <div class="muted" style="margin-bottom:10px;font-size:12px">Har bir rank: zarar +15%, cooldown −5%. 3 soniya ichida <b>turli</b> skillarni ulasangiz — Skill Chain bonusi (har qadamda +12%, x5 gacha).</div>
      ${p.cls.skills.map((s, i) => {
        const lvl = sk.levelOf(s), locked = p.level < s.unlock;
        return `<div class="skill-row ${locked ? 'locked' : ''}" data-i="${i}">
          <div class="sic"><small>${i + 1}</small>${s.icon}</div>
          <div><div class="sn">${esc(s.name)} <span class="muted" style="font-weight:normal;font-size:11px">${locked ? `· ${s.unlock}-darajada ochiladi` : `· ${s.cost} ${RESOURCE[p.resource].name} · ${sk.scaledCd(s).toFixed(1)}s`}</span></div>
          <div class="sd">${esc(s.desc)}${s.mult ? ` <span class="gold">(${Math.round(sk.scaledMult(s) * 100)}% ATK)</span>` : ''}</div>
          <div class="pips">${Array.from({ length: SKILL_MAX_LEVEL }, (_, k) => `<i class="${k < lvl ? 'on' : ''}"></i>`).join('')}</div></div>
          <button class="btn small" data-up="${i}" ${locked || lvl >= SKILL_MAX_LEVEL || p.skillPoints <= 0 ? 'disabled' : ''}>+ Rank</button>
        </div>`;
      }).join('')}</div>`;
    this.body.querySelectorAll('[data-up]').forEach((b) => (b.onclick = () => { sk.upgrade(p.cls.skills[+b.dataset.up]); this.refresh(); this.ui.hud.dirty(); }));
    this.body.querySelector('[data-a=reset]').onclick = () => { sk.resetPoints(); this.refresh(); };
    this.body.querySelectorAll('.skill-row').forEach((r) => {
      r.addEventListener('mouseenter', (e) => this.ui.tooltip.showSkill(p.cls.skills[+r.dataset.i], e));
      r.addEventListener('mouseleave', () => this.ui.tooltip.hide());
    });
  }

  // ---------------- quests ----------------
  _quests() {
    const qs = this.game.quests;
    const visible = QUESTS.filter((q) => qs.state[q.id]);
    const avail = QUESTS.filter((q) => qs.isAvailable(q));
    if (!this.selQuest || !qs.state[this.selQuest]) this.selQuest = visible.find((q) => qs.status(q.id) !== 'done')?.id || visible[0]?.id;
    const q = QUESTS.find((x) => x.id === this.selQuest);
    const detail = q ? (() => {
      const st = qs.state[q.id];
      const prog = q.type === 'kill' ? Object.entries(q.targets).map(([k, n]) => `<div>• ${ENEMIES[k].name}: <b>${st.progress[k] || 0} / ${n}</b></div>`).join('') : `<div>• ${q.type === 'talk' ? this.game.npcs.nameOf(q.target) + ' bilan gaplashing' : 'Temirchi Gulnozaning ustaxonasida Ming Qiyofani yasang'}</div>`;
      const r = q.reward;
      return `<h3 style="margin-top:0">${esc(q.name)}</h3><div class="muted">Beruvchi: ${this.game.npcs.nameOf(q.giver)} · Lv ${q.level}</div>
        <p style="line-height:1.55">${esc(q.text)}</p><h3>Vazifalar</h3>${prog}
        ${st.status === 'ready' ? `<p style="color:#8dff8d">Bajarildi! ${this.game.npcs.nameOf(qs.turnInNpc(q))} oldiga qayting.</p>` : ''}
        <h3>Mukofotlar</h3><span class="reward">✨ ${r.xp} XP</span><span class="reward">🪙 ${r.gold}</span>${r.equip ? `<span class="reward" style="color:${rarityById[r.equip.rarity].color}">🎁 ${rarityById[r.equip.rarity].name} jihoz</span>` : ''}${(r.items || []).map(([id, n]) => `<span class="reward">📦 ${id.replace('_', ' ')} x${n}</span>`).join('')}`;
    })() : '<p class="muted">Hali quest yo\'q. Boshida sariq <b style="color:#ffd23f">!</b> belgisi bor NPClarni qidiring.</p>';
    this.body.innerHTML = `<div class="qlist"><div class="l">
      ${visible.map((x) => `<div class="qitem ${qs.status(x.id)} ${x.id === this.selQuest ? 'on' : ''}" data-q="${x.id}">${qs.status(x.id) === 'ready' ? '✔' : qs.status(x.id) === 'done' ? '✓' : '◆'} ${esc(x.name)}</div>`).join('') || '<div class="muted">—</div>'}
      ${avail.length ? `<h3>Mavjud</h3>${avail.map((x) => `<div class="muted" style="font-size:12px;padding:3px 8px">! ${esc(x.name)} — ${this.game.npcs.nameOf(x.giver)}</div>`).join('')}` : ''}
      </div><div class="r">${detail}</div></div>`;
    this.body.querySelectorAll('[data-q]').forEach((d) => (d.onclick = () => { this.selQuest = d.dataset.q; this.refresh(); }));
  }

  // ---------------- map ----------------
  _map() {
    this.body.innerHTML = `<div class="map-wrap"><canvas width="640" height="640"></canvas>
      <div class="legend"><span>➤ Siz</span><span style="color:#ffd23f">◆ Quest maqsadi</span><span style="color:#8dff8d">◆ Topshirish</span><span style="color:#7fd3ff">● NPC</span><span>💀 Boss</span><span>🌀 Dungeon</span></div></div>`;
    const ctx = this.body.querySelector('canvas').getContext('2d');
    const draw = () => { if (this.current !== 'map') return; this.ui.hud.minimap.drawWorld(ctx, 640); this.mapRaf = requestAnimationFrame(draw); };
    draw();
  }

  // ---------------- settings ----------------
  _settings() {
    const s = this.game.settings;
    const playing = this.game.state === 'playing';
    const controls = `<div class="controls-list">${CONTROLS.map(([k, v]) => `<b>${k}</b><span>${v}</span>`).join('')}</div>`;
    if (this.opts?.controlsOnly) { this.body.innerHTML = `<div style="width:460px">${controls}</div>`; this.win.querySelector('h2').textContent = 'Boshqaruv'; return; }
    const sl = (k, min, max, step) => `<input type="range" data-s="${k}" min="${min}" max="${max}" step="${step}" value="${s[k]}">`;
    this.body.innerHTML = `<div style="display:flex;gap:24px;min-width:720px">
      <div style="flex:1">
        <h3 style="margin-top:0">O\'yin</h3>
        ${playing ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px"><button class="btn primary" data-a="resume">Davom etish</button><button class="btn" data-a="save">Saqlash</button><button class="btn" data-a="load">Oxirgi saqlanganni yuklash</button><button class="btn" data-a="tutorial">Qo\'llanmani qayta ko\'rish</button><button class="btn danger" data-a="title">Saqlab, bosh menyuga</button></div>` : ''}
        <h3>Ovoz</h3>
        <div class="settings-grid">
          <span>Umumiy ovoz</span>${sl('master', 0, 1, 0.05)}
          <span>Effektlar ovozi</span>${sl('sfx', 0, 1, 0.05)}
          <span>Musiqa ovozi</span>${sl('music', 0, 1, 0.05)}
          <span>Fon musiqasi</span><input type="checkbox" data-s="musicOn" ${s.musicOn ? 'checked' : ''}>
        </div>
        <h3>Boshqaruv</h3>
        <div class="settings-grid">
          <span>Sichqoncha sezgirligi</span>${sl('sensitivity', 0.2, 3, 0.1)}
          <span>Y o\'qini teskari qilish</span><input type="checkbox" data-s="invertY" ${s.invertY ? 'checked' : ''}>
        </div>
        <h3>Grafika</h3>
        <div class="settings-grid">
          <span>Soyalar</span><select data-s="shadows"><option value="high">Yuqori</option><option value="low">Past</option><option value="off">O\'chiq</option></select>
          <span>Render o\'lchami</span><select data-s="renderScale"><option value="0.6">60% (eng tez)</option><option value="0.8">80%</option><option value="1">100%</option></select>
          <span>Ko\'rish masofasi</span><select data-s="viewDistance"><option value="160">Yaqin</option><option value="260">O\'rtacha</option><option value="380">Uzoq</option></select>
          <span>Zarrachalar</span><select data-s="particles"><option value="0.5">Kam</option><option value="1">Ko\'p</option></select>
          <span>FPS ko\'rsatish</span><input type="checkbox" data-s="showFps" ${s.showFps ? 'checked' : ''}>
        </div>
        <div style="margin-top:12px"><button class="btn small" data-a="defaults">Standart sozlamalar</button></div>
      </div>
      <div style="width:300px"><h3 style="margin-top:0">Tugmalar</h3>${controls}</div></div>`;
    this.body.querySelectorAll('select[data-s]').forEach((x) => (x.value = String(s[x.dataset.s])));
    this.body.querySelectorAll('[data-s]').forEach((x) => {
      x.addEventListener(x.type === 'range' ? 'input' : 'change', () => {
        const k = x.dataset.s;
        s[k] = x.type === 'checkbox' ? x.checked : x.tagName === 'SELECT' ? (isNaN(+x.value) ? x.value : +x.value) : +x.value;
        this.game.applySettings();
      });
    });
    this.body.querySelectorAll('[data-a]').forEach((b) => (b.onclick = () => {
      const a = b.dataset.a;
      if (a === 'resume') this.closeAll();
      if (a === 'save') { this.game.save.save(); this.ui.toast('O\'yin saqlandi'); }
      if (a === 'load') { if (SaveSystem.hasSave()) { this.game.state = 'loading'; sessionStorage.setItem('aetherfall_autocontinue', '1'); location.reload(); } }
      if (a === 'title') { this.game.save.save(true); location.reload(); }
      if (a === 'tutorial') { this.closeAll(); this.ui.tutorial.start(true); }
      if (a === 'defaults') { Object.assign(s, DEFAULT_SETTINGS); this.game.applySettings(); this.refresh(); }
    }));
  }
}

import { installSocialPanels } from './SocialPanels.js';
installSocialPanels(Panels, TITLES);
