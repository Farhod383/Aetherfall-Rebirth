import * as THREE from 'three';

// One pooled additive point cloud for every spark, ember and magic mote.
const MAX = 3000;
export class Particles {
  constructor(scene) {
    this.pos = new Float32Array(MAX * 3);
    this.col = new Float32Array(MAX * 3);
    this.size = new Float32Array(MAX);
    this.alpha = new Float32Array(MAX);
    this.vel = new Float32Array(MAX * 3);
    this.life = new Float32Array(MAX);
    this.maxLife = new Float32Array(MAX);
    this.grav = new Float32Array(MAX);
    this.baseSize = new Float32Array(MAX);
    this.cursor = 0;
    this.quality = 1;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { scale: { value: 500 } },
      vertexShader: `attribute float size; attribute float alpha; attribute vec3 color; varying vec3 vC; varying float vA; uniform float scale;
        void main(){ vC=color; vA=alpha; vec4 mv = modelViewMatrix*vec4(position,1.0); gl_PointSize = size*scale/ -mv.z; gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `varying vec3 vC; varying float vA;
        void main(){ vec2 d = gl_PointCoord-0.5; float r = dot(d,d); if(r>0.25) discard; float a = smoothstep(0.25,0.0,r); gl_FragColor = vec4(vC*(1.0+a), a*vA); }`,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 10;
    this.mat = mat;
    scene.add(this.points);
  }
  // opts: count, color, speed, life, size, gravity, spread(vector up bias), up
  emit(p, o = {}) {
    const n = Math.max(1, Math.round((o.count ?? 10) * this.quality));
    const c = new THREE.Color(o.color ?? 0xffffff);
    const speed = o.speed ?? 4, life = o.life ?? 0.6, size = o.size ?? 0.35, up = o.up ?? 1.5;
    for (let k = 0; k < n; k++) {
      const i = this.cursor; this.cursor = (this.cursor + 1) % MAX;
      const rx = o.radius ? (Math.random() - 0.5) * 2 * o.radius : 0, rz = o.radius ? (Math.random() - 0.5) * 2 * o.radius : 0;
      this.pos[i * 3] = p.x + rx; this.pos[i * 3 + 1] = p.y + (o.ry ? Math.random() * o.ry : 0); this.pos[i * 3 + 2] = p.z + rz;
      let vx = Math.random() - 0.5, vy = Math.random() - 0.5, vz = Math.random() - 0.5;
      const l = Math.hypot(vx, vy, vz) || 1;
      const s = speed * (0.4 + Math.random() * 0.6);
      vx = (vx / l) * s; vy = (vy / l) * s + up; vz = (vz / l) * s;
      if (o.dir) { vx += o.dir.x * (o.dirSpeed ?? 6); vy += o.dir.y * (o.dirSpeed ?? 6); vz += o.dir.z * (o.dirSpeed ?? 6); }
      this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
      const jitter = 0.85 + Math.random() * 0.3;
      this.col[i * 3] = c.r * jitter; this.col[i * 3 + 1] = c.g * jitter; this.col[i * 3 + 2] = c.b * jitter;
      this.maxLife[i] = this.life[i] = life * (0.6 + Math.random() * 0.4);
      this.baseSize[i] = size * (0.6 + Math.random() * 0.6);
      this.grav[i] = o.gravity ?? 6;
      this.alpha[i] = 1;
    }
  }
  update(dt) {
    for (let i = 0; i < MAX; i++) {
      if (this.life[i] <= 0) { if (this.alpha[i] !== 0) { this.alpha[i] = 0; this.size[i] = 0; } continue; }
      this.life[i] -= dt;
      const k = Math.max(0, this.life[i] / this.maxLife[i]);
      this.vel[i * 3 + 1] -= this.grav[i] * dt;
      this.vel[i * 3] *= 0.98; this.vel[i * 3 + 2] *= 0.98;
      this.pos[i * 3] += this.vel[i * 3] * dt; this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      this.alpha[i] = k;
      this.size[i] = this.baseSize[i] * (0.4 + 0.6 * k);
    }
    const g = this.points.geometry;
    g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true;
    g.attributes.size.needsUpdate = true; g.attributes.alpha.needsUpdate = true;
  }
  setViewportHeight(h) { this.mat.uniforms.scale.value = h * 0.6; }
}
