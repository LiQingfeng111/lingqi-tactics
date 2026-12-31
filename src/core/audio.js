// WebAudio 合成音效：零外部音频资源，首次用户交互后解锁 AudioContext
import { state, save } from './state.js';

class AudioFX {
  constructor() { this.ctx = null; this.last = new Map(); }
  get enabled() { return state().settings?.sfx !== false; }
  toggle() {
    const s = state();
    s.settings.sfx = s.settings.sfx === false;
    save();
    if (s.settings.sfx) this.play('click');
    return s.settings.sfx;
  }
  ctxOf() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }
  // 防止同帧大量事件叠音爆音
  throttle(name, ms = 45) {
    const now = performance.now();
    if (now - (this.last.get(name) || 0) < ms) return true;
    this.last.set(name, now);
    return false;
  }
  tone(freq, dur, type = 'sine', vol = 0.08, delay = 0, endFreq = null) {
    const ctx = this.ctxOf();
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.015, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  }
  noise(dur = 0.12, vol = 0.06, filterFreq = 1400, delay = 0) {
    const ctx = this.ctxOf();
    if (!ctx) return;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = filterFreq;
    const g = ctx.createGain(); g.gain.value = vol;
    src.connect(f).connect(g).connect(ctx.destination);
    src.start(ctx.currentTime + delay);
  }
  play(name, opt = {}) {
    if (!this.enabled || this.throttle(name, opt.throttle ?? 40)) return;
    switch (name) {
      case 'click':
        this.tone(660, 0.05, 'triangle', 0.045, 0, 880);
        break;
      case 'move':
        this.noise(0.07, 0.03, 700);
        break;
      case 'skill':
        this.noise(0.16, 0.045, 1800);
        this.tone(420, 0.18, 'triangle', 0.05, 0, 780);
        break;
      case 'ult':
        this.tone(180, 0.42, 'sawtooth', 0.05, 0, 620);
        this.tone(520, 0.36, 'sine', 0.06, 0.1, 1040);
        this.noise(0.3, 0.045, 2400, 0.05);
        break;
      case 'hit': {
        const el = opt.element || '火';
        const f = { 风: 2200, 林: 1100, 火: 1600, 山: 520, 光: 2800, 暗: 380 }[el] || 1400;
        this.noise(0.13, 0.075, f);
        this.tone(150, 0.12, 'sine', 0.075, 0, 65);
        if (el === '光') this.tone(980, 0.22, 'sine', 0.035, 0.02);
        if (el === '暗') this.tone(110, 0.28, 'triangle', 0.05, 0.02, 70);
        break;
      }
      case 'crit':
        this.noise(0.16, 0.09, 2100);
        this.tone(180, 0.14, 'sawtooth', 0.07, 0, 70);
        this.tone(880, 0.25, 'triangle', 0.05, 0.03, 1320);
        break;
      case 'heal':
        [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.22, 'sine', 0.04, i * 0.055));
        break;
      case 'shield':
        this.tone(330, 0.3, 'triangle', 0.045, 0, 495);
        this.tone(660, 0.25, 'sine', 0.03, 0.05);
        break;
      case 'death':
        this.tone(320, 0.42, 'sawtooth', 0.045, 0, 80);
        this.noise(0.22, 0.04, 600, 0.06);
        break;
      case 'win':
        [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.28, 'triangle', 0.055, i * 0.09));
        break;
      case 'lose':
        [392, 349, 294, 220].forEach((f, i) => this.tone(f, 0.32, 'sine', 0.05, i * 0.11));
        break;
      case 'pull':
        [440, 554, 659, 880].forEach((f, i) => this.tone(f, 0.2, 'sine', 0.045, i * 0.05));
        break;
      case 'ssr':
        [523, 659, 784, 1046, 1318, 1568].forEach((f, i) => this.tone(f, 0.42, 'triangle', 0.06, i * 0.075));
        this.noise(0.35, 0.035, 3200, 0.1);
        break;
      case 'reward':
        [659, 880, 1175].forEach((f, i) => this.tone(f, 0.18, 'sine', 0.045, i * 0.06));
        break;
    }
  }
}

export const audio = new AudioFX();
