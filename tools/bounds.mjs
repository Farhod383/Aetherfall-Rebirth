import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { getBounds } from '@gltf-transform/functions';
import { MeshoptDecoder } from 'meshoptimizer';
import fs from 'node:fs';
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const out = {};
for (const dir of ['props', 'characters', 'monsters', 'weapons']) for (const f of fs.readdirSync('public/assets/' + dir)) {
  if (!f.endsWith('.glb') || f === 'anims.glb') continue;
  const doc = await io.read(`public/assets/${dir}/${f}`);
  const b = getBounds(doc.getRoot().getDefaultScene() || doc.getRoot().listScenes()[0]);
  out[dir + '/' + f.replace('.glb', '')] = [b.min.map((v) => +v.toFixed(2)), b.max.map((v) => +v.toFixed(2))];
}
fs.writeFileSync('/tmp/bounds.json', JSON.stringify(out));
for (const [k, v] of Object.entries(out)) console.log(k, 'size', v[1].map((x, i) => +(x - v[0][i]).toFixed(1)).join('x'), 'min', v[0].join(','));
