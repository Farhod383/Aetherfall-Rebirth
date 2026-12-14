import { bus } from '../core/EventBus.js';
import { CLASSES } from '../data/classes.js';
import { itemStats, generateEquipment, makeConsumable, makeMaterial, RECIPES, CONSUMABLES, rarityById } from '../data/items.js';

export const BAG_SIZE = 36;
export const SLOTS = ['weapon', 'offhand', 'helm', 'chest', 'boots', 'ring'];
export const SLOT_NAMES = { weapon: 'Qurol', offhand: 'Qalqon', helm: 'Bosh', chest: 'Ko\'krak', boots: 'Oyoq', ring: 'Uzuk' };

export class Inventory {
  constructor(game, data) {
    this.game = game;
    this.items = new Array(BAG_SIZE).fill(null);
    this.equipment = Object.fromEntries(SLOTS.map((s) => [s, null]));
    this.gold = 0;
    if (data) {
      data.items.forEach((it, i) => (this.items[i] = it));
      Object.assign(this.equipment, data.equipment);
      this.gold = data.gold;
    }
  }
  starterKit(classId) {
    const c = CLASSES[classId];
    const w = generateEquipment(1, { rarity: 'common', slot: 'weapon', wtype: c.weapon });
    w.name = 'Boshlang\'ich ' + w.name.toLowerCase();
    this.equipment.weapon = w;
    this.equipment.chest = { ...generateEquipment(1, { rarity: 'common', slot: 'chest' }), name: 'Sayyoh kamzuli' };
    this.addItem(makeConsumable('hp_potion', 5), true);
    this.addItem(makeConsumable('mp_potion', 3), true);
    this.addItem(makeMaterial('iron_ore', 2), true);
    this.gold = 50;
  }
  changed() { bus.emit('inventoryChanged'); }
  freeSlots() { return this.items.filter((x) => !x).length; }
  addGold(n) { this.gold += n; this.changed(); }
  addItem(item, quiet = false) {
    if (item.stackable) {
      const ex = this.items.find((x) => x && x.stackable && x.id === item.id);
      if (ex) { ex.qty += item.qty; this.changed(); if (!quiet) this._announce(item); bus.emit('itemGained', item); return true; }
    }
    const i = this.items.indexOf(null);
    if (i < 0) { this.game.ui.toast('Inventar to\'la!'); return false; }
    this.items[i] = item;
    this.changed();
    if (!quiet) this._announce(item);
    bus.emit('itemGained', item);
    return true;
  }
  _announce(item) {
    const r = rarityById[item.rarity];
    this.game.ui.chat.loot(item.qty > 1 ? `${item.name} x${item.qty}` : item.name, r.color);
  }
  count(id) { return this.items.reduce((s, x) => s + (x && x.id === id ? x.qty : 0), 0); }
  consume(id, qty) {
    for (let i = 0; i < this.items.length && qty > 0; i++) {
      const x = this.items[i];
      if (!x || x.id !== id) continue;
      const take = Math.min(qty, x.qty);
      x.qty -= take; qty -= take;
      if (x.qty <= 0) this.items[i] = null;
    }
    this.changed();
  }
  hasNeeds(needs) { return Object.entries(needs).every(([id, q]) => this.count(id) >= q); }

  canEquip(item) {
    const c = CLASSES[this.game.player.classId];
    if (item.kind !== 'equipment') return 'Bu jihoz emas';
    if (item.slot === 'weapon' && item.wtype !== 'myriad' && !c.allowed.includes(item.wtype)) return `${c.name} bu qurolni ishlata olmaydi`;
    if (item.slot === 'offhand' && !c.offhand) return `${c.name} qalqon ishlata olmaydi`;
    if (item.level > this.game.player.level + 2) return `${item.level - 2}-daraja kerak`;
    return null;
  }
  equip(i) {
    const item = this.items[i];
    if (!item) return;
    const err = this.canEquip(item);
    if (err) { this.game.ui.toast(err); this.game.audio.play('error'); return; }
    const prev = this.equipment[item.slot];
    this.equipment[item.slot] = item;
    this.items[i] = prev;
    this._afterEquip();
    this.game.audio.play('equip');
  }
  unequip(slot) {
    const it = this.equipment[slot];
    if (!it) return;
    if (slot === 'weapon') { this.game.ui.toast('Qurolsiz qolib bo\'lmaydi.'); return; }
    const i = this.items.indexOf(null);
    if (i < 0) { this.game.ui.toast('Inventar to\'la!'); return; }
    this.items[i] = it;
    this.equipment[slot] = null;
    this._afterEquip();
  }
  _afterEquip() {
    const p = this.game.player;
    if (!p.myriad) p.form = 0;
    p.recalc();
    p.refreshVisuals();
    this.changed();
  }
  useItem(i) {
    const it = this.items[i];
    if (!it) return;
    if (it.kind === 'equipment') return this.equip(i);
    if (it.kind !== 'consumable') return;
    const c = CONSUMABLES[it.id];
    const p = this.game.player;
    if (c.heal) p.heal(p.stats.maxHp * c.heal);
    if (c.mana) p.restoreMp(p.stats.maxMp * c.mana);
    this.game.audio.play('potion');
    this.game.particles.emit(p.handPos(), { count: 15, color: c.heal ? 0xff5577 : 0x55aaff, speed: 2, life: 0.8, up: 2 });
    it.qty--;
    if (it.qty <= 0) this.items[i] = null;
    this.changed();
  }
  sellValue(it) { return Math.max(1, Math.round(it.value * (1 + 0.25 * (it.upgrade || 0)) * 0.5)) * (it.qty || 1); }
  sell(i) {
    const it = this.items[i];
    if (!it) return;
    if (it.legendary) { this.game.ui.toast('Ming Qiyofani sotib bo\'lmaydi.'); return; }
    const v = this.sellValue(it);
    this.items[i] = null;
    this.gold += v;
    this.game.audio.play('coin');
    this.game.ui.chat.system(`${it.name} ${v} oltinga sotildi.`);
    this.changed();
  }
  equipStats() {
    const out = {};
    for (const s of SLOTS) {
      const st = itemStats(this.equipment[s]);
      for (const [k, v] of Object.entries(st)) out[k] = (out[k] || 0) + v;
    }
    return out;
  }
  // ---- blacksmith ----
  upgradeCost(it) {
    const u = it.upgrade || 0;
    return { gold: Math.round(40 * (u + 1) * (u + 1) * (1 + it.level / 8)), ore: u + 1, chance: [1, 1, 0.95, 0.88, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3][u] ?? 0 };
  }
  upgrade(it) {
    if (!it || it.kind !== 'equipment') return { ok: false, msg: 'Buyumni tanlang' };
    if ((it.upgrade || 0) >= 10) return { ok: false, msg: 'Allaqachon +10' };
    const c = this.upgradeCost(it);
    if (this.gold < c.gold) return { ok: false, msg: 'Oltin yetmaydi' };
    if (this.count('iron_ore') < c.ore) return { ok: false, msg: 'Temir ruda yetmaydi' };
    this.gold -= c.gold;
    this.consume('iron_ore', c.ore);
    if (Math.random() <= c.chance) {
      it.upgrade = (it.upgrade || 0) + 1;
      this.game.player.recalc();
      this.changed();
      return { ok: true, msg: `Muvaffaqiyat! ${it.name} endi +${it.upgrade}` };
    }
    this.changed();
    return { ok: false, failed: true, msg: 'Kuchaytirish omadsiz bo\'ldi... materiallar yo\'qoldi.' };
  }
  craft(recipe) {
    const p = this.game.player;
    if (this.gold < recipe.gold) return { ok: false, msg: 'Oltin yetmaydi' };
    if (!this.hasNeeds(recipe.needs)) return { ok: false, msg: 'Materiallar yetmaydi' };
    if (recipe.special === 'awaken') {
      const m = this.findMyriad();
      if (!m) return { ok: false, msg: 'Sizga Ming Qiyofa kerak' };
      if (m.awakened) return { ok: false, msg: 'Allaqachon uyg\'otilgan' };
      this._pay(recipe);
      m.awakened = true; m.name = 'Myriad Arm, Awakened';
      for (const k in m.base) m.base[k] = k === 'crit' ? +(m.base[k] * 1.25).toFixed(3) : Math.round(m.base[k] * 1.25);
      p.recalc();
      bus.emit('crafted', recipe.id);
      return { ok: true, msg: 'Ming Qiyofa uyg\'ondi! Egida va O\'roq formalari ochildi.' };
    }
    if (this.freeSlots() < 1) return { ok: false, msg: 'Inventar to\'la' };
    this._pay(recipe);
    const item = recipe.make(p);
    this.addItem(item);
    bus.emit('crafted', recipe.id);
    return { ok: true, msg: `${item.name} yasaldi!`, item };
  }
  _pay(recipe) { this.gold -= recipe.gold; for (const [id, q] of Object.entries(recipe.needs)) this.consume(id, q); }
  findMyriad() { return this.equipment.weapon?.wtype === 'myriad' ? this.equipment.weapon : this.items.find((x) => x && x.wtype === 'myriad'); }
  sort() {
    const order = { equipment: 0, consumable: 1, material: 2 };
    const r = ['legendary', 'epic', 'rare', 'uncommon', 'common'];
    const list = this.items.filter(Boolean).sort((a, b) => order[a.kind] - order[b.kind] || r.indexOf(a.rarity) - r.indexOf(b.rarity) || (b.level || 0) - (a.level || 0));
    this.items = [...list, ...new Array(BAG_SIZE - list.length).fill(null)];
    this.changed();
  }
  serialize() { return { items: this.items, equipment: this.equipment, gold: this.gold }; }
}
export { RECIPES };
