// The ski mode's long run, as numbers only (no 3D): where the run goes, how high the snow is at any point,
// the gates, stars, jumps and obstacles on it, and the skier's physics and scoring. skimode.js draws it.
//
// A point on the run is given as (s, u): s metres down the run from the start, u metres to the right of its middle.
export const L = 1500;          // the whole run, start to the end of the run-out
export const FINISH = L - 90;   // the finish line
export const HALF = 9;          // the groomed part, either side of the middle
export const WALL = 13.5;       // the safety nets; she can't get past them
export const SIDE = 46;         // how far the snow field reaches either side
export const G = 9.8;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export function rng(seed) {
  return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

// ---------- the line of the run ----------
// the direction the run heads (0 = toward -z), a slow swing with a quicker one on top; straight at the start
const theta = s => ss(0, 90, s) * (0.62 * Math.sin(s / 165) + 0.36 * Math.sin(s / 64 + 0.7) - 0.36 * Math.sin(0.7));
// how steep it is: gentle at the start, steeper and gentler stretches, flat after the finish
function slope(s) {
  const run = 0.175 + 0.06 * Math.sin(s / 105 + 1) + 0.035 * Math.sin(s / 36);
  return 0.03 + (run - 0.03) * ss(10, 40, s) - (run + 0.01) * ss(FINISH - 30, FINISH + 20, s);
}
// sampled every metre: where the middle is, its height, the heading and how much the snow tilts into the bends
const N = L + 1;
export const PX = new Float32Array(N), PZ = new Float32Array(N), PY = new Float32Array(N), TH = new Float32Array(N), BANK = new Float32Array(N);
{
  let x = 0, z = 0, y = 0;
  for (let i = 0; i < N; i++) {
    const t = theta(i); PX[i] = x; PZ[i] = z; PY[i] = y; TH[i] = t;
    x += Math.sin(t); z -= Math.cos(t); y -= slope(i);
  }
  // turning right (heading growing) tips the snow up on the left, like a banked road
  for (let i = 0; i < N; i++) { const k = (theta(i + 1) - theta(i - 1)) / 2; BANK[i] = clamp(k * 32, -0.2, 0.2); }
}

// ---------- jumps and bumps ----------
export const JUMPS = [235, 470, 715, 960, 1205].map(s0 => ({ s0, len: 7, h: 1.55, w: 6 }));
const MOGULS = { s0: 1060, s1: 1130 };
function kick(s, u) {
  for (const j of JUMPS) {
    if (s < j.s0 || s > j.s0 + j.len) continue;
    const au = Math.abs(u); if (au > j.w) return 0;
    return j.h * Math.pow((s - j.s0) / j.len, 1.6) * (1 - ss(j.w - 1.6, j.w, au));
  }
  return 0;
}
// how high the snow rises toward and past the nets, and up the valley sides
function wall(u) {
  const a = Math.abs(u), e = Math.min(a, WALL) - HALF;
  let h = e > 0 ? e * e * 0.09 : 0;
  if (a > WALL) h += (a - WALL) * 0.35 + Math.max(0, a - 24) * 0.28;
  return h;
}
export function groundAt(s, u) {
  // before the start and past the end the snow carries straight on (the scenery reaches a little beyond the run)
  if (s < 0) return groundAt(0, u) - s * 0.03;
  if (s > L - 1e-4) return groundAt(L - 1e-4, u);
  const sc = clamp(s, 0, L - 1e-4), i = Math.floor(sc), f = sc - i, j = Math.min(N - 1, i + 1);
  const y = PY[i] + (PY[j] - PY[i]) * f, b = BANK[i] + (BANK[j] - BANK[i]) * f;
  let h = y - b * clamp(u, -WALL, WALL) + wall(u) + kick(s, u);
  if (s > MOGULS.s0 && s < MOGULS.s1 && Math.abs(u) < HALF) h += 0.22 * Math.sin(s * 0.85) * Math.sin(u * 0.95) * ss(MOGULS.s0, MOGULS.s0 + 8, s) * (1 - ss(MOGULS.s1 - 8, MOGULS.s1, s));
  return h;
}
// the course point (s, u) in the ski scene: x and z (height from groundAt); heading th (0 = toward -z)
export function placeAt(s, u, out = {}) {
  if (s < 0 || s > L - 1e-4) {
    const e = s < 0 ? 0 : L - 1e-4, d = s - e; placeAt(e, u, out);
    out.x += Math.sin(out.th) * d; out.z -= Math.cos(out.th) * d; return out;
  }
  const sc = clamp(s, 0, L - 1e-4), i = Math.floor(sc), f = sc - i, j = Math.min(N - 1, i + 1);
  const th = TH[i] + (TH[j] - TH[i]) * f, x = PX[i] + (PX[j] - PX[i]) * f, z = PZ[i] + (PZ[j] - PZ[i]) * f;
  out.x = x + Math.cos(th) * u; out.z = z + Math.sin(th) * u; out.th = th;
  return out;
}

// ---------- gates, stars, obstacles ----------
const nearJump = (s, before, after) => JUMPS.some(j => s > j.s0 - before && s < j.s0 + j.len + after);
export const GATES = (() => {
  const r = rng(7), list = []; let side = 1;
  for (let s = 45; s < FINISH - 25; s += 34 + r() * 10) {
    if (nearJump(s, 28, 32) || (s > MOGULS.s0 - 6 && s < MOGULS.s1 + 6)) continue;
    list.push({ s, u: side * (2 + r() * 2.6), w: 3.8 }); side = -side;
  }
  return list;
})();
export const STARS = (() => {
  const r = rng(11), list = [];
  for (let s = 28; s < FINISH - 10; s += 48 + r() * 18) {
    if (nearJump(s, 14, 18)) continue;
    const u0 = (r() - 0.5) * 10, du = (r() - 0.5) * 1.4;
    for (let k = 0; k < 5; k++) {
      const ss_ = s + k * 3, uu = clamp(u0 + du * k, -HALF + 1, HALF - 1);
      if (GATES.some(g => Math.abs(g.s - ss_) < 2.5)) continue;
      list.push({ s: ss_, u: uu, y: groundAt(ss_, uu) + 0.9 });
    }
  }
  // an arch of stars over each landing, to catch in the air
  for (const j of JUMPS) for (let k = 0; k < 5; k++) { const s = j.s0 + j.len + 2.5 + k * 2.4; list.push({ s, u: 0, y: groundAt(s, 0) + 1.5 + Math.sin((k + 0.5) / 5 * Math.PI) * 1.3 }); }
  return list.sort((a, b) => a.s - b.s);
})();
export const ROCKS = (() => {
  const r = rng(23), list = [];
  for (let s = 90; s < FINISH - 40; s += 38 + r() * 30) {
    if (nearJump(s, 22, 26) || GATES.some(g => Math.abs(g.s - s) < 6)) continue;
    list.push({ s, u: (r() - 0.5) * 13, r: 0.85, kind: list.length % 3 === 1 ? 'snowman' : 'rock', rot: r() * 6.28 });
  }
  return list;
})();

// ---------- points ----------
export const PTS = { gate: 100, combo: 25, star: 10, airPer: 100, spin: 300, timePar: 200, timeK: 15 };
export const timeBonus = t => Math.max(0, Math.round((PTS.timePar - t) * PTS.timeK));
export function medal(total) { return total >= 9000 ? 'gold' : total >= 6500 ? 'silver' : total >= 3500 ? 'bronze' : null; }

// ---------- the skier ----------
// input each frame: x -1..1 (left/right), y -1..1 (forward = crouch and go faster, back = brake), jump (true on the press)
export class SkiRun {
  constructor() { this.reset(); }
  reset() {
    Object.assign(this, {
      s: 4, u: 0, a: 0, v: 0, vy: 0, air: false, airT: 0, spin: 0, lean: 0, time: 0,
      started: false, done: false, stopped: false, score: 0, combo: 0, gates: 0, gateI: 0,
      stars: 0, starI: 0, got: new Uint8Array(STARS.length), hits: 0, falls: 0, tricks: 0, bestAir: 0, hitT: 0, result: null,
    });
    this.y = groundAt(this.s, this.u);
  }
  add(pts) { this.score += pts; return pts; }
  // one step; returns what happened, for the 3D and the score display
  step(dt, inp, ev = []) {
    if (!this.started || this.stopped) return ev;
    if (!this.done) this.time += dt;
    this.hitT = Math.max(0, this.hitT - dt);
    const ix = clamp(inp.x || 0, -1, 1), iy = clamp(inp.y || 0, -1, 1);
    let da = 0;
    if (!this.air) {
      // steering; let go and the skis slowly come back to pointing down the run
      da = ix * (1.5 + 0.7 * (1 - Math.min(1, this.v / 20))) * dt;
      if (Math.abs(ix) < 0.1) da -= this.a * 0.9 * dt;
      // near the nets the snow rises and turns her back in
      const au = Math.abs(this.u); if (au > HALF) da -= Math.sign(this.u) * ((au - HALF) / (WALL - HALF)) * 2.4 * dt;
      if (this.done) da -= this.a * 2 * dt;
      this.a = clamp(this.a + da, -1.3, 1.3);
    }
    this.lean += (clamp(this.air ? ix * 0.4 : ix * 1.2, -1, 1) - this.lean) * Math.min(1, dt * 6);
    const ca = Math.cos(this.a), sa = Math.sin(this.a);
    if (!this.air) {
      const gs = groundAt(this.s + 0.5, this.u) - groundAt(this.s - 0.5, this.u);
      const gu = (groundAt(this.s, this.u + 0.3) - groundAt(this.s, this.u - 0.3)) / 0.6;
      const down = -(gs * ca + gu * sa);
      const tuck = iy > 0.3 && !this.done, brake = iy < -0.3 || this.done;
      let acc = G * down * 0.72 - 0.22 - (tuck ? 0.003 : 0.0058) * this.v * this.v - Math.abs(da / dt) * this.v * 0.035;
      if (tuck) acc += 0.5 * iy;
      if (brake) acc -= this.done ? 6 : 4.5 * -iy;
      if (this.time < 3 && this.v < 6) acc += 3; // pushing off at the start
      this.v = clamp(this.v + acc * dt, 0, 24);
    }
    // move along the run
    let ns = this.s + this.v * ca * dt, nu = this.u + this.v * sa * dt;
    if (Math.abs(nu) > WALL) { nu = Math.sign(nu) * WALL; this.a = -this.a * 0.4; this.v *= 0.8; ev.push({ type: 'net' }); }
    // the rocks and the snowmen
    if (this.hitT <= 0) for (const o of ROCKS) {
      if (Math.abs(o.s - ns) > 2) continue;
      if (Math.hypot(o.s - ns, o.u - nu) < o.r + 0.35 && (!this.air || this.y - groundAt(ns, nu) < 1.1)) {
        this.v *= 0.35; this.a = clamp(this.a + (nu > o.u ? 0.7 : -0.7), -1.3, 1.3); this.combo = 0; this.hits++; this.hitT = 1;
        ns = this.s; nu = this.u; ev.push({ type: 'hit', kind: o.kind }); break;
      }
    }
    this.s = Math.min(L - 1, ns); this.u = nu;
    // up and down: on the snow, or flying
    const gN = groundAt(this.s, this.u);
    if (this.air) {
      this.vy -= G * dt; this.y += this.vy * dt; this.airT += dt;
      if (Math.abs(ix) > 0.2) this.spin += ix * 6.6 * dt;
      if (this.y <= gN) this.land(gN, ev);
    } else if (inp.jump && this.v > 1 && !this.done) {
      this.air = true; this.vy = 4.3; this.y = gN + 0.02; this.airT = 0; this.spin = 0; ev.push({ type: 'jump' });
    } else {
      const pred = this.y + this.vy * dt - 0.5 * G * dt * dt;
      if (this.v > 4 && pred > gN + 0.05 && this.vy > 0.5) { this.air = true; this.y = pred; this.vy -= G * dt; this.airT = 0; this.spin = 0; }
      else { this.vy = clamp((gN - this.y) / Math.max(dt, 1e-3), -15, 9); this.y = gN; }
    }
    // gates: through between the two poles, or past them
    while (this.gateI < GATES.length && this.s >= GATES[this.gateI].s) {
      const g = GATES[this.gateI++];
      if (Math.abs(this.u - g.u) < g.w / 2) { this.combo++; this.gates++; ev.push({ type: 'gate', i: this.gateI - 1, combo: this.combo, pts: this.add(PTS.gate + PTS.combo * Math.min(this.combo - 1, 8)) }); }
      else { this.combo = 0; ev.push({ type: 'miss', i: this.gateI - 1 }); }
    }
    // stars within reach
    while (this.starI < STARS.length && STARS[this.starI].s < this.s - 3) this.starI++;
    for (let i = this.starI; i < STARS.length && STARS[i].s < this.s + 2; i++) {
      const st = STARS[i]; if (this.got[i]) continue;
      if (Math.abs(st.s - this.s) < 1.3 && Math.abs(st.u - this.u) < 1.3 && Math.abs(this.y + 0.8 - st.y) < 1.4) { this.got[i] = 1; this.stars++; ev.push({ type: 'star', i, pts: this.add(PTS.star) }); }
    }
    // the finish, then sliding to a stop
    if (!this.done && this.s >= FINISH) {
      this.done = true; const bonus = timeBonus(this.time);
      this.result = { time: this.time, score: this.score, bonus, total: this.score + bonus, gates: this.gates, gatesAll: GATES.length, stars: this.stars, starsAll: STARS.length, tricks: this.tricks, hits: this.hits, falls: this.falls, bestAir: this.bestAir };
      this.result.medal = medal(this.result.total);
      ev.push({ type: 'finish', result: this.result });
    }
    if (this.done && !this.air && this.v < 0.15 && !this.stopped) { this.stopped = true; this.v = 0; ev.push({ type: 'stopped', result: this.result }); }
    return ev;
  }
  // back on the snow: points for the time in the air and for whole turns, a fall for a landing turned sideways
  land(gN, ev) {
    this.y = gN; this.air = false; this.vy = 0;
    const turns = Math.abs(this.spin), n = Math.round(turns / (Math.PI * 2)), err = Math.abs(turns - n * Math.PI * 2);
    if (this.airT > 0.55) { this.bestAir = Math.max(this.bestAir, this.airT); ev.push({ type: 'air', t: this.airT, pts: this.add(Math.round(this.airT * 10) * PTS.airPer / 10) }); }
    if (turns > 1.2) {
      if (n >= 1 && err < 1.0) { this.tricks++; ev.push({ type: 'spin', n, pts: this.add(PTS.spin * n * n) }); }
      else { this.v *= 0.3; this.combo = 0; this.falls++; ev.push({ type: 'fall' }); }
    }
    this.spin = 0; this.airT = 0;
  }
}
