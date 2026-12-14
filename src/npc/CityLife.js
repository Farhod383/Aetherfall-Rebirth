import * as THREE from 'three';
import { GLBCharacter } from '../player/GLBCharacter.js';
import { makeLabelSprite } from '../world/Props.js';
import { ROSTER, ROSTER_ORDER, ROLES } from '../data/roster.js';
import { INTERIOR_X } from '../data/world.js';
import { dampAngle, pick, rand } from '../core/utils.js';

// Ambient life: walking citizens, patrolling guards, market merchants, tavern
// patrons, the bartender/innkeeper and the recruitable roster heroes idling in
// the tavern. Only nearby people are simulated; far ones are hidden.
import { HAIRSTYLES, HAIR_COLORS } from '../assets/humans.js';
const BODIES = ['peasant_m', 'peasant_f', 'peasant_m', 'peasant_f', 'knight', 'rogue', 'barbarian'];
// a random townsperson: realistic body with varied hair, skin and clothing colourway
function townLook(body) {
  const b = body || BODIES[Math.floor(Math.random() * BODIES.length)];
  const f = ['peasant_f', 'rogue', 'rogue_hooded'].includes(b);
  const hairs = HAIRSTYLES[f ? 'f' : 'm'];
  return { body: b, hair: hairs[Math.floor(Math.random() * hairs.length)], hairColor: HAIR_COLORS[Math.floor(Math.random() * HAIR_COLORS.length)], alt: Math.random() < 0.5, skin: Math.random() < 0.35 ? 'light' : 'dark', beard: !f && Math.random() < 0.4, showHelmet: false };
}
const CAPES = ['#7a2020', '#1e3a8b', '#2f6b33', '#4a3a6a', '#8a6a3a', '#3a3a3a', '#a8642a', '#6a2a4a'];
const NODES = [
  [0, 14], [10, 8], [14, -6], [-10, -8], [-12, 8], [0, -16], [0, 30], [0, 46], [30, 0], [46, 0], [-30, 2], [-46, 0], [0, -30], [0, -46],
  [24, 0], [30, 2], [36, -2], [24, 22], [16, 30], [-20, 22], [-26, 34], [-24, -14], [-20, -30], [20, -24], [8, -40], [-6, 24], [40, 20],
];
const CITIZEN_LINES = [
  'Bugun bozorda olma arzon!', 'Kolizeyda katta turnir bo\'larmish.', 'Tunda shahar tashqarisiga chiqmang...', 'Gildiyaga yangi a\'zolar kerak emish.',
  'Temirchi Gulnoza yangi qilich yasabdi.', 'Katakombalardan g\'alati ovozlar keladi.', 'Salom, sarguzashtchi!', 'Havo yomg\'irga o\'xshaydi.',
  'Portga yangi kema keldi.', 'Tavernada Arslon yana hikoya aytyapti.', 'Bolalarim sizday qahramon bo\'lishni orzu qiladi!',
];
const GUARD_LINES = ['Tartibni saqlang!', 'Shahar xavfsiz — biz bor ekanmiz.', 'Darvozadan tashqarida ehtiyot bo\'ling.', 'Qilichingizni qinida saqlang.'];
const MERCHANT_LINES = ['Yangi mollar! Keling, ko\'ring!', 'Eng arzon narxlar — faqat bugun!', 'Ziravorlar, matolar, taqinchoqlar!', 'Bir qarab keting!'];
const PATRON_LINES = ['Yana bir qadah!', 'Ha-ha-ha! Zo\'r hikoya!', 'Sog\'ligimiz uchun!', 'Bu taverna — shaharning yuragi.', 'Kim qo\'shiq aytadi?'];

export class CityLife {
  constructor(game) {
    this.game = game;
    this.people = [];
    this.heroes = new Map();
    const w = game.world;
    const max = game.settings.npcCount ?? 26;
    // citizens
    const nCit = Math.round(max * 0.5);
    for (let i = 0; i < nCit; i++) {
      const n = pick(NODES);
      this._add({ kind: 'citizen', x: n[0] + rand(-2, 2), z: n[1] + rand(-2, 2), look: townLook(), weapon: Math.random() < 0.25 ? 'mug' : null, speed: rand(1.4, 2.1) });
    }
    // guards: patrol routes around the walls and gates
    const routes = [[[0, -52], [30, -40], [52, 0], [30, 40], [0, 52]], [[0, 52], [-30, 40], [-52, 0], [-30, -40], [0, -52]], [[56, 4], [56, -4]], [[-56, -4], [-56, 4]]];
    // gate sentries: two at every gate, facing the road
    for (const [gx, gz, yaw] of [[64.5, 0, Math.PI / 2], [-64.5, 0, -Math.PI / 2], [0, 64.5, 0], [0, -64.5, Math.PI]]) for (const s of [-1, 1]) {
      const ox = gz === 0 ? 0 : s * 3.4, oz = gz === 0 ? s * 3.4 : 0;
      this._add({ kind: 'sentry', x: gx + ox, z: gz + oz, yaw, static: true, look: { body: 'knight', alt: s > 0, hair: 'buzzed', beard: s < 0, showHelmet: false }, weapon: 'lance', offhand: 'shield', name: 'Darvoza soqchisi', title: 'Nurobod' });
    }
    routes.forEach((r, i) => this._add({ kind: 'guard', x: r[0][0], z: r[0][1], route: r, ri: 0, look: { body: 'knight', alt: true, hair: 'buzzed', beard: Math.random() < 0.5, showHelmet: false }, weapon: 'sword', offhand: 'shield', speed: 1.7, name: i < 2 ? 'Shahar soqchisi' : 'Darvoza soqchisi' }));
    // merchants at stalls
    for (const [x, z, face] of [[24, -12.2, 0], [36, -12.2, 0], [30, 12.2, Math.PI], [44, 12.2, Math.PI]]) {
      this._add({ kind: 'merchant', x, z, yaw: face, look: townLook(pick(['peasant_m', 'peasant_f'])), static: true, name: 'Bozor savdogari' });
    }
    // tavern staff & patrons
    const tav = w.tavern, inn = w.inn;
    if (tav) {
      this.bartender = this._add({ kind: 'staff', x: tav.bartender.x, z: tav.bartender.z, yaw: 0, look: { body: 'peasant_m', hair: 'buzzed', beard: true, hairColor: '#2a1d14' }, weapon: 'mug', static: true, name: 'Barmen Sherzod', title: 'Oltin Qadah', talk: () => this._bartender() });
      const seats = w.seats.filter((s) => s.zone === 'tavern').sort(() => Math.random() - 0.5);
      const nPat = Math.min(seats.length - 6, Math.round(max * 0.3));
      for (let i = 0; i < nPat; i++) {
        const s = seats[i];
        s.taken = 'npc';
        this._add({ kind: 'patron', x: s.x, z: s.z, yaw: s.yaw, seat: s, pose: 'sit', look: townLook(), static: true, weapon: Math.random() < 0.5 ? 'mug' : null });
      }
      // a few standing, cheering patrons near the bar
      for (let i = 0; i < 2; i++) this._add({ kind: 'patron', x: tav.x - 2 + i * 3, z: tav.z - 5, yaw: Math.PI, pose: 'cheer', look: townLook(), static: true, weapon: 'mug' });
      // roster heroes waiting to be recruited
      const heroSeats = seats.slice(nPat);
      ROSTER_ORDER.forEach((id, i) => {
        if (game.party?.has(id)) return;
        const s = heroSeats[i];
        const def = ROSTER[id];
        let spot = s ? { x: s.x, z: s.z, yaw: s.yaw, seat: s, pose: def.idlePose === 'sit' ? 'sit' : null } : { x: tav.x - 12 + i * 2, z: tav.z + 8, yaw: Math.PI, pose: null };
        if (def.idlePose !== 'sit') spot = { x: tav.x - 13 + (i % 4) * 2.2, z: tav.z + 6 + Math.floor(i / 4) * 2, yaw: Math.PI * 0.8, pose: def.idlePose === 'cheer' ? 'cheer' : null };
        if (spot.seat && spot.pose === 'sit') spot.seat.taken = 'hero';
        const h = this._add({ kind: 'hero', heroId: id, ...spot, look: def.look, weapon: def.weapon, offhand: def.offhand, static: true, name: def.name, title: def.title, color: ROLES[def.role].color, talk: () => game.ui.panels.open('hero', { id }) });
        this.heroes.set(id, h);
      });
    }
    if (inn) this._add({ kind: 'staff', x: inn.innkeeper.x, z: inn.innkeeper.z, yaw: Math.PI, look: { body: 'peasant_f', hair: 'buns', hairColor: '#6a4426', alt: true }, static: true, name: 'Mehmondo\'st Malika', title: 'Osuda Tun', talk: () => this._innkeeper() });
    this.sayT = rand(3, 6);
    this.frame = 0;
  }
  _add(o) {
    const g = this.game;
    const m = new GLBCharacter({ ...o.look, weapon: o.weapon || null });
    if (o.offhand) m.setOffhand(true, o.offhand);
    g.scene.add(m.root);
    const p = { ...o, model: m, pos: new THREE.Vector3(o.x, 0, o.z), yaw: o.yaw ?? rand(0, 6.28), target: null, waitT: rand(0, 4) };
    p.pos.y = g.world.getHeight(o.x, o.z);
    if (o.name) {
      p.label = makeLabelSprite(o.name, o.title || '', o.color || '#d8e6ff');
      g.scene.add(p.label);
    }
    if (o.talk) {
      p.inter = { x: o.x, z: o.z, r: 2.6, label: `${o.name} bilan gaplashish`, action: o.talk, cond: () => !p.removed };
      g.world.interactables.push(p.inter);
    }
    if (o.static && !o.pose) g.world.collision.addCircle(o.x, o.z, 0.45);
    this.people.push(p);
    return p;
  }
  removeHero(id) {
    const h = this.heroes.get(id);
    if (!h) return;
    h.removed = true; h.model.root.visible = false; if (h.label) h.label.visible = false;
    if (h.seat) h.seat.taken = null;
  }
  restoreHero(id) {
    const h = this.heroes.get(id);
    if (!h) return;
    h.removed = false;
    if (h.seat && h.pose === 'sit') h.seat.taken = 'hero';
  }
  _bartender() {
    const g = this.game;
    g.ui.dialog.openCustom({ name: 'Barmen Sherzod', title: 'Oltin Qadah tavernasi' }, pick(['Xush kelibsiz! Nima ichasiz?', 'Bugun tavernada shov-shuv ko\'p — sarguzashtchilar to\'lib ketdi.', 'Yollash doskasini ko\'rdingizmi? Yaxshi jangchilar shu yerda o\'tirishadi.']), [
      ['🍺 Issiq choy (HP to\'ldiradi) — 15 🪙', () => { if (g.inventory.gold < 15) return g.ui.toast('Oltin yetmaydi'); g.inventory.addGold(-15); g.player.heal(g.player.stats.maxHp); g.audio.play('heal'); g.ui.toast('Mazali! HP to\'ldi.'); }],
      ['🍖 Qahramon taomi (+10% hujum, 5 daq) — 60 🪙', () => { if (g.inventory.gold < 60) return g.ui.toast('Oltin yetmaydi'); g.inventory.addGold(-60); g.player.addBuff({ id: 'meal', name: 'To\'q qorin', icon: '🍖', dur: 300, buff: { atk: 0.1 } }); g.audio.play('heal'); }],
      ['📜 Mish-mishlar', () => g.ui.dialog.openCustom({ name: 'Barmen Sherzod', title: 'Oltin Qadah tavernasi' }, pick(['Katakombalarda devorlarning biri g\'alati yoriq... deyishadi.', 'Kolizey hakami Nodira yangi turnir e\'lon qilibdi.', 'Bahodir 47 g\'alabasi haqida yana gapiryapti, eshitmang!', 'Tubsizlik darvozasi tunda yorqinroq porlaydi.']), [['Rahmat', () => g.ui.dialog.close()]])],
      ['Xayr', () => g.ui.dialog.close()],
    ]);
  }
  _innkeeper() {
    const g = this.game;
    g.ui.dialog.openCustom({ name: 'Mehmondo\'st Malika', title: 'Osuda Tun mehmonxonasi' }, 'Xonalarimiz toza va issiq. Istalgan karavotda dam oling — birinchi tun bepul! Har bir xonada shaxsiy sandiq bor.', [
      ['🛏️ Xonalar qayerda?', () => g.ui.dialog.openCustom({ name: 'Mehmondo\'st Malika', title: 'Osuda Tun' }, 'Yo\'lak bo\'ylab yuring — chapda va o\'ngda 4 ta xona. Eshikni E bilan oching, karavotda E bosib uxlang.', [['Rahmat', () => g.ui.dialog.close()]])],
      ['📦 Sandiqni ochish', () => { g.ui.dialog.close(); g.ui.panels.open('stash'); }],
      ['Xayr', () => g.ui.dialog.close()],
    ]);
  }
  update(dt) {
    const g = this.game, pp = g.player.pos;
    this.frame++;
    this.sayT -= dt;
    let talker = null;
    for (const p of this.people) {
      const d = Math.hypot(p.pos.x - pp.x, p.pos.z - pp.z);
      const vis = !p.removed && d < 85;
      p.model.root.visible = vis;
      if (p.label) p.label.visible = vis && d < 30;
      if (!vis) continue;
      // throttle far animation updates
      const step = d > 40 ? 3 : d > 20 ? 2 : 1;
      p.acc = (p.acc || 0) + dt;
      if ((this.frame + this.people.indexOf(p)) % step) continue;
      const pdt = p.acc; p.acc = 0;
      let speed = 0;
      if (!p.static) {
        if (!p.target) {
          p.waitT -= pdt;
          if (p.waitT <= 0) {
            if (p.kind === 'guard') { p.ri = (p.ri + 1) % p.route.length; p.target = { x: p.route[p.ri][0], z: p.route[p.ri][1] }; }
            else { const n = pick(NODES); p.target = { x: n[0] + rand(-2.5, 2.5), z: n[1] + rand(-2.5, 2.5) }; }
          }
        } else {
          const dx = p.target.x - p.pos.x, dz = p.target.z - p.pos.z, dd = Math.hypot(dx, dz);
          if (dd < 0.6 || p.stuckT > 4) { p.target = null; p.stuckT = 0; p.waitT = p.kind === 'guard' ? rand(1, 3) : rand(2, 9); }
          else {
            speed = p.speed;
            const ox = p.pos.x, oz = p.pos.z;
            p.pos.x += (dx / dd) * speed * pdt; p.pos.z += (dz / dd) * speed * pdt;
            g.world.collision.resolve(p.pos, 0.4);
            const moved = Math.hypot(p.pos.x - ox, p.pos.z - oz);
            if (moved < speed * pdt * 0.3) p.stuckT = (p.stuckT || 0) + pdt; else p.stuckT = 0;
            p.yaw = dampAngle(p.yaw, Math.atan2(dx, dz), 6, pdt);
            p.pos.y = g.world.getHeight(p.pos.x, p.pos.z);
          }
        }
      } else if (d < 5 && (p.kind === 'hero' || p.kind === 'staff' || p.kind === 'merchant')) {
        if (!p.pose) p.yaw = dampAngle(p.yaw, Math.atan2(pp.x - p.pos.x, pp.z - p.pos.z), 4, pdt);
      }
      const seatY = p.pose === 'sit' ? 0.15 : 0;
      p.model.root.position.set(p.pos.x, p.pos.y + seatY, p.pos.z);
      p.model.root.rotation.y = p.yaw;
      p.model.animate(pdt, { speed: speed / 7, grounded: true, pose: p.pose || (p.kind === 'merchant' ? (Math.sin(g.time * 0.3 + p.x) > 0.7 ? 'interact' : 'arms') : null), style: p.weapon, combat: p.kind === 'guard' });
      if (p.label) p.label.position.set(p.pos.x, p.pos.y + seatY + 2.55, p.pos.z);
      if (d < 7 && !talker && p.kind !== 'hero') talker = p;
    }
    if (talker && this.sayT <= 0) {
      this.sayT = rand(6, 12);
      const lines = talker.kind === 'guard' ? GUARD_LINES : talker.kind === 'merchant' ? MERCHANT_LINES : talker.kind === 'patron' ? PATRON_LINES : CITIZEN_LINES;
      if (talker.kind !== 'staff') g.ui.damageNumber(talker.pos.x, talker.pos.y + 2.6, talker.pos.z, pick(lines), 'say');
    }
    // heroes say something now and then when the player is in the tavern
    if (g.player.pos.x > INTERIOR_X - 50 && g.player.pos.z < 30 && Math.random() < dt * 0.05) {
      const hs = [...this.heroes.values()].filter((h) => !h.removed);
      if (hs.length) { const h = pick(hs); g.ui.damageNumber(h.pos.x, h.pos.y + 2.6, h.pos.z, pick(ROSTER[h.heroId].lines.idle), 'say'); }
    }
  }
}
