// All sound is synthesised with WebAudio, so the game ships with no audio files.
export class AudioManager {
  constructor() {
    this.ctx = null;
    this.master = 0.7; this.sfxVol = 0.8; this.musicVol = 0.35;
    this.lastPlay = {};
    this.musicOn = false;
  }
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.out = this.ctx.createGain(); this.out.connect(this.ctx.destination);
      this.sfx = this.ctx.createGain(); this.sfx.connect(this.out);
      this.music = this.ctx.createGain(); this.music.connect(this.out);
      this.applyVolumes();
      const len = this.ctx.sampleRate;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { this.ctx = null; }
  }
  applyVolumes() {
    if (!this.ctx) return;
    this.out.gain.value = this.master;
    this.sfx.gain.value = this.sfxVol;
    this.music.gain.value = this.musicVol * 0.5;
  }
  _env(g, t, a, d, peak) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  tone(freq, dur = 0.15, type = 'sine', vol = 0.3, slide = 0, delay = 0, dest) {
    const c = this.ctx, t = c.currentTime + delay;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
    this._env(g, t, 0.005, dur, vol);
    o.connect(g); g.connect(dest || this.sfx);
    o.start(t); o.stop(t + dur + 0.05);
  }
  noiseBurst(dur = 0.15, freq = 1200, q = 1, vol = 0.3, type = 'bandpass', slide = 0, delay = 0) {
    const c = this.ctx, t = c.currentTime + delay;
    const s = c.createBufferSource(); s.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (slide) f.frequency.exponentialRampToValueAtTime(Math.max(40, freq * slide), t + dur);
    const g = c.createGain(); this._env(g, t, 0.004, dur, vol);
    s.connect(f); f.connect(g); g.connect(this.sfx);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  }
  play(name) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = performance.now();
    if (now - (this.lastPlay[name] || 0) < 35) return; // de-dupe bursts
    this.lastPlay[name] = now;
    switch (name) {
      case 'swing': this.noiseBurst(0.12, 2200, 0.8, 0.25, 'bandpass', 0.4); break;
      case 'swingHeavy': this.noiseBurst(0.22, 1400, 0.7, 0.35, 'bandpass', 0.3); this.tone(90, 0.2, 'sine', 0.2, 0.6); break;
      case 'enemySwing': this.noiseBurst(0.12, 1600, 0.8, 0.18, 'bandpass', 0.5); break;
      case 'hit': this.noiseBurst(0.08, 700, 1, 0.35, 'lowpass'); this.tone(160, 0.08, 'square', 0.08, 0.5); break;
      case 'crit': this.noiseBurst(0.1, 900, 1, 0.45, 'lowpass'); this.tone(880, 0.12, 'triangle', 0.15, 1.5); break;
      case 'bow': this.noiseBurst(0.1, 3000, 2, 0.15, 'highpass'); this.tone(320, 0.08, 'triangle', 0.1, 0.5); break;
      case 'gun': this.noiseBurst(0.09, 1800, 0.5, 0.45, 'lowpass', 0.3); break;
      case 'gunHeavy': this.noiseBurst(0.25, 900, 0.5, 0.55, 'lowpass', 0.2); this.tone(70, 0.25, 'sine', 0.35, 0.5); break;
      case 'magic': this.tone(660, 0.25, 'sine', 0.15, 1.8); this.tone(990, 0.2, 'triangle', 0.06, 1.5, 0.03); break;
      case 'magicHeavy': this.tone(330, 0.4, 'sawtooth', 0.08, 2.5); this.tone(440, 0.4, 'sine', 0.15, 2); break;
      case 'cast': this.tone(520, 0.3, 'sine', 0.12, 1.6); this.tone(780, 0.3, 'sine', 0.08, 1.6, 0.05); break;
      case 'skill': this.noiseBurst(0.18, 1800, 0.6, 0.3, 'bandpass', 0.5); this.tone(240, 0.18, 'triangle', 0.1, 1.5); break;
      case 'explode': this.noiseBurst(0.5, 600, 0.6, 0.6, 'lowpass', 0.15); this.tone(60, 0.5, 'sine', 0.45, 0.4); break;
      case 'impact': this.noiseBurst(0.25, 500, 0.7, 0.45, 'lowpass', 0.3); this.tone(80, 0.25, 'sine', 0.3, 0.5); break;
      case 'dodge': this.noiseBurst(0.15, 1200, 0.6, 0.15, 'bandpass', 0.5); break;
      case 'jump': this.tone(300, 0.1, 'sine', 0.06, 1.6); break;
      case 'land': this.noiseBurst(0.1, 300, 0.6, 0.2, 'lowpass'); break;
      case 'block': this.tone(1200, 0.12, 'square', 0.06, 0.7); this.noiseBurst(0.08, 2500, 2, 0.2); break;
      case 'parry': this.tone(1500, 0.25, 'triangle', 0.25, 1.2); this.tone(2250, 0.25, 'sine', 0.15, 1.1); break;
      case 'hurt': this.noiseBurst(0.12, 400, 1, 0.3, 'lowpass'); this.tone(200, 0.12, 'sawtooth', 0.08, 0.6); break;
      case 'death': this.tone(300, 1.2, 'sawtooth', 0.15, 0.25); break;
      case 'enemyDeath': this.tone(220, 0.35, 'triangle', 0.15, 0.4); this.noiseBurst(0.2, 600, 1, 0.2, 'lowpass'); break;
      case 'bossDeath': this.tone(110, 1.5, 'sawtooth', 0.25, 0.3); this.noiseBurst(1.2, 400, 0.5, 0.5, 'lowpass', 0.2); break;
      case 'divine': [523, 659, 784, 1047].forEach((f, k) => this.tone(f, 2.6, 'sine', 0.05, 1, k * 0.09)); break;
      case 'flash': this.noiseBurst(1.4, 3000, 0.4, 0.12, 'highpass', 0.3); this.tone(1568, 1.8, 'sine', 0.05, 0.5); break;
      case 'wake': this.tone(330, 1.6, 'sine', 0.06, 1.5); this.tone(494, 1.6, 'sine', 0.04, 1.5, 0.3); break;
      case 'pickup': this.tone(880, 0.12, 'triangle', 0.08, 1.5); this.tone(1320, 0.18, 'triangle', 0.06, 1.2, 0.07); break;
      case 'roar': this.tone(80, 0.9, 'sawtooth', 0.3, 0.6); this.noiseBurst(0.9, 300, 0.5, 0.4, 'lowpass'); break;
      case 'levelup': [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.2, 1, i * 0.09)); break;
      case 'questAccept': [440, 660].forEach((f, i) => this.tone(f, 0.2, 'sine', 0.15, 1, i * 0.08)); break;
      case 'questDone': [523, 784, 1046].forEach((f, i) => this.tone(f, 0.35, 'triangle', 0.18, 1, i * 0.1)); break;
      case 'pickup': this.tone(880, 0.08, 'sine', 0.12, 1.5); this.tone(1320, 0.08, 'sine', 0.08, 1, 0.05); break;
      case 'coin': this.tone(1400, 0.08, 'square', 0.06, 1); this.tone(1900, 0.1, 'square', 0.05, 1, 0.05); break;
      case 'equip': this.noiseBurst(0.1, 2500, 2, 0.15); this.tone(400, 0.08, 'triangle', 0.08); break;
      case 'upgrade': [660, 880, 1320].forEach((f, i) => this.tone(f, 0.2, 'triangle', 0.15, 1, i * 0.07)); break;
      case 'fail': this.tone(300, 0.4, 'sawtooth', 0.12, 0.5); break;
      case 'error': this.tone(180, 0.12, 'square', 0.06); break;
      case 'click': this.tone(700, 0.04, 'square', 0.04); break;
      case 'open': this.tone(500, 0.08, 'sine', 0.08, 1.4); break;
      case 'potion': this.tone(400, 0.25, 'sine', 0.12, 2); break;
      case 'heal': [523, 659, 784].forEach((f, i) => this.tone(f, 0.4, 'sine', 0.1, 1, i * 0.06)); break;
      case 'shield': this.tone(300, 0.5, 'sine', 0.15, 2); break;
      case 'transform': this.tone(200, 0.3, 'sawtooth', 0.1, 4); this.noiseBurst(0.3, 3000, 1, 0.12, 'bandpass', 0.3); break;
      case 'blink': this.tone(1200, 0.2, 'sine', 0.12, 0.3); break;
      case 'summon': this.tone(100, 0.8, 'sawtooth', 0.15, 2); break;
      case 'portal': this.tone(200, 0.8, 'sine', 0.2, 3); this.tone(300, 0.8, 'triangle', 0.1, 3); break;
      case 'thunder': this.noiseBurst(2.2, 180, 0.5, 0.5, 'lowpass', 0.4); this.noiseBurst(0.5, 900, 0.6, 0.25, 'lowpass', 0.3, 0.05); break;
      case 'divine': [523, 659, 784, 1047].forEach((f, k) => this.tone(f, 2.6, 'sine', 0.05, 1, k * 0.09)); break;
      case 'flash': this.noiseBurst(1.4, 3000, 0.4, 0.12, 'highpass', 0.3); this.tone(1568, 1.8, 'sine', 0.05, 0.5); break;
      case 'wake': this.tone(330, 1.6, 'sine', 0.06, 1.5); this.tone(494, 1.6, 'sine', 0.04, 1.5, 0.3); break;
      case 'pickup': this.tone(880, 0.12, 'triangle', 0.08, 1.5); this.tone(1320, 0.18, 'triangle', 0.06, 1.2, 0.07); break;
      case 'roar': this.tone(110, 0.5, 'sawtooth', 0.18, 0.7); this.noiseBurst(0.45, 600, 0.8, 0.2, 'bandpass', 0.6); break;
      default: break;
    }
  }
  // ---- ambient soundscape: rain/wind beds + birds, crickets, tavern murmur, dungeon drips ----
  setAmbient(st) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const c = this.ctx;
    if (!this.amb) {
      this.amb = c.createGain(); this.amb.connect(this.out);
      const bed = (freq, type) => {
        const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true;
        const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq;
        const g = c.createGain(); g.gain.value = 0;
        s.connect(f); f.connect(g); g.connect(this.amb); s.start();
        return g;
      };
      this.rainBed = bed(2400, 'lowpass');
      this.windBed = bed(380, 'lowpass');
      this.crowdBed = bed(700, 'bandpass');
      this.ambT = 0;
    }
    this.amb.gain.value = (this.ambVol ?? 0.6) * 0.9;
    const t = c.currentTime;
    const rain = st.indoor || st.dungeon ? st.rain * 0.15 : st.rain;
    this.rainBed.gain.setTargetAtTime(Math.min(0.32, rain * 0.16), t, 0.8);
    this.windBed.gain.setTargetAtTime(st.indoor ? 0 : st.dungeon ? 0.1 : 0.05 + rain * 0.05, t, 1);
    this.crowdBed.gain.setTargetAtTime(st.tavern ? 0.06 : 0, t, 0.6);
    // sparse one-shot events (called every frame; throttled here)
    const now = performance.now();
    if (now - this.ambT < 400) return;
    this.ambT = now;
    const r = Math.random();
    if (st.tavern) {
      if (r < 0.08) this.tone(1800 + Math.random() * 800, 0.08, 'triangle', 0.03, 1, 0, this.amb);        // mugs clinking
      else if (r < 0.12) for (let k = 0; k < 4; k++) this.tone(260 + Math.random() * 80, 0.09, 'sawtooth', 0.012, 1.2, k * 0.11, this.amb); // laugh
    } else if (st.dungeon) {
      if (r < 0.07) this.tone(900 + Math.random() * 500, 0.25, 'sine', 0.05, 0.4, 0, this.amb);           // water drip
      else if (r < 0.09) this.tone(55, 2.5, 'sawtooth', 0.025, 0.8, 0, this.amb);                        // distant rumble
    } else if (!st.indoor && rain < 0.3) {
      if (st.night) { if (r < 0.25) for (let k = 0; k < 3; k++) this.tone(4200 + Math.random() * 300, 0.04, 'square', 0.006, 1, k * 0.07, this.amb); } // crickets
      else if (r < 0.1) { const f = 2400 + Math.random() * 1600; for (let k = 0; k < 2 + Math.floor(Math.random() * 3); k++) this.tone(f * (1 + k * 0.08), 0.09, 'sine', 0.025, 1.3, k * 0.12, this.amb); } // birds
    }
  }
  // gentle generative ambient pad
  // mood: default | home | divine | forest | city — the next chord picks the new set,
  // so scene changes cross-fade naturally through the long chord envelopes
  setMood(m) { this.mood = m; if (!this.musicOn) this.startMusic(); }
  startMusic() {
    if (!this.ctx || this.musicOn) return;
    this.musicOn = true;
    const SETS = {
      default: [[220, 277, 330], [196, 247, 294], [174, 220, 262], [196, 247, 330]],
      home: [[262, 330, 392], [220, 262, 330], [175, 220, 262], [196, 247, 294]],
      divine: [[392, 494, 587], [440, 554, 659], [349, 440, 523], [330, 415, 494]],
      forest: [[220, 262, 330], [196, 247, 294], [175, 208, 262], [165, 208, 247]],
      city: [[294, 370, 440], [247, 311, 370], [196, 247, 294], [220, 277, 330]],
    };
    let i = 0;
    const playChord = () => {
      if (!this.musicOn) return;
      const chords = SETS[this.mood] || SETS.default;
      const c = this.ctx, t = c.currentTime;
      for (const f of chords[i % chords.length]) {
        const o = c.createOscillator(), g = c.createGain();
        o.type = 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.06, t + 2); g.gain.linearRampToValueAtTime(0.0001, t + 7.5);
        o.connect(g); g.connect(this.music); o.start(t); o.stop(t + 8);
      }
      // sparse melody
      for (let k = 0; k < 3; k++) if (Math.random() < 0.6) this.tone(chords[i % chords.length][k] * 2 * (Math.random() < 0.5 ? 1 : 1.5), 1.2, 'triangle', 0.03, 1, 1 + k * 1.8, this.music);
      i++;
      this.musicTimer = setTimeout(playChord, 7000);
    };
    playChord();
  }
  stopMusic() { this.musicOn = false; clearTimeout(this.musicTimer); }
}
