// Scene builders for the cozy stylized 3D pet game (three r160). Usable in browser and node.
import { DECOR } from './decor.js';
import { POND, DOCK, FISH_SPOTS } from './pond.js';
import { coasterTrack, slideTrack, POOL, COASTER_START, SLIDE_START } from './layouts.js';
import { trackAt } from './track.js';
export { POOL };
import { nearGate, GATE_PATHS, buildGates } from './gates.js';

export function kit(THREE) {
  const cache = new Map();
  function mat(color, o = {}) {
    const key = color + JSON.stringify(o);
    if (cache.has(key)) return cache.get(key);
    const m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.82, metalness: 0 }, o));
    cache.set(key, m);
    return m;
  }
  function mk(parent, geo, m, p, r, s) {
    const mesh = new THREE.Mesh(geo, typeof m === 'number' ? mat(m) : m);
    if (p) mesh.position.set(p[0], p[1], p[2]);
    if (r) mesh.rotation.set(r[0], r[1], r[2]);
    if (s) typeof s === 'number' ? mesh.scale.setScalar(s) : mesh.scale.set(s[0], s[1], s[2]);
    mesh.castShadow = true; mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  const S = (r, w = 32, h = 24) => new THREE.SphereGeometry(r, w, h);
  const B = (x, y, z) => new THREE.BoxGeometry(x, y, z);
  const Cy = (a, b, h, n = 24) => new THREE.CylinderGeometry(a, b, h, n);
  const Co = (r, h, n = 24) => new THREE.ConeGeometry(r, h, n);
  const T = (r, t, a = Math.PI * 2) => new THREE.TorusGeometry(r, t, 16, 48, a);
  const G = (parent, p, r, s) => { const g = new THREE.Group(); if (p) g.position.set(...p); if (r) g.rotation.set(...r); if (s) g.scale.setScalar(s); parent && parent.add(g); return g; };
  // rounded box via scaled sphere-ish: use RoundedBox-like capsule
  function capsule(r, len) { return new THREE.CapsuleGeometry(r, len, 8, 16); }
  function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
  return { mat, mk, S, B, Cy, Co, T, G, capsule, rng };
}

export const PETS = [
  { id: 'spirit', name: 'Tinh Linh Hồ', fur: 0xf8faff, acc: 0x5d9bff, acc2: 0x2f62d8, inner: 0xffb6c8, eye: 0x2f7bff, ears: 'fox', wings: 'feather', tail: 'fluffy', gem: 0x55d0ff, collar: 0x7b3fb5, bg: ['#9fd3ff', '#5a8fe8'] },
  { id: 'fire', name: 'Hỏa Hồ', fur: 0xff7a2e, acc: 0xffc23d, acc2: 0xd8381e, inner: 0xffd0a0, eye: 0xd9471e, ears: 'fox', wings: null, tail: 'flame', gem: 0xffd23d, collar: 0x8a2a1a, bg: ['#ffb27a', '#e0543a'] },
  { id: 'leaf', name: 'Lộc Diệp', fur: 0x8fd16a, acc: 0xe9f7c9, acc2: 0x4d9a3c, inner: 0xffc6a8, eye: 0x2f8a3a, ears: 'fox', wings: null, tail: 'fluffy', horns: 'antler', gem: 0xffd23d, collar: 0x6a4a2a, bg: ['#c4ec9a', '#5aa84a'] },
  { id: 'dragon', name: 'Tử Long', fur: 0x9b6cf0, acc: 0xd9c8ff, acc2: 0x5b33b8, inner: 0xffb6e0, eye: 0x7a3fe0, ears: 'fox', wings: 'bat', tail: 'dragon', horns: 'dragon', gem: 0xff6bd5, collar: 0x3a2370, bg: ['#c9b3ff', '#6c45d6'] },
  { id: 'panda', name: 'Gấu Trúc', fur: 0xfbfbfb, acc: 0x26262b, acc2: 0x26262b, inner: 0x3a3a40, eye: 0x26262b, ears: 'round', wings: null, tail: 'small', patches: true, gem: null, collar: 0x3f9a4c, bg: ['#d7f0c2', '#7fbf6a'] },
  { id: 'sky', name: 'Thiên Điểu', fur: 0x63b8ff, acc: 0xfff2b0, acc2: 0x2f7fd8, inner: 0xffd6a0, eye: 0x1c4f9c, ears: 'tuft', wings: 'feather', tail: 'small', beak: true, gem: null, collar: 0xffb02e, bg: ['#bfe6ff', '#3f8fe0'] },
  { id: 'bunny', name: 'Thỏ Hồng', fur: 0xffe3ee, acc: 0xff8fb8, acc2: 0xff5f99, inner: 0xff9fc2, eye: 0xd63d7a, ears: 'bunny', wings: null, tail: 'small', gem: 0xff6b9a, collar: 0xffffff, bg: ['#ffd1e3', '#f07aa8'] },
  { id: 'gold', name: 'Kim Long', fur: 0xffcc3d, acc: 0xfff0b0, acc2: 0xe08a14, inner: 0xffb27a, eye: 0xc2620c, ears: 'fox', wings: 'bat', tail: 'dragon', horns: 'dragon', gem: 0x3ad1ff, collar: 0x9a4a10, bg: ['#ffe39a', '#f0a43a'] },
  // Its look comes from the player's Meshy model (models.js); this built-in shape is the stand-in.
  { id: 'hamster', name: 'Hamster Má Phính', fur: 0xffa53d, acc: 0xfff4e8, acc2: 0xe07a1e, inner: 0xffb3b3, eye: 0x5a2d14, ears: 'round', wings: null, tail: 'small', gem: null, collar: 0xff7aa0, bg: ['#ffe0b0', '#ff9f45'] },
];

export function buildPet(THREE, v) {
  const { mat, mk, S, Cy, Co, T, G } = kit(THREE);
  const pet = G(null);
  const body = G(pet);
  const fur = v.fur, acc = v.acc, acc2 = v.acc2;
  const eyes = [];
  // torso
  mk(body, S(0.72), fur, [0, 0.82, 0], null, [1, 1.08, 0.95]);
  // chest fluff
  const chestC = v.patches ? fur : (['fire', 'leaf', 'gold', 'sky', 'hamster'].includes(v.id) ? acc : fur);
  [[0, 1.0, 0.42, 0.42, [1, 1.05, 0.75]], [-0.22, 0.78, 0.5, 0.26, [1, 1, 0.8]], [0.22, 0.78, 0.5, 0.26, [1, 1, 0.8]]].forEach(f =>
    mk(body, S(f[3], 24, 16), chestC, [f[0], f[1], f[2]], null, f[4]));
  // legs
  for (const s of [-1, 1]) {
    const leg = mk(body, Cy(0.17, 0.19, 0.62), v.patches ? acc : fur, [s * 0.3, 0.42, 0.5]);
    mk(body, S(0.21), v.patches ? acc : fur, [s * 0.31, 0.13, 0.62], null, [1, 0.62, 1.3]);
    if (!v.patches) mk(body, S(0.13), acc, [s * 0.31, 0.12, 0.82], null, [1.2, 0.45, 0.6]);
    mk(body, S(0.4), v.patches ? acc : fur, [s * 0.56, 0.4, 0.05], null, [0.85, 0.9, 1.05]);
    mk(body, S(0.22), v.patches ? acc : fur, [s * 0.62, 0.12, 0.42], null, [1, 0.6, 1.35]);
  }
  // head
  const head = G(body, [0, 2.0, 0.12]);
  mk(head, S(0.92), fur, [0, 0, 0], null, [1.1, 0.95, 0.96]);
  // cheek fluff
  for (const s of [-1, 1]) {
    mk(head, Co(0.26, 0.6), fur, [s * 0.95, -0.25, 0.1], [0, 0, s * 2.0]);
    mk(head, Co(0.2, 0.46), fur, [s * 0.9, -0.48, 0.2], [0, 0, s * 2.4]);
  }
  // muzzle, nose, mouth
  if (v.beak) {
    mk(head, Co(0.16, 0.36), 0xffa62e, [0, -0.2, 1.02], [Math.PI / 2, 0, 0]);
  } else {
    mk(head, S(0.36), v.patches ? fur : fur, [0, -0.25, 0.68], null, [1.25, 0.78, 0.85]);
    mk(head, S(0.075), 0x33303d, [0, -0.12, 0.98], null, [1.35, 0.85, 0.8]);
    mk(head, S(0.18), 0x8f2a3e, [0, -0.4, 0.84], null, [1.2, 0.72, 0.55]);
    mk(head, S(0.11), 0xff7f9a, [0, -0.46, 0.9], null, [1.15, 0.55, 0.5]);
  }
  // eyes
  for (const s of [-1, 1]) {
    const eg = G(head, [s * 0.39, 0.06, 0.78], [0, s * 0.38, 0]);
    if (v.patches) mk(eg, S(0.3), 0x26262b, [s * 0.03, -0.02, -0.05], [0, 0, s * 0.5], [0.85, 1.15, 0.4]);
    const base = mk(eg, S(0.25), 0x111a33, [0, 0, 0], null, [0.86, 1.06, 0.45]);
    const iris = mk(eg, S(0.2), v.eye, [0, -0.02, 0.04], null, [0.86, 1.06, 0.45]);
    mk(eg, S(0.13), new THREE.MeshStandardMaterial({ color: v.eye, roughness: 0.5, emissive: v.eye, emissiveIntensity: 0.25 }), [0, -0.07, 0.07], null, [0.86, 0.8, 0.45]);
    mk(eg, S(0.1), 0x0b1020, [0, 0.01, 0.08], null, [0.8, 1.0, 0.4]);
    mk(eg, S(0.065), new THREE.MeshBasicMaterial({ color: 0xffffff }), [s * -0.06, 0.09, 0.12], null, [1, 1, 0.5]);
    mk(eg, S(0.032), new THREE.MeshBasicMaterial({ color: 0xffffff }), [s * 0.06, -0.08, 0.12], null, [1, 1, 0.5]);
    eyes.push(eg);
    // blush
    mk(head, S(0.13), new THREE.MeshStandardMaterial({ color: 0xff8fb0, transparent: true, opacity: 0.55, roughness: 1 }), [s * 0.66, -0.22, 0.62], [0, s * 0.6, 0], [1.2, 0.6, 0.3]);
  }
  // gem on forehead
  if (v.gem) {
    if (!v.patches) mk(head, S(0.2), acc, [0, 0.42, 0.79], [-0.4, 0, 0], [0.8, 1.2, 0.25]);
    mk(head, new THREE.OctahedronGeometry(0.12), new THREE.MeshStandardMaterial({ color: v.gem, emissive: v.gem, emissiveIntensity: 0.5, roughness: 0.15, metalness: 0.2 }), [0, 0.44, 0.84], [-0.35, 0, 0], [0.75, 1.25, 0.5]);
  }
  // ears
  for (const s of [-1, 1]) {
    if (v.ears === 'fox') {
      const e = G(head, [s * 0.55, 0.68, -0.05], [-0.12, 0, -s * 0.38]);
      mk(e, Co(0.4, 1.05), fur, [0, 0.5, 0], null, [1, 1, 0.62]);
      mk(e, Co(0.25, 0.7), v.inner, [0, 0.38, 0.17], null, [1, 1, 0.3]);
      mk(e, Co(0.175, 0.44), acc2 === 0x26262b ? fur : acc, [0, 0.82, 0.005], null, [1, 1, 0.66]);
    } else if (v.ears === 'round') {
      mk(head, S(0.3), acc, [s * 0.68, 0.72, -0.1], null, [1, 1, 0.6]);
    } else if (v.ears === 'bunny') {
      const e = G(head, [s * 0.32, 0.7, -0.1], [-0.15, 0, -s * 0.18]);
      mk(e, S(0.25), fur, [0, 0.7, 0], null, [0.9, 3.0, 0.55]);
      mk(e, S(0.16), v.inner, [0, 0.66, 0.09], null, [0.85, 3.2, 0.35]);
    } else if (v.ears === 'tuft') {
      mk(head, Co(0.14, 0.5), acc2, [s * 0.18, 0.95, -0.05], [0, 0, -s * 0.35]);
    }
  }
  if (v.ears === 'tuft') mk(head, Co(0.16, 0.6), acc2, [0, 1.0, 0]);
  // horns
  if (v.horns === 'dragon') for (const s of [-1, 1]) mk(head, Co(0.12, 0.55), acc, [s * 0.25, 0.92, -0.25], [-0.5, 0, -s * 0.3]);
  if (v.horns === 'antler') for (const s of [-1, 1]) {
    const a = G(head, [s * 0.3, 0.8, -0.2], [-0.2, 0, -s * 0.45]);
    mk(a, Cy(0.05, 0.07, 0.7, 10), 0xd9b07a, [0, 0.35, 0]);
    mk(a, Cy(0.04, 0.05, 0.38, 10), 0xd9b07a, [s * 0.14, 0.45, 0], [0, 0, -s * 0.9]);
    mk(a, Cy(0.035, 0.045, 0.3, 10), 0xd9b07a, [-s * 0.1, 0.65, 0], [0, 0, s * 0.8]);
    mk(a, S(0.08, 10, 8), 0x6cc45a, [s * 0.24, 0.55, 0]);
  }
  // collar
  if (v.collar != null) {
    mk(body, T(0.46, 0.065), v.collar, [0, 1.36, 0.1], [Math.PI / 2 - 0.25, 0, 0], [1, 1, 1]);
    if (v.gem) {
      mk(body, T(0.1, 0.025), new THREE.MeshStandardMaterial({ color: 0xf2c14e, metalness: 0.6, roughness: 0.3 }), [0, 1.2, 0.6], [0.2, 0, 0]);
      mk(body, new THREE.OctahedronGeometry(0.09), new THREE.MeshStandardMaterial({ color: v.gem, emissive: v.gem, emissiveIntensity: 0.4, roughness: 0.2 }), [0, 1.2, 0.62], null, [0.8, 1.2, 0.6]);
    }
  }
  // wings
  const wings = [];
  if (v.wings) for (const s of [-1, 1]) {
    const w = G(body, [s * 0.55, 1.35, -0.38], [0.1, s * -0.5, -s * 0.75], 1.35);
    if (v.wings === 'feather') {
      mk(w, S(0.3), fur, [0, 0.15, 0], null, [0.8, 1.1, 0.45]);
      for (let i = 0; i < 6; i++) {
        const p = G(w, [0, 0.05, -i * 0.02], [0, 0, -s * (0.1 + i * 0.2)]);
        const L = 1.4 - i * 0.12;
        mk(p, S(0.5, 20, 12), fur, [0, L * 0.5, 0], null, [0.42, L, 0.12]);
        mk(p, S(0.5, 16, 10), i === 0 ? acc2 : acc, [0, L * 0.82, 0.004], null, [0.36, L * 0.38, 0.12]);
      }
      for (let i = 0; i < 4; i++) {
        const p = G(w, [0, 0.1, 0.06], [0, 0, -s * (0.2 + i * 0.28)]);
        mk(p, S(0.5, 16, 10), fur, [0, 0.42, 0], null, [0.36, 0.7, 0.14]);
      }
    } else {
      mk(w, Cy(0.05, 0.05, 1.0, 8), acc2, [0, 0.5, 0]);
      for (let i = 0; i < 3; i++) {
        const p = G(w, [0, 0.9, 0], [0, 0, -s * (0.6 + i * 0.55)]);
        mk(p, Cy(0.03, 0.03, 0.9 - i * 0.12, 6), acc2, [0, 0.42, 0]);
      }
      mk(w, S(0.6, 20, 12), new THREE.MeshStandardMaterial({ color: acc, roughness: 0.7, side: THREE.DoubleSide }), [s * 0.42, 0.62, 0], [0, 0, -s * 0.7], [1.0, 0.75, 0.06]);
    }
    wings.push(w);
  }
  // tail
  const tail = G(body, [0.25, 0.45, -0.62]);
  if (v.tail === 'fluffy' || v.tail === 'flame') {
    const n = 8;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const r = 0.28 + Math.sin(t * Math.PI) * 0.24 - t * 0.08;
      const col = v.tail === 'flame' ? (t > 0.6 ? 0xffd23d : t > 0.3 ? 0xff9a2e : fur) : (i === 3 || i === 5 || i === 7 ? acc : fur);
      mk(tail, S(r, 24, 16), v.tail === 'flame' && t > 0.3 ? new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.35 }) : col,
        [Math.sin(t * 1.6) * 0.95, t * 1.6, -0.15 + Math.sin(t * 3) * 0.12]);
    }
  } else if (v.tail === 'dragon') {
    for (let i = 0; i < 6; i++) { const t = i / 5; mk(tail, S(0.22 - t * 0.14, 16, 12), fur, [t * 0.9, t * 0.4, -t * 0.3]); }
    mk(tail, Co(0.14, 0.3, 4), acc2, [1.0, 0.48, -0.32], [0, 0, -1.2]);
  } else {
    mk(tail, S(0.22), v.patches ? fur : acc, [-0.25, 0.1, -0.05]);
  }
  pet.userData = { body, head, eyes, wings, tail };
  return pet;
}

// Where the pet may walk, in world units.
export const WORLD_BOUNDS = { minX: -26, maxX: 26, minZ: -11, maxZ: 73 };
// The pond, its dock and the fishing stands on its bank live in pond.js.
export { POND, DOCK, FISH_SPOTS } from './pond.js';
// The amusement park to the south: rides the pet can play on. stand = where the pet waits to get on.
export const PARK = { x: 0, z: 36.5 };
export const SOUTH_RIDES = {
  coaster: { x: -21.9, z: 52.2, r: 2.3, stand: { x: -20.7, z: 53.2 } },
  slide: { x: 24.8, z: 70.4, r: 1.8, stand: { x: 24.8, z: 67.9 } },
  pool: { x: 15, z: 51.5, r: 0, stand: { x: 15, z: 46.5 } },
};
// The pool loungers on the deck south of the pool (head end to the south, feet toward the water),
// and the bumper car floor by the south path (gate on its north side).
export const LOUNGERS = [12.6, 14.6, 16.6, 20.8].map(x => ({ x, z: 56.65, ry: Math.PI }));
export const BUMPER = { x: 4.0, z: 51.5, hw: 2.2, hd: 3.0, gate: { x: 4.0, z: 48.75 }, stand: { x: 4.0, z: 47.3 } };
export const inBumper = (x, z, m = 0) => Math.abs(x - BUMPER.x) < BUMPER.hw + m && Math.abs(z - BUMPER.z) < BUMPER.hd + m;
export const RIDES = {
  carousel: { x: -7.5, z: 36, r: 2.6, stand: { x: -4.4, z: 36.6 } },
  wheel: { x: 7.8, z: 39.5, r: 4.2, stand: { x: 7.8, z: 37.3 } },
  trampoline: { x: 0, z: 42, r: 1.7, stand: { x: 0, z: 39.6 } },
};
// The little playground slide south of the house (its ladder on local -x, the chute down to local +x),
// and the benches the pet can sit on (the seat faces local +z).
export const MINI_SLIDE = { x: 4, z: 16.5, ry: -0.5 };
// A bench blocks its seat and both ends, but leaves the spot in front free to walk up to and sit.
const benchBk = (bk, x, z, ry) => { bk(x, z, 0.62); bk(x + Math.cos(ry) * 0.75, z - Math.sin(ry) * 0.75, 0.42); bk(x - Math.cos(ry) * 0.75, z + Math.sin(ry) * 0.75, 0.42); };
export const HOME_BENCHES = [{ x: -13.2, z: 13.2, ry: 0.5 }, { x: -4.7, z: 42.6, ry: 0.9 }, { x: 4.8, z: 42.4, ry: -0.9 }, { x: -11.05, z: 39.95, ry: 0.4 }];
// Points along the dirt paths, filled by buildWorld (for checks and for placing scenery off the paths).
export const PATH_PTS = [];
// The little field's beds by the house (the player's own beds are on the big farm, see farm.js).
export const HOME_BEDS = [0, 1, 2, 3, 4, 5].map(i => ({ x: 14.5 + (i % 3) * 2.6, z: 3.5 + Math.floor(i / 3) * 2.4 }));

// The wider map around the home garden: farm to the east, pond to the west, meadow and playground to the south.
function buildRegions(THREE, scene, K, R, opt, bk, tree, bush, shroom) {
  const { mk, S, B, Cy, Co, T, G } = K;
  const low = !!opt.low;
  const pond = POND;
  const inPond = (x, z, m = 0) => ((x - pond.x) / (pond.rx + m)) ** 2 + ((z - pond.z) / (pond.rz + m)) ** 2 < 1;

  // dirt paths from the plaza to each area
  const pathPts = [];
  const curve = (a, b, c) => { for (let t = 0; t <= 1.0001; t += 0.045) { const u = 1 - t; pathPts.push([u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1]]); } };
  curve([2.6, 1.2], [8, 4], [13, 4.5]);
  curve([-2.6, 1.6], [-5.8, 4.6], [DOCK.x + 1.2, DOCK.z + 0.25]);
  curve([0.5, 3.0], [-1, 9], [0.5, 15]);
  curve([0.5, 15], [3, 19], [9, 19.5]);
  curve([0.5, 15], [-0.5, 23], [0, 31]);
  curve([2.5, 43.5], [2.5, 46.3], [-1, 46.5]); curve([-1, 46.5], [-10, 46.2], [-19.6, 46.5]); curve([-19.6, 46.5], [-20.6, 48], [-20.7, 52.6]);
  curve([2.5, 45.5], [5, 46.6], [9, 46.7]); curve([9, 46.7], [19, 46.5], [23.6, 47.6]); curve([23.6, 47.6], [24.8, 52], [24.9, 58]); curve([24.9, 58], [25.1, 63], [24.8, 67.9]);
  for (const [a, b, c] of GATE_PATHS) curve(a, b, c);
  PATH_PTS.length = 0; PATH_PTS.push(...pathPts);
  pathPts.forEach(([x, z], i) => mk(scene, Cy(0.95 + (i % 3) * 0.06, 1.0, 0.05, 14), i % 2 ? 0xd9b77a : 0xd2ad6e, [x, 0.035, z], [0, i, 0]).castShadow = false);
  const nearPath = (x, z, d = 1.3) => pathPts.some(p => Math.abs(p[0] - x) < d && Math.abs(p[1] - z) < d);

  // signpost by the plaza
  const sign = K.place('sign', G(K.slot('sign'), [3.2, 0, 3.4], [0, -0.3, 0])); bk(3.2, 3.4, 0.35);
  mk(sign, Cy(0.08, 0.1, 2.2, 8), 0x7a5233, [0, 1.1, 0]);
  [[1.75, 0.2, 0xe8c27a], [1.35, -0.6, 0xd9a85a], [1.0, 2.4, 0xe8c27a]].forEach(([y, a, c]) => { const b = G(sign, [0, y, 0], [0, a, 0]); mk(b, B(1.2, 0.3, 0.08), c, [0.45, 0, 0]); mk(b, Co(0.21, 0.25, 3), c, [1.15, 0, 0], [0, 0, -Math.PI / 2], [1, 1, 0.38]); });

  // EAST: farm field, barn, scarecrow, hay
  const soil = 0x7a4b2a, soil2 = 0x8f5a33;
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
    const x = 14.5 + c * 2.6, z = 3.5 + r * 2.4;
    mk(scene, B(2.1, 0.22, 1.7), r % 2 ? soil : soil2, [x, 0.11, z]);
    const kind = (r + c) % 3;
    for (let i = 0; i < 6; i++) {
      const px = x - 0.7 + (i % 3) * 0.7, pz = z - 0.4 + Math.floor(i / 3) * 0.8;
      if (kind === 0) { mk(scene, S(0.13, 8, 6), 0xff8a2a, [px, 0.27, pz], null, [1, 0.7, 1]); mk(scene, Co(0.12, 0.4, 5), 0x4caf50, [px, 0.5, pz]); }
      else if (kind === 1) { mk(scene, S(0.28, 12, 8), 0xf28c28, [px, 0.4, pz], null, [1, 0.75, 1]); mk(scene, Cy(0.03, 0.04, 0.15, 5), 0x6a4a2c, [px, 0.65, pz]); }
      else mk(scene, S(0.22, 10, 8), 0x5cc46b, [px, 0.36, pz]);
    }
  }
  const barn = K.place('barn', G(K.slot('barn'), [22.5, 0, -3.5], [0, -0.35, 0])); bk(22.5, -3.5, 3.0); bk(21.6, -1.6, 1.4); bk(23.4, -5.4, 1.4);
  mk(barn, B(5, 3.2, 4.2), 0xc8443a, [0, 1.6, 0]);
  const roof = new THREE.CylinderGeometry(2.6, 2.6, 4.6, 3, 1); roof.rotateZ(Math.PI / 2); roof.rotateX(Math.PI / 6);
  mk(barn, roof, 0x7a3a2e, [0, 3.85, 0], [0, Math.PI / 2, 0], [1, 0.62, 1.12]);
  mk(barn, B(1.8, 2.2, 0.1), 0xf4e4c6, [0, 1.1, 2.12]); mk(barn, B(1.5, 1.9, 0.12), 0x9a3a30, [0, 1.0, 2.15]);
  mk(barn, B(0.12, 2.3, 0.14), 0xf4e4c6, [0, 1.0, 2.2], [0, 0, 0.67]); mk(barn, B(0.12, 2.3, 0.14), 0xf4e4c6, [0, 1.0, 2.2], [0, 0, -0.67]);
  mk(barn, Cy(0.45, 0.45, 0.1, 20), 0xf4e4c6, [0, 3.0, 2.12], [Math.PI / 2, 0, 0]);
  const crow = K.place('scarecrow', G(K.slot('scarecrow'), [12.8, 0, 10.6], [0, 0.4, 0]), 1, -2.0); bk(12.8, 10.6, 0.4);
  mk(crow, Cy(0.06, 0.07, 2.4, 6), 0x7a5233, [0, 1.2, 0]); mk(crow, B(1.6, 0.08, 0.08), 0x7a5233, [0, 1.7, 0]);
  mk(crow, B(0.7, 0.8, 0.35), 0x4f7ad9, [0, 1.6, 0]); mk(crow, S(0.28, 12, 10), 0xf2d79a, [0, 2.3, 0]);
  mk(crow, Co(0.55, 0.45, 12), 0xd9b25a, [0, 2.6, 0]); mk(crow, Cy(0.55, 0.55, 0.04, 14), 0xd9b25a, [0, 2.42, 0]);
  const hay = K.place('hay', G(K.slot('hay'), [20.1, 0, 10.7]), 1, 0.35);
  [[19.5, 10.5], [20.8, 10.2], [20.1, 11.4]].forEach(([x, z], i) => { bk(x, z, 0.75); mk(hay, Cy(0.6, 0.6, 0.9, 16), 0xe8c55e, [x - 20.1, i === 2 ? 1.25 : 0.45, z - 10.7], [Math.PI / 2, 0, i * 0.5]); });
  // a small shed beside the barn (Meshy model only)
  K.place('shed', G(K.slot('shed'), [16.8, 0, -6.6], [0, -0.3, 0])); bk(16.8, -6.6, 1.7);
  [[13, 1.6, 23.5, 1.6, 7], [23.5, 1.6, 23.5, 12, 6], [13, 12.3, 18.5, 12.3, 4]].forEach(f => { const [x1, z1, x2, z2, n] = f;
    for (let i = 0; i <= n; i++) { const t = i / n, x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t; mk(scene, B(0.18, 0.9, 0.18), 0x9a6a3e, [x, 0.45, z]); if (i < n) for (let j = 0; j < 3; j++) { const u = (i + j / 3) / n; bk(x1 + (x2 - x1) * u, z1 + (z2 - z1) * u, 0.3); } }
    const len = Math.hypot(x2 - x1, z2 - z1), ang = -Math.atan2(z2 - z1, x2 - x1);
    [0.35, 0.7].forEach(h => mk(scene, B(len, 0.1, 0.07), 0xb07c47, [(x1 + x2) / 2, h, (z1 + z2) / 2], [0, ang, 0])); });

  // WEST: pond with lily pads, reeds, dock and a bench
  // see-through enough to show the fish swimming just under the surface
  const water = new THREE.MeshStandardMaterial({ color: 0x4fb3e6, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.6 });
  mk(scene, Cy(1, 1, 0.06, 40), 0xe6d39e, [pond.x, 0.03, pond.z], null, [pond.rx + 0.7, 1, pond.rz + 0.7]).castShadow = false;
  mk(scene, Cy(1, 1, 0.06, 40), water, [pond.x, 0.07, pond.z], null, [pond.rx, 1, pond.rz]).castShadow = false;
  // the stage keeps the pet out of the water itself (see POND and DOCK), so the dock stays walkable
  for (let i = 0; i < 9; i++) { const a = R() * 6.28, d = R() * 0.75; const x = pond.x + Math.cos(a) * pond.rx * d, z = pond.z + Math.sin(a) * pond.rz * d;
    mk(scene, Cy(0.38 + R() * 0.2, 0.38, 0.03, 12), 0x4caf50, [x, 0.11, z]).castShadow = false; if (i % 3 === 0) mk(scene, S(0.12, 8, 6), 0xff8fc0, [x + 0.1, 0.18, z]); }
  for (let i = 0; i < (low ? 24 : 48); i++) { const a = R() * 6.28, x = pond.x + Math.cos(a) * (pond.rx + 0.3), z = pond.z + Math.sin(a) * (pond.rz + 0.3); if (a > 6.1 || a < 1.75 || FISH_SPOTS.some(f => Math.abs(Math.atan2(Math.sin(a - (f.a + 6.2832) % 6.2832), Math.cos(a - (f.a + 6.2832) % 6.2832))) < 0.4)) continue; // keep the dock, the fishing stands and the camera's side clear
    for (let j = 0; j < 3; j++) mk(scene, Cy(0.025, 0.03, 0.9 + R() * 0.5, 4), 0x5f9e3a, [x + (R() - 0.5) * 0.4, 0.5, z + (R() - 0.5) * 0.4], [(R() - 0.5) * 0.3, 0, (R() - 0.5) * 0.3]).castShadow = false; }
  const dock = G(scene, [DOCK.x, 0, DOCK.z], [0, DOCK.ang, 0]);
  for (let i = 0; i < 7; i++) mk(dock, B(0.42, 0.1, 1.5), i % 2 ? 0xb07c47 : 0xa06e3e, [-i * 0.46, 0.28, 0]);
  for (let i = 7; i < Math.round(DOCK.len / 0.46) + 1; i++) mk(dock, B(0.42, 0.1, 1.5), i % 2 ? 0xb07c47 : 0xa06e3e, [-i * 0.46, 0.28, 0]);
  [[0, -0.7], [0, 0.7], [-1.7, -0.7], [-1.7, 0.7], [-(DOCK.len - 0.2), -0.7], [-(DOCK.len - 0.2), 0.7]].forEach(p => mk(dock, Cy(0.08, 0.08, 0.7, 6), 0x7a5233, [p[0], 0.15, p[1]]));
  // low wooden fishing stands on the bank, each with a stool-like stump and a bucket
  for (const f of FISH_SPOTS) {
    const st = G(scene, [f.x - f.ox * 0.45, 0, f.z - f.oz * 0.45], [0, f.face, 0]);
    for (let i = 0; i < 4; i++) mk(st, B(1.5, 0.07, 0.36), i % 2 ? 0xb07c47 : 0xa06e3e, [0, 0.05, -0.6 + i * 0.4]).castShadow = false;
    [[-0.7, 0.75], [0.7, 0.75]].forEach(p => mk(st, Cy(0.07, 0.07, 0.5, 6), 0x7a5233, [p[0], 0.2, p[1]]));
    mk(st, Cy(0.17, 0.14, 0.26, 10), 0x6f8fb0, [0.6, 0.2, -0.45]); mk(st, T(0.16, 0.015), 0xc9d4de, [0.6, 0.33, -0.45], [Math.PI / 2, 0, 0]);
  }
  const HB = HOME_BENCHES[0], bench = K.place('bench2', G(K.slot('bench2'), [HB.x, 0, HB.z], [0, HB.ry, 0])); benchBk(bk, HB.x, HB.z, HB.ry);
  mk(bench, B(1.8, 0.1, 0.5), 0xb07c47, [0, 0.5, 0]); mk(bench, B(1.8, 0.4, 0.08), 0xb07c47, [0, 0.85, -0.22]);
  [-0.75, 0.75].forEach(x => mk(bench, B(0.1, 0.5, 0.45), 0x6a4a2c, [x, 0.25, 0]));
  // west of the pond: a neighbour's wooden house and a little cabin among pines, and rocks with flowers (Meshy models only)
  K.place('house', G(K.slot('house'), [-22.4, 0, 17.2], [0, Math.PI / 2, 0])); bk(-22.4, 15.9, 1.9); bk(-22.4, 18.5, 1.9);
  K.place('cabin', G(K.slot('cabin'), [-16.2, 0, 20.2], [0, 0.15, 0])); bk(-16.2, 20.2, 2.4);
  [[-21.8, 12.3, 1.0, 0.4], [-9.6, 11.2, 0.8, 2.2], [11.6, 14.6, 0.9, 4.0]].forEach(([x, z, k, ry]) => { K.place('rockflower', G(K.slot('rockflower'), [x, 0, z], null, k), k, ry); bk(x, z, 0.75 * k); });

  // SOUTH: meadow, playground, mushrooms, a big tree
  const swing = K.place('swing2', G(K.slot('swing2'), [-5, 0, 18.5], [0, 0.2, 0])); bk(-5 - 1.3, 18.5 - 0.26, 0.5); bk(-5 + 1.3, 18.5 + 0.26, 0.5);
  [-1.3, 1.3].forEach(x => { mk(swing, Cy(0.07, 0.07, 2.6, 6), 0xd94f4f, [x, 1.25, 0.45], [0.33, 0, 0]); mk(swing, Cy(0.07, 0.07, 2.6, 6), 0xd94f4f, [x, 1.25, -0.45], [-0.33, 0, 0]); });
  mk(swing, Cy(0.07, 0.07, 2.8, 6), 0xd94f4f, [0, 2.45, 0], [0, 0, Math.PI / 2]);
  [-0.55, 0.55].forEach(x => { [-0.25, 0.25].forEach(dx => mk(swing, Cy(0.015, 0.015, 1.6, 4), 0x555555, [x + dx, 1.65, 0])); mk(swing, B(0.7, 0.07, 0.32), 0x4f7ad9, [x, 0.85, 0]); });
  const MS = MINI_SLIDE, slide = G(scene, [MS.x, 0, MS.z], [0, MS.ry, 0]); bk(MS.x, MS.z, 1.0); bk(MS.x + 1.4 * Math.cos(MS.ry), MS.z - 1.4 * Math.sin(MS.ry), 0.8);
  mk(slide, B(1.0, 0.1, 1.0), 0xffd23f, [-0.8, 1.6, 0]); [[-1.25, -0.45], [-1.25, 0.45], [-0.35, -0.45], [-0.35, 0.45]].forEach(p => mk(slide, Cy(0.06, 0.06, 1.6, 6), 0xd94f4f, [p[0], 0.8, p[1]]));
  mk(slide, B(2.2, 0.08, 0.8), 0x4fb3e8, [0.55, 0.85, 0], [0, 0, -0.68]); for (let i = 0; i < 5; i++) mk(slide, B(0.08, 0.06, 0.8), 0xffffff, [-1.3, 0.25 + i * 0.3, 0]);
  tree(9.5, 21.5, 2.0); tree(-11, 22, 1.5, 0x4f9e3e, 0x75c255);
  for (let i = 0; i < (low ? 10 : 22); i++) { const x = -9 + R() * 18, z = 21 + R() * 4.5; if (nearPath(x, z)) continue; const k = 0.5 + R() * 0.6;
    shroom(x, z, k); }

  // trees and bushes around the edge, and some inside
  const clear = (x, z, m) => !inPond(x, z, 1.5) && Math.hypot(x, z) > 7 && !nearPath(x, z, m) && !(x > 12 && x < 25 && z > 0 && z < 13) && !(x > -8 && x < 7 && z > 14 && z < 21) && !(x > -15 && x < 15 && z > 21 && z < 46) && !(x < -11 && z > 12.5 && z < 24.5);
  for (let i = 0; i < 136; i++) {
    const side = i % 4, t = R();
    const x = side === 0 ? -29 + R() * 3 : side === 1 ? 26 + R() * 3 : -29 + t * 58;
    const z = side < 2 ? -10 + t * 85 : side === 2 ? 74 + R() * 3 : -12 - R() * 2;
    if (side === 3 && Math.abs(x - 6) < 5) continue;
    // leave the corner by the water slide tower open so its stairs show (the random numbers are still drawn)
    const open = side === 1 && z > 61 && z < 76;
    if (R() < 0.35) { const sc = 1.3 + R() * 0.5; if (open) continue; const kind = i % 3 ? 'pine' : 'pine2', g = K.place(kind, G(K.slot(kind), [x, 0, z], null, sc), sc, (x * 3.7 + z * 1.9) % (Math.PI * 2)); bk(x, z, 0.7); mk(g, Cy(0.2, 0.25, 1.2, 8), 0x6a4a2c, [0, 0.6, 0]); [0, 1, 2].forEach(j => mk(g, Co(1.5 - j * 0.35, 1.8, 10), j % 2 ? 0x3f8a46 : 0x4a9a4e, [0, 1.6 + j * 1.0, 0])); }
    else { const k = 1.2 + R() * 0.6, c1 = R() < 0.5 ? 0x4f9e3e : 0x5fae46, c2 = R() < 0.5 ? 0x6fbf4f : 0x80c95a; if (!open) tree(x, z, k, c1, c2); }
  }
  // (the trees inside the map now stand in tidy rows along the paths, set by tidyPaths in buildWorld)

  // flowers and grass over the whole map
  const fl = [0xff7eb6, 0xffffff, 0xffd23f, 0xb08cff, 0xff9a5a];
  const inSouthFlat = (x, z) => inPool(x, z, 2.6) || Math.hypot(x - TOWER.x, z - TOWER.z) < 2 || (Math.abs(x - COASTER_START.p.x - 0.8) < 2.6 && z > 48 && z < 56);
  const inPark = (x, z) => Math.hypot(x - PARK.x, z - PARK.z) < 5.2 || Object.values(RIDES).some(r => Math.hypot(x - r.x, z - r.z) < r.r + 0.8);
  for (let i = 0; i < (low ? 170 : 480); i++) { const x = -26 + R() * 52, z = -9 + R() * 81; if (Math.hypot(x, z) < 11 || inPond(x, z, 0.6) || nearPath(x, z, 1.0) || inPark(x, z) || inSouthFlat(x, z)) continue;
    mk(scene, Cy(0.015, 0.015, 0.3, 4), 0x3f8a3a, [x, 0.15, z]); mk(scene, S(0.08, 8, 6), fl[i % 5], [x, 0.32, z]); }
  for (let i = 0; i < (low ? 300 : 900); i++) { const x = -27 + R() * 54, z = -10 + R() * 83; if (Math.hypot(x, z) < 9 || inPond(x, z, 0.2) || nearPath(x, z, 0.9) || inPark(x, z) || inSouthFlat(x, z)) continue;
    mk(scene, Co(0.05, 0.28, 3), 0x6fb84a, [x, 0.14, z], [0, R() * 3, (R() - 0.5) * 0.4]).castShadow = false; }
}

// THE SOUTH: a roller coaster with loops and twists, a pool, and a long winding water slide.
// Returns the train and the tracks so the stage can run the rides.
// The water slide tower: a spiral staircase round a centre post. The stairs start on the side
// facing the path (angle a = pi, toward -z) and turn STAIR.turn radians up to the top deck,
// ending on the side of the slide (-x). Position at angle a: (x + sin a * r, z + cos a * r).
export const TOWER = { x: 24.8, z: 70.4, top: 13 };
export const STAIR = { r: 0.8, steps: 38, a0: Math.PI, turn: Math.PI / 2 + Math.PI * 4 };
export function inPool(x, z, m = 0) { return Math.abs(x - POOL.x) < POOL.w / 2 + 0.8 + m && Math.abs(z - POOL.z) < POOL.d / 2 + 0.8 + m; }
function buildSouth(THREE, scene, K, bk, tree, bush) {
  const { mk, S, B, Cy, Co, T, G, rng } = K;
  const R = rng(23);
  // x = u × t (the left side), so the matrix is a proper rotation
  const basis = (t, u, s) => new THREE.Matrix4().makeBasis(s.clone().negate(), u, t);
  const place = (o, p, m) => { o.position.copy(p); o.quaternion.setFromRotationMatrix(m); return o; };
  const tube = (pts, r, color, closed) => {
    const c = new THREE.CatmullRomCurve3(pts, closed, 'centripetal');
    return mk(scene, new THREE.TubeGeometry(c, pts.length * 2, r, 7, closed), color, [0, 0, 0]);
  };

  // ---------- roller coaster ----------
  const ct = coasterTrack();
  const { P, T: Tg, S: Sd, U } = ct;
  const every = (k, f) => { for (let i = 0; i < P.length; i += k) f(i); };
  const railL = [], railR = [], spine = [];
  every(2, i => { railL.push(P[i].clone().addScaledVector(Sd[i], 0.42)); railR.push(P[i].clone().addScaledVector(Sd[i], -0.42)); spine.push(P[i].clone().addScaledVector(U[i], -0.3)); });
  tube(railL, 0.07, 0xff4f5e, true); tube(railR, 0.07, 0xff4f5e, true); tube(spine, 0.14, 0xffc83d, true);
  const tieGeo = B(1.0, 0.08, 0.16);
  every(4, i => { const m = mk(scene, tieGeo, 0x8a93a6, [0, 0, 0]); place(m, P[i].clone().addScaledVector(U[i], -0.12), basis(Tg[i], U[i], Sd[i])); });
  // posts under the track where it runs upright and high enough to need them
  let lastPost = -99;
  for (let i = 0; i < P.length; i++) {
    const d = ct.D[i];
    if (d - lastPost < 3.2 || U[i].y < 0.55 || P[i].y < 1.9) continue;
    const top = P[i].y - 0.42 * U[i].y, x = P[i].x, z = P[i].z;
    // keep posts off the tracks that pass underneath
    let under = false; for (let j = 0; j < P.length; j += 3) if (Math.abs(j - i) > 20 && Math.hypot(P[j].x - x, P[j].z - z) < 0.9 && P[j].y < top) { under = true; break; }
    if (under) continue;
    lastPost = d;
    mk(scene, Cy(0.1, 0.14, top, 8), 0xeef3ff, [x, top / 2, z]);
    mk(scene, B(0.6, 0.1, 0.25), 0xeef3ff, [x, top - 0.05, z], [0, Math.atan2(Sd[i].x, Sd[i].z) + Math.PI / 2, 0]);
    bk(x, z, 0.22);
  }
  // low parts of the track: keep the pet from walking through them
  every(4, i => { if (P[i].y < 1.9) bk(P[i].x, P[i].z, 0.55); });
  // loops get two side legs each, like a real coaster
  for (const k of ['loop1', 'loop2']) {
    const i = ct.D.findIndex(d => d >= ct.marks[k]), p = P[i], f = Tg[i], sd = Sd[i], r = k === 'loop1' ? 4.6 : 3.6;
    const c = p.clone().addScaledVector(f, 0).addScaledVector(new THREE.Vector3(0, 1, 0), r);
    [-1, 1].forEach(sg => { const foot = c.clone().addScaledVector(sd, sg * 2.6).setY(0); const top = c.clone().addScaledVector(sd, sg * 0.5);
      const len = foot.distanceTo(top), mid = foot.clone().lerp(top, 0.5), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), top.clone().sub(foot).normalize());
      const leg = mk(scene, Cy(0.09, 0.13, len, 8), 0xeef3ff, [0, 0, 0]); leg.position.copy(mid); leg.quaternion.copy(q); bk(foot.x, foot.z, 0.25); });
  }
  // station: a roof over the start, a little deck and a sign
  const st = COASTER_START.p;
  bk(st.x - 0.1, st.z + 1, 0.6); bk(st.x - 0.1, st.z + 5, 0.6);
  mk(scene, B(1.6, 0.9, 6.4), 0xd9cdb6, [st.x + 1.6, 0.45, st.z + 3.2]);
  for (let k = 0; k < 4; k++) bk(st.x + 1.6, st.z + 0.8 + k * 1.6, 0.8);
  [[-1.1, 0], [1.1, 0], [-1.1, 6.2], [1.1, 6.2], [2.4, 0], [2.4, 6.2]].forEach(([dx, dz]) => mk(scene, Cy(0.09, 0.09, 3.6, 8), 0x5a6a8a, [st.x + dx, 1.8, st.z + dz]));
  for (let k = 0; k < 6; k++) mk(scene, B(0.62, 0.14, 6.8), k % 2 ? 0xffffff : 0xff4f5e, [st.x - 1.3 + k * 0.6, 3.75 + Math.sin(k / 5 * Math.PI) * 0.35, st.z + 3.1]);
  const sign = G(scene, [st.x + 2.5, 4.3, st.z + 3.1]); mk(sign, B(0.12, 0.9, 3.4), 0x2b3a67, [0, 0, 0]);
  for (let k = 0; k < 5; k++) mk(sign, S(0.13, 10, 8), [0xffd23f, 0xff7eb6, 0x5ec8ff, 0x8be07a, 0xb08cff][k], [0.08, 0, -1.2 + k * 0.6]);
  // the train: three cars
  const cars = [], carCols = [0xff4f5e, 0x5ec8ff, 0xffd23f];
  for (let k = 0; k < 3; k++) {
    const car = new THREE.Group(); scene.add(car);
    const g = G(car, [0, 0.12, 0]), col = carCols[k];
    mk(g, B(1.0, 0.42, 1.2), col, [0, 0.25, 0]);
    mk(g, B(0.82, 0.12, 0.9), 0x2b3a67, [0, 0.42, -0.05]);
    mk(g, B(0.92, 0.5, 0.14), col, [0, 0.62, -0.55]);
    mk(g, T(0.28, 0.035, Math.PI), 0xdfe6f2, [0, 0.55, 0.3], [0, 0, 0]);
    if (k === 0) { mk(g, B(1.0, 0.3, 0.3), col, [0, 0.35, 0.72], [-0.4, 0, 0]); mk(g, S(0.12, 10, 8), 0xfff1b8, [0.3, 0.35, 0.85]); mk(g, S(0.12, 10, 8), 0xfff1b8, [-0.3, 0.35, 0.85]); }
    [[-0.45, -0.4], [0.45, -0.4], [-0.45, 0.4], [0.45, 0.4]].forEach(([x, z]) => mk(g, Cy(0.12, 0.12, 0.1, 10), 0x333a48, [x, 0.0, z], [0, 0, Math.PI / 2]));
    cars.push(car);
  }
  const at = {}, placeTrain = d => { cars.forEach((c, k) => { trackAt(ct, d - k * 1.45, at); place(c, at.p.clone().addScaledVector(at.u, -0.05), basis(at.t, at.u, at.s)); c.updateMatrixWorld(true); }); };
  const parkD = 3.4; placeTrain(parkD);

  // ---------- pool ----------
  const Pq = POOL, hw = Pq.w / 2, hd = Pq.d / 2;
  mk(scene, B(Pq.w, 0.04, Pq.d), 0x7fd0f0, [Pq.x, 0.03, Pq.z]).castShadow = false;
  for (let k = 0; k < 5; k++) mk(scene, B(Pq.w - 0.4, 0.01, 0.08), 0x3a8fd0, [Pq.x, 0.06, Pq.z - hd + 1.2 + k * 1.15]).castShadow = false;
  const water = mk(scene, B(Pq.w, 0.06, Pq.d), new THREE.MeshStandardMaterial({ color: 0x4fc3f7, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.78 }), [Pq.x, Pq.water, Pq.z]);
  water.castShadow = false;
  [[0, -hd - 0.4, Pq.w + 1.6, 0.8], [0, hd + 0.4, Pq.w + 1.6, 0.8], [-hw - 0.4, 0, 0.8, Pq.d], [hw + 0.4, 0, 0.8, Pq.d]].forEach(([dx, dz, w, d]) => mk(scene, B(w, Pq.rim, d), 0xf3ead8, [Pq.x + dx, Pq.rim / 2, Pq.z + dz]));
  mk(scene, B(Pq.w + 5, 0.06, Pq.d + 5), 0xe6d7bb, [Pq.x, 0.03, Pq.z]).castShadow = false;
  // ladder, floats, chairs and umbrellas
  [-0.3, 0.3].forEach(dx => mk(scene, T(0.35, 0.04, Math.PI), 0xdfe6f2, [Pq.x - 3 + dx, Pq.rim + 0.1, Pq.z - hd - 0.05], [0, Math.PI / 2, 0]));
  const floats = [];
  [[-3.5, 0.8, 0xff7eb6], [2.5, -1.2, 0xffd23f], [4.2, 1.6, 0x8be07a]].forEach(([dx, dz, c]) => { const f = mk(scene, T(0.42, 0.16), c, [Pq.x + dx, Pq.water + 0.08, Pq.z + dz], [Math.PI / 2, 0, 0]); floats.push(f); });
  LOUNGERS.forEach(({ x, z, ry }, k) => { bk(x, z, 0.5);
    const g = K.place('lounger', G(K.slot('lounger'), [x, 0, z], [0, ry, 0]), 1, ry); mk(g, B(0.7, 0.12, 1.6), 0xffffff, [0, 0.35, 0]); mk(g, B(0.7, 0.12, 0.7), 0xffffff, [0, 0.6, -0.75], [-0.7, 0, 0]);
    mk(g, B(0.6, 0.04, 1.4), [0xff7eb6, 0x5ec8ff, 0xffd23f, 0x8be07a][k], [0, 0.43, 0.05]); [[-0.3, 0.7], [0.3, 0.7], [-0.3, -0.6], [0.3, -0.6]].forEach(([lx, lz]) => mk(g, Cy(0.03, 0.03, 0.3, 4), 0xbfc6d2, [lx, 0.15, lz])); });
  [[12.6, 57.95, 0xff4f5e], [16.6, 57.95, 0x5ec8ff], [20.8, 57.95, 0xffd23f]].forEach(([x, z, c], k) => { bk(x, z, 0.2);
    const ug = K.place('umbrella', G(K.slot('umbrella'), [x, 0, z]), 1, k * 1.3); mk(ug, Cy(0.05, 0.05, 2.6, 6), 0xffffff, [0, 1.3, 0]); const u = G(ug, [0, 2.55, 0]);
    mk(u, Co(1.4, 0.55, 8), c, [0, 0, 0]); mk(u, S(0.1, 8, 6), 0xffffff, [0, 0.3, 0]); });

  // ---------- bumper car floor ----------
  { const A = BUMPER, w = A.hw * 2, d = A.hd * 2;
    mk(scene, B(w + 0.5, 0.08, d + 0.5), 0x3b4a6b, [A.x, 0.04, A.z]).castShadow = false;
    for (let i = 0; i < 6; i++) mk(scene, B(w, 0.005, 0.05), 0x6f84b5, [A.x, 0.085, A.z - A.hd + 0.5 + i], null).castShadow = false;
    const wall = (x, z, len, along) => { const n = Math.max(1, Math.round(len / 0.8)); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n - 0.5;
      mk(scene, along ? B(len / n - 0.04, 0.32, 0.2) : B(0.2, 0.32, len / n - 0.04), i % 2 ? 0xffd23f : 0xff4f5e, along ? [x + t * len, 0.24, z] : [x, 0.24, z + t * len]); } };
    const gw = 1.4, side = (w + 0.3 - gw) / 2;
    wall(A.x - gw / 2 - side / 2, A.z - A.hd - 0.15, side, true); wall(A.x + gw / 2 + side / 2, A.z - A.hd - 0.15, side, true);
    wall(A.x, A.z + A.hd + 0.15, w + 0.3, true); wall(A.x - A.hw - 0.15, A.z, d, false); wall(A.x + A.hw + 0.15, A.z, d, false);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz], k) => { const x = A.x + sx * (A.hw + 0.15), z = A.z + sz * (A.hd + 0.15);
      mk(scene, Cy(0.08, 0.08, 2.2, 8), 0xffffff, [x, 1.1, z]); mk(scene, S(0.2, 10, 8), [0xff7eb6, 0x5ec8ff, 0xffd23f, 0x8be07a][k], [x, 2.3, z]); });
    // the walls keep walkers out; the gate is open on the north side
    for (const z of [A.z - 1.6, A.z, A.z + 1.6]) for (const sx of [-1, 1]) bk(A.x + sx * (A.hw - 0.6), z, 1.0);
    bk(A.x, A.z + 0.4, 1.4);
  }

  // ---------- water slide ----------
  const sl = slideTrack();
  const SP = sl.P, ST = sl.T, SS = sl.S, SU = sl.U, Rr = 0.6, segs = 12;
  const pos = [], idx = [], wpos = [], widx = [];
  for (let i = 0; i < SP.length; i++) {
    for (let k = 0; k <= segs; k++) { const a = -0.15 * Math.PI + (k / segs) * 1.3 * Math.PI, p = SP[i].clone().addScaledVector(SS[i], Math.cos(a) * Rr).addScaledVector(SU[i], -Math.sin(a) * Rr + Rr * 0.55); pos.push(p.x, p.y, p.z); }
    [-0.32, 0.32].forEach(w => { const p = SP[i].clone().addScaledVector(SS[i], w).addScaledVector(SU[i], -Rr * 0.4); wpos.push(p.x, p.y, p.z); });
    if (i) { const a0 = (i - 1) * (segs + 1), a1 = i * (segs + 1); for (let k = 0; k < segs; k++) idx.push(a0 + k, a1 + k, a0 + k + 1, a1 + k, a1 + k + 1, a0 + k + 1); widx.push((i - 1) * 2, i * 2, (i - 1) * 2 + 1, i * 2, i * 2 + 1, (i - 1) * 2 + 1); }
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sg.setIndex(idx); sg.computeVertexNormals();
  mk(scene, sg, new THREE.MeshStandardMaterial({ color: 0x35b6ff, roughness: 0.35, side: THREE.DoubleSide }), [0, 0, 0]);
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wpos, 3)); wg.setIndex(widx); wg.computeVertexNormals();
  mk(scene, wg, new THREE.MeshStandardMaterial({ color: 0xc8f3ff, roughness: 0.05, transparent: true, opacity: 0.75, side: THREE.DoubleSide }), [0, 0, 0]).castShadow = false;
  // stripes on the outside every so often
  for (let i = 0; i < SP.length; i += 12) { const m = mk(scene, T(Rr + 0.02, 0.05, Math.PI * 1.2), 0xffd23f, [0, 0, 0]); place(m, SP[i].clone().addScaledVector(SU[i], Rr * 0.55), basis(ST[i], SU[i], SS[i])); m.rotateZ(Math.PI * 0.9); m.castShadow = false; }
  // posts under the slide
  let lastS = -99;
  for (let i = 0; i < SP.length; i++) {
    if (sl.D[i] - lastS < 2.4 || SP[i].y < 1.1) continue;
    const x = SP[i].x, z = SP[i].z, top = SP[i].y - Rr * 0.5;
    let under = false; for (let j = 0; j < SP.length; j += 3) if (Math.abs(j - i) > 25 && Math.hypot(SP[j].x - x, SP[j].z - z) < 1.1 && SP[j].y < top) { under = true; break; }
    if (under) continue;
    lastS = sl.D[i]; mk(scene, Cy(0.08, 0.11, top, 8), 0xffffff, [x, top / 2, z]); bk(x, z, 0.2);
  }
  // the tower: a centre post with a spiral staircase round it, a railing all the way up,
  // an arch over the way in and a round deck with a roof at the top
  const Tw = TOWER, Sr = STAIR; bk(Tw.x, Tw.z, 1.3);
  mk(scene, Cy(0.32, 0.36, Tw.top - 0.2, 14), 0xff9a5a, [Tw.x, (Tw.top - 0.2) / 2, Tw.z]);
  const onT = (a, r, y) => new THREE.Vector3(Tw.x + Math.sin(a) * r, y, Tw.z + Math.cos(a) * r);
  const rail = [];
  for (let k = 0; k <= Sr.steps; k++) {
    const f = k / Sr.steps, a = Sr.a0 + f * Sr.turn, y = f * Tw.top;
    if (k < Sr.steps) {
      const st = mk(scene, B(0.95, 0.14, 0.42), k % 2 ? 0x9fe0ff : 0xffd23f, [0, 0, 0]);
      st.position.copy(onT(a, 0.82, y + 0.05)); st.rotation.y = a + Math.PI / 2;
    }
    rail.push(onT(a, 1.25, y + 0.95));
    if (k % 2 === 0) mk(scene, Cy(0.035, 0.035, 0.95, 6), 0xffffff, onT(a, 1.25, y + 0.5).toArray());
  }
  tube(rail, 0.05, 0x35b6ff, false);
  // the way in: an arch with coloured balls, facing the path
  const ga = Sr.a0, gp = onT(ga, 1.9, 0), arch = G(scene, gp.toArray(), [0, ga, 0]);
  [-0.75, 0.75].forEach(x => { mk(arch, Cy(0.08, 0.08, 2.2, 8), 0xff4f5e, [x, 1.1, 0]); bk(gp.x + Math.cos(ga) * x, gp.z - Math.sin(ga) * x, 0.15); });
  mk(arch, B(1.8, 0.4, 0.12), 0x35b6ff, [0, 2.3, 0]);
  for (let k = 0; k < 5; k++) mk(arch, S(0.1, 8, 6), [0xffd23f, 0xff7eb6, 0x5ec8ff, 0x8be07a, 0xffffff][k], [-0.6 + k * 0.3, 2.3, 0.09]);
  // the top deck, its railing (open on the slide side) and the roof
  mk(scene, Cy(1.45, 1.45, 0.2, 20), 0xff4f5e, [Tw.x, Tw.top - 0.1, Tw.z]);
  const ring = [];
  for (let k = 0; k <= 26; k++) { const a = -Math.PI / 2 + 0.45 + k / 26 * (Math.PI * 2 - 0.9); ring.push(onT(a, 1.4, Tw.top + 0.85)); if (k % 3 === 0) mk(scene, Cy(0.035, 0.035, 0.85, 6), 0xffffff, onT(a, 1.4, Tw.top + 0.42).toArray()); }
  tube(ring, 0.05, 0x35b6ff, false);
  [0, 1, 2, 3].forEach(k => { const a = Math.PI / 4 + k * Math.PI / 2; mk(scene, Cy(0.06, 0.06, 2.2, 6), 0xffffff, onT(a, 1.3, Tw.top + 1.1).toArray()); });
  mk(scene, Co(1.9, 1.2, 12), 0x35b6ff, [Tw.x, Tw.top + 2.8, Tw.z]);
  // a short bridge from the deck to the start of the slide
  const bx0 = Tw.x - 1.3, bx1 = SLIDE_START.p.x - 0.1;
  mk(scene, B(bx0 - bx1, 0.15, 1.1), 0xff4f5e, [(bx0 + bx1) / 2, Tw.top - 0.08, SLIDE_START.p.z]);
  [-0.55, 0.55].forEach(dz => mk(scene, B(bx0 - bx1, 0.08, 0.06), 0xffffff, [(bx0 + bx1) / 2, Tw.top + 0.8, SLIDE_START.p.z + dz]));

  // a few trees and flags to frame it all
  [[-25, 46.6], [6, 72], [-6, 72.4], [25.2, 47.3], [-2.5, 71.4], [8, 47.2], [-10, 46.9]].forEach(([x, z]) => tree(x, z, 1.2 + R() * 0.4));
  return { coaster: ct, cars, placeTrain, parkD, slide: sl, floats, water };
}

// The amusement park: a gate, a little plaza, a carousel, a big wheel and a trampoline.
// Returns the moving parts so the stage can animate them and seat the pet.
function buildPark(THREE, scene, K, bk, tree, bush) {
  const { mk, S, B, Cy, Co, T, G, rng } = K;
  const R = rng(11);
  const pastel = [0xff7eb6, 0xffd23f, 0x5ec8ff, 0x8be07a, 0xb08cff, 0xff9a5a];
  // gate over the path
  const gate = G(scene, [0, 0, 30.2]);
  [-2.4, 2.4].forEach((x, i) => { bk(x, 30.2, 0.45); mk(gate, Cy(0.28, 0.32, 3.6, 12), i ? 0x5ec8ff : 0xff7eb6, [x, 1.8, 0]); mk(gate, S(0.42, 16, 12), 0xffd23f, [x, 3.85, 0]);
    for (let k = 0; k < 5; k++) mk(gate, T(0.3, 0.06), 0xffffff, [x, 0.5 + k * 0.7, 0], [Math.PI / 2, 0, 0]); });
  mk(gate, B(5.6, 0.9, 0.3), 0xd94f8a, [0, 3.35, 0]); mk(gate, B(5.2, 0.6, 0.32), 0xffe7a8, [0, 3.35, 0]);
  for (let k = 0; k < 7; k++) mk(gate, S(0.13, 10, 8), pastel[k % 6], [-1.95 + k * 0.65, 3.35, 0.18]);
  // balloons tied to the gate
  [[-2.4, 1], [2.4, -1]].forEach(([x, d]) => { for (let k = 0; k < 3; k++) { const bx = x + d * (0.2 + k * 0.35), by = 4.6 + k * 0.45; mk(scene, S(0.32, 14, 10), pastel[(k + (d > 0 ? 0 : 3)) % 6], [bx, by, 30.2], null, [1, 1.15, 1]); mk(scene, Cy(0.008, 0.008, by - 3.85, 3), 0xffffff, [(x + bx) / 2, (by + 3.85) / 2 - 0.2, 30.2], [0, 0, (x - bx) * 0.5]); } });
  // plaza: a big round paved floor with a coloured ring
  mk(scene, Cy(5.0, 5.0, 0.08, 56), 0xf3e2c0, [PARK.x, 0.04, PARK.z]).castShadow = false;
  for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2; mk(scene, B(1.15, 0.03, 0.55), pastel[k % 6], [PARK.x + Math.cos(a) * 4.3, 0.09, PARK.z + Math.sin(a) * 4.3], [0, -a, 0]).castShadow = false; }
  // fountain in the middle
  bk(PARK.x, PARK.z, 1.3);
  const fz = K.place('fountain', G(K.slot('fountain'), [PARK.x, 0, PARK.z]), 1, 0);
  mk(fz, Cy(1.2, 1.3, 0.5, 28), 0xe6e0d4, [0, 0.25, 0]);
  mk(fz, Cy(1.0, 1.0, 0.1, 28), new THREE.MeshStandardMaterial({ color: 0x7fd3f7, roughness: 0.1, transparent: true, opacity: 0.9 }), [0, 0.48, 0]).castShadow = false;
  mk(fz, Cy(0.18, 0.25, 1.1, 12), 0xe6e0d4, [0, 0.9, 0]); mk(fz, S(0.35, 16, 12), 0x9fe2ff, [0, 1.55, 0], null, [1, 0.6, 1]);
  // paths from the plaza to each ride
  for (const r of Object.values(RIDES)) { const dx = r.stand.x - PARK.x, dz = r.stand.z - PARK.z, n = Math.ceil(Math.hypot(dx, dz) / 0.8);
    for (let k = 3; k <= n; k++) mk(scene, Cy(0.85, 0.9, 0.05, 14), k % 2 ? 0xe9d3a6 : 0xe2c995, [PARK.x + dx * k / n, 0.035, PARK.z + dz * k / n]).castShadow = false; }

  // CAROUSEL: a turning platform with six horses bobbing on poles
  const C = RIDES.carousel; bk(C.x, C.z, C.r - 0.2);
  mk(scene, Cy(C.r + 0.2, C.r + 0.3, 0.3, 32), 0xd9b25a, [C.x, 0.15, C.z]);
  const carousel = G(scene, [C.x, 0.3, C.z]);
  mk(carousel, Cy(C.r, C.r, 0.12, 32), 0xfff3dc, [0, 0.06, 0]);
  mk(carousel, Cy(0.35, 0.35, 3.3, 16), 0xffd23f, [0, 1.7, 0]);
  for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; mk(carousel, Co(0.68, 1.4, 3), pastel[k % 2 ? 0 : 1], [Math.cos(a) * (C.r - 0.55) * 0.5, 3.75, Math.sin(a) * (C.r - 0.55) * 0.5], [0.0, -a, 0], [1, 1, 0.4]).castShadow = false; }
  mk(carousel, Co(C.r + 0.25, 1.4, 24), 0xff7eb6, [0, 4.1, 0]); mk(carousel, Cy(C.r + 0.25, C.r + 0.25, 0.35, 24), 0xfff3dc, [0, 3.3, 0]);
  mk(carousel, S(0.25, 12, 10), 0xffd23f, [0, 4.95, 0]);
  for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; mk(carousel, S(0.08, 8, 6), 0xfffbe0, [Math.cos(a) * (C.r + 0.27), 3.3, Math.sin(a) * (C.r + 0.27)]).castShadow = false; }
  const horses = [];
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2, x = Math.cos(a) * 1.75, z = Math.sin(a) * 1.75;
    mk(carousel, Cy(0.045, 0.045, 3.2, 8), 0xf5f5f5, [x, 1.7, z]);
    // each horse faces the way the platform turns
    const h = G(carousel, [x, 1.0, z], [0, Math.PI / 2 - a, 0]);
    const col = pastel[k % 6];
    mk(h, K.capsule(0.2, 0.5), col, [0, 0, 0], [0, 0, Math.PI / 2]);
    mk(h, K.capsule(0.11, 0.3), col, [0.38, 0.25, 0], [0, 0, -0.6]);
    mk(h, B(0.32, 0.16, 0.18), col, [0.56, 0.42, 0]);
    mk(h, B(0.42, 0.06, 0.34), 0xd94f4f, [-0.05, 0.2, 0]);
    [[0.25, 0.12], [0.25, -0.12], [-0.25, 0.12], [-0.25, -0.12]].forEach(([lx, lz], j) => mk(h, Cy(0.05, 0.05, 0.42, 6), col, [lx, -0.3, lz], [0, 0, j < 2 ? 0.3 : -0.3]));
    mk(h, Co(0.08, 0.4, 6), 0xffffff, [-0.48, 0.0, 0], [0, 0, 1.2]);
    horses.push(h);
  }

  // BIG WHEEL: two A-frames holding a slowly turning wheel with eight cabins
  const W = RIDES.wheel, hubY = 5.0, wr = 3.9;
  bk(W.x - 1.6, W.z + 0.1, 0.6); bk(W.x + 1.6, W.z + 0.1, 0.6); bk(W.x, W.z + 0.5, 1.0);
  [-0.75, 0.75].forEach(dz => [-1, 1].forEach(sx => mk(scene, Cy(0.13, 0.16, 5.6, 8), 0xf5f5f5, [W.x + sx * 1.3, 2.6, W.z + dz], [0, 0, sx * 0.27])));
  mk(scene, Cy(0.18, 0.18, 1.8, 12), 0xb0b8c4, [W.x, hubY, W.z], [Math.PI / 2, 0, 0]);
  mk(scene, B(4.4, 0.35, 2.6), 0xd94f8a, [W.x, 0.17, W.z]);
  const wheel = G(scene, [W.x, hubY, W.z]);
  [-0.45, 0.45].forEach(z => { mk(wheel, T(wr, 0.07), 0xff7eb6, [0, 0, z]); mk(wheel, T(wr * 0.55, 0.05), 0xffd23f, [0, 0, z]); });
  for (let k = 0; k < 16; k++) mk(wheel, B(0.06, wr * 2, 0.06), 0xf5f5f5, [0, 0, k < 8 ? -0.45 : 0.45], [0, 0, ((k % 8) / 8) * Math.PI]);
  for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2; mk(wheel, S(0.07, 8, 6), 0xfffbe0, [Math.cos(a) * wr, Math.sin(a) * wr, 0.5]).castShadow = false; }
  const cabins = [];
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    mk(wheel, Cy(0.03, 0.03, 0.95, 6), 0xb0b8c4, [Math.cos(a) * wr, Math.sin(a) * wr, 0], [Math.PI / 2, 0, 0]);
    const c = G(wheel, [Math.cos(a) * wr, Math.sin(a) * wr, 0]);
    const col = pastel[k % 6];
    mk(c, B(0.95, 0.3, 0.75), col, [0, -0.85, 0]);
    [[0, 0.37, 1.0, 0.06], [0, -0.37, 1.0, 0.06], [0.47, 0, 0.06, 0.8], [-0.47, 0, 0.06, 0.8]].forEach(([x, z, w, d]) => mk(c, B(w, 0.07, d), 0xffffff, [x, -0.68, z]));
    [[0.44, 0.34], [-0.44, 0.34], [0.44, -0.34], [-0.44, -0.34]].forEach(([x, z]) => mk(c, Cy(0.02, 0.02, 0.7, 4), 0xb0b8c4, [x, -0.33, z]));
    mk(c, Co(0.6, 0.35, 4), col, [0, 0.12, 0], [0, Math.PI / 4, 0], [1, 1, 0.8]);
    cabins.push(c);
  }
  // steps up to the boarding platform
  mk(scene, B(1.4, 0.18, 0.6), 0xe0d6c4, [W.x, 0.09, W.z - 1.6]);

  // TRAMPOLINE: a round frame with a springy blue mat
  const P = RIDES.trampoline; bk(P.x, P.z, P.r - 0.1);
  mk(scene, T(P.r, 0.1), 0x3a7bd5, [P.x, 0.55, P.z], [Math.PI / 2, 0, 0]);
  for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; mk(scene, Cy(0.06, 0.06, 0.55, 6), 0x9aa4b0, [P.x + Math.cos(a) * P.r, 0.27, P.z + Math.sin(a) * P.r]); }
  const mat = mk(scene, Cy(P.r - 0.08, P.r - 0.08, 0.04, 32), 0x2a3a66, [P.x, 0.52, P.z]); mat.castShadow = false;
  for (let k = 0; k < 18; k++) { const a = (k / 18) * Math.PI * 2; mk(scene, Cy(0.02, 0.02, 0.2, 4), 0xd0d6de, [P.x + Math.cos(a) * (P.r - 0.1), 0.53, P.z + Math.sin(a) * (P.r - 0.1)], [0, 0, Math.PI / 2 + 0.2]); }

  // stalls, benches, lamps, bunting and trees around the park
  const stall = (x, z, rot, c1, c2, top, kind) => { const g = K.place(kind, G(K.slot(kind), [x, 0, z], [0, rot, 0])); bk(x, z, 1.3);
    mk(g, B(1.8, 1.0, 1.0), 0xfff3dc, [0, 0.5, 0]); mk(g, B(1.9, 0.12, 1.1), c1, [0, 1.05, 0]);
    [-0.85, 0.85].forEach(sx => mk(g, Cy(0.05, 0.05, 1.2, 6), 0xffffff, [sx, 1.7, 0.45]));
    for (let k = 0; k < 6; k++) mk(g, B(0.33, 0.12, 1.25), k % 2 ? c1 : c2, [-0.83 + k * 0.33, 2.32, 0.1], [0.25, 0, 0]);
    top(g); };
  stall(-4.6, 31.8, 0.5, 0xff7eb6, 0xffffff, g => { [-0.5, 0, 0.5].forEach((x, i) => { mk(g, Co(0.13, 0.35, 10), 0xe8c27a, [x, 1.25, 0.15], [Math.PI, 0, 0]); mk(g, S(0.15, 10, 8), pastel[i * 2], [x, 1.48, 0.15]); }); }, 'stall');
  stall(4.8, 31.6, -0.5, 0x5ec8ff, 0xffffff, g => { [-0.5, 0.1, 0.6].forEach((x, i) => { mk(g, Cy(0.015, 0.015, 0.5, 4), 0xffffff, [x, 1.35, 0.15]); mk(g, S(0.2, 10, 8), pastel[(i * 2 + 1) % 6], [x, 1.7, 0.15], null, [1, 0.8, 1]); }); }, 'stall2');
  HOME_BENCHES.slice(1).map(b => [b.x, b.z, b.ry]).forEach(([x, z, a]) => { const g = K.place('bench', G(K.slot('bench'), [x, 0, z], [0, a, 0])); benchBk(bk, x, z, a);
    mk(g, B(1.8, 0.1, 0.5), 0xff9a5a, [0, 0.5, 0]); mk(g, B(1.8, 0.4, 0.08), 0xff9a5a, [0, 0.85, -0.22]); [-0.75, 0.75].forEach(lx => mk(g, B(0.1, 0.5, 0.45), 0x555c66, [lx, 0.25, 0])); });
  const lamps = [[-5.3, 33.5], [5.3, 33.5], [-5.3, 39.6], [5.4, 40.2], [-1.6, 29.2], [1.6, 29.2]];
  lamps.forEach(([x, z]) => { bk(x, z, 0.25); const lg = K.place('lamp', G(K.slot('lamp'), [x, 0, z], [0, Math.atan2(PARK.x - x, PARK.z - z), 0])); mk(lg, Cy(0.07, 0.09, 2.8, 8), 0x3a4a6a, [0, 1.4, 0]); mk(lg, S(0.22, 12, 10), new THREE.MeshStandardMaterial({ color: 0xfff1b8, emissive: 0xffd77a, emissiveIntensity: 0.6 }), [0, 2.95, 0]); });
  // bunting between the lamps around the plaza
  [[0, 1], [1, 3], [2, 0], [3, 2]].forEach(([a, b]) => { const [x1, z1] = lamps[a], [x2, z2] = lamps[b];
    for (let k = 1; k < 9; k++) { const t = k / 9, sag = Math.sin(t * Math.PI) * 0.5; mk(scene, Co(0.13, 0.3, 3), pastel[k % 6], [x1 + (x2 - x1) * t, 2.6 - sag, z1 + (z2 - z1) * t], [Math.PI, Math.atan2(x2 - x1, z2 - z1), 0], [1, 1, 0.25]).castShadow = false; } });
  // a low hedge with gaps for the paths, and trees behind
  for (let k = 0; k < 44; k++) { const a = (k / 44) * Math.PI * 2, x = PARK.x + Math.cos(a) * 14.2, z = PARK.z + Math.sin(a) * 8.6;
    if (z < 31 && Math.abs(x) < 3.5) continue; if (z > 44.6) continue; bush(x, z, 0.75); }
  [[-14, 42], [14, 41.5], [-9.5, 44.5], [9.8, 44.8], [-12.5, 36.5], [12.8, 35.5]].forEach(([x, z]) => tree(x, z, 1.3 + R() * 0.4));
  return { carousel, horses, wheel, cabins, trampMat: mat, hubY };
}

// Tidy the paths: nothing tall hangs over a path, a border of flowers runs along both sides,
// and the trees inside the map stand in even rows set back behind the flowers.
function tidyPaths(K, scene, spots, block, bk, tree, south) {
  const { G, mk, S } = K, P = PATH_PTS, N = 23;
  const dPath = (x, z) => { let m = 1e9; for (const p of P) { const d = (p[0] - x) ** 2 + (p[1] - z) ** 2; if (d < m) m = d; } return Math.sqrt(m); };
  const rails = [...south.coaster.P, ...south.slide.P].filter((p, i) => i % 2 === 0);
  const dRail = (x, z) => { let m = 1e9; for (const p of rails) { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < m) m = d; } return Math.sqrt(m); };
  // 1. trees, pines and bushes whose crown reaches over a path are taken out
  const reach = { tree: 1.3, pine: 1.1, pine2: 1.1, bush: 0.85, bush2: 0.85 };
  for (const kind in reach) {
    const L = spots[kind]; if (!L) continue;
    for (let i = L.length - 1; i >= 0; i--) {
      const s = L[i]; if (dPath(s.x, s.z) >= 1.15 + reach[kind] * s.k) continue;
      if (s.g && s.g.parent) s.g.parent.remove(s.g);
      L.splice(i, 1);
      const bi = block.findIndex(b => Math.abs(b.x - s.x) < 0.01 && Math.abs(b.z - s.z) < 0.01); if (bi >= 0) block.splice(bi, 1);
    }
  }
  // places kept open: the home plaza, the pond, the farm field, the park inside its hedge, the pool deck
  const keepOut = (x, z, m) => Math.hypot(x, z) < 4.3 + m
    || nearGate(x, z, 2.8 + m)
    || ((x - POND.x) / (POND.rx + m + 0.5)) ** 2 + ((z - POND.z) / (POND.rz + m + 0.5)) ** 2 < 1
    || (x > 12.6 - m && x < 24.4 + m && z > 1.8 - m && z < 9.9 + m)
    || ((x - PARK.x) / 13.6) ** 2 + ((z - PARK.z) / 8.0) ** 2 < 1
    || inPool(x, z, 2.5 + m) || inBumper(x, z, 0.7 + m) || LOUNGERS.some(l => Math.hypot(l.x - x, l.z - z) < 1.2 + m) || x < WORLD_BOUNDS.minX + 1 || x > WORLD_BOUNDS.maxX - 1 || z < WORLD_BOUNDS.minZ + 1 || z > WORLD_BOUNDS.maxZ - 1;
  const decorNear = (x, z, r) => DECOR.some(d => Math.hypot(d[1] - x, d[2] - z) < r + (d[5] || 0.3) * d[4]);
  const free = (x, z, r) => !keepOut(x, z, r) && !block.some(b => Math.hypot(b.x - x, b.z - z) < b.r + r) && !decorNear(x, z, r) && dRail(x, z) > r + 0.9;
  // each curve of the path, walked at an even pace; side = -1 or 1 for left or right
  const along = (step, off, fn) => {
    for (let c = 0; c * N < P.length; c++) {
      const pts = P.slice(c * N, c * N + N); let acc = 0, next = step / 2;
      for (let i = 1; i < pts.length; i++) {
        const [x0, z0] = pts[i - 1], [x1, z1] = pts[i], len = Math.hypot(x1 - x0, z1 - z0);
        while (next <= acc + len) {
          const t = (next - acc) / len, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t, nx = -(z1 - z0) / len, nz = (x1 - x0) / len;
          for (const side of [-1, 1]) fn(x + nx * off * side, z + nz * off * side, Math.atan2(x1 - x0, z1 - z0), side, c);
          next += step;
        }
        acc += len;
      }
    }
  };
  // 2. a flower border on both sides of every path: low leafy mounds with flowers, in runs of one colour
  const flowers = [], fc = [0xff7eb6, 0xffd23f, 0xb08cff, 0xff9a5a, 0xffffff], leaf = [0x5aa843, 0x4f9e3e];
  along(0.95, 1.45, (x, z, ry, side, c) => {
    if (dPath(x, z) < 1.3 || !free(x, z, 0.35) || flowers.some(f => Math.hypot(f[0] - x, f[1] - z) < 0.75)) return;
    flowers.push([x, z]);
    const n = flowers.length, col = fc[(c * 2 + (side > 0 ? 1 : 0) + Math.floor(n / 6)) % 5], g = G(scene, [x, 0, z], [0, ry + n, 0]);
    [[0, 0.16, 0, 0.32], [0.26, 0.13, 0.08, 0.24], [-0.24, 0.13, -0.06, 0.25]].forEach((b, j) => mk(g, S(b[3], 8, 6), leaf[(n + j) % 2], [b[0], b[1], b[2]], null, [1, 0.75, 1]));
    for (let j = 0; j < 5; j++) { const a = j * 1.257 + n, r = j ? 0.24 : 0; mk(g, S(0.085, 6, 4), col, [Math.cos(a) * r, 0.36 + (j % 2) * 0.05, Math.sin(a) * r]); }
    mk(g, S(0.045, 5, 3), col === 0xffd23f ? 0xff9a5a : 0xffd23f, [0, 0.43, 0]);
  });
  // 3. even rows of trees set back from the paths, the two sides staggered
  let nT = 0;
  along(4.6, 3.7, (x, z, ry, side) => {
    const k = 1.25;
    // stagger: move the left side half a step along the path
    if (side < 0) { x += Math.sin(ry) * 2.3; z += Math.cos(ry) * 2.3; }
    if (dPath(x, z) < 3.2 || !free(x, z, 1.7) || spots.tree.some(t => Math.hypot(t.x - x, t.z - z) < 3.3)) return;
    if ((spots.pine || []).concat(spots.pine2 || []).some(t => Math.hypot(t.x - x, t.z - z) < 3.2)) return;
    tree(x, z, k, nT++ % 2 ? 0x4f9e3e : 0x5fae46, 0x80c95a);
  });
  return { flowers: flowers.length, trees: nT };
}

export function buildWorld(THREE, opt = {}) {
  const K = kit(THREE);
  const { mat, mk, S, B, Cy, Co, T, G, rng } = K;
  const scene = new THREE.Scene();
  const R = rng(7);
  // Places the pet cannot walk through: { x, z, r } circles in world units.
  const block = [];
  const bk = (x, z, r) => block.push({ x, z, r });

  // sky dome
  const skyGeo = new THREE.SphereGeometry(120, 32, 16);
  const col = [], top = new THREE.Color(0x6fb7ff), mid = new THREE.Color(0xbfe3ff), hor = new THREE.Color(0xfff1d6);
  const pos = skyGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) / 120; const c = new THREE.Color();
    if (y > 0.25) c.copy(mid).lerp(top, Math.min(1, (y - 0.25) / 0.6)); else c.copy(hor).lerp(mid, Math.max(0, (y + 0.05) / 0.3));
    col.push(c.r, c.g, c.b);
  }
  skyGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  // drawn first and behind everything, so the dome can follow the camera anywhere (the snow mountain is far away)
  const sky = new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  sky.name = 'sky'; sky.renderOrder = -1; scene.add(sky);
  scene.fog = new THREE.Fog(0xd9ecff, 28, 80);

  // lights
  scene.add(new THREE.HemisphereLight(0xcfe8ff, 0x6a9a4a, 1.1));
  const sun = new THREE.DirectionalLight(0xffe2b0, 2.6);
  sun.position.set(-8, 14, 9);
  sun.castShadow = true; sun.shadow.mapSize.set(opt.low ? 1024 : 2048, opt.low ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 50 });
  sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.02;
  scene.add(sun);
  scene.add(new THREE.AmbientLight(0xffffff, 0.25));

  // ground with vertex colour variation
  // Flat inside the walkable map (WORLD_BOUNDS plus a margin), rising into hills outside it.
  const gg = new THREE.PlaneGeometry(150, 150, opt.low ? 60 : 110, opt.low ? 60 : 110); gg.rotateX(-Math.PI / 2);
  const gp = gg.attributes.position, gc = [];
  for (let i = 0; i < gp.count; i++) {
    const x = gp.getX(i), z = gp.getZ(i), d = Math.hypot(x, z);
    const n = Math.sin(x * 0.7) * Math.cos(z * 0.6) + Math.sin(x * 0.23 + z * 0.31) * 1.5;
    const out = Math.max(Math.abs(x) - 30, z - 77, -16 - z, 0);
    if (out > 0) gp.setY(i, out * 0.14 * (1 + n * 0.3));
    const c = new THREE.Color(0x7cc451).lerp(new THREE.Color(0xb6e06a), 0.5 + n * 0.25);
    gc.push(c.r, c.g, c.b);
  }
  gg.setAttribute('color', new THREE.Float32BufferAttribute(gc, 3)); gg.computeVertexNormals();
  const ground = new THREE.Mesh(gg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  ground.receiveShadow = true; scene.add(ground);

  // stone plaza with golden ring
  mk(scene, Cy(2.9, 3.0, 0.1, 64), 0xcbbb9c, [0, 0.03, 0]);
  for (let ring = 0; ring < 3; ring++) {
    const rr = 1.0 + ring * 0.85, n = 8 + ring * 7;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + ring * 0.3, rad = 0.34 + R() * 0.1;
      const c = new THREE.Color(0xd8ccb4).offsetHSL(0, 0, (R() - 0.5) * 0.12).getHex();
      mk(scene, Cy(rad, rad * 1.05, 0.08, 7), c, [Math.cos(a) * rr, 0.1, Math.sin(a) * rr], [0, R() * 3, 0]);
    }
  }
  mk(scene, Cy(0.6, 0.62, 0.08, 7), 0xddd2bd, [0, 0.1, 0]);
  const glow = new THREE.MeshBasicMaterial({ color: 0xffcf5a, transparent: true, opacity: 0.85, fog: false });
  const glow2 = new THREE.MeshBasicMaterial({ color: 0xffe9a6, transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending });
  const ring1 = mk(scene, T(2.0, 0.035), glow, [0, 0.16, 0], [Math.PI / 2, 0, 0]); ring1.castShadow = false;
  mk(scene, T(2.0, 0.16), glow2, [0, 0.16, 0], [Math.PI / 2, 0, 0]).castShadow = false;
  mk(scene, T(1.35, 0.02), glow, [0, 0.16, 0], [Math.PI / 2, 0, 0]).castShadow = false;

  // cottage
  const house = G(scene, [-5.6, 0, -4.2], [0, 0.55, 0]);
  bk(-5.6, -4.2, 2.5); bk(-4.3, -3.4, 1.2); bk(-6.9, -5.0, 1.2); bk(-4.6, -5.6, 1.2); bk(-6.6, -2.8, 1.2);
  mk(house, B(4.4, 1.3, 3.4), 0xb4a898, [0, 0.65, 0]);
  for (let i = 0; i < 40; i++) {
    const side = R() < 0.6 ? 0 : 1;
    const sx = side ? 2.2 : (R() - 0.5) * 4.2, sz = side ? (R() - 0.5) * 3.2 : 1.7;
    mk(house, B(0.42 + R() * 0.25, 0.26 + R() * 0.12, 0.12), new THREE.Color(0xc9beae).offsetHSL(0, 0, (R() - 0.5) * 0.12).getHex(), [sx, 0.15 + R() * 1.0, sz], [0, side ? Math.PI / 2 : 0, 0]);
  }
  mk(house, B(4.2, 1.8, 3.2), 0xf4e4c6, [0, 2.2, 0]);
  [[-2.1, 1.6], [2.1, 1.6], [-2.1, -1.6], [2.1, -1.6], [0, 1.6]].forEach(p => mk(house, B(0.18, 1.85, 0.18), 0x7a5233, [p[0], 2.2, p[1]]));
  mk(house, B(4.4, 0.18, 0.2), 0x7a5233, [0, 1.38, 1.62]); mk(house, B(4.4, 0.18, 0.2), 0x7a5233, [0, 3.08, 1.62]);
  const roofShape = new THREE.Shape(); roofShape.moveTo(-2.65, 0); roofShape.lineTo(0, 1.9); roofShape.lineTo(2.65, 0); roofShape.lineTo(-2.65, 0);
  const roofG = new THREE.ExtrudeGeometry(roofShape, { depth: 3.9, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 2 });
  roofG.translate(0, 0, -1.95);
  mk(house, roofG, 0x4d6688, [0, 3.1, 0]);
  mk(house, B(4.25, 0.1, 0.12), 0x7a5233, [0, 3.12, 1.96]);
  // door
  mk(house, B(1.0, 1.45, 0.1), 0x8a5a36, [0.6, 0.72, 1.72]);
  mk(house, Cy(0.5, 0.5, 0.1, 24), 0x8a5a36, [0.6, 1.45, 1.72], [Math.PI / 2, 0, 0], [1, 1, 1]);
  mk(house, B(0.08, 0.08, 0.1), 0xf2c14e, [0.92, 0.8, 1.79]);
  // windows glowing
  const winM = new THREE.MeshStandardMaterial({ color: 0xffd28a, emissive: 0xffb54a, emissiveIntensity: 1.4 });
  [[-1.1, 2.2], [1.3, 2.2]].forEach(p => { mk(house, B(0.95, 0.85, 0.08), winM, [p[0], p[1], 1.63]); mk(house, B(1.1, 0.1, 0.14), 0x7a5233, [p[0], p[1] - 0.48, 1.66]); mk(house, B(0.07, 0.85, 0.1), 0x7a5233, [p[0], p[1], 1.66]); });
  mk(house, B(0.08, 1.0, 0.95), winM, [2.13, 0.8, 0.3]);
  // lantern
  mk(house, B(0.1, 0.1, 0.5), 0x3a2a1a, [-0.25, 1.85, 1.95]);
  mk(house, B(0.3, 0.42, 0.3), new THREE.MeshStandardMaterial({ color: 0xffe0a0, emissive: 0xffa830, emissiveIntensity: 2 }), [-0.25, 1.55, 2.15]);
  const lamp = new THREE.PointLight(0xffb24a, 6, 6, 1.6); lamp.position.set(-0.25, 1.5, 2.4); house.add(lamp);
  // paw plaque on gable
  mk(house, Cy(0.42, 0.42, 0.08, 32), 0xe9dcc4, [0, 4.0, 2.0], [Math.PI / 2, 0, 0]);
  mk(house, S(0.13), 0x6d8fd6, [0, 3.92, 2.06], null, [1.2, 1, 0.35]);
  [[-0.17, 4.12], [-0.06, 4.2], [0.06, 4.2], [0.17, 4.12]].forEach(p => mk(house, S(0.055), 0x6d8fd6, [p[0], p[1], 2.06], null, [1, 1, 0.4]));
  // chimney
  mk(house, B(0.6, 1.4, 0.6), 0xa89c8c, [-1.3, 4.3, -0.6]);
  // flower boxes
  [-1.1, 1.3].forEach(x => { mk(house, B(1.0, 0.2, 0.25), 0x8a5a36, [x, 1.65, 1.78]); for (let i = 0; i < 5; i++) mk(house, S(0.09, 10, 8), [0xff7eb6, 0xffd23f, 0xffffff, 0xb08cff][i % 4], [x - 0.4 + i * 0.2, 1.82, 1.8]); });

  // fence on right
  function fence(x1, z1, x2, z2, n) {
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t;
      mk(scene, B(0.2, 1.1, 0.2), 0x9a6a3e, [x, 0.55, z]);
      if (i < n) for (let j = 0; j < 3; j++) { const u = (i + j / 3) / n; bk(x1 + (x2 - x1) * u, z1 + (z2 - z1) * u, 0.35); }
      mk(scene, Co(0.15, 0.18, 4), 0x9a6a3e, [x, 1.19, z], [0, Math.PI / 4, 0]);
    }
    const len = Math.hypot(x2 - x1, z2 - z1), ang = -Math.atan2(z2 - z1, x2 - x1);
    [0.45, 0.85].forEach(h => mk(scene, B(len, 0.12, 0.08), 0xb07c47, [(x1 + x2) / 2, h, (z1 + z2) / 2 + 0.06], [0, ang, 0]));
  }
  fence(3.4, 1.2, 7.4, -0.6, 4); fence(-7.6, 0.4, -3.8, 1.8, 3);

  // hay bed + banner
  const bed = G(scene, [3.6, 0, -2.2], [0, -0.3, 0]);
  bk(3.0, -2.4, 0.95); bk(4.2, -2.0, 0.95);
  mk(bed, B(2.4, 0.55, 1.5), 0x8a5a36, [0, 0.28, 0]);
  mk(bed, B(2.4, 1.1, 0.14), 0x8a5a36, [0, 0.55, -0.7]);
  for (let i = 0; i < 18; i++) mk(bed, S(0.28 + R() * 0.12, 14, 10), new THREE.Color(0xf2cf6a).offsetHSL(0, 0, (R() - 0.5) * 0.1).getHex(), [(R() - 0.5) * 2.0, 0.62 + R() * 0.12, (R() - 0.5) * 1.1], null, [1.3, 0.55, 1]);
  mk(bed, Cy(0.07, 0.07, 3.2, 10), 0x7a5233, [-0.9, 1.6, -0.8]);
  mk(bed, B(1.3, 0.08, 0.08), 0x7a5233, [-0.45, 3.05, -0.8]);
  const banner = mk(bed, B(1.1, 1.4, 0.04), 0x6b49c9, [-0.4, 2.3, -0.8]);
  mk(bed, B(1.14, 0.1, 0.06), 0xf2c14e, [-0.4, 3.0, -0.79]);
  mk(bed, Co(0.55, 0.45, 3), 0x6b49c9, [-0.4, 1.4, -0.8], [0, 0, Math.PI], [1, 1, 0.07]);
  mk(bed, S(0.2, 16, 12), 0xffffff, [-0.4, 2.15, -0.76], null, [1.2, 1, 0.2]);
  [[-0.62, 2.42], [-0.48, 2.52], [-0.32, 2.52], [-0.18, 2.42]].forEach(p => mk(bed, S(0.075, 10, 8), 0xffffff, [p[0], p[1], -0.76], null, [1, 1, 0.3]));

  // water wheel
  const ww = G(scene, [6.0, 2.1, -5.8], [0, -0.6, 0]);
  bk(6.0, -5.8, 1.3); bk(5.6, -5.2, 0.6); bk(6.6, -6.6, 1.2); bk(5.4, -5.0, 1.0);
  const wood = 0x8f6238;
  [-0.35, 0.35].forEach(z => mk(ww, T(1.9, 0.09), wood, [0, 0, z]));
  for (let i = 0; i < 8; i++) mk(ww, B(0.12, 3.8, 0.12), wood, [0, 0, -0.35], [0, 0, (i / 8) * Math.PI]);
  for (let i = 0; i < 8; i++) mk(ww, B(0.12, 3.8, 0.12), wood, [0, 0, 0.35], [0, 0, (i / 8) * Math.PI]);
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; mk(ww, B(0.55, 0.08, 0.85), 0xa87445, [Math.cos(a) * 1.9, Math.sin(a) * 1.9, 0], [0, 0, a]); }
  mk(ww, Cy(0.2, 0.2, 1.2, 16), 0x5a3d24, [0, 0, 0], [Math.PI / 2, 0, 0]);
  mk(scene, B(0.3, 2.4, 0.3), 0x6e4a2c, [5.6, 1.2, -5.2]);
  // stream
  const water = new THREE.MeshStandardMaterial({ color: 0x5fc2ef, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.9 });
  const st = mk(scene, new THREE.PlaneGeometry(3.2, 26), water, [6.5, 0.06, -10], [-Math.PI / 2, 0, 0.55]); st.castShadow = false;
  st.updateMatrixWorld();
  for (let y = -13; y <= 13; y += 1.2) { const v = st.localToWorld(new THREE.Vector3(0, y, 0)); bk(v.x, v.z, 1.7); }

  // cliffs + waterfall
  const rockM = 0xa9b09c;
  [[-14, -22, 7, 9], [-6, -26, 8, 11], [3.6, -24, 6, 12], [12, -22, 7, 10], [20, -26, 8, 13], [-22, -18, 7, 8]].forEach(c => {
    const g = G(scene, [c[0], 0, c[1]]);
    mk(g, new THREE.DodecahedronGeometry(c[2], 1), rockM, [0, c[3] * 0.45, 0], [R(), R(), 0], [1, c[3] / c[2] * 0.9, 0.8]);
    mk(g, new THREE.DodecahedronGeometry(c[2] * 0.9, 1), 0x6fae52, [0, c[3] * 0.95, 0], null, [1.05, 0.35, 0.85]);
    for (let i = 0; i < 5; i++) mk(g, S(1.6 + R(), 12, 10), 0x5e9e48, [(R() - 0.5) * c[2] * 1.4, c[3] * 1.05 + R(), (R() - 0.5) * 2]);
  });
  const fallG = new THREE.PlaneGeometry(2.2, 11, 10, 12);
  const fc = []; const fp = fallG.attributes.position;
  for (let i = 0; i < fp.count; i++) { const y = (fp.getY(i) + 5.5) / 11, col = Math.round((fp.getX(i) + 1.1) / 0.22); const c = new THREE.Color(0xffffff).lerp(new THREE.Color(0x6cc6f5), (col % 3 === 1 ? 0.55 : 0.15) + (1 - y) * 0.1); fc.push(c.r, c.g, c.b); }
  fallG.setAttribute('color', new THREE.Float32BufferAttribute(fc, 3));
  const fall = new THREE.Mesh(fallG, new THREE.MeshBasicMaterial({ vertexColors: true }));
  fall.position.set(3.6, 5.4, -19.4); fall.rotation.y = 0; scene.add(fall);
  [[2.0, 10.6, -19.2, 1.7], [5.2, 10.6, -19.2, 1.7], [3.6, 11.4, -19.4, 1.9]].forEach(b => mk(scene, S(b[3], 18, 14), 0x5e9e48, [b[0], b[1], b[2]]));
  [[1.95, 5.2, -19.1], [5.25, 5.2, -19.1]].forEach(b => mk(scene, new THREE.DodecahedronGeometry(1.3, 1), rockM, [b[0], b[1], b[2]], [0.3, 0.6, 0], [0.8, 4.2, 0.9]));
  mk(scene, S(1.0, 16, 12), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }), [3.6, 10.2, -19.0], null, [1.3, 0.5, 0.5]);
  for (let i = 0; i < 7; i++) mk(scene, S(0.9 + R() * 0.5, 14, 10), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, roughness: 1 }), [2.5 + R() * 2.2, 0.4, -18.2 + R()]).castShadow = false;
  const pond = mk(scene, Cy(3.4, 3.4, 0.05, 40), water, [4.2, 0.05, -16.5], null, [1.4, 1, 0.8]); pond.castShadow = false;

  // trees
  // Trees and mushrooms go in their own groups so a Meshy model can replace them (see PROP_MODELS in models.js);
  // spots keeps where each one stands, how big it is and which way it turns.
  const flora = { tree: G(scene), mushroom: G(scene) };
  const spots = { tree: [], mushroom: [] };
  // Other scenery works the same way: slot(kind) is the group its built-in shape goes in, place() records the spot.
  const slot = kind => { if (!flora[kind]) { flora[kind] = G(scene); spots[kind] = []; } return flora[kind]; };
  const place = (kind, g, k = 1, ry = g.rotation.y) => { slot(kind); spots[kind].push({ x: g.position.x, z: g.position.z, k, ry, dark: false, g }); return g; };
  K.slot = slot; K.place = place;
  function tree(x, z, k, c1 = 0x5fae46, c2 = 0x80c95a) {
    if (nearGate(x, z, 3.2 + 1.2 * k)) return;
    const t = G(flora.tree, [x, 0, z], [0, R() * 6, 0], k);
    spots.tree.push({ x, z, k, ry: t.rotation.y, dark: c1 === 0x4f9e3e, g: t });
    bk(x, z, 0.5 * k);
    mk(t, Cy(0.22, 0.34, 2.2, 10), 0x7a5536, [0, 1.1, 0]);
    const blobs = [[0, 2.7, 0, 1.3], [0.9, 2.4, 0.2, 0.95], [-0.9, 2.5, -0.1, 1.0], [0.2, 3.5, 0.1, 0.95], [-0.3, 2.6, 0.8, 0.85], [0.4, 2.5, -0.8, 0.9]];
    blobs.forEach((b, i) => mk(t, S(b[3], 18, 14), i % 2 ? c2 : c1, [b[0], b[1], b[2]]));
  }
  tree(-9.8, -3, 1.4); tree(-13.2, -3.6, 1.2, 0x4f9e3e, 0x6fbf4f); tree(-3.5, -9, 1.3); tree(-1.8, -12, 1.5, 0x4f9e3e, 0x75c255);
  tree(10.5, -1, 1.3); tree(13, -8, 1.6, 0x4f9e3e, 0x6fbf4f); tree(-15, -9, 1.6); tree(9.5, -12, 1.2); tree(-8, -13, 1.4, 0x4f9e3e, 0x75c255);
  tree(8.6, 9.2, 1.4); // moved off the farm field
  // pines
  [[-12, -15], [16, -14], [-17, -4], [-4, -17]].forEach((p, i) => { bk(p[0], p[1], 0.6); const kind = i % 2 ? 'pine2' : 'pine', g = place(kind, G(slot(kind), [p[0], 0, p[1]], null, 1.5), 1.5, i * 1.7); mk(g, Cy(0.2, 0.25, 1.2, 8), 0x6a4a2c, [0, 0.6, 0]); [0, 1, 2].forEach(i => mk(g, Co(1.5 - i * 0.35, 1.8, 10), 0x3f8a46, [0, 1.6 + i * 1.0, 0])); });

  // bushes & flowers
  let nBush = 0;
  function bush(x, z, k) { if (nearGate(x, z, 2.8)) return; bk(x, z, 0.85 * k); const kind = nBush++ % 3 === 2 ? 'bush2' : 'bush', g = place(kind, G(slot(kind), [x, 0, z], null, k), k, (x * 5.1 + z * 2.3) % (Math.PI * 2)); [[0, 0.5, 0, 0.7], [0.6, 0.4, 0.1, 0.55], [-0.6, 0.4, 0, 0.55], [0.2, 0.8, -0.2, 0.5]].forEach(b => mk(g, S(b[3], 16, 12), 0x5aa843, [b[0], b[1], b[2]])); for (let i = 0; i < 6; i++) mk(g, S(0.09, 8, 6), [0xff7eb6, 0xffffff, 0xffd23f, 0xb08cff][i % 4], [(R() - 0.5) * 1.4, 0.6 + R() * 0.5, 0.45 + R() * 0.2]); }
  bush(-3.8, 2.4, 1.0); bush(3.3, 2.8, 0.9); bush(-6.5, 3.6, 1.3); bush(6.2, 3.2, 1.2); bush(-2.6, -2.6, 0.7); bush(2.9, -3.6, 0.8);
  for (let i = 0; i < (opt.low ? 60 : 140); i++) {
    const a = R() * Math.PI * 2, d = 3.3 + R() * 7.5, x = Math.cos(a) * d, z = Math.sin(a) * d * 0.8 + 1;
    if (x < -3 && z < -1.5 && x > -9) continue;
    const c = [0xff7eb6, 0xffffff, 0xffd23f, 0xb08cff, 0xff9a5a][i % 5];
    mk(scene, Cy(0.015, 0.015, 0.3, 4), 0x3f8a3a, [x, 0.15, z]);
    mk(scene, S(0.08, 8, 6), c, [x, 0.32, z]);
  }
  for (let i = 0; i < (opt.low ? 90 : 260); i++) { const x = (R() - 0.5) * 26, z = (R() - 0.5) * 16; if (Math.hypot(x, z) < 3.1) continue; mk(scene, Co(0.05, 0.28, 3), 0x6fb84a, [x, 0.14, z], [0, R() * 3, (R() - 0.5) * 0.4]).castShadow = false; }
  // rocks
  [[-3.2, 0.2, 0.5], [3.1, -0.8, 0.4], [-1.2, -3.6, 0.35]].forEach(p => bk(p[0], p[1], p[2] * 1.1));
  [[-3.2, 0.2, 0.5], [3.1, -0.8, 0.4], [-1.2, -3.6, 0.35]].forEach((p, i) => { const g = place('rock', G(slot('rock'), [p[0], 0, p[1]]), p[2] / 0.5, i * 2.1); mk(g, new THREE.DodecahedronGeometry(p[2], 0), 0xb8b2a8, [0, p[2] * 0.4, 0], [R(), R(), R()], [1.2, 0.6, 1]); });
  // clouds
  [[-18, 22, -50, 3], [6, 26, -60, 4], [28, 21, -55, 3.2], [-34, 18, -45, 2.8]].forEach(c => { const g = G(scene, [c[0], c[1], c[2]], null, c[3]); [[0, 0, 0, 1.2], [1.3, -0.2, 0, 0.9], [-1.3, -0.25, 0, 0.9], [0.5, 0.5, 0, 0.8]].forEach(b => { const m = mk(g, S(b[3], 16, 12), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }), [b[0], b[1], b[2]]); m.castShadow = false; }); });
  // distant hills
  [[-30, -45, 14], [-5, -50, 18], [25, -48, 15], [45, -40, 12]].forEach(h => mk(scene, S(h[2], 24, 12), 0x8fbf8a, [h[0], -h[2] * 0.45, h[1]], null, [1.6, 1, 1]).castShadow = false);

  function shroom(x, z, k) {
    const g = G(flora.mushroom, [x, 0, z], null, k);
    spots.mushroom.push({ x, z, k, ry: (x * 7.3 + z * 3.1) % (Math.PI * 2), dark: false });
    mk(g, Cy(0.09, 0.12, 0.35, 6), 0xfff4e0, [0, 0.17, 0]); mk(g, new THREE.SphereGeometry(0.28, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0xe0453a, [0, 0.33, 0]);
    [[0.12, 0.4], [-0.1, 0.42]].forEach(d => mk(g, S(0.04, 6, 4), 0xffffff, [d[0], d[1] + 0.02 / k, 0.15]));
  }
  buildRegions(THREE, scene, K, R, opt, bk, tree, bush, shroom);
  const park = buildPark(THREE, scene, K, bk, tree, bush);
  park.south = buildSouth(THREE, scene, K, bk, tree, bush);
  // extra scenery (Meshy models only)
  for (const [kind, x, z, ry, k, r] of DECOR) { K.place(kind, G(K.slot(kind), [x, 0, z], [0, ry, 0], k), k, ry); if (r) bk(x, z, r * k); }
  const gates = buildGates(THREE, scene, bk);
  tidyPaths(K, scene, spots, block, bk, tree, park.south);
  // low clumps of grass over the open meadows (off the paths, the farm, the water and the rides)
  const RG = rng(41);
  for (let i = 0, n = 0; i < 600 && n < 80; i++) {
    const x = -25 + RG() * 50, z = -9 + RG() * 81, k = 0.8 + RG() * 0.7, ry = RG() * 6.28;
    if (nearGate(x, z, 3.2) || Math.hypot(x, z) < 6 || Math.hypot(x - PARK.x, z - PARK.z) < 5.5 || (x > 12.5 && x < 24 && z > 1 && z < 12.8) || inPool(x, z, 2.5) || inBumper(x, z, 0.6)) continue;
    if (((x - POND.x) / (POND.rx + 1)) ** 2 + ((z - POND.z) / (POND.rz + 1)) ** 2 < 1) continue;
    if (PATH_PTS.some(p => Math.abs(p[0] - x) < 1.3 && Math.abs(p[1] - z) < 1.3) || block.some(b => Math.hypot(b.x - x, b.z - z) < b.r + 0.4)) continue;
    n++; K.place('grass', G(K.slot('grass'), [x, 0, z], [0, ry, 0], k), k, ry);
  }

  const camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.1, 300);
  camera.position.set(0.2, 4.4, 13.2);
  camera.lookAt(1.9, 1.9, -1);
  return { scene, camera, sun, ww, fall, lamp, block, bounds: WORLD_BOUNDS, park, flora, spots, gates };
}

export function portrait(THREE, v) {
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8899aa, 1.5));
  const d = new THREE.DirectionalLight(0xfff2dd, 2.4); d.position.set(-3, 5, 6); scene.add(d);
  scene.add(new THREE.AmbientLight(0xffffff, 0.3));
  const p = buildPet(THREE, v); scene.add(p);
  p.rotation.y = -0.35;
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  cam.position.set(0, 2.2, 9.2); cam.lookAt(0, 1.55, 0);
  return { scene, camera: cam };
}

export function iconScene(THREE, kind) {
  const { mk, S, B, Cy, Co, T, G } = kit(THREE);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x99887a, 1.5));
  const d = new THREE.DirectionalLight(0xfff2dd, 2.4); d.position.set(-3, 6, 6); scene.add(d);
  const g = G(scene);
  if (kind === 'feed') {
    mk(g, Cy(1.1, 0.75, 0.7, 40), 0xe58a2e, [0, 0.35, 0]);
    mk(g, T(1.08, 0.09), 0xf3a64a, [0, 0.7, 0], [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 22; i++) { const a = i * 2.4, r = 0.25 + (i % 5) * 0.17; mk(g, S(0.18, 10, 8), [0x8a4f24, 0xa8632e, 0x6f3e1c][i % 3], [Math.cos(a) * r, 0.78 + (i % 3) * 0.06, Math.sin(a) * r]); }
    mk(g, S(0.18, 12, 10), 0xffffff, [0, 0.36, 1.0], null, [1.1, 1, 0.3]);
  } else if (kind === 'play') {
    const b = G(g, [0, 1, 0], [0.4, 0.5, 0.3]);
    const cols = [0xff5a5f, 0xffffff, 0x3d8bfd, 0xffffff, 0xffd23f, 0xffffff];
    cols.forEach((c, i) => mk(b, new THREE.SphereGeometry(1, 24, 16, (i / 6) * Math.PI * 2, Math.PI / 3), c));
  } else if (kind === 'bath') {
    mk(g, Cy(1.25, 1.0, 0.8, 40), 0x8fd3ff, [0, 0.4, 0]);
    mk(g, T(1.22, 0.1), 0xbfe8ff, [0, 0.8, 0], [Math.PI / 2, 0, 0]);
    [[0, 1.0, 0, 0.5], [0.55, 0.95, 0.2, 0.4], [-0.55, 0.95, 0.1, 0.42], [0.2, 1.35, -0.1, 0.38], [-0.3, 1.3, 0.3, 0.3], [0.6, 1.5, 0.4, 0.2]].forEach(b => mk(g, S(b[3], 20, 14), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 }), [b[0], b[1], b[2]]));
  } else if (kind === 'train') {
    const gb = G(g, [0, 1, 0], [0.2, 0.3, 0.15]);
    mk(gb, Cy(0.12, 0.12, 2.6, 16), 0x9aa4b5, [0, 0, 0], [0, 0, Math.PI / 2]);
    [-1, 1].forEach(s => { mk(gb, Cy(0.55, 0.55, 0.32, 32), 0x3f5bd8, [s * 0.95, 0, 0], [0, 0, Math.PI / 2]); mk(gb, Cy(0.42, 0.42, 0.26, 32), 0x5b78f0, [s * 0.68, 0, 0], [0, 0, Math.PI / 2]); });
  } else if (kind === 'sleep') {
    mk(g, S(1.2, 32, 16), 0xb9a6ff, [0, 0.6, 0], null, [1.2, 0.45, 0.85]);
    mk(g, S(0.6, 20, 12), 0xd6caff, [-0.7, 0.85, 0.2], null, [1, 0.4, 0.8]);
    const z = new THREE.MeshStandardMaterial({ color: 0x5b4bd8, roughness: 0.5 });
    [[0.5, 1.45, 0.22], [0.95, 1.95, 0.16]].forEach(p => { const zz = G(g, [p[0], p[1], 0.3], null, p[2] * 4); mk(zz, B(0.5, 0.1, 0.1), z, [0, 0.22, 0]); mk(zz, B(0.5, 0.1, 0.1), z, [0, -0.22, 0]); mk(zz, B(0.6, 0.1, 0.1), z, [0, 0, 0], [0, 0, 0.75]); });
  } else if (kind === 'evolve') {
    mk(g, new THREE.OctahedronGeometry(0.8, 0), new THREE.MeshStandardMaterial({ color: 0xffc93d, emissive: 0xffa000, emissiveIntensity: 0.5, roughness: 0.25, metalness: 0.3 }), [0.35, 1.0, 0], null, [0.8, 1.2, 0.8]);
    mk(g, new THREE.OctahedronGeometry(0.5, 0), new THREE.MeshStandardMaterial({ color: 0x9aa4b5, roughness: 0.4 }), [-1.0, 0.7, 0], null, [0.8, 1.2, 0.8]);
    mk(g, Co(0.25, 0.4, 3), 0xff8a2e, [-0.35, 0.8, 0.3], [0, 0, -Math.PI / 2]);
    mk(g, B(0.4, 0.14, 0.14), 0xff8a2e, [-0.62, 0.8, 0.3]);
  } else if (kind === 'breed') {
    mk(g, S(0.6, 24, 16), 0xfff3e6, [-0.45, 0.7, 0], [0, 0, 0.2], [0.85, 1.15, 0.85]);
    mk(g, S(0.6, 24, 16), 0xffd9e6, [0.45, 0.7, -0.1], [0, 0, -0.2], [0.85, 1.15, 0.85]);
    [[-0.5, 0.9, 0.5, 0x8fd3ff], [0.4, 0.55, 0.45, 0xff9fc2], [-0.3, 0.45, 0.5, 0xffd23f]].forEach(p => mk(g, S(0.09, 10, 8), p[3], [p[0], p[1], p[2]]));
    const h = G(g, [0, 1.55, 0.3], null, 0.5);
    mk(h, S(0.5), 0xff4f7b, [-0.3, 0.1, 0]); mk(h, S(0.5), 0xff4f7b, [0.3, 0.1, 0]); mk(h, Co(0.62, 0.9, 24), 0xff4f7b, [0, -0.45, 0], [Math.PI, 0, 0]);
  } else if (kind === 'battle') {
    [-1, 1].forEach(s => {
      const sw = G(g, [0, 0.95, 0], [0, 0, s * 0.78]);
      mk(sw, B(0.24, 1.9, 0.07), new THREE.MeshStandardMaterial({ color: 0xdfe6f2, metalness: 0.7, roughness: 0.25 }), [0, 0.35, 0]);
      mk(sw, Co(0.17, 0.3, 4), new THREE.MeshStandardMaterial({ color: 0xdfe6f2, metalness: 0.7, roughness: 0.25 }), [0, 1.43, 0], [0, Math.PI / 4, 0], [1, 1, 0.4]);
      mk(sw, B(0.75, 0.14, 0.16), 0xf2c14e, [0, -0.62, 0]);
      mk(sw, Cy(0.08, 0.08, 0.55, 12), 0x6b3d1f, [0, -0.95, 0]);
      mk(sw, S(0.11, 12, 10), 0xf2c14e, [0, -1.25, 0]);
    });
  }
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  cam.position.set(0, 3.0, 6.2); cam.lookAt(0, 0.85, 0);
  return { scene, camera: cam };
}

export function farmScene(THREE) {
  const { mk, S, B, Cy, Co, G, rng } = kit(THREE);
  const R = rng(3);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x8fcf5f);
  scene.add(new THREE.HemisphereLight(0xdff0ff, 0x6a9a4a, 1.2));
  const sun = new THREE.DirectionalLight(0xffe2b0, 2.4); sun.position.set(-6, 12, 6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12 }); scene.add(sun);
  const gnd = mk(scene, B(30, 0.2, 30), 0x8fcf5f, [0, -0.1, 0]); gnd.castShadow = false;
  // path
  mk(scene, B(1.3, 0.05, 14), 0xd8c49a, [0, 0.02, 0]); mk(scene, B(14, 0.05, 1.3), 0xd8c49a, [0, 0.02, 0.5]);
  // plots
  const crops = [0xffd23f, 0x6fbf4f, 0xff6b4a, 0x9a6cf0];
  [[-3.6, -3.2], [3.6, -3.2], [-3.6, 4.0], [3.2, 4.2]].forEach((p, k) => {
    mk(scene, B(4.6, 0.3, 4.2), 0x8a5a36, [p[0], 0.15, p[1]]);
    mk(scene, B(4.2, 0.32, 3.8), 0x6b4226, [p[0], 0.17, p[1]]);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const x = p[0] - 1.5 + i, z = p[1] - 1.4 + j * 0.95;
      mk(scene, Co(0.18, 0.6, 6), 0x4f9e3e, [x, 0.6, z]);
      mk(scene, S(0.17, 10, 8), crops[k], [x, 0.85, z]);
    }
  });
  // pond
  const pond = mk(scene, Cy(1.9, 1.9, 0.06, 40), new THREE.MeshStandardMaterial({ color: 0x4fb8f0, roughness: 0.2 }), [-0.2, 0.04, 0.4], null, [1.4, 1, 1]); pond.castShadow = false;
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; mk(scene, S(0.26, 10, 8), 0xbab3a8, [-0.2 + Math.cos(a) * 2.7, 0.08, 0.4 + Math.sin(a) * 1.95], null, [1, 0.5, 1]); }
  // barn
  const barn = G(scene, [5.0, 0, -6.5], [0, -0.3, 0]);
  mk(barn, B(4, 2.4, 3), 0xc85a3c, [0, 1.2, 0]);
  const sh = new THREE.Shape(); sh.moveTo(-2.3, 0); sh.lineTo(0, 1.6); sh.lineTo(2.3, 0); sh.lineTo(-2.3, 0);
  const rg = new THREE.ExtrudeGeometry(sh, { depth: 3.4, bevelEnabled: false }); rg.translate(0, 0, -1.7);
  mk(barn, rg, 0x7a4a2e, [0, 2.4, 0]);
  mk(barn, B(1.2, 1.5, 0.1), 0xf3e2c3, [0, 0.75, 1.52]);
  // coop
  const coop = G(scene, [6.0, 0, 2.2], [0, -0.5, 0]);
  mk(coop, B(2.2, 1.4, 1.8), 0x6b8fd6, [0, 0.7, 0]); mk(coop, Co(1.8, 1.0, 4), 0xe8615a, [0, 1.9, 0], [0, Math.PI / 4, 0]);
  // fences
  for (let i = -7; i <= 7; i += 1.4) { mk(scene, B(0.15, 0.7, 0.15), 0xb07c47, [i, 0.35, 7.4]); mk(scene, B(0.15, 0.7, 0.15), 0xb07c47, [-7.4, 0.35, i]); }
  mk(scene, B(14.8, 0.1, 0.08), 0xb07c47, [0, 0.5, 7.4]); mk(scene, B(0.08, 0.1, 14.8), 0xb07c47, [-7.4, 0.5, 0]);
  // trees
  [[-6.5, -6.5], [-7.5, -2], [7.5, -1.5], [-2, -8], [8, 6]].forEach(p => { const t = G(scene, [p[0], 0, p[1]]); mk(t, Cy(0.18, 0.25, 1.4, 8), 0x7a5536, [0, 0.7, 0]); [[0, 1.9, 0, 1.0], [0.6, 1.6, 0.2, 0.7], [-0.6, 1.7, 0, 0.75]].forEach((b, i) => mk(t, S(b[3], 14, 10), i % 2 ? 0x80c95a : 0x5fae46, [b[0], b[1], b[2]])); });
  for (let i = 0; i < 40; i++) mk(scene, S(0.08, 8, 6), [0xff7eb6, 0xffffff, 0xffd23f][i % 3], [(R() - 0.5) * 14, 0.1, (R() - 0.5) * 14]);
  const cam = new THREE.PerspectiveCamera(30, 980 / 560, 0.1, 100);
  cam.position.set(9, 13, 15); cam.lookAt(0.5, 0, 0);
  return { scene, camera: cam };
}

// A chunky cartoon fish, nose toward +x, about 2*k long.
export function fishMesh(THREE, body, belly, k = 1) {
  const { mk, S, Co, G } = kit(THREE);
  const f = G(null);
  mk(f, S(0.62, 24, 18), body, [0, 0, 0], null, [1.25, 0.82, 0.55]);
  mk(f, S(0.5, 20, 14), belly, [0.08, -0.16, 0], null, [1.05, 0.55, 0.5]);
  mk(f, Co(0.5, 0.62, 4), body, [-0.98, 0, 0], [0, 0, Math.PI / 2], [1, 1, 0.3]);
  mk(f, Co(0.24, 0.42, 4), body, [-0.05, 0.52, 0], [0, 0, -0.5], [1, 1, 0.25]);
  [-1, 1].forEach(s => { mk(f, S(0.13, 12, 10), 0xffffff, [0.48, 0.12, s * 0.26]); mk(f, S(0.075, 10, 8), 0x1d1d2b, [0.54, 0.13, s * 0.31]); });
  f.scale.setScalar(k);
  return f;
}

// Small 3D item icons (shop, inventory, farm crops)
export function itemScene(THREE, kind) {
  const { mk, S, B, Cy, Co, T, G } = kit(THREE);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x99887a, 1.5));
  const d = new THREE.DirectionalLight(0xfff2dd, 2.4); d.position.set(-3, 6, 6); scene.add(d);
  const g = G(scene);
  const shiny = (c, e = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.35, emissive: c, emissiveIntensity: e });
  if (kind === 'carrot') {
    const c = G(g, [0, 1, 0], [0, 0, -0.6]);
    mk(c, Co(0.42, 1.9, 20), 0xff8a2e, [0, -0.2, 0], [Math.PI, 0, 0]);
    for (let i = 0; i < 5; i++) mk(c, Co(0.12, 0.8, 8), 0x5cc46b, [Math.sin(i) * 0.12, 1.05, Math.cos(i) * 0.12], [Math.sin(i * 1.3) * 0.5, 0, Math.cos(i * 1.7) * 0.5]);
  } else if (kind === 'berry') {
    [[-0.45, 0.7, 0.1], [0.45, 0.72, 0], [0, 0.75, 0.45], [0, 1.25, 0.05]].forEach(p => { mk(g, S(0.42, 24, 16), shiny(0xd83a5c, 0.05), p); mk(g, S(0.08, 8, 6), 0xffffff, [p[0] - 0.12, p[1] + 0.18, p[2] + 0.32]); });
    mk(g, Co(0.32, 0.3, 6), 0x4f9e3e, [0, 1.7, 0.05]);
  } else if (kind === 'pumpkin') {
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; mk(g, S(0.55, 20, 14), 0xff9a2e, [Math.cos(a) * 0.42, 0.75, Math.sin(a) * 0.42], null, [0.7, 1, 0.7]); }
    mk(g, Cy(0.09, 0.12, 0.45, 8), 0x6b8f2e, [0, 1.45, 0], [0, 0, 0.3]);
    mk(g, S(0.25, 10, 8), 0x5cc46b, [0.3, 1.45, 0], null, [1.4, 0.3, 0.9]);
  } else if (kind === 'kibble') {
    mk(g, Cy(1.0, 0.7, 0.6, 40), 0x5d9bff, [0, 0.3, 0]);
    mk(g, T(0.98, 0.08), 0x8fbaff, [0, 0.6, 0], [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 20; i++) { const a = i * 2.4, r = 0.2 + (i % 5) * 0.15; mk(g, S(0.16, 10, 8), [0x8a4f24, 0xa8632e, 0x6f3e1c][i % 3], [Math.cos(a) * r, 0.68 + (i % 3) * 0.05, Math.sin(a) * r]); }
  } else if (kind === 'cake') {
    mk(g, Cy(0.95, 0.95, 0.75, 40), 0xfff0dc, [0, 0.38, 0]);
    mk(g, Cy(0.98, 0.98, 0.18, 40), 0xff8fb8, [0, 0.8, 0]);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; mk(g, S(0.14, 12, 10), 0xffffff, [Math.cos(a) * 0.75, 0.95, Math.sin(a) * 0.75]); }
    mk(g, S(0.22, 16, 12), shiny(0xe8203c, 0.05), [0, 1.08, 0]);
  } else if (kind === 'soap') {
    mk(g, B(1.5, 0.6, 1.0), 0x9fe0ff, [0, 0.4, 0], [0, 0.4, 0]);
    [[0.3, 1.0, 0.2, 0.35], [-0.35, 1.05, 0.3, 0.28], [0.05, 1.45, 0, 0.22], [0.55, 1.35, -0.2, 0.18]].forEach(b => mk(g, S(b[3], 18, 12), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2, transparent: true, opacity: 0.85 }), [b[0], b[1], b[2]]));
  } else if (kind === 'potion') {
    mk(g, S(0.75, 28, 20), new THREE.MeshStandardMaterial({ color: 0x8fe8ff, roughness: 0.1, transparent: true, opacity: 0.55 }), [0, 0.8, 0]);
    mk(g, S(0.62, 28, 20), shiny(0xffd23f, 0.3), [0, 0.72, 0], null, [1, 0.8, 1]);
    mk(g, Cy(0.25, 0.3, 0.5, 20), new THREE.MeshStandardMaterial({ color: 0x8fe8ff, roughness: 0.1, transparent: true, opacity: 0.6 }), [0, 1.6, 0]);
    mk(g, Cy(0.28, 0.24, 0.25, 16), 0x9a6a3e, [0, 1.9, 0]);
  } else if (kind === 'egg') {
    mk(g, S(0.8, 32, 24), 0xfff6e8, [0, 0.95, 0], null, [0.85, 1.12, 0.85]);
    [[0.3, 1.2, 0.6, 0xff9fc2], [-0.4, 0.8, 0.55, 0x8fd3ff], [0.1, 0.6, 0.68, 0xffd23f], [-0.15, 1.45, 0.5, 0xb08cff]].forEach(p => mk(g, S(0.14, 12, 10), p[3], [p[0], p[1], p[2]], null, [1, 1, 0.4]));
  } else if (kind === 'gift') {
    mk(g, B(1.5, 1.1, 1.5), 0xff5a6e, [0, 0.55, 0]);
    mk(g, B(1.62, 0.3, 1.62), 0xff7a8a, [0, 1.15, 0]);
    mk(g, B(0.3, 1.42, 1.64), 0xffd23f, [0, 0.72, 0]); mk(g, B(1.64, 1.42, 0.3), 0xffd23f, [0, 0.72, 0]);
    [-1, 1].forEach(s => mk(g, T(0.28, 0.09), 0xffd23f, [s * 0.28, 1.5, 0], [0, 0, s * 0.6]));
  } else if (kind === 'coins') {
    for (let i = 0; i < 5; i++) mk(g, Cy(0.55, 0.55, 0.16, 32), new THREE.MeshStandardMaterial({ color: 0xffc93d, roughness: 0.35, emissive: 0xc07a10, emissiveIntensity: 0.25 }), [(i % 2) * 0.14 - 0.5, 0.1 + i * 0.18, (i % 3) * 0.08]);
    mk(g, Cy(0.55, 0.55, 0.16, 32), new THREE.MeshStandardMaterial({ color: 0xffc93d, roughness: 0.35, emissive: 0xc07a10, emissiveIntensity: 0.25 }), [0.55, 0.62, 0.15], [Math.PI / 2.4, 0, 0.3]);
    g.scale.setScalar(1.25);
  } else if (kind === 'gems') {
    [[0, 0.8, 0, 0.6], [-0.7, 0.45, 0.2, 0.4], [0.7, 0.45, 0.1, 0.42]].forEach(p => mk(g, new THREE.OctahedronGeometry(p[3], 0), shiny(0x55c8ff, 0.25), [p[0], p[1], p[2]], [0, 0.4, 0], [0.9, 1.25, 0.9]));
  } else if (kind === 'fish' || kind === 'goldfish') {
    const gold = kind === 'goldfish', f = fishMesh(THREE, gold ? 0xffa62b : 0x6fa8dc, gold ? 0xffd23f : 0xbfe0f5, 1.7);
    f.position.set(0, 0.95, 0); f.rotation.set(0, -0.45, 0.25); g.add(f);
    if (gold) for (let i = 0; i < 3; i++) mk(g, new THREE.OctahedronGeometry(0.1, 0), shiny(0xffffff, 0.6), [-0.8 + i * 0.75, 1.75 - (i % 2) * 0.3, 0.3]);
  } else if (kind === 'plot') {
    mk(g, B(2.2, 0.4, 2.2), 0x8a5a36, [0, 0.2, 0]); mk(g, B(1.9, 0.42, 1.9), 0x6b4226, [0, 0.22, 0]);
    [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]].forEach(p => mk(g, Co(0.15, 0.5, 6), 0x5cc46b, [p[0], 0.65, p[1]]));
  }
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  cam.position.set(0, 3.0, 6.2); cam.lookAt(0, 0.85, 0);
  return { scene, camera: cam };
}
