import { el, esc } from './dom.js';
import { Minimap } from './Minimap.js';
import { RESOURCE, xpToNext, MAX_LEVEL } from '../data/classes.js';
import { MYRIAD_FORMS } from '../data/items.js';
import { ROLES } from '../data/roster.js';

export class HUD {
  constructor(ui) {
    this.ui = ui;
    this.game = ui.game;
    this.minimap = new Minimap(this.game);
    this.isDirty = true;
    this.root = el(`<div id="hud" class="hidden">
      <div class="pframe panel">
        <div class="portrait"><span class="pic"></span><span class="lvl">1</span></div>
        <div class="info">
          <div class="name"><span class="pn"></span><small class="pc"></small></div>
          <div class="bar hp"><div class="lag"></div><div class="fill"></div><div class="shield"></div><span></span></div>
          <div class="bar thin res"><div class="fill"></div><span></span></div>
        </div>
      </div>
      <div class="buffs"></div>
      <div class="partyframes"></div>
      <div class="arena panel hidden"></div>
      <div class="clock"></div>
      <div class="tframe panel hidden"><div class="tn"></div><div class="bar thin hp"><div class="fill"></div><span></span></div></div>
      <div id="bossbar" class="panel hidden"><div class="bn"></div><div class="bar hp"><div class="lag"></div><div class="fill"></div><span></span></div></div>
      <div class="minimap-wrap"><div class="zone-name"></div><div class="minimap"><canvas width="200" height="200"></canvas></div><div class="coords"></div></div>
      <div class="tracker panel pe"></div>
      <div class="combo hidden"><div class="n">0</div><div class="l">COMBO</div><div class="chain hidden"></div></div>
      <div class="crosshair hidden"></div>
      <div class="prompt panel hidden"></div>
      <div class="hotbar panel pe"></div>
      <div class="menubar pe">
        <button data-p="character" title="Qahramon (C)">🧝<small>C</small></button>
        <button data-p="inventory" title="Inventar (I)">🎒<small>I</small></button>
        <button data-p="skills" title="Skillar (K)">📜<small>K</small><span class="dot hidden"></span></button>
        <button data-p="quests" title="Questlar (J)">❗<small>J</small></button>
        <button data-p="map" title="Xarita (M)">🗺️<small>M</small></button>
        <button data-p="party" title="Jamoa (P)">👥<small>P</small></button>
        <button data-p="guild" title="Gildiya (G)">🏰<small>G</small></button>
        <button data-p="settings" title="Sozlamalar (Esc)">⚙️</button>
      </div>
      <div class="xpbar"><div class="fill"></div><div class="ticks"></div><span></span></div>
      <div class="fps"></div>
      <div class="save-ind">💾 O\'yin saqlandi</div>
      <div class="dmgflash"></div>
      <div class="lowhp hidden"></div>
      <div class="lock-hint hidden">Kamerani boshqarish uchun dunyoga bosing · Esc — sichqonchani bo\'shatish</div>
    </div>`);
    ui.root.appendChild(this.root);
    const q = (s) => this.root.querySelector(s);
    this.$ = {
      pic: q('.pic'), lvl: q('.lvl'), pn: q('.pn'), pc: q('.pc'),
      hpFill: q('.pframe .hp .fill'), hpLag: q('.pframe .hp .lag'), hpShield: q('.pframe .hp .shield'), hpTxt: q('.pframe .hp span'),
      res: q('.pframe .res'), resFill: q('.pframe .res .fill'), resTxt: q('.pframe .res span'),
      buffs: q('.buffs'), tframe: q('.tframe'), tn: q('.tframe .tn'), tFill: q('.tframe .fill'), tTxt: q('.tframe span'),
      boss: q('#bossbar'), bn: q('#bossbar .bn'), bFill: q('#bossbar .fill'), bLag: q('#bossbar .lag'), bTxt: q('#bossbar span'),
      zone: q('.zone-name'), mini: q('.minimap canvas'), coords: q('.coords'), tracker: q('.tracker'),
      combo: q('.combo'), comboN: q('.combo .n'), chain: q('.combo .chain'), cross: q('.crosshair'), prompt: q('.prompt'),
      hotbar: q('.hotbar'), xpFill: q('.xpbar .fill'), xpTxt: q('.xpbar span'), fps: q('.fps'), save: q('.save-ind'),
      party: q('.partyframes'), arena: q('.arena'), clock: q('.clock'),
      flash: q('.dmgflash'), lowhp: q('.lowhp'), lock: q('.lock-hint'), skillDot: q('.menubar .dot'),
    };
    this.miniCtx = this.$.mini.getContext('2d');
    this.root.querySelector('.menubar').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (b) { this.game.audio.play('click'); this.ui.panels.toggle(b.dataset.p); }
    });
    this.$.tracker.addEventListener('click', () => this.ui.panels.toggle('quests'));
    this.target = null; this.targetT = 0;
    this.boss = null;
    this.miniT = 0;
  }
  show() { this.root.classList.remove('hidden'); this.dirty(); this.renderParty(); }
  renderParty() {
    const pt = this.game.party;
    if (!pt) return;
    const modeName = { follow: 'Ergashish', attack: 'Hujum', hold: 'Joyida' }[pt.mode];
    this.$.party.innerHTML = pt.members.length ? `<div class="pmode">Jamoa · ${modeName} <small>(F)</small></div>` + pt.members.map((m) => `<div class="pmember" data-id="${m.id}"><span class="ricon" style="color:${ROLES[m.role].color}">${ROLES[m.role].icon}</span><div class="pmi"><div class="pmn">${esc(m.name)} <small>Lv ${m.level}</small></div><div class="bar thin hp"><div class="fill"></div></div></div></div>`).join('') : '';
    this._pm = [...this.$.party.querySelectorAll('.pmember')].map((e) => ({ el: e, fill: e.querySelector('.fill'), m: pt.members.find((x) => x.id === e.dataset.id) }));
  }
  showArena(pv) {
    this.arenaPv = pv;
    this.$.arena.classList.toggle('hidden', !pv);
  }
  _updateSocial() {
    for (const r of this._pm || []) {
      if (!r.m) continue;
      r.fill.style.transform = `scaleX(${Math.max(0, r.m.hp / r.m.maxHp)})`;
      r.el.classList.toggle('dead', r.m.dead);
    }
    const pv = this.arenaPv;
    if (pv?.active) {
      const row = (t) => t.map((c) => { const mh = c.stats?.maxHp || c.maxHp; return `<div class="ar ${c.dead ? 'dead' : ''}"><span>${esc(c.name)}</span><div class="bar thin hp"><div class="fill" style="transform:scaleX(${Math.max(0, c.hp / mh)})"></div></div></div>`; }).join('');
      const a = pv.active, left = Math.max(0, 240 - a.t);
      this.$.arena.innerHTML = `<div class="at">${a.countdown > 0 ? Math.ceil(a.countdown) : `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`}</div><div class="teams"><div class="ta">${row(pv.teamA)}</div><div class="vs">VS</div><div class="tb">${row(pv.teamB)}</div></div>`;
    }
    const env = this.game.world.env;
    if (env) {
      const h = env.hours, hh = Math.floor(h), mm = Math.floor((h % 1) * 60);
      const icon = h >= 6 && h < 19 ? '☀️' : '🌙';
      this.$.clock.textContent = `${icon} ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')} · ${env.weatherName?.() || ''}`;
    }
  }
  dirty() { this.isDirty = true; }
  setFps(n) { if (this.game.settings.showFps) this.$.fps.textContent = n + ' FPS'; else this.$.fps.textContent = ''; }
  saved() { this.$.save.classList.add('on'); clearTimeout(this._st); this._st = setTimeout(() => this.$.save.classList.remove('on'), 1500); }
  flashDamage() { this.$.flash.style.transition = 'none'; this.$.flash.style.opacity = 1; requestAnimationFrame(() => { this.$.flash.style.transition = 'opacity .4s'; this.$.flash.style.opacity = 0; }); }
  lockHint(on) { this.$.lock?.classList.toggle('hidden', !on); this.$.cross?.classList.toggle('hidden', !this.game.input.locked); }
  notifySkills(on) { this.$.skillDot.classList.toggle('hidden', !on); }
  setCombo(n) {
    if (n < 3) { this.$.combo.classList.add('hidden'); return; }
    this.$.combo.classList.remove('hidden');
    this.$.comboN.textContent = n;
    this.$.combo.classList.remove('bump'); void this.$.combo.offsetWidth; this.$.combo.classList.add('bump');
  }
  setChain(n) {
    if (n >= 2) { this.$.chain.classList.remove('hidden'); this.$.chain.textContent = `SKILL CHAIN x${n}  (+${(n - 1) * 12}%)`; this.$.combo.classList.remove('hidden'); }
    else { this.$.chain.classList.add('hidden'); if (this.game.combat.hitCount < 3) this.$.combo.classList.add('hidden'); }
  }
  setTarget(e) { if (e.tier === 'boss') return; this.target = e; this.targetT = 6; }
  showBoss(e) {
    this.boss = e;
    this.$.boss.classList.remove('hidden');
    this.$.boss.classList.toggle('void', e.type === 'nyxara');
    this.$.bn.textContent = `${e.name}  ·  Lv ${e.level}`;
    this.$.tframe.classList.add('hidden');
    this.ui.bossBanner(e.name);
    this.game.audio.play('roar');
  }
  hideBoss(e) { if (this.boss === e) { this.boss = null; this.$.boss.classList.add('hidden'); } }

  _renderHotbar() {
    const g = this.game, p = g.player;
    const skills = p.cls.skills;
    let html = skills.map((s, i) => `<div class="slot" data-i="${i}" title="${esc(s.name)}"><span class="key">${i + 1}</span>${s.icon}<span class="lv"></span><span class="cost">${s.cost}</span><div class="cd"></div><div class="cdt"></div></div>`).join('');
    html += '<div class="hb-sep"></div>';
    html += `<div class="slot small" data-pot="hp" title="HP iksiri (Z)"><span class="key">Z</span>🧪<span class="qty"></span></div>`;
    html += `<div class="slot small" data-pot="mp" title="MP iksiri (X)"><span class="key">X</span>💧<span class="qty"></span></div>`;
    if (p.myriad) {
      const f = MYRIAD_FORMS[p.form];
      html += '<div class="hb-sep"></div>';
      html += `<div class="slot small" data-form="1" title="Formani almashtirish (Tab)"><span class="key">Tab</span>${f.icon}</div>`;
      html += `<div class="slot" data-art="1" title="${esc(f.art.name)} (R)"><span class="key">R</span>🌠<span class="cost">${f.art.cost}</span><div class="cd"></div><div class="cdt"></div></div>`;
    }
    this.$.hotbar.innerHTML = html;
    this.slots = [...this.$.hotbar.querySelectorAll('.slot[data-i]')];
    this.artSlot = this.$.hotbar.querySelector('[data-art]');
    this.potSlots = { hp: this.$.hotbar.querySelector('[data-pot=hp] .qty'), mp: this.$.hotbar.querySelector('[data-pot=mp] .qty') };
    this.$.hotbar.onclick = (e) => {
      const s = e.target.closest('.slot');
      if (!s) return;
      if (s.dataset.i) g.skills.tryCast(+s.dataset.i);
      if (s.dataset.pot) p.usePotion(s.dataset.pot);
      if (s.dataset.form) p.cycleForm();
      if (s.dataset.art) g.skills.tryFormArt();
    };
    this.$.hotbar.onmouseover = (e) => {
      const s = e.target.closest('.slot[data-i]');
      if (s) this.ui.tooltip.showSkill(skills[+s.dataset.i], e); else this.ui.tooltip.hide();
    };
    this.$.hotbar.onmouseleave = () => this.ui.tooltip.hide();
    const r = RESOURCE[p.resource];
    this.$.res.className = 'bar thin res ' + p.resource;
    this.$.pic.textContent = p.cls.icon;
    this.$.pn.textContent = p.name;
    this.$.pc.textContent = `${p.cls.name}`;
    this.$.res.title = r.name;
    this._hotbarKey = (p.myriad ? 'm' + p.form : '') + p.classId;
  }
  _cd(slot, rem, total) {
    const cd = slot.querySelector('.cd'), t = slot.querySelector('.cdt');
    if (rem > 0) { cd.style.setProperty('--p', (rem / total) * 100 + '%'); t.textContent = rem > 1 ? Math.ceil(rem) : rem.toFixed(1); slot._cooling = true; }
    else { if (slot._cooling) { slot.classList.remove('ready-flash'); void slot.offsetWidth; slot.classList.add('ready-flash'); } slot._cooling = false; cd.style.setProperty('--p', '0%'); t.textContent = ''; }
  }
  renderTracker() {
    const g = this.game;
    if (!g.quests) return;
    const list = g.quests.activeList();
    const bl = [...(g.forest?.trackerLines() || []), ...(g.bounties?.trackerLines() || [])];
    this.$.tracker.classList.toggle('hidden', !list.length && !bl.length);
    this.$.tracker.innerHTML = (list.length ? `<h4>QUESTLAR</h4>` : '') + list.slice(0, 3).map(({ q, status, lines }) => `<div class="q ${status}"><div class="qn">${status === 'ready' ? '✔ ' : '◆ '}${esc(q.name)}</div>${lines.map((l) => `<div class="ql">${esc(l)}</div>`).join('')}</div>`).join('')
      + (bl.length ? `<h4>${g.inPrologue?.() ? 'VAZIFA' : 'TOPSHIRIQLAR (B)'}</h4>` + bl.slice(0, 4).map((b) => `<div class="q ${b.done ? 'ready' : ''}"><div class="qn">${b.done ? '✔ ' : ''}${esc(b.name)}</div><div class="ql">${esc(b.line)}</div></div>`).join('') : '');
  }

  update(dt) {
    const g = this.game, p = g.player, $ = this.$;
    // mission distance/direction text stays current while walking
    if (g.bounties?.active.length) { this._trkT = (this._trkT || 0) + dt; if (this._trkT > 1) { this._trkT = 0; this.renderTracker(); } }
    const key = (p.myriad ? 'm' + p.form : '') + p.classId;
    if (this.isDirty || key !== this._hotbarKey) { this._renderHotbar(); this.isDirty = false; this.notifySkills(p.skillPoints > 0); }
    // bars
    const hpK = Math.max(0, p.hp / p.stats.maxHp);
    $.hpFill.style.transform = `scaleX(${hpK})`; $.hpLag.style.transform = `scaleX(${hpK})`;
    $.hpShield.style.transform = `scaleX(${p.shield ? Math.min(1, p.shield.amount / p.stats.maxHp) : 0})`;
    $.hpTxt.textContent = `${Math.ceil(p.hp)} / ${p.stats.maxHp}${p.shield ? `  (+${Math.round(p.shield.amount)})` : ''}`;
    $.resFill.style.transform = `scaleX(${p.mp / p.stats.maxMp})`;
    $.resTxt.textContent = `${Math.floor(p.mp)} / ${p.stats.maxMp}`;
    $.lvl.textContent = p.level;
    $.lowhp.classList.toggle('hidden', hpK > 0.25 || p.dead);
    const need = xpToNext(p.level);
    $.xpFill.style.transform = `scaleX(${p.level >= MAX_LEVEL ? 1 : p.xp / need})`;
    $.xpTxt.textContent = p.level >= MAX_LEVEL ? 'MAKS. LEVEL' : `Lv ${p.level} · ${p.xp} / ${need} XP (${((p.xp / need) * 100).toFixed(1)}%)`;
    // hotbar cooldowns
    p.cls.skills.forEach((s, i) => {
      const slot = this.slots[i];
      if (!slot) return;
      const unlocked = g.skills.isUnlocked(s);
      slot.classList.toggle('locked', !unlocked);
      slot.classList.toggle('nomana', unlocked && p.mp < s.cost);
      slot.querySelector('.lv').textContent = unlocked ? 'Lv' + g.skills.levelOf(s) : 'L' + s.unlock;
      this._cd(slot, g.skills.cdRemaining(s.id), g.skills.scaledCd(s));
    });
    if (this.artSlot && p.myriad) { const f = MYRIAD_FORMS[p.form]; this._cd(this.artSlot, g.skills.cdRemaining('art_' + f.id), f.art.cd); }
    if (this.potSlots.hp) { this.potSlots.hp.textContent = g.inventory.count('hp_potion'); this.potSlots.mp.textContent = g.inventory.count('mp_potion'); }
    // buffs
    const bkey = p.buffs.map((b) => b.id + Math.ceil(b.t)).join() + (p.shield ? 's' : '') + (p.chain > 1 ? p.chain : '');
    if (bkey !== this._bkey) {
      this._bkey = bkey;
      $.buffs.innerHTML = p.buffs.map((b) => `<div class="buff" title="${esc(b.name)}">${b.icon}<small>${Math.ceil(b.t)}s</small></div>`).join('') + (p.shield ? '<div class="buff" title="Qalqon">🛡️</div>' : '');
    }
    // target frame
    if (this.target && (this.targetT -= dt) > 0 && !this.target.dead && !this.boss) {
      const t = this.target;
      $.tframe.classList.remove('hidden');
      $.tframe.classList.toggle('elite', t.tier === 'elite');
      $.tn.textContent = `${t.name}  ·  Lv ${t.level}${t.tier === 'elite' ? '  ·  Elita' : ''}`;
      $.tFill.style.transform = `scaleX(${t.hp / t.maxHp})`;
      $.tTxt.textContent = `${Math.ceil(t.hp)} / ${t.maxHp}`;
    } else $.tframe.classList.add('hidden');
    if (this.boss) {
      const b = this.boss;
      if (b.dead) this.hideBoss(b);
      else { const k = b.hp / b.maxHp; $.bFill.style.transform = `scaleX(${k})`; $.bLag.style.transform = `scaleX(${k})`; $.bTxt.textContent = `${Math.ceil(b.hp).toLocaleString()} / ${b.maxHp.toLocaleString()}${b.enraged ? '  ·  G\'AZABDA' : ''}`; }
    }
    this._socialT = (this._socialT || 0) - dt;
    if (this._socialT <= 0) { this._socialT = 0.1; this._updateSocial(); }
    // prompt
    const it = g.nearInteract;
    if (it && !this.ui.modalOpen()) { $.prompt.classList.remove('hidden'); $.prompt.innerHTML = `<b>E</b>${esc(typeof it.label === 'function' ? it.label() : it.label)}`; } else $.prompt.classList.add('hidden');
    $.cross.classList.toggle('hidden', !g.input.locked);
    // minimap (throttled to ~30 fps)
    this.miniT -= dt;
    if (this.miniT <= 0) {
      this.miniT = 0.033;
      this.minimap.drawMini(this.miniCtx, 200);
      const zone = g.world.zoneAt(p.pos.x, p.pos.z);
      if (zone.name !== this._zone) {
        if (this._zone) this.ui.banner(zone.name.toUpperCase(), zone.safe ? 'Xavfsiz hudud' : zone.id === 'dungeon' ? 'Dungeon' : '');
        this._zone = zone.name;
        $.zone.textContent = zone.name;
        $.zone.style.color = zone.color;
      }
      $.coords.textContent = `${Math.round(p.pos.x)}, ${Math.round(p.pos.z)}  ·  ${g.inventory.gold.toLocaleString()} 🪙`;
    }
  }
}
