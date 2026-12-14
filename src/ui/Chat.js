import { el, esc } from './dom.js';
import { pick, rand } from '../core/utils.js';
import { xpToNext } from '../data/classes.js';
import { makeMyriadArm } from '../data/items.js';

// Chat window: system / loot / combat log plus ambient "world" chatter from
// simulated adventurers, and a few slash commands.
const NAMES = ['Sakura_uz', 'Kaito', 'Shohruh', 'Madina', 'Ryuu', 'Nilufar', 'Temur', 'Aiko', 'Dilshod', 'Yuki', 'Sardor', 'Malika'];
const LINES = [
  'Titan chuquriga LFG, tabib kerak!', 'Tikanzor goblinlari qayerda spawn bo\'ladi?', 'Nodir uzun qilich sotaman, PM',
  'Qabr ritsarlari juda qattiq uradi...', 'birinchi Epik dropim tushdi!!', 'Stixiyachida skill chain zo\'r ishlaydi',
  'maslahat: zarbadan oldin Q bossangiz PARRY bo\'ladi', 'Temirchi Gulnoza temir ruda bilan jihozni kuchaytiradi', 'Tubsizlik darvozasi shimoli-g\'arbiy tog\'larda',
  'Gorrat HP kamayganda g\'azablanadi, toshlardan ehtiyot bo\'ling', 'Ruh mohiyati sotadigan bormi?', 'gg, nihoyat Qa\'rni tozaladik',
  'Shift bilan dodge qilsangiz zarar o\'tmaydi', 'Ayozcho\'qqidagi arvohlar sekinlashtiradi, iksir oling', 'kimdir Ming Qiyofani yasabdi deb eshitdim...',
];
export class Chat {
  constructor(ui) {
    this.ui = ui;
    this.game = ui.game;
    this.focused = false;
    this.tab = 'all';
    this.msgs = [];
    this.root = el(`<div class="chat panel hidden faded">
      <div class="tabs"><button class="tab active" data-t="all">Hammasi</button><button class="tab" data-t="sys">Tizim</button><button class="tab" data-t="world">Dunyo</button><button class="tab" data-t="party">Jamoa</button><button class="tab" data-t="guild">Gildiya</button></div>
      <div class="log"></div>
      <input type="text" maxlength="120" placeholder="Enter — chat · /help — buyruqlar" />
    </div>`);
    ui.root.appendChild(this.root);
    this.log = this.root.querySelector('.log');
    this.input = this.root.querySelector('input');
    this.root.querySelector('.tabs').onclick = (e) => {
      const t = e.target.dataset.t; if (!t) return;
      this.tab = t;
      this.root.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b.dataset.t === t));
      this.render();
    };
    this.input.addEventListener('focus', () => { this.focused = true; this.root.classList.remove('faded'); this.game.input.exitLock(); });
    this.input.addEventListener('blur', () => { this.focused = false; this.root.classList.add('faded'); });
    this.worldTimer = rand(8, 15);
    setInterval(() => this._ambient(), 1000);
  }
  show() { this.root.classList.remove('hidden'); }
  focus() { this.input.focus(); }
  blur() { this.input.value = ''; this.input.blur(); }
  add(cat, cls, html) {
    this.msgs.push({ cat, cls, html });
    if (this.msgs.length > 120) this.msgs.shift();
    if (this.tab === 'all' || this.tab === cat) {
      const d = document.createElement('div');
      d.className = cls; d.innerHTML = html;
      this.log.appendChild(d);
      while (this.log.children.length > 120) this.log.firstChild.remove();
      this.log.scrollTop = this.log.scrollHeight;
    }
  }
  render() {
    this.log.innerHTML = this.msgs.filter((m) => this.tab === 'all' || m.cat === this.tab).map((m) => `<div class="${m.cls}">${m.html}</div>`).join('');
    this.log.scrollTop = this.log.scrollHeight;
  }
  system(text, cls = 'sys') { this.add('sys', cls, esc(text)); }
  party(who, text, color = '#9fd8ff') { this.add('party', 'party', `<b style="color:${color}">[${esc(who)}]</b> ${esc(text)}`); }
  guild(who, text) { this.add('guild', 'guild', `<b>&lt;Gildiya&gt; [${esc(who)}]</b> ${esc(text)}`); }
  loot(name, color) { this.add('sys', 'sys', `Olindi: <b style="color:${color}">[${esc(name)}]</b>`); }
  _ambient() {
    if (this.game.state !== 'playing') return;
    if ((this.worldTimer -= 1) > 0) return;
    this.worldTimer = rand(25, 60);
    this.add('world', 'world', `<b>[${pick(NAMES)}]</b>: ${esc(pick(LINES))}`);
  }
  send() {
    const v = this.input.value.trim();
    this.blur();
    if (!v) return;
    if (v.startsWith('/')) return this.command(v);
    this.add('world', 'me', `<b>[${esc(this.game.player.name)}]</b>: ${esc(v)}`);
  }
  command(v) {
    const [cmd, arg] = v.slice(1).split(/\s+/);
    const g = this.game, p = g.player;
    switch (cmd.toLowerCase()) {
      case 'help': this.system('Buyruqlar: /save, /loc, /played, /stuck, /clear, /tutorial, /g xabar. Dev: /level N, /gold N, /myriad, /god, /recruit id, /time soat, /weather turi'); break;
      case 'g': if (g.guild.has) g.guild.say(p.name, v.slice(3)); else this.system('Siz gildiyada emassiz.', 'warn'); break;
      case 'recruit': { const id = arg || 'arslon'; g.party.hired.add(id); g.party.invite(id); break; }
      case 'time': g.world.env.setHour?.(parseFloat(arg) || 12); this.system(`[dev] Vaqt: ${arg}`, 'warn'); break;
      case 'weather': g.world.env.setWeather?.(arg || 'rain'); break;
      case 'tp': { const [x, z] = (arg || '0,0').split(',').map(Number); g.teleport(x, z, x > 900); break; }
      case 'save': g.save.save(); this.system('O\'yin saqlandi.'); break;
      case 'loc': this.system(`Joylashuv: ${Math.round(p.pos.x)}, ${Math.round(p.pos.z)} — ${g.world.zoneAt(p.pos.x, p.pos.z).name}`); break;
      case 'played': this.system(`O\'ynalgan vaqt: ${Math.floor(g.playTime / 3600)} soat ${Math.floor((g.playTime % 3600) / 60)} daqiqa`); break;
      case 'stuck': g.teleport(0, 8, false); break;
      case 'tutorial': g.ui.tutorial.start(true); break;
      case 'clear': this.msgs = []; this.render(); break;
      // developer helpers for testing late-game content
      case 'level': { const n = Math.min(30, Math.max(1, parseInt(arg) || p.level + 1)); while (p.level < n) { p.xp = 0; p.gainXP(xpToNext(p.level)); } this.system(`[dev] Level: ${p.level}`, 'warn'); break; }
      case 'gold': g.inventory.addGold(parseInt(arg) || 1000); this.system('[dev] Oltin qo\'shildi', 'warn'); break;
      case 'myriad': g.inventory.addItem(makeMyriadArm(p.level)); this.system('[dev] Ming Qiyofa sumkaga qo\'shildi', 'warn'); break;
      case 'god': g.godMode = !g.godMode; this.system(`[dev] God mode ${g.godMode ? 'YONIQ' : 'O\'CHIQ'}`, 'warn'); break;
      default: this.system(`Noma\'lum buyruq: /${cmd}`, 'warn');
    }
  }
}
