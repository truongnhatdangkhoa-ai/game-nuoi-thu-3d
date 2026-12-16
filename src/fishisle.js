// The fishing island ("Đảo Câu Cá"), west of home across its bridge: a big lake with a little islet, wooden piers
// to fish from, a boat dock with two rowboats, koi swimming under the water, ducks, reeds, lily pads and a hut.
// The layout and the walking rules (FISH_HOOK) are set when this file loads; buildFishIsle makes the meshes.
import * as THREE from 'three';
import { FISH, FISH_HOOK, islandU, groundY, islandGeo, hash, vnoise, fbm, cobble, mix, C, ss, GRASS_A, GRASS_B, GRASS_C, SAND, SAND_W, rng } from './island.js';
import { kit } from './pets.js';
import { fuseGroup } from './util3d.js';

const PI = Math.PI;
export const FX = FISH.x, FZ = FISH.z;
const wx = x => FX + x, wz = z => FZ + z;

// ---------- layout (local metres; +x is east, toward home) ----------
export const FK = {
  gate: { x: 27.5, z: 0 },
  lake: { x: -4, z: 0, rx: 15, rz: 11.5, y: -0.12 },
  islet: { x: -9, z: 1.5, r: 2.3 },
  deck: 0.3,
  hut: { x: -1, z: -18.2, w: 4.6, d: 3.4 },
  ring: { rx: 18, rz: 14 },
};
const L = FK.lake;
// the piers, as boxes over the water (local)
export const PIERS = [
  { x: 9, z: 0, hw: 4.2, hd: 0.9 },      // east pier, from the shore out west
  { x: 5.1, z: 0, hw: 0.9, hd: 3.2 },    // its T end
  { x: -6, z: -9.6, hw: 0.9, hd: 3.6 },  // north pier
  { x: -10, z: 9.4, hw: 0.9, hd: 3.4 },  // boat dock (south)
];
// how far a point is into the lake: < 1 is water
export const lakeE = (lx, lz) => ((lx - L.x) / L.rx) ** 2 + ((lz - L.z) / L.rz) ** 2;
const onPierL = (lx, lz, m = 0) => PIERS.some(p => Math.abs(lx - p.x) < p.hw - m && Math.abs(lz - p.z) < p.hd - m);
export function onPier(x, z, m = 0) { return onPierL(x - FX, z - FZ, m); }
export function inLake(x, z) { return lakeE(x - FX, z - FZ) < 1.0; }
// the lake bowl: a soft bank, then deeper toward the middle
function dip(lx, lz) {
  const e = lakeE(lx, lz);
  let d = -0.1 * ss(1.2, 1.0, e) - 1.55 * ss(1.0, 0.5, e);
  const i = FK.islet, r = Math.hypot(lx - i.x, lz - i.z);
  if (r < i.r + 1.2) d = Math.max(d, -0.1 + 0.5 * ss(i.r + 1.2, i.r * 0.4, r));
  return d;
}
export function fishGround(x, z) { return groundY(islandU(FISH, x, z)) + dip(x - FX, z - FZ); }

// where you fish from: on the piers and two spots on the bank; face is the way to the water
const shoreAt = (a, k = 1.12) => ({ x: L.x + L.rx * Math.sqrt(k) * Math.cos(a), z: L.z + L.rz * Math.sqrt(k) * Math.sin(a) });
export const FISH_SPOTS_AT = (() => {
  const out = [];
  const add = (lx, lz, face, stool) => out.push({ x: wx(lx), z: wz(lz), face, y: onPierL(lx, lz) ? FK.deck : null, tx: wx(lx + Math.sin(face) * 3.4), tz: wz(lz + Math.cos(face) * 3.4), stool });
  add(4.6, -2.4, -PI / 2); add(4.6, 2.4, -PI / 2); add(-6, -6.5, 0);
  for (const a of [2.42, -0.86]) { const p = shoreAt(a); add(p.x, p.z, Math.atan2(L.x - p.x, L.z - p.z), true); }
  return out;
})();
// the boats tie up either side of the boat dock's end, bows to the north
export const BOAT_HOME = [{ x: wx(-8.25), z: wz(7.7), h: PI }, { x: wx(-11.75), z: wz(7.7), h: PI }];
export const BOAT_ENTRY = { x: wx(-10), z: wz(6.7) };
// where a boat may go: on the water, clear of the islet and the piers
export function boatFree(x, z) {
  const lx = x - FX, lz = z - FZ;
  if (lakeE(lx, lz) > 0.8) return false;
  if (Math.hypot(lx - FK.islet.x, lz - FK.islet.z) < FK.islet.r + 1.3) return false;
  return !PIERS.some(p => Math.abs(lx - p.x) < p.hw + 0.8 && Math.abs(lz - p.z) < p.hd + 0.8);
}

// ---------- paths ----------
const ringPts = (() => { const o = []; for (let i = 0; i <= 48; i++) { const a = i / 48 * PI * 2; o.push([L.x + FK.ring.rx * Math.cos(a), L.z + FK.ring.rz * Math.sin(a)]); } return o; })();
const PATHS = [
  { w: 1.5, pts: [[FISH.r * 1.1, 0], [27, 0], [20, 0.3], [14, 0]] },
  { w: 1.0, pts: ringPts },
  { w: 0.85, pts: [[-1, -14], [-1, -16.4]] },
];
function segDist(px, pz, ax, az, bx, bz) {
  const vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz, t = l2 ? Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / l2)) : 0;
  return Math.hypot(px - ax - vx * t, pz - az - vz * t);
}
function pathDist(x, z) {
  let d = 1e9;
  for (const p of PATHS) for (let i = 0; i < p.pts.length - 1; i++) { const a = p.pts[i], b = p.pts[i + 1]; d = Math.min(d, segDist(x, z, a[0], a[1], b[0], b[1]) - p.w); }
  return Math.min(d, Math.hypot(x - 15.5, z) - 3.2);
}

// ---------- scenery models (props.js), world space ----------
export const FISH_SPOTS = (() => {
  const out = [], R = rng(83), S = (k, x, z, o) => out.push(Object.assign({ k, x: wx(x), z: wz(z) }, o));
  // lamps along the walk in and round the lake
  for (const [x, z] of [[24, -2], [24, 2], [17.5, -3.4], [17.5, 3.4]]) S('plamp', x, z, { ry: R() * 6.28, h: 3.1 });
  for (let i = 0; i < 10; i++) { const a = (i + 0.5) / 10 * PI * 2, x = L.x + (FK.ring.rx + 1.5) * Math.cos(a), z = L.z + (FK.ring.rz + 1.5) * Math.sin(a); if (Math.abs(z) < 3 && x > 0) continue; S('plamp', x, z, { ry: R() * 6.28, h: 3.1 }); }
  // benches on the outside of the ring path, looking at the lake
  for (const a of [0.75, 1.55, 3.6, 4.4, 5.3]) { const x = L.x + (FK.ring.rx + 1.7) * Math.cos(a), z = L.z + (FK.ring.rz + 1.7) * Math.sin(a); S(a > 3 && a < 5 ? 'bench1' : 'bench0', x, z, { ry: Math.atan2(-(L.z - z), L.x - x) + PI / 2, w: 1.8 }); }
  // trees round the outside
  const kinds = ['maple', 'oak1', 'oak2', 'cherry', 'maple', 'cherry'];
  for (let i = 0; i < 30; i++) {
    const a = i / 30 * PI * 2 + R() * 0.12, u = 0.72 + R() * 0.14, x = Math.cos(a) * 31 * u, z = Math.sin(a) * 31 * u;
    if (Math.abs(a) < 0.22 || Math.abs(a - PI * 2) < 0.22) continue; // the walk in
    if (Math.hypot(x - FK.hut.x, z - FK.hut.z) < 5) continue;
    if (lakeE(x, z) < 1.9) continue;
    const k = kinds[i % kinds.length]; S(k, x, z, { ry: R() * 6.28, h: (k === 'cherry' ? 4.0 : 4.8) * (0.85 + R() * 0.3) });
  }
  S('cherry', FK.islet.x, FK.islet.z, { ry: 1.2, h: 3.6, y: 0.28 });
  // flowers and grass by the paths and the bank
  for (const [x, z] of [[21, -2.6], [21, 2.6], [12.6, -4.2], [12.6, 4.2], [-1, -21.4], [-4.4, -16.5], [2.6, -16.6]]) S('flowerbush', x, z, { ry: R() * 6.28, h: 0.75 });
  for (let i = 0; i < 14; i++) { const a = R() * PI * 2, p = shoreAt(a, 1.32 + R() * 0.05); if (FISH_SPOTS_AT.some(s => Math.hypot(wx(p.x) - s.x, wz(p.z) - s.z) < 2.5)) continue; if (PIERS.some(q => Math.abs(p.x - q.x) < q.hw + 1.2 && Math.abs(p.z - q.z) < q.hd + 1.2)) continue; S('grass', p.x, p.z, { ry: R() * 6.28, h: 0.65 }); }
  // rocks on the beach
  for (let i = 0; i < 22; i++) { const a = R() * PI * 2; if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.25) continue; const u = 1.03 + R() * 0.1, r = 31 * u, x = Math.cos(a) * r, z = Math.sin(a) * r; S('rock', x, z, { ry: R() * 6.28, w: 0.6 + R() * 0.9, y: groundY(islandU({ x: 0, z: 0, r: 31, seed: FISH.seed }, x, z)) - 0.05, beach: true }); }
  return out;
})();

// ---------- walking rules ----------
// the lake can be swum in where it is deeper than 0.3 m (not on the piers); the islet in it is dry land
const lakeSwim = (x, z) => !onPier(x, z) && lakeE(x - FX, z - FZ) < 1 && fishGround(x, z) < L.y - 0.3;
FISH_HOOK.stand = (x, z) => onPier(x, z) ? FK.deck : lakeSwim(x, z) ? L.y - 0.18 : fishGround(x, z);
FISH_HOOK.walk = null;
FISH_HOOK.swim = lakeSwim;
{
  const B = FISH_HOOK.block, bk = (x, z, r) => B.push({ x, z, r }), bx = (x, z, hw, hd) => B.push({ x, z, hw, hd });
  const h = FK.hut; bx(wx(h.x), wz(h.z), h.w / 2 + 0.2, h.d / 2 + 0.2);
  for (const s of [-1, 1]) bk(wx(FK.gate.x), wz(FK.gate.z + s * 2.3), 0.3);
  for (const s of FISH_SPOTS) {
    if (s.beach || s.k === 'grass') continue;
    bk(s.x, s.z, s.k === 'plamp' ? 0.18 : s.k === 'flowerbush' ? 0.45 : s.k.startsWith('bench') ? 0.7 : 0.5);
  }
  // lanterns at the pier ends
  for (const [x, z] of [[4.4, -3.2], [4.4, 3.2], [-6.8, -6.2], [-10.8, 6.2]]) bk(wx(x), wz(z), 0.14);
  // stools and buckets by the shore spots
  for (const s of FISH_SPOTS_AT) if (s.stool) bk(s.x - Math.sin(s.face) * 0.9 + Math.cos(s.face) * 0.8, s.z - Math.cos(s.face) * 0.9 - Math.sin(s.face) * 0.8, 0.25);
}
export const LANTERNS = [[4.4, -3.2], [4.4, 3.2], [-6.8, -6.2], [-10.8, 6.2]];

// ---------- the ground picture ----------
const PATH_A = C(0xe9d2ad), PATH_B = C(0xd9bb8e), PATH_G = C(0xa88660), MUD = C(0xb8a47c), BED_A = C(0x6e9a7a), BED_B = C(0x3f6a5e);
function fishPixels(N, half) {
  const out = new Uint8Array(N * N * 4);
  const G = 220, gs = half * 2 / (G - 1), pdf = new Float32Array(G * G);
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) pdf[j * G + i] = pathDist(-half + i * gs, -half + j * gs);
  const pdAt = (x, z) => {
    const fx = (x + half) / gs, fz = (z + half) / gs, i = Math.min(G - 2, Math.max(0, fx | 0)), j = Math.min(G - 2, Math.max(0, fz | 0)), u = fx - i, v = fz - j, k = j * G + i;
    return (pdf[k] * (1 - u) + pdf[k + 1] * u) * (1 - v) + (pdf[k + G] * (1 - u) + pdf[k + G + 1] * u) * v;
  };
  const isl = { x: 0, z: 0, r: FISH.r, seed: FISH.seed };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = -half + (i + 0.5) / N * half * 2, z = -half + (j + 0.5) / N * half * 2;
    const u = islandU(isl, x, z), o = (j * N + i) * 4, n2 = vnoise(x * 1.7 + 80, z * 1.7 + 11);
    let c;
    if (u > 1.0) c = mix(mix(SAND, SAND_W, ss(1.06, 1.16, u) * 0.85), SAND, n2 * 0.2);
    else {
      const n = fbm(x * 0.18 + 41, z * 0.18 + 9);
      c = mix(GRASS_A, GRASS_B, ss(0.35, 0.75, n));
      c = mix(c, GRASS_C, ss(0.62, 0.9, vnoise(x * 0.09 + 12, z * 0.09 + 50)) * 0.6);
      c = mix(c, mix(SAND, SAND_W, n2 * 0.2), ss(0.955, 1.0, u + (n - 0.5) * 0.03));
      const e = lakeE(x, z), ir = Math.hypot(x - FK.islet.x, z - FK.islet.z);
      // the bank: sand and mud, then the lake bed, darker where it is deep
      if (e < 1.3) c = mix(c, mix(SAND, MUD, n2 * 0.5), ss(1.3, 1.12, e + (n - 0.5) * 0.06));
      if (e < 1.02) c = mix(c, mix(BED_A, BED_B, ss(0.95, 0.45, e)), ss(1.02, 0.85, e));
      if (ir < FK.islet.r + 1.2) c = mix(c, ir < FK.islet.r * 0.75 ? mix(GRASS_A, GRASS_B, n2) : mix(SAND, MUD, n2 * 0.4), ss(FK.islet.r + 1.2, FK.islet.r, ir));
      const pd = pdAt(x, z);
      if (pd < 0.25 && e > 1.05) {
        const cb = cobble(x, z, 0.62);
        const st = mix(mix(PATH_A, PATH_B, cb.id * 0.8), PATH_G, ss(0.08, 0.03, cb.edge));
        c = mix(c, st, ss(0.25, 0.0, pd + (n2 - 0.5) * 0.12));
      }
    }
    out[o] = Math.round(Math.min(1, c[0]) * 255); out[o + 1] = Math.round(Math.min(1, c[1]) * 255); out[o + 2] = Math.round(Math.min(1, c[2]) * 255); out[o + 3] = 255;
  }
  return out;
}

// ---------- a rowboat: local +z is the bow; seats carry markers for the girl and the pet ----------
export function makeBoat(K, color) {
  const { mk, mat, B, Cy, G } = K, g = new THREE.Group();
  const wood = mat(0xb07a46), woodD = mat(0x7a5232), paint = mat(color, { roughness: 0.6 });
  const hull = new THREE.SphereGeometry(1, 22, 10, 0, PI * 2, PI / 2, PI / 2);
  mk(g, hull, mat(color, { roughness: 0.6, side: THREE.DoubleSide }), [0, 0.3, 0], null, [0.72, 0.44, 1.55]);
  mk(g, hull, mat(0xe9d6b6, { roughness: 0.8 }), [0, 0.31, 0], null, [0.66, 0.38, 1.47]);
  mk(g, new THREE.TorusGeometry(1, 0.045, 6, 40), woodD, [0, 0.31, 0], [PI / 2, 0, 0], [0.72, 1.55, 1]);
  for (const [z, w] of [[-0.05, 1.3], [0.85, 0.95], [-0.95, 0.98]]) mk(g, B(w, 0.06, 0.32), wood, [0, 0.2, z]);
  mk(g, B(0.1, 0.05, 2.4), woodD, [0, -0.02, 0]);
  const oars = [];
  for (const s of [-1, 1]) {
    mk(g, Cy(0.03, 0.03, 0.12, 6), woodD, [s * 0.7, 0.37, -0.05]);
    const p = G(g, [s * 0.7, 0.4, -0.05]), o = G(p);
    mk(o, Cy(0.028, 0.028, 2.1, 6), wood, [s * 0.75, 0, 0], [0, 0, PI / 2]);
    mk(o, B(0.5, 0.03, 0.17), paint, [s * 1.65, 0, 0]);
    p.userData.s = s; oars.push(p);
  }
  const girl = new THREE.Object3D(); girl.position.set(0, 0.24, -0.15); g.add(girl);
  const pet = new THREE.Object3D(); pet.position.set(0, 0.24, 0.8); g.add(pet);
  g.userData = { oars, girl, pet, ph: 0 };
  return g;
}

// ---------- a koi: local +z is the head ----------
function makeKoi(K, cols) {
  const { mk, mat, S, Co } = K, g = new THREE.Group();
  mk(g, S(0.16, 12, 8), mat(cols[0], { roughness: 0.45 }), [0, 0, 0], null, [0.75, 0.6, 1.6]);
  mk(g, S(0.1, 10, 6), mat(cols[1], { roughness: 0.45 }), [0, 0.04, 0.08], null, [0.8, 0.45, 1.4]);
  const tail = new THREE.Group(); tail.position.set(0, 0, -0.24); g.add(tail);
  mk(tail, Co(0.12, 0.24, 8), mat(cols[0], { roughness: 0.5, transparent: true, opacity: 0.9 }), [0, 0, -0.1], [-PI / 2, 0, 0], [1, 1, 0.25]);
  for (const s of [-1, 1]) mk(g, Co(0.06, 0.12, 6), mat(cols[1], { roughness: 0.5 }), [s * 0.1, -0.03, 0.06], [0, 0, s * 1.2], [1, 0.3, 1]);
  g.userData.tail = tail;
  g.traverse(o => { if (o.isMesh) o.castShadow = false; });
  return g;
}
export const KOI_COLS = [[0xff7a3a, 0xffffff], [0xffffff, 0xff5a3a], [0xffc23a, 0xfff2c8], [0x9aa6b8, 0xdfe6ef], [0xff8a4a, 0x2a2a2a], [0xfff4e0, 0xffa23a]];

// ---------- meshes ----------
export function buildFishIsle(THREE_, opt = {}) {
  const K = kit(THREE), { mat, mk, S, B, Cy, Co, G } = K;
  const low = !!opt.low;
  const root = new THREE.Group(); root.name = 'fishIsle';
  const stat = new THREE.Group(); root.add(stat);
  const live = new THREE.Group(); live.name = 'fishLive'; root.add(live);
  const anim = [], signs = [], R = rng(91);
  const wood = mat(0xb98a55), woodD = mat(0x7a5232), woodL = mat(0xd6a86c), rope = mat(0xe8d6ae);

  // ground and the lake bed
  const HALF = Math.ceil(FISH.r * 1.45), N = low ? 1024 : 1664;
  const tex = new THREE.DataTexture(fishPixels(N, HALF), N, N, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true;
  tex.anisotropy = low ? 2 : 8; tex.flipY = false; tex.needsUpdate = true;
  const ground = new THREE.Mesh(islandGeo(THREE, FISH, low ? 48 : 72, low ? 120 : 180, { half: HALF, cx: FX, cz: FZ, hill: (u, a, x, z) => dip(x - FX, z - FZ) }), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, metalness: 0 }));
  ground.receiveShadow = true; ground.name = 'fishGround'; live.add(ground);

  // the lake's water: clear enough to see the fish
  const waterM = new THREE.MeshStandardMaterial({ color: 0x47b9d6, transparent: true, opacity: 0.62, roughness: 0.08, metalness: 0.1, depthWrite: false });
  const water = new THREE.Mesh(new THREE.CircleGeometry(1, 64), waterM);
  water.rotation.x = -PI / 2; water.scale.set(L.rx * 1.06, L.rz * 1.06, 1); water.position.set(wx(L.x), L.y, wz(L.z)); water.renderOrder = 2; water.name = 'lakeWater'; live.add(water);
  // glints that drift on the water
  {
    const n = low ? 30 : 60, gm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false });
    const glints = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.5, 0.06), gm, n), seeds = [];
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-PI / 2, 0, 0.4)), v = new THREE.Vector3(), sc = new THREE.Vector3();
    for (let i = 0; i < n; i++) { let x, z; do { x = (R() * 2 - 1) * L.rx; z = (R() * 2 - 1) * L.rz; } while (lakeE(L.x + x, L.z + z) > 0.85); seeds.push([L.x + x, L.z + z, R() * 6]); }
    glints.renderOrder = 3; live.add(glints);
    anim.push({ update: t => { for (let i = 0; i < n; i++) { const [x, z, p] = seeds[i], k = Math.max(0, Math.sin(t * 1.3 + p)); m4.compose(v.set(wx(x + Math.sin(t * 0.2 + p) * 0.6), L.y + 0.01, wz(z)), q, sc.set(k, 1, 1)); glints.setMatrixAt(i, m4); } glints.instanceMatrix.needsUpdate = true; } });
  }

  // ---- the islet: a grassy mound and a ring of stones ----
  {
    const i = FK.islet;
    for (let k = 0; k < 12; k++) { const a = k / 12 * PI * 2; mk(stat, new THREE.DodecahedronGeometry(0.35 + R() * 0.2, 0), mat([0xbdb3a4, 0xcfc6b8][k % 2]), [wx(i.x + Math.cos(a) * (i.r + 0.2)), L.y + 0.02, wz(i.z + Math.sin(a) * (i.r + 0.2))], [R(), R(), R()], [1, 0.6, 1]); }
  }

  // ---- the entrance arch ----
  {
    const g = G(stat, [wx(FK.gate.x), 0, wz(FK.gate.z)], [0, PI / 2, 0]);
    for (const s of [-1, 1]) { mk(g, Cy(0.22, 0.26, 3.8, 10), woodD, [s * 2.3, 1.9, 0]); mk(g, Cy(0.34, 0.34, 0.2, 10), woodD, [s * 2.3, 0.1, 0]); }
    mk(g, B(5.6, 0.32, 0.4), wood, [0, 3.75, 0]); mk(g, B(6.2, 0.22, 0.55), woodD, [0, 4.0, 0]);
    mk(g, B(3.6, 1.05, 0.14), mat(0x3d8fd6), [0, 3.0, 0.05]); mk(g, B(3.8, 1.2, 0.08), woodD, [0, 3.0, 0]);
    // a fish on top
    const f = G(g, [0, 4.55, 0], [0, PI / 2, 0.2], 2.2); const k = makeKoi(K, KOI_COLS[0]); k.traverse(o => { if (o.isMesh) o.castShadow = true; }); f.add(k);
    for (const s of [-1, 1]) for (let r = 0; r < 3; r++) mk(g, Cy(0.03, 0.03, 0.5, 5), rope, [s * 2.3, 3.4 - r * 0.15, 0.24], [PI / 2, 0, 0]);
    signs.push({ x: wx(FK.gate.x) + 0.13, y: 3.0, z: wz(FK.gate.z), ry: PI / 2, w: 3.4, h: 0.95, text: 'Đảo Câu Cá', sub: 'Thả câu, chèo thuyền' });
  }

  // ---- the piers: planks on posts ----
  for (const p of PIERS) {
    const along = p.hw > p.hd, len = (along ? p.hw : p.hd) * 2, wid = (along ? p.hd : p.hw) * 2, n = Math.round(len / 0.42);
    for (let k = 0; k < n; k++) {
      const t = -len / 2 + (k + 0.5) * len / n, x = wx(p.x + (along ? t : 0)), z = wz(p.z + (along ? 0 : t));
      mk(stat, along ? B(len / n - 0.05, 0.1, wid) : B(wid, 0.1, len / n - 0.05), k % 3 === 1 ? woodL : wood, [x, FK.deck - 0.05, z], [0, 0, (hash(k, p.x | 0) - 0.5) * 0.02]);
    }
    for (const s of [-1, 1]) mk(stat, along ? B(len, 0.12, 0.1) : B(0.1, 0.12, len), woodD, [wx(p.x + (along ? 0 : s * (wid / 2 - 0.05))), FK.deck - 0.16, wz(p.z + (along ? s * (wid / 2 - 0.05) : 0))]);
    for (let k = 0; k <= Math.round(len / 2); k++) {
      const t = -len / 2 + 0.15 + k * (len - 0.3) / Math.round(len / 2);
      for (const s of [-1, 1]) {
        const x = wx(p.x + (along ? t : s * (wid / 2 - 0.08))), z = wz(p.z + (along ? s * (wid / 2 - 0.08) : t));
        mk(stat, Cy(0.09, 0.1, 1.9, 8), woodD, [x, FK.deck - 1.0, z]);
      }
    }
  }
  // lanterns at the pier ends
  for (const [x, z] of LANTERNS) {
    mk(stat, Cy(0.05, 0.06, 1.5, 6), woodD, [wx(x), FK.deck + 0.75, wz(z)]);
    mk(stat, B(0.24, 0.3, 0.24), mat(0xffe9a8, { emissive: 0xffc860, emissiveIntensity: 0.6 }), [wx(x), FK.deck + 1.6, wz(z)]);
    mk(stat, Co(0.22, 0.18, 4), mat(0xb8413a), [wx(x), FK.deck + 1.84, wz(z)], [0, PI / 4, 0]);
  }
  // mooring posts and ropes by the boats
  for (const b of BOAT_HOME) mk(stat, Cy(0.08, 0.08, 1.2, 8), woodD, [b.x + (b.x > wx(-10) ? -0.9 : 0.9), FK.deck + 0.2, b.z - 0.6]);

  // ---- stools and buckets at the shore spots, a bucket on each pier spot ----
  for (const s of FISH_SPOTS_AT) {
    const bxp = s.x - Math.sin(s.face) * 0.9 + Math.cos(s.face) * 0.8, bzp = s.z - Math.cos(s.face) * 0.9 - Math.sin(s.face) * 0.8, y = s.y ?? fishGround(bxp, bzp);
    const g = G(stat, [bxp, y, bzp]);
    mk(g, Cy(0.2, 0.16, 0.34, 12), mat(0x5aa0e0), [0, 0.17, 0]); mk(g, new THREE.TorusGeometry(0.2, 0.015, 4, 16, PI), mat(0x8a93a6), [0, 0.34, 0], [0, 0, 0]);
    mk(g, Cy(0.18, 0.18, 0.02, 12), mat(0x2f80c8), [0, 0.3, 0]);
    if (s.stool) { const st = G(stat, [s.x - Math.sin(s.face) * 0.6, fishGround(s.x, s.z), s.z - Math.cos(s.face) * 0.6]); mk(st, Cy(0.22, 0.22, 0.06, 10), wood, [0, 0.42, 0]); for (let k = 0; k < 3; k++) { const a = k / 3 * PI * 2; mk(st, Cy(0.025, 0.03, 0.42, 5), woodD, [Math.cos(a) * 0.14, 0.2, Math.sin(a) * 0.14]); } }
  }

  // ---- reeds and cattails round the bank, lily pads on the water ----
  {
    const reedM = mat(0x6f9a3a), tipM = mat(0x7a4a28);
    const n = low ? 40 : 70, reed = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.018, 0.026, 1.2, 4), reedM, n * 4), tip = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.045, 0.16, 2, 6), tipM, n);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
    let ri = 0, ti = 0;
    for (let k = 0; k < n; k++) {
      const a = R() * PI * 2, p = shoreAt(a, 0.93 + R() * 0.07);
      if (PIERS.some(q2 => Math.abs(p.x - q2.x) < q2.hw + 1.6 && Math.abs(p.z - q2.z) < q2.hd + 1.6)) continue;
      if (FISH_SPOTS_AT.some(s => Math.hypot(wx(p.x) - s.x, wz(p.z) - s.z) < 3.4)) continue;
      for (let j = 0; j < 4; j++) {
        const x = wx(p.x + (R() - 0.5) * 0.5), z = wz(p.z + (R() - 0.5) * 0.5), h = 0.8 + R() * 0.6;
        m4.compose(v.set(x, L.y + h * 0.5 - 0.1, z), q.setFromEuler(e.set((R() - 0.5) * 0.2, 0, (R() - 0.5) * 0.2)), sc.set(1, h / 1.2, 1)); reed.setMatrixAt(ri++, m4);
        if (j === 0) { m4.compose(v.set(x, L.y + h - 0.08, z), q.identity(), sc.set(1, 1, 1)); tip.setMatrixAt(ti++, m4); }
      }
    }
    reed.count = ri; tip.count = ti; live.add(reed, tip);
    const padG = new THREE.CircleGeometry(0.34, 14, 0.3, PI * 2 - 0.3); padG.rotateX(-PI / 2);
    const pads = new THREE.InstancedMesh(padG, mat(0x4caf50, { side: THREE.DoubleSide }), 40), flowers = new THREE.InstancedMesh(new THREE.SphereGeometry(0.09, 8, 6), mat(0xffb6d3), 14);
    let pi = 0, fi = 0;
    for (let k = 0; k < 60 && pi < 40; k++) {
      const a = R() * PI * 2, p = shoreAt(a, 0.55 + R() * 0.3);
      if (!boatFree(wx(p.x), wz(p.z)) && lakeE(p.x, p.z) > 0.3) { /* near a pier: fine, pads float anywhere */ }
      const s = 0.8 + R() * 0.6;
      m4.compose(v.set(wx(p.x), L.y + 0.015, wz(p.z)), q.setFromEuler(e.set(0, R() * 6.28, 0)), sc.set(s, 1, s)); pads.setMatrixAt(pi++, m4);
      if (fi < 14 && R() < 0.35) { m4.compose(v.set(wx(p.x), L.y + 0.08, wz(p.z)), q.identity(), sc.set(1, 0.6, 1)); flowers.setMatrixAt(fi++, m4); }
    }
    pads.count = pi; flowers.count = fi; pads.receiveShadow = true; live.add(pads, flowers);
  }

  // ---- the fishing hut on the north bank ----
  {
    const h = FK.hut, g = G(stat, [wx(h.x), fishGround(wx(h.x), wz(h.z)), wz(h.z)]);
    mk(g, B(h.w + 0.4, 0.2, h.d + 0.4), woodD, [0, 0.1, 0]);
    mk(g, B(h.w, 2.4, h.d), wood, [0, 1.4, 0]);
    for (let k = 0; k < 6; k++) mk(g, B(h.w + 0.04, 0.05, 0.02), woodD, [0, 0.55 + k * 0.4, h.d / 2 + 0.01]);
    mk(g, B(1.0, 1.7, 0.06), mat(0x5a3a22), [0, 1.05, h.d / 2 + 0.03]);
    mk(g, S(0.05, 8, 6), mat(0xffd23f), [0.35, 1.05, h.d / 2 + 0.08]);
    for (const s of [-1, 1]) { mk(g, B(0.8, 0.7, 0.06), mat(0xbfe8ff, { emissive: 0x6aa0c0, emissiveIntensity: 0.2 }), [s * 1.5, 1.55, h.d / 2 + 0.03]); mk(g, B(0.92, 0.08, 0.1), woodD, [s * 1.5, 1.16, h.d / 2 + 0.06]); }
    const roofM = mat(0x3d7fc0);
    for (const s of [-1, 1]) mk(g, B(h.w + 0.9, 0.14, h.d / 2 + 0.75), roofM, [0, 3.05, s * (h.d / 4 + 0.32)], [s * 0.5, 0, 0]);
    mk(g, B(h.w + 0.95, 0.16, 0.2), mat(0xffffff), [0, 3.4, 0]);
    // the sign and a fish on it, rods leaning by the door, a barrel and a net
    mk(g, B(2.2, 0.55, 0.08), woodL, [0, 2.85, h.d / 2 + 0.2]);
    signs.push({ x: wx(h.x), y: fishGround(wx(h.x), wz(h.z)) + 2.85, z: wz(h.z + h.d / 2 + 0.25), ry: 0, w: 2.0, h: 0.48, text: 'Chòi Câu Cá', dark: true });
    for (let k = 0; k < 3; k++) mk(g, Cy(0.015, 0.025, 2.4, 5), mat([0x2a2a2a, 0x3a6ad0, 0xc83a3a][k]), [1.1 + k * 0.16, 1.2, h.d / 2 + 0.25], [0.15, 0, -0.08 - k * 0.05]);
    mk(g, Cy(0.32, 0.32, 0.8, 14), woodD, [-1.8, 0.4, h.d / 2 + 0.55]); for (const y of [0.15, 0.65]) mk(g, new THREE.TorusGeometry(0.33, 0.02, 4, 18), mat(0x5a5f6a), [-1.8, y, h.d / 2 + 0.55], [PI / 2, 0, 0]);
    const net = G(g, [-h.w / 2 - 0.1, 1.5, 0.4], [0, PI / 2, 0]);
    mk(net, new THREE.TorusGeometry(0.35, 0.025, 6, 20), woodD, [0, 0, 0]); mk(net, Cy(0.025, 0.025, 1.4, 5), woodD, [0, -0.9, 0]);
    // fish drying on a line by the hut
    for (let k = 0; k < 4; k++) { const f = makeKoi(K, KOI_COLS[(k + 2) % KOI_COLS.length]); f.position.set(h.w / 2 + 0.6, 1.6, -1 + k * 0.55); f.rotation.set(-PI / 2, 0, 0); f.scale.setScalar(0.8); g.add(f); }
    for (const z of [-1.4, 1.2]) mk(g, Cy(0.04, 0.04, 2.0, 6), woodD, [h.w / 2 + 0.6, 1.0, z]);
    mk(g, Cy(0.01, 0.01, 2.6, 4), rope, [h.w / 2 + 0.6, 1.95, -0.1], [PI / 2, 0, 0]);
  }

  // ---- the boats ----
  const boats = BOAT_HOME.map((b, i) => {
    const m = makeBoat(K, [0xe8484f, 0x3d8fd6][i]); fuseGroup(m, m.userData.oars); m.userData.oars.forEach(o => fuseGroup(o));
    const st = { x: b.x, z: b.z, h: b.h, v: 0, home: b, used: false };
    m.userData.st = st; m.position.set(b.x, L.y, b.z); m.rotation.y = b.h;
    live.add(m); return m;
  });
  anim.push({ update: (t) => { boats.forEach((m, i) => { const s = m.userData.st; m.position.set(s.x, L.y - 0.02 + Math.sin(t * 1.6 + i) * 0.025, s.z); m.rotation.set(Math.sin(t * 1.3 + i) * 0.025, s.h, Math.sin(t * 1.1 + i * 2) * 0.03); }); } });

  // ---- koi in the lake ----
  const fishes = [], swim = new THREE.Group(); swim.name = 'fishSwim'; live.add(swim);
  {
    const n = low ? 10 : 16;
    const spot = () => { let x, z; do { x = L.x + (R() * 2 - 1) * L.rx; z = L.z + (R() * 2 - 1) * L.rz; } while (lakeE(x, z) > 0.62 || Math.hypot(x - FK.islet.x, z - FK.islet.z) < FK.islet.r + 1.2); return [wx(x), wz(z)]; };
    for (let i = 0; i < n; i++) {
      const f = makeKoi(K, KOI_COLS[i % KOI_COLS.length]), [x, z] = spot(), s = 0.85 + R() * 0.6;
      fuseGroup(f, [f.userData.tail]); f.scale.setScalar(s); swim.add(f);
      f.userData.st = { x, z, y: -0.42 - R() * 0.35, h: R() * 6.28, v: 0.5, tx: x, tz: z, wait: R() * 3, ph: R() * 6, chase: null, gone: 0, spot };
      fishes.push(f);
    }
    anim.push({ update: (t, dt) => { for (const f of fishes) stepKoi(f, t, dt); } });
  }

  // ---- ducks paddling round the islet ----
  const ducks = [];
  {
    for (let i = 0; i < 4; i++) {
      const d = new THREE.Group(), s = i ? 0.75 : 1;
      mk(d, S(0.22, 12, 8), mat(i ? 0xffe066 : 0xffffff), [0, 0.1, 0], null, [0.9, 0.7, 1.25]);
      mk(d, S(0.13, 10, 8), mat(i ? 0xffe066 : 0x2f8a4c), [0, 0.32, 0.2]);
      mk(d, Co(0.06, 0.14, 6), mat(0xff9a2a), [0, 0.3, 0.36], [PI / 2, 0, 0], [1, 1, 0.6]);
      for (const sx of [-1, 1]) mk(d, S(0.025, 6, 4), mat(0x222222), [sx * 0.07, 0.36, 0.28]);
      mk(d, Co(0.1, 0.16, 5), mat(i ? 0xffe066 : 0xffffff), [0, 0.18, -0.26], [-2.2, 0, 0]);
      fuseGroup(d); d.scale.setScalar(s); swim.add(d); ducks.push(d);
    }
    const c = FK.islet, rr = c.r + 2.6;
    anim.push({ update: t => { ducks.forEach((d, i) => { const a = -t * 0.12 - i * 0.28; d.position.set(wx(c.x + Math.cos(a) * rr), L.y - 0.02 + Math.sin(t * 3 + i) * 0.01, wz(c.z + Math.sin(a) * rr * 0.9)); d.rotation.y = Math.atan2(Math.sin(a), -Math.cos(a) * 0.9) + PI; }); } });
  }

  root.userData = { anim, live, ground, water, boats, fishes, swim, signs };
  return root;
}

// koi wander about the lake; one sent to a bobber swims up to it
const _kv = new THREE.Vector3();
export function stepKoi(f, t, dt) {
  const s = f.userData.st;
  if (s.gone > 0) { s.gone -= dt; f.visible = false; if (s.gone <= 0) { [s.x, s.z] = s.spot(); s.tx = s.x; s.tz = s.z; f.visible = true; } return; }
  let tx = s.tx, tz = s.tz, top = 0.7;
  if (s.chase) { tx = s.chase.x; tz = s.chase.z; top = 0.9; }
  else {
    s.wait -= dt;
    if (s.wait <= 0 || Math.hypot(tx - s.x, tz - s.z) < 0.6) { [s.tx, s.tz] = s.spot(); s.wait = 4 + Math.random() * 5; }
  }
  const d = Math.hypot(tx - s.x, tz - s.z), want = Math.atan2(tx - s.x, tz - s.z), diff = Math.atan2(Math.sin(want - s.h), Math.cos(want - s.h));
  s.h += Math.max(-1.6 * dt, Math.min(1.6 * dt, diff));
  const goal = s.chase ? Math.min(top, d * 0.8) : top * Math.max(0.3, Math.cos(diff));
  s.v += (goal - s.v) * Math.min(1, dt * 1.5);
  s.x += Math.sin(s.h) * s.v * dt; s.z += Math.cos(s.h) * s.v * dt;
  const y = s.chase ? -0.22 : s.y;
  f.position.set(s.x, f.position.y ? f.position.y + (y + Math.sin(t * 0.8 + s.ph) * 0.05 - f.position.y) * Math.min(1, dt * 2) : y, s.z);
  f.rotation.set(0, s.h, 0);
  f.userData.tail.rotation.y = Math.sin(t * (5 + s.v * 6) + s.ph) * 0.45;
  return _kv.set(s.x, f.position.y, s.z);
}
