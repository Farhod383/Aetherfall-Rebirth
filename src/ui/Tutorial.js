import { el, esc } from './dom.js';

// O'zbekcha bosqichma-bosqich qo'llanma (birinchi kirishda avtomatik ishga tushadi).
const KEY = 'aetherfall_tutorial_done';

export class Tutorial {
  constructor(ui) {
    this.ui = ui;
    this.game = ui.game;
    this.active = false;
    this.steps = this._steps();
  }
  static done() { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } }

  _steps() {
    const g = this.game;
    const p = () => g.player;
    return [
      { t: 'Xush kelibsiz, qahramon!', d: 'Bu qisqa qo\'llanma o\'yinni o\'rgatadi. Har bir vazifani bajarsangiz, keyingisi avtomatik ochiladi.', btn: 'Boshlash' },
      { t: 'Kamera', d: 'O\'yin dunyosiga <b>bir marta bosing</b>, so\'ng <b>sichqonchani</b> suring — kamera buriladi. <b>G\'ildirak</b> bilan yaqinlashtiring.<br><small>Esc — sichqonchani bo\'shatadi.</small>',
        init: () => { this.acc = 0; this.lastYaw = g.cameraCtl.yaw; },
        check: () => { this.acc += Math.abs(g.cameraCtl.yaw - this.lastYaw); this.lastYaw = g.cameraCtl.yaw; return this.acc > 1.2; } },
      { t: 'Yurish', d: '<b>W A S D</b> tugmalari bilan yuring. Qahramon kamera qaragan tomonga yuradi.',
        init: () => { this.start = p().pos.clone(); }, check: () => p().pos.distanceTo(this.start) > 7 },
      { t: 'Sakrash va Dodge', d: '<b>Space</b> — sakrash. <b>Shift</b> — dodge (dumalash). Dodge paytida sizga zarar o\'tmaydi!',
        init: () => { this.j = false; this.dg = false; },
        check: () => { if (!p().grounded && p().vel.y > 1) this.j = true; if (p().action?.type === 'dodge') this.dg = true; return this.j && this.dg; },
        progress: () => `${this.j ? '✅' : '⬜'} Sakrash   ${this.dg ? '✅' : '⬜'} Dodge` },
      { t: 'Hujum', d: '<b>Chap tugma</b> — oddiy hujum. Ketma-ket bossangiz <b>combo</b> bo\'ladi (oxirgi zarba kuchliroq). 3 marta hujum qiling.',
        init: () => { this.n0 = p().attackCount || 0; this.n = 0; },
        check: () => { this.n = (p().attackCount || 0) - this.n0; return this.n >= 3; },
        progress: () => `Hujumlar: ${Math.min(this.n, 3)}/3` },
      { t: 'Og\'ir hujum va Blok', d: '<b>O\'ng tugma</b> — og\'ir hujum (sekin, lekin kuchli, dushmanni uloqtiradi).<br><b>Q</b> ni bosib turing — blok. Zarbadan sal oldin bossangiz <b>PARRY</b> bo\'ladi!',
        init: () => { this.h = false; this.b = false; this.h0 = p().heavyCount || 0; },
        check: () => { if ((p().heavyCount || 0) > this.h0) this.h = true; if (p().blocking) this.b = true; return this.h && this.b; },
        progress: () => `${this.h ? '✅' : '⬜'} Og\'ir hujum   ${this.b ? '✅' : '⬜'} Blok` },
      { t: 'Skill', d: '<b>1</b> tugmasini bosib birinchi skillingizni ishlating. Skillar <b>MP</b> yoki <b>Energiya</b> sarflaydi va <b>cooldown</b>dan keyin yana tayyor bo\'ladi.<br><small>Turli skillarni 3 soniya ichida ulasangiz — <b>SKILL CHAIN</b>, zarar oshadi!</small>',
        check: () => g.skills.cdRemaining(p().cls.skills[0].id) > 0 },
      { t: 'Ekran (HUD)', d: '• Chap yuqorida: <b style="color:#ff6b5b">HP</b> (qizil) va <b style="color:#74a7ff">MP</b>/<b style="color:#ffd56b">Energiya</b><br>• Pastda: skill paneli (1–8), iksirlar <b>Z</b> (HP) va <b>X</b> (MP)<br>• Eng pastda: <b style="color:#c59bff">XP</b> chizig\'i<br>• O\'ng yuqorida: mini-xarita va questlar', btn: 'Tushunarli' },
      { t: 'Inventar', d: '<b>I</b> tugmasini bosib inventarni oching. Jihozni taqish — buyumga <b>o\'ng tugma</b> bilan bosing. Yopish — <b>Esc</b>.',
        init: () => { this.opened = false; },
        check: () => { if (this.ui.panels.current === 'inventory') this.opened = true; return this.opened && !this.ui.panels.isOpen(); },
        progress: () => (this.opened ? '✅ Ochildi — endi Esc bilan yoping' : '⬜ I ni bosing') },
      { t: 'Birinchi quest', d: 'Favvora yonidagi <b style="color:#ffd23f">Oqsoqol Marjona</b>ning tepasida sariq <b style="color:#ffd23f">!</b> bor. Uning oldiga boring, <b>E</b> ni bosing va questni qabul qiling.',
        check: () => !!g.quests.state.q_arrival },
      { t: 'Questlar va xarita', d: '<b>J</b> — quest jurnali, <b>M</b> — dunyo xaritasi. Sariq <b style="color:#ffd23f">◆</b> belgi quest maqsadini ko\'rsatadi.<br><b>K</b> — skill daraxti (har levelda +1 ochko), <b>C</b> — qahramon.<br><br>Omad, qahramon! Nurobodni qutqaring! ⚔️', btn: 'Tugatish' },
    ];
  }
  start(force = false) {
    if (!force && Tutorial.done()) return;
    this.active = true;
    this.i = 0;
    if (!this.box) {
      this.box = el('<div class="tutorial panel"></div>');
      this.ui.root.appendChild(this.box);
    }
    this.box.classList.remove('hidden');
    this._enter();
  }
  _enter() {
    const s = this.steps[this.i];
    s.init?.();
    this.lastProg = null;
    this.box.innerHTML = `<div class="tut-head"><span>QO'LLANMA ${this.i + 1}/${this.steps.length}</span><button class="tut-skip">O'tkazib yuborish ✕</button></div>
      <div class="tut-title">${esc(s.t)}</div><div class="tut-text">${s.d}</div><div class="tut-prog"></div>
      ${s.btn ? `<button class="btn primary tut-next">${esc(s.btn)} <small style="opacity:.7">(Enter)</small></button>` : '<div class="tut-wait">⏳ Vazifani bajaring...</div>'}`;
    this.box.querySelector('.tut-skip').onclick = () => this.finish();
    const nb = this.box.querySelector('.tut-next');
    if (nb) { nb.onclick = () => this.next(); this.game.input.exitLock(); }
    this.box.classList.remove('tut-pop'); void this.box.offsetWidth; this.box.classList.add('tut-pop');
  }
  waitingButton() { return this.active && !!this.steps[this.i]?.btn; }
  next() {
    this.game.audio.play('questAccept');
    this.i++;
    if (this.i >= this.steps.length) return this.finish();
    this._enter();
  }
  finish() {
    this.active = false;
    this.box?.classList.add('hidden');
    try { localStorage.setItem(KEY, '1'); } catch { /* ignore */ }
    if (this.i >= this.steps.length) this.ui.questToast('Qo\'llanma', 'Tugallandi! Sozlamalardan qayta ko\'rish mumkin.');
  }
  update() {
    if (!this.active) return;
    const s = this.steps[this.i];
    if (s.progress) {
      const pr = s.progress();
      if (pr !== this.lastProg) { this.lastProg = pr; this.box.querySelector('.tut-prog').textContent = pr; }
    }
    if (s.check && s.check()) {
      this.box.querySelector('.tut-prog').textContent = '✅ Bajarildi!';
      s.check = ((orig) => orig)(s.check);
      if (!this._pending) { this._pending = true; setTimeout(() => { this._pending = false; this.next(); }, 700); }
    }
  }
}
