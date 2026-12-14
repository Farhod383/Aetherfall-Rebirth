// Lightweight 2D collision (XZ plane) using a spatial hash.
// Static colliders: circles and axis-aligned boxes.
const CELL = 8;
export class Collision {
  constructor() { this.grid = new Map(); }
  _key(cx, cz) { return cx * 73856093 ^ cz * 19349663; }
  _insert(c, minX, maxX, minZ, maxZ) {
    for (let cx = Math.floor(minX / CELL); cx <= Math.floor(maxX / CELL); cx++)
      for (let cz = Math.floor(minZ / CELL); cz <= Math.floor(maxZ / CELL); cz++) {
        const k = this._key(cx, cz);
        let a = this.grid.get(k);
        if (!a) this.grid.set(k, (a = []));
        a.push(c);
      }
  }
  addCircle(x, z, r) { const c = { t: 0, x, z, r }; this._insert(c, x - r, x + r, z - r, z + r); return c; }
  addBox(minX, minZ, maxX, maxZ) { const c = { t: 1, minX, minZ, maxX, maxZ }; this._insert(c, minX, maxX, minZ, maxZ); return c; }
  // Rotated box approximated by a chain of circles along its long axis
  addRotatedBox(x, z, w, d, rot) {
    const long = Math.max(w, d), short = Math.min(w, d);
    const along = w >= d ? rot : rot + Math.PI / 2;
    const n = Math.max(1, Math.ceil(long / short));
    const ax = Math.cos(along), az = -Math.sin(along);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n - 0.5;
      this.addCircle(x + ax * t * long, z + az * t * long, short * 0.55);
    }
  }
  // true if a point lies inside any collider (used for camera occlusion)
  blocked(x, z, pad = 0) {
    const a = this.grid.get(this._key(Math.floor(x / CELL), Math.floor(z / CELL)));
    if (!a) return false;
    for (const c of a) {
      if (c.disabled) continue;
      if (c.t === 0) { if ((x - c.x) ** 2 + (z - c.z) ** 2 < (c.r + pad) ** 2) return true; }
      else if (x > c.minX - pad && x < c.maxX + pad && z > c.minZ - pad && z < c.maxZ + pad) return true;
    }
    return false;
  }
  // Push a circle (pos.x,pos.z,radius) out of all overlapping colliders
  resolve(pos, radius) {
    const cx = Math.floor(pos.x / CELL), cz = Math.floor(pos.z / CELL);
    let hit = false;
    for (let ix = cx - 1; ix <= cx + 1; ix++)
      for (let iz = cz - 1; iz <= cz + 1; iz++) {
        const a = this.grid.get(this._key(ix, iz));
        if (!a) continue;
        for (const c of a) {
          if (c.disabled) continue;
          if (c.t === 0) {
            const dx = pos.x - c.x, dz = pos.z - c.z;
            const rr = radius + c.r;
            const d2 = dx * dx + dz * dz;
            if (d2 < rr * rr && d2 > 1e-8) {
              const d = Math.sqrt(d2);
              pos.x = c.x + (dx / d) * rr;
              pos.z = c.z + (dz / d) * rr;
              hit = true;
            }
          } else {
            const nx = Math.max(c.minX, Math.min(pos.x, c.maxX));
            const nz = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
            const dx = pos.x - nx, dz = pos.z - nz;
            const d2 = dx * dx + dz * dz;
            if (d2 < radius * radius) {
              if (d2 > 1e-8) {
                const d = Math.sqrt(d2);
                pos.x = nx + (dx / d) * radius;
                pos.z = nz + (dz / d) * radius;
              } else {
                // centre inside the box: push out along the shallowest axis
                const l = pos.x - c.minX, r = c.maxX - pos.x, t = pos.z - c.minZ, b = c.maxZ - pos.z;
                const m = Math.min(l, r, t, b);
                if (m === l) pos.x = c.minX - radius; else if (m === r) pos.x = c.maxX + radius;
                else if (m === t) pos.z = c.minZ - radius; else pos.z = c.maxZ + radius;
              }
              hit = true;
            }
          }
        }
      }
    return hit;
  }
}
