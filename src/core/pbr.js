import * as THREE from 'three';

// Plain physically based material for procedural meshes (loot, simple props,
// projectile weapons). flatShading / gradientMap from the retired cel-shaded
// pipeline are ignored.
export function pbrMat(params = {}) {
  const { flatShading, gradientMap, ...rest } = params;
  void flatShading; void gradientMap;
  return new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0, ...rest });
}
