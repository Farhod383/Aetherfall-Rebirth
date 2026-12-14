import { QUESTS, questById } from '../data/quests.js';
import { ENEMIES } from '../data/enemies.js';
import { RECIPES, makeMaterial, makeConsumable, generateEquipment, CONSUMABLES } from '../data/items.js';
import { bus } from '../core/EventBus.js';

export class QuestSystem {
  constructor(game, data) {
    this.game = game;
    this.state = data?.state || {};
    this.tracked = data?.tracked ?? null;
    bus.on('enemyKilled', (e) => this._progress('kill', e.type));
    bus.on('crafted', (id) => this._progress('craft', id));
  }
  status(id) { return this.state[id]?.status || null; }
  turnInNpc(q) { return q.type === 'talk' ? q.target : q.giver; }
  isAvailable(q) {
    if (this.state[q.id]) return false;
    if (q.after && this.status(q.after) !== 'done') return false;
    return this.game.player.level >= q.level;
  }
  availableFor(npcId) { return QUESTS.filter((q) => q.giver === npcId && this.isAvailable(q)); }
  readyFor(npcId) { return QUESTS.filter((q) => this.status(q.id) === 'ready' && this.turnInNpc(q) === npcId); }
  activeFor(npcId) { return QUESTS.filter((q) => this.status(q.id) === 'active' && q.giver === npcId); }
  // which marker an NPC shows
  npcMarker(npcId) {
    if (this.readyFor(npcId).length) return '?';
    if (QUESTS.some((q) => q.type === 'talk' && q.target === npcId && this.status(q.id) === 'active')) return '?';
    if (this.availableFor(npcId).length) return '!';
    return null;
  }
  // talk-quests complete when you speak with their target
  onTalk(npcId) {
    for (const q of QUESTS) if (q.type === 'talk' && q.target === npcId && this.status(q.id) === 'active') this.state[q.id].status = 'ready';
  }
  accept(q) {
    const prog = {};
    for (const k in q.targets || {}) prog[k] = 0;
    this.state[q.id] = { status: q.type === 'talk' ? 'active' : 'active', progress: prog };
    this.tracked = q.id;
    this.game.audio.play('questAccept');
    this.game.ui.questToast('Yangi quest', q.name);
    this.game.ui.chat.system(`Quest qabul qilindi: ${q.name}`, 'quest');
    // craft quests might already be satisfied
    if (q.type === 'craft' && this.game.inventory.findMyriad()) this._progress('craft', 'myriad_arm');
    bus.emit('questsChanged');
  }
  _progress(kind, key) {
    let changed = false;
    for (const q of QUESTS) {
      const st = this.state[q.id];
      if (!st || st.status !== 'active' || q.type !== kind || !(key in (q.targets || {}))) continue;
      st.progress[key] = Math.min(q.targets[key], (st.progress[key] || 0) + 1);
      changed = true;
      if (Object.entries(q.targets).every(([k, n]) => (st.progress[k] || 0) >= n)) {
        st.status = 'ready';
        this.game.ui.questToast('Quest bajarildi', `${q.name} — ${this.game.npcs.nameOf(this.turnInNpc(q))} oldiga qayting`);
        this.game.audio.play('questDone');
        this.game.ui.chat.system(`Vazifa bajarildi: ${q.name}`, 'quest');
      }
    }
    if (changed) bus.emit('questsChanged');
  }
  turnIn(q) {
    const st = this.state[q.id];
    if (!st || st.status !== 'ready') return;
    st.status = 'done';
    const r = q.reward || {};
    const g = this.game;
    if (r.gold) g.inventory.addGold(r.gold);
    for (const [id, qty] of r.items || []) g.inventory.addItem(CONSUMABLES[id] ? makeConsumable(id, qty) : makeMaterial(id, qty));
    if (r.equip) g.inventory.addItem(generateEquipment(g.player.level, { ...r.equip, classId: g.player.classId }));
    g.ui.chat.system(`Quest yakunlandi: ${q.name} (+${r.gold || 0} oltin)`, 'quest');
    g.ui.questToast('Quest topshirildi', q.name);
    g.audio.play('questDone');
    if (r.xp) g.player.gainXP(r.xp);
    if (this.tracked === q.id) this.tracked = Object.keys(this.state).find((k) => this.state[k].status !== 'done') || null;
    bus.emit('questsChanged');
    bus.emit('questCompleted', q.id);
    g.save.save();
  }
  // HUD tracker lines
  activeList() {
    return QUESTS.filter((q) => this.state[q.id] && this.state[q.id].status !== 'done').map((q) => {
      const st = this.state[q.id];
      let lines = [];
      if (q.type === 'talk') lines = [`${this.game.npcs.nameOf(q.target)} bilan gaplashing`];
      else if (q.type === 'craft') lines = [`Ustaxonada yasang: ${RECIPES.find((r) => r.id === Object.keys(q.targets)[0])?.name || 'buyum'}`];
      else lines = Object.entries(q.targets).map(([k, n]) => `${ENEMIES[k].name}: ${st.progress[k] || 0}/${n}`);
      if (st.status === 'ready') lines = [`${this.game.npcs.nameOf(this.turnInNpc(q))} oldiga qayting`];
      return { q, status: st.status, lines };
    });
  }
  serialize() { return { state: this.state, tracked: this.tracked }; }
}
export { questById };
