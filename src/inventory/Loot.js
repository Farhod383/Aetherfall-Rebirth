import * as THREE from 'three';
import { pbrMat } from '../core/pbr.js';
import { rarityById } from '../data/items.js';

// Dropped items on the ground: glowing bag + rarity light beam.
// Auto-picked up when the player walks close.
const BAG = new THREE.IcosahedronGeometry(0.32, 0);
const BEAM = new THREE.CylinderGeometry(0.08, 0.18, 6, 6, 1, true).translate(0, 3, 0);
export class Loot {
  constructor(game) { this.game = game; this.list = []; }
  drop(item, at, i = 0) {
    const r = rarityById[item.rarity];
    const g = new THREE.Group();
    const bag = new THREE.Mesh(BAG, pbrMat({ color: r.color, emissive: r.color, emissiveIntensity: 0.6, flatShading: true }));
    bag.position.y = 0.4;
    g.add(bag);
    if (item.rarity !== 'common') {
      const beam = new THREE.Mesh(BEAM, new THREE.MeshBasicMaterial({ color: r.color, transparent: true, opacity: item.rarity === 'legendary' || item.rarity === 'epic' ? 0.55 : 0.3, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
      g.add(beam);
    }
    const a = i * 2.1 + Math.random(), d = 0.8 + Math.random() * 1.2;
    const x = at.x + Math.cos(a) * d, z = at.z + Math.sin(a) * d;
    g.position.set(x, this.game.world.getHeight(x, z), z);
    this.game.scene.add(g);
    this.list.push({ item, g, bag, t: 0, age: 0 });
  }
  update(dt) {
    const p = this.game.player;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const l = this.list[i];
      l.t += dt; l.age += dt;
      l.bag.position.y = 0.4 + Math.sin(l.t * 3) * 0.12;
      l.bag.rotation.y += dt * 2;
      const d = Math.hypot(p.pos.x - l.g.position.x, p.pos.z - l.g.position.z);
      if (!p.dead && l.age > 0.5 && d < 2.4) {
        if (this.game.inventory.addItem(l.item)) {
          this.game.audio.play('pickup');
          this.game.particles.emit(l.g.position.clone().setY(l.g.position.y + 0.5), { count: 10, color: rarityById[l.item.rarity].color, speed: 3, life: 0.5 });
          this._remove(i);
        }
      } else if (l.age > 300) this._remove(i);
    }
  }
  _remove(i) {
    const l = this.list[i];
    this.game.scene.remove(l.g);
    this.list.splice(i, 1);
  }
}
