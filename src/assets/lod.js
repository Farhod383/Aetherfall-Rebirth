import { MeshoptSimplifier } from 'meshoptimizer/simplifier';

// Runtime level-of-detail: far-away nature chunks use geometry simplified
// with meshoptimizer (shared index buffer, same vertices), cached per mesh.
let ready = false;
export async function initLOD() { try { await MeshoptSimplifier.ready; ready = true; } catch { ready = false; } }
const cache = new Map();
export function simplified(geo, ratio = 0.3) {
  if (!ready || !geo.index) return geo;
  const key = geo.uuid + ':' + ratio;
  if (cache.has(key)) return cache.get(key);
  const pos = geo.attributes.position;
  const p = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) { p[i * 3] = pos.getX(i); p[i * 3 + 1] = pos.getY(i); p[i * 3 + 2] = pos.getZ(i); }
  const idx = new Uint32Array(geo.index.array);
  const target = Math.max(3, Math.floor((idx.length * ratio) / 3) * 3);
  let out = geo;
  try {
    const [res] = MeshoptSimplifier.simplifySloppy(idx, p, 3, null, target, 0.05);
    if (res.length >= 3 && res.length < idx.length) {
      out = geo.clone();
      out.setIndex(Array.from(res));
    }
  } catch { out = geo; }
  cache.set(key, out);
  return out;
}
