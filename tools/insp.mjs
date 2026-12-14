import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
for (const f of process.argv.slice(2)) {
  const doc = await io.read(f);
  const r = doc.getRoot();
  console.log('==', f);
  console.log(' meshes:', r.listMeshes().map(m => m.getName() + '(' + m.listPrimitives().map(p=>p.getMaterial()?.getName()).join(',') + ')').join(' | '));
  console.log(' skins:', r.listSkins().map(s => s.listJoints().length).join(','), 'joints sample:', r.listSkins()[0]?.listJoints().slice(0,60).map(j=>j.getName()).join(' '));
  console.log(' anims:', r.listAnimations().length, r.listAnimations().map(a=>a.getName()).join(', ').slice(0, 3000));
  console.log(' textures:', r.listTextures().map(t=>t.getURI()||t.getName()).join(', '));
}
