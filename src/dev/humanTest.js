// Dev viewer: renders human characters with weapons for visual checks.
import * as THREE from 'three';
import { Assets } from '../assets/AssetManager.js';
import { HumanCharacter } from '../player/HumanCharacter.js';
const q = new URLSearchParams(location.search);
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setSize(innerWidth, innerHeight); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true;
document.getElementById('v').appendChild(r.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x6a7a8a);
const cam = new THREE.PerspectiveCamera(35, innerWidth / innerHeight, 0.1, 100);
const sun = new THREE.DirectionalLight(0xfff2e0, 2.6); sun.position.set(3, 6, 4); sun.castShadow = true; scene.add(sun);
scene.add(new THREE.HemisphereLight(0xbfd8ff, 0x4a3a2a, 1.0));
const fl = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshStandardMaterial({ color: 0x5a5048 })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; scene.add(fl);
await Assets.loadAll();
const env = Assets.texture('sky', 'hdr'); if (env) { const pm = new THREE.PMREMGenerator(r); scene.environment = pm.fromEquirectangular(env).texture; scene.environmentIntensity = 0.6; }
const list = (q.get('bodies') || 'knight,rogue,barbarian,mage,rogue_hooded,peasant_m,peasant_f').split(',');
const weapons = (q.get('weapons') || 'sword,bow,greatsword,staff,dagger,shield,gun').split(',');
const looks = q.get('looks') ? JSON.parse(q.get('looks')) : null;
const chars = list.map((b, i) => {
  const c = new HumanCharacter({ body: b, ...(looks ? looks[i] : {}), weapon: weapons[i % weapons.length] === 'shield' ? 'sword' : weapons[i % weapons.length] });
  if (weapons[i % weapons.length] === 'shield') c.setOffhand(true);
  c.root.position.set((i - (list.length - 1) / 2) * Number(q.get('gap') || 1.1), 0, 0);
  c.root.rotation.y = Number(q.get('rot') || 0.35);
  scene.add(c.root);
  return c;
});
const st = JSON.parse(q.get('st') || '{"speed":0,"grounded":true,"combat":true}');
const zoom = Number(q.get('zoom') || 1);
const camY = Number(q.get('cy') || 1.25);
cam.position.set(0, camY, (2.2 + list.length * 1.1) / zoom); cam.lookAt(0, camY - 0.25, 0);
const t0 = Number(q.get('t') || 0.8);
const pre = q.get('pre') ? JSON.parse(q.get('pre')) : null;
for (const c of chars) {
  if (pre) for (let k = 0; k < 5; k++) c.animate(0.05, { ...pre, style: c.weaponType });
  for (let k = 0; k < 10; k++) c.animate(0.05, { ...st, style: c.weaponType, t: t0 });
}
window.__info = chars.map((c) => ({ sheathed: c.sheathed, wp: c.weaponMesh?.parent?.name, vis: c.weaponMesh?.visible }));
r.render(scene, cam);
window.__done = true;
