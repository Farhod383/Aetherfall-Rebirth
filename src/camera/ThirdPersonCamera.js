import * as THREE from 'three';
import { clamp, damp } from '../core/utils.js';

// Orbit camera behind the player. yaw = direction the camera looks (same
// convention as the player: forward = (sin yaw, cos yaw)).
export class ThirdPersonCamera {
  constructor(game, camera) {
    this.game = game;
    this.camera = camera;
    this.yaw = Math.PI;
    this.pitch = 0.26; // positive = looking down
    this.distance = 6;
    this.targetDistance = 6;
    this.height = 1.55; // look-at height above the feet (settings: camHeight)
    this.occludedDist = 99;
    this.focus = new THREE.Vector3();
    this.shakeAmt = 0;
    this.sensitivity = 1;
    this.invertY = false;
  }
  shake(a) { this.shakeAmt = Math.min(1, Math.max(this.shakeAmt, a)); }
  snapBehind(yaw) { this.yaw = yaw; }
  update(dt, input, target) {
    const s = 0.0022 * this.sensitivity;
    if (this.game.controlsActive() || input.locked) {
      this.yaw -= input.mouse.dx * s;
      this.pitch += input.mouse.dy * s * (this.invertY ? -1 : 1);
    }
    this.pitch = clamp(this.pitch, -0.35, 1.25);
    if (input.mouse.wheel && this.game.controlsActive()) this.targetDistance = clamp(this.targetDistance + input.mouse.wheel * 0.7, 2.4, 14);
    // pull the camera in front of walls, houses and tree trunks between it and the player
    const cp0 = Math.cos(this.pitch);
    const dirX = -Math.sin(this.yaw) * cp0, dirZ = -Math.cos(this.yaw) * cp0, dirY = Math.sin(this.pitch);
    let free = this.targetDistance;
    for (let t = 1.2; t <= this.targetDistance; t += 0.35) {
      const px = this.focus.x + dirX * t, pz = this.focus.z + dirZ * t;
      if (this.focus.y + dirY * t < this.game.world.getHeight(px, pz) + 9 && this.game.world.collision.blocked(px, pz, 0.25)) { free = Math.max(1.6, t - 0.4); break; }
    }
    this.distance = free < this.distance ? damp(this.distance, free, 25, dt) : damp(this.distance, free, 4, dt);
    // follow point (slight look-ahead height)
    const want = new THREE.Vector3(target.x, target.y + (this.game.settings.camHeight ?? this.height), target.z);
    if (this.focus.lengthSq() === 0 || this.focus.distanceTo(want) > 30) this.focus.copy(want);
    this.focus.x = damp(this.focus.x, want.x, 18, dt);
    this.focus.y = damp(this.focus.y, want.y, 10, dt);
    this.focus.z = damp(this.focus.z, want.z, 18, dt);
    const cp = Math.cos(this.pitch);
    const off = new THREE.Vector3(-Math.sin(this.yaw) * cp, Math.sin(this.pitch), -Math.cos(this.yaw) * cp).multiplyScalar(this.distance);
    const pos = this.focus.clone().add(off);
    // keep the camera above terrain
    const gh = this.game.world.getHeight(pos.x, pos.z) + 0.6;
    if (pos.y < gh) pos.y = gh;
    // interiors and dungeons: stay under the ceiling beams
    const w = this.game.world;
    if ((w.indoor || w.inDungeon) && pos.y > target.y + 4.6) pos.y = target.y + 4.6;
    // shoulder offset to the right so the crosshair isn't blocked
    const right = new THREE.Vector3(-Math.cos(this.yaw), 0, Math.sin(this.yaw)).multiplyScalar(Math.min(0.55, this.distance * 0.09));
    pos.add(right);
    const look = this.focus.clone().add(right);
    if (this.shakeAmt > 0) {
      const k = this.shakeAmt * this.shakeAmt * 0.6;
      pos.x += (Math.random() - 0.5) * k; pos.y += (Math.random() - 0.5) * k; pos.z += (Math.random() - 0.5) * k;
      this.shakeAmt = Math.max(0, this.shakeAmt - dt * 2.5);
    }
    this.camera.position.copy(pos);
    this.camera.lookAt(look);
  }
}
