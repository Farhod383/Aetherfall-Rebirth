import { el, esc } from './dom.js';
import { rarityById, itemStats, WEAPON_TYPES, ARMOR_TYPES, MYRIAD_FORMS } from '../data/items.js';

const STAT_NAMES = { atk: 'Hujum', def: 'Himoya', hp: 'HP', mp: 'MP', crit: 'Krit', spd: 'Tezlik' };
export const fmtStat = (k, v) => (k === 'crit' ? `${(v * 100).toFixed(1)}%` : k === 'spd' ? `${(v * 50).toFixed(1)}%` : Math.round(v));

export class Tooltip {
  constructor(ui) {
    this.ui = ui;
    this.el = el('<div class="tooltip panel hidden"></div>');
    document.body.appendChild(this.el);
  }
  _place(e) {
    const r = this.el.getBoundingClientRect();
    let x = e.clientX + 16, y = e.clientY + 16;
    if (x + r.width > innerWidth - 8) x = e.clientX - r.width - 16;
    if (y + r.height > innerHeight - 8) y = innerHeight - r.height - 8;
    this.el.style.left = x + 'px'; this.el.style.top = y + 'px';
  }
  hide() { this.el.classList.add('hidden'); }
  showItem(item, e, hint = '') {
    if (!item) return this.hide();
    const r = rarityById[item.rarity];
    const g = this.ui.game;
    let html = `<div class="tn" style="color:${r.color}">${item.icon} ${esc(item.name)}${item.upgrade ? ` <span style="color:#7fffd4">+${item.upgrade}</span>` : ''}</div>`;
    if (item.kind === 'equipment') {
      const type = item.slot === 'weapon' ? (item.wtype === 'myriad' ? 'O\'zgaruvchi qurol' : WEAPON_TYPES[item.wtype].name) : ARMOR_TYPES[item.slot].name;
      html += `<div class="tr">${r.name} ${type} · Buyum darajasi ${item.level}</div>`;
      const st = itemStats(item);
      const eq = g.inventory.equipment[item.slot];
      const cmp = eq && eq !== item ? itemStats(eq) : null;
      html += '<div class="st">' + Object.entries(st).map(([k, v]) => {
        let diff = '';
        if (cmp) { const d = v - (cmp[k] || 0); if (Math.abs(d) > 0.0005) diff = ` <span class="${d > 0 ? 'up' : 'dn'}">(${d > 0 ? '+' : ''}${fmtStat(k, d)})</span>`; }
        return `+${fmtStat(k, v)} ${STAT_NAMES[k]}${diff}`;
      }).join('<br>') + '</div>';
      if (item.wtype === 'myriad') html += `<div class="d">${esc(item.desc)}</div><div class="h">Formalar: ${MYRIAD_FORMS.slice(0, item.awakened ? 5 : 3).map((f) => f.icon + ' ' + f.name).join(', ')}${item.awakened ? '' : ' · (uyg\'otilgandan keyin yana 2 ta)'}</div>`;
      const err = g.inventory.canEquip(item);
      if (err && !Object.values(g.inventory.equipment).includes(item)) html += `<div class="h" style="color:#ff8a7a">${esc(err)}</div>`;
    } else {
      html += `<div class="tr">${r.name} ${item.kind === 'material' ? 'Material' : 'Iste\'mol buyumi'}</div><div class="d">${esc(item.desc || '')}</div>`;
    }
    html += `<div class="tr" style="margin-top:6px">Sotish narxi: ${g.inventory.sellValue(item)} 🪙</div>`;
    if (hint) html += `<div class="h">${hint}</div>`;
    this.el.innerHTML = html;
    this.el.classList.remove('hidden');
    this._place(e);
  }
  showSkill(s, e) {
    const g = this.ui.game;
    const lvl = g.skills.levelOf(s);
    const res = g.player.resource === 'mana' ? 'MP' : 'Energiya';
    this.el.innerHTML = `<div class="tn gold">${s.icon} ${esc(s.name)}</div>
      <div class="tr">${lvl ? `Rank ${lvl}/5` : `${s.unlock}-darajada ochiladi`} · ${s.cost} ${res} · ${g.skills.scaledCd(s).toFixed(1)}s cooldown</div>
      <div>${esc(s.desc)}</div>
      ${s.mult ? `<div class="st" style="margin-top:6px">Zarar: ${Math.round(g.skills.scaledMult(s) * 100)}% ATK${s.ticks > 1 ? ` × ${s.ticks} zarba` : ''}${s.count > 1 ? ` × ${s.count} snaryad` : ''}${s.burst ? ` × ${s.burst} o\'q` : ''}</div>` : ''}
      ${s.stun ? `<div class="h">${s.stun}s karaxt qiladi</div>` : ''}${s.slow ? `<div class="h">${s.slow}s sekinlashtiradi</div>` : ''}${s.burn ? `<div class="h">${s.burn}s yondiradi</div>` : ''}${s.poison ? `<div class="h">${s.poison}s zaharlaydi</div>` : ''}`;
    this.el.classList.remove('hidden');
    this._place(e);
  }
}
