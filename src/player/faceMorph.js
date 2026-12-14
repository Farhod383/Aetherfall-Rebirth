import * as THREE from 'three';

// Procedural face shaping for the realistic heads.
// The CC0 Quaternius heads ship without blend shapes or facial bones, so the
// morph targets are generated here from the geometry itself: landmarks (eyes,
// nose tip, mouth, chin) are located in the shared bind space, and each target
// is a smooth, local displacement around them. The same field is applied to
// every part skinned to the head (skin, eyes, brows, hair, beard) so they stay
// aligned. Values are -1..1 and become morphTargetInfluences.
export const FACE_KEYS = ['width', 'jaw', 'length', 'eyes', 'nose', 'mouth'];
export const FACE_NAMES = { width: 'Yuz kengligi', jaw: 'Jag\'', length: 'Yuz uzunligi', eyes: 'Ko\'zlar', nose: 'Burun', mouth: 'Og\'iz' };

const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const landmarkCache = new Map();

// The packed assets bake their dequantisation into the inverse bind matrices, so a
// vertex's real position only exists after skinning. Everything here works in the
// skinned rest pose (model space): per vertex, X = matrixWorld * bindMatrixInverse *
// sum(w_j * bone_j * boneInverse_j) * bindMatrix.
function restXforms(mesh) {
  mesh.updateMatrixWorld(true);
  const sk = mesh.skeleton; sk.bones.forEach((b) => b.updateMatrixWorld(true));
  const boneM = sk.bones.map((b, j) => new THREE.Matrix4().multiplyMatrices(b.matrixWorld, sk.boneInverses[j]));
  const si = mesh.geometry.attributes.skinIndex, sw = mesh.geometry.attributes.skinWeight;
  const pre = new THREE.Matrix4().multiplyMatrices(mesh.matrixWorld, mesh.bindMatrixInverse);
  const n = mesh.geometry.attributes.position.count, out = new Array(n);
  const acc = new THREE.Matrix4(), tmp = new THREE.Matrix4();
  for (let i = 0; i < n; i++) {
    acc.makeScale(0, 0, 0); acc.elements[15] = 0;
    for (let c = 0; c < 4; c++) {
      const w = sw.getComponent(i, c); if (!w) continue;
      tmp.copy(boneM[si.getComponent(i, c)]);
      for (let e = 0; e < 16; e++) acc.elements[e] += tmp.elements[e] * w;
    }
    out[i] = new THREE.Matrix4().multiplyMatrices(pre, acc).multiply(mesh.bindMatrix);
  }
  return out;
}
function bindPositions(mesh, X = restXforms(mesh)) {
  const pos = mesh.geometry.attributes.position, out = new Float32Array(pos.count * 3), v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.set(pos.getX(i), pos.getY(i), pos.getZ(i)).applyMatrix4(X[i]);
    out[i * 3] = v.x; out[i * 3 + 1] = v.y; out[i * 3 + 2] = v.z;
  }
  return out;
}

export function landmarks(meshes, key) {
  if (landmarkCache.has(key)) return landmarkCache.get(key);
  const skin = meshes.find((m) => /Superhero/.test(m.material.name || ''));
  const eyes = meshes.find((m) => /Eye/.test(m.material.name || ''));
  if (!skin || !eyes) return null;
  const S = bindPositions(skin), E = bindPositions(eyes);

  const cen = (A) => { const c = new THREE.Vector3(); for (let i = 0; i < A.length; i += 3) c.x += A[i], c.y += A[i + 1], c.z += A[i + 2]; return c.multiplyScalar(3 / A.length); };
  const hc = cen(S), ec = cen(E);
  const up = new THREE.Vector3(0, 1, 0);
  const fwd = ec.clone().sub(hc); fwd.y = 0; fwd.normalize();
  const side = new THREE.Vector3().crossVectors(up, fwd).normalize();
  const proj = (A, i, o) => { const d = new THREE.Vector3(A[i] - ec.x, A[i + 1] - ec.y, A[i + 2] - ec.z); o.u = d.dot(up); o.f = d.dot(fwd); o.s = d.dot(side); return o; };
  // eye centres: split the eye mesh by side
  const L = new THREE.Vector3(), R = new THREE.Vector3(); let nl = 0, nr = 0; const o = {};
  let eMin = 1e9, eMax = -1e9;
  for (let i = 0; i < E.length; i += 3) {
    proj(E, i, o);
    if (o.s > 0) { L.x += E[i]; L.y += E[i + 1]; L.z += E[i + 2]; nl++; } else { R.x += E[i]; R.y += E[i + 1]; R.z += E[i + 2]; nr++; }
    eMin = Math.min(eMin, o.u); eMax = Math.max(eMax, o.u);
  }
  L.multiplyScalar(1 / nl); R.multiplyScalar(1 / nr);
  const iod = L.distanceTo(R);
  const k = iod / 0.063;                          // asset units per "real" metre
  const re = Math.max((eMax - eMin) / 2, 0.011 * k);
  // nose tip: most forward vertex near the centre line, below the eyes
  let nose = null, noseF = -1e9;
  let mouthF = -1e9;
  for (let i = 0; i < S.length; i += 3) {
    proj(S, i, o);
    if (Math.abs(o.s) < 0.012 * k && o.u < -0.015 * k && o.u > -0.06 * k && o.f > noseF) { noseF = o.f; nose = { ...o }; }
  }
  const noseU = nose ? nose.u : -0.04 * k;
  const mouthU = noseU - 0.032 * k;
  for (let i = 0; i < S.length; i += 3) { proj(S, i, o); if (Math.abs(o.s) < 0.01 * k && Math.abs(o.u - mouthU) < 0.006 * k) mouthF = Math.max(mouthF, o.f); }
  const lm = { ec, up, fwd, side, L, R, k, re, noseU, noseF, mouthU, mouthF: mouthF > -1e8 ? mouthF : noseF - 0.02 * k, chinU: -0.118 * k };
  landmarkCache.set(key, lm);
  return lm;
}

// displacement field (bind space) for one target, evaluated at P
function field(t, P, lm, out) {
  const { ec, up, fwd, side, k } = lm;
  const d = new THREE.Vector3().subVectors(P, ec);
  const u = d.dot(up), f = d.dot(fwd), s = d.dot(side);
  out.set(0, 0, 0);
  const neck = sm(lm.chinU - 0.05 * k, lm.chinU - 0.005 * k, u);       // 0 down the neck -> no seam with the body
  const front = sm(lm.noseF - 0.09 * k, lm.noseF - 0.04 * k, f);
  if (t === 'width') {
    const w = neck * (1 - sm(0.0, 0.05 * k, u)) * sm(lm.noseF - 0.12 * k, lm.noseF - 0.06 * k, f);
    out.addScaledVector(side, s * 0.15 * w);
  } else if (t === 'jaw') {
    const w = neck * (1 - sm(lm.mouthU - 0.01 * k, lm.noseU, u)) * front;
    out.addScaledVector(side, s * 0.27 * w).addScaledVector(fwd, 0.008 * k * w);
  } else if (t === 'length') {
    const w = neck * (1 - sm(lm.chinU, lm.noseU + 0.005 * k, u)) * front;
    out.addScaledVector(up, -0.02 * k * w);
  } else if (t === 'eyes') {
    for (const e of [lm.L, lm.R]) {
      const r = P.distanceTo(e);
      const w = 1 - sm(lm.re * 0.7, lm.re * 2.1, r);
      if (w > 0) out.addScaledVector(new THREE.Vector3().subVectors(P, e), 0.27 * w);
    }
  } else if (t === 'nose') {
    const nb = ec.clone().addScaledVector(up, lm.noseU + 0.004 * k).addScaledVector(fwd, lm.noseF - 0.016 * k);
    const r = P.distanceTo(nb);
    const w = (1 - sm(0.012 * k, 0.03 * k, r)) * sm(lm.noseF - 0.03 * k, lm.noseF - 0.012 * k, f);
    if (w > 0) out.addScaledVector(new THREE.Vector3().subVectors(P, nb), 0.5 * w);
  } else if (t === 'mouth') {
    const du = (u - lm.mouthU) / (0.016 * k), ds = s / (0.034 * k);
    const w = (1 - sm(0.55, 1.25, Math.hypot(du, ds))) * sm(lm.mouthF - 0.03 * k, lm.mouthF - 0.008 * k, f);
    if (w > 0) out.addScaledVector(side, s * 0.32 * w);
  }
  return out;
}

// meshes: SkinnedMeshes attached to the head (they get their own geometry)
export function applyFace(meshes, face, key) {
  if (!face || (!face._live && !FACE_KEYS.some((k) => face[k]))) return false;
  const lm = landmarks(meshes, key);
  if (!lm) return false;
  const P = new THREE.Vector3(), D = new THREE.Vector3(), L3 = new THREE.Matrix3();
  for (const m of meshes) {
    const X = restXforms(m);
    const geo = m.geometry.clone();
    const pos = geo.attributes.position;
    const fp = new THREE.Float32BufferAttribute(pos.count * 3, 3);
    for (let i = 0; i < pos.count; i++) fp.setXYZ(i, pos.getX(i), pos.getY(i), pos.getZ(i));
    geo.setAttribute('position', fp);
    const invs = X.map((x) => new THREE.Matrix3().setFromMatrix4(x).invert());
    const targets = [];
    for (const t of FACE_KEYS) {
      const arr = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        P.set(fp.getX(i), fp.getY(i), fp.getZ(i)).applyMatrix4(X[i]);
        field(t, P, lm, D).applyMatrix3(invs[i]);
        arr[i * 3] = D.x; arr[i * 3 + 1] = D.y; arr[i * 3 + 2] = D.z;
      }
      targets.push(new THREE.Float32BufferAttribute(arr, 3));
    }
    geo.morphAttributes.position = targets;
    geo.morphTargetsRelative = true;
    m.geometry = geo;
    m.updateMorphTargets();
    FACE_KEYS.forEach((t, i) => { m.morphTargetInfluences[i] = Math.max(-1, Math.min(1, face[t] || 0)); });
  }
  return true;
}
// live slider updates on an already-morphed head
export function setFace(meshes, face) {
  for (const m of meshes) if (m.morphTargetInfluences) FACE_KEYS.forEach((t, i) => { m.morphTargetInfluences[i] = Math.max(-1, Math.min(1, face[t] || 0)); });
}

// per-vertex masks for the skin detail shader (skinShader.js): x beard shadow,
// y lips, z cheeks, w eye sockets. Stored on the geometry (shared by clones).
export function faceMasks(meshes, key) {
  const skin = meshes.find((m) => /Superhero/.test(m.material.name || ''));
  if (!skin) return null;
  if (skin.geometry.attributes.aFace) return skin;
  const lm = landmarks(meshes, key);
  if (!lm) return null;
  const P = bindPositions(skin), n = P.length / 3, a = new Float32Array(n * 4);
  const { ec, up, fwd, side, k } = lm, d = new THREE.Vector3(), q = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    q.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
    d.subVectors(q, ec);
    const u = d.dot(up), f = d.dot(fwd), s = d.dot(side);
    const neck = sm(lm.chinU - 0.03 * k, lm.chinU + 0.004 * k, u);
    const front = sm(lm.noseF - 0.085 * k, lm.noseF - 0.045 * k, f);
    const lip = (1 - sm(0.55, 1.1, Math.hypot((u - lm.mouthU) / (0.0105 * k), s / (0.026 * k)))) * sm(lm.mouthF - 0.02 * k, lm.mouthF - 0.004 * k, f);
    const top = Math.abs(s) < 0.02 * k ? lm.noseU - 0.006 * k : lm.mouthU + 0.006 * k + (Math.abs(s) - 0.02 * k) * 0.55;
    let jaw = neck * (1 - sm(top - 0.008 * k, top + 0.004 * k, u)) * sm(lm.noseF - 0.11 * k, lm.noseF - 0.065 * k, f);
    jaw *= (1 - lip) * (1 - (1 - sm(0, 0.016 * k, Math.abs(u - lm.noseU))) * (1 - sm(0, 0.012 * k, Math.abs(s))));
    let ch = 0;
    for (const sx of [1, -1]) ch += 1 - sm(0, 0.02 * k, Math.hypot(u - (lm.noseU + 0.012 * k), s - sx * 0.036 * k));
    const sock = Math.min(1, (1 - sm(lm.re * 0.95, lm.re * 1.75, q.distanceTo(lm.L))) + (1 - sm(lm.re * 0.95, lm.re * 1.75, q.distanceTo(lm.R))));
    a[i * 4] = jaw; a[i * 4 + 1] = lip; a[i * 4 + 2] = Math.min(1, ch) * front; a[i * 4 + 3] = sock;
  }
  skin.geometry.setAttribute('aFace', new THREE.Float32BufferAttribute(a, 4));
  return skin;
}
