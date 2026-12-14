import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Merges every static mesh under `root` that shares a material (and shadow
// flags) into a single mesh. Cuts hundreds of draw calls down to a few dozen.
// Objects with userData.dynamic (animated props) are left untouched.
export function batchStatic(root) {
  root.updateMatrixWorld(true);
  const groups = new Map();
  const remove = [];
  root.traverse((o) => {
    if (o.userData.dynamic) return;
    let p = o.parent, dyn = false;
    while (p) { if (p.userData.dynamic) { dyn = true; break; } p = p.parent; }
    if (dyn || !o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material) || o.userData.noBatch) return;
    const key = o.material.uuid + '|' + o.castShadow + '|' + o.receiveShadow;
    let g = groups.get(key);
    if (!g) groups.set(key, (g = { material: o.material, cast: o.castShadow, receive: o.receiveShadow, geos: [] }));
    let geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const name of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(name)) geo.deleteAttribute(name);
    // meshopt-compressed models use quantized (normalized int) attributes:
    // expand to float32 so world transforms don't clamp/distort them
    for (const name of Object.keys(geo.attributes)) {
      const a = geo.attributes[name];
      if (a.array instanceof Float32Array && !a.normalized) continue;
      const f = new Float32Array(a.count * a.itemSize);
      for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) f[i * a.itemSize + k] = k === 0 ? a.getX(i) : k === 1 ? a.getY(i) : k === 2 ? a.getZ(i) : a.getW(i);
      geo.setAttribute(name, new THREE.BufferAttribute(f, a.itemSize));
    }
    if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
    if (!geo.attributes.normal) geo.computeVertexNormals();
    geo.applyMatrix4(o.matrixWorld);
    g.geos.push(geo);
    g.objs = g.objs || []; g.objs.push(o);
    remove.push(o);
  });
  for (const o of remove) o.parent.remove(o);
  let made = 0;
  for (const g of groups.values()) {
    const merged = mergeGeometries(g.geos, false);
    if (!merged) { for (const o of g.objs) root.attach(o); continue; } // keep originals rather than lose them
    merged.computeBoundingSphere();
    const m = new THREE.Mesh(merged, g.material);
    m.castShadow = g.cast; m.receiveShadow = g.receive;
    m.matrixAutoUpdate = false;
    root.add(m);
    g.geos.forEach((x) => x.dispose());
    made++;
  }
  return { removed: remove.length, made };
}
