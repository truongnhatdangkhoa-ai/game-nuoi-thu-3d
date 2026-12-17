// The vegetables of the farm island and the fruit of its orchard, made of simple rounded shapes in a cute style.
// cropPlant(THREE, crop, stage) gives one plant at a growth stage (0 just sown, 1 a sprout, 2 young, 3 grown with
// green fruit, 4 ripe), cropProduce(THREE, crop) the vegetable on its own (for its picture), fruitTree(THREE, kind)
// a fruit tree without its fruit, fruitOne(THREE, kind) one fruit, and FRUIT_SLOTS where the fruit hang.
// Every piece comes back as one geometry with its colours in the vertices (bake), so a whole plot is one mesh.
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const PI = Math.PI;
// one geometry from a group of meshes: positions moved into place, each mesh's colour (or its own vertex colours)
// in a colour attribute
export function bake(THREE, group) {
  group.updateMatrixWorld(true);
  const parts = [];
  group.traverse(o => {
    if (!o.isMesh) return;
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(o.matrixWorld);
    const n = g.attributes.position.count, c = o.material.color, own = g.attributes.color, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const k = own ? [own.getX(i), own.getY(i), own.getZ(i)] : [1, 1, 1];
      col[i * 3] = c.r * k[0]; col[i * 3 + 1] = c.g * k[1]; col[i * 3 + 2] = c.b * k[2];
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', g.attributes.position); out.setAttribute('normal', g.attributes.normal); out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    parts.push(out);
  });
  return parts.length ? mergeGeometries(parts) : new THREE.BufferGeometry();
}

// a little kit of rounded shapes
function kit(THREE) {
  const cache = new Map();
  const mat = h => { if (!cache.has(h)) cache.set(h, new THREE.MeshBasicMaterial({ color: h })); return cache.get(h); };
  const mk = (p, geo, h, pos, rot, sc) => { const m = new THREE.Mesh(geo, mat(h)); if (pos) m.position.set(...pos); if (rot) m.rotation.set(...rot); if (sc) typeof sc === 'number' ? m.scale.setScalar(sc) : m.scale.set(...sc); p.add(m); return m; };
  const G = (p, pos, rot, s) => { const g = new THREE.Group(); if (pos) g.position.set(...pos); if (rot) g.rotation.set(...rot); if (s) typeof s === 'number' ? g.scale.setScalar(s) : g.scale.set(...s); if (p) p.add(g); return g; };
  const S = (r, w = 14, h = 10) => new THREE.SphereGeometry(r, w, h);
  const Cy = (a, b, h, n = 10) => new THREE.CylinderGeometry(a, b, h, n);
  const Co = (r, h, n = 12) => new THREE.ConeGeometry(r, h, n);
  // paint a geometry's vertices: f(x, y, z) gives a THREE.Color or null (white)
  const paint = (geo, f) => { const p = geo.attributes.position, c = new Float32Array(p.count * 3), w = new THREE.Color(1, 1, 1); for (let i = 0; i < p.count; i++) { const v = f(p.getX(i), p.getY(i), p.getZ(i), i) || w; c[i * 3] = v.r; c[i * 3 + 1] = v.g; c[i * 3 + 2] = v.b; } geo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return geo; };
  // a leaf: a flat oval, its base at the origin, pointing out along +z and lifted by tilt
  const leaf = (p, len, wid, h, a, tilt, y = 0) => { const g = G(p, [0, y, 0], [0, a, 0]); const t = G(g, null, [-tilt, 0, 0]); mk(t, S(1, 12, 8), h, [0, 0, len / 2], null, [wid / 2, Math.max(0.012, wid * 0.08), len / 2]); return g; };
  return { mat, mk, G, S, Cy, Co, paint, leaf, col: h => new THREE.Color(h) };
}

// ---------- the vegetables ----------
export const CROP_LOOK = {
  carrot: { leaf: 0x58b83a, h: 0.55 },
  radish: { leaf: 0x5cbf4a, h: 0.42 },
  cabbage: { leaf: 0x8fd45a, h: 0.45 },
  tomato: { leaf: 0x4f9e38, h: 1.1 },
  berry: { leaf: 0x4caf50, h: 0.35 },
  corn: { leaf: 0x6cbf48, h: 1.6 },
  watermelon: { leaf: 0x4f9e38, h: 0.45 },
  pumpkin: { leaf: 0x5aa83c, h: 0.5 },
};
const SOIL = 0x7a4a2a, SOIL_L = 0x9a6a42;

// the vegetable itself (grown: 1 ripe, a little less is still green)
function produce(K, p, crop, ripe = 1) {
  const { mk, G, S, Cy, Co, paint, col } = K;
  const k = 0.55 + 0.45 * ripe;
  if (crop === 'carrot') {
    const g = G(p, [0, 0.05, 0], null, k);
    mk(g, Co(0.1, 0.42, 14), ripe < 1 ? 0xffb066 : 0xff7a1f, [0, -0.16, 0], [PI, 0, 0]);
    mk(g, S(0.1, 14, 8), ripe < 1 ? 0xffb066 : 0xff7a1f, [0, 0.04, 0], null, [1, 0.55, 1]);
    for (let i = 0; i < 3; i++) mk(g, THREE_T(K, 0.085 - i * 0.012), 0xd85f10, [0, -0.08 - i * 0.09, 0], [PI / 2, 0, 0], [1, 1, 0.3]);
    return g;
  }
  if (crop === 'radish') {
    const g = G(p, [0, 0.07, 0], null, k);
    mk(g, S(0.13, 16, 12), ripe < 1 ? 0xf6a6b8 : 0xf03a68, [0, 0, 0], null, [1, 0.92, 1]);
    mk(g, Co(0.05, 0.16, 10), 0xfff4f0, [0, -0.18, 0], [PI, 0, 0]);
    mk(g, S(0.05, 10, 8), 0xffffff, [0.05, 0.06, 0.08], null, [1, 0.6, 0.4]);
    return g;
  }
  if (crop === 'cabbage') {
    const g = G(p, [0, 0.16, 0], null, 0.5 + 0.5 * ripe);
    const head = mk(g, S(0.2, 18, 14), 0xc8ea8a, [0, 0, 0], null, [1, 0.92, 1]);
    paint(head.geometry, (x, y) => col(0xffffff).lerp(col(0xdff5b8), Math.max(0, y / 0.2)));
    for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2; mk(g, S(0.17, 14, 10), 0xa8dc6a, [Math.cos(a) * 0.09, -0.03, Math.sin(a) * 0.09], [0, -a, 0.5], [1, 0.9, 0.35]); }
    return g;
  }
  if (crop === 'tomato') { const g = G(p, null, null, 0.6 + 0.4 * ripe); tomato(K, g, ripe); return g; }
  if (crop === 'berry') { const g = G(p, null, null, 0.6 + 0.4 * ripe); strawberry(K, g, ripe); return g; }
  if (crop === 'corn') {
    const g = G(p, null, null, 0.6 + 0.4 * ripe);
    const cob = mk(g, new (K.THREE.CapsuleGeometry)(0.065, 0.2, 6, 12), ripe < 1 ? 0xf2f0a0 : 0xffd23f, [0, 0, 0]);
    paint(cob.geometry, (x, y, z) => { const a = Math.atan2(z, x), r = (Math.round(a / (PI / 7)) + Math.round(y / 0.035)) % 2; return r ? col(0xfff0a0) : null; });
    for (const s of [-1, 1]) mk(g, S(0.08, 12, 8), 0x8cc84b, [s * 0.035, -0.05, 0], [0, 0, -s * 0.25], [0.5, 1.75, 0.6]);
    mk(g, Co(0.03, 0.1, 6), 0xe8c070, [0, 0.19, 0]);
    return g;
  }
  if (crop === 'watermelon') {
    const g = G(p, [0, 0.2, 0], null, 0.45 + 0.55 * ripe);
    const m = mk(g, S(0.3, 22, 16), 0xffffff, [0, 0, 0], null, [1, 0.82, 1.22]);
    paint(m.geometry, (x, y, z) => { const a = Math.atan2(x, y) * 9 + Math.sin(z * 22) * 0.9; return Math.sin(a) > 0.25 ? col(0x2f7a2a) : col(ripe < 1 ? 0x9ad45a : 0x6cc048); });
    mk(g, Cy(0.02, 0.025, 0.08, 6), 0x6a8a3a, [0, 0, 0.38], [PI / 2, 0, 0]);
    return g;
  }
  if (crop === 'pumpkin') {
    const g = G(p, [0, 0.19, 0], null, 0.45 + 0.55 * ripe), c = ripe < 1 ? 0xc8d86a : 0xff8a1f;
    for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; mk(g, S(0.16, 14, 12), c, [Math.cos(a) * 0.12, 0, Math.sin(a) * 0.12], [0, -a, 0], [0.75, 1.05, 1.1]); }
    mk(g, S(0.18, 14, 10), c, [0, 0, 0], null, [1, 0.95, 1]);
    mk(g, Cy(0.025, 0.04, 0.14, 7), 0x6a7a2a, [0.01, 0.22, 0], [0, 0, -0.3]);
    return g;
  }
  return G(p);
}
// a small torus helper (carrot rings)
function THREE_T(K, r) { return new K.THREE.TorusGeometry(r, 0.008, 4, 14); }
function tomato(K, g, ripe) {
  const { mk, S, Co } = K;
  mk(g, S(0.1, 16, 12), ripe < 1 ? 0x9ad45a : 0xe8343a, [0, 0.1, 0], null, [1, 0.86, 1]);
  for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2; mk(g, S(0.035, 6, 4), 0x3f8a2a, [Math.cos(a) * 0.04, 0.185, Math.sin(a) * 0.04], [0, -a, 0], [1.4, 0.35, 0.5]); }
  mk(g, Co(0.012, 0.05, 5), 0x3f8a2a, [0, 0.21, 0]);
  mk(g, S(0.025, 6, 4), 0xffffff, [0.04, 0.15, 0.06], null, [1, 0.6, 0.5]);
}
function strawberry(K, g, ripe) {
  const { mk, S, Co, paint, col } = K;
  const b = mk(g, S(0.1, 14, 12), ripe < 1 ? 0xd8f0a0 : 0xff3b5c, [0, 0.09, 0], null, [0.9, 1.05, 0.9]);
  paint(b.geometry, (x, y, z, i) => (i * 7919) % 11 === 0 ? col(0xffe066) : null);
  mk(g, Co(0.08, 0.1, 12), ripe < 1 ? 0xd8f0a0 : 0xff3b5c, [0, 0.0, 0], [PI, 0, 0]);
  for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; mk(g, S(0.035, 6, 4), 0x3f9a2a, [Math.cos(a) * 0.05, 0.19, Math.sin(a) * 0.05], [0, -a, -0.3], [1.5, 0.3, 0.6]); }
}

// the plant's green parts, full grown (size 1)
function leaves(K, p, crop) {
  const { mk, G, S, Cy, leaf } = K, L = CROP_LOOK[crop].leaf;
  if (crop === 'carrot') {
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * PI * 2 + 0.3, t = 0.35 + (i % 3) * 0.12, g = G(p, [0, 0.08, 0], [0, a, 0]), s = G(g, null, [t, 0, 0]);
      mk(s, Cy(0.008, 0.012, 0.42, 5), L, [0, 0.21, 0]);
      for (let k = 0; k < 4; k++) mk(s, S(0.05, 8, 6), k % 2 ? 0x6cc848 : L, [(k % 2 ? 0.035 : -0.035), 0.18 + k * 0.08, 0], null, [1, 0.5, 0.7]);
    }
  } else if (crop === 'radish') {
    for (let i = 0; i < 5; i++) leaf(p, 0.34, 0.16, i % 2 ? 0x6cc848 : L, i / 5 * PI * 2, 0.9, 0.12);
  } else if (crop === 'cabbage') {
    for (let i = 0; i < 7; i++) leaf(p, 0.32, 0.3, i % 2 ? 0x7ac84a : L, i / 7 * PI * 2, 0.35, 0.03);
  } else if (crop === 'tomato') {
    mk(p, Cy(0.018, 0.022, 1.15, 6), 0xb88a5a, [0.1, 0.57, -0.06]);
    mk(p, Cy(0.02, 0.028, 0.85, 6), 0x5a9a3a, [0, 0.42, 0]);
    for (let i = 0; i < 9; i++) { const y = 0.2 + i * 0.075; leaf(p, 0.2 + (i % 2) * 0.06, 0.14, i % 2 ? 0x5fb048 : L, i * 2.2, 0.2 - (i % 3) * 0.1, y); }
  } else if (crop === 'berry') {
    for (let i = 0; i < 5; i++) {
      const g = G(p, [0, 0.04, 0], [0, i / 5 * PI * 2, 0]), s = G(g, null, [-0.5, 0, 0]);
      mk(s, Cy(0.008, 0.01, 0.2, 5), 0x6aa83a, [0, 0, 0.1], [PI / 2, 0, 0]);
      for (const a of [-0.6, 0, 0.6]) leaf(s, 0.1, 0.08, i % 2 ? 0x5fbf52 : L, a, 0.1, 0).position.z = 0.2;
    }
  } else if (crop === 'corn') {
    mk(p, Cy(0.03, 0.045, 1.5, 7), 0x7ac84a, [0, 0.75, 0]);
    for (let i = 0; i < 8; i++) { const y = 0.25 + i * 0.15, g = G(p, [0, y, 0], [0, i * 2.4, 0]), s = G(g, null, [-0.9 + i * 0.05, 0, 0]); mk(s, S(1, 10, 6), i % 2 ? 0x8fd45a : L, [0, 0, 0.26], [0.3, 0, 0], [0.045, 0.008, 0.28]); }
    for (let i = 0; i < 5; i++) mk(p, Cy(0.006, 0.01, 0.22, 4), 0xe8c070, [0, 1.58, 0], [Math.cos(i * 1.3) * 0.5, 0, Math.sin(i * 1.3) * 0.5]);
  } else if (crop === 'watermelon' || crop === 'pumpkin') {
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * PI * 2 + 0.4, r = 0.34 + (i % 2) * 0.08, g = G(p, [Math.cos(a) * r, 0.06 + (i % 2) * 0.05, Math.sin(a) * r], [0, -a, 0]);
      mk(g, S(0.14, 12, 8), i % 2 ? 0x6cbf48 : L, [0, 0, 0], [0.4, 0, 0], [1, 0.18, 1]);
      mk(g, Cy(0.012, 0.012, 0.18, 5), 0x6aa83a, [0, 0.12, 0]);
    }
    const tendril = new K.THREE.TorusGeometry(0.06, 0.008, 4, 16, PI * 1.6);
    mk(p, tendril, 0x7ac84a, [0.22, 0.12, -0.25], [0.3, 0.6, 0]);
    mk(p, tendril, 0x7ac84a, [-0.28, 0.1, 0.2], [0.2, -0.5, 0]);
  }
}

// one plant at a stage of growth
export function cropPlant(THREE, crop, stage) {
  const K = kit(THREE); K.THREE = THREE;
  const { mk, G, S, Cy, leaf } = K, root = new THREE.Group();
  // the little hill of soil every plant stands in
  mk(root, S(0.2, 12, 6), stage === 0 ? SOIL_L : SOIL, [0, 0, 0], null, [1, 0.28, 1]);
  if (stage === 0) {
    mk(root, Cy(0.008, 0.008, 0.06, 4), 0x7ac84a, [0, 0.07, 0]);
    leaf(root, 0.04, 0.035, 0x8fd45a, 0.5, 0.4, 0.09); leaf(root, 0.04, 0.035, 0x8fd45a, 0.5 + PI, 0.4, 0.09);
    return bake(THREE, root);
  }
  if (stage === 1) {
    mk(root, Cy(0.012, 0.014, 0.14, 5), 0x7ac84a, [0, 0.1, 0]);
    leaf(root, 0.1, 0.08, CROP_LOOK[crop].leaf, 0.3, 0.35, 0.16); leaf(root, 0.1, 0.08, CROP_LOOK[crop].leaf, 0.3 + PI, 0.35, 0.16);
    return bake(THREE, root);
  }
  const big = stage === 2 ? 0.55 : 1;
  leaves(K, G(root, null, null, big), crop);
  if (stage >= 3) {
    const ripe = stage === 4 ? 1 : 0.35;
    if (crop === 'tomato') for (const [x, y, z] of [[0.12, 0.55, 0.06], [-0.1, 0.42, 0.08], [0.06, 0.75, -0.1], [-0.08, 0.66, -0.06], [0.1, 0.32, -0.06]]) tomato(K, G(root, [x, y - 0.1, z], null, 0.6 + 0.4 * ripe), ripe);
    else if (crop === 'berry') { for (const [x, z, s] of [[0.18, 0.06, 1], [-0.12, 0.16, 0.9], [0.02, -0.2, 0.95]]) strawberry(K, G(root, [x, 0.02, z], [0.4, 0, 0], s * (0.6 + 0.4 * ripe)), ripe); if (stage === 3) for (const [x, z] of [[0.05, 0.22], [-0.2, -0.08]]) flower(K, root, x, 0.15, z); }
    else if (crop === 'corn') { for (const [y, a] of [[0.75, 0.4], [0.95, 2.6]]) { const g = G(root, [Math.sin(a) * 0.06, y, Math.cos(a) * 0.06], [0.35 * Math.cos(a), 0, -0.35 * Math.sin(a)]); produce(K, g, crop, ripe); } }
    else if (crop === 'carrot' || crop === 'radish') produce(K, root, crop, ripe);
    else produce(K, root, crop, ripe);
  }
  return bake(THREE, root);
}
function flower(K, p, x, y, z) {
  const { mk, S } = K;
  for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2; mk(p, S(0.03, 6, 4), 0xffffff, [x + Math.cos(a) * 0.035, y, z + Math.sin(a) * 0.035], null, [1, 0.35, 1]); }
  mk(p, S(0.022, 6, 4), 0xffd23f, [x, y + 0.01, z]);
}
// the vegetable alone, ripe, for its picture
export function cropProduce(THREE, crop) {
  const K = kit(THREE); K.THREE = THREE; const root = new THREE.Group();
  const g = new THREE.Group(); root.add(g);
  if (crop === 'carrot') { produce(K, g, crop, 1); g.rotation.z = 0.9; leaves(K, K.G(g, [0, 0.02, 0], null, 0.5), crop); }
  else if (crop === 'radish') { produce(K, g, crop, 1); leaves(K, K.G(g, [0, 0.03, 0], null, 0.55), crop); g.rotation.z = 0.5; }
  else if (crop === 'corn') { produce(K, g, crop, 1); g.rotation.z = 1.0; }
  else produce(K, g, crop, 1);
  return bake(THREE, root);
}

// ---------- the orchard ----------
export const FRUIT_LOOK = {
  apple: { fruit: 0xe8343a, crown: [0x4caf50, 0x5fbf52] },
  orange: { fruit: 0xff9a1f, crown: [0x3a8f3a, 0x4caf50] },
  peach: { fruit: 0xffa08a, crown: [0x6cbf48, 0x7ac84a] },
  mango: { fruit: 0xffc23a, crown: [0x2f7f3a, 0x3f9a4c] },
  pear: { fruit: 0xc8dc4a, crown: [0x5aa83c, 0x6cbf48] },
  banana: { fruit: 0xffe066, crown: [0x5fbf52, 0x7ad45a] },
};
// where the fruit hang on a tree (its foot at the origin)
export const FRUIT_SLOTS = {
  round: Array.from({ length: 6 }, (_, i) => { const a = 0.4 + i * 1.047, r = i % 2 ? 1.12 : 1.22; return [Math.cos(a) * r, i % 2 ? 2.15 : 1.72, Math.sin(a) * r]; }),
  banana: Array.from({ length: 6 }, (_, i) => { const a = 0.2 + i * 1.047; return [Math.cos(a) * 0.36, 1.78 + (i % 2) * 0.22, Math.sin(a) * 0.36]; }),
};
export function fruitTree(THREE, kind) {
  const K = kit(THREE); K.THREE = THREE;
  const { mk, G, S, Cy } = K, root = new THREE.Group(), L = FRUIT_LOOK[kind];
  if (kind === 'banana') {
    for (let i = 0; i < 4; i++) mk(root, Cy(0.17 - i * 0.02, 0.2 - i * 0.02, 0.62, 9), i % 2 ? 0x8aa84a : 0x7a9a42, [0, 0.31 + i * 0.58, 0], [0, i, 0.03 * (i % 2 ? 1 : -1)]);
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * PI * 2, g = G(root, [0, 2.35, 0], [0, a, 0]), s = G(g, null, [-0.25 - (i % 2) * 0.35, 0, 0]);
      mk(s, S(1, 14, 8), i % 2 ? L.crown[1] : L.crown[0], [0, 0.15, 0.85], [0.35, 0, 0], [0.32, 0.03, 0.95]);
    }
    mk(root, Cy(0.025, 0.025, 0.7, 5), 0x6a8a3a, [0, 2.0, 0]);
    mk(root, S(0.1, 10, 8), 0x9a3a5a, [0, 1.62, 0], null, [1, 1.6, 1]);
    return bake(THREE, root);
  }
  mk(root, Cy(0.14, 0.2, 1.5, 9), 0x8a5a36, [0, 0.75, 0]);
  for (const a of [0.4, 2.5, 4.4]) { const g = G(root, [0, 1.3, 0], [0, -a, 0]); mk(g, Cy(0.05, 0.08, 0.7, 6), 0x8a5a36, [0.22, 0.25, 0], [0, 0, -0.75]); }
  const blobs = [[0, 2.15, 0, 1.0], [0.55, 1.95, 0.25, 0.7], [-0.5, 2.0, 0.3, 0.72], [0.1, 2.0, -0.55, 0.7], [-0.3, 2.55, -0.15, 0.62], [0.35, 2.5, 0.2, 0.58]];
  blobs.forEach(([x, y, z, r], i) => mk(root, S(r, 16, 12), L.crown[i % 2], [x, y, z], null, [1, 0.86, 1]));
  return bake(THREE, root);
}
export function fruitOne(THREE, kind) {
  const K = kit(THREE); K.THREE = THREE;
  const { mk, G, S, Cy } = K, root = new THREE.Group(), c = FRUIT_LOOK[kind].fruit;
  if (kind === 'banana') {
    for (let i = 0; i < 3; i++) { const g = G(root, [0, 0, 0], [0, i * 2.1, 0]); for (let k = 0; k < 4; k++) mk(g, S(0.035, 8, 6), c, [0.06 + k * 0.012, -0.04 - k * 0.045, 0], null, [1, 1.3, 1]); mk(g, S(0.02, 6, 4), 0x6a4a2a, [0.11, -0.22, 0]); }
    mk(root, Cy(0.02, 0.02, 0.12, 5), 0x6a8a3a, [0, 0.04, 0]);
    return bake(THREE, root);
  }
  if (kind === 'pear') { mk(root, S(0.11, 14, 10), c, [0, -0.05, 0]); mk(root, S(0.075, 12, 8), c, [0, 0.06, 0]); }
  else if (kind === 'mango') { const m = mk(root, S(0.1, 14, 10), c, [0, -0.04, 0], [0, 0, 0.3], [0.85, 1.35, 0.8]); K.paint(m.geometry, (x, y) => y > 0.04 ? K.col(0xff8a3a) : y < -0.05 ? K.col(0xb8d45a).multiplyScalar(1.2) : null); }
  else if (kind === 'peach') { const m = mk(root, S(0.11, 14, 10), c, [0, -0.05, 0]); K.paint(m.geometry, (x, y, z) => x > 0.02 ? K.col(0xff6f7a) : null); }
  else mk(root, S(kind === 'orange' ? 0.12 : 0.11, 14, 10), c, [0, -0.05, 0]);
  mk(root, Cy(0.01, 0.012, 0.07, 5), 0x6a4a2a, [0, 0.08, 0]);
  if (kind !== 'orange') mk(root, S(0.04, 8, 6), 0x4caf50, [0.04, 0.09, 0], [0, 0, -0.6], [1.4, 0.25, 0.6]);
  return bake(THREE, root);
}
