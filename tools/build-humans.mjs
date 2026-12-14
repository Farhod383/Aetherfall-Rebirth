// Build realistic-proportion human parts (Quaternius Universal Base Characters +
// Modular Outfits Fantasy + Universal Animation Library 1/2, all CC0) into
// compact runtime GLBs:  public/assets/humans/*.glb
//   head_m / head_f  — base body cut down to head+neck (eyes, lashes kept)
//   outfit_*         — full clothed bodies (ranger, peasant; male/female)
//   hair_*           — hairstyles, beard, eyebrows (skinned to the Head bone)
//   anims1 / anims2  — animation libraries with the mannequin mesh removed
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { prune, dedup, resample, textureCompress, meshopt, weld, quantize } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const SRC = process.argv[2] || '/home/claude/dl/hum';
const OUT = path.resolve('public/assets/humans');
fs.mkdirSync(OUT, { recursive: true });
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });

async function finish(doc, out, texSize = 1024) {
  await doc.transform(
    dedup(), prune(),
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [texSize, texSize], quality: 88 }),
    meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
  );
  await io.write(path.join(OUT, out), doc);
  console.log('wrote', out, (fs.statSync(path.join(OUT, out)).size / 1024).toFixed(0) + 'KB');
}

// --- keep only head/neck triangles of the base body ---
function cutToHead(doc) {
  const root = doc.getRoot();
  const skin = root.listSkins()[0];
  const joints = skin.listJoints();
  const keepJ = new Set(joints.map((j, i) => [j.getName(), i]).filter(([n]) => n === 'Head' || n === 'neck_01').map(([, i]) => i));
  for (const mesh of root.listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      const mat = prim.getMaterial()?.getName() || '';
      if (!/Superhero/i.test(mat)) continue; // eyes & lashes stay as they are
      const J = prim.getAttribute('JOINTS_0'), W = prim.getAttribute('WEIGHTS_0'), idx = prim.getIndices();
      const headW = (v) => { const j = J.getElement(v, []), w = W.getElement(v, []); let s = 0; for (let k = 0; k < 4; k++) if (keepJ.has(j[k])) s += w[k]; return s; };
      const arr = idx.getArray(), kept = [];
      for (let t = 0; t < arr.length; t += 3) {
        const a = arr[t], b = arr[t + 1], c = arr[t + 2];
        if (headW(a) > 0.45 && headW(b) > 0.45 && headW(c) > 0.45) kept.push(a, b, c);
      }
      idx.setArray(new Uint32Array(kept));
      console.log('  head tris', kept.length / 3, 'of', arr.length / 3);
    }
  }
}

// heads (skin texture variants are swapped at runtime)
for (const [g, file] of [['m', 'Superhero_Male_FullBody'], ['f', 'Superhero_Female_FullBody']]) {
  const doc = await io.read(path.join(SRC, 'base', file + '.gltf'));
  cutToHead(doc);
  await finish(doc, `head_${g}.glb`, 1024);
}
// light skin textures as standalone images
for (const [g, f] of [['m', 'T_Superhero_Male_Ligh.png'], ['f', 'T_Superhero_Female_Light_BaseColor.png'], ['m_dark', 'T_Superhero_Male_Dark.png'], ['f_dark', 'T_Superhero_Female_Dark_BaseColor.png']]) {
  await sharp(path.join(SRC, 'base', f)).resize(1024, 1024).webp({ quality: 88 }).toFile(path.join(OUT, `skin_${g}.webp`));
}
// outfits
for (const f of ['Male_Ranger', 'Female_Ranger', 'Male_Peasant', 'Female_Peasant']) {
  const doc = await io.read(path.join(SRC, 'outfit', f + '.gltf'));
  await finish(doc, `outfit_${f.toLowerCase()}.glb`, 1024);
}
// alternate outfit colourways
await sharp(path.join(SRC, 'outfit', 'T_Ranger_3_BaseColor.png')).resize(1024, 1024).webp({ quality: 88 }).toFile(path.join(OUT, 'ranger_alt.webp'));
await sharp(path.join(SRC, 'outfit', 'T_Peasant_2_BaseColor.png')).resize(1024, 1024).webp({ quality: 88 }).toFile(path.join(OUT, 'peasant_alt.webp'));
// hair
for (const f of fs.readdirSync(path.join(SRC, 'hair')).filter((x) => x.endsWith('.gltf'))) {
  const doc = await io.read(path.join(SRC, 'hair', f));
  await finish(doc, `hair_${f.replace('.gltf', '').replace(/^Hair_/, '').toLowerCase()}.glb`, 512);
}
// animation libraries: drop the mannequin mesh, resample, compress
for (const [n, f] of [['anims1', 'UAL1.glb'], ['anims2', 'UAL2.glb']]) {
  const doc = await io.read(path.join(SRC, 'anim', f));
  for (const node of doc.getRoot().listNodes()) { node.setMesh(null); node.setSkin(null); }
  for (const m of doc.getRoot().listMeshes()) m.dispose();
  for (const a of doc.getRoot().listAnimations()) if (a.getName() === 'A_TPose') a.dispose();
  await doc.transform(resample({ tolerance: 1e-4 }), prune({ keepLeaves: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await io.write(path.join(OUT, n + '.glb'), doc);
  console.log('wrote', n, (fs.statSync(path.join(OUT, n + '.glb')).size / 1024).toFixed(0) + 'KB');
}
