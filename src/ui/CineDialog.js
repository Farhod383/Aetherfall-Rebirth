import { el, esc } from './dom.js';

// Cinematic dialogue: letterbox bars, speaker name, typewriter text and
// numbered response options (mouse, 1-4, Space/Enter to continue).
export class CineDialog {
  constructor(ui) {
    this.ui = ui;
    this.root = el(`<div id="cine" class="hidden">
      <div class="lb top"></div><div class="lb bot"></div>
      <div class="cine-fade"></div>
      <div class="cine-title"></div>
      <div class="cine-sub"></div>
      <div class="cine-box hidden"><div class="who"></div><div class="txt"></div><div class="opts"></div><div class="hint">Davom etish — Space / sichqoncha</div></div>
      <button class="cine-skip">O'tkazib yuborish ⏭</button>
    </div>`);
    ui.root.appendChild(this.root);
    this.box = this.root.querySelector('.cine-box');
    this.fadeEl = this.root.querySelector('.cine-fade');
    this.onSkip = null;
    this.root.querySelector('.cine-skip').onclick = () => this.onSkip?.();
    this.box.addEventListener('click', (e) => { if (!e.target.closest('.opt')) this._advance(); });
    window.addEventListener('keydown', (e) => {
      if (this.root.classList.contains('hidden')) return;
      if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
      if (e.code === 'Escape') { this.onSkip?.(); return; }
      if (this.box.classList.contains('hidden')) return;
      if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); this._advance(); }
      const n = Number(e.key);
      if (n >= 1 && n <= 4 && this.cur?.options && this.typed) this._choose(n - 1);
    });
  }
  show(on = true) { this.root.classList.toggle('hidden', !on); }
  letterbox(on) { this.root.classList.toggle('bars', on); }
  skipVisible(on) { this.root.querySelector('.cine-skip').style.display = on ? '' : 'none'; }
  // fade to a colour (black/white) and back; returns a promise resolved when covered
  fade(to, color = '#000', ms = 900) {
    this.fadeEl.style.transition = `opacity ${ms}ms ease`;
    this.fadeEl.style.background = color;
    this.fadeEl.style.opacity = to ? '1' : '0';
    return new Promise((r) => setTimeout(r, ms));
  }
  subtitle(text, ms = 3500) {
    const s = this.root.querySelector('.cine-sub');
    s.innerHTML = text ? esc(text) : '';
    s.classList.toggle('on', !!text);
    clearTimeout(this._subT);
    if (text && ms) this._subT = setTimeout(() => s.classList.remove('on'), ms);
  }
  title(big, small) {
    const t = this.root.querySelector('.cine-title');
    t.innerHTML = big ? `<div class="b">${esc(big)}</div><div class="s">${esc(small || '')}</div>` : '';
    t.classList.remove('on'); void t.offsetWidth; if (big) t.classList.add('on');
  }
  // node: { who, text, options: [{ text, then }] , then }
  say(node) {
    this.cur = node;
    this.typed = false;
    this.box.classList.remove('hidden');
    this.box.querySelector('.who').textContent = node.who || '';
    this.box.querySelector('.opts').innerHTML = '';
    this.box.querySelector('.hint').style.visibility = node.options ? 'hidden' : 'visible';
    const txt = this.box.querySelector('.txt');
    const full = node.text;
    let i = 0;
    clearInterval(this._typeT);
    txt.textContent = '';
    this._typeT = setInterval(() => {
      i += 2;
      txt.textContent = full.slice(0, i);
      if (i >= full.length) this._typed();
    }, 28);
    this.ui.game.audio.play('click');
  }
  hideBox() { this.box.classList.add('hidden'); this.cur = null; clearInterval(this._typeT); }
  _typed() {
    clearInterval(this._typeT);
    this.typed = true;
    this.box.querySelector('.txt').textContent = this.cur.text;
    if (this.cur.options) {
      this.box.querySelector('.opts').innerHTML = this.cur.options.map((o, k) => `<button class="opt" data-i="${k}"><span>${k + 1}</span>${esc(o.text)}</button>`).join('');
      this.box.querySelectorAll('.opt').forEach((b) => (b.onclick = () => this._choose(Number(b.dataset.i))));
    }
  }
  _advance() {
    if (!this.cur) return;
    if (!this.typed) { this._typed(); return; }
    if (this.cur.options) return;
    const n = this.cur; this.hideBox(); n.then?.();
  }
  _choose(k) {
    const o = this.cur?.options?.[k];
    if (!o) return;
    this.ui.game.audio.play('questAccept');
    this.hideBox();
    o.then?.();
  }
}
