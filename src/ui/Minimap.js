import { WORLD_HALF, ZONES, SPAWNERS, DUNGEON_X } from '../data/world.js';

// Draws the minimap (HUD) and the full world map (M) from the terrain colour
// image plus live markers.
export class Minimap {
  constructor(game) { this.game = game; }
  // world -> map pixel for a canvas of `size` px showing the whole overworld
  toMap(x, z, size) { return [((x + WORLD_HALF) / (WORLD_HALF * 2)) * size, ((z + WORLD_HALF) / (WORLD_HALF * 2)) * size]; }
  questTargets() {
    const g = this.game, out = [];
    for (const { q, status } of g.quests.activeList()) {
      if (status === 'ready' || q.type !== 'kill') {
        const npc = g.npcs.byId(status === 'ready' || q.type === 'craft' ? g.quests.turnInNpc(q) : q.target);
        if (npc) out.push({ x: npc.x, z: npc.z, ready: status === 'ready' });
        continue;
      }
      const st = g.quests.state[q.id];
      for (const t of Object.keys(q.targets)) {
        if ((st.progress[t] || 0) >= q.targets[t]) continue;
        const sp = SPAWNERS.find((s) => s.type === t);
        if (sp) out.push(sp.dungeon ? { x: -155, z: -140, dungeonTarget: { x: sp.x, z: sp.z } } : { x: sp.x, z: sp.z });
      }
    }
    // missions from the board: regular (gold) and guild (blue)
    if (g.bounties) out.push(...g.bounties.targets());
    return out;
  }
  drawMini(ctx, size) {
    const g = this.game, p = g.player;
    const inD = p.pos.x > DUNGEON_X - 300;
    const range = 90; // world units across the minimap
    ctx.save();
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = inD ? '#140a22' : '#2b4a2a';
    ctx.fillRect(0, 0, size, size);
    const scale = size / range;
    const toS = (x, z) => [size / 2 + (x - p.pos.x) * scale, size / 2 + (z - p.pos.z) * scale];
    if (!inD) {
      const img = g.world.mapCanvas, iw = img.width;
      const px = ((p.pos.x + WORLD_HALF) / (WORLD_HALF * 2)) * iw, pz = ((p.pos.z + WORLD_HALF) / (WORLD_HALF * 2)) * iw;
      const srcSize = (range / (WORLD_HALF * 2)) * iw;
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(img, px - srcSize / 2, pz - srcSize / 2, srcSize, srcSize, 0, 0, size, size);
    } else {
      // stylised dungeon layout
      ctx.fillStyle = '#3a2c55';
      const rooms = [[10, -20, 16], [-26, -56, 26], [-62, -90, 26], [-96, -146, 46]];
      for (const [z0, z1, w] of rooms) { const [x, y] = toS(DUNGEON_X - w / 2, z1); ctx.fillRect(x, y, w * scale, (z0 - z1) * scale); }
      for (let i = 0; i < 3; i++) { const [x, y] = toS(DUNGEON_X - 4, rooms[i + 1][0]); ctx.fillRect(x, y, 8 * scale, (rooms[i][1] - rooms[i + 1][0]) * scale); }
    }
    // quest targets
    for (const t of this.questTargets()) {
      const tt = inD && t.dungeonTarget ? t.dungeonTarget : t;
      let [x, y] = toS(tt.x, tt.z);
      const r = size / 2 - 8;
      const dx = x - size / 2, dy = y - size / 2, dl = Math.hypot(dx, dy);
      if (dl > r) { x = size / 2 + (dx / dl) * r; y = size / 2 + (dy / dl) * r; }
      this._diamond(ctx, x, y, 6, t.ready ? '#8dff8d' : t.guild ? '#6fc3ff' : '#ffd23f');
    }
    // enemies
    for (const e of g.enemies.list) {
      if (e.dead) continue;
      const [x, y] = toS(e.pos.x, e.pos.z);
      if (x < 0 || y < 0 || x > size || y > size) continue;
      ctx.fillStyle = e.tier === 'boss' ? '#ff2d2d' : e.tier === 'elite' ? '#ffb300' : e.tier === 'dummy' ? '#c8a165' : '#ff6b5b';
      ctx.beginPath(); ctx.arc(x, y, e.tier === 'boss' ? 5 : e.tier === 'elite' ? 3.5 : 2.4, 0, Math.PI * 2); ctx.fill();
    }
    // NPCs
    for (const n of g.npcs.list) {
      const [x, y] = toS(n.x, n.z);
      if (x < 0 || y < 0 || x > size || y > size) continue;
      ctx.fillStyle = n.markerChar ? '#ffd23f' : '#7fd3ff';
      ctx.beginPath(); ctx.arc(x, y, 3.5, 0, Math.PI * 2); ctx.fill();
      if (n.markerChar) { ctx.font = 'bold 11px sans-serif'; ctx.fillText(n.markerChar, x + 4, y - 3); }
    }
    for (const l of g.loot.list) { const [x, y] = toS(l.g.position.x, l.g.position.z); ctx.fillStyle = '#fff'; ctx.fillRect(x - 1.5, y - 1.5, 3, 3); }
    // player arrow (rotates with facing)
    this._arrow(ctx, size / 2, size / 2, p.yaw, 8);
    // camera view cone
    ctx.restore();
  }
  drawWorld(ctx, size) {
    const g = this.game, p = g.player;
    ctx.clearRect(0, 0, size, size);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(g.world.mapCanvas, 0, 0, size, size);
    ctx.textAlign = 'center';
    for (const z of ZONES) {
      if (z.dungeon) continue;
      const [x, y] = this.toMap(z.x, z.z, size);
      ctx.font = `bold ${z.id === 'city' ? 15 : 13}px Georgia, serif`;
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,.8)'; ctx.strokeText(z.name, x, y - 6);
      ctx.fillStyle = z.color; ctx.fillText(z.name, x, y - 6);
    }
    for (const n of g.npcs.list) {
      const [x, y] = this.toMap(n.x, n.z, size);
      ctx.fillStyle = n.markerChar ? '#ffd23f' : '#7fd3ff';
      ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
    }
    for (const t of this.questTargets()) { const [x, y] = this.toMap(t.x, t.z, size); this._diamond(ctx, x, y, 8, t.ready ? '#8dff8d' : t.guild ? '#6fc3ff' : '#ffd23f'); }
    // bosses
    for (const e of g.enemies.list) if (e.tier === 'boss' && !e.dead && e.pos.x < DUNGEON_X - 300) { const [x, y] = this.toMap(e.pos.x, e.pos.z, size); ctx.font = '18px serif'; ctx.fillText('💀', x, y + 6); }
    const [gx, gy] = this.toMap(-158, -143, size); ctx.font = '18px serif'; ctx.fillText('🌀', gx, gy + 6);
    const inD = p.pos.x > DUNGEON_X - 300;
    const [px, py] = inD ? this.toMap(-155, -138, size) : this.toMap(p.pos.x, p.pos.z, size);
    this._arrow(ctx, px, py, p.yaw, 11);
  }
  _arrow(ctx, x, y, yaw, s) {
    ctx.save();
    ctx.translate(x, y);
    // world forward (sin yaw, cos yaw) maps to canvas (+x, +y)
    ctx.rotate(-yaw + Math.PI);
    ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * 0.65, s * 0.75); ctx.lineTo(0, s * 0.35); ctx.lineTo(-s * 0.65, s * 0.75); ctx.closePath();
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000'; ctx.lineWidth = 2; ctx.stroke(); ctx.fill();
    ctx.restore();
  }
  _diamond(ctx, x, y, s, c) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4);
    ctx.fillStyle = c; ctx.strokeStyle = '#000'; ctx.lineWidth = 2;
    ctx.strokeRect(-s / 2, -s / 2, s, s); ctx.fillRect(-s / 2, -s / 2, s, s);
    ctx.restore();
  }
}
