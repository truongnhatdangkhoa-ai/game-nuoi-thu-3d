// Track paths for the roller coaster and the water slide, drawn like a turtle:
// it walks forward step by step, turning, climbing, looping and rolling as told.
// Each sample has a position and an "up" direction; the tangent comes from the samples.
import * as THREE from 'three';

const Y = new THREE.Vector3(0, 1, 0);
export class Turtle {
  constructor(pos, fwd, ds = 0.25) {
    this.p = pos.clone(); this.f = fwd.clone().normalize(); this.u = Y.clone(); this.ds = ds;
    this.roll = 0; this.pts = []; this.ups = []; this.marks = []; this.push();
  }
  mark(name) { this.marks.push([name, this.pts.length - 1]); return this; }
  push() {
    const up = this.u.clone().applyAxisAngle(this.f, this.roll);
    this.pts.push(this.p.clone()); this.ups.push(up);
  }
  side() { return new THREE.Vector3().crossVectors(this.f, this.u).normalize(); }
  // straight ahead, with a smooth climb or drop of dh and an optional bank angle at the middle
  run(len, dh = 0, bank = 0) {
    const n = Math.max(1, Math.round(len / this.ds)), y0 = this.p.y;
    const flat = new THREE.Vector3(this.f.x, 0, this.f.z).normalize();
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      this.p.addScaledVector(flat, len / n); this.p.y = y0 + dh * (1 - Math.cos(Math.PI * t)) / 2;
      this.roll = bank * Math.sin(Math.PI * t); this.push();
    }
    this.f.copy(flat); this.u.copy(Y); this.roll = 0;
    return this;
  }
  // a flat curve of `angle` radians (positive = left) on radius r, climbing dh, leaning into the turn
  turn(angle, r, dh = 0, bank = 0.6) {
    const len = Math.abs(angle) * r, n = Math.max(2, Math.round(len / this.ds)), y0 = this.p.y;
    const flat = new THREE.Vector3(this.f.x, 0, this.f.z).normalize();
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      flat.applyAxisAngle(Y, angle / n);
      this.p.addScaledVector(flat, len / n); this.p.y = y0 + dh * t;
      this.f.copy(flat);
      this.roll = -Math.sign(angle) * bank * Math.min(1, Math.sin(Math.PI * t) * 2.5); this.push();
    }
    this.u.copy(Y); this.roll = 0;
    return this;
  }
  // a vertical loop of radius r that drifts sideways by `drift` so the way out passes beside the way in
  loop(r, drift = 1.6) {
    const flat = new THREE.Vector3(this.f.x, 0, this.f.z).normalize(), sd = new THREE.Vector3().crossVectors(flat, Y).normalize();
    const c = this.p.clone().addScaledVector(Y, r), n = Math.round(Math.PI * 2 * r / this.ds), start = this.p.clone();
    for (let i = 1; i <= n; i++) {
      const a = (i / n) * Math.PI * 2, d = drift * (1 - Math.cos(Math.PI * i / n)) / 2;
      this.p.copy(c).addScaledVector(flat, Math.sin(a) * r).addScaledVector(Y, -Math.cos(a) * r).addScaledVector(sd, d);
      // up points at the middle of the loop
      this.u.set(0, 0, 0).addScaledVector(flat, -Math.sin(a)).addScaledVector(Y, Math.cos(a)).normalize();
      this.f.copy(flat).multiplyScalar(Math.cos(a)).addScaledVector(Y, Math.sin(a)).normalize();
      this.roll = 0; this.push();
    }
    this.f.copy(flat); this.u.copy(Y); this.p.y = start.y;
    return this;
  }
  // a straight stretch where the track twists round its middle `turns` times
  twist(len, turns, dh = 0) {
    const n = Math.max(2, Math.round(len / this.ds)), y0 = this.p.y;
    const flat = new THREE.Vector3(this.f.x, 0, this.f.z).normalize();
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      this.p.addScaledVector(flat, len / n); this.p.y = y0 + dh * (1 - Math.cos(Math.PI * t)) / 2;
      this.f.copy(flat); this.u.copy(Y); this.roll = Math.PI * 2 * turns * (t * t * (3 - 2 * t)); this.push();
    }
    this.roll = 0;
    return this;
  }
  // a corkscrew: the track itself winds round a line, `turns` times over len
  corkscrew(len, turns, r = 1.6) {
    const n = Math.max(2, Math.round(Math.hypot(len, turns * Math.PI * 2 * r) / this.ds));
    const flat = new THREE.Vector3(this.f.x, 0, this.f.z).normalize(), sd = new THREE.Vector3().crossVectors(flat, Y).normalize();
    const axis = this.p.clone().addScaledVector(Y, r);
    for (let i = 1; i <= n; i++) {
      const t = i / n, a = Math.PI * 2 * turns * t;
      this.p.copy(axis).addScaledVector(flat, len * t).addScaledVector(Y, -Math.cos(a) * r).addScaledVector(sd, Math.sin(a) * r);
      // up points at the line it winds round
      this.u.set(0, 0, 0).addScaledVector(Y, Math.cos(a)).addScaledVector(sd, -Math.sin(a)).normalize();
      this.f.copy(flat); this.roll = 0; this.push();
    }
    this.u.copy(Y); this.f.copy(flat);
    return this;
  }
  // a helix: `turns` full circles of radius r, climbing dh (negative = down), leaning inward
  helix(turns, r, dh, dir = 1, bank = 0.5) { return this.turn(dir * Math.PI * 2 * turns, r, dh, bank); }
  // a smooth join back to a point with a heading (a cubic curve), the last piece of a closed track
  joinTo(pos, fwd) {
    const a = this.p.clone(), b = pos.clone(), L = a.distanceTo(b);
    const c1 = a.clone().addScaledVector(this.f, L * 0.4), c2 = b.clone().addScaledVector(fwd, -L * 0.4);
    const curve = new THREE.CubicBezierCurve3(a, c1, c2, b), n = Math.max(2, Math.round(curve.getLength() / this.ds));
    for (let i = 1; i < n; i++) { this.p.copy(curve.getPoint(i / n)); this.u.copy(Y); this.roll = 0; this.push(); }
    this.p.copy(b); this.f.copy(fwd);
    return this;
  }
  // Finish: tangents, side vectors and orthogonal ups, plus distances along the track.
  build(closed = false) {
    const P = this.pts, n = P.length, T = [], S = [], U = [], D = [0];
    for (let i = 0; i < n; i++) {
      const a = P[i > 0 ? i - 1 : closed ? n - 1 : 0], b = P[i < n - 1 ? i + 1 : closed ? 0 : n - 1];
      const t = new THREE.Vector3().subVectors(b, a).normalize();
      const s = new THREE.Vector3().crossVectors(t, this.ups[i]).normalize();
      const u = new THREE.Vector3().crossVectors(s, t).normalize();
      T.push(t); S.push(s); U.push(u);
      if (i) D.push(D[i - 1] + P[i].distanceTo(P[i - 1]));
    }
    const len = D[n - 1] + (closed ? P[n - 1].distanceTo(P[0]) : 0);
    return { P, T, S, U, D, len, closed };
  }
}

// Where on the track a distance d falls: position, tangent, side, up (interpolated).
export function trackAt(tr, d, out = {}) {
  const { P, T, S, U, D, len, closed } = tr, n = P.length;
  if (closed) d = ((d % len) + len) % len; else d = Math.max(0, Math.min(D[n - 1], d));
  let lo = 0, hi = n - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (D[m] <= d) lo = m; else hi = m; }
  let i = lo, j = lo + 1, segLen;
  if (j >= n) { j = closed ? 0 : n - 1; segLen = closed ? len - D[i] : 1; } else segLen = D[j] - D[i];
  const k = segLen > 0 ? (d - D[i]) / segLen : 0;
  out.p = (out.p || new THREE.Vector3()).lerpVectors(P[i], P[j], k);
  out.t = (out.t || new THREE.Vector3()).lerpVectors(T[i], T[j], k).normalize();
  out.u = (out.u || new THREE.Vector3()).lerpVectors(U[i], U[j], k).normalize();
  out.s = (out.s || new THREE.Vector3()).crossVectors(out.t, out.u).normalize();
  return out;
}
