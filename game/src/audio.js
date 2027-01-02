// Synthesized rink sounds with WebAudio: stone rumble, clacks, sweeping.
// No audio files, so the game stays fully offline.

export class RinkAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.rumbleGain = null;
    this.sweepGain = null;
  }

  unlock() {
    if (this.ctx) { this.ctx.resume(); return; }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    this.ctx = new Ctx();
    this.rumbleGain = this.noiseLoop(240, 'lowpass');
    this.sweepGain = this.noiseLoop(1800, 'bandpass');
  }

  noiseLoop(frequency, type) {
    const ctx = this.ctx;
    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer; source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type; filter.frequency.value = frequency;
    const gain = ctx.createGain(); gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start();
    return gain;
  }

  setRumble(level) { this.setGain(this.rumbleGain, level * 0.16); }
  setSweep(on) { this.setGain(this.sweepGain, on ? 0.05 : 0); }

  setGain(node, value) {
    if (!node || !this.ctx) return;
    node.gain.setTargetAtTime(this.muted ? 0 : value, this.ctx.currentTime, 0.06);
  }

  clack(strength) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1900 + strength * 6, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(700, ctx.currentTime + 0.07);
    gain.gain.setValueAtTime(Math.min(0.35, 0.06 + strength / 500), ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.09);
    osc.connect(gain).connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + 0.1);
  }

  chime(good) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    [good ? 659 : 392, good ? 988 : 523].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const at = ctx.currentTime + i * 0.14;
      osc.type = 'sine'; osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.12, at);
      gain.gain.exponentialRampToValueAtTime(0.001, at + 0.4);
      osc.connect(gain).connect(ctx.destination);
      osc.start(at); osc.stop(at + 0.45);
    });
  }

  // Crowd swell for a big end or a take-out: filtered noise that rises
  // and falls like a gallery gasping, then applauding.
  cheer(big = false) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource(); source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = 900; filter.Q.value = 0.6;
    const gain = ctx.createGain();
    const t = ctx.currentTime;
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.exponentialRampToValueAtTime(big ? 0.22 : 0.12, t + 0.25);
    gain.gain.exponentialRampToValueAtTime(0.001, t + (big ? 2.0 : 1.2));
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start(); source.stop(t + 2.1);
  }

  // Achievement unlocked: a bright three-note badge ding.
  fanfare() {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    [784, 988, 1319].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const at = ctx.currentTime + i * 0.11;
      osc.type = 'triangle'; osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.14, at);
      gain.gain.exponentialRampToValueAtTime(0.001, at + 0.5);
      osc.connect(gain).connect(ctx.destination);
      osc.start(at); osc.stop(at + 0.55);
    });
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) { this.setRumble(0); this.setSweep(false); }
    return this.muted;
  }
}
