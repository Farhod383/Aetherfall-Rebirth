import * as THREE from 'three';
import { GLBCharacter } from '../player/GLBCharacter.js';
import { NPCS } from '../data/world.js';
import { makeLabelSprite, makeIconSprite } from '../world/Props.js';
import { dampAngle } from '../core/utils.js';

const MARKER_COLORS = { '!': '#ffd23f', '?': '#ffd23f' };

export class NPCManager {
  constructor(game) {
    this.game = game;
    this.list = NPCS.map((d) => {
      const model = new GLBCharacter({ ...d.look });
      if (d.look.offhand) model.setOffhand(true);
      const y = game.world.getHeight(d.x, d.z);
      model.root.position.set(d.x, y, d.z);
      model.root.rotation.y = Math.atan2(-d.x, -d.z + 8); // face roughly toward plaza
      game.scene.add(model.root);
      const label = makeLabelSprite(d.name, d.title);
      label.position.set(d.x, y + 2.75, d.z);
      game.scene.add(label);
      game.world.collision.addCircle(d.x, d.z, 0.5);
      const npc = { ...d, model, label, marker: null, markerChar: null, yaw: model.root.rotation.y, baseYaw: model.root.rotation.y };
      game.world.interactables.push({ x: d.x, z: d.z, r: 3.6, label: `${d.name} bilan gaplashish`, npc: true, action: () => game.ui.dialog.open(npc) });
      return npc;
    });
    this.markerTimer = 0;
  }
  byId(id) { return this.list.find((n) => n.id === id); }
  nameOf(id) { return this.byId(id)?.name || id; }
  update(dt) {
    const p = this.game.player;
    for (const n of this.list) {
      const d = Math.hypot(p.pos.x - n.x, p.pos.z - n.z);
      if (d > 120) { n.model.root.visible = n.label.visible = false; continue; }
      n.model.root.visible = n.label.visible = true;
      const want = d < 8 ? Math.atan2(p.pos.x - n.x, p.pos.z - n.z) : n.baseYaw;
      n.yaw = dampAngle(n.yaw, want, 4, dt);
      n.model.root.rotation.y = n.yaw;
      if (d > 50) continue;
      n.model.animate(dt, { speed: 0, grounded: true, style: n.look.weapon || null, pose: d > 8 && n.role === 'smith' ? 'interact' : null });
      if (n.marker) { n.marker.position.y = n.model.root.position.y + 3.5 + Math.sin(this.game.time * 3) * 0.12; }
    }
    this.markerTimer -= dt;
    if (this.markerTimer <= 0) { this.markerTimer = 0.5; this.refreshMarkers(); }
  }
  refreshMarkers() {
    for (const n of this.list) {
      const m = this.game.quests.npcMarker(n.id);
      if (m === n.markerChar) continue;
      if (n.marker) { this.game.scene.remove(n.marker); n.marker = null; }
      n.markerChar = m;
      if (m) {
        n.marker = makeIconSprite(m, m === '?' ? '#ffd23f' : '#ffe680');
        n.marker.position.set(n.x, n.model.root.position.y + 3.5, n.z);
        this.game.scene.add(n.marker);
      }
    }
  }
}
export { MARKER_COLORS };
