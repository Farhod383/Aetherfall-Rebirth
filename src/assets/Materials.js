import * as THREE from 'three';
import { Assets } from './AssetManager.js';

// PBR material library built on Poly Haven texture sets.
// Triplanar mapping lets textures be applied to models that have no UVs
// (most Quaternius props) and to terrain without stretching.

const cache = new Map();

// Inject world-space triplanar sampling of map + roughness into a standard material.
function makeTriplanar(mat, scale) {
  mat.userData.triScale = scale;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.triScale = { value: scale };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTriPos; varying vec3 vTriNrm;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 triW = vec4(transformed, 1.0);
        vec3 triN = objectNormal;
        #ifdef USE_INSTANCING
          triW = instanceMatrix * triW; triN = mat3(instanceMatrix) * triN;
        #endif
        vTriPos = (modelMatrix * triW).xyz; vTriNrm = normalize(mat3(modelMatrix) * triN);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vTriPos; varying vec3 vTriNrm; uniform float triScale;
        vec4 triSample(sampler2D t, float s) {
          vec3 w = pow(abs(normalize(vTriNrm)), vec3(4.0)); w /= (w.x + w.y + w.z);
          vec3 p = vTriPos * s;
          return texture2D(t, p.zy) * w.x + texture2D(t, p.xz) * w.y + texture2D(t, p.xy) * w.z;
        }`)
      .replace('#include <map_fragment>', `#ifdef USE_MAP
          diffuseColor *= triSample(map, triScale);
        #endif`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = roughness;
        #ifdef USE_ROUGHNESSMAP
          roughnessFactor *= triSample(roughnessMap, triScale).g;
        #endif`)
      .replace('#include <metalnessmap_fragment>', `float metalnessFactor = metalness;
        #ifdef USE_METALNESSMAP
          metalnessFactor *= triSample(metalnessMap, triScale).b;
        #endif`);
  };
  mat.customProgramCacheKey = () => 'tri' + scale;
  return mat;
}

// pbr('cobble', { repeat: 8 }) — UV mapped;  pbr('planks', { triplanar: 0.5 })
export function pbr(set, o = {}) {
  const key = set + JSON.stringify(o);
  if (cache.has(key)) return cache.get(key);
  const map = Assets.texture(set, 'diff'), nor = Assets.texture(set, 'nor'), arm = Assets.texture(set, 'arm');
  const params = { color: o.color ?? 0xffffff, roughness: o.roughness ?? 1, metalness: o.metalness ?? 0, side: o.side ?? THREE.FrontSide };
  if (map) params.map = o.triplanar ? map : map.clone();
  if (arm) { params.roughnessMap = o.triplanar ? arm : arm.clone(); params.metalnessMap = params.roughnessMap; }
  if (nor && !o.triplanar) { params.normalMap = nor.clone(); params.normalScale = new THREE.Vector2(o.normalScale ?? 1, o.normalScale ?? 1); }
  const mat = new THREE.MeshStandardMaterial(params);
  if (o.triplanar) makeTriplanar(mat, o.triplanar);
  else if (o.repeat) for (const t of [mat.map, mat.normalMap, mat.roughnessMap]) if (t) { t.repeat.set(o.repeat, o.repeat * (o.repeatY ?? 1)); t.needsUpdate = true; }
  cache.set(key, mat);
  return mat;
}

// Re-skin a flat-coloured Quaternius model with real textures by material name.
const RULES = [
  [/roof/i, 'roof', 0.45, 0xffffff],
  [/plaster|wall_light|white/i, 'plaster', 0.4, 0xf4ece0],
  [/stone|brick|rock|cobble/i, 'stonewall', 0.35, 0xffffff],
  [/wood|plank|log|darkwood|lightwood|hay/i, 'planks', 0.7, 0xffffff],
];
const reskinCache = new Map();
export function reskin(root, { tint = true } = {}) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const out = mats.map((m) => {
      const k = m.name + '|' + m.color?.getHexString();
      if (reskinCache.has(k)) return reskinCache.get(k);
      let nm = null;
      for (const [re, set, scale, col] of RULES) if (re.test(m.name)) {
        nm = pbr(set, { triplanar: scale }).clone();
        makeTriplanar(nm, scale);
        // keep a hint of the original colour so variants stay distinguishable
        nm.color = tint && m.color ? new THREE.Color(col).lerp(m.color.clone(), 0.25) : new THREE.Color(col);
        break;
      }
      if (!nm) {
        nm = new THREE.MeshStandardMaterial({ color: m.color, roughness: /window|glass/i.test(m.name) ? 0.15 : 0.75, metalness: /steel|metal|gold|iron/i.test(m.name) ? 0.8 : 0, emissive: m.emissive, emissiveIntensity: m.emissiveIntensity ?? 1, transparent: m.transparent, opacity: m.opacity });
        if (/window/i.test(m.name)) { nm.emissive = new THREE.Color(0x3a2a10); nm.userData.window = true; }
        if (/leaf|leaves|green|grass/i.test(m.name)) { nm.roughness = 0.9; nm.side = THREE.DoubleSide; }
      }
      nm.name = m.name;
      reskinCache.set(k, nm);
      return nm;
    });
    o.material = Array.isArray(o.material) ? out : out[0];
  });
  return root;
}

// Terrain: splat-blended PBR textures (weights come from vertex attributes)
export function terrainMaterial() {
  const sets = ['grass', 'forest', 'dirt', 'rock', 'sand', 'cobble'];
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0, vertexColors: false });
  mat.normalMap = Assets.texture('grass', 'nor');
  mat.normalScale = new THREE.Vector2(0.8, 0.8);
  const uniforms = {};
  sets.forEach((s, i) => (uniforms['tex' + i] = { value: Assets.texture(s, 'diff') }));
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 splatA; attribute vec4 splatB; varying vec4 vSA; varying vec4 vSB; varying vec2 vTUv;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvSA = splatA; vSB = splatB; vTUv = uv;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D tex0; uniform sampler2D tex1; uniform sampler2D tex2; uniform sampler2D tex3; uniform sampler2D tex4; uniform sampler2D tex5;
        varying vec4 vSA; varying vec4 vSB; varying vec2 vTUv;
        vec3 tsamp(sampler2D t, vec2 uv) { return mix(texture2D(t, uv * 115.0).rgb, texture2D(t, uv * 23.0).rgb, 0.35); }`)
      .replace('#include <map_fragment>', `
        vec3 col = tsamp(tex0, vTUv) * vSA.x + tsamp(tex1, vTUv) * vSA.y + tsamp(tex2, vTUv) * vSA.z + tsamp(tex3, vTUv) * vSA.w
                 + tsamp(tex4, vTUv) * vSB.x + tsamp(tex5, vTUv) * vSB.z;
        float wsum = vSA.x + vSA.y + vSA.z + vSA.w + vSB.x + vSB.z;
        col /= max(wsum, 0.001);
        col = mix(col, vec3(0.9, 0.94, 0.98) * (0.85 + 0.15 * tsamp(tex3, vTUv).r), vSB.y);   // snow
        col = mix(col, col * vec3(0.55, 0.5, 0.48), vSB.w);                                   // ash / burnt
        diffuseColor.rgb *= col;`)
      .replace('#include <normal_fragment_maps>', `#ifdef USE_NORMALMAP_TANGENTSPACE
          vec3 mapN = texture2D( normalMap, vTUv * 115.0 ).xyz * 2.0 - 1.0;
          mapN.xy *= normalScale;
          normal = normalize( tbn * mapN );
        #endif`);
  };
  mat.customProgramCacheKey = () => 'terrainSplat';
  return mat;
}
