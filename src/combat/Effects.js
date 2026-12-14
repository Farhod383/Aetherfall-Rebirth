import * as THREE from 'three';

// Short-lived combat visuals: slash arcs, rings, telegraphs, beams, pillars, zones.
const UNIT_RING = new THREE.RingGeometry(0.85, 1, 48).rotateX(-Math.PI / 2);
const UNIT_DISK = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2);
const UNIT_PLANE = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5);
const PILLAR = new THREE.CylinderGeometry(1, 1, 1, 16, 1, true).translate(0, 0.5, 0);
const SPHERE = new THREE.SphereGeometry(1, 16, 10);

function fx(color, opacity = 0.9, additive = true) {
  return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, fog: false });
}

export class Effects {
  constructor(game) {
    this.game = game;
    this.scene = game.scene;
    this.list = [];
  }
  _add(mesh, life, update, onEnd) {
    this.scene.add(mesh);
    const e = { mesh, life, t: 0, update, onEnd, dead: false };
    this.list.push(e);
    return e;
  }
  remove(e) { e.dead = true; }
  ground(x, z) { return this.game.world.getHeight(x, z); }

  slashArc(pos, yaw, radius, arcDeg, color, opts = {}) {
    const arc = THREE.MathUtils.degToRad(Math.min(arcDeg, 359));
    const geo = new THREE.RingGeometry(radius * 0.35, radius, 28, 1, -arc / 2, arc);
    geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, fx(color, 0.85));
    m.position.set(pos.x, pos.y + (opts.y ?? 1.1), pos.z);
    // ring theta 0 points +X; rotate so the arc centre faces the character's forward (sin yaw, cos yaw)
    m.rotation.y = yaw - Math.PI / 2;
    if (opts.tilt) m.rotation.z = opts.tilt;
    const life = opts.life ?? 0.22;
    this._add(m, life, (e, k) => { m.material.opacity = 0.85 * (1 - k); m.scale.setScalar(0.85 + 0.25 * k); }, () => geo.dispose());
  }
  ring(pos, color, r0, r1, life = 0.4, y = 0.15) {
    const m = new THREE.Mesh(UNIT_RING, fx(color, 0.9));
    m.position.set(pos.x, (pos.y ?? this.ground(pos.x, pos.z)) + y, pos.z);
    this._add(m, life, (e, k) => { const r = r0 + (r1 - r0) * (1 - Math.pow(1 - k, 2)); m.scale.set(r, 1, r); m.material.opacity = 0.9 * (1 - k); });
  }
  flash(pos, color, r = 1.5, life = 0.15) {
    const m = new THREE.Mesh(SPHERE, fx(color, 0.8));
    m.position.copy(pos);
    this._add(m, life, (e, k) => { m.scale.setScalar(r * (0.5 + k)); m.material.opacity = 0.8 * (1 - k); });
  }
  pillar(pos, color, radius, height, life = 0.5) {
    const m = new THREE.Mesh(PILLAR, fx(color, 0.8));
    m.position.set(pos.x, this.ground(pos.x, pos.z), pos.z);
    this._add(m, life, (e, k) => { m.scale.set(radius * (1 - 0.6 * k), height, radius * (1 - 0.6 * k)); m.material.opacity = 0.8 * (1 - k); });
  }
  beam(start, yaw, length, width, color, life = 0.35) {
    const m = new THREE.Mesh(UNIT_PLANE, fx(color, 0.9));
    m.position.set(start.x, this.ground(start.x, start.z) + 0.3, start.z);
    m.rotation.y = yaw;
    this._add(m, life, (e, k) => { m.scale.set(width * (1 - 0.7 * k), 1, length); m.material.opacity = 0.9 * (1 - k); });
    const core = new THREE.Mesh(UNIT_PLANE, fx(0xffffff, 0.9));
    core.position.copy(m.position); core.position.y += 0.02; core.rotation.y = yaw;
    this._add(core, life * 0.7, (e, k) => { core.scale.set(width * 0.3 * (1 - k), 1, length); core.material.opacity = 0.9 * (1 - k); });
  }
  // Danger telegraph: outline + growing fill. kind 'circle' or 'rect'.
  telegraph({ x, z, radius = 3, yaw = 0, length = 10, width = 3, kind = 'circle', duration = 1, color = 0xff3030 }) {
    const g = new THREE.Group();
    const y = this.ground(x, z) + 0.12;
    g.position.set(x, y, z);
    let outline, fill;
    if (kind === 'circle') {
      outline = new THREE.Mesh(UNIT_RING, fx(color, 0.9, false)); outline.scale.set(radius, 1, radius);
      fill = new THREE.Mesh(UNIT_DISK, fx(color, 0.35, false));
    } else {
      g.rotation.y = yaw;
      outline = new THREE.Mesh(UNIT_PLANE, fx(color, 0.18, false)); outline.scale.set(width, 1, length);
      fill = new THREE.Mesh(UNIT_PLANE, fx(color, 0.4, false));
    }
    g.add(outline, fill);
    this._add(g, duration, (e, k) => {
      if (kind === 'circle') fill.scale.set(radius * k, 1, radius * k);
      else fill.scale.set(width, 1, length * k);
      outline.material.opacity = 0.6 + 0.3 * Math.sin(k * 30);
    }, () => { outline.material.dispose(); fill.material.dispose(); });
  }
  // Persistent area (traps, blizzards...). Returns handle with .dead flag
  zone(x, z, radius, color, duration) {
    const g = new THREE.Group();
    g.position.set(x, this.ground(x, z) + 0.1, z);
    const disk = new THREE.Mesh(UNIT_DISK, fx(color, 0.22)); disk.scale.set(radius, 1, radius);
    const ring = new THREE.Mesh(UNIT_RING, fx(color, 0.8)); ring.scale.set(radius, 1, radius);
    g.add(disk, ring);
    return this._add(g, duration, (e, k) => { ring.rotation.y += 0.02; disk.material.opacity = 0.18 + Math.sin(e.t * 6) * 0.06; if (k > 0.85) { ring.material.opacity = (1 - k) * 5 * 0.8; } });
  }
  bubble(target, color, radius = 1.3) {
    const m = new THREE.Mesh(SPHERE, fx(color, 0.25));
    m.scale.setScalar(radius);
    return this._add(m, 1e9, (e) => { m.position.copy(target.position); m.position.y += 1; m.material.opacity = 0.18 + Math.sin(e.t * 5) * 0.06; });
  }
  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const e = this.list[i];
      e.t += dt;
      const k = Math.min(1, e.t / e.life);
      if (!e.dead) e.update?.(e, k);
      if (k >= 1 || e.dead) {
        this.scene.remove(e.mesh);
        e.mesh.traverse?.((c) => { if (c.material && c.material !== undefined) c.material.dispose?.(); });
        e.onEnd?.();
        this.list.splice(i, 1);
      }
    }
  }
}
