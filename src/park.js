// The amusement island ("Đảo Vui Chơi"), south of home across the open bridge: a long roller coaster with
// two loops, a corkscrew and a helix, a water slide that winds down from a tower into a pool, a Ferris wheel,
// a carousel, spinning teacups, a bumper car arena, stalls, palms and loungers.
// Layout and the walking rules (PARK_HOOK) are set up when this file loads; buildPark makes the meshes.
import * as THREE from 'three';
import { PARK, PARK_HOOK, islandU, groundY, islandGeo, hash, vnoise, fbm, cobble, mix, C, ss, GRASS_A, GRASS_B, GRASS_C, SAND, SAND_W, rng } from './island.js';
import { Turtle } from './track.js';
import { kit } from './pets.js';

const PI = Math.PI;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
// park-local (x, z) to world
export const PX = PARK.x, PZ = PARK.z;
const wx = x => PX + x, wz = z => PZ + z;

// ---------- layout (local metres; -z is north, toward home) ----------
export const PK = {
  gate: { x: 0, z: -26.5 },
  plaza: { x: 3, z: -3, r: 5 },
  coaster: { x: -3.5, z: 8.5, y: 1.3 },         // the station end of the track, heading north
  station: { x: -2.05, z0: 2.4, z1: 8.6, y: 0.45 }, // the boarding deck east of the track
  carousel: { x: 8.5, z: -20.5, r: 3.2, scale: 3.2 },
  ferris: { x: 17, z: -10, R: 6, hub: 8.6, n: 8 },
  teacups: { x: 20, z: 3, r: 5.2, n: 4, cupR: 3.0 },
  arena: { x: 11, z: 17.6, hw: 7.5, hd: 5.4, gate: 8 },
  pool: { x: -3, z: 17, hw: 4.5, hd: 3, deck: 0.4, water: 0.32, apron: 1.7 },
  tower: { x: -22.2, z: 17.2, top: 9, r: 1.45 },
};
const P_ = PK;

// The coaster's track, in world space.
export const COASTER = (() => {
  const c = P_.coaster, o = V(wx(c.x), c.y, wz(c.z)), f = V(0, 0, -1), t = new Turtle(o, f);
  t.mark('station').run(6)
    .mark('lift').run(11, 11.5)
    .mark('top').turn(PI / 2, 3, -0.5)
    .run(7, -10.6)
    .mark('loop1').loop(4.6, -2.4)
    .run(4.5)
    .mark('cork').corkscrew(7, 1, 1.7)
    .turn(PI / 2, 3, 4)
    .twist(6, 1)
    .mark('spiral').turn(PI * 2.5, 2.6, -3.5)
    .run(2)
    .mark('loop2').loop(3.6, 1.8)
    .run(3)
    .twist(6, -1)
    .mark('helix').turn(PI * 4, 3.5, 4.8)
    .turn(-PI / 2, 2.5, -0.6)
    .turn(PI / 2, 2.5, -3.0)
    .mark('home').joinTo(o, f);
  const tr = t.build(true); tr.marks = Object.fromEntries(t.marks.map(([k, i]) => [k, tr.D[i]]));
  tr.top = Math.max(...tr.P.map(p => p.y));
  return tr;
})();
export const TRAIN = { cars: 3, gap: 1.85, park: 4.9 };

// The water slide: off the tower's deck heading east, two turns down beside the tower, side to side, then a drop into the pool.
export const SLIDE = (() => {
  const T = P_.tower, pl = P_.pool, s = new Turtle(V(wx(T.x + 2.8), T.top, wz(T.z)), V(1, 0, 0), 0.2);
  s.run(0.6).mark('spiral').turn(PI * 4, 2.3, -3.8, 0.45).run(1.2, -0.3)
    .mark('wiggle').turn(-PI / 3, 3, -0.5, 0.5).turn(PI * 2 / 3, 3, -0.8, 0.5).turn(-PI / 3, 3, -0.5, 0.5).run(1, -0.2);
  const drop = s.p.y - (pl.water + 0.12);
  s.mark('drop').run(Math.max(3, wx(pl.x + 0.8) - s.p.x), -drop);
  const tr = s.build(false); tr.marks = Object.fromEntries(s.marks.map(([k, i]) => [k, tr.D[i]]));
  return tr;
})();
// the tower's spiral stairs: from the east side, one and a quarter turns up to the deck
export const STAIR = { a0: PI / 2, turn: PI * 2.5, steps: 34, r: 0.82 };
export function stairAt(f, out = new THREE.Vector3()) {
  const T = P_.tower, a = STAIR.a0 + f * STAIR.turn;
  return out.set(wx(T.x) + Math.sin(a) * STAIR.r, f * T.top, wz(T.z) + Math.cos(a) * STAIR.r);
}

// ---------- the paths: polylines of [x, z] with a half width ----------
const PATHS = [
  { w: 1.6, pts: [[0, -PARK.r * 1.1], [0, -27], [0.6, -20], [1.4, -9], [2, -6]] },
  { w: 1.0, pts: [[0.8, -20.6], [5, -20.6]] },
  { w: 1.1, pts: [[6.5, -5.5], [13.2, -9.6]] },
  { w: 1.1, pts: [[7.6, -1], [14.4, 2.4]] },
  { w: 1.2, pts: [[5.2, 1], [P_.arena.gate, 11.4]] },
  { w: 0.9, pts: [[0.2, -1.5], [-2.05, 1.6]] },
  { w: 1.2, pts: [[1.5, 1.5], [1.2, 12.3]] },
  { w: 1.0, pts: [[-8.2, 17.2], [-20, 17.2]] },
  { w: 0.9, pts: [[-1.2, -12], [-6, -16.5]] },
];
function segDist(px, pz, ax, az, bx, bz) {
  const vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz, t = l2 ? Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / l2)) : 0;
  return Math.hypot(px - ax - vx * t, pz - az - vz * t);
}
function pathDist(x, z) {
  let d = 1e9;
  for (const p of PATHS) for (let i = 0; i < p.pts.length - 1; i++) { const a = p.pts[i], b = p.pts[i + 1]; d = Math.min(d, segDist(x, z, a[0], a[1], b[0], b[1]) - p.w); }
  return Math.min(d, Math.hypot(x - P_.plaza.x, z - P_.plaza.z) - P_.plaza.r);
}

// ---------- scenery spots for the models (props.js), in world space ----------
export const PARK_SPOTS = (() => {
  const out = [], R = rng(41), S = (k, x, z, o) => out.push(Object.assign({ k, x: wx(x), z: wz(z) }, o));
  S('ticket', -3.6, -24.5, { ry: PI / 2, h: 2.7 });
  S('icecream', 4.4, -14.5, { ry: -PI / 2, h: 2.5 });
  S('cotton', -4, -9.5, { ry: PI / 2, h: 2.4 });
  S('cupcake', 9.6, 1.2, { ry: -2.2, h: 2.5 });
  S('popcorn', -3.4, -18, { ry: PI / 2, h: 1.9 });
  // lamps along the main walk and round the plaza
  for (const [x, z] of [[-2, -30], [2, -30], [-1.6, -21.5], [2.8, -16], [-0.4, -11], [3.6, -9.6], [8.6, -2.6], [-1.6, 1.3], [3, 6.5], [3, 11], [12.5, -6.3], [13.6, 0.4], [6.6, 8.5], [-9.5, 15], [-15, 15.2]]) S('plamp', x, z, { ry: R() * 6.28, h: 3.1 });
  // palms round the shore, clear of the rides
  for (let i = 0; i < 26; i++) {
    const a = i / 26 * PI * 2 + R() * 0.12, r = 26.8 + R() * 1.4, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.abs(Math.atan2(Math.sin(a + PI / 2), Math.cos(a + PI / 2))) < 0.3) continue; // the bridge
    if (x < -2 && z < 10.5 && z > -13) continue; // the coaster
    S('palm', x, z, { ry: R() * 6.28, h: 5 + R() * 1.6 });
  }
  for (const [x, z] of [[-6.5, -22], [6.5, -26], [12.5, -17], [22.5, -2], [6.8, 6.8], [-10, 11.2], [-16, 21.5], [2.5, 23.5]]) S('palm', x, z, { ry: R() * 6.28, h: 4.6 + R() * 1.2 });
  // trees and flowers to frame the paths
  for (const [x, z, k, h] of [[-5.5, -29, 'cherry', 4.2], [5.5, -29.5, 'cherry', 4], [13.5, -21, 'maple', 4.6], [-9, -21, 'oak1', 4.8], [21, 13.5, 'cherry', 4], [23.5, -9, 'oak2', 4.6], [-14, -16, 'maple', 4.2]]) S(k, x, z, { ry: R() * 6.28, h });
  for (const [x, z] of [[-2.2, -27.5], [2.4, -27.5], [-2.4, -14], [3.6, -19], [6.3, -9.5], [9.3, -6], [-1.3, 10.5], [4, 9], [14.5, 6.5], [15.6, -2]]) S('flowerbush', x, z, { ry: R() * 6.28, h: 0.7 });
  // round the pool: loungers, umbrellas between them
  const pl = P_.pool;
  for (let i = 0; i < 4; i++) {
    const x = pl.x - 3.3 + i * 2.2, z = pl.z + pl.hd + 1.05;
    S('lounger', x, z, { ry: PI / 2, w: 1.9, y: pl.deck, lounge: true });
    if (i < 3) S('umbrella', x + 1.1, z + 0.35, { ry: R() * 6.28, h: 2.5, y: pl.deck });
  }
  return out;
})();
export const LOUNGERS = PARK_SPOTS.filter(s => s.lounge);

// ---------- walking rules ----------
const inBox = (x, z, cx, cz, hw, hd) => Math.abs(x - cx) < hw && Math.abs(z - cz) < hd;
export function inPool(x, z, m = 0) { const p = P_.pool; return inBox(x, z, wx(p.x), wz(p.z), p.hw - m, p.hd - m); }
export function onPoolDeck(x, z) { const p = P_.pool; return inBox(x, z, wx(p.x), wz(p.z), p.hw + p.apron, p.hd + p.apron); }
PARK_HOOK.stand = (x, z) => {
  const st = P_.station, p = P_.pool;
  if (Math.abs(x - wx(st.x)) < 0.8 && z > wz(st.z0) - 0.7 && z < wz(st.z1)) return z < wz(st.z0) ? st.y * 0.5 : st.y;
  if (onPoolDeck(x, z)) {
    if (inPool(x, z)) return p.water - 0.18;
    // the deck's edge has a step
    const ex = Math.abs(x - wx(p.x)) - (p.hw + p.apron), ez = Math.abs(z - wz(p.z)) - (p.hd + p.apron);
    return Math.max(ex, ez) > -0.45 ? p.deck * 0.5 : p.deck;
  }
  const A = P_.arena;
  if (inBox(x, z, wx(A.x), wz(A.z), A.hw, A.hd)) return 0.08;
  const F = P_.ferris;
  if (inBox(x, z, wx(F.x - 2.6), wz(F.z), 1.7, 1.6)) return 0.28;
  return null;
};
PARK_HOOK.swim = (x, z) => inPool(x, z, 0.15);

// solid things: circles {x, z, r} and boxes {x, z, hw, hd}, world space
const BLK = PARK_HOOK.block;
const bk = (x, z, r) => BLK.push({ x, z, r });
const bx = (x, z, hw, hd) => BLK.push({ x, z, hw, hd });
{
  const P = COASTER.P, U = COASTER.U;
  // the track where it runs low, posts under it, the station roof
  for (let i = 0; i < P.length; i += 3) if (P[i].y < 2.3) bk(P[i].x, P[i].z, 0.55);
  let last = -99;
  for (let i = 0; i < P.length; i++) {
    const d = COASTER.D[i];
    if (d - last < 3.2 || U[i].y < 0.55 || P[i].y < 1.9) continue;
    const top = P[i].y - 0.42 * U[i].y, x = P[i].x, z = P[i].z;
    let under = false; for (let j = 0; j < P.length; j += 3) if (Math.abs(j - i) > 20 && Math.hypot(P[j].x - x, P[j].z - z) < 0.9 && P[j].y < top) { under = true; break; }
    if (under) continue;
    last = d; COASTER.posts = COASTER.posts || []; COASTER.posts.push([x, z, top, i]); bk(x, z, 0.22);
  }
  const st = P_.station;
  for (const z of [st.z0, st.z1]) { bk(wx(st.x + 0.85), wz(z), 0.18); bk(wx(P_.coaster.x - 1.1), wz(z), 0.18); }
  // Ferris wheel: the wheel and its legs
  const F = P_.ferris; bx(wx(F.x), wz(F.z), 1.25, F.R + 0.9);
  // carousel, teacups, tower
  bk(wx(P_.carousel.x), wz(P_.carousel.z), P_.carousel.r + 0.15);
  bk(wx(P_.teacups.x), wz(P_.teacups.z), P_.teacups.r + 0.25);
  bk(wx(P_.tower.x), wz(P_.tower.z), P_.tower.r + 0.1);
  // arena walls with a gate in the north wall
  const A = P_.arena, ax = wx(A.x), az = wz(A.z), g0 = wx(A.gate) - 1.3, g1 = wx(A.gate) + 1.3;
  bx((ax - A.hw + g0) / 2, az - A.hd - 0.1, (g0 - (ax - A.hw)) / 2 + 0.15, 0.15);
  bx((g1 + ax + A.hw) / 2, az - A.hd - 0.1, (ax + A.hw - g1) / 2 + 0.15, 0.15);
  bx(ax, az + A.hd + 0.1, A.hw + 0.2, 0.15); bx(ax - A.hw - 0.1, az, 0.15, A.hd + 0.2); bx(ax + A.hw + 0.1, az, 0.15, A.hd + 0.2);
  // the slide's posts
  SLIDE.posts = [];
  let ls = -99;
  for (let i = 0; i < SLIDE.P.length; i++) {
    const p = SLIDE.P[i];
    if (SLIDE.D[i] - ls < 2.4 || p.y < 1.2 || inPool(p.x, p.z, -0.4)) continue;
    let under = false; for (let j = 0; j < SLIDE.P.length; j += 3) if (Math.abs(j - i) > 25 && Math.hypot(SLIDE.P[j].x - p.x, SLIDE.P[j].z - p.z) < 1.1 && SLIDE.P[j].y < p.y) { under = true; break; }
    if (under) continue;
    ls = SLIDE.D[i]; SLIDE.posts.push([p.x, p.z, p.y - 0.33]); bk(p.x, p.z, 0.2);
  }
  // gate posts and the scenery models
  for (const s of [-1, 1]) bk(wx(P_.gate.x + s * 2.6), wz(P_.gate.z), 0.3);
  for (const s of PARK_SPOTS) {
    if (s.k === 'flowerbush') bk(s.x, s.z, 0.45);
    else if (s.k === 'plamp' || s.k === 'umbrella') bk(s.x, s.z, 0.18);
    else if (s.k === 'palm') bk(s.x, s.z, 0.35);
    else if (s.k === 'lounger') bk(s.x, s.z, 0.55);
    else if (['cherry', 'maple', 'oak1', 'oak2'].includes(s.k)) bk(s.x, s.z, 0.5);
    else bk(s.x, s.z, 1.0);
  }
}

// ---------- the ground picture ----------
const PATH_A = C(0xf6d9b8), PATH_B = C(0xf0c49c), PATH_G = C(0xc79a74), PLAZA_A = C(0xffe3c4), PLAZA_B = C(0xff9fb5), PLAZA_C = C(0x9fd8ff);
function parkPixels(N, half) {
  const out = new Uint8Array(N * N * 4);
  const G = 220, gs = half * 2 / (G - 1), pdf = new Float32Array(G * G);
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) pdf[j * G + i] = pathDist(-half + i * gs, -half + j * gs);
  const pdAt = (x, z) => {
    const fx = (x + half) / gs, fz = (z + half) / gs, i = Math.min(G - 2, Math.max(0, fx | 0)), j = Math.min(G - 2, Math.max(0, fz | 0)), u = fx - i, v = fz - j, k = j * G + i;
    return (pdf[k] * (1 - u) + pdf[k + 1] * u) * (1 - v) + (pdf[k + G] * (1 - u) + pdf[k + G + 1] * u) * v;
  };
  const isl = { x: 0, z: 0, r: PARK.r, seed: PARK.seed }, pl = P_.plaza;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = -half + (i + 0.5) / N * half * 2, z = -half + (j + 0.5) / N * half * 2;
    const u = islandU(isl, x, z), o = (j * N + i) * 4, n2 = vnoise(x * 1.7 + 40, z * 1.7);
    let c;
    if (u > 1.0) c = mix(mix(SAND, SAND_W, ss(1.06, 1.16, u) * 0.85), SAND, n2 * 0.2);
    else {
      const n = fbm(x * 0.18 + 20, z * 0.18 + 7);
      c = mix(GRASS_A, GRASS_B, ss(0.35, 0.75, n));
      c = mix(c, GRASS_C, ss(0.62, 0.9, vnoise(x * 0.09 + 70, z * 0.09 + 3)) * 0.6);
      c = mix(c, mix(SAND, SAND_W, n2 * 0.2), ss(0.955, 1.0, u + (n - 0.5) * 0.03));
      const pd = pdAt(x, z);
      if (pd < 0.25) {
        const r = Math.hypot(x - pl.x, z - pl.z);
        let st;
        if (r < pl.r + 0.1) {
          // the plaza: a star of coloured tiles
          const a = Math.atan2(z - pl.z, x - pl.x), ring = Math.floor(r / 0.75), k = Math.max(8, ring * 8), seg = (a / (PI * 2) + 0.5) * k + ring * 0.5;
          const er = Math.min(r / 0.75 - ring, 1 - (r / 0.75 - ring)) * 0.75, ea = Math.min(seg % 1, 1 - seg % 1) * (PI * 2 * r / k);
          const star = Math.abs(Math.sin(a * 4)) * 1.8 + 1.2 > r ? PLAZA_B : ring % 2 ? PLAZA_A : PLAZA_C;
          st = mix(mix(star, PLAZA_A, hash(ring, Math.floor(seg)) * 0.3), PATH_G, ss(0.07, 0.02, Math.min(er, ea)));
        } else {
          const cb = cobble(x, z, 0.7);
          st = mix(mix(PATH_A, PATH_B, cb.id * 0.8), PATH_G, ss(0.08, 0.03, cb.edge));
        }
        c = mix(c, st, ss(0.25, 0.0, pd + (n2 - 0.5) * 0.12));
      }
    }
    out[o] = Math.round(Math.min(1, c[0]) * 255); out[o + 1] = Math.round(Math.min(1, c[1]) * 255); out[o + 2] = Math.round(Math.min(1, c[2]) * 255); out[o + 3] = 255;
  }
  return out;
}

// ---------- meshes ----------
// x = u × t (the left side), so the matrix is a proper rotation
const basis = (t, u, s) => new THREE.Matrix4().makeBasis(s.clone().negate(), u, t);
function setFrom(o, p, m) { o.position.copy(p); o.quaternion.setFromRotationMatrix(m); return o; }

export function buildPark(THREE_, opt = {}) {
  const K = kit(THREE), { mat, mk, S, B, Cy, Co, T, G } = K;
  const low = !!opt.low;
  const root = new THREE.Group(); root.name = 'park';
  const stat = new THREE.Group(); stat.name = 'parkStatic'; root.add(stat);   // merged later
  const live = new THREE.Group(); live.name = 'parkLive'; root.add(live);      // moving parts
  const anim = [], hits = {}, signs = [];
  const R = rng(57);
  const tube = (parent, pts, r, color, closed, seg = 7) => {
    const c = new THREE.CatmullRomCurve3(pts, closed, 'centripetal');
    return mk(parent, new THREE.TubeGeometry(c, Math.max(8, pts.length * 2), r, seg, closed), color, [0, 0, 0]);
  };
  const gy = (x, z) => groundY(islandU(PARK, x, z));

  // ground with its picture
  const HALF = Math.ceil(PARK.r * 1.45), N = low ? 1024 : 1792;
  const tex = new THREE.DataTexture(parkPixels(N, HALF), N, N, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true;
  tex.anisotropy = low ? 2 : 8; tex.flipY = false; tex.needsUpdate = true;
  const ground = new THREE.Mesh(islandGeo(THREE, PARK, low ? 40 : 60, low ? 110 : 170, { half: HALF, cx: PX, cz: PZ }), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, metalness: 0 }));
  ground.receiveShadow = true; ground.name = 'parkGround'; live.add(ground);

  // ---- entrance arch ----
  {
    const g = G(stat, [wx(P_.gate.x), 0, wz(P_.gate.z)]);
    for (const s of [-1, 1]) {
      mk(g, Cy(0.28, 0.34, 4.6, 14), 0xff6f91, [s * 2.6, 2.3, 0]);
      for (let k = 0; k < 4; k++) mk(g, T(0.33, 0.07), k % 2 ? 0xffffff : 0xffd23f, [s * 2.6, 0.8 + k * 1.1, 0], [PI / 2, 0, 0]);
      mk(g, S(0.42, 16, 12), 0xffd23f, [s * 2.6, 4.95, 0]);
      mk(g, Co(0.35, 0.8, 14), 0x5ec8ff, [s * 2.6, 5.7, 0]);
    }
    const arc = new THREE.Shape(); arc.absarc(0, 0, 3.05, 0, PI, false); arc.absarc(0, 0, 2.45, PI, 0, true);
    mk(g, new THREE.ExtrudeGeometry(arc, { depth: 0.36, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2, curveSegments: 24 }), 0x5ec8ff, [0, 4.25, -0.18]);
    for (let k = 0; k <= 10; k++) { const a = k / 10 * PI; mk(g, S(0.13, 10, 8), [0xffd23f, 0xff6f91, 0xffffff, 0x8be07a][k % 4], [Math.cos(a) * 2.75, 4.25 + Math.sin(a) * 2.75, 0.22]); }
    mk(g, B(4.0, 0.95, 0.16), 0xfff6e6, [0, 5.15, 0]);
    mk(g, B(4.25, 1.15, 0.1), 0xff6f91, [0, 5.15, 0.1]);
    signs.push({ x: wx(P_.gate.x), y: 5.15, z: wz(P_.gate.z) - 0.09, ry: PI, w: 3.8, h: 0.85, text: 'Đảo Vui Chơi', sub: 'Mời bạn vào chơi' });
  }

  // ---- roller coaster: two red rails on a yellow spine, ties, white posts ----
  const CT = COASTER;
  {
    const { P, T: Tg, S: Sd, U } = CT, every = (k, f) => { for (let i = 0; i < P.length; i += k) f(i); };
    const railL = [], railR = [], spine = [];
    every(2, i => { railL.push(P[i].clone().addScaledVector(Sd[i], 0.42)); railR.push(P[i].clone().addScaledVector(Sd[i], -0.42)); spine.push(P[i].clone().addScaledVector(U[i], -0.3)); });
    const railM = mat(0xff4f5e, { roughness: 0.45, metalness: 0.2 });
    tube(stat, railL, 0.07, railM, true); tube(stat, railR, 0.07, railM, true); tube(stat, spine, 0.15, mat(0xffc83d, { roughness: 0.5 }), true, 8);
    const tieGeo = B(1.0, 0.08, 0.16), tieM = mat(0x8a93a6);
    every(4, i => { const m = mk(stat, tieGeo, tieM); setFrom(m, P[i].clone().addScaledVector(U[i], -0.12), basis(Tg[i], U[i], Sd[i])); });
    const postM = mat(0xf4f7ff);
    for (const [x, z, top, i] of CT.posts) {
      const g0 = gy(x, z);
      mk(stat, Cy(0.1, 0.15, top - g0, 8), postM, [x, g0 + (top - g0) / 2, z]);
      mk(stat, B(0.6, 0.1, 0.25), postM, [x, top - 0.05, z], [0, Math.atan2(Sd[i].x, Sd[i].z) + PI / 2, 0]);
      mk(stat, Cy(0.28, 0.32, 0.18, 10), mat(0xd9cdb6), [x, g0 + 0.09, z]);
    }
    // loops get two side legs each
    for (const [k, r] of [['loop1', 4.6], ['loop2', 3.6]]) {
      const i = CT.D.findIndex(d => d >= CT.marks[k]), sd = Sd[i], c = P[i].clone().addScaledVector(V(0, 1, 0), r);
      for (const sg of [-1, 1]) {
        const foot = c.clone().addScaledVector(sd, sg * 2.6); foot.y = gy(foot.x, foot.z);
        const top = c.clone().addScaledVector(sd, sg * 0.5), len = foot.distanceTo(top);
        const leg = mk(stat, Cy(0.09, 0.14, len, 8), postM); leg.position.copy(foot).lerp(top, 0.5);
        leg.quaternion.setFromUnitVectors(V(0, 1, 0), top.clone().sub(foot).normalize());
        bk(foot.x, foot.z, 0.25);
      }
    }
    // the station: deck east of the track, steps up at its north end, a striped roof and a sign
    const st = P_.station, sx = wx(st.x), z0 = wz(st.z0), z1 = wz(st.z1), cxT = wx(P_.coaster.x);
    mk(stat, B(1.6, st.y, z1 - z0), mat(0xe9dcc4), [sx, st.y / 2, (z0 + z1) / 2]);
    for (let k = 0; k < 8; k++) mk(stat, B(1.5, 0.03, 0.06), mat(0xc9b493), [sx, st.y + 0.01, z0 + 0.4 + k * (z1 - z0 - 0.8) / 7]);
    mk(stat, B(1.4, st.y * 0.5, 0.6), mat(0xd9cbb0), [sx, st.y * 0.25, z0 - 0.3]);
    mk(stat, B(0.08, 0.9, z1 - z0), mat(0xffffff), [sx + 0.78, st.y + 0.45, (z0 + z1) / 2]);
    for (const z of [z0, z1]) for (const x of [sx + 0.85, cxT - 1.1]) mk(stat, Cy(0.09, 0.09, 3.9, 8), mat(0x5a6a8a), [x, 1.95, z]);
    for (let k = 0; k < 7; k++) mk(stat, B(0.58, 0.14, z1 - z0 + 0.6), k % 2 ? 0xffffff : 0xff4f5e, [cxT - 1.3 + k * 0.56, 4.0 + Math.sin(k / 6 * PI) * 0.35, (z0 + z1) / 2]);
    const sign = G(stat, [sx + 0.95, 4.7, (z0 + z1) / 2]);
    mk(sign, B(0.12, 0.95, 3.6), 0x2b3a67, [0, 0, 0]);
    for (let k = 0; k < 5; k++) mk(sign, S(0.13, 10, 8), [0xffd23f, 0xff7eb6, 0x5ec8ff, 0x8be07a, 0xb08cff][k], [0.08, 0.32, -1.3 + k * 0.65]);
    signs.push({ x: sx + 1.02, y: 4.7, z: (z0 + z1) / 2, ry: PI / 2, w: 3.4, h: 0.7, text: 'Tàu lượn siêu tốc' });
  }
  // the train: built from the model when it loads (three cars); a hand-made stand-in until then
  const train = { cars: [], seats: [] };
  for (let k = 0; k < TRAIN.cars; k++) {
    const car = new THREE.Group(); car.name = 'car' + k; live.add(car);
    const body = new THREE.Group(); car.add(body); car.userData.body = body;
    const col = [0xff4f5e, 0x5ec8ff, 0xffd23f][k];
    mk(body, B(1.1, 0.46, 1.6), col, [0, 0.33, 0]); mk(body, B(0.9, 0.12, 1.2), 0x2b3a67, [0, 0.5, 0]); mk(body, B(1.0, 0.5, 0.14), col, [0, 0.7, -0.7]);
    car.userData.fallback = true;
    // two rows of two seats (marker +z = where the rider faces, at the rider's feet)
    for (const [row, rz] of (k ? [[0, 0.25], [1, -0.44]] : [[1, -0.44]])) for (const [side, sx] of [[0, 0.3], [1, -0.3]]) {
      const m = new THREE.Object3D(); m.position.set(sx, 0.58, rz); car.add(m); train.seats.push({ car: k, row, side, m });
    }
    train.cars.push(car);
  }
  hits.train = train.cars;

  // ---- the water slide: a blue half tube with water running in it, posts, the tower ----
  {
    const SP = SLIDE.P, ST = SLIDE.T, SS = SLIDE.S, SU = SLIDE.U, Rr = 0.62, segs = 12;
    const pos = [], idx = [], wpos = [], widx = [];
    for (let i = 0; i < SP.length; i++) {
      for (let k = 0; k <= segs; k++) { const a = -0.15 * PI + (k / segs) * 1.3 * PI, p = SP[i].clone().addScaledVector(SS[i], Math.cos(a) * Rr).addScaledVector(SU[i], -Math.sin(a) * Rr + Rr * 0.55); pos.push(p.x, p.y, p.z); }
      for (const w of [-0.34, 0.34]) { const p = SP[i].clone().addScaledVector(SS[i], w).addScaledVector(SU[i], -Rr * 0.38); wpos.push(p.x, p.y, p.z); }
      if (i) { const a0 = (i - 1) * (segs + 1), a1 = i * (segs + 1); for (let k = 0; k < segs; k++) idx.push(a0 + k, a1 + k, a0 + k + 1, a1 + k, a1 + k + 1, a0 + k + 1); widx.push((i - 1) * 2, i * 2, (i - 1) * 2 + 1, i * 2, i * 2 + 1, (i - 1) * 2 + 1); }
    }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sg.setIndex(idx); sg.computeVertexNormals();
    mk(stat, sg, new THREE.MeshStandardMaterial({ color: 0x35b6ff, roughness: 0.35, side: THREE.DoubleSide }));
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wpos, 3)); wg.setIndex(widx); wg.computeVertexNormals();
    const wm = mk(live, wg, new THREE.MeshStandardMaterial({ color: 0xc8f3ff, roughness: 0.05, transparent: true, opacity: 0.75, side: THREE.DoubleSide, emissive: 0x3fb0e0, emissiveIntensity: 0.15 }));
    wm.castShadow = false;
    for (let i = 0; i < SP.length; i += 12) { const m = mk(stat, T(Rr + 0.02, 0.05, PI * 1.2), 0xffd23f); setFrom(m, SP[i].clone().addScaledVector(SU[i], Rr * 0.55), basis(ST[i], SU[i], SS[i])); m.rotateZ(PI * 0.9); m.castShadow = false; }
    for (const [x, z, top] of SLIDE.posts) { const g0 = gy(x, z); mk(stat, Cy(0.08, 0.11, top - g0, 8), 0xffffff, [x, g0 + (top - g0) / 2, z]); }
    // the tower: centre post, spiral stairs with a railing, a round deck with a roof, a bridge to the slide
    const Tw = P_.tower, tx = wx(Tw.x), tz = wz(Tw.z);
    mk(stat, Cy(0.32, 0.38, Tw.top - 0.2, 14), 0xff9a5a, [tx, (Tw.top - 0.2) / 2, tz]);
    const rail = [], v = new THREE.Vector3();
    for (let k = 0; k <= STAIR.steps; k++) {
      const f = k / STAIR.steps, a = STAIR.a0 + f * STAIR.turn, y = f * Tw.top;
      if (k < STAIR.steps) { const st = mk(stat, B(1.0, 0.14, 0.42), k % 2 ? 0x9fe0ff : 0xffd23f); st.position.set(tx + Math.sin(a) * 0.85, y + 0.05, tz + Math.cos(a) * 0.85); st.rotation.y = a + PI / 2; }
      rail.push(V(tx + Math.sin(a) * 1.32, y + 0.95, tz + Math.cos(a) * 1.32));
      if (k % 2 === 0) mk(stat, Cy(0.035, 0.035, 0.95, 6), 0xffffff, [tx + Math.sin(a) * 1.32, y + 0.5, tz + Math.cos(a) * 1.32]);
    }
    tube(stat, rail, 0.05, 0x35b6ff, false);
    const ga = STAIR.a0, arch = G(stat, [tx + Math.sin(ga) * 1.9, 0, tz + Math.cos(ga) * 1.9], [0, ga, 0]);
    for (const x of [-0.75, 0.75]) mk(arch, Cy(0.08, 0.08, 2.2, 8), 0xff4f5e, [x, 1.1, 0]);
    mk(arch, B(1.8, 0.4, 0.12), 0x35b6ff, [0, 2.3, 0]);
    for (let k = 0; k < 5; k++) mk(arch, S(0.1, 8, 6), [0xffd23f, 0xff7eb6, 0x5ec8ff, 0x8be07a, 0xffffff][k], [-0.6 + k * 0.3, 2.3, 0.09]);
    mk(stat, Cy(Tw.r, Tw.r, 0.22, 22), 0xff4f5e, [tx, Tw.top - 0.11, tz]);
    const ring = [];
    for (let k = 0; k <= 26; k++) { const a = PI / 2 + 0.45 + k / 26 * (PI * 2 - 0.9); ring.push(V(tx + Math.sin(a) * 1.4, Tw.top + 0.85, tz + Math.cos(a) * 1.4)); if (k % 3 === 0) mk(stat, Cy(0.035, 0.035, 0.85, 6), 0xffffff, [tx + Math.sin(a) * 1.4, Tw.top + 0.42, tz + Math.cos(a) * 1.4]); }
    tube(stat, ring, 0.05, 0x35b6ff, false);
    for (let k = 0; k < 4; k++) { const a = PI / 4 + k * PI / 2; mk(stat, Cy(0.06, 0.06, 2.3, 6), 0xffffff, [tx + Math.sin(a) * 1.3, Tw.top + 1.15, tz + Math.cos(a) * 1.3]); }
    mk(stat, Co(2.0, 1.3, 12), 0x35b6ff, [tx, Tw.top + 2.9, tz]);
    mk(stat, S(0.22, 10, 8), 0xffd23f, [tx, Tw.top + 3.6, tz]);
    const b0 = tx + Tw.r - 0.1, b1 = SP[0].x + 0.1;
    mk(stat, B(b1 - b0, 0.15, 1.1), 0xff4f5e, [(b0 + b1) / 2, Tw.top - 0.08, tz]);
    for (const dz of [-0.55, 0.55]) mk(stat, B(b1 - b0, 0.07, 0.06), 0xffffff, [(b0 + b1) / 2, Tw.top + 0.8, tz + dz]);
  }

  // ---- the pool on its raised deck ----
  const pool = {};
  {
    const p = P_.pool, cx = wx(p.x), cz = wz(p.z), dw = p.hw + p.apron, dd = p.hd + p.apron;
    // deck: four slabs round the water, an edge step all round
    const deckM = mat(0xf3e6cf), rimM = mat(0xffffff);
    mk(stat, B(dw * 2, p.deck, p.apron), deckM, [cx, p.deck / 2, cz - p.hd - p.apron / 2]);
    mk(stat, B(dw * 2, p.deck, p.apron), deckM, [cx, p.deck / 2, cz + p.hd + p.apron / 2]);
    mk(stat, B(p.apron, p.deck, p.hd * 2), deckM, [cx - p.hw - p.apron / 2, p.deck / 2, cz]);
    mk(stat, B(p.apron, p.deck, p.hd * 2), deckM, [cx + p.hw + p.apron / 2, p.deck / 2, cz]);
    mk(stat, B(dw * 2 + 0.9, p.deck * 0.5, dd * 2 + 0.9), mat(0xe3d2b4), [cx, p.deck * 0.25, cz]);
    for (let i = 0; i < 12; i++) mk(stat, B(0.04, 0.01, p.apron), mat(0xd8c7aa), [cx - dw + 0.4 + i * (dw * 2 - 0.8) / 11, p.deck + 0.005, cz - p.hd - p.apron / 2]);
    // the basin: blue tiles, lane lines, a white coping
    mk(stat, B(p.hw * 2, 0.04, p.hd * 2), mat(0x7fd0f0), [cx, p.deck * 0.5 + 0.02, cz]).castShadow = false;
    for (let k = 0; k < 4; k++) mk(stat, B(p.hw * 2 - 0.6, 0.01, 0.08), mat(0x3a8fd0), [cx, p.deck * 0.5 + 0.045, cz - p.hd + 1.2 + k * 1.2]).castShadow = false;
    for (const s of [-1, 1]) { mk(stat, B(p.hw * 2 + 0.3, 0.1, 0.18), rimM, [cx, p.deck + 0.03, cz + s * (p.hd + 0.07)]); mk(stat, B(0.18, 0.1, p.hd * 2), rimM, [cx + s * (p.hw + 0.07), p.deck + 0.03, cz]); }
    for (const s of [-1, 1]) mk(stat, B(p.hw * 2, p.deck * 0.5, 0.06), mat(0x9fdcf5), [cx, p.deck * 0.75, cz + s * p.hd]);
    for (const s of [-1, 1]) mk(stat, B(0.06, p.deck * 0.5, p.hd * 2), mat(0x9fdcf5), [cx + s * p.hw, p.deck * 0.75, cz]);
    const water = mk(live, B(p.hw * 2, 0.05, p.hd * 2), new THREE.MeshStandardMaterial({ color: 0x4fc3f7, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.72, emissive: 0x1a7fb0, emissiveIntensity: 0.12 }), [cx, p.water, cz]);
    water.castShadow = false; water.receiveShadow = true; pool.water = water;
    // ladder and floats
    for (const dx of [-0.3, 0.3]) mk(stat, T(0.35, 0.04, PI), 0xdfe6f2, [cx + 2 + dx, p.deck + 0.1, cz - p.hd - 0.05], [0, PI / 2, 0]);
    pool.floats = [[-2.6, 0.9, 0xff7eb6], [1.6, -1.2, 0xffd23f], [3.0, 1.4, 0x8be07a]].map(([dx, dz, c]) => { const f = mk(live, T(0.42, 0.16), c, [cx + dx, p.water + 0.08, cz + dz], [PI / 2, 0, 0]); f.userData = { x: cx + dx, z: cz + dz, ph: R() * 6 }; return f; });
  }

  // ---- Ferris wheel: built by hand, cabins stay upright ----
  const ferris = { cabins: [], seats: [], ang: 0 };
  {
    const F = P_.ferris, fx = wx(F.x), fz = wz(F.z), hub = V(fx, F.hub, fz);
    const legM = mat(0xffffff), rimM = mat(0xff6f91, { roughness: 0.5 }), spokeM = mat(0xfff3f7);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const foot = V(fx + sx * 1.6, 0, fz + sz * 3.4), top = V(fx + sx * 1.05, F.hub, fz), len = foot.distanceTo(top);
      const leg = mk(stat, Cy(0.13, 0.2, len, 10), legM); leg.position.copy(foot).lerp(top, 0.5);
      leg.quaternion.setFromUnitVectors(V(0, 1, 0), top.clone().sub(foot).normalize());
      mk(stat, Cy(0.35, 0.4, 0.25, 10), mat(0xd9cdb6), [foot.x, 0.12, foot.z]);
      bk(foot.x, foot.z, 0.3);
    }
    mk(stat, Cy(0.22, 0.22, 2.4, 12), mat(0x8a93a6), [fx, F.hub, fz], [0, 0, PI / 2]);
    // platform and steps on the west side
    mk(stat, B(3.4, 0.28, 3.2), mat(0xe9dcc4), [wx(F.x - 2.6), 0.14, fz]);
    mk(stat, B(0.6, 0.14, 2.4), mat(0xd9cbb0), [wx(F.x - 4.5), 0.07, fz]);
    const wheel = G(live, [fx, F.hub, fz]);
    for (const sx of [-0.85, 0.85]) {
      mk(wheel, T(F.R, 0.13), rimM, [sx, 0, 0], [0, PI / 2, 0]);
      mk(wheel, T(F.R * 0.55, 0.07), spokeM, [sx, 0, 0], [0, PI / 2, 0]);
      for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2; mk(wheel, Cy(0.045, 0.045, F.R, 6), spokeM, [sx, Math.sin(a) * F.R / 2, Math.cos(a) * F.R / 2], [a, 0, 0]); }
    }
    for (let i = 0; i < 24; i++) { const a = i / 24 * PI * 2; mk(wheel, S(0.11, 8, 6), i % 2 ? 0xffd23f : 0xffffff, [-0.95, Math.sin(a) * F.R, Math.cos(a) * F.R]); mk(wheel, S(0.11, 8, 6), i % 2 ? 0xffd23f : 0xffffff, [0.95, Math.sin(a) * F.R, Math.cos(a) * F.R]); }
    mk(wheel, Cy(0.55, 0.55, 2.1, 14), mat(0xffd23f), [0, 0, 0], [0, 0, PI / 2]);
    const cabCols = [0xff6f91, 0x5ec8ff, 0xffd23f, 0x8be07a, 0xb08cff, 0xff9a4a, 0x4fd1c5, 0xff7eb6];
    for (let i = 0; i < F.n; i++) {
      const cab = G(live), col = cabCols[i % cabCols.length];
      // hung from a bar between the rims: roof, four posts, a floor, a bench facing west and one facing east
      mk(cab, Cy(0.05, 0.05, 1.8, 6), 0x8a93a6, [0, 0, 0], [0, 0, PI / 2]);
      mk(cab, Cy(0.04, 0.04, 0.5, 6), 0x8a93a6, [0, -0.25, 0]);
      const rf = new THREE.Shape(); rf.moveTo(-0.95, 0); rf.quadraticCurveTo(0, 0.55, 0.95, 0); rf.lineTo(-0.95, 0);
      mk(cab, new THREE.ExtrudeGeometry(rf, { depth: 1.5, bevelEnabled: false, curveSegments: 10 }), col, [0, -0.55, -0.75], [0, 0, 0]);
      for (const x of [-0.75, 0.75]) for (const z of [-0.6, 0.6]) mk(cab, Cy(0.035, 0.035, 1.6, 6), 0xffffff, [x, -1.35, z]);
      mk(cab, B(1.7, 0.12, 1.4), col, [0, -2.15, 0]);
      mk(cab, B(1.72, 0.45, 0.05), 0xffffff, [0, -1.95, 0.68]); mk(cab, B(1.72, 0.45, 0.05), 0xffffff, [0, -1.95, -0.68]);
      mk(cab, B(0.05, 0.45, 1.36), 0xffffff, [0.84, -1.95, 0]);
      mk(cab, B(0.42, 0.1, 1.2), 0xfff6e6, [0.55, -1.75, 0]); mk(cab, B(0.08, 0.5, 1.2), 0xfff6e6, [0.76, -1.5, 0]);
      // riders sit on the bench, facing west (-x)
      const m1 = new THREE.Object3D(); m1.position.set(0.5, -1.7, 0.3); m1.rotation.y = -PI / 2; cab.add(m1);
      const m2 = new THREE.Object3D(); m2.position.set(0.5, -1.7, -0.3); m2.rotation.y = -PI / 2; cab.add(m2);
      ferris.cabins.push(cab); ferris.seats.push([m1, m2]);
    }
    ferris.wheel = wheel; ferris.hub = hub;
    const place = () => {
      wheel.rotation.x = ferris.ang;
      ferris.cabins.forEach((c, i) => { const a = ferris.ang + i / F.n * PI * 2; c.position.set(fx, F.hub + Math.sin(a - PI / 2) * F.R, fz + Math.cos(a - PI / 2) * F.R); });
    };
    ferris.place = place; place();
    hits.ferris = [wheel, ...ferris.cabins];
  }

  // ---- teacups: a turning floor, four cups turning on it ----
  const cups = { list: [], seats: [], spin: 0 };
  {
    const Q = P_.teacups, qx = wx(Q.x), qz = wz(Q.z);
    mk(stat, Cy(Q.r + 0.35, Q.r + 0.5, 0.22, 40), mat(0xffffff), [qx, 0.11, qz]);
    const turn = G(live, [qx, 0.22, qz]);
    for (let i = 0; i < 12; i++) mk(turn, new THREE.CylinderGeometry(Q.r, Q.r, 0.12, 6, 1, false, i / 12 * PI * 2, PI * 2 / 12), i % 2 ? 0xff9fc4 : 0xfff0f6, [0, 0.06, 0]);
    mk(turn, Cy(0.9, 1.1, 0.7, 20), 0x5ec8ff, [0, 0.47, 0]);
    mk(turn, new THREE.SphereGeometry(0.75, 20, 12, 0, PI * 2, 0, PI / 2), 0xffd23f, [0, 0.82, 0]);
    mk(turn, S(0.18, 10, 8), 0xff6f91, [0, 1.6, 0]);
    for (let i = 0; i < Q.n; i++) {
      const a = i / Q.n * PI * 2 + PI / 4, cup = G(turn, [Math.cos(a) * Q.cupR, 0.12, Math.sin(a) * Q.cupR]);
      const body = G(cup); cup.userData.body = body;
      // a hand-made cup until the model loads
      mk(body, new THREE.CylinderGeometry(0.95, 0.65, 0.9, 20, 1, true), [0xff6f91, 0x5ec8ff, 0xffd23f, 0x8be07a][i], [0, 0.55, 0]).material.side = THREE.DoubleSide;
      mk(body, Cy(0.65, 0.65, 0.1, 20), 0xffffff, [0, 0.12, 0]);
      body.userData.fallback = true;
      const m1 = new THREE.Object3D(); m1.position.set(-0.3, 0.5, 0.3); cup.add(m1);
      const m2 = new THREE.Object3D(); m2.position.set(0.3, 0.5, 0.3); cup.add(m2);
      // riders face the wheel in the middle of the cup
      m1.rotation.y = PI; m2.rotation.y = PI;
      cups.list.push(cup); cups.seats.push([m1, m2]);
    }
    cups.turn = turn;
    hits.teacups = [turn];
  }

  // ---- carousel: the model turns as one piece ----
  const carousel = { group: G(live, [wx(P_.carousel.x), 0, wz(P_.carousel.z)]), seats: [] };
  {
    const g = carousel.group;
    // a stand-in until the model loads
    const fb = G(g); fb.userData.fallback = true; carousel.fallback = fb;
    mk(fb, Cy(P_.carousel.r, P_.carousel.r, 0.4, 28), 0xfff6e6, [0, 0.2, 0]);
    mk(fb, Co(P_.carousel.r + 0.2, 1.4, 28), 0xff6f91, [0, 4.4, 0]);
    mk(fb, Cy(0.3, 0.3, 4, 12), 0xffd23f, [0, 2.2, 0]);
    // the two unicorns' saddles (the model's own, read off it): one faces west, the other east
    for (const sx of [-1, 1]) { const m = new THREE.Object3D(); m.position.set(sx * 1.15, 1.58, 0.9); m.rotation.y = sx * PI / 2; g.add(m); carousel.seats.push(m); }
    hits.carousel = [g];
  }

  // ---- bumper car arena ----
  const arena = { cars: [], seats: [] };
  {
    const A = P_.arena, ax = wx(A.x), az = wz(A.z), w = A.hw * 2, d = A.hd * 2;
    mk(stat, B(w + 0.4, 0.08, d + 0.4), mat(0x3b4a6b), [ax, 0.04, az]).castShadow = false;
    for (let i = 0; i < 11; i++) mk(stat, B(w, 0.005, 0.05), mat(0x6f84b5), [ax, 0.085, az - A.hd + 0.5 + i], null).castShadow = false;
    const wall = (x, z, len, along) => { const n = Math.max(1, Math.round(len / 0.8)); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n - 0.5; mk(stat, along ? B(len / n - 0.04, 0.42, 0.24) : B(0.24, 0.42, len / n - 0.04), i % 2 ? 0xffd23f : 0xff4f5e, along ? [x + t * len, 0.29, z] : [x, 0.29, z + t * len]); } };
    const g0 = wx(A.gate) - 1.3, g1 = wx(A.gate) + 1.3, L = ax - A.hw, Rr = ax + A.hw;
    wall((L + g0) / 2, az - A.hd - 0.12, g0 - L, true); wall((g1 + Rr) / 2, az - A.hd - 0.12, Rr - g1, true);
    wall(ax, az + A.hd + 0.12, w + 0.3, true); wall(L - 0.12, az, d, false); wall(Rr + 0.12, az, d, false);
    // a roof of bright stripes on eight poles, with lights
    const poleM = mat(0xffffff);
    for (const sx of [-1, -1 / 3, 1 / 3, 1]) for (const sz of [-1, 1]) mk(stat, Cy(0.09, 0.09, 4.2, 8), poleM, [ax + sx * (A.hw + 0.12), 2.1, az + sz * (A.hd + 0.12)]);
    // an open frame overhead: striped beams round the edge, so the cars stay in view
    for (const sz of [-1, 1]) for (let k = 0; k < 12; k++) mk(stat, B(w / 12 - 0.02, 0.22, 0.9), k % 2 ? 0x5ec8ff : 0xffffff, [L + (k + 0.5) * w / 12, 4.25, az + sz * (A.hd + 0.12 - 0.45)]);
    for (const sx of [-1, 1]) for (let k = 0; k < 8; k++) mk(stat, B(0.9, 0.22, d / 8 - 0.02), k % 2 ? 0xffffff : 0x5ec8ff, [ax + sx * (A.hw + 0.12 - 0.45), 4.25, az - A.hd + (k + 0.5) * d / 8]);
    for (let k = 1; k < 4; k++) mk(stat, Cy(0.05, 0.05, d, 6), 0xffffff, [L + k * w / 4, 4.3, az], [PI / 2, 0, 0]);
    for (let k = 0; k < 16; k++) mk(stat, S(0.09, 8, 6), [0xffd23f, 0xff6f91, 0x8be07a, 0xffffff][k % 4], [L + (k + 0.5) * w / 16, 4.12, az - A.hd - 0.12]);
    // gate arch
    for (const s of [-1, 1]) mk(stat, Cy(0.1, 0.1, 2.6, 8), 0xff4f5e, [wx(A.gate) + s * 1.3, 1.3, az - A.hd - 0.12]);
    mk(stat, B(2.8, 0.55, 0.1), 0x2b3a67, [wx(A.gate), 2.75, az - A.hd - 0.12]);
    signs.push({ x: wx(A.gate), y: 2.75, z: az - A.hd - 0.18, ry: PI, w: 2.6, h: 0.5, text: 'Xe điện đụng' });
    // five cars: hand-made stand-ins until the model loads
    const cols = [0xff4f5e, 0x5ec8ff, 0xffd23f, 0x8be07a, 0xb08cff];
    for (let i = 0; i < 5; i++) {
      const car = G(live), body = G(car); car.userData.body = body; body.userData.fallback = true;
      mk(body, Cy(0.95, 1.05, 0.45, 18), cols[i], [0, 0.35, 0], null, [1.2, 1, 0.85]);
      mk(body, T(1.1, 0.12), 0x2b3a67, [0, 0.2, 0], [PI / 2, 0, 0], [1.13, 0.86, 1]);
      mk(body, Cy(0.03, 0.03, 2.2, 6), 0xdddddd, [0.6, 1.4, 0]);
      const st = { x: ax - A.hw + 2 + i * 2.8, z: az + (i % 2 ? 2 : -1.5), h: i * 1.3, v: 0, vx: 0, vz: 0, spin: 0 };
      car.userData.st = st;
      // the driver on the left seat, a passenger on the right; both face forward
      const m1 = new THREE.Object3D(); m1.position.set(0.25, 0.42, -0.5); car.add(m1);
      const m2 = new THREE.Object3D(); m2.position.set(-0.25, 0.42, -0.5); car.add(m2);
      arena.cars.push(car); arena.seats.push([m1, m2]);
    }
    arena.box = { x: ax, z: az, hw: A.hw - 0.2, hd: A.hd - 0.2 };
    hits.arena = arena.cars;
  }

  // the park's own little things that move: pool floats bob, slide water flows
  anim.push({ update: (t, dt) => {
    for (const f of pool.floats) { const u = f.userData; f.position.set(u.x + Math.sin(t * 0.3 + u.ph) * 0.4, P_.pool.water + 0.08 + Math.sin(t * 1.7 + u.ph) * 0.03, u.z + Math.cos(t * 0.27 + u.ph) * 0.3); f.rotation.z = t * 0.2 + u.ph; }
  } });

  root.userData = { stat, live, anim, ground, hits, signs, train, ferris, cups, carousel, arena, pool };
  return root;
}

// The ride models, swapped in for the stand-ins once loaded: the train is cut into its three cars.
export function fitRideModels(park, models) {
  const ud = park.userData, mkMesh = (geo, md) => { const m = new THREE.Mesh(geo, md.mat); m.castShadow = true; m.receiveShadow = true; return m; };
  const clearFallback = g => { for (const c of [...g.children]) if (c.userData.fallback || c.isMesh) g.remove(c); };
  // train: model 1.9 long with the nose at -x; three cars side by side along x
  const tm = models.train;
  if (tm) {
    const k = 2.75, cuts = cutAlongX(tm.geo, 3);
    ud.train.cars.forEach((car, i) => {
      const body = car.userData.body; clearFallback(body);
      const m = mkMesh(cuts[i], tm); m.scale.setScalar(k);
      // the model's nose points -x; the car's front is +z
      m.rotation.y = PI / 2; body.add(m);
    });
    ud.train.model = true;
  }
  const bm = models.bumper;
  if (bm) for (const car of ud.arena.cars) {
    const body = car.userData.body; clearFallback(body);
    const m = mkMesh(bm.geo, bm); m.scale.setScalar(1.26); m.rotation.y = PI / 2; body.add(m);
  }
  const cm = models.teacup;
  if (cm) for (const cup of ud.cups.list) {
    const body = cup.userData.body; clearFallback(body);
    const m = mkMesh(cm.geo, cm); m.scale.setScalar(1.2); body.add(m);
  }
  const km = models.carousel;
  if (km) {
    const g = ud.carousel.group; g.remove(ud.carousel.fallback);
    const m = mkMesh(km.geo, km); m.scale.setScalar(P_.carousel.scale); g.add(m);
  }
}
// split a geometry into n pieces by the x of each triangle's middle; each piece centred on its own x
function cutAlongX(geo, n) {
  const g = geo.index ? geo.toNonIndexed() : geo, pos = g.getAttribute('position'), bb = new THREE.Box3().setFromBufferAttribute(pos);
  const w = (bb.max.x - bb.min.x) / n, outs = Array.from({ length: n }, () => ({ p: [], nn: [], uv: [] }));
  const nrm = g.getAttribute('normal'), uv = g.getAttribute('uv');
  for (let t = 0; t < pos.count; t += 3) {
    const cx = (pos.getX(t) + pos.getX(t + 1) + pos.getX(t + 2)) / 3, k = Math.min(n - 1, Math.max(0, Math.floor((cx - bb.min.x) / w))), o = outs[k];
    for (let j = 0; j < 3; j++) { o.p.push(pos.getX(t + j), pos.getY(t + j), pos.getZ(t + j)); if (nrm) o.nn.push(nrm.getX(t + j), nrm.getY(t + j), nrm.getZ(t + j)); if (uv) o.uv.push(uv.getX(t + j), uv.getY(t + j)); }
  }
  return outs.map((o, k) => {
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3));
    if (o.nn.length) out.setAttribute('normal', new THREE.Float32BufferAttribute(o.nn, 3)); else out.computeVertexNormals();
    if (o.uv.length) out.setAttribute('uv', new THREE.Float32BufferAttribute(o.uv, 2));
    out.translate(-(bb.min.x + (k + 0.5) * w), 0, 0);
    out.computeBoundingBox(); out.computeBoundingSphere();
    return out;
  });
}
