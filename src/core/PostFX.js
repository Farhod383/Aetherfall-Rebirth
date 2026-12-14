import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';

// Post-processing chain: ambient occlusion (Ultra), bloom (High+), SMAA.
// When everything is off the game renders directly (cheapest path).
export class PostFX {
  constructor(game) {
    this.game = game;
    this.enabled = false;
    this.composer = null;
  }
  configure({ bloom, ao, smaa }) {
    const g = this.game;
    this.enabled = bloom || ao;
    if (this.composer) { this.composer.dispose?.(); this.composer = null; }
    if (!this.enabled) return;
    const size = g.renderer.getSize(new THREE.Vector2());
    const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: smaa ? 0 : 4 });
    const c = new EffectComposer(g.renderer, rt);
    c.addPass(new RenderPass(g.scene, g.camera));
    if (ao) {
      const gt = new GTAOPass(g.scene, g.camera, size.x, size.y);
      gt.blendIntensity = 0.75;
      gt.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1.5, thickness: 1, scale: 1 });
      c.addPass(gt);
      this.gtao = gt;
    }
    if (bloom) { this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.35, 0.5, 0.88); c.addPass(this.bloom); }
    c.addPass(new OutputPass());
    if (smaa) c.addPass(new SMAAPass(size.x * g.renderer.getPixelRatio(), size.y * g.renderer.getPixelRatio()));
    this.composer = c;
    this.resize();
  }
  resize() {
    if (!this.composer) return;
    const g = this.game;
    const s = g.renderer.getSize(new THREE.Vector2());
    this.composer.setPixelRatio(g.renderer.getPixelRatio());
    this.composer.setSize(s.x, s.y);
  }
  render() {
    if (this.enabled && this.composer) this.composer.render();
    else this.game.renderer.render(this.game.scene, this.game.camera);
  }
}

// Low / Medium / High / Ultra presets tuned for an RTX 3050 laptop GPU
export const PRESETS = {
  low:    { shadows: 'off', renderScale: 0.75, viewDistance: 160, particles: 0.5, grass: false, bloom: false, ao: false, npcCount: 10 },
  medium: { shadows: 'low', renderScale: 0.9, viewDistance: 220, particles: 1, grass: true, bloom: false, ao: false, npcCount: 18 },
  high:   { shadows: 'high', renderScale: 1, viewDistance: 280, particles: 1, grass: true, bloom: true, ao: false, npcCount: 26 },
  ultra:  { shadows: 'high', renderScale: 1.15, viewDistance: 360, particles: 1, grass: true, bloom: true, ao: true, npcCount: 34 },
};
