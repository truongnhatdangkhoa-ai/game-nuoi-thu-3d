// The shuttle train ("tàu trung chuyển"): a little toy train on a raised track that loops round the home island
// and stops at a station on every island (home, fishing, amusement park, snow). Each station is a platform up on
// the track with a spiral stair down to the ground. The train goes round all the time, stopping at each station;
// the girl climbs the stair, waits on the platform, sits in the first coach with her pet, and gets off at any stop.
// The layout is set when this file loads; buildTrainLine makes the meshes and TrainMod (a ride mod, see
// islerides.js) runs the trips.
import * as THREE from 'three';
import { HOME, FISH, PARK, SNOW, WATER_Y, BLOCK, BRIDGES, zoneAt, standY, walkable, swimAt, onBridge } from './island.js';
import { kit } from './pets.js';
import { fuseGroup } from './util3d.js';

const PI = Math.PI;

// ---------- the line ----------
export const RAIL_Y = 6.0;                 // top of the rails, above the sea
export const DECK = RAIL_Y + 0.55;          // the platforms' floor
// the way round, through the four stations (index into VIA): home north, fishing north-east,
// amusement park north-east, snow south-west; the other points keep it over the sea and over the bridges' middles
const VIA = [[0, -23], [-22, -29], [-42, -17], [-31, 1], [-22, 22], [0, 30], [13, 37], [33, 31], [45, 21], [33, 0], [27, -21]];
export const STOPS = [
  { id: 'home', name: 'Đảo Nhà', via: 0, isl: HOME },
  { id: 'fish', name: 'Đảo Câu Cá', via: 2, isl: FISH },
  { id: 'park', name: 'Đảo Vui Chơi', via: 6, isl: PARK },
  { id: 'snow', name: 'Đảo Tuyết', via: 8, isl: SNOW },
];
const curve = new THREE.CatmullRomCurve3(VIA.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal');
const STEP = 0.25;
export const LINE = (() => {
  const len = curve.getLength(), n = Math.ceil(len / STEP), px = new Float32Array(n + 1), pz = new Float32Array(n + 1);
  for (let i = 0; i <= n; i++) { const p = curve.getPointAt(i / n); px[i] = p.x; pz[i] = p.z; }
  return { len, n, px, pz, ds: len / n };
})();
const wrapD = d => ((d % LINE.len) + LINE.len) % LINE.len;
// a point on the line at distance d: position, heading (h: the way it goes, as a yaw) and the unit tangent
export function lineAt(d, out = {}) {
  const L = LINE, f = wrapD(d) / L.ds, i = Math.min(L.n - 1, Math.floor(f)), k = f - i;
  const x = L.px[i] + (L.px[i + 1] - L.px[i]) * k, z = L.pz[i] + (L.pz[i + 1] - L.pz[i]) * k;
  const j0 = (i - 2 + L.n) % L.n, j1 = (i + 3) % L.n, tx = L.px[j1] - L.px[j0], tz = L.pz[j1] - L.pz[j0], tl = Math.hypot(tx, tz) || 1;
  out.x = x; out.z = z; out.tx = tx / tl; out.tz = tz / tl; out.h = Math.atan2(out.tx, out.tz);
  return out;
}
// the stations: where on the line (d), which side the platform is (sx, sz: toward the island), the stair tower,
// where you stand to wait, and the foot of the stair (entry)
const PLAT = { len: 10, w: 2.3, off: 2.5 };
export const STAIR_T = { r: 1.35, turn: PI * 2.25, steps: 30 };
for (const s of STOPS) {
  const [vx, vz] = VIA[s.via];
  let best = 0, bd = 1e9;
  for (let i = 0; i < LINE.n; i++) { const dd = (LINE.px[i] - vx) ** 2 + (LINE.pz[i] - vz) ** 2; if (dd < bd) { bd = dd; best = i; } }
  s.d = best * LINE.ds;
  const a = lineAt(s.d);
  let sx = a.tz, sz = -a.tx;
  if ((s.isl.x - a.x) * sx + (s.isl.z - a.z) * sz < 0) { sx = -sx; sz = -sz; }
  Object.assign(s, { x: a.x, z: a.z, tx: a.tx, tz: a.tz, sx, sz });
  // the platform runs along the track on the island side; the stair tower stands past its far end
  s.plat = { x: a.x + sx * PLAT.off, z: a.z + sz * PLAT.off };
  const ex = -a.tx, ez = -a.tz;      // the tower is behind the platform (where the train comes from)
  s.tower = { x: s.plat.x + ex * (PLAT.len / 2 + STAIR_T.r + 0.15) + sx * 0.9, z: s.plat.z + ez * (PLAT.len / 2 + STAIR_T.r + 0.15) + sz * 0.9 };
  s.ground = standY(s.tower.x, s.tower.z);
  // the stair starts on the ground on the island side of the tower and ends at the top facing the platform
  s.a1 = Math.atan2(-ex, -ez);                    // top: toward the platform
  s.a0 = s.a1 - STAIR_T.turn;                     // bottom (turning anticlockwise as it climbs)
  const fx = s.tower.x + Math.sin(s.a0) * (STAIR_T.r + 1.0), fz = s.tower.z + Math.cos(s.a0) * (STAIR_T.r + 1.0);
  s.foot = { x: fx, z: fz, face: Math.atan2(s.tower.x - fx, s.tower.z - fz) };
  s.wait = { x: s.plat.x - sx * 0.35 + ex * 1.2, z: s.plat.z - sz * 0.35 + ez * 1.2, face: Math.atan2(-sx, -sz) };
}
// a point on a station's stair: f 0 (ground) to 1 (platform)
export function stairOf(s, f, out = new THREE.Vector3()) {
  const a = s.a0 + f * STAIR_T.turn, r = STAIR_T.r * 0.62;
  return out.set(s.tower.x + Math.sin(a) * r, s.ground + f * (DECK - s.ground), s.tower.z + Math.cos(a) * r);
}

// ---------- the pillars ----------
// one every 9 m or so; none on a bridge or at a gate. The ones on land are solid (added to the blockers).
export const PILLARS = (() => {
  const out = [], a = {};
  const nearStop = (x, z) => STOPS.some(s => Math.hypot(x - s.plat.x, z - s.plat.z) < PLAT.len / 2 + 1 || Math.hypot(x - s.tower.x, z - s.tower.z) < STAIR_T.r + 1.6);
  const nearGate = (x, z) => BRIDGES.some(b => Math.hypot(x - b.gate.x, z - b.gate.z) < 6 || Math.hypot(x - b.x0, z - b.z0) < 4);
  for (let d = 4; d < LINE.len - 4; d += 9) {
    let ok = null;
    for (const k of [0, 1.5, -1.5, 3, -3]) {
      lineAt(d + k, a);
      if (onBridge(a.x, a.z) || nearGate(a.x, a.z) || nearStop(a.x, a.z)) continue;
      ok = { x: a.x, z: a.z, h: a.h }; break;
    }
    if (!ok) continue;
    ok.land = walkable(ok.x, ok.z) && !swimAt(ok.x, ok.z);
    ok.y0 = ok.land ? standY(ok.x, ok.z) - 0.2 : WATER_Y - 1.2;
    out.push(ok);
  }
  return out;
})();
for (const p of PILLARS) if (p.land) { const zn = zoneAt(p.x, p.z); (zn ? zn.hook.block : BLOCK).push({ x: p.x, z: p.z, r: 0.5 }); }
for (const s of STOPS) { const zn = zoneAt(s.tower.x, s.tower.z); (zn ? zn.hook.block : BLOCK).push({ x: s.tower.x, z: s.tower.z, r: STAIR_T.r + 0.15 }); }

// ---------- the train ----------
export const TRAIN = { cars: 3, gap: 4.6, vmax: 9, acc: 2.2, brake: 2.0, dwell: 7 };
// the coach she rides (car 1) lines up with the platform's middle when the train stops
const STOP_AHEAD = TRAIN.gap;

// sweep a cross-section (pairs [side, up], drawn as a closed ring) along the line, from y0
function sweep(prof, y0, step = 1) {
  const n = Math.ceil(LINE.len / step), m = prof.length, pos = [], idx = [], a = {};
  for (let i = 0; i <= n; i++) {
    lineAt(i * step, a);
    const sx = a.tz, sz = -a.tx;
    for (const [s, u] of prof) pos.push(a.x + sx * s, y0 + u, a.z + sz * s);
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const a0 = i * m + j, a1 = i * m + (j + 1) % m, b0 = a0 + m, b1 = a1 + m;
    idx.push(a0, b0, a1, a1, b0, b1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  // flat-ish shading: split later by computeVertexNormals on an unindexed copy
  const ng = g.toNonIndexed(); ng.computeVertexNormals();
  return ng;
}

export function buildTrainLine(opt = {}) {
  const K = kit(THREE), { mat, mk, B, Cy, Co, S, G } = K;
  const low = !!opt.low;
  const root = new THREE.Group(); root.name = 'trainLine';
  const live = new THREE.Group(); live.name = 'trainLive'; root.add(live);
  const signs = [];
  const conc = mat(0xf2ead8, { roughness: 0.9 }), concD = mat(0xd9ccb0), rail = mat(0xb9bfc9, { metalness: 0.6, roughness: 0.35 });
  const sleeperM = mat(0x8a5a36), trim = mat(0xff6f91), roofM = mat(0x4aa3e8), roofW = mat(0xffffff), pole = mat(0xf7f3ea), wood = mat(0xc89a62);

  // the track: a cream deck with pink edges, two rails on sleepers
  const deck = new THREE.Mesh(sweep([[-1.3, -0.15], [1.3, -0.15], [1.3, -0.6], [-1.3, -0.6]], RAIL_Y, low ? 1.5 : 1), conc);
  deck.receiveShadow = true; deck.castShadow = true; root.add(deck);
  const edge = new THREE.Mesh(sweep([[1.3, -0.05], [1.45, -0.05], [1.45, -0.65], [1.3, -0.65]], RAIL_Y, low ? 1.5 : 1), trim);
  const edge2 = new THREE.Mesh(sweep([[-1.45, -0.05], [-1.3, -0.05], [-1.3, -0.65], [-1.45, -0.65]], RAIL_Y, low ? 1.5 : 1), trim);
  root.add(edge, edge2);
  for (const s of [-0.55, 0.55]) { const r = new THREE.Mesh(sweep([[s - 0.05, 0], [s + 0.05, 0], [s + 0.05, -0.12], [s - 0.05, -0.12]], RAIL_Y, 0.75), rail); r.castShadow = true; root.add(r); }
  {
    const geos = [], a = {}, box = new THREE.BoxGeometry(1.6, 0.06, 0.24), m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
    for (let d = 0; d < LINE.len; d += low ? 1.4 : 0.9) {
      lineAt(d, a); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), a.h);
      geos.push(box.clone().applyMatrix4(m4.compose(new THREE.Vector3(a.x, RAIL_Y - 0.13, a.z), q, new THREE.Vector3(1, 1, 1))));
    }
    const mg = mergeAll(geos); const sl = new THREE.Mesh(mg, sleeperM); sl.receiveShadow = true; root.add(sl);
  }
  // the pillars: round columns with a wide cap
  for (const p of PILLARS) {
    const h = RAIL_Y - 0.6 - p.y0;
    mk(root, Cy(0.38, 0.46, h, 14), concD, [p.x, p.y0 + h / 2, p.z]);
    mk(root, B(2.2, 0.35, 0.9), conc, [p.x, RAIL_Y - 0.75, p.z], [0, p.h, 0]);
  }

  // the stations
  for (const s of STOPS) {
    const g = G(root, [s.plat.x, 0, s.plat.z], [0, Math.atan2(s.tx, s.tz), 0]);
    const side = (s.sx * Math.cos(g.rotation.y) - s.sz * Math.sin(g.rotation.y)) >= 0 ? 1 : -1; // which local x is the island side
    const L = PLAT.len, W = PLAT.w;
    // floor (the platform) with a yellow edge line
    mk(g, B(W, 0.4, L), conc, [0, DECK - 0.2, 0]);
    mk(g, B(0.18, 0.02, L), mat(0xffd23f), [-side * (W / 2 - 0.15), DECK + 0.01, 0]);
    // its legs down to the ground or the sea
    for (const z of [-L / 2 + 0.6, 0, L / 2 - 0.6]) {
      const wx = s.plat.x + s.tx * z, wz = s.plat.z + s.tz * z;
      const y0 = walkable(wx, wz) && !swimAt(wx, wz) ? standY(wx, wz) - 0.2 : WATER_Y - 1;
      const h = DECK - 0.4 - y0;
      mk(g, Cy(0.22, 0.26, h, 10), concD, [side * 0.3, y0 + h / 2, z]);
    }
    // a railing on the back edge, and a roof on four posts
    mk(g, B(0.08, 0.08, L), pole, [side * (W / 2 - 0.05), DECK + 0.95, 0]);
    for (let z = -L / 2 + 0.25; z <= L / 2; z += 1.6) mk(g, Cy(0.04, 0.04, 0.95, 6), pole, [side * (W / 2 - 0.05), DECK + 0.47, z]);
    for (const z of [-L / 2 + 1.2, L / 2 - 1.2]) mk(g, Cy(0.08, 0.08, 2.6, 10), pole, [side * (W / 2 - 0.25), DECK + 1.3, z]);
    const roof = mk(g, B(W + 0.9, 0.16, L - 1.2), roofM, [side * 0.1, DECK + 2.7, 0]); roof.rotation.z = -side * 0.12;
    for (let k = -2; k <= 2; k++) mk(g, B(W + 0.95, 0.17, 0.45), roofW, [side * 0.1, DECK + 2.705, k * 1.7]).rotation.z = -side * 0.12;
    // benches on the platform
    for (const z of [-2.3, 2.3]) { mk(g, B(0.45, 0.08, 1.4), wood, [side * 0.65, DECK + 0.45, z]); mk(g, B(0.08, 0.4, 1.4), wood, [side * 0.92, DECK + 0.7, z]); }
    // the name board under the roof, on both faces
    const bx = s.plat.x + s.sx * 0.15, bz = s.plat.z + s.sz * 0.15;
    mk(root, B(0.06, 0.62, 2.6), mat(0x3a8fd0), [bx, DECK + 2.25, bz], [0, Math.atan2(s.tx, s.tz), 0]);
    for (const k of [1, -1]) signs.push({ x: bx - s.sx * 0.04 * k, y: DECK + 2.25, z: bz - s.sz * 0.04 * k, ry: Math.atan2(-s.sx * k, -s.sz * k), w: 2.5, h: 0.55, text: 'Ga ' + s.name, sub: null });
    // the stair tower: a post in the middle, wedge steps round it, a rail on the outside
    const T = s.tower, tg = G(root, [T.x, 0, T.z]);
    mk(tg, Cy(0.28, 0.32, DECK - s.ground + 0.3, 14), concD, [0, s.ground + (DECK - s.ground) / 2, 0]);
    const n = STAIR_T.steps, stepGeo = new THREE.BoxGeometry(STAIR_T.r - 0.2, 0.12, 0.5);
    for (let i = 0; i <= n; i++) {
      const f = i / n, a = s.a0 + f * STAIR_T.turn, y = s.ground + f * (DECK - s.ground) - 0.06;
      const st = mk(tg, stepGeo, i % 2 ? conc : wood, [Math.sin(a) * (STAIR_T.r / 2 + 0.15), y, Math.cos(a) * (STAIR_T.r / 2 + 0.15)]);
      st.rotation.y = a + PI / 2;
    }
    // the outer rail: a helix of thin posts
    for (let i = 0; i <= n; i += 2) {
      const f = i / n, a = s.a0 + f * STAIR_T.turn, y = s.ground + f * (DECK - s.ground);
      mk(tg, Cy(0.035, 0.035, 0.9, 5), pole, [Math.sin(a) * (STAIR_T.r + 0.02), y + 0.45, Math.cos(a) * (STAIR_T.r + 0.02)]);
    }
    {
      const pts = []; for (let i = 0; i <= 60; i++) { const f = i / 60, a = s.a0 + f * STAIR_T.turn; pts.push(new THREE.Vector3(Math.sin(a) * (STAIR_T.r + 0.02), s.ground + f * (DECK - s.ground) + 0.92, Math.cos(a) * (STAIR_T.r + 0.02))); }
      mk(tg, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.05, 6), trim);
    }
    // a little landing from the stair's top to the platform
    {
      const ex = -s.tx, ez = -s.tz, mx = s.plat.x + ex * (PLAT.len / 2 + 0.6) + s.sx * 0.45, mz = s.plat.z + ez * (PLAT.len / 2 + 0.6) + s.sz * 0.45;
      mk(root, B(1.6, 0.4, 1.6), conc, [mx, DECK - 0.2, mz], [0, Math.atan2(s.tx, s.tz), 0]);
    }
    // a sign at the stair foot
    const sf = s.foot, sgx = sf.x + Math.sin(s.a0 + PI / 2) * 1.1, sgz = sf.z + Math.cos(s.a0 + PI / 2) * 1.1, sgy = standY(sgx, sgz);
    mk(root, Cy(0.06, 0.06, 2.2, 8), pole, [sgx, sgy + 1.1, sgz]);
    mk(root, B(1.5, 0.5, 0.08), mat(0xff6f91), [sgx, sgy + 2.05, sgz], [0, sf.face, 0]);
    for (const k of [1, -1]) signs.push({ x: sgx + Math.sin(sf.face) * 0.05 * k, y: sgy + 2.05, z: sgz + Math.cos(sf.face) * 0.05 * k, ry: sf.face + (k < 0 ? PI : 0), w: 1.4, h: 0.44, text: 'Ga tàu', sub: null });
  }

  // ---------- the train itself: an engine and two open coaches ----------
  const cars = [], seats = [];
  const body = [0xe8484f, 0xffd23f, 0x5cc0f0], dark = mat(0x3b3b4a), gold = mat(0xffd23f, { metalness: 0.4, roughness: 0.4 });
  for (let k = 0; k < TRAIN.cars; k++) {
    const car = new THREE.Group(); car.name = 'trainCar' + k; live.add(car);
    const bm = mat(body[k], { roughness: 0.5 });
    // chassis and wheels
    mk(car, B(1.9, 0.35, 4.0), dark, [0, 0.35, 0]);
    for (const z of [-1.3, 1.3]) for (const x of [-0.62, 0.62]) mk(car, Cy(0.32, 0.32, 0.16, 16), mat(0x2d2d38), [x, 0.3, z], [0, 0, PI / 2]);
    if (k === 0) {
      // the engine: a round boiler, a chimney, a cab at the back with a roof
      mk(car, Cy(0.72, 0.72, 2.3, 24), bm, [0, 1.25, 0.65], [PI / 2, 0, 0]);
      mk(car, Cy(0.74, 0.74, 0.12, 24), gold, [0, 1.25, 1.82], [PI / 2, 0, 0]);
      mk(car, Cy(0.3, 0.3, 0.06, 16), mat(0xfff4c2, { emissive: 0xffe9a0, emissiveIntensity: 0.6 }), [0, 1.3, 1.9], [PI / 2, 0, 0]);
      mk(car, Cy(0.22, 0.3, 0.7, 14), dark, [0, 2.1, 1.25]);
      mk(car, Cy(0.34, 0.24, 0.22, 14), dark, [0, 2.5, 1.25]);
      mk(car, S(0.3, 14, 10), gold, [0, 2.0, 0.2]);
      mk(car, B(1.85, 1.6, 1.3), bm, [0, 1.35, -1.25]);
      mk(car, B(1.6, 0.7, 1.32), mat(0xbfe6ff, { roughness: 0.15, metalness: 0.1 }), [0, 1.65, -1.25], null, [1.02, 1, 1]);
      mk(car, B(2.1, 0.14, 1.7), mat(0xffffff), [0, 2.22, -1.25]);
      mk(car, B(1.95, 0.2, 0.5), mat(0xb53a3f), [0, 0.55, 2.1]);
    } else {
      // an open coach: low sides, two benches, posts and a striped roof
      mk(car, B(1.9, 0.12, 3.9), wood, [0, 0.58, 0]);
      for (const x of [-0.92, 0.92]) mk(car, B(0.1, 0.55, 3.9), bm, [x, 0.9, 0]);
      for (const z of [-1.9, 1.9]) mk(car, B(1.9, 0.55, 0.1), bm, [0, 0.9, z]);
      for (const z of [-0.9, 0.9]) { mk(car, B(1.6, 0.14, 0.6), mat(0xff6f91), [0, 0.95, z]); mk(car, B(1.6, 0.55, 0.12), mat(0xff6f91), [0, 1.2, z - 0.28]); }
      for (const x of [-0.88, 0.88]) for (const z of [-1.85, 1.85]) mk(car, Cy(0.05, 0.05, 1.5, 8), pole, [x, 1.9, z]);
      mk(car, B(2.1, 0.14, 4.1), bm, [0, 2.68, 0]);
      for (let i = -1; i <= 1; i++) mk(car, B(2.12, 0.15, 0.5), roofW, [0, 2.685, i * 1.3]);
      // where the girl and the pet sit (on the front bench, facing ahead)
      const gm = new THREE.Object3D(); gm.position.set(0.4, 1.02, 0.95); car.add(gm);
      const pm = new THREE.Object3D(); pm.position.set(-0.4, 1.02, 0.95); car.add(pm);
      seats.push({ car: k, girl: gm, pet: pm });
    }
    fuseGroup(car);
    cars.push(car);
  }
  // the steam: a few soft puffs that rise from the chimney while it moves
  const puffs = [];
  const puffM = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, roughness: 1, depthWrite: false });
  for (let i = 0; i < (low ? 5 : 9); i++) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), puffM.clone()); p.visible = false; p.userData.life = 0; live.add(p); puffs.push(p); }

  root.userData = { live, signs, cars, seats, puffs, anim: [] };
  return root;
}

function mergeAll(geos) {
  // a small merge (position + normal only) so this file needs nothing more from three's examples
  let n = 0; for (const g of geos) n += (g.index ? g.toNonIndexed() : g).attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0;
  for (let g of geos) {
    if (g.index) g = g.toNonIndexed();
    pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return out;
}

// ---------- running it ----------
const _a = {}, _b = {}, _v = new THREE.Vector3();
export class TrainMod {
  constructor(stage, line) {
    this.st = stage; this.line = line; const ud = line.userData;
    this.cars = ud.cars; this.seat = ud.seats[0]; this.puffs = ud.puffs;
    // it starts at the home station, waiting
    this.at = 0; this.next = 1; this.v = 0; this.dwell = 4; this.hold = false;
    this.d = STOPS[0].d + STOP_AHEAD; this.puffT = 0;
    this.place();
  }
  say(m) { if (this.st.onSay) this.st.onSay(m); }
  rides() {
    return STOPS.map((s, i) => ({ id: 'train', i, name: 'tàu', label: 'Đi tàu', entry: [s.foot.x, s.foot.z], r: 2.0, face: s.foot.face, stop: s }));
  }
  stopAt() { return this.dwell > 0 ? this.at : -1; }

  // ---------- the trips ----------
  board(on, r) {
    on.phase = 'climb'; on.f = 0; on.pose = null; on.petPose = null; on.canLeave = false; on.stop = r.i; on.lerp = 0.6;
  }
  exit(on) { const s = STOPS[on.stop]; return { x: s.foot.x + Math.sin(s.foot.face) * -0.3, z: s.foot.z + Math.cos(s.foot.face) * -0.3, face: s.foot.face + PI }; }
  hint(on) {
    if (on.phase === 'wait') return 'Thôi không đi';
    if (on.phase !== 'ride' || !on.seated) return null;
    if (this.dwell > 0) return 'Xuống ' + STOPS[this.at].name;
    return on.alight ? 'Ở lại trên tàu' : 'Xuống ga sau';
  }
  press(on) {
    if (on.phase === 'wait') { this.goDown(on); return true; }
    if (on.phase === 'ride') {
      if (this.dwell > 0 && on.seated) { this.getOff(on); return true; }
      on.alight = !on.alight;
      this.say(on.alight ? `Bé sẽ xuống ở ga ${STOPS[this.next].name}` : 'Bé ở lại trên tàu');
      return true;
    }
    return true;
  }
  goDown(on) { on.phase = 'down'; on.f = 1; on.t = 0; on.cross = 0; on.pose = null; on.petPose = null; on.girl = null; on.pet = null; }
  getOff(on) {
    const S = this.st, s = STOPS[this.at];
    on.stop = this.at; on.phase = 'off'; on.t = 0; on.pose = null; on.petPose = null; on.alight = false;
    on.offFrom = { g: S.player.position.clone(), p: S.pen.position.clone() };
    this.hold = true;
    this.say(`Tới ${s.name} rồi!`);
  }
  step(dt, on) {
    const S = this.st, R = S.rides, P = S.player, s = STOPS[on.stop];
    const walkAnim = () => { S.walk.dist += dt * 1.6; S.walk.v = 0.6; };
    if (on.phase === 'climb' || on.phase === 'down') {
      // round and round the stair: up to the platform, or back down to the ground
      const up = on.phase === 'climb';
      on.f = Math.min(1, Math.max(0, on.f + (up ? 1 : -1) * dt / 6.0));
      const a = stairOf(s, on.f, new THREE.Vector3()), b = stairOf(s, Math.min(1, Math.max(0, on.f + (up ? 0.02 : -0.02))), new THREE.Vector3());
      const k = Math.min(1, on.t / 0.4); if (k < 1 && up) P.position.lerp(a, k); else P.position.copy(a);
      const face = Math.atan2(b.x - a.x, b.z - a.z); P.quaternion.setFromAxisAngle(_v.set(0, 1, 0), face);
      walkAnim();
      R.petFollow(stairOf(s, Math.max(0, Math.min(1, on.f + (up ? -0.1 : 0.1)))), face, dt);
      if (up && on.f >= 1) { on.phase = 'cross'; on.c = 0; on.cFrom = P.position.clone(); on.cPet = S.pen.position.clone(); }
      if (!up && on.f <= 0) { R.leave(); }
      return true;
    }
    if (on.phase === 'cross') {
      // from the top of the stair along the platform to where she waits
      on.c = Math.min(1, on.c + dt / 1.2);
      _v.set(s.wait.x, DECK, s.wait.z);
      P.position.lerpVectors(on.cFrom, _v, on.c);
      P.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), on.c < 0.85 ? Math.atan2(_v.x - on.cFrom.x, _v.z - on.cFrom.z) : s.wait.face);
      if (on.c < 1) walkAnim();
      const px = s.wait.x + s.tx * 0.9 - s.sx * 0.1, pz = s.wait.z + s.tz * 0.9 - s.sz * 0.1;
      R.petFollow(new THREE.Vector3(px, DECK, pz), s.wait.face, dt);
      if (on.c >= 1) { on.phase = 'wait'; on.t = 0; if (this.stopAt() !== on.stop) this.say('Tàu sắp tới, bé chờ một chút nhé'); }
      return true;
    }
    if (on.phase === 'wait') {
      P.position.set(s.wait.x, DECK, s.wait.z);
      P.quaternion.setFromAxisAngle(_v.set(0, 1, 0), s.wait.face);
      const px = s.wait.x + s.tx * 0.9 - s.sx * 0.1, pz = s.wait.z + s.tz * 0.9 - s.sz * 0.1;
      S.pen.position.lerp(_v.set(px, DECK, pz), Math.min(1, dt * 5)); S.pen.quaternion.identity(); S.petRoot.rotation.y = s.wait.face;
      // the train is in and stopped here: on she gets
      if (this.stopAt() === on.stop && this.dwell > 1.0) {
        on.phase = 'ride'; on.seated = false;
        on.girl = this.seat.girl; on.pet = this.seat.pet; on.pose = 'chair'; on.petPose = 'sit';
        on.from = { g: P.position.clone(), gq: P.quaternion.clone(), p: S.pen.position.clone(), pq: S.pen.quaternion.clone() };
        on.t = 0; on.lerp = 0.8; this.hold = true;
      }
      return true;
    }
    if (on.phase === 'ride') {
      if (!on.seated && on.t > on.lerp + 0.2) { on.seated = true; this.hold = false; if (this.dwell < 1.5) this.dwell = 1.5; }
      return false;   // Rides puts them on their seat markers
    }
    if (on.phase === 'off') {
      // a hop from the coach onto the platform
      const k = Math.min(1, on.t / 0.7), e = k * k * (3 - 2 * k);
      _v.set(s.wait.x, DECK, s.wait.z);
      P.position.lerpVectors(on.offFrom.g, _v, e); P.position.y += Math.sin(e * PI) * 0.4;
      P.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), s.wait.face + PI);
      const px = s.wait.x + s.tx * 0.9, pz = s.wait.z + s.tz * 0.9;
      S.pen.position.lerpVectors(on.offFrom.p, new THREE.Vector3(px, DECK, pz), e); S.pen.quaternion.identity();
      if (k >= 1) {
        this.hold = false;
        // walk back along the platform to the stair's top, then down
        on.phase = 'back'; on.c = 0; on.cFrom = P.position.clone();
      }
      return true;
    }
    if (on.phase === 'back') {
      on.c = Math.min(1, on.c + dt / 1.2);
      const top = stairOf(s, 1, new THREE.Vector3());
      P.position.lerpVectors(on.cFrom, top, on.c);
      P.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(top.x - on.cFrom.x, top.z - on.cFrom.z));
      walkAnim();
      R.petFollow(new THREE.Vector3(on.cFrom.x, DECK, on.cFrom.z).lerp(top, Math.max(0, on.c - 0.15)), 0, dt);
      if (on.c >= 1) { on.phase = 'down'; on.f = 1; }
      return true;
    }
    return false;
  }
  left() { this.hold = false; }

  // ---------- every frame: the train goes round, stopping at each station ----------
  update(dt, on) {
    const riding = on && on.phase === 'ride' && on.seated;
    if (this.dwell > 0) {
      // waits while someone gets on or off
      if (!this.hold) this.dwell -= dt;
      // and while she is coming up the stair to catch it
      if (on && on.stop === this.at && ['climb', 'cross', 'wait'].includes(on.phase) && this.dwell < 1.2) this.dwell = 1.2;
      if (this.dwell <= 0) {
        this.dwell = 0; this.v = 0;
        if (riding) this.say(`Tàu chạy rồi! Ga sau: ${STOPS[this.next].name}`);
      }
    } else {
      const target = STOPS[this.next].d + STOP_AHEAD;
      let left = wrapD(target - this.d); if (left > LINE.len - 1) left = 0;
      const vStop = Math.sqrt(2 * TRAIN.brake * Math.max(0, left));
      this.v = Math.min(TRAIN.vmax, this.v + TRAIN.acc * dt, vStop + 0.3);
      const move = Math.min(left, this.v * dt);
      this.d = wrapD(this.d + move);
      if (left - move < 0.02) {
        this.d = wrapD(target); this.v = 0; this.at = this.next; this.next = (this.next + 1) % STOPS.length; this.dwell = TRAIN.dwell;
        if (riding) {
          if (on.alight) this.getOff(on);
          else this.say(`Tới ga ${STOPS[this.at].name}. Bấm "Xuống ${STOPS[this.at].name}" nếu bé muốn xuống`);
        }
      }
    }
    this.place();
    this.steam(dt);
  }
  place() {
    this.cars.forEach((car, k) => {
      const d = this.d - k * TRAIN.gap;
      lineAt(d + 1.4, _a); lineAt(d - 1.4, _b);
      car.position.set((_a.x + _b.x) / 2, RAIL_Y, (_a.z + _b.z) / 2);
      car.rotation.set(0, Math.atan2(_a.x - _b.x, _a.z - _b.z), 0);
    });
  }
  steam(dt) {
    const eng = this.cars[0], moving = this.v > 0.5;
    this.puffT -= dt;
    if (moving && this.puffT <= 0) {
      this.puffT = 0.28;
      const p = this.puffs.find(p => !p.visible);
      if (p) { p.visible = true; p.userData.life = 0; _v.set(0, 2.7, 1.25).applyMatrix4(eng.matrixWorld); p.position.copy(_v); p.scale.setScalar(0.6); }
    }
    for (const p of this.puffs) {
      if (!p.visible) continue;
      const u = p.userData; u.life += dt;
      p.position.y += dt * 1.1; p.scale.setScalar(0.6 + u.life * 1.2); p.material.opacity = Math.max(0, 0.7 - u.life * 0.5);
      if (u.life > 1.4) p.visible = false;
    }
  }
}
