import { el, esc } from './dom.js';
import { rarityById, RECIPES, MATERIALS, makeConsumable, makeMaterial, generateEquipment, itemStats } from '../data/items.js';
import { fmtStat } from './Tooltip.js';
import { CLASSES } from '../data/classes.js';

const GREETINGS = {
  maren: ['Shon-sharaf zali ming yildan beri turibdi. Yana ming yil tursin.', 'Ehtiyot bo\'l, bolam.'],
  brannoc: ['Qilichingni o\'tkir, ko\'zingni ochiq tut.', 'Monstrlar kundan-kunga dadillashyapti.'],
  hilda: ['Biror narsa yasash kerakmi? Sandonim ishga tayyor.', 'Material va oltin olib kel — seni afsonaga aylantiraman.'],
  oswin: ['Nurobodning eng zo\'r mollari! Aslida... yagona mollari.', 'Iksir, ruda, teri — hammasini olaman va sotaman.'],
  kael: ['Ur, dodge qil, yana ur! Ritm — hamma narsa.', 'Turli skillarni ulasang, kuchliroq uradi. Qo\'g\'irchoqlarda sinab ko\'r.'],
  lira: ['Tubsizlik darvozasi tunda g\'uvillaydi. Pastda nimadir qimirlayapti.', 'Qa\'rga faqat kuchlilar kirsin.'],
  guildmaster: ['Sarguzashtchilar gildiyasiga xush kelibsiz! Bu yerda afsonalar tug\'iladi.', 'Yakka bo\'ri uzoqqa bormaydi. Gildiya — kuch.'],
  arbiter: ['Kolizey — shon-sharaf maydoni. Jasoratingni isbotla!', 'Bugun kim bilan jang qilasan, jangchi?'],
  harbormaster: ['Kemalar kelib-ketadi, lekin katakombalar qadimdan shu yerda.', 'Daryo bo\'yida ehtiyot bo\'l — g\'arbdagi kirish joyidan sovuq shamol esadi.'],
  villager: ['Tegirmonimiz eng yaxshi un tortadi!', 'Ari to\'dalari hosilimizni yeb qo\'yyapti...'],
};
const SHOP = [
  { make: () => makeConsumable('hp_potion', 1), price: 25 },
  { make: () => makeConsumable('mp_potion', 1), price: 25 },
  { make: () => makeMaterial('iron_ore', 1), price: 30 },
  { make: () => makeMaterial('beast_hide', 1), price: 18 },
  { make: () => makeMaterial('arcane_dust', 1), price: 24 },
  { make: (p) => generateEquipment(p.level, { rarity: 'uncommon', slot: 'weapon', wtype: CLASSES[p.classId].weapon }), price: (p) => 80 + p.level * 25, label: 'Noodatiy klass quroli' },
  { make: (p) => generateEquipment(p.level, { rarity: 'uncommon' }), price: (p) => 60 + p.level * 20, label: 'Sirli jihoz' },
];

export class Dialog {
  constructor(ui) { this.ui = ui; this.game = ui.game; this.box = null; this.mode = null; }
  isOpen() { return !!this.box || !!this.win; }
  close(silent = false) {
    this.box?.remove(); this.box = null;
    this.win?.remove(); this.win = null;
    this.mode = null;
    if (!silent) this.ui.afterModalChange();
  }
  refresh() { if (this.mode === 'shop') this._shop(); if (this.mode === 'smith') this._smith(); }

  open(npc) {
    this.ui.panels.closeAll(true);
    this.close(true);
    this.npc = npc;
    this.game.quests.onTalk(npc.id);
    this.game.npcs.refreshMarkers();
    this._main();
    this.game.audio.play('open');
    this.ui.afterModalChange();
  }
  _frame(text, opts) {
    this.box?.remove();
    this.box = el(`<div id="dialog" class="panel"><div class="who">${esc(this.npc.name)}<small>&lt;${esc(this.npc.title)}&gt;</small></div><div class="txt">${text}</div><div class="opts"></div></div>`);
    const o = this.box.querySelector('.opts');
    for (const [label, fn] of opts) {
      const b = el(`<button class="opt">${label}</button>`);
      b.onclick = () => { this.game.audio.play('click'); fn(); };
      o.appendChild(b);
    }
    this.ui.root.appendChild(this.box);
  }
  _main() {
    const n = this.npc, qs = this.game.quests;
    const opts = [];
    for (const q of qs.readyFor(n.id)) opts.push([`<span class="m">?</span>${esc(q.name)} <span class="muted">(bajarildi)</span>`, () => this._turnIn(q)]);
    for (const q of qs.availableFor(n.id)) opts.push([`<span class="m">!</span>${esc(q.name)}`, () => this._offer(q)]);
    for (const q of qs.activeFor(n.id)) opts.push([`<span class="m" style="color:#aaa">…</span>${esc(q.name)} <span class="muted">(jarayonda)</span>`, () => this._frame(esc(q.text), [['Orqaga', () => this._main()]])]);
    if (n.role === 'shop') opts.push(['🪙 Mollaringizni ko\'raychi', () => this._openShop()]);
    if (n.role === 'smith') opts.push(['⚒️ Ustaxona: kuchaytirish va yasash', () => this._openSmith()]);
    if (n.role === 'guild') {
      opts.push([this.game.guild.has ? '🏰 Gildiyamni boshqarish' : '🏰 O\'z gildiyamni tuzmoqchiman', () => { this.close(true); this.ui.panels.open('guild'); }]);
      opts.push(['📜 Gildiya topshiriqlari (hamma uchun)', () => { this.close(true); this.ui.panels.open('missions', { tab: 'guild' }); }]);
      opts.push(['👥 Sarguzashtchilarni yollash', () => { this.close(true); this.ui.panels.open('recruit'); }]);
    }
    if (n.role === 'arena') opts.push(['⚔️ Kolizey: PvP janglari', () => { this.close(true); this.ui.panels.open('pvp'); }]);
    opts.push(['Xayr', () => this.close()]);
    const g = GREETINGS[n.id] || ['Salom.'];
    this._frame(esc(g[Math.floor(Math.random() * g.length)]), opts);
  }
  // free-form dialog for ambient NPCs (bartender, innkeeper...)
  openCustom(who, text, opts) {
    this.ui.panels.closeAll(true);
    this.close(true);
    this.npc = { name: who.name, title: who.title || '' };
    this._frame(esc(text), opts);
    this.game.audio.play('open');
    this.ui.afterModalChange();
  }
  _rewards(r) {
    return `<div style="margin-top:10px">${r.xp ? `<span class="reward">✨ ${r.xp} XP</span>` : ''}${r.gold ? `<span class="reward">🪙 ${r.gold}</span>` : ''}${r.equip ? `<span class="reward" style="color:${rarityById[r.equip.rarity].color}">🎁 ${rarityById[r.equip.rarity].name} jihoz</span>` : ''}${(r.items || []).map(([id, n]) => `<span class="reward">📦 ${(MATERIALS[id]?.name || (id === 'hp_potion' ? 'HP iksiri' : 'MP iksiri'))} x${n}</span>`).join('')}</div>`;
  }
  _offer(q) {
    this._frame(`<b class="gold">${esc(q.name)}</b><br>${esc(q.text)}${this._rewards(q.reward)}`, [
      ['✔ Questni qabul qilish', () => { this.game.quests.accept(q); this.game.npcs.refreshMarkers(); this._main(); }],
      ['Hozir emas', () => this._main()],
    ]);
  }
  _turnIn(q) {
    this._frame(`<b class="gold">${esc(q.name)}</b><br>${esc(q.done)}${this._rewards(q.reward)}`, [
      ['✔ Questni topshirish', () => { this.game.quests.turnIn(q); this.game.npcs.refreshMarkers(); this._main(); }],
    ]);
  }

  // ---------------- shop ----------------
  _openShop() { this.box?.remove(); this.box = null; this.mode = 'shop'; this._shop(); }
  _window(title, html) {
    if (!this.win) {
      this.win = el(`<div class="window panel" style="min-width:760px"><div class="window-head"><h2></h2><button class="x-btn">✕</button></div><div class="window-body"></div></div>`);
      this.win.querySelector('.x-btn').onclick = () => this.close();
      this.ui.root.appendChild(this.win);
    }
    this.win.querySelector('h2').textContent = title;
    this.win.querySelector('.window-body').innerHTML = html;
    return this.win.querySelector('.window-body');
  }
  _shop() {
    const g = this.game, p = g.player, inv = g.inventory;
    const goods = SHOP.map((s) => ({ ...s, preview: s.make(p), cost: typeof s.price === 'function' ? s.price(p) : s.price }));
    const body = this._window('Savdogar Otabek', `<div style="display:flex;gap:18px">
      <div style="flex:1"><h3 style="margin-top:0">Sotib olish</h3>${goods.map((s, i) => `<div class="shop-row"><span class="ic">${s.preview.icon}</span><span class="nm">${esc(s.label || s.preview.name)}</span><span class="gold">${s.cost} 🪙</span><button class="btn small" data-buy="${i}" ${inv.gold < s.cost ? 'disabled' : ''}>Olish</button></div>`).join('')}</div>
      <div><h3 style="margin-top:0">Sotish — buyumga o\'ng tugma</h3><div class="grid">${inv.items.map((it, i) => this.ui.panels.itemSlot(it, `data-i="${i}"`)).join('')}</div>
      <div class="inv-foot"><span class="gold" style="font-size:15px">🪙 ${inv.gold.toLocaleString()}</span><button class="btn small" data-a="sellcommon">Barcha oddiy jihozlarni sotish</button></div></div></div>`);
    body.querySelectorAll('[data-buy]').forEach((b) => (b.onclick = () => {
      const s = goods[+b.dataset.buy];
      if (inv.gold < s.cost) return;
      const item = s.make(p);
      if (inv.addItem(item)) { inv.gold -= s.cost; g.audio.play('coin'); inv.changed(); }
    }));
    this.ui.panels._bindItems(body, { onUse: (i) => inv.sell(i), hint: (it) => `O\'ng tugma — ${inv.sellValue(it)} 🪙 ga sotish` });
    body.querySelector('[data-a=sellcommon]').onclick = () => { inv.items.forEach((it, i) => { if (it && it.kind === 'equipment' && it.rarity === 'common') inv.sell(i); }); };
  }

  // ---------------- blacksmith ----------------
  _openSmith() { this.box?.remove(); this.box = null; this.mode = 'smith'; this.smithTab = this.smithTab || 'upgrade'; this._smith(); }
  _smith() {
    const g = this.game, inv = g.inventory;
    const tabs = `<div class="tabs"><button class="tab ${this.smithTab === 'upgrade' ? 'active' : ''}" data-t="upgrade">⚒️ Kuchaytirish</button><button class="tab ${this.smithTab === 'craft' ? 'active' : ''}" data-t="craft">🔨 Yasash</button></div>`;
    let html;
    if (this.smithTab === 'upgrade') {
      const all = [...Object.values(inv.equipment).filter(Boolean), ...inv.items.filter((x) => x && x.kind === 'equipment')];
      if (!all.includes(this.sel)) this.sel = inv.equipment.weapon;
      const it = this.sel;
      let info = '<div class="muted">Kuchaytirish uchun buyumni tanlang.</div>';
      if (it) {
        const c = inv.upgradeCost(it);
        const cur = itemStats(it), next = itemStats({ ...it, upgrade: (it.upgrade || 0) + 1 });
        info = `<div class="tn" style="font-family:var(--font-title);color:${rarityById[it.rarity].color};font-size:16px">${it.icon} ${esc(it.name)} ${it.upgrade ? '+' + it.upgrade : ''}</div>
          ${(it.upgrade || 0) >= 10 ? '<p class="gold">Maksimal darajaga yetdi.</p>' : `
          <div style="margin:8px 0">${Object.keys(cur).map((k) => `<div>${k.toUpperCase()}: ${fmtStat(k, cur[k])} → <b style="color:#7dff7d">${fmtStat(k, next[k])}</b></div>`).join('')}</div>
          <div>Narxi: <span class="need ${inv.gold >= c.gold ? 'ok' : 'no'}">${c.gold} 🪙</span> · <span class="need ${inv.count('iron_ore') >= c.ore ? 'ok' : 'no'}">${c.ore} Temir ruda (bor: ${inv.count('iron_ore')})</span></div>
          <div class="chance">Muvaffaqiyat ehtimoli: ${(c.chance * 100).toFixed(0)}% · omadsizlikda faqat materiallar yo\'qoladi (buyum saqlanadi)</div>
          <button class="btn primary" style="margin-top:10px" data-a="upgrade">+${(it.upgrade || 0) + 1} gacha kuchaytirish</button>`}`;
      }
      html = `${tabs}<div style="display:flex;gap:18px"><div><h3 style="margin-top:0">Jihozlaringiz</h3><div class="grid">${all.map((x, i) => this.ui.panels.itemSlot(x, `data-u="${i}" class="${x === it ? 'sel' : ''}"`)).join('')}</div></div>
        <div style="flex:1"><div class="upg-box">${info}</div><div class="muted" style="margin-top:8px;font-size:12px">Temir ruda goblin va suyak kamonchilardan tushadi yoki Savdogar Otabekdan sotib olinadi.</div></div></div>`;
      const body = this._window('Temirchi Gulnoza — Ustaxona', html);
      body.querySelectorAll('[data-u]').forEach((s) => {
        const item = all[+s.dataset.u];
        if (item === it) s.classList.add('sel');
        s.onclick = () => { this.sel = item; this._smith(); };
        s.onmouseenter = (e) => this.ui.tooltip.showItem(item, e);
        s.onmouseleave = () => this.ui.tooltip.hide();
      });
      const ub = body.querySelector('[data-a=upgrade]');
      if (ub) ub.onclick = () => {
        const r = inv.upgrade(it);
        this.ui.toast(r.msg, r.ok ? '#7dff7d' : '#ff8a7a');
        g.audio.play(r.ok ? 'upgrade' : r.failed ? 'fail' : 'error');
        if (r.ok) { g.particles.emit(g.player.handPos(), { count: 30, color: 0xffd76b, speed: 5, life: 0.7 }); g.player.refreshVisuals(); }
        this._smith();
      };
    } else {
      html = `${tabs}<div style="max-height:60vh;overflow:auto">${RECIPES.map((r, i) => {
        const can = inv.gold >= r.gold && inv.hasNeeds(r.needs);
        const needs = Object.entries(r.needs).map(([id, q]) => `<span class="need ${inv.count(id) >= q ? 'ok' : 'no'}">${MATERIALS[id].icon} ${MATERIALS[id].name} ${inv.count(id)}/${q}</span>`).join(' · ');
        return `<div class="recipe"><span class="ic">${r.icon}</span><div class="nm"><b>${esc(r.name)}</b>${r.desc ? `<div class="muted" style="font-size:11px">${esc(r.desc)}</div>` : ''}<div style="font-size:11.5px">${needs} · <span class="need ${inv.gold >= r.gold ? 'ok' : 'no'}">${r.gold} 🪙</span></div></div><button class="btn small ${r.id === 'myriad_arm' ? 'primary' : ''}" data-c="${i}" ${can ? '' : 'disabled'}>Yasash</button></div>`;
      }).join('')}</div>`;
      const body = this._window('Temirchi Gulnoza — Ustaxona', html);
      body.querySelectorAll('[data-c]').forEach((b) => (b.onclick = () => {
        const r = inv.craft(RECIPES[+b.dataset.c]);
        this.ui.toast(r.msg, r.ok ? '#7dff7d' : '#ff8a7a');
        g.audio.play(r.ok ? 'upgrade' : 'error');
        if (r.ok && (r.item?.legendary || RECIPES[+b.dataset.c].special)) { this.ui.banner('AFSONA YASALDI', r.msg); g.effects.pillar(g.player.pos, 0xff9a1f, 2, 12, 1.5); }
        this._smith();
      }));
    }
    this.win.querySelectorAll('[data-t]').forEach((b) => (b.onclick = () => { this.smithTab = b.dataset.t; this._smith(); }));
  }
}
