// Tiny synthesized sound effects (no sound files needed).
let ctx = null, enabled = true;
export function setSound(on) { enabled = on; }
function ac() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}
function tone(freq, dur, type = 'sine', vol = 0.12, delay = 0, slide = 0) {
  const c = ac(); if (!c) return;
  const t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + 0.05);
}
const SFX = {
  click: () => tone(660, 0.08, 'triangle', 0.08),
  eat: () => { for (let i = 0; i < 4; i++) tone(220 + (i % 2) * 60, 0.09, 'square', 0.05, i * 0.18); },
  play: () => { tone(300, 0.25, 'sine', 0.12, 0, 500); tone(400, 0.25, 'sine', 0.1, 0.45, 500); },
  bath: () => { for (let i = 0; i < 6; i++) tone(500 + Math.random() * 600, 0.08, 'sine', 0.06, i * 0.12, 300); },
  train: () => { tone(180, 0.15, 'sawtooth', 0.05, 0, 200); tone(180, 0.15, 'sawtooth', 0.05, 0.35, 200); tone(180, 0.15, 'sawtooth', 0.05, 0.7, 200); },
  sleep: () => [523, 440, 392, 330].forEach((f, i) => tone(f, 0.35, 'sine', 0.07, i * 0.3)),
  coin: () => { tone(988, 0.08, 'square', 0.05); tone(1319, 0.2, 'square', 0.05, 0.08); },
  level: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.1, i * 0.11)),
  win: () => [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, 'triangle', 0.1, i * 0.12)),
  lose: () => [392, 349, 311, 262].forEach((f, i) => tone(f, 0.3, 'triangle', 0.08, i * 0.18)),
  error: () => tone(200, 0.18, 'square', 0.05, 0, -60),
  pat: () => tone(880, 0.12, 'sine', 0.08, 0, 300),
  hit: () => tone(140, 0.12, 'square', 0.06, 0, -60),
  evolve: () => [262, 330, 392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.3, 'triangle', 0.08, i * 0.09)),
};
export function sfx(name) { if (enabled && SFX[name]) try { SFX[name](); } catch { /* audio blocked */ } }
