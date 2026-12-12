// The music engine runs against a stub Web Audio API: checks it schedules notes without errors.
import test from 'node:test';
import assert from 'node:assert';

class Param { constructor() { this.value = 0; } setValueAtTime() {} exponentialRampToValueAtTime(v) { if (!(v > 0)) throw new Error('ramp to ' + v); } setTargetAtTime() {} cancelScheduledValues() {} }
class Node { constructor() { this.gain = new Param(); this.frequency = new Param(); this.detune = new Param(); } connect(n) { return n; } start() { ctx.started++; } stop() {} }
let ctx;
class StubCtx {
  constructor() { ctx = this; this.currentTime = 0; this.sampleRate = 8000; this.state = 'running'; this.started = 0; this.destination = new Node(); }
  createGain() { return new Node(); } createOscillator() { return new Node(); } createBiquadFilter() { return new Node(); }
  createConvolver() { return new Node(); } createBufferSource() { return new Node(); }
  createBuffer(ch, len) { return { getChannelData: () => new Float32Array(len) }; }
  resume() { return Promise.resolve(); } suspend() { return Promise.resolve(); }
}
globalThis.window = { AudioContext: StubCtx };

test('music schedules a full loop of notes and respects on/off', async () => {
  const { Music } = await import('../src/music.js');
  const m = new Music();
  m.set(true, 0.65); m.unlock();
  assert.ok(m.playing);
  // play through the whole 32-bar loop (about 91 seconds) twice
  for (let t = 0; t < 185; t += 0.09) { ctx.currentTime = t; m.schedule(); }
  assert.ok(ctx.started > 1500, 'notes started: ' + ctx.started);
  const before = ctx.started; m.setSleepy(true);
  for (let t = 185; t < 230; t += 0.09) { ctx.currentTime = t; m.schedule(); }
  assert.ok(ctx.started - before < (before / 185) * 45, 'fewer notes while the pet sleeps');
  m.set(false); assert.ok(!m.playing);
  m.set(true); assert.ok(m.playing);
  m.stop();
});
