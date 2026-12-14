// Asset pipeline: converts downloaded CC0 packs into optimized runtime GLBs.
// Usage: node tools/build-assets.mjs <kaykitAdv> <kaykitSkel> <quaterniusDir> <texDir> <miscDir>
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, weld, quantize, meshopt, resample } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const [ADV, SKEL, QDIR, TEX, MISC] = process.argv.slice(2);
const OUT = path.resolve('public/assets');
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
for (const d of ['characters', 'weapons', 'props', 'monsters', 'textures', 'hdri']) fs.mkdirSync(path.join(OUT, d), { recursive: true });

const WEAPON_NODES = ['1H_Sword', '1H_Sword_Offhand', '2H_Sword', 'Badge_Shield', 'Rectangle_Shield', 'Round_Shield', 'Spike_Shield', 'Spellbook', 'Spellbook_open', '1H_Wand', '2H_Staff', 'Knife_Offhand', '1H_Crossbow', '2H_Crossbow', 'Knife', 'Throwable', '1H_Axe_Offhand', 'Barbarian_Round_Shield', '1H_Axe', '2H_Axe', 'Mug'];
const compress = async (doc) => doc.transform(dedup(), weld(), prune(), quantize(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
let total = 0;
const write = async (doc, rel) => { const f = path.join(OUT, rel); await io.write(f, doc); const s = fs.statSync(f).size; total += s; console.log(rel, (s / 1024).toFixed(0) + 'KB'); };

// ---- characters (animations removed; one shared animation library) ----
const chars = [
  ...['Knight', 'Barbarian', 'Mage', 'Rogue', 'Rogue_Hooded'].map((n) => [path.join(ADV, 'Characters/gltf', n + '.glb'), 'characters/' + n + '.glb']),
  ...['Skeleton_Warrior', 'Skeleton_Mage', 'Skeleton_Rogue', 'Skeleton_Minion'].map((n) => [path.join(SKEL, 'Characters/gltf', n + '.glb'), 'characters/' + n + '.glb']),
];
for (const [src, dst] of chars) {
  const doc = await io.read(src);
  for (const a of doc.getRoot().listAnimations()) { a.listSamplers().forEach((s) => { s.getInput()?.dispose(); s.getOutput()?.dispose(); s.dispose(); }); a.listChannels().forEach((c) => c.dispose()); a.dispose(); }
  for (const n of doc.getRoot().listNodes()) if (WEAPON_NODES.includes(n.getName())) n.dispose();
  for (const acc of doc.getRoot().listAccessors()) if (acc.listParents().length <= 1) acc.dispose();
  await doc.transform(dedup(), prune(), weld(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await write(doc, dst);
}
{
  const doc = await io.read(path.join(SKEL, 'Characters/gltf/Skeleton_Warrior.glb'));
  for (const n of doc.getRoot().listNodes()) if (n.getMesh()) { n.getMesh().dispose(); n.setMesh(null); n.setSkin(null); }
  doc.getRoot().listMaterials().forEach((m) => m.dispose());
  doc.getRoot().listTextures().forEach((t) => t.dispose());
  for (const acc of doc.getRoot().listAccessors()) if (acc.listParents().length <= 1) acc.dispose();
  await doc.transform(resample(), prune({ keepLeaves: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await write(doc, 'characters/anims.glb');
}
if (process.env.ONLY_CHARS) { console.log('TOTAL', (total / 1048576).toFixed(1) + 'MB'); process.exit(0); }
// ---- weapons ----
const wsrc = { ...Object.fromEntries(['sword_1handed', 'sword_2handed', 'sword_2handed_color', 'axe_1handed', 'axe_2handed', 'dagger', 'staff', 'wand', 'crossbow_1handed', 'crossbow_2handed', 'shield_round', 'shield_square', 'shield_spikes', 'shield_badge_color', 'mug_full', 'spellbook_open', 'quiver'].map((n) => [n, path.join(ADV, 'Assets/gltf', n + '.gltf')])),
  ...Object.fromEntries(['Skeleton_Blade', 'Skeleton_Axe', 'Skeleton_Staff', 'Skeleton_Crossbow', 'Skeleton_Shield_Large_A', 'Skeleton_Shield_Small_A'].map((n) => [n, path.join(SKEL, 'Assets/gltf', n + '.gltf')])) };
for (const [n, src] of Object.entries(wsrc)) { const doc = await io.read(src); await doc.transform(dedup(), prune()); await write(doc, 'weapons/' + n + '.glb'); }
// ---- Quaternius props & monsters ----
for (const f of fs.readdirSync(QDIR)) {
  if (!f.endsWith('.glb')) continue;
  const animated = /animals_pack|easy_enemies_pack/.test(f);
  const name = f.replace(/^[a-z_]+?_pack_|^modular_dungeon_1_|^modular_medieval_buildings_pack_|^real_time_strategy_pack_|^medieval_village_pack_|^nature_pack_|^house_interior_pack_|^rpg_items_pack_|^modular_dungeon_pack_|^medieval_weapons_pack_/, '');
  const pack = f.slice(0, f.length - name.length - 1);
  const doc = await io.read(path.join(QDIR, f));
  if (animated) await doc.transform(dedup(), prune(), resample()); else await compress(doc);
  await write(doc, (animated ? 'monsters/' : 'props/') + (pack.includes('dungeon_1') ? 'd1_' : pack.includes('dungeon_pack') ? 'd_' : pack.includes('weapons') ? 'w_' : pack.includes('strategy') ? 'rts_' : pack.includes('interior') ? 'in_' : pack.includes('rpg') ? 'rpg_' : '') + name);
}
// ---- textures ----
for (const f of fs.readdirSync(TEX)) {
  const out = path.join(OUT, 'textures', f);
  await sharp(path.join(TEX, f)).resize(1024, 1024, { fit: 'inside' }).jpeg({ quality: f.includes('_diff') ? 82 : 75, mozjpeg: true }).toFile(out);
  total += fs.statSync(out).size;
}
fs.copyFileSync(path.join(MISC, 'sky.hdr'), path.join(OUT, 'hdri/sky.hdr'));
fs.copyFileSync(path.join(MISC, 'waternormals.jpg'), path.join(OUT, 'textures/waternormals.jpg'));
console.log('TOTAL', (total / 1048576).toFixed(1) + 'MB');
