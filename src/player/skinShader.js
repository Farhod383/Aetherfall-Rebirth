import * as THREE from 'three';

// Face detail for the realistic heads, added on top of the standard physical
// material. The CC0 skin textures are clean and flat; this pass paints in what
// makes a face read as real at game distance: lip and cheek colour, depth around
// the eyes, a shaved beard shadow on men, and fine pore grain in the roughness.
// The regions come from the per-vertex mask `aFace` (faceMorph.faceMasks).
export function patchFaceSkin(mat, { male = true, stubble = 0.7, blush = 0.5, debug = false } = {}) {
  if (mat.userData.faceSkin) return;
  mat.userData.faceSkin = true;
  const U = { fStubble: { value: male ? stubble : 0 }, fBlush: { value: blush }, fDebug: { value: debug ? 1 : 0 } };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aFace;\nvarying vec4 vFace;\nvarying vec3 vGrain;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFace = aFace;\nvGrain = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec4 vFace;
varying vec3 vGrain;
uniform float fStubble, fBlush, fDebug;
float fHash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 45.164))) * 43758.5453); }
float fNoise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(fHash(i), fHash(i + vec3(1,0,0)), f.x), mix(fHash(i + vec3(0,1,0)), fHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(fHash(i + vec3(0,0,1)), fHash(i + vec3(1,0,1)), f.x), mix(fHash(i + vec3(0,1,1)), fHash(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
{
  float jaw = vFace.x, lip = vFace.y, ch = vFace.z, sock = vFace.w;
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.9, 0.62, 0.6), lip * 0.8);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.05, 0.84, 0.82), ch * 0.6 * fBlush);
  diffuseColor.rgb *= 1.0 - sock * 0.18;
  float grain = fNoise(vGrain * 1400.0) * 0.5 + fNoise(vGrain * 4200.0) * 0.5;
  float hairDots = smoothstep(0.45, 0.75, grain);
  vec3 stubbleCol = diffuseColor.rgb * vec3(0.34, 0.31, 0.3);
  diffuseColor.rgb = mix(diffuseColor.rgb, stubbleCol, clamp(jaw * fStubble * (0.35 + 0.55 * hairDots), 0.0, 0.85));
  if (fDebug > 0.5) diffuseColor.rgb = vec3(jaw, lip, max(ch, sock));
}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = clamp(roughnessFactor * (0.88 + 0.24 * fNoise(vGrain * 3200.0)) * (1.0 - 0.15 * vFace.y), 0.2, 1.0);`);
  };
  mat.customProgramCacheKey = () => 'faceSkin';
  mat.needsUpdate = true;
}

// wet, glossy eyes
export function eyeMaterial(src) {
  return new THREE.MeshPhysicalMaterial({ name: src.name, map: src.map, normalMap: src.normalMap, roughness: 0.25, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, alphaTest: 0.35 });
}
