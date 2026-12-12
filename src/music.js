// Gentle background music, composed for this game and played with the Web Audio API (no music files).
// A 32-bar loop in C major at 84 BPM: soft pad, bass, a plucked arpeggio, a music-box melody and a light shaker.
// While the pet sleeps the band drops to pad, bass and melody, quieter.

const BPM = 84, EIGHTH = 60 / BPM / 2;
const N = { C2: 36, D2: 38, E2: 40, F2: 41, G2: 43, A2: 45 };
// chords: root for the bass, and the notes of the pad
const CH = {
  C: [N.C2, [60, 64, 67]], Am: [N.A2, [57, 60, 64]], F: [N.F2, [57, 60, 65]], G: [N.G2, [55, 59, 62]],
  Em: [N.E2, [55, 59, 64]], Dm: [N.D2, [57, 62, 65]],
};
// melody: [midi or 0 for a rest, length in eighths], 8 eighths per bar
const A = {
  chords: ['C', 'Am', 'F', 'G', 'C', 'Em', 'F', 'G'],
  mel: [
    [[76, 2], [79, 1], [76, 1], [74, 2], [72, 2]],
    [[72, 2], [76, 2], [69, 3], [0, 1]],
    [[69, 1], [72, 1], [77, 2], [76, 2], [72, 2]],
    [[74, 3], [71, 1], [67, 4]],
    [[76, 1], [77, 1], [79, 2], [84, 2], [79, 2]],
    [[83, 2], [79, 1], [76, 1], [79, 4]],
    [[81, 2], [79, 1], [77, 1], [76, 2], [72, 2]],
    [[74, 4], [0, 2], [67, 1], [71, 1]],
  ],
};
const B = {
  chords: ['F', 'G', 'Em', 'Am', 'Dm', 'G', 'C', 'C'],
  mel: [
    [[72, 2], [77, 2], [81, 3], [79, 1]],
    [[77, 2], [74, 2], [71, 4]],
    [[79, 2], [76, 1], [79, 1], [83, 4]],
    [[81, 2], [76, 2], [72, 4]],
    [[74, 1], [77, 1], [81, 2], [79, 2], [77, 2]],
    [[76, 2], [74, 2], [71, 2], [74, 2]],
    [[72, 4], [76, 2], [79, 2]],
    [[72, 6], [0, 2]],
  ],
};
// the loop: A, B, A again on a softer bell an octave down, B
const SONG = [[A, 0], [B, 0], [A, -12], [B, 0]];
const BARS = SONG.length * 8;

const hz = m => 440 * Math.pow(2, (m - 69) / 12);

export class Music {
  constructor() {
    this.ctx = null; this.on = true; this.vol = 0.65; this.sleepy = false;
    this.step = 0; this.next = 0; this.timer = null; this.started = false;
  }
  // Settings from the save: on/off and volume 0..1.
  set(on, vol) {
    this.on = !!on; if (vol != null) this.vol = vol;
    if (!this.on) this.stop(); else if (this.started) this.play();
    this.applyVol();
  }
  setSleepy(v) { if (this.sleepy === v) return; this.sleepy = v; this.applyVol(); }
  // Browsers only allow sound after the first tap or key press.
  unlock() { this.started = true; if (this.on) this.play(); }
  pause() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {}); }
  resume() { if (this.on && this.started && this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); }
  play() {
    if (!this.setup()) return;
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    if (this.timer) return;
    this.master.gain.cancelScheduledValues(this.ctx.currentTime);
    this.master.gain.setValueAtTime(0.0001, this.ctx.currentTime);
    this.applyVol(2.5);
    this.next = this.ctx.currentTime + 0.15;
    this.timer = setInterval(() => this.schedule(), 90);
    this.schedule();
  }
  stop() {
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    if (this.ctx && this.master) { const t = this.ctx.currentTime; this.master.gain.cancelScheduledValues(t); this.master.gain.setTargetAtTime(0.0001, t, 0.15); }
  }
  get playing() { return !!this.timer; }
  applyVol(fade = 0.6) {
    if (!this.ctx || !this.master) return;
    const v = this.on ? 0.22 * this.vol * (this.sleepy ? 0.55 : 1) : 0.0001;
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setTargetAtTime(Math.max(0.0001, v), t, fade / 3);
  }
  setup() {
    if (this.ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
      const c = this.ctx = new AC();
      this.master = c.createGain(); this.master.gain.value = 0.0001; this.master.connect(c.destination);
      // a warm low-pass over everything, and a soft room echo
      this.tone = c.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.frequency.value = 5200; this.tone.connect(this.master);
      this.dry = c.createGain(); this.dry.gain.value = 0.8; this.dry.connect(this.tone);
      const len = Math.floor(c.sampleRate * 2.2), ir = c.createBuffer(2, len, c.sampleRate);
      for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
      this.rev = c.createConvolver(); this.rev.buffer = ir;
      this.wet = c.createGain(); this.wet.gain.value = 0.32; this.rev.connect(this.wet); this.wet.connect(this.tone);
      this.bus = c.createGain(); this.bus.connect(this.dry); this.bus.connect(this.rev);
      // a short noise sample for the shaker
      const nb = c.createBuffer(1, Math.floor(c.sampleRate * 0.08), c.sampleRate), nd = nb.getChannelData(0);
      for (let i = 0; i < nd.length; i++) nd[i] = (Math.random() * 2 - 1) * (1 - i / nd.length);
      this.noise = nb;
      return true;
    } catch { this.ctx = null; return false; }
  }
  schedule() {
    const c = this.ctx; if (!c) return;
    while (this.next < c.currentTime + 0.35) { this.playStep(this.step, this.next); this.step = (this.step + 1) % (BARS * 8); this.next += EIGHTH; }
  }
  playStep(step, t) {
    const bar = Math.floor(step / 8), e = step % 8, [part, shift] = SONG[Math.floor(bar / 8)], b = bar % 8;
    const [root, pad] = CH[part.chords[b]], sleepy = this.sleepy;
    if (e === 0) for (const m of pad) this.pad(hz(m - 12), t, EIGHTH * 8);
    if (e === 0 || e === 4 || (e === 7 && !sleepy)) this.bass(hz(root), t, e === 7 ? 0.25 : 0.7);
    if (!sleepy) {
      const arp = [pad[0], pad[1], pad[2], pad[1] + 12, pad[2], pad[1], pad[0] + 12, pad[2]];
      if (bar % 2 === 1 || shift) this.pluck(hz(arp[e]), t, 0.035);
      if (e % 2 === 1) this.shaker(t, e === 3 || e === 7 ? 0.05 : 0.03);
      if (e === 0) this.kick(t);
    }
    // melody note starting on this eighth
    let at = 0;
    for (const [m, len] of part.mel[b]) {
      if (at === e && m) this.bell(hz(m + shift), t, EIGHTH * len, shift ? 0.07 : 0.1);
      at += len;
    }
  }
  env(g, t, a, peak, dur) {
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }
  osc(type, f, t, dur, peak, a, out = this.bus, detune = 0) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = f; o.detune.value = detune;
    this.env(g, t, a, peak, dur); o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.05);
  }
  pad(f, t, dur) {
    const c = this.ctx, lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.connect(this.bus);
    this.osc('triangle', f, t, dur + 0.4, 0.05, 0.6, lp, -6);
    this.osc('sine', f, t, dur + 0.4, 0.05, 0.6, lp, 6);
  }
  bass(f, t, dur) { this.osc('sine', f, t, dur, 0.22, 0.02); this.osc('triangle', f * 2, t, dur * 0.6, 0.03, 0.02); }
  pluck(f, t, peak) { this.osc('triangle', f, t, 0.45, peak, 0.005); }
  bell(f, t, dur, peak) {
    const d = Math.max(0.6, dur + 0.5);
    this.osc('sine', f, t, d, peak, 0.008);
    this.osc('sine', f * 2, t, d * 0.5, peak * 0.3, 0.005);
    this.osc('sine', f * 3.01, t, d * 0.25, peak * 0.12, 0.003);
  }
  shaker(t, peak) {
    const c = this.ctx, s = c.createBufferSource(), hp = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; hp.type = 'highpass'; hp.frequency.value = 6000;
    this.env(g, t, 0.004, peak, 0.07); s.connect(hp).connect(g).connect(this.dry); s.start(t);
  }
  kick(t) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.18);
    this.env(g, t, 0.005, 0.18, 0.25); o.connect(g).connect(this.dry); o.start(t); o.stop(t + 0.3);
  }
}
