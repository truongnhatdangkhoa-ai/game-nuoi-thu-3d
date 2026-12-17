// The train ("tàu hỏa"): a steam engine and two open coaches (a model made in Meshy) on a wide track that runs on
// the ground round the four islands: along the home island's north shore, the snow island's west shore, the
// amusement park's north shore and the fishing island's east shore. Between the islands it crosses the sea on
// high viaducts, high enough for the motorboat and the rowing boats to pass under. Where it meets a road there is
// a level crossing. It stops at a station on each island: a low platform on the sea side of the track, with a ramp
// at its end. The girl walks over from the station's sign, waits on the platform, picks where to sit (one of four
// benches in the two coaches) and gets off at any station. Smoke puffs from the chimney and the wheels turn.
// The layout is set when this file loads; buildTrainLine makes the track and the stations and TrainMod (a ride
// mod, see rides.js) runs the train and the trips.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { HOME, FISH, PARK, SNOW, FARM, WATER_Y, BLOCK, ZONES, STANDS, groundUnder, edgeR, nearestU, standY, ss, zoneAt } from './island.js';
import { SPOKES, ROAD_W } from './roads.js';
import { SCENE_MODELS } from './models.js';
import { SEA_BLOCK } from './boat.js';
import { kit } from './pets.js';
import { hueTurn } from './aicars.js';

const PI = Math.PI;

// ---------- the line ----------
// a closed loop through points on each island's shore (u 0.9: inside the beach, outside the ring road)
const LINE_U = 0.9;
const at = (isl, a) => [isl.x + edgeR(isl, a) * LINE_U * Math.cos(a), isl.z + edgeR(isl, a) * LINE_U * Math.sin(a)];
const VIA = [
  ...[-2.75, -2.4, -2.05].map(a => at(HOME, a)),
  ...[2.25, 1.9, PI / 2, 1.25, 0.9].map(a => at(FARM, a)),
  ...[-2.3, -2.75, PI, 2.75, 2.3].map(a => at(SNOW, a)),
  ...[-0.9, -1.25, -PI / 2, -1.9, -2.25].map(a => at(PARK, a)),
  ...[0.8, 0.4, 0, -0.4, -0.8].map(a => at(FISH, a)),
];
const curve = new THREE.CatmullRomCurve3(VIA.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal');
const STEP = 0.5;
export const GAUGE = 1.9;        // between the rails
export const RAIL_H = 0.3;       // the rails' top above the bed (the ground, or the viaduct's deck)
export const CLEAR = 4.4;        // the least height of the rails over the sea in the middle of a crossing
const RISE = 5.6, RISE_IN = 16, RISE_OUT = 22;   // the viaducts: how high, and how far from the shore they climb
export const LINE = (() => {
  const len = curve.getLength(), n = Math.round(len / STEP), ds = len / n;
  const px = new Float32Array(n), pz = new Float32Array(n), land = new Uint8Array(n), g = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const p = curve.getPointAt(i / n); px[i] = p.x; pz[i] = p.z;
    land[i] = nearestU(p.x, p.z) <= 1.0 ? 1 : 0;
    g[i] = land[i] ? standY(p.x, p.z) : WATER_Y;
  }
  // how far along the line to the shore: + out over the sea, - in on land
  const toSea = new Float32Array(n).fill(1e9), toLand = new Float32Array(n).fill(1e9);
  for (let pass = 0; pass < 2; pass++) for (let k = 0; k < 2 * n; k++) {
    const i = pass ? (2 * n - 1 - k) % n : k % n, j = pass ? (i + 1) % n : (i - 1 + n) % n;
    toSea[i] = land[i] ? Math.min(toSea[i], toSea[j] + ds) : 0;
    toLand[i] = land[i] ? 0 : Math.min(toLand[i], toLand[j] + ds);
  }
  const sd = i => land[i] ? -toSea[i] : toLand[i];
  // the bed: the ground, lifted over the sea (the viaduct starts a little way in on land)
  const raw = new Float32Array(n);
  for (let i = 0; i < n; i++) raw[i] = Math.max(land[i] ? g[i] : -1e9, -0.3 + RISE * ss(-RISE_IN, RISE_OUT, sd(i)));
  const bed = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0; for (let k = -4; k <= 4; k++) s += raw[(i + k + n) % n]; bed[i] = s / 9; }
  return { len, n, ds, px, pz, land, g, bed, sd: Float32Array.from({ length: n }, (_, i) => sd(i)) };
})();
const wrapD = d => ((d % LINE.len) + LINE.len) % LINE.len;
// a point on the line at distance d: position, the rails' top (y), heading (h, +z at 0) and the unit tangent
export function lineAt(d, out = {}) {
  const L = LINE, f = wrapD(d) / L.ds, i = Math.floor(f) % L.n, j = (i + 1) % L.n, k = f - Math.floor(f);
  out.x = L.px[i] + (L.px[j] - L.px[i]) * k; out.z = L.pz[i] + (L.pz[j] - L.pz[i]) * k;
  out.y = L.bed[i] + (L.bed[j] - L.bed[i]) * k + RAIL_H;
  const a = (i - 2 + L.n) % L.n, b = (i + 3) % L.n, tx = L.px[b] - L.px[a], tz = L.pz[b] - L.pz[a], tl = Math.hypot(tx, tz) || 1;
  out.tx = tx / tl; out.tz = tz / tl; out.h = Math.atan2(out.tx, out.tz);
  return out;
}
// the nearest point of the line to (x, z): its distance along the line and how far off to the side
export function nearestOnLine(x, z) {
  const L = LINE; let bi = 0, bd = 1e18;
  for (let i = 0; i < L.n; i++) { const d = (L.px[i] - x) ** 2 + (L.pz[i] - z) ** 2; if (d < bd) { bd = d; bi = i; } }
  return { d: bi * L.ds, off: Math.sqrt(bd), i: bi };
}

// ---------- level crossings: where a road crosses the line ----------
function segDist(x, z, [ax, az], [bx, bz]) {
  const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}
export const CROSSINGS = [];
{
  const L = LINE, on = new Uint8Array(L.n);
  for (let i = 0; i < L.n; i++) for (const S of SPOKES) if (segDist(L.px[i], L.pz[i], S.pts[0], S.pts[1]) < ROAD_W / 2 + 0.6) on[i] = 1;
  for (let i = 0; i < L.n; i++) if (on[i] && !on[(i - 1 + L.n) % L.n]) {
    let j = i; while (on[(j + 1) % L.n]) j = (j + 1) % L.n;
    const w = (j - i + L.n) % L.n, m = (i + Math.round(w / 2)) % L.n;
    CROSSINGS.push({ i0: i, i1: j, w, d: m * L.ds, x: L.px[m], z: L.pz[m] });
  }
  // the rails lie level with the road there: the bed dips so the rails' top is just above the road
  for (const c of CROSSINGS) for (let k = -12; k <= c.w + 12; k++) {
    const i = (c.i0 + k + L.n) % L.n, out = k < 0 ? -k : Math.max(0, k - c.w), e = Math.min(1, Math.max(0, (out - 2) / 9));
    const flat = L.g[i] + 0.09 - RAIL_H;
    L.bed[i] = flat + (L.bed[i] - flat) * e * e * (3 - 2 * e);
  }
}
export const inCrossing = i => CROSSINGS.some(c => { const a = (i - c.i0 + LINE.n) % LINE.n; return a <= c.w + 1; });

// ---------- the stations ----------
const PLAT = { len: 14, n0: 1.4, n1: 4.4, rise: 0.75 };
const STAIR = { n0: 2.0, n1: 4.0, mid: 3.0, tread: 0.34 };
export const STOPS = [
  { id: 'home', name: 'Đảo Nhà', isl: HOME, a: -2.4 },
  { id: 'farm', name: 'Đảo Nông Trại', isl: FARM, a: 1.92 },
  { id: 'snow', name: 'Đảo Tuyết', isl: SNOW, a: 2.75 },
  { id: 'park', name: 'Đảo Vui Chơi', isl: PARK, a: -1.9 },
  { id: 'fish', name: 'Đảo Câu Cá', isl: FISH, a: -0.4 },
];
for (const s of STOPS) {
  const [vx, vz] = at(s.isl, s.a), near = nearestOnLine(vx, vz), a = lineAt(near.d);
  // out: the sea side of the track (away from the island's middle)
  let nx = a.tz, nz = -a.tx;
  if ((a.x - s.isl.x) * nx + (a.z - s.isl.z) * nz < 0) { nx = -nx; nz = -nz; }
  // a point t along the track (following its curve) and n out to the sea side
  const P = (t, n) => { const b = lineAt(near.d + t); let mx = b.tz, mz = -b.tx; if (mx * nx + mz * nz < 0) { mx = -mx; mz = -mz; } return [b.x + mx * n, b.z + mz * n]; };
  const bed = a.y - RAIL_H, top = bed + PLAT.rise;
  // the station is built straight along the track's heading at its middle: W(t, n) is a point t along it and n out
  const c = Math.cos(a.h), sn = Math.sin(a.h), side = nx * c - nz * sn >= 0 ? 1 : -1;
  const W = (t, n) => [side * n * c + t * sn, -side * n * sn + t * c].map((v, k) => v + (k ? a.z : a.x));
  Object.assign(s, { d: near.d, x: a.x, z: a.z, tx: a.tx, tz: a.tz, nx, nz, h: a.h, bed, top, P, W, side });
  // the stairs at the platform's back end, down to the beach by the track: steps of about 16 cm, 34 cm deep
  const Ln = PLAT.len, [fx, fz] = W(-Ln / 2 - 1.5, STAIR.mid), low = Math.min(top - 0.3, Math.max(standY(fx, fz), WATER_Y + 0.05));
  const steps = Math.max(2, Math.round((top - low) / 0.16)), rise = (top - low) / steps, t0 = -Ln / 2 - (steps - 1) * STAIR.tread;
  s.stair = { low, steps, rise, t0 };
  // the walk from the sign on the land side, over the track, up the stairs, to the wait spot; its points follow the
  // floor under them (g), so the feet go up the steps one by one
  const [ex, ez] = P(-10.6, -3.2), [bx, bz] = W(t0 - 0.9, STAIR.mid), [ux, uz] = W(-Ln / 2 + 0.7, STAIR.mid), [wx, wz] = P(-1.0, 2.3);
  s.walk = [
    { x: ex, z: ez, y: standY(ex, ez), g: true },
    { x: bx, z: bz, y: low, g: true },
    { x: ux, z: uz, y: top, g: true },
    { x: wx, z: wz, y: top, g: true },
  ];
  s.entry = { x: ex, z: ez, face: Math.atan2(nx, nz) };
  s.wait = { x: wx, z: wz, y: top, face: Math.atan2(-nx, -nz) };
  // on the platform itself, a way to the train for one who walked up the stairs
  const [px, pz] = W(-3.5, (PLAT.n0 + PLAT.n1) / 2);
  s.plat = { x: px, z: pz, face: Math.atan2(-nx, -nz) };
  // where (t, n) a point is in the station's frame
  const local = (x, z) => { const dx = x - a.x, dz = z - a.z; return [dx * sn + dz * c, side * (dx * c - dz * sn)]; };
  // the floor of the platform and the stairs
  STANDS.push((x, z) => {
    const dx = x - a.x, dz = z - a.z; if (dx * dx + dz * dz > 120) return null;
    const [t, n] = local(x, z);
    if (n < PLAT.n0 || n > PLAT.n1 || t > Ln / 2 || t < t0) return null;
    if (t >= -Ln / 2) return top;
    if (n < STAIR.n0 || n > STAIR.n1) return null;
    return low + (Math.min(steps - 1, Math.floor((t - t0) / STAIR.tread)) + 1) * rise;
  });
  // what stands in the way of walkers: the platform's edges all round (but at the top of the stairs) and the stairs'
  // sides, so one goes up and down by the steps and never walks into the side of the platform
  const segs = [
    [-Ln / 2, PLAT.n0, Ln / 2, PLAT.n0], [-Ln / 2, PLAT.n1, Ln / 2, PLAT.n1], [Ln / 2, PLAT.n0, Ln / 2, PLAT.n1],
    [-Ln / 2, PLAT.n0, -Ln / 2, STAIR.n0], [-Ln / 2, STAIR.n1, -Ln / 2, PLAT.n1],
    [t0, STAIR.n0, -Ln / 2, STAIR.n0], [t0, STAIR.n1, -Ln / 2, STAIR.n1],
  ];
  const [mx, mz] = W(-1.5, (PLAT.n0 + PLAT.n1) / 2), fence = { x: mx, z: mz, r: 10.5, rail: true, f: (x, z, pad) => {
    const [t, n] = local(x, z);
    return segs.some(([t1, n1, t2, n2]) => { const dt = t2 - t1, dn = n2 - n1, l2 = dt * dt + dn * dn, k = Math.max(0, Math.min(1, ((t - t1) * dt + (n - n1) * dn) / l2)); return (t - t1 - dt * k) ** 2 + (n - n1 - dn * k) ** 2 < (pad + 0.08) ** 2; });
  } };
  const zn = zoneAt(a.x, a.z); (zn ? zn.hook.block : BLOCK).push(fence);
}
// what stands in the way of walkers: the track where it is up off the ground but too low to walk under; and, for the
// boats, the viaducts' piers and the low ends over the sea
const solid = (x, z, r) => { const zn = zoneAt(x, z); (zn ? zn.hook.block : BLOCK).push({ x, z, r, rail: true }); };
export const PIERS = [];
{
  const L = LINE, nearStop = (x, z) => STOPS.some(s => Math.hypot(x - s.x, z - s.z) < 9);
  let last = -1e9;
  for (let i = 0; i < L.n; i++) {
    const x = L.px[i], z = L.pz[i], rail = L.bed[i] + RAIL_H, floor = L.land[i] ? L.g[i] : WATER_Y;
    const up = rail - floor;
    if (L.land[i] && up > 0.55 && up < 2.6 && i % 2 === 0) solid(x, z, 1.6);
    if (!L.land[i] && rail - WATER_Y < CLEAR - 0.6 && i % 4 === 0) SEA_BLOCK.push({ x, z, r: 2.3 });
    if (up > 1.2 && i * L.ds - last > 10 && !nearStop(x, z)) {
      last = i * L.ds;
      PIERS.push({ i, x, z, h: Math.atan2(L.px[(i + 1) % L.n] - L.px[(i - 1 + L.n) % L.n], L.pz[(i + 1) % L.n] - L.pz[(i - 1 + L.n) % L.n]), top: L.bed[i] - 0.55, foot: L.land[i] ? L.g[i] - 0.3 : WATER_Y - 3.5, land: !!L.land[i] });
    }
  }
  for (const p of PIERS) { if (p.land) solid(p.x, p.z, 1.0); else SEA_BLOCK.push({ x: p.x, z: p.z, r: 1.3 }); }
}
// the highest the rails get over each sea crossing (for the tests: the boats pass under)
export const SPANS = (() => {
  const L = LINE, out = []; let cur = null;
  let k0 = 0; while (!L.land[k0]) k0++;
  for (let k = 0; k <= L.n; k++) {
    const i = (k0 + k) % L.n;
    if (!L.land[i]) { if (!cur) cur = { i0: i, top: 0 }; cur.top = Math.max(cur.top, L.bed[i] + RAIL_H - WATER_Y); cur.i1 = i; }
    else if (cur) { cur.len = ((cur.i1 - cur.i0 + L.n) % L.n) * L.ds; out.push(cur); cur = null; }
  }
  return out;
})();

// ---------- the train ----------
// the model: 1.9 long in the file with its front toward -x; S makes it 9.5 m. The three parts (engine, two coaches)
// each go on the rails on their own, so the train bends round the curves.
const S = 5;
const RAIL_FILE = -0.325;   // the rails' top in the file (the wheels' bottom)
export const PARTS = [
  { name: 'engine', x0: -0.953, x1: -0.14, wheels: ['wheelL0', 'wheelL1', 'wheelL2'] },
  { name: 'coach1', x0: -0.14, x1: 0.43, wheels: ['wheelA0', 'wheelA1'] },
  { name: 'coach2', x0: 0.43, x1: 0.953, wheels: ['wheelB0', 'wheelB1'] },
].map(p => ({ ...p, mid: (p.x0 + p.x1) / 2, back: ((p.x0 + p.x1) / 2 + 0.953) * S, half: (p.x1 - p.x0) / 2 * S }));
export const TRAIN = { len: 1.906 * S, vmax: 10, acc: 1.6, brake: 2.4, dwell: 8, look: 6 };
// the seats: four benches, two in each coach (file coordinates; face: +1 looks ahead, -1 back)
export const SEATS = [
  { part: 1, x: 0.28, face: 1, name: 'toa 1, nhìn về phía trước' },
  { part: 1, x: 0.0, face: -1, name: 'toa 1, quay lưng về đầu tàu' },
  { part: 2, x: 0.865, face: 1, name: 'toa 2, nhìn về phía trước' },
  { part: 2, x: 0.545, face: -1, name: 'toa 2, quay lưng về đầu tàu' },
];
const SEAT_Y = 0.046, SEAT_Z = 0.085;
// the train's front, when its first coach stands at a station's platform
export const FRONT_AT = s => s.d + PARTS[1].back;
// the trains on the line, one after the other: where each starts (a station) and its paint (a turn of the model's
// colours round the colour wheel: 0 keeps them). GAP_MIN: the least room a train keeps behind the one in front.
export const TRAINS = [{ start: 0, hue: 0, name: 'tàu đỏ' }, { start: 2, hue: 3.7, name: 'tàu xanh' }];
export const GAP_MIN = 12;

// ---------- building the track and the stations ----------
// sweep a cross-section (pairs [side, up]) along the line from sample i0 to i1 (inclusive), on top of the bed
function sweep(prof, i0, i1, closed = true) {
  const L = LINE, m = prof.length, pos = [], idx = [];
  const cnt = ((i1 - i0 + L.n) % L.n) + 2;
  for (let k = 0; k < cnt; k++) {
    const i = (i0 + k) % L.n, a = (i - 1 + L.n) % L.n, b = (i + 1) % L.n;
    const tx = L.px[b] - L.px[a], tz = L.pz[b] - L.pz[a], tl = Math.hypot(tx, tz) || 1, sx = tz / tl, sz = -tx / tl;
    for (const [s, u] of prof) pos.push(L.px[i] + sx * s, L.bed[i] + u, L.pz[i] + sz * s);
  }
  for (let k = 0; k < cnt - 1; k++) for (let j = 0; j < (closed ? m : m - 1); j++) {
    const a0 = k * m + j, a1 = k * m + (j + 1) % m, b0 = a0 + m, b1 = a1 + m;
    idx.push(a0, a1, b0, a1, b1, b0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const ng = g.toNonIndexed(); ng.computeVertexNormals();
  return ng;
}
// runs of samples where test(i) holds: [[i0, i1], ...] (the whole loop: [[0, n - 1]])
function runs(test) {
  const L = LINE, out = []; let s = -1;
  let start = 0; while (start < L.n && test(start)) start++;
  if (start >= L.n) return [[0, L.n - 1]];
  for (let k = 1; k <= L.n; k++) {
    const i = (start + k) % L.n;
    if (test(i)) { if (s < 0) s = i; }
    else if (s >= 0) { out.push([s, (i - 1 + L.n) % L.n]); s = -1; }
  }
  return out;
}

export function buildTrainLine(opt = {}) {
  const K = kit(THREE), { mat, mk, B, Cy, G } = K;
  const low = !!opt.low, L = LINE;
  const root = new THREE.Group(); root.name = 'trainLine';
  const live = new THREE.Group(); live.name = 'trainLive'; root.add(live);
  const signs = [];
  const gravel = mat(0xa39d94, { roughness: 1 }), conc = mat(0xeae3d3, { roughness: 0.9 }), concD = mat(0xcfc5ae, { roughness: 0.9 });
  const steel = mat(0xb9bfc9, { metalness: 0.6, roughness: 0.35 }), sleeperM = mat(0x7a5434, { roughness: 0.9 }), red = mat(0xe8484f), white = mat(0xffffff);
  const wood = mat(0xc89a62), roofM = mat(0x4aa3e8), yellow = mat(0xffd23f), pole = mat(0xf7f3ea);
  const add = (g, m, cast = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; root.add(o); return o; };

  // the gravel bed (none on the level crossings, where the road runs over)
  for (const [i0, i1] of runs(i => !inCrossing(i))) add(sweep([[-2.0, -0.35], [-1.55, 0.1], [1.55, 0.1], [2.0, -0.35]], i0, i1, false), gravel, false);
  // the viaducts: a deck under the bed, a low wall each side, and piers down to the ground or the sea floor
  const high = i => L.bed[i] - (L.land[i] ? L.g[i] : WATER_Y) > 0.7;
  for (const [i0, i1] of runs(high)) {
    add(sweep([[-2.1, -0.15], [2.1, -0.15], [2.1, -0.75], [-2.1, -0.75]], i0, i1), conc);
    for (const sd of [-1, 1]) add(sweep([[sd * 1.95, -0.15], [sd * 2.15, -0.15], [sd * 2.15, 0.5], [sd * 1.95, 0.5]], i0, i1), conc);
    for (const sd of [-1, 1]) add(sweep([[sd * 2.1, -0.75], [sd * 2.2, -0.75], [sd * 2.2, -0.2], [sd * 2.1, -0.2]], i0, i1), red, false);
  }
  for (const p of PIERS) {
    const g = G(root, [p.x, 0, p.z], [0, p.h, 0]), h = p.top - p.foot;
    mk(g, B(3.4, 0.5, 1.2), concD, [0, p.top - 0.25, 0]);
    for (const sd of [-1, 1]) mk(g, Cy(0.42, 0.52, h, 14), concD, [sd * 1.0, p.foot + h / 2, 0]);
    if (h > 3) mk(g, B(2.0, 0.35, 0.5), concD, [0, p.foot + h * 0.45, 0]);
  }
  // the sleepers and the rails
  {
    const geos = [], box = new THREE.BoxGeometry(2.7, 0.14, 0.32), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), a = {};
    for (let d = 0; d < L.len; d += low ? 1.0 : 0.7) {
      const i = Math.floor(d / L.ds) % L.n; if (inCrossing(i)) continue;
      lineAt(d, a); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), a.h);
      geos.push(box.clone().applyMatrix4(m4.compose(new THREE.Vector3(a.x, a.y - RAIL_H + 0.15, a.z), q, new THREE.Vector3(1, 1, 1))));
    }
    add(mergeGeometries(geos, false), sleeperM, false);
    for (const sd of [-1, 1]) add(sweep([[sd * GAUGE / 2 - 0.06, RAIL_H - 0.14], [sd * GAUGE / 2 + 0.06, RAIL_H - 0.14], [sd * GAUGE / 2 + 0.045, RAIL_H], [sd * GAUGE / 2 - 0.045, RAIL_H]], 0, L.n - 1), steel);
  }
  // the level crossings: a road panel between the rails and a crossbuck sign on each side
  for (const c of CROSSINGS) {
    const a = lineAt(c.d), g = G(root, [a.x, a.y - 0.05, a.z], [0, a.h, 0]), w = (c.w + 2) * L.ds;
    const asph = mat(0x5c6068, { roughness: 0.95 });
    for (const n of [-1.45, 0, 1.45]) mk(g, B(n ? 0.9 : 1.62, 0.1, w), asph, [n, 0, 0]);
    for (const sd of [-1, 1]) {
      const sx = sd * 3.6, sz = -sd * (w / 2 + 0.8), wx = a.x + Math.cos(a.h) * sx + Math.sin(a.h) * sz, wz = a.z - Math.sin(a.h) * sx + Math.cos(a.h) * sz, y = standY(wx, wz);
      const sg = G(root, [wx, y, wz], [0, a.h + PI / 2, 0]);
      mk(sg, Cy(0.06, 0.06, 2.6, 8), white, [0, 1.3, 0]);
      for (const r of [0.7, -0.7]) mk(sg, B(1.3, 0.2, 0.05), red, [0, 2.35, 0.05], [0, 0, r]);
      mk(sg, Cy(0.16, 0.16, 0.06, 14), red, [0, 1.75, 0.07], [PI / 2, 0, 0]);
    }
  }
  // the stations
  for (const s of STOPS) {
    const g = G(root, [s.x, 0, s.z], [0, s.h, 0]);
    const side = s.nx * Math.cos(s.h) - s.nz * Math.sin(s.h) >= 0 ? 1 : -1;   // which local x is the sea side
    const nm = (PLAT.n0 + PLAT.n1) / 2, W = PLAT.n1 - PLAT.n0, Ln = PLAT.len;
    // how far down the floor goes under the platform (the beach slopes away)
    let low0 = s.bed; for (const t of [-Ln / 2, 0, Ln / 2]) for (const n of [PLAT.n0, PLAT.n1]) { const [x, z] = s.P(t, n); low0 = Math.min(low0, groundUnder(x, z)); }
    const hb = s.top - low0 + 0.4;
    mk(g, B(W, hb, Ln), conc, [side * nm, s.top - hb / 2, 0]);
    mk(g, B(W + 0.04, 0.1, Ln + 0.04), mat(0xd8c9a8), [side * nm, s.top - 0.04, 0]);
    mk(g, B(0.3, 0.02, Ln), yellow, [side * (PLAT.n0 + 0.3), s.top + 0.02, 0]);
    // the stairs at the back end, down to the beach by the track: a block for each step, from the ground up, and a
    // hand rail on each side
    const st = s.stair, SW = STAIR.n1 - STAIR.n0;
    for (let k = 1; k < st.steps; k++) {
      const y = st.low + k * st.rise, ta = st.t0 + (k - 1) * STAIR.tread, tb = -Ln / 2;
      let under = y; for (const t of [ta, tb]) for (const n of [STAIR.n0, STAIR.n1]) { const [x, z] = s.W(t, n); under = Math.min(under, groundUnder(x, z)); }
      const hk = y - under + 0.3;
      mk(g, B(SW, hk, tb - ta), conc, [side * STAIR.mid, y - hk / 2, (ta + tb) / 2]);
      mk(g, B(SW + 0.02, 0.03, 0.05), yellow, [side * STAIR.mid, y + 0.005, ta + 0.03]);
    }
    for (const n of [STAIR.n0 + 0.06, STAIR.n1 - 0.06]) {
      const ta = st.t0 + 0.1, tb = -Ln / 2 + 0.25, ya = st.low + st.rise + 0.9, yb = s.top + 0.9, len = Math.hypot(tb - ta, yb - ya);
      const rail = mk(g, B(0.07, 0.07, len), pole, [side * n, (ya + yb) / 2, (ta + tb) / 2]); rail.rotation.x = -Math.atan2(yb - ya, tb - ta);
      for (const [t, y] of [[ta, ya], [(ta + tb) / 2, (ya + yb) / 2], [tb, yb]]) {
        const k = Math.max(1, Math.min(st.steps, Math.floor((t - st.t0) / STAIR.tread) + 1)), fy = t >= -Ln / 2 ? s.top : st.low + k * st.rise;
        mk(g, Cy(0.035, 0.035, y - fy, 6), pole, [side * n, (y + fy) / 2, t]);
      }
    }
    // a railing on the sea edge, posts and a roof over the middle
    mk(g, B(0.08, 0.08, Ln), pole, [side * (PLAT.n1 - 0.08), s.top + 0.95, 0]);
    for (let t = -Ln / 2 + 0.3; t <= Ln / 2; t += 1.7) mk(g, Cy(0.04, 0.04, 0.95, 6), pole, [side * (PLAT.n1 - 0.08), s.top + 0.47, t]);
    for (const t of [-3.2, 3.2]) mk(g, Cy(0.1, 0.1, 2.9, 10), pole, [side * (PLAT.n1 - 0.5), s.top + 1.45, t]);
    const roof = mk(g, B(W + 0.6, 0.18, 9.5), roofM, [side * (nm + 0.1), s.top + 2.95, 0]); roof.rotation.z = side * 0.1;
    for (let k = -2; k <= 2; k++) mk(g, B(W + 0.65, 0.19, 0.5), white, [side * (nm + 0.1), s.top + 2.955, k * 2]).rotation.z = side * 0.1;
    // benches facing the track
    for (const t of [-4.2, 4.2]) { mk(g, B(0.5, 0.08, 1.6), wood, [side * (PLAT.n1 - 0.75), s.top + 0.45, t]); mk(g, B(0.08, 0.45, 1.6), wood, [side * (PLAT.n1 - 0.5), s.top + 0.7, t]); for (const k of [-0.6, 0.6]) mk(g, B(0.4, 0.42, 0.08), wood, [side * (PLAT.n1 - 0.75), s.top + 0.21, t + k]); }
    // the name board under the roof, read from the track and from the sea
    const [bx, bz] = s.P(0, PLAT.n1 - 0.5);
    mk(root, B(0.06, 0.62, 3.2), mat(0x3a8fd0), [bx, s.top + 2.4, bz], [0, s.h, 0]);
    for (const k of [1, -1]) signs.push({ x: bx - s.nx * 0.04 * k, y: s.top + 2.4, z: bz - s.nz * 0.04 * k, ry: Math.atan2(-s.nx * k, -s.nz * k), w: 3.1, h: 0.55, text: 'Ga ' + s.name, sub: null });
    // the sign by the way in, on the land side
    const [sgx, sgz] = s.P(-12.2, -3.2), sgy = standY(sgx, sgz), fy = Math.atan2(s.nx, s.nz) + PI;
    mk(root, Cy(0.06, 0.06, 2.2, 8), pole, [sgx, sgy + 1.1, sgz]);
    mk(root, B(1.5, 0.5, 0.08), mat(0xff6f91), [sgx, sgy + 2.05, sgz], [0, fy, 0]);
    for (const k of [1, -1]) signs.push({ x: sgx + Math.sin(fy) * 0.05 * k, y: sgy + 2.05, z: sgz + Math.cos(fy) * 0.05 * k, ry: fy + (k < 0 ? PI : 0), w: 1.4, h: 0.44, text: 'Ga tàu', sub: null });
  }

  // ---------- the trains' parts, filled in when the model has loaded (one set for each train) ----------
  const trains = TRAINS.map((T, n) => {
    const parts = PARTS.map(p => {
      const grp = new THREE.Group(); grp.name = `train${n}-${p.name}`; grp.rotation.order = 'YXZ'; live.add(grp);
      // file frame inside: front (-x) turned to +z, the rails' top at the group's origin, the part's middle at 0
      const inner = new THREE.Group(); inner.rotation.y = PI / 2; inner.scale.setScalar(S); grp.add(inner);
      const fr = new THREE.Group(); fr.position.set(-p.mid, -RAIL_FILE, 0); inner.add(fr);
      return { grp, fr, wheels: [] };
    });
    const seats = SEATS.map(s => {
      const fr = parts[s.part].fr, mk2 = z => { const m = new THREE.Object3D(); m.position.set(s.x, SEAT_Y, z); m.rotation.y = s.face > 0 ? -PI / 2 : PI / 2; fr.add(m); return m; };
      return { ...s, girl: mk2(s.face > 0 ? SEAT_Z : -SEAT_Z), pet: mk2(s.face > 0 ? -SEAT_Z : SEAT_Z) };
    });
    const chimney = new THREE.Object3D(); chimney.position.set(-0.745, 0.36, 0); parts[0].fr.add(chimney);
    return { parts, seats, chimney };
  });
  root.userData = { live, signs, trains, parts: trains[0].parts, seats: trains[0].seats, chimney: trains[0].chimney, anim: [] };
  return root;
}

// the model: split the body into the engine and the coaches, each with its wheels on their own axles
async function loadTrain(stage, ud) {
  const M = SCENE_MODELS.train; if (!M || !M.data) return;
  const loader = stage.loader || (stage.loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder));
  const src = M.data;
  const gltf = await new Promise((res, rej) => loader.parse(src.buffer.slice(src.byteOffset, src.byteOffset + src.byteLength), '', res, rej));
  let tex = null;
  if (typeof M.texture === 'string') { tex = await new THREE.TextureLoader().loadAsync(M.texture); tex.flipY = false; }
  else if (M.texture) { tex = new THREE.DataTexture(M.texture.rgba, M.texture.size, M.texture.size, THREE.RGBAFormat); tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true; }
  if (tex) { tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; }
  // each train its own paint: the model's own colours, then turned round the colour wheel (TRAINS[n].hue)
  const mats = TRAINS.map(T => { const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5, metalness: 0.08 }); if (T.hue) hueTurn(m, T.hue); return m; });
  const sc = gltf.scene; sc.updateMatrixWorld(true);
  // a mesh's geometry in the file's frame, as plain floats
  const flat = o => {
    const g = o.geometry, out = new THREE.BufferGeometry();
    for (const k of ['position', 'normal', 'uv']) {
      const a = g.attributes[k]; if (!a) continue;
      const arr = new Float32Array(a.count * a.itemSize);
      const get = [a.getX, a.getY, a.getZ, a.getW];   // these undo the packing (normalized, interleaved)
      for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) arr[i * a.itemSize + c] = get[c].call(a, i);
      out.setAttribute(k, new THREE.BufferAttribute(arr, a.itemSize));
    }
    if (g.index) out.setIndex(Array.from(g.index.array));
    out.applyMatrix4(o.matrixWorld);
    out.computeVertexNormals();
    return out;
  };
  const body = sc.getObjectByName('body');
  if (body) {
    const g = flat(body), pos = g.attributes.position, idx = g.index.array, lists = PARTS.map(() => []);
    for (let t = 0; t < idx.length; t += 3) {
      const cx = (pos.getX(idx[t]) + pos.getX(idx[t + 1]) + pos.getX(idx[t + 2])) / 3;
      const k = PARTS.findIndex(p => cx < p.x1); lists[k < 0 ? PARTS.length - 1 : k].push(idx[t], idx[t + 1], idx[t + 2]);
    }
    PARTS.forEach((p, k) => {
      const pg = g.clone(); pg.setIndex(lists[k]);
      ud.trains.forEach((t, n) => { const m = new THREE.Mesh(pg, mats[n]); m.castShadow = true; m.receiveShadow = true; t.parts[k].fr.add(m); });
    });
  }
  PARTS.forEach((p, k) => {
    for (const name of p.wheels) {
      const o = sc.getObjectByName(name); if (!o) continue;
      const g = flat(o); g.computeBoundingBox();
      const bb = g.boundingBox, c = new THREE.Vector3(); bb.getCenter(c); c.z = 0;
      g.translate(-c.x, -c.y, 0);
      ud.trains.forEach((t, n) => {
        const pivot = new THREE.Group(); pivot.position.copy(c); t.parts[k].fr.add(pivot);
        const m = new THREE.Mesh(g, mats[n]); m.castShadow = true; pivot.add(m);
        t.parts[k].wheels.push({ pivot, r: (bb.max.y - bb.min.y) / 2 * S });
      });
    }
  });
}

// ---------- running it ----------
const _a = {}, _b = {}, _v = new THREE.Vector3(), _w = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

// one train on the line: where it is, how fast, where it stops next, its parts, seats and chimney
class Train {
  constructor(mod, set, n) {
    const T = TRAINS[n];
    this.mod = mod; this.n = n; this.name = T.name;
    this.parts = set.parts; this.seats = set.seats; this.chimney = set.chimney;
    // it starts at its station, waiting (the second a little longer, so they leave one after the other)
    this.at = T.start; this.next = (T.start + 1) % STOPS.length; this.v = 0; this.dwell = 4 + n * 3; this.hold = false;
    this.d = FRONT_AT(STOPS[T.start]); this.smokeT = 0; this.spin = 0; this.stopped = false; this.waitT = false;
    // where it stands in the way (moved as it goes)
    this.blocks = [0, 1, 2, 3].map(() => ({ x: 1e6, z: 1e6, r: 1.5, train: true }));
  }
  stopAt() { return this.dwell > 0 ? this.at : -1; }
  // the room on the line between this train's front and the back of the one in front of it
  gapAhead() {
    let g = Infinity;
    for (const o of this.mod.trains) if (o !== this) g = Math.min(g, wrapD(o.d - TRAIN.len - this.d));
    return g;
  }
  // something on the track ahead of the engine (the girl, her pet, a car, a child): it waits for them
  blockedAhead() {
    // (not her while she waits on a platform, rides or gets off: then she is beside the track or on a train)
    const S = this.mod.st, pts = [], on = S.rides && S.rides.on, hers = on && on.r.mod === this.mod && ['wait', 'ride', 'off'].includes(on.phase);
    if (S.player && !hers) pts.push(S.player.position, S.pen && S.pen.position);
    if (S.car && S.car.blocks) pts.push(...S.car.blocks);
    if (S.aicars && S.aicars.blocks) pts.push(...S.aicars.blocks);
    if (S.crowd && S.crowd.kids) for (const k of S.crowd.kids) pts.push(k);
    if (S.kids && S.kids.kids) for (const k of S.kids.kids) pts.push(k);
    const look = this.v * this.v / (2 * TRAIN.brake) + TRAIN.look;
    for (let s = 0.5; s < look; s += 1) {
      lineAt(this.d + s, _a);
      for (const p of pts) { if (!p) continue; const dx = p.x - _a.x, dz = p.z - _a.z; if (dx * dx + dz * dz < 4 && (p.y == null || Math.abs(p.y - _a.y) < 2.5)) return true; }
    }
    return false;
  }
  update(dt, on) {
    const mod = this.mod, riding = on && on.train === this && on.phase === 'ride' && on.seated;
    let move = 0;
    if (this.dwell > 0) {
      // waits while someone gets on or off, and while she is on her way to catch it
      if (!this.hold) this.dwell -= dt;
      if (on && on.r && on.r.mod === mod && on.stop === this.at && ['walk', 'wait'].includes(on.phase) && !on.train && this.dwell < 1.5) this.dwell = 1.5;
      // the train in front still at the next station or just past it: it waits here, its doors open
      if (this.dwell < 0.5 && this.gapAhead() < GAP_MIN + 6 && wrapD(FRONT_AT(STOPS[this.next]) - this.d) > this.gapAhead()) {
        this.dwell = 0.5; if (riding && !this.waitT) mod.say(`Chờ ${this.other().name} chạy trước một chút`); this.waitT = true;
      }
      if (this.dwell <= 0) {
        this.dwell = 0; this.v = 0; this.waitT = false;
        if (riding) mod.say(`Tàu chạy rồi! Ga sau: ${STOPS[this.next].name}`);
      }
    } else {
      const target = FRONT_AT(STOPS[this.next]);
      let left = wrapD(target - this.d); if (left > LINE.len - 1) left = 0;
      // stops short of the next station, and of the train in front with room to spare
      const room = Math.min(left, Math.max(0, this.gapAhead() - GAP_MIN));
      const vStop = Math.sqrt(2 * TRAIN.brake * room);
      const stop = this.blockedAhead();
      if (stop && !this.stopped && riding) mod.say('Có ai đó trên đường ray, tàu dừng chờ một chút');
      this.stopped = stop;
      const goal = stop ? 0 : Math.min(TRAIN.vmax, room < left ? vStop : vStop + 0.3);
      this.v = goal > this.v ? Math.min(goal, this.v + TRAIN.acc * dt) : Math.max(goal, this.v - TRAIN.brake * 2.2 * dt);
      move = Math.max(0, Math.min(room < left ? room : left, this.v * dt));
      this.d = wrapD(this.d + move);
      if (left - move < 0.02) {
        this.d = wrapD(target); this.v = 0; this.at = this.next; this.next = (this.next + 1) % STOPS.length; this.dwell = TRAIN.dwell;
        if (riding) mod.say(`Tới ga ${STOPS[this.at].name}. Bấm "Xuống ${STOPS[this.at].name}" nếu bé muốn xuống`);
      }
    }
    this.spin += move;
    this.place();
    this.smoke(dt);
  }
  other() { return this.mod.trains.find(o => o !== this) || this; }
  // each part on the rails at its own place: level between its two ends, turned along the curve, tipped on slopes
  place() {
    this.parts.forEach((pt, k) => {
      const P = PARTS[k], c = this.d - P.back, e = P.half * 0.8;
      lineAt(c + e, _a); lineAt(c - e, _b);
      pt.grp.position.set((_a.x + _b.x) / 2, (_a.y + _b.y) / 2, (_a.z + _b.z) / 2);
      pt.grp.rotation.set(-Math.atan2(_a.y - _b.y, Math.hypot(_a.x - _b.x, _a.z - _b.z)), Math.atan2(_a.x - _b.x, _a.z - _b.z), 0);
      for (const w of pt.wheels) w.pivot.rotation.z = this.spin / w.r;
      if (k === 0) { this.blocks[0].x = _a.x; this.blocks[0].z = _a.z; this.blocks[1].x = _b.x; this.blocks[1].z = _b.z; }
      else { this.blocks[k + 1].x = pt.grp.position.x; this.blocks[k + 1].z = pt.grp.position.z; }
    });
  }
  // grey smoke from the chimney while it goes (more when it pulls away), a little white steam when it stands
  smoke(dt) {
    const st = this.mod.st; if (!st.spawn) return;
    const moving = this.v > 0.3, rate = moving ? 5 + this.v * 1.1 : (this.dwell > 0 ? 1.2 : 0);
    this.smokeT += dt * rate;
    if (this.smokeT < 1) return;
    this.chimney.getWorldPosition(_v);
    lineAt(this.d, _a);
    while (this.smokeT >= 1) {
      this.smokeT -= 1;
      const back = -this.v * 0.55;
      const vel = new THREE.Vector3(_a.tx * back + (Math.random() - 0.5) * 0.6, 1.6 + Math.random() * 0.8, _a.tz * back + (Math.random() - 0.5) * 0.6);
      st.spawn(moving ? 'smoke' : 'puff', _v.clone().add(_w.set((Math.random() - 0.5) * 0.2, 0, (Math.random() - 0.5) * 0.2)), vel, 1.8 + Math.random() * 0.8, 0.9 + Math.random() * 0.5, true);
    }
  }
}

// the ride: the trains, and her trips on them (she catches whichever comes in first at her station)
export class TrainMod {
  constructor(stage, line) {
    this.st = stage; this.line = line; const ud = line.userData;
    this.trains = ud.trains.map((set, n) => new Train(this, set, n));
    this.seatI = 0; this.cur = null;
    // where the trains stand in the way (added to the lists after the walkers' paths were worked out)
    this.blocks = this.trains.flatMap(t => t.blocks);
    this.blocksIn = false;
    for (const t of this.trains) t.place();
    this.ready = loadTrain(stage, ud).then(() => { for (const t of this.trains) t.place(); }).catch(e => console.warn('Không tải được tàu hỏa', e));
  }
  // the train she is on (or about to get on), else the first: for the views and the old single-train callers
  get T() { return this.cur || this.trains[0]; }
  get d() { return this.T.d; }
  get v() { return this.T.v; }
  get at() { return this.T.at; }
  get dwell() { return this.T.dwell; }
  get parts() { return this.T.parts; }
  get seats() { return this.T.seats; }
  say(m) { if (this.st.onSay) this.st.onSay(m); }
  rides() {
    return STOPS.flatMap((s, i) => [
      { id: 'train', i, name: 'tàu', label: 'Đi tàu', entry: [s.entry.x, s.entry.z], r: 2.2, face: s.entry.face, stop: s },
      // up on the platform, having walked up the stairs
      { id: 'train', i, name: 'tàu', label: 'Chờ tàu', entry: [s.plat.x, s.plat.z], r: 1.3, face: s.plat.face, stop: s, plat: true },
    ]);
  }
  // the train standing at station i, if any
  trainAt(i, minDwell = 0) { return this.trains.find(t => t.stopAt() === i && t.dwell > minDwell) || null; }
  stopAt() { return this.T.stopAt(); }

  // ---------- the trips ----------
  board(on, r) {
    const s = STOPS[r.i], P = this.st.player.position;
    on.phase = 'walk'; on.c = 0; on.stop = r.i; on.pose = null; on.petPose = null; on.canLeave = false; on.lerp = 0.7;
    // from the sign, the whole way up; from the platform, just over to the wait spot (and back to the platform)
    on.plat = !!r.plat;
    on.path = r.plat ? [{ x: P.x, z: P.z, y: P.y, g: true }, s.walk[s.walk.length - 1]] : s.walk;
    on.train = null; this.cur = null;
  }
  exit(on) { const s = STOPS[on.stop]; return on.plat ? { x: s.plat.x, z: s.plat.z, face: s.plat.face + PI } : { x: s.entry.x, z: s.entry.z, face: s.entry.face + PI }; }
  hint(on) {
    if (on.phase === 'wait') return 'Thôi không đi';
    if (on.phase !== 'ride' || !on.seated || !on.train) return null;
    if (on.train.dwell > 0) return 'Xuống ' + STOPS[on.train.at].name;
    return 'Đổi chỗ ngồi';
  }
  press(on) {
    if (on.phase === 'wait') { this.walkBack(on); return true; }
    if (on.phase === 'ride') {
      if (!on.seated) return true;
      if (on.train.dwell > 0) { this.getOff(on); return true; }
      this.sit(on, (this.seatI + 1) % SEATS.length);
      return true;
    }
    return true;
  }
  // a tap on a coach: sit there (or, waiting on the platform, sit there when the train comes)
  tap(on, ray) {
    if (on.phase !== 'ride' && on.phase !== 'wait') return false;
    const list = on.phase === 'ride' && on.train ? [on.train] : this.trains;
    const hit = ray.intersectObjects(list.flatMap(t => t.parts.map(p => p.grp)), true)[0]; if (!hit) return false;
    let best = -1, bd = 1e9;
    for (const t of list) t.seats.forEach((s, i) => { s.girl.getWorldPosition(_v); const d = _v.distanceTo(hit.point); if (d < bd) { bd = d; best = i; } });
    if (best < 0) return false;
    if (on.phase === 'wait') { this.seatI = best; this.say('Bé sẽ ngồi ' + SEATS[best].name); }
    else if (on.seated) this.sit(on, best);
    return 'ride';
  }
  sit(on, i) {
    const S = this.st;
    this.seatI = i; const s = on.train.seats[i];
    on.girl = s.girl; on.pet = s.pet; on.pose = 'chair'; on.petPose = 'sit';
    on.from = { g: S.player.position.clone(), gq: S.player.quaternion.clone(), p: S.pen.position.clone(), pq: S.pen.quaternion.clone() };
    on.t = 0; on.lerp = 0.7; on.seated = false;
    this.say('Bé ngồi ' + SEATS[i].name);
  }
  walkBack(on) {
    on.phase = 'back'; on.c = 0; on.t = 0; on.pose = null; on.petPose = null; on.girl = null; on.pet = null;
    const s = STOPS[on.stop];
    on.path = on.plat ? [s.walk[s.walk.length - 1], { x: s.plat.x, z: s.plat.z, y: s.top, g: true }] : [...s.walk].reverse();
  }
  getOff(on) {
    const S = this.st, t = on.train, s = STOPS[t.at];
    on.stop = t.at; on.phase = 'off'; on.t = 0; on.pose = null; on.petPose = null;
    on.offFrom = { g: S.player.position.clone(), p: S.pen.position.clone() };
    t.hold = true;
    this.say(`Tới ${s.name} rồi!`);
  }
  // along a walk (points with heights) at a speed: true at its end
  follow(on, dt, speed) {
    const S = this.st, P = S.player, path = on.path;
    let left = speed * dt;
    while (left > 0 && on.c < path.length - 1) {
      const i = Math.floor(on.c), a = path[i], b = path[i + 1], len = Math.hypot(b.x - a.x, b.z - a.z) || 0.01;
      const room = (1 - (on.c - i)) * len;
      if (left >= room) { on.c = i + 1; left -= room; } else { on.c += left / len; left = 0; }
    }
    const i = Math.min(path.length - 2, Math.floor(on.c)), f = Math.min(1, on.c - i), a = path[i], b = path[i + 1];
    _v.set(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, a.z + (b.z - a.z) * f);
    // on the floor under the feet (up the stairs step by step), or, where the walk says, along its own heights
    const g = a.g && b.g;
    if (g) _v.y = standY(_v.x, _v.z);
    // over the rails: a little step up onto them
    const n = nearestOnLine(_v.x, _v.z); if (n.off < 1.5) { lineAt(n.d, _a); _v.y = Math.max(_v.y, _a.y - RAIL_H + 0.1); }
    if (on.t < 0.35) P.position.lerp(_v, Math.min(1, on.t / 0.35));
    else if (g) { const y = P.position.y + (_v.y - P.position.y) * Math.min(1, dt * 14); P.position.copy(_v); P.position.y = y; }
    else P.position.copy(_v);
    const face = Math.atan2(b.x - a.x, b.z - a.z);
    P.quaternion.setFromAxisAngle(UP, face);
    S.walk.dist += dt * speed; S.walk.v = 0.6;
    // the pet a step behind
    _w.set(_v.x - Math.sin(face) * 0.9, _v.y, _v.z - Math.cos(face) * 0.9);
    if (g) _w.y = standY(_w.x, _w.z);
    S.rides.petFollow(_w, face, dt);
    return on.c >= path.length - 1;
  }
  step(dt, on) {
    const S = this.st, P = S.player, s = STOPS[on.stop];
    if (on.phase === 'walk') {
      if (this.follow(on, dt, 2.2)) { on.phase = 'wait'; on.t = 0; if (!this.trainAt(on.stop)) this.say('Tàu sắp tới. Chạm vào một toa để chọn chỗ ngồi nhé'); }
      return true;
    }
    if (on.phase === 'back') {
      if (this.follow(on, dt, 2.2)) S.rides.leave();
      return true;
    }
    if (on.phase === 'wait') {
      P.position.set(s.wait.x, s.wait.y, s.wait.z);
      P.quaternion.setFromAxisAngle(UP, s.wait.face);
      const px = s.wait.x - s.tx * 1.0 + s.nx * 0.3, pz = s.wait.z - s.tz * 1.0 + s.nz * 0.3;
      S.pen.position.lerp(_v.set(px, s.wait.y, pz), Math.min(1, dt * 5)); S.pen.quaternion.identity(); S.petRoot.rotation.y = s.wait.face;
      // a train is in and stopped here: on she gets
      const t = this.trainAt(on.stop, 1.0);
      if (t) {
        on.phase = 'ride'; on.train = t; this.cur = t; t.hold = true;
        this.say('Lên ' + t.name + '!');
        this.sit(on, this.seatI);
      }
      return true;
    }
    if (on.phase === 'ride') {
      const t = on.train;
      if (!on.seated && on.t > on.lerp + 0.15) { on.seated = true; t.hold = false; if (t.dwell > 0 && t.dwell < 2) t.dwell = 2; }
      return false;   // Rides puts them on their seat markers
    }
    if (on.phase === 'off') {
      // a hop from the coach onto the platform
      const k = Math.min(1, on.t / 0.7), e = k * k * (3 - 2 * k);
      _v.set(s.wait.x, s.wait.y, s.wait.z);
      P.position.lerpVectors(on.offFrom.g, _v, e); P.position.y += Math.sin(e * PI) * 0.4;
      P.quaternion.setFromAxisAngle(UP, s.wait.face + PI);
      _w.set(s.wait.x - s.tx * 1.0 + s.nx * 0.3, s.wait.y, s.wait.z - s.tz * 1.0 + s.nz * 0.3);
      S.pen.position.lerpVectors(on.offFrom.p, _w, e); S.pen.quaternion.identity();
      if (k >= 1) { on.train.hold = false; on.train = null; this.walkBack(on); }
      return true;
    }
    return false;
  }
  left() { for (const t of this.trains) t.hold = false; this.cur = null; }

  // ---------- every frame: the trains go round one after the other, stopping at each station ----------
  update(dt, on) {
    if (!this.blocksIn) {
      // join the lists of things in the way (after the walkers' maps were made, so they are not walls in them)
      this.blocksIn = true; BLOCK.push(...this.blocks); for (const zn of ZONES) zn.hook.block.push(...this.blocks);
    }
    const mine = on && on.r && on.r.mod === this ? on : null;
    for (const t of this.trains) t.update(dt, mine);
  }
}
