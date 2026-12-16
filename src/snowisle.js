// The snow island ("Đảo Tuyết"), east of home across its bridge: a snowy mountain with a groomed ski run down its
// west face, a chair lift up to the top, slalom flags and a jump on the run, pine woods, a log lodge, an igloo and
// snowmen at the bottom. The shape of the ground (snowY) and the walking rules (SNOW_HOOK) are set when this file
// loads; buildSnowIsle makes the meshes.
import * as THREE from 'three';
import { SNOW, SNOW_HOOK, islandU, groundY, islandGeo, hash, vnoise, fbm, mix, C, ss, rng } from './island.js';
import { kit } from './pets.js';
import { fuseGroup } from './util3d.js';

const PI = Math.PI;
export const SX = SNOW.x, SZ = SNOW.z;
const wx = x => SX + x, wz = z => SZ + z;
const ISL = { x: 0, z: 0, r: SNOW.r, seed: SNOW.seed }; // the island in its own coordinates

// ---------- the mountain ----------
const PEAK = { x: 22, z: 0, h: 15, r: 40 };
const mountainRaw = (lx, lz) => { const d = Math.hypot(lx - PEAK.x, (lz - PEAK.z) / 0.85); return PEAK.h * Math.pow(Math.max(0, 1 - d / PEAK.r), 1.6); };
// the flat shelf at the top, where the lift arrives and the run starts
export const TOP = { x: 15.5, z: -3, r: 4.6 };
TOP.h = mountainRaw(TOP.x, TOP.z);
// the ski run's middle line, from the top (x 15) down to the bottom (x -17)
export const RUN = { x0: 15, x1: -17, w: 3.2 };
export const runZ = lx => -0.5 + 2.5 * Math.sin((15 - lx) * 0.18);
const runOff = (lx, lz) => (lx > RUN.x1 - 2 && lx < RUN.x0 + 2) ? Math.abs(lz - runZ(lx)) : 99;
// the mountain's height before the jump (local coordinates)
function hillH(lx, lz) {
  const u = islandU(ISL, lx, lz);
  let h = mountainRaw(lx, lz) * (1 - ss(0.62, 0.9, u));
  h += (h > 0.05 ? (fbm(lx * 0.11 + 7, lz * 0.11 + 3) - 0.5) * 1.3 * ss(3.2, 5.5, runOff(lx, lz)) * ss(0.88, 0.6, u) : 0);
  const ts = Math.hypot(lx - TOP.x, lz - TOP.z);
  h = h + (TOP.h - h) * ss(TOP.r + 2.6, TOP.r, ts);
  return h;
}
// the jump on the run: a ramp rising 1.1 m over 3 m going downhill (toward -x), then a sharp lip
export const KICK = { x0: 3.2, len: 3, h: 1.1 };
export function kickH(lx, lz) {
  const t = (KICK.x0 - lx) / KICK.len; if (t < 0 || t > 1.12) return 0;
  const k = t <= 1 ? KICK.h * Math.pow(t, 1.5) : KICK.h * (1 - (t - 1) / 0.12);
  return k * ss(2.6, 1.7, Math.abs(lz - runZ(lx)));
}
export function snowY(x, z) { const lx = x - SX, lz = z - SZ; return groundY(islandU(ISL, lx, lz)) + hillH(lx, lz) + kickH(lx, lz); }
SNOW_HOOK.stand = snowY;

// ---------- the chair lift: from the bottom station up to the shelf ----------
export const LIFT = (() => {
  const B = { x: -16, z: -11 }, T = { x: 17.6, z: -6.4 };
  const dx = T.x - B.x, dz = T.z - B.z, L = Math.hypot(dx, dz), d = { x: dx / L, z: dz / L }, side = { x: -d.z, z: d.x };
  const gy = (x, z) => groundY(islandU(ISL, x, z)) + hillH(x, z);
  const yB = gy(B.x, B.z) + 2.75, yT = TOP.h + 2.75;
  // the cable runs over towers that keep it well above the slope
  const fr = [0, 0.18, 0.36, 0.54, 0.7, 0.84, 1], tops = fr.map(f => {
    const x = B.x + dx * f, z = B.z + dz * f, lin = yB + (yT - yB) * f;
    return f === 0 || f === 1 ? lin : Math.max(lin, Math.max(gy(x + side.x * 0.9, z + side.z * 0.9), gy(x - side.x * 0.9, z - side.z * 0.9)) + 3.9);
  });
  const cableY = f => { if (f <= 0) return tops[0]; if (f >= 1) return tops.at(-1); let i = 0; while (fr[i + 1] < f) i++; const k = (f - fr[i]) / (fr[i + 1] - fr[i]); return tops[i] + (tops[i + 1] - tops[i]) * k; };
  const R = 0.95, loop = 2 * L + 2 * PI * R;
  return { B, T, L, d, side, R, loop, fr, tops, cableY, speed: 2.6, hang: 2.25, n: 14 };
})();
// where a chair is: s from 0 to loop (0 = leaving the bottom on the up side); out: { x, y, z, h } local, h = facing
export function liftAt(s, out = {}) {
  const Lf = LIFT, L = Lf.L, R = Lf.R; s = ((s % Lf.loop) + Lf.loop) % Lf.loop;
  const hUp = Math.atan2(Lf.d.x, Lf.d.z);
  if (s < L) { const f = s / L; out.x = Lf.B.x + Lf.d.x * s - Lf.side.x * R; out.z = Lf.B.z + Lf.d.z * s - Lf.side.z * R; out.y = Lf.cableY(f); out.h = hUp; return out; }
  s -= L;
  if (s < PI * R) { const a = s / R; out.x = Lf.T.x - Lf.side.x * R * Math.cos(a) + Lf.d.x * R * Math.sin(a) * 0.6; out.z = Lf.T.z - Lf.side.z * R * Math.cos(a) + Lf.d.z * R * Math.sin(a) * 0.6; out.y = Lf.cableY(1); out.h = hUp + a; return out; }
  s -= PI * R;
  if (s < L) { const f = 1 - s / L; out.x = Lf.B.x + Lf.d.x * L * f + Lf.side.x * R; out.z = Lf.B.z + Lf.d.z * L * f + Lf.side.z * R; out.y = Lf.cableY(f); out.h = hUp + PI; return out; }
  s -= L;
  const a = s / R; out.x = Lf.B.x + Lf.side.x * R * Math.cos(a) - Lf.d.x * R * Math.sin(a) * 0.6; out.z = Lf.B.z + Lf.side.z * R * Math.cos(a) - Lf.d.z * R * Math.sin(a) * 0.6; out.y = Lf.cableY(0); out.h = hUp + PI + a; return out;
}
// where you wait for a chair at the bottom, and where you step off at the top (world)
export const LIFT_BOARD = { x: wx(LIFT.B.x - LIFT.side.x * LIFT.R + LIFT.d.x * 0.9), z: wz(LIFT.B.z - LIFT.side.z * LIFT.R + LIFT.d.z * 0.9) };
export const LIFT_EXIT = { x: wx(TOP.x - 0.6), z: wz(TOP.z - 1.6) };
export const SKI_START = { x: wx(RUN.x0), z: wz(runZ(RUN.x0)), h: -PI / 2 };
// the slalom gates: x along the run and which side of the middle line they sit
export const GATES = [[10, 1], [6.5, -1], [-3.5, 1], [-7.5, -1], [-11.5, 1]].map(([x, s]) => ({ x, z: runZ(x) + s * 1.1, w: 2.6 }));
export const FINISH_X = -14;
export const COLORS = [0xe8484f, 0xff9f2e, 0xffd23f, 0x5cc96b, 0x3d8fd6, 0x9b6cf0, 0xff7ab3];
export const COLOR_NAMES = ['đỏ', 'cam', 'vàng', 'xanh lá', 'xanh dương', 'tím', 'hồng'];

// ---------- layout of the rest ----------
export const SK = {
  gate: { x: -35.5, z: 0 },
  plaza: { x: -21, z: 1.5, r: 5.2 },
  lodge: { x: -27, z: 12.5, w: 7, d: 5.2 },
  igloo: { x: -29, z: -8.5, r: 2.4 },
  hutB: { x: LIFT.B.x - 2.2, z: LIFT.B.z - 2.6 },
};
const SNOWMEN = [[-24.5, -3.5, 0.6], [-17.5, 7.5, -0.4], [-31, 4.5, 0.9], [-22.5, 8.5, 0.2]];
const PATHS = [
  { w: 1.6, pts: [[-SNOW.r * 1.1, 0], [-35.5, 0], [-27, 0.8], [-21, 1.5]] },
  { w: 1.1, pts: [[-21, 1.5], [-19, -4], [-17.6, -9.2]] },
  { w: 1.0, pts: [[-23, 4], [-25.5, 8.5], [-27, 9.6]] },
  { w: 0.9, pts: [[-24, -1], [-27, -5.5], [-28.3, -6.4]] },
];
function segDist(px, pz, ax, az, bx, bz) {
  const vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz, t = l2 ? Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / l2)) : 0;
  return Math.hypot(px - ax - vx * t, pz - az - vz * t);
}
function pathDist(x, z) {
  let d = 1e9;
  for (const p of PATHS) for (let i = 0; i < p.pts.length - 1; i++) { const a = p.pts[i], b = p.pts[i + 1]; d = Math.min(d, segDist(x, z, a[0], a[1], b[0], b[1]) - p.w); }
  return Math.min(d, Math.hypot(x - SK.plaza.x, z - SK.plaza.z) - SK.plaza.r);
}
const liftDist = (x, z) => segDist(x, z, LIFT.B.x, LIFT.B.z, LIFT.T.x, LIFT.T.z);

// the pines: kept clear of the run, the lift, the paths and the buildings (local)
export const PINES = (() => {
  const out = [], R = rng(57);
  for (let i = 0; i < 420 && out.length < 95; i++) {
    const a = R() * PI * 2, rr = Math.sqrt(R()) * ISL.r * 0.9, x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    const u = islandU(ISL, x, z); if (u > 0.68) continue;   // outside it: the ring road (roads.js) and the shore
    if (runOff(x, z) < RUN.w + 2.4 || liftDist(x, z) < 3.2 || pathDist(x, z) < 1.6) continue;
    if (Math.hypot(x - TOP.x, z - TOP.z) < TOP.r + 1.5) continue;
    if (Math.hypot(x - SK.lodge.x, z - SK.lodge.z) < 6.5 || Math.hypot(x - SK.igloo.x, z - SK.igloo.z) < 4.5 || Math.hypot(x - SK.hutB.x, z - SK.hutB.z) < 3.5) continue;
    if (x < -14 && x > -40 && Math.abs(z) < 4) continue; // the walk in
    if (x < RUN.x1 + 1 && x > -26 && Math.abs(z - 1) < 6) continue; // the bottom of the run
    if (out.some(p => Math.hypot(p.x - x, p.z - z) < 2.4)) continue;
    out.push({ x, z, s: 0.75 + R() * 0.6, ry: R() * 6.28 });
  }
  return out;
})();

// ---------- walking rules ----------
{
  const B = SNOW_HOOK.block, bk = (x, z, r) => B.push({ x: wx(x), z: wz(z), r }), bx = (x, z, hw, hd) => B.push({ x: wx(x), z: wz(z), hw, hd });
  for (const p of PINES) bk(p.x, p.z, 0.45 * p.s);
  const l = SK.lodge; bx(l.x, l.z, l.w / 2 + 0.2, l.d / 2 + 0.2);
  bk(SK.igloo.x, SK.igloo.z, SK.igloo.r + 0.1);
  bk(SK.hutB.x, SK.hutB.z, 1.3);
  for (const [x, z] of SNOWMEN) bk(x, z, 0.55);
  for (const s of [-1, 1]) bk(SK.gate.x, SK.gate.z + s * 2.4, 0.35);
  // lift towers and the two station wheels
  for (let i = 1; i < LIFT.fr.length - 1; i++) bk(LIFT.B.x + LIFT.d.x * LIFT.L * LIFT.fr[i], LIFT.B.z + LIFT.d.z * LIFT.L * LIFT.fr[i], 0.4);
  bk(LIFT.B.x - LIFT.d.x * 0.6, LIFT.B.z - LIFT.d.z * 0.6, 0.5); bk(LIFT.T.x + LIFT.d.x * 0.6, LIFT.T.z + LIFT.d.z * 0.6, 0.5);
  // the slalom poles
  for (const g of GATES) for (const s of [-1, 1]) bk(g.x, g.z + s * g.w / 2, 0.12);
  // the finish banner posts
  for (const s of [-1, 1]) bk(FINISH_X, runZ(FINISH_X) + s * (RUN.w + 0.4), 0.2);
}

// ---------- the ground picture ----------
const SNOW_A = C(0xf7fbff), SNOW_B = C(0xe3eef9), SNOW_SH = C(0xcfdff0), PISTE_A = C(0xeef6ff), PISTE_B = C(0xdbe9f7), PACK_A = C(0xe9e1d6), PACK_B = C(0xd8ccbd), ICE = C(0xbfe6f2), ROCK = C(0x9aa3ad);
function snowPixels(N, half) {
  const out = new Uint8Array(N * N * 4);
  const G = 240, gs = half * 2 / (G - 1), pdf = new Float32Array(G * G);
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) pdf[j * G + i] = pathDist(-half + i * gs, -half + j * gs);
  const pdAt = (x, z) => {
    const fx = (x + half) / gs, fz = (z + half) / gs, i = Math.min(G - 2, Math.max(0, fx | 0)), j = Math.min(G - 2, Math.max(0, fz | 0)), u = fx - i, v = fz - j, k = j * G + i;
    return (pdf[k] * (1 - u) + pdf[k + 1] * u) * (1 - v) + (pdf[k + G] * (1 - u) + pdf[k + G + 1] * u) * v;
  };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = -half + (i + 0.5) / N * half * 2, z = -half + (j + 0.5) / N * half * 2;
    const u = islandU(ISL, x, z), o = (j * N + i) * 4, n = fbm(x * 0.16 + 21, z * 0.16 + 4), n2 = vnoise(x * 2.1 + 9, z * 2.1 + 40);
    let c = mix(SNOW_A, SNOW_B, ss(0.3, 0.8, n));
    // a soft blue shade on the slopes that face away from the sun
    const h = hillH(x, z), gx = hillH(x + 0.5, z) - h, gz = hillH(x, z + 0.5) - h;
    c = mix(c, SNOW_SH, Math.max(0, Math.min(1, (gx - gz) * 0.9)) * 0.7);
    if (u > 0.98) c = mix(c, mix(ICE, ROCK, n2 * 0.5), ss(0.98, 1.12, u));
    // the groomed run: fine stripes across it, a blue edge line
    const ro = runOff(x, z);
    if (ro < RUN.w + 0.6) {
      const stripe = 0.5 + 0.5 * Math.sin((x * 0.9 + z * 0.15) * 9.0);
      let pc = mix(PISTE_A, PISTE_B, stripe * 0.55);
      pc = mix(pc, C(0x7fb6e8), ss(RUN.w + 0.35, RUN.w + 0.1, ro) * ss(RUN.w - 0.25, RUN.w, ro) * 0.9);
      c = mix(c, pc, ss(RUN.w + 0.6, RUN.w + 0.3, ro));
    }
    // the top shelf: packed and flat
    const ts = Math.hypot(x - TOP.x, z - TOP.z);
    if (ts < TOP.r + 0.6) c = mix(c, mix(PISTE_A, PISTE_B, n2 * 0.5), ss(TOP.r + 0.6, TOP.r - 0.4, ts));
    // the paths and the square at the bottom: packed snow with little dents
    const pd = pdAt(x, z);
    if (pd < 0.3) { const dent = ss(0.62, 0.8, vnoise(x * 3.3, z * 3.3)); c = mix(c, mix(mix(PACK_A, PACK_B, n2 * 0.6), SNOW_SH, dent * 0.35), ss(0.3, 0.0, pd + (n - 0.5) * 0.15)); }
    // under the lift: a narrow trodden line
    if (liftDist(x, z) < 0.6) c = mix(c, SNOW_B, 0.5);
    out[o] = Math.round(Math.min(1, c[0]) * 255); out[o + 1] = Math.round(Math.min(1, c[1]) * 255); out[o + 2] = Math.round(Math.min(1, c[2]) * 255); out[o + 3] = 255;
  }
  return out;
}

// a snowman: carrot nose, coal eyes, a scarf and a hat
function makeSnowman(K, scarf) {
  const { mk, mat, S, Cy, Co, T } = K, g = new THREE.Group(), snow = mat(0xffffff, { roughness: 0.95 });
  mk(g, S(0.62, 18, 14), snow, [0, 0.55, 0]); mk(g, S(0.45, 18, 14), snow, [0, 1.35, 0]); mk(g, S(0.33, 16, 12), snow, [0, 1.95, 0]);
  for (const s of [-1, 1]) mk(g, S(0.045, 8, 6), mat(0x222222), [s * 0.12, 2.03, 0.29]);
  for (let k = 0; k < 3; k++) mk(g, S(0.05, 8, 6), mat(0x222222), [0, 1.2 + k * 0.18, 0.44 - Math.abs(k - 1) * 0.02]);
  mk(g, Co(0.06, 0.32, 8), mat(0xff8a2a), [0, 1.95, 0.45], [PI / 2, 0, 0]);
  mk(g, T(0.36, 0.08, PI * 2), mat(scarf), [0, 1.66, 0], [PI / 2, 0, 0]);
  mk(g, Cy(0.08, 0.08, 0.42, 8), mat(scarf), [0.22, 1.45, 0.3], [0.2, 0, 0.3]);
  mk(g, Cy(0.24, 0.24, 0.32, 14), mat(0x2a2a30), [0, 2.36, 0]); mk(g, Cy(0.36, 0.36, 0.04, 16), mat(0x2a2a30), [0, 2.2, 0]);
  for (const s of [-1, 1]) mk(g, Cy(0.025, 0.03, 0.8, 5), mat(0x6a4228), [s * 0.62, 1.45, 0], [0, 0, s * 1.0]);
  return g;
}
// a lift chair: a bench for two hanging from a bar; markers on the seat for the girl (left) and the pet (right)
function makeChair(K, color) {
  const { mk, mat, B, Cy } = K, g = new THREE.Group(), metal = mat(0x5b6370, { metalness: 0.5, roughness: 0.45 }), paint = mat(color, { roughness: 0.5 });
  mk(g, Cy(0.11, 0.11, 0.18, 10), metal, [0, 0, 0], [0, 0, PI / 2]);
  mk(g, Cy(0.035, 0.035, LIFT.hang - 0.3, 6), metal, [0, -(LIFT.hang - 0.3) / 2, 0]);
  mk(g, B(1.45, 0.05, 0.05), metal, [0, -LIFT.hang + 0.95, 0]);
  for (const s of [-1, 1]) mk(g, Cy(0.03, 0.03, 0.95, 6), metal, [s * 0.72, -LIFT.hang + 0.5, 0]);
  mk(g, B(1.5, 0.1, 0.55), paint, [0, -LIFT.hang + 0.05, 0.05]);
  mk(g, B(1.5, 0.6, 0.08), paint, [0, -LIFT.hang + 0.38, -0.22]);
  // the safety bar in front and the footrest
  mk(g, B(1.4, 0.04, 0.04), metal, [0, -LIFT.hang + 0.55, 0.5]);
  for (const s of [-1, 1]) mk(g, B(0.04, 0.04, 0.5), metal, [s * 0.7, -LIFT.hang + 0.55, 0.25]);
  mk(g, B(1.2, 0.04, 0.2), metal, [0, -LIFT.hang - 0.45, 0.62]);
  const girl = new THREE.Object3D(); girl.position.set(-0.36, -LIFT.hang + 0.1, 0.05); g.add(girl);
  const pet = new THREE.Object3D(); pet.position.set(0.38, -LIFT.hang + 0.1, 0.05); g.add(pet);
  g.userData = { girl, pet, color };
  return g;
}
// a gate pole with a flag
function makePole(K, color, flag) {
  const { mk, mat, B, Cy } = K, g = new THREE.Group();
  mk(g, Cy(0.03, 0.03, 1.7, 6), mat(color), [0, 0.85, 0]);
  if (flag) mk(g, B(0.03, 0.5, 0.62), mat(color, { side: THREE.DoubleSide }), [0, 1.42, 0.31]);
  return g;
}
export function makeBoard(K) {
  const { mk, mat, B, S } = K, g = new THREE.Group();
  mk(g, B(0.3, 0.035, 1.35), mat(0x3d8fd6, { roughness: 0.4 }), [0, 0.02, 0]);
  for (const s of [-1, 1]) mk(g, S(0.15, 12, 6), mat(0x3d8fd6, { roughness: 0.4 }), [0, 0.02, s * 0.67], null, [1, 0.12, 0.6]);
  mk(g, B(0.22, 0.04, 0.6), mat(0xffd23f), [0, 0.045, 0]);
  for (const s of [-1, 1]) mk(g, B(0.26, 0.09, 0.12), mat(0x2a2a30), [0, 0.08, s * 0.22]);
  return g;
}
export function makeSled(K) {
  const { mk, mat, B, Cy, T } = K, g = new THREE.Group(), red = mat(0xe8484f, { roughness: 0.5 }), wood = mat(0xc98a4a);
  mk(g, B(0.62, 0.06, 1.05), wood, [0, 0.22, 0]);
  for (const s of [-1, 1]) {
    mk(g, B(0.04, 0.04, 1.1), red, [s * 0.3, 0.03, -0.05]);
    mk(g, T(0.14, 0.025, PI), red, [s * 0.3, 0.17, 0.5], [0, PI / 2, 0]);
    for (const z of [-0.35, 0.3]) mk(g, Cy(0.02, 0.02, 0.2, 5), red, [s * 0.3, 0.12, z]);
  }
  mk(g, B(0.62, 0.18, 0.05), wood, [0, 0.32, -0.5]);
  g.userData.seat = new THREE.Object3D(); g.userData.seat.position.set(0, 0.25, -0.05); g.add(g.userData.seat);
  return g;
}

// ---------- meshes ----------
export function buildSnowIsle(THREE_, opt = {}) {
  const K = kit(THREE), { mat, mk, S, B, Cy, Co, T, G } = K;
  const low = !!opt.low;
  const root = new THREE.Group(); root.name = 'snowIsle';
  const stat = new THREE.Group(); root.add(stat);
  const live = new THREE.Group(); live.name = 'snowLive'; root.add(live);
  const anim = [], signs = [], R = rng(63);
  const wood = mat(0xa8713f), woodD = mat(0x6e4626), snowM = mat(0xffffff, { roughness: 0.92 }), metal = mat(0x5b6370, { metalness: 0.5, roughness: 0.45 }), red = mat(0xd8473e);
  const gyW = (x, z) => snowY(x, z);

  // ground
  const HALF = Math.ceil(SNOW.r * 1.45), N = low ? 1152 : 1792;
  const tex = new THREE.DataTexture(snowPixels(N, HALF), N, N, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true;
  tex.anisotropy = low ? 2 : 8; tex.flipY = false; tex.needsUpdate = true;
  const ground = new THREE.Mesh(islandGeo(THREE, SNOW, low ? 64 : 96, low ? 160 : 240, { half: HALF, cx: SX, cz: SZ, hill: (u, a, x, z) => hillH(x - SX, z - SZ) }), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, metalness: 0 }));
  ground.receiveShadow = true; ground.name = 'snowGround'; live.add(ground);

  // the jump, as its own surface over the run
  {
    const nx = 22, nz = 16, pos = [], idx = [], z0 = -2.8, z1 = 2.8, xa = KICK.x0 - KICK.len - 0.4, xb = KICK.x0 + 0.2;
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const lx = xa + (xb - xa) * i / nx, lz = runZ(lx) + z0 + (z1 - z0) * j / nz, k = kickH(lx, lz);
      pos.push(wx(lx), gyW(wx(lx), wz(lz)) + (k > 0.001 ? 0.03 : -0.05), wz(lz));
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat(0xf4f9ff, { roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -1 })); m.receiveShadow = true; m.castShadow = true; m.name = 'kicker'; live.add(m);
    // little blue flags at the lip
    for (const s of [-1, 1]) { const lx = KICK.x0 - KICK.len, lz = runZ(lx) + s * 2.4, p = makePole(K, 0x3d8fd6, true); p.position.set(wx(lx), gyW(wx(lx), wz(lz)), wz(lz)); p.rotation.y = PI / 2; stat.add(p); }
  }

  // ---- the entrance arch, facing the bridge (west) ----
  {
    const g = G(stat, [wx(SK.gate.x), gyW(wx(SK.gate.x), wz(SK.gate.z)), wz(SK.gate.z)], [0, -PI / 2, 0]);
    for (const s of [-1, 1]) { mk(g, Cy(0.26, 0.3, 4.0, 10), woodD, [s * 2.4, 2.0, 0]); mk(g, S(0.42, 14, 10), snowM, [s * 2.4, 4.05, 0], null, [1, 0.5, 1]); }
    mk(g, B(6.0, 0.36, 0.45), wood, [0, 3.85, 0]); mk(g, B(6.4, 0.22, 0.7), snowM, [0, 4.12, 0]);
    mk(g, B(3.9, 1.1, 0.14), mat(0x3d8fd6), [0, 3.05, 0.05]); mk(g, B(4.1, 1.25, 0.08), woodD, [0, 3.05, 0]);
    // icicles along the beam
    for (let k = 0; k < 14; k++) mk(g, Co(0.05, 0.25 + hash(k, 3) * 0.25, 5), mat(0xd6f2ff, { roughness: 0.2 }), [-2.9 + k * 0.45, 3.55, 0.2], [PI, 0, 0]);
    // a snowflake on top
    const f = G(g, [0, 4.75, 0]);
    for (let k = 0; k < 3; k++) mk(f, B(0.08, 1.0, 0.08), mat(0xbfe6ff, { emissive: 0x7fc8ff, emissiveIntensity: 0.4 }), [0, 0, 0], [0, 0, k * PI / 3]);
    signs.push({ x: wx(SK.gate.x) - 0.13, y: gyW(wx(SK.gate.x), wz(SK.gate.z)) + 3.05, z: wz(SK.gate.z), ry: -PI / 2, w: 3.7, h: 1.0, text: 'Đảo Tuyết', sub: 'Trượt tuyết, cáp treo' });
  }

  // ---- pines with snow on their branches (instanced) ----
  {
    const n = PINES.length, trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.17, 1.0, 7), mat(0x6a4228), n);
    const tiers = [[1.5, 1.5, 1.0], [1.15, 1.3, 1.85], [0.78, 1.1, 2.6], [0.42, 0.8, 3.25]];
    const green = tiers.map(() => new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 9), mat(0x2f6b4a, { roughness: 0.9 }), n));
    const caps = tiers.map(() => new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 9), snowM, n));
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
    PINES.forEach((p, i) => {
      const x = wx(p.x), z = wz(p.z), y = gyW(x, z) - 0.05, s = p.s;
      q.setFromEuler(e.set(0, p.ry, 0));
      m4.compose(v.set(x, y + 0.5 * s, z), q, sc.set(s, s, s)); trunk.setMatrixAt(i, m4);
      tiers.forEach(([r, h, yy], k) => {
        m4.compose(v.set(x, y + yy * s, z), q, sc.set(r * s, h * s, r * s)); green[k].setMatrixAt(i, m4);
        m4.compose(v.set(x, y + (yy + h * 0.2) * s, z), q, sc.set(r * s * 0.78, h * s * 0.62, r * s * 0.78)); caps[k].setMatrixAt(i, m4);
      });
    });
    for (const im of [trunk, ...green, ...caps]) { im.castShadow = true; im.receiveShadow = true; live.add(im); }
  }

  // ---- the chair lift ----
  const chairs = [];
  const lift = { s0: 0, chairs };
  {
    const Lf = LIFT, hUp = Math.atan2(Lf.d.x, Lf.d.z);
    // towers
    for (let i = 1; i < Lf.fr.length - 1; i++) {
      const f = Lf.fr[i], x = wx(Lf.B.x + Lf.d.x * Lf.L * f), z = wz(Lf.B.z + Lf.d.z * Lf.L * f), y0 = gyW(x, z) - 0.1, h = Lf.tops[i] - y0 + 0.25;
      const g = G(stat, [x, y0, z], [0, hUp, 0]);
      mk(g, Cy(0.2, 0.28, h, 10), metal, [0, h / 2, 0]);
      mk(g, B(Lf.R * 2 + 0.6, 0.16, 0.3), metal, [0, h, 0]);
      for (const s of [-1, 1]) mk(g, Cy(0.16, 0.16, 0.12, 12), mat(0x2a2a30), [s * Lf.R, h - 0.2, 0], [PI / 2, 0, 0]);
      mk(g, B(0.7, 0.4, 0.04), mat(0xffd23f), [0, h - 1.2, 0.22]);
    }
    // stations: a roofed bullwheel at each end
    for (const [P, y, up] of [[Lf.B, Lf.cableY(0), -1], [Lf.T, Lf.cableY(1), 1]]) {
      const x = wx(P.x), z = wz(P.z), g0 = gyW(x, z) - 0.05, g = G(stat, [x, g0, z], [0, hUp, 0]);
      const top = y - g0;
      for (const s of [-1, 1]) for (const zz of [-1.0, 1.0]) mk(g, B(0.22, top + 0.5, 0.22), metal, [s * 1.7, (top + 0.5) / 2, up * 0.4 + zz]);
      mk(g, Cy(Lf.R + 0.1, Lf.R + 0.1, 0.12, 24), mat(0x2a2a30), [0, top, up * 0.0]);
      mk(g, B(4.2, 0.25, 3.2), mat(0x3d8fd6), [0, top + 0.65, up * 0.4]);
      mk(g, B(4.5, 0.18, 3.5), snowM, [0, top + 0.86, up * 0.4]);
      mk(g, B(3.4, 0.2, 2.2), mat(0xc9d6e3), [0, 0.1, up * -1.2]);
    }
    // the cables: two lines and the turns at each end
    const cableM = new THREE.LineBasicMaterial({ color: 0x3a3f48 });
    const pts = []; const o = {};
    for (let s = 0; s <= Lf.loop; s += 0.5) { liftAt(s, o); pts.push(new THREE.Vector3(wx(o.x), o.y, wz(o.z))); }
    const cable = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), cableM); cable.name = 'cable'; live.add(cable);
    // the chairs
    for (let i = 0; i < Lf.n; i++) { const c = fuseGroup(makeChair(K, COLORS[i % COLORS.length])); c.userData.k = i; live.add(c); chairs.push(c); }
    lift.place = () => {
      const o2 = {};
      chairs.forEach((c, i) => {
        const s = lift.s0 + i * Lf.loop / Lf.n; liftAt(s, o2);
        c.position.set(wx(o2.x), o2.y, wz(o2.z)); c.rotation.set(0, o2.h, 0);
        c.userData.s = ((s % Lf.loop) + Lf.loop) % Lf.loop;
      });
      for (const c of chairs) c.updateMatrixWorld(true);
    };
    lift.step = dt => { lift.s0 = (lift.s0 + dt * Lf.speed) % Lf.loop; lift.place(); };
    lift.place();
    // the hut at the bottom with the ticket window
    const h = G(stat, [wx(SK.hutB.x), gyW(wx(SK.hutB.x), wz(SK.hutB.z)), wz(SK.hutB.z)], [0, hUp + PI / 2, 0]);
    mk(h, B(2.2, 2.0, 1.8), wood, [0, 1.0, 0]);
    mk(h, B(0.9, 0.6, 0.05), mat(0xbfe8ff, { emissive: 0x6aa0c0, emissiveIntensity: 0.2 }), [0, 1.3, 0.92]);
    for (const s of [-1, 1]) mk(h, B(2.8, 0.14, 1.4), snowM, [0, 2.3, s * 0.55], [s * 0.55, 0, 0]);
    mk(h, B(1.6, 0.4, 0.06), mat(0xffd23f), [0, 2.05, 0.93]);
    signs.push({ x: wx(SK.hutB.x) + Math.sin(hUp + PI / 2) * 0.97, y: gyW(wx(SK.hutB.x), wz(SK.hutB.z)) + 2.05, z: wz(SK.hutB.z) + Math.cos(hUp + PI / 2) * 0.97, ry: hUp + PI / 2, w: 1.5, h: 0.36, text: 'Cáp treo', dark: true });
  }

  // ---- the run: start gate at the top, slalom flags, finish banner ----
  {
    const sx = wx(RUN.x0 - 0.3), szc = runZ(RUN.x0 - 0.3), sy = gyW(sx, wz(szc));
    const g = G(stat, [sx, sy, wz(szc)], [0, PI / 2, 0]);
    for (const s of [-1, 1]) mk(g, Cy(0.12, 0.12, 2.6, 8), red, [s * 1.9, 1.3, 0]);
    mk(g, B(4.2, 0.5, 0.12), red, [0, 2.55, 0]);
    signs.push({ x: sx - 0.08, y: sy + 2.55, z: wz(szc), ry: -PI / 2, w: 3.8, h: 0.45, text: 'Xuất phát' });
    signs.push({ x: sx + 0.08, y: sy + 2.55, z: wz(szc), ry: PI / 2, w: 3.8, h: 0.45, text: 'Xuất phát' });
    GATES.forEach((gt, i) => { const col = i % 2 ? 0x3d8fd6 : 0xe8484f; for (const s of [-1, 1]) { const p = makePole(K, col, true); const z = wz(gt.z + s * gt.w / 2); p.position.set(wx(gt.x), gyW(wx(gt.x), z), z); p.rotation.y = PI / 2; stat.add(p); } });
    const fz = runZ(FINISH_X), fy = Math.max(gyW(wx(FINISH_X), wz(fz - RUN.w)), gyW(wx(FINISH_X), wz(fz + RUN.w)));
    const f = G(stat, [wx(FINISH_X), fy, wz(fz)], [0, PI / 2, 0]);
    for (const s of [-1, 1]) mk(f, Cy(0.13, 0.13, 3.2, 8), metal, [s * (RUN.w + 0.4), 1.6, 0]);
    mk(f, B((RUN.w + 0.4) * 2 + 0.3, 0.7, 0.08), mat(0x2a2a30), [0, 3.0, 0]);
    // a checker pattern on the banner
    for (let k = 0; k < 16; k++) for (let r = 0; r < 2; r++) if ((k + r) % 2) mk(f, B(0.44, 0.3, 0.1), mat(0xffffff), [-(RUN.w + 0.4) + 0.25 + k * 0.45, 2.83 + r * 0.33, 0]);
    signs.push({ x: wx(FINISH_X) + 0.07, y: fy + 3.75, z: wz(fz), ry: PI / 2, w: 2.4, h: 0.5, text: 'Về đích' });
    mk(f, B(2.6, 0.6, 0.06), mat(0xe8484f), [0, 3.75, 0]);
    // fences of bright netting at the sides near the bottom
    for (const s of [-1, 1]) for (let k = 0; k < 6; k++) { const lx = FINISH_X + 1.5 - k * 0.9, lz = runZ(lx) + s * (RUN.w + 0.8); mk(stat, Cy(0.04, 0.04, 1.0, 5), mat(0xff8a2a), [wx(lx), gyW(wx(lx), wz(lz)) + 0.5, wz(lz)]); }
    for (const s of [-1, 1]) { const lx = FINISH_X - 0.75, lz = runZ(lx) + s * (RUN.w + 0.8); mk(stat, B(4.5, 0.6, 0.04), mat(0xff8a2a, { transparent: true, opacity: 0.75 }), [wx(lx + 0.5), gyW(wx(lx), wz(lz)) + 0.6, wz(lz)]); }
  }

  // ---- the log lodge ----
  {
    const l = SK.lodge, y0 = gyW(wx(l.x), wz(l.z)) - 0.05, g = G(stat, [wx(l.x), y0, wz(l.z)], [0, PI, 0]);
    mk(g, B(l.w + 0.4, 0.35, l.d + 0.4), mat(0x8a8f99), [0, 0.17, 0]);
    for (let k = 0; k < 8; k++) { const y = 0.5 + k * 0.33; for (const s of [-1, 1]) { mk(g, Cy(0.17, 0.17, l.w + 0.3, 8), k % 2 ? wood : woodD, [0, y, s * l.d / 2], [0, 0, PI / 2]); mk(g, Cy(0.17, 0.17, l.d + 0.3, 8), k % 2 ? woodD : wood, [s * l.w / 2, y, 0], [PI / 2, 0, 0]); } }
    mk(g, B(l.w - 0.2, 2.7, l.d - 0.2), mat(0x8a5a32), [0, 1.65, 0]);
    // the roof with thick snow, and a chimney
    for (const s of [-1, 1]) { mk(g, B(l.w + 1.2, 0.2, l.d / 2 + 0.95), mat(0x7a3a2a), [0, 3.75, s * (l.d / 4 + 0.32)], [s * 0.62, 0, 0]); mk(g, B(l.w + 1.3, 0.28, l.d / 2 + 0.95), snowM, [0, 3.95, s * (l.d / 4 + 0.27)], [s * 0.62, 0, 0]); }
    mk(g, B(0.7, 1.6, 0.7), mat(0x9aa3ad), [1.8, 4.6, -0.8]); mk(g, B(0.85, 0.2, 0.85), snowM, [1.8, 5.45, -0.8]);
    // door, windows with warm light, a porch and its sign
    const front = l.d / 2 + 0.2;
    mk(g, B(1.1, 2.0, 0.08), mat(0x5a3a22), [0, 1.35, front]);
    for (const s of [-1, 1]) { mk(g, B(1.1, 0.9, 0.06), mat(0xffe39a, { emissive: 0xffb050, emissiveIntensity: 0.55 }), [s * 2.1, 1.85, front]); mk(g, B(1.25, 0.1, 0.12), snowM, [s * 2.1, 1.35, front + 0.04]); }
    mk(g, B(3.2, 0.12, 1.6), wood, [0, 0.42, front + 0.75]);
    for (const s of [-1, 1]) mk(g, Cy(0.08, 0.08, 2.4, 8), woodD, [s * 1.45, 1.6, front + 1.45]);
    mk(g, B(3.4, 0.14, 1.9), snowM, [0, 2.86, front + 0.8], [-0.15, 0, 0]);
    mk(g, B(2.5, 0.6, 0.08), mat(0xf2e2c2), [0, 2.55, front + 1.5]);
    signs.push({ x: wx(l.x), y: y0 + 2.55, z: wz(l.z - front - 1.55), ry: PI, w: 2.3, h: 0.52, text: 'Nhà Gỗ', dark: true });
    // skis and boards leaning by the porch
    for (let k = 0; k < 4; k++) mk(g, B(0.25, 1.6, 0.05), mat(COLORS[k + 1]), [-2.8 + k * 0.35, 0.95, front + 0.25], [-0.2, 0, 0]);
    mk(g, Cy(0.35, 0.35, 0.8, 12), woodD, [2.8, 0.55, front + 0.4]);
  }

  // ---- the igloo ----
  {
    const ig = SK.igloo, x = wx(ig.x), z = wz(ig.z), y = gyW(x, z) - 0.1, g = G(stat, [x, y, z], [0, PI / 2 + 0.4, 0]);
    const ice = mat(0xf2faff, { roughness: 0.6 }), line = mat(0xc9dcef);
    mk(g, new THREE.SphereGeometry(ig.r, 26, 14, 0, PI * 2, 0, PI / 2), ice, [0, 0, 0]);
    for (let k = 1; k < 5; k++) { const a = k / 5 * PI / 2, r = Math.cos(a) * ig.r + 0.01; mk(g, new THREE.TorusGeometry(r, 0.03, 4, 40), line, [0, Math.sin(a) * ig.r, 0], [PI / 2, 0, 0]); }
    mk(g, new THREE.CylinderGeometry(0.9, 0.9, 1.6, 16, 1, false, 0, PI), ice, [0, 0, ig.r - 0.1], [PI / 2, 0, PI / 2]);
    mk(g, new THREE.CircleGeometry(0.72, 16, 0, PI), mat(0x2a3a52), [0, 0.02, ig.r + 0.71]);
  }

  // ---- snowmen ----
  SNOWMEN.forEach(([x, z, ry], i) => { const s = makeSnowman(K, COLORS[(i * 2) % COLORS.length]); s.position.set(wx(x), gyW(wx(x), wz(z)) - 0.1, wz(z)); s.rotation.y = ry; stat.add(s); });

  // ---- benches and lamps round the square ----
  for (let k = 0; k < 5; k++) {
    const a = k / 5 * PI * 2 + 0.3, x = SK.plaza.x + Math.cos(a) * (SK.plaza.r + 0.6), z = SK.plaza.z + Math.sin(a) * (SK.plaza.r + 0.6);
    if (Math.abs(Math.sin(a)) < 0.4 && Math.cos(a) > 0) continue; // the run comes in from the east
    const g = G(stat, [wx(x), gyW(wx(x), wz(z)), wz(z)], [0, -a - PI / 2, 0]);
    mk(g, Cy(0.06, 0.08, 2.8, 8), mat(0x2a2a30), [0, 1.4, 0]);
    mk(g, S(0.2, 12, 10), mat(0xffe9a8, { emissive: 0xffc860, emissiveIntensity: 0.7 }), [0, 2.9, 0]);
    mk(g, Cy(0.24, 0.05, 0.15, 10), snowM, [0, 3.1, 0]);
  }

  // ---- falling snow near the camera (stage moves it with the view) ----
  const flakes = (() => {
    const n = low ? 350 : 700, pos = new Float32Array(n * 3), spd = new Float32Array(n);
    for (let i = 0; i < n; i++) { pos[i * 3] = (R() - 0.5) * 50; pos[i * 3 + 1] = R() * 22; pos[i * 3 + 2] = (R() - 0.5) * 50; spd[i] = 0.7 + R() * 0.8; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const p = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 0.14, transparent: true, opacity: 0.9, depthWrite: false }));
    p.frustumCulled = false; p.name = 'snowfall'; p.visible = false; p.userData.spd = spd;
    return p;
  })();
  anim.push({ update: (t, dt) => {
    if (!flakes.visible) return;
    const a = flakes.geometry.attributes.position.array, s = flakes.userData.spd;
    for (let i = 0; i < s.length; i++) { a[i * 3 + 1] -= s[i] * dt; a[i * 3] += Math.sin(t * 0.7 + i) * 0.2 * dt; if (a[i * 3 + 1] < 0) a[i * 3 + 1] += 22; }
    flakes.geometry.attributes.position.needsUpdate = true;
  } });

  // the board and the sled for skiing (shown only on the run)
  const board = fuseGroup(makeBoard(K)); board.visible = false; live.add(board);
  const sled = fuseGroup(makeSled(K)); sled.visible = false; live.add(sled);

  root.userData = { anim, live, ground, signs, lift, chairs, flakes, board, sled };
  return root;
}
