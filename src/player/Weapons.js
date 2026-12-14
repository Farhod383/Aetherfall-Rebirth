import * as THREE from 'three';
import { pbrMat } from '../core/pbr.js';

// Builds low-poly weapon meshes. Each weapon's grip is at the origin and
// the business end points along local -Y (continuing the arm line).
const lam = (color, extra = {}) => pbrMat({ color, flatShading: true, ...extra });
const glowM = (color, i = 1.6) => pbrMat({ color, emissive: color, emissiveIntensity: i, flatShading: true });
function part(geo, m, x = 0, y = 0, z = 0) { const mesh = new THREE.Mesh(geo, m); mesh.position.set(x, y, z); mesh.castShadow = true; return mesh; }

export function buildWeapon(type, accent = 0xcfd8dc, rarityColor = null) {
  const g = new THREE.Group();
  const steel = lam(0xd5dde3), dark = lam(0x3a2a1a), gold = lam(0xc9a227);
  const glowCol = rarityColor ? new THREE.Color(rarityColor) : null;
  const blade = glowCol && rarityColor !== '#d0d0d0' ? pbrMat({ color: 0xe6eef2, emissive: glowCol, emissiveIntensity: 0.35, flatShading: true }) : steel;
  switch (type) {
    case 'sword':
      g.add(part(new THREE.BoxGeometry(0.09, 0.28, 0.09), dark, 0, 0.05, 0));
      g.add(part(new THREE.BoxGeometry(0.36, 0.06, 0.1), gold, 0, -0.1, 0));
      g.add(part(new THREE.BoxGeometry(0.1, 1.05, 0.035), blade, 0, -0.65, 0));
      g.add(part(new THREE.ConeGeometry(0.07, 0.18, 4), blade, 0, -1.25, 0).rotateX(Math.PI));
      break;
    case 'greatsword':
      g.add(part(new THREE.BoxGeometry(0.1, 0.45, 0.1), dark, 0, 0.1, 0));
      g.add(part(new THREE.BoxGeometry(0.6, 0.1, 0.14), gold, 0, -0.15, 0));
      g.add(part(new THREE.BoxGeometry(0.2, 1.6, 0.05), blade, 0, -1.0, 0));
      g.add(part(new THREE.ConeGeometry(0.14, 0.3, 4), blade, 0, -1.95, 0).rotateX(Math.PI));
      break;
    case 'dagger':
      g.add(part(new THREE.BoxGeometry(0.07, 0.18, 0.07), dark, 0, 0.03, 0));
      g.add(part(new THREE.BoxGeometry(0.2, 0.04, 0.07), gold, 0, -0.07, 0));
      g.add(part(new THREE.ConeGeometry(0.06, 0.5, 4), blade, 0, -0.34, 0).rotateX(Math.PI));
      break;
    case 'bow': {
      // held in the left hand; limbs along local Z, belly toward -Y (forward when arm is raised)
      const arc = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.035, 4, 16, Math.PI * 1.1), lam(0x7a4f2a));
      arc.rotation.set(0, Math.PI / 2, Math.PI * 0.95);
      arc.position.y = 0.62;
      g.add(arc);
      const str = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1.22, 3), lam(0xeeeeee));
      str.rotation.x = Math.PI / 2; str.position.y = 0.72;
      g.add(str);
      g.userData.string = str;
      g.add(part(new THREE.BoxGeometry(0.08, 0.08, 0.22), dark, 0, 0, 0));
      break;
    }
    case 'gun':
      // barrel continues the arm line (-Y)
      g.add(part(new THREE.BoxGeometry(0.1, 0.12, 0.25), dark, 0, 0.02, 0.08));
      g.add(part(new THREE.BoxGeometry(0.13, 0.5, 0.14), lam(0x4a4a52), 0, -0.2, 0));
      g.add(part(new THREE.CylinderGeometry(0.045, 0.045, 0.5, 8), steel, 0, -0.62, -0.02));
      g.add(part(new THREE.BoxGeometry(0.04, 0.22, 0.04), glowM(accent, 1.2), 0, -0.2, -0.08));
      break;
    case 'staff': {
      g.add(part(new THREE.CylinderGeometry(0.035, 0.045, 1.9, 6), lam(0x5a3d24), 0, -0.4, 0));
      const orb = part(new THREE.IcosahedronGeometry(0.16, 0), glowM(accent, 2.0), 0, 0.68, 0);
      g.add(orb);
      g.add(part(new THREE.TorusGeometry(0.17, 0.025, 4, 10), gold, 0, 0.55, 0).rotateX(Math.PI / 2));
      g.userData.orb = orb;
      break;
    }
    case 'shield': {
      const s = part(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 6), lam(0x5b6b7b), 0, 0, 0);
      s.rotation.x = Math.PI / 2;
      g.add(s);
      g.add(part(new THREE.CylinderGeometry(0.12, 0.12, 0.1, 6), gold, 0, 0, 0.05).rotateX(Math.PI / 2));
      break;
    }
    // ---------- Myriad Arm forms ----------
    case 'myriad_blade':
      g.add(part(new THREE.BoxGeometry(0.1, 0.32, 0.1), lam(0x222831), 0, 0.05, 0));
      g.add(part(new THREE.TorusGeometry(0.14, 0.04, 4, 8), glowM(0x7fe0ff), 0, -0.12, 0));
      g.add(part(new THREE.BoxGeometry(0.14, 1.3, 0.04), glowM(0x7fe0ff, 0.9), 0, -0.85, 0));
      g.add(part(new THREE.ConeGeometry(0.1, 0.3, 4), glowM(0x7fe0ff, 0.9), 0, -1.65, 0).rotateX(Math.PI));
      break;
    case 'myriad_lance':
      g.add(part(new THREE.CylinderGeometry(0.04, 0.04, 2.4, 6), lam(0x222831), 0, -0.6, 0));
      g.add(part(new THREE.ConeGeometry(0.13, 0.8, 5), glowM(0xffe27a, 1.2), 0, -2.15, 0).rotateX(Math.PI));
      g.add(part(new THREE.TorusGeometry(0.12, 0.03, 4, 8), glowM(0xffe27a), 0, -1.7, 0).rotateX(Math.PI / 2));
      break;
    case 'myriad_cannon':
      g.add(part(new THREE.BoxGeometry(0.14, 0.2, 0.3), lam(0x222831), 0, 0.02, 0.1));
      g.add(part(new THREE.CylinderGeometry(0.17, 0.22, 1.1, 8), lam(0x37474f), 0, -0.5, 0));
      g.add(part(new THREE.TorusGeometry(0.2, 0.05, 4, 10), glowM(0xff7a3d), 0, -1.0, 0).rotateX(Math.PI / 2));
      g.add(part(new THREE.TorusGeometry(0.21, 0.04, 4, 10), glowM(0xff7a3d), 0, -0.35, 0).rotateX(Math.PI / 2));
      break;
    case 'myriad_aegis': {
      const s = part(new THREE.CylinderGeometry(0.7, 0.7, 0.08, 6), glowM(0xb9f6ca, 0.4), 0, -0.2, 0.15);
      s.rotation.x = Math.PI / 2; g.add(s);
      g.add(part(new THREE.BoxGeometry(0.1, 0.7, 0.04), glowM(0xb9f6ca, 0.9), 0, -0.6, 0));
      break;
    }
    case 'myriad_scythe': {
      g.add(part(new THREE.CylinderGeometry(0.035, 0.035, 2.2, 6), lam(0x222831), 0, -0.55, 0));
      const b = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.06, 4, 12, Math.PI * 0.8), glowM(0xd28cff, 1.1));
      b.position.set(0.0, -1.55, 0.45); b.rotation.set(0, Math.PI / 2, Math.PI * 0.6);
      g.add(b);
      break;
    }
    default: break;
  }
  return g;
}

export const MYRIAD_FORM_MESH = { blade: 'myriad_blade', lance: 'myriad_lance', cannon: 'myriad_cannon', aegis: 'myriad_aegis', scythe: 'myriad_scythe' };
