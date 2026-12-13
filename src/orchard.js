// The orchard and the flower garden at the far end of the big farm, past the old south fence.
// West of the farm road: six rows of fruit trees, one kind to a row (apple, orange, peach, mango, pear,
// banana). East of it: twelve flower beds round a fountain plaza with benches, and butterflies.
// The pet picks the fruit and the flowers; what is left on each tree and bed comes from the save.
import { ORCHARD, GARDEN } from './data.js';

export const GARDEN_Z = { z0: 511, z1: 549 }; // the old south fence and the new one
const ROW_Z = [516, 521.6, 527.2, 532.8, 538.4, 544];
const COL_X = [-42, -36.4, -30.8, -25.2, -19.6, -14];
const TREE_S = { apple: 0.6, orange: 0.6, peach: 0.58, mango: 0.62, pear: 0.6, banana: 1 };
// Each tree: its kind, where it stands, and where the pet stands to pick (on the gate side, facing the tree).
export const ORCH_TREES = ORCHARD.rows.flatMap((kind, r) => COL_X.map((x, c) => {
  const i = r * ORCHARD.perRow + c, z = ROW_Z[r];
  return { i, kind, x, z, s: TREE_S[kind], stand: { x, z: z - 1.75, face: 0 } };
}));
export const ORCH_ROWS = ORCHARD.rows.map((kind, r) => ({ kind, x: -10.2, z: ROW_Z[r] }));
const BED_XZ = [[8.5, 516.5], [18, 516.5], [30, 516.5], [39.5, 516.5], [8.5, 524.5], [39.5, 524.5], [8.5, 536.5], [39.5, 536.5], [8.5, 544.5], [18, 544.5], [30, 544.5], [39.5, 544.5]];
export const BED_HW = 3.6, BED_HD = 1.6;
// Each bed: the pet stands at the middle of the side that faces the plaza or the path.
export const FLOWER_BEDS = BED_XZ.map(([x, z], b) => {
  const side = z < 520 ? [0, BED_HD + 0.95, Math.PI] : z > 541 ? [0, -BED_HD - 0.95, 0] : x < 20 ? [BED_HW + 0.95, 0, -Math.PI / 2] : [-BED_HW - 0.95, 0, Math.PI / 2];
  return { b, kind: GARDEN.beds[b], x, z, hw: BED_HW, hd: BED_HD, stand: { x: x + side[0], z: z + side[1], face: side[2] } };
});
export const FOUNTAIN = { x: 24, z: 530.5, r: 2.6 };
export const GARDEN_BENCHES = [{ x: 24, z: 525.2, ry: 0 }, { x: 24, z: 535.8, ry: Math.PI }, { x: 18.6, z: 530.5, ry: Math.PI / 2 }, { x: 29.4, z: 530.5, ry: -Math.PI / 2 }];
export const PLAZA = { x0: 14.6, x1: 33.4, z0: 520.6, z1: 540.4 };

// Which tree (index) or bed a ground point is on, or -1.
export const treeAt = (x, z) => { let best = -1, bd = 1.7; for (const t of ORCH_TREES) { const d = Math.hypot(t.x - x, t.z - z); if (d < bd) { bd = d; best = t.i; } } return best; };
export const bedAt = (x, z) => FLOWER_BEDS.findIndex(b => Math.abs(b.x - x) < b.hw + 0.4 && Math.abs(b.z - z) < b.hd + 0.4);

// Ground colour in the new part of the farm; false where the farm's own colouring applies.
export function gardenGround(x, z, c, col) {
  if (z < GARDEN_Z.z0 + 0.4 || z > GARDEN_Z.z1 || Math.abs(x) < 1.9) return false;
  const n = Math.sin(x * 2.1 + z * 1.7) * 0.5 + Math.sin(x * 3.3 - z * 2.9) * 0.5;
  if (x > 0) {
    for (const b of FLOWER_BEDS) if (Math.abs(b.x - x) < b.hw + 0.2 && Math.abs(b.z - z) < b.hd + 0.2) { c.copy(col.soil).lerp(col.mud, 0.2 + 0.15 * n); return true; }
    const dF = Math.hypot(x - FOUNTAIN.x, z - FOUNTAIN.z);
    if (dF < FOUNTAIN.r + 1.6) { c.copy(col.stone).lerp(col.gravel, 0.35 + 0.1 * n); return true; }
    if (x > PLAZA.x0 && x < PLAZA.x1 && z > PLAZA.z0 && z < PLAZA.z1) { const tile = (Math.floor(x / 1.2) + Math.floor(z / 1.2)) % 2; c.copy(col.gravel).lerp(col.stone, tile ? 0.35 : 0.1); return true; }
    if (Math.abs(z - FOUNTAIN.z) < 1.4 && x < PLAZA.x0) { c.copy(col.gravel).lerp(col.dirt, 0.15 + 0.1 * n); return true; }
    // a mown lawn in stripes
    c.copy(col.grass).lerp(col.wild, 0.3).offsetHSL(0, 0, Math.floor(x / 2.4) % 2 ? 0.025 : -0.01); return true;
  }
  // the orchard: grass, a little darker under each tree, worn lanes between the rows
  for (const t of ORCH_TREES) if (Math.hypot(t.x - x, t.z - z) < 1.5) { c.copy(col.grass).lerp(col.mud, 0.18); return true; }
  if (ROW_Z.some(rz => Math.abs(z - (rz - 2.8)) < 0.6) && x > -45) { c.copy(col.grass).lerp(col.dirt, 0.3 + 0.1 * n); return true; }
  return false;
}

// One geometry from coloured parts (vertex colours), so a whole tree or plant is one draw.
function partsGeo(THREE, parts) {
  const list = parts.map(([g, cc]) => { const n = g.index ? g.toNonIndexed() : g; n.computeVertexNormals(); const col = new THREE.Color(cc), k = n.attributes.position.count, a = new Float32Array(k * 3); for (let i = 0; i < k; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; } return { p: n.attributes.position.array, nr: n.attributes.normal.array, c: a }; });
  const n = list.reduce((s, l) => s + l.p.length, 0), P = new Float32Array(n), N = new Float32Array(n), C = new Float32Array(n);
  let o = 0; for (const l of list) { P.set(l.p, o); N.set(l.nr, o); C.set(l.c, o); o += l.p.length; }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.BufferAttribute(N, 3)); out.setAttribute('color', new THREE.BufferAttribute(C, 3));
  out.computeBoundingSphere();
  return out;
}

// A fruit, about life size for the pet (a pet stands about 1.15 tall). Also used for the item icons.
export function fruitGeo(THREE, kind) {
  const ico = (r, d = 2) => new THREE.IcosahedronGeometry(r, d);
  const stem = (y, c = 0x6a4a2c) => [new THREE.CylinderGeometry(0.008, 0.012, 0.06, 5).translate(0, y, 0), c];
  const leaf = (y, c = 0x4fa64a) => [new THREE.SphereGeometry(0.04, 6, 4).scale(1.3, 0.25, 0.6).translate(0.04, y, 0).rotateZ(-0.3), c];
  if (kind === 'apple') return partsGeo(THREE, [[ico(0.13).scale(1, 0.9, 1), 0xd8323a], stem(0.13), leaf(0.15)]);
  if (kind === 'orange') return partsGeo(THREE, [[ico(0.14), 0xf6901e], [new THREE.CylinderGeometry(0.02, 0.025, 0.02, 6).translate(0, 0.14, 0), 0x5a8f2e], leaf(0.15)]);
  if (kind === 'peach') return partsGeo(THREE, [[ico(0.13).scale(1, 0.95, 0.95), 0xffa07a], [ico(0.12).scale(1, 0.95, 0.95).translate(0.014, 0.006, 0.018), 0xff7a6a], stem(0.13), leaf(0.14)]);
  if (kind === 'mango') return partsGeo(THREE, [[ico(0.13).scale(0.85, 1.25, 0.8).rotateZ(0.25), 0xf5b335], [ico(0.12).scale(0.85, 1.25, 0.8).rotateZ(0.25).translate(-0.016, 0.012, 0.014), 0xe8752a], stem(0.16)]);
  if (kind === 'pear') {
    const pts = [[0, -0.12], [0.08, -0.11], [0.12, -0.05], [0.11, 0.02], [0.07, 0.07], [0.05, 0.12], [0.03, 0.15], [0, 0.16]].map(([x, y]) => new THREE.Vector2(x, y));
    return partsGeo(THREE, [[new THREE.LatheGeometry(pts, 10), 0xc8d64a], stem(0.18), leaf(0.18)]);
  }
  // banana: a small hand of five hanging from a stalk
  const parts = [[new THREE.CylinderGeometry(0.018, 0.022, 0.16, 6).translate(0, 0.08, 0), 0x7d8a3a]];
  for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; parts.push([new THREE.CapsuleGeometry(0.03, 0.17, 3, 6).rotateZ(0.45).translate(0.08, -0.06, 0).rotateY(a), 0xf2d43a]); }
  return partsGeo(THREE, parts);
}

// The trees (crown or banana plant, without the trunk) at scale 1; s scales them.
function treeGeo(THREE, kind, R) {
  const ico = (r, x, y, z, d = 1) => new THREE.IcosahedronGeometry(r, d).translate(x, y, z);
  if (kind === 'banana') {
    const parts = [[new THREE.CylinderGeometry(0.09, 0.15, 2.0, 8).translate(0, 1.0, 0), 0x7d9a45]];
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2 + R() * 0.3, tilt = 0.35 + R() * 0.35;
      const g = new THREE.SphereGeometry(0.5, 8, 5).scale(0.32, 0.04, 1.25).translate(0, 0, 0.95).rotateX(tilt).rotateY(a).translate(0, 2.05, 0);
      parts.push([g, k % 2 ? 0x4caf50 : 0x5cbf55]); }
    parts.push([ico(0.16, 0, 2.05, 0), 0x5a8a3a]);
    return partsGeo(THREE, parts);
  }
  const C = {
    apple: [[0, 3.0, 0, 1.6], [0.8, 2.6, 0.3, 1.1], [-0.7, 2.7, -0.4, 1.15], [0.1, 3.9, -0.1, 1.05]],
    orange: [[0, 3.0, 0, 1.75], [0.7, 2.7, 0.5, 1.0], [-0.6, 2.8, -0.6, 1.05]],
    peach: [[0, 2.8, 0, 1.5], [1.0, 2.5, 0.2, 1.0], [-1.0, 2.55, -0.2, 1.0], [0.1, 2.6, 1.0, 0.9], [0, 2.5, -1.0, 0.9]],
    mango: [[0, 3.1, 0, 1.6], [0.6, 2.7, 0.4, 1.15], [-0.6, 2.75, -0.4, 1.15], [0, 4.1, 0, 1.2], [0.2, 4.8, 0.1, 0.75]],
    pear: [[0, 2.8, 0, 1.4], [0, 3.8, 0, 1.15], [0, 4.6, 0, 0.8], [0.6, 2.6, 0.4, 0.9]],
  }[kind];
  const col = { apple: [0x4ea84a, 0x5cb851], orange: [0x2f8a3e, 0x3a9a46], peach: [0x74bf55, 0x84c95e], mango: [0x2b7535, 0x357f3c], pear: [0x5fae48, 0x6cbb50] }[kind];
  const parts = C.map(([x, y, z, r], k) => [ico(r, x, y, z), col[k % 2]]);
  if (kind === 'peach') for (let k = 0; k < 14; k++) { const a = R() * 6.28, b = R() * 1.2; parts.push([ico(0.09, Math.cos(a) * Math.cos(b) * 1.55, 2.8 + Math.sin(b) * 1.2, Math.sin(a) * Math.cos(b) * 1.55, 0), 0xffb6c8]); }
  return partsGeo(THREE, parts);
}

// Where fruit slot k of a tree hangs, in world units. The last slots face the pet's picking spot.
function fruitSlot(t, k, out) {
  const n = ORCHARD.max;
  if (t.kind === 'banana') {
    const a = -Math.PI / 2 + ((n - 1 - k) - (n - 1) / 2) * 0.95;
    return out.set(t.x + Math.cos(a) * 0.32, 1.55 + (k % 2) * 0.12, t.z + Math.sin(a) * 0.32);
  }
  const s = t.s, R = 1.6 * s, Y = 2.75 * s;
  // spread round the tree: the slots near the end of the list are on the -z side (where the pet stands)
  const a = -Math.PI / 2 + ((n - 1 - k) - (n - 1) / 2) * 0.62 * (k < 2 ? 2.6 : 1), b = -0.55 + (k % 3) * 0.22;
  return out.set(t.x + Math.cos(a) * Math.cos(b) * R, Y + Math.sin(b) * R * 0.8 - 0.06, t.z + Math.sin(a) * Math.cos(b) * R);
}

// Plants for the flower beds: a green part (leaves and stems) and a bloom part tinted per plant.
const PLANT_COLS = {
  rose: [0xd81f3c, 0xc0122e, 0xe83350], pinkrose: [0xff8fb5, 0xff6fa0, 0xffb3cb], tulip: [0xe8343a, 0xffd23f, 0xff7eb6, 0xa05cd6, 0xffffff, 0xff8a2e],
  lavender: [0x9c7ad6, 0x8a6ad0, 0xb093e6], daisy: [0xffffff], hydrangea: [0x6f9cf0, 0x9a8ef0, 0xc79ae8, 0x7fc2f0], marigold: [0xff9a1a, 0xffc21a, 0xff7a10], cosmos: [0xff7eb6, 0xffffff, 0xd8459a],
};
function plantGeo(THREE, kind) {
  const ico = (r, x, y, z, d = 1) => new THREE.IcosahedronGeometry(r, d).translate(x, y, z);
  const W = 0xffffff, Y = 0xffd23f, G1 = 0x3f8a3a, G2 = 0x4f9e3e;
  const stalk = (x, z, h, r = 0.012) => [new THREE.CylinderGeometry(r * 0.8, r, h, 4).translate(x, h / 2, z), G2];
  const disc = (x, y, z, r) => [[new THREE.CylinderGeometry(r, r * 0.8, 0.018, 10).translate(x, y, z), W], [new THREE.CylinderGeometry(r * 0.35, r * 0.35, 0.035, 8).translate(x, y + 0.012, z), Y]];
  const bush = (r, h) => [[ico(r, 0, h, 0).scale(1, 0.8, 1), G1], [ico(r * 0.7, r * 0.5, h * 0.8, 0.1), G2], [ico(r * 0.65, -r * 0.45, h * 0.8, -0.1), G2]];
  const tops = [[0.1, 0.03], [-0.09, 0.07], [0.01, -0.1]];
  if (kind === 'rose' || kind === 'pinkrose') return [partsGeo(THREE, bush(0.24, 0.24)), partsGeo(THREE, tops.map(([x, z], k) => [ico(0.075, x, 0.42 + k * 0.03, z), W]))];
  if (kind === 'hydrangea') return [partsGeo(THREE, bush(0.26, 0.24)), partsGeo(THREE, tops.map(([x, z], k) => [ico(0.13, x * 1.2, 0.42 + k * 0.03, z * 1.2), W]))];
  if (kind === 'marigold') return [partsGeo(THREE, bush(0.2, 0.18)), partsGeo(THREE, [...tops, [0.0, 0.0]].map(([x, z], k) => [ico(0.065, x, 0.33 + (k % 2) * 0.04, z), W]))];
  if (kind === 'tulip') {
    const green = [], bloom = [];
    for (const [x, z] of [[0.06, 0.02], [-0.07, -0.03]]) { green.push(stalk(x, z, 0.44, 0.014), [new THREE.SphereGeometry(0.06, 6, 4).scale(0.5, 1.8, 0.25).translate(x + 0.03, 0.12, z), G1]);
      bloom.push([new THREE.CylinderGeometry(0.07, 0.04, 0.14, 7).translate(x, 0.5, z), W], [new THREE.SphereGeometry(0.045, 6, 4).translate(x, 0.435, z), W]); }
    return [partsGeo(THREE, green), partsGeo(THREE, bloom)];
  }
  if (kind === 'lavender') {
    const green = [], bloom = [];
    for (let k = 0; k < 7; k++) { const a = k * 0.9, r = 0.05 + (k % 3) * 0.03, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.32 + (k % 3) * 0.06;
      green.push([new THREE.CylinderGeometry(0.006, 0.01, h, 3).translate(0, h / 2, 0).rotateZ(x * 2).rotateX(-z * 2).translate(x, 0, z), G2]);
      bloom.push([new THREE.CylinderGeometry(0.022, 0.03, 0.16, 5).translate(0, h + 0.06, 0).rotateZ(x * 2).rotateX(-z * 2).translate(x, 0, z), W]); }
    green.push([ico(0.12, 0, 0.06, 0).scale(1, 0.5, 1), G1]);
    return [partsGeo(THREE, green), partsGeo(THREE, bloom)];
  }
  // daisy and cosmos: open flowers on thin stalks
  const tall = kind === 'cosmos' ? 0.55 : 0.36, green = [[ico(0.11, 0, 0.07, 0).scale(1, 0.55, 1), G1]], bloom = [];
  tops.forEach(([x, z], k) => { const h = tall + k * 0.04; green.push(stalk(x, z, h)); bloom.push(...disc(x, h, z, kind === 'cosmos' ? 0.085 : 0.075)); });
  return [partsGeo(THREE, green), partsGeo(THREE, bloom)];
}

// K: the kit from world.js; stat: merged scenery; dyn: instanced and moving things; bk(x, z, r): a blocker.
export function buildOrchard(THREE, K, stat, dyn, bk, low) {
  const { mat, mk, B, Cy, S, T, rng } = K, R = rng(91);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color(), e = new THREE.Euler();
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const inst = (geo, material, n, shadow = true) => { const im = new THREE.InstancedMesh(geo, material, n); im.castShadow = shadow; im.receiveShadow = true; dyn.add(im); return im; };
  const vmat = o => new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: 0.75 }, o));

  // ---------- the orchard ----------
  const trunkG = new THREE.CylinderGeometry(0.22, 0.34, 2.2, 6); trunkG.translate(0, 1.1, 0);
  const woody = ORCH_TREES.filter(t => t.kind !== 'banana');
  const trunks = inst(trunkG, mat(0x7a4c2a), woody.length);
  woody.forEach((t, k) => { m4.compose(v.set(t.x, -0.05, t.z), q.setFromAxisAngle(up, R() * 6.28), sc.set(t.s, t.s, t.s)); trunks.setMatrixAt(k, m4); });
  const fruitMesh = {}, fruitGeos = {}, fruitMat = vmat({ roughness: 0.45 });
  for (const kind of ORCHARD.rows) {
    const list = ORCH_TREES.filter(t => t.kind === kind);
    const crowns = inst(treeGeo(THREE, kind, R), vmat({ flatShading: kind !== 'banana', side: kind === 'banana' ? THREE.DoubleSide : THREE.FrontSide }), list.length);
    list.forEach((t, k) => { m4.compose(v.set(t.x, -0.05, t.z), q.setFromAxisAngle(up, (t.x * 1.7 + t.z) % 6.28), sc.set(t.s, t.s, t.s)); crowns.setMatrixAt(k, m4); bk(t.x, t.z, kind === 'banana' ? 0.4 : 0.5); });
    crowns.computeBoundingSphere();
    fruitGeos[kind] = fruitGeo(THREE, kind);
    const fm = inst(fruitGeos[kind], fruitMat, list.length * ORCHARD.max, false); fm.userData.slots = [];
    list.forEach((t, k) => { for (let s = 0; s < ORCHARD.max; s++) { fruitSlot(t, s, v); m4.compose(v, q.setFromEuler(e.set((R() - 0.5) * 0.5, R() * 6.28, (R() - 0.5) * 0.5)), sc.set(1, 1, 1)); fm.userData.slots.push(m4.clone()); fm.setMatrixAt(k * ORCHARD.max + s, m4); } t.row = k; });
    fm.computeBoundingSphere(); fruitMesh[kind] = fm;
  }
  trunks.computeBoundingSphere();
  // a signpost at the head of each row, painted with its fruit
  const FCOL = { apple: 0xd8323a, orange: 0xf6901e, peach: 0xffa07a, mango: 0xf5b335, pear: 0xc8d64a, banana: 0xf2d43a };
  for (const r of ORCH_ROWS) {
    mk(stat, B(0.12, 1.2, 0.12), 0x7a5233, [r.x, 0.6, r.z]);
    mk(stat, B(0.08, 0.6, 0.9), 0xd9b98a, [r.x + 0.08, 1.15, r.z]);
    mk(stat, Cy(0.2, 0.2, 0.04, 14), FCOL[r.kind], [r.x + 0.14, 1.15, r.z], [0, 0, Math.PI / 2]);
    bk(r.x, r.z, 0.3);
    // a basket of picked fruit by the sign
    mk(stat, Cy(0.28, 0.22, 0.25, 10), 0xb07c47, [r.x + 0.2, 0.13, r.z + 0.9]);
    for (let k = 0; k < 4; k++) mk(stat, S(0.09, 6, 5), FCOL[r.kind], [r.x + 0.2 + Math.cos(k * 1.6) * 0.12, 0.28, r.z + 0.9 + Math.sin(k * 1.6) * 0.12]);
  }

  // ---------- the flower garden ----------
  const edge = mat(0xb08a5a), soil = mat(0x6b4529);
  for (const bd of FLOWER_BEDS) {
    mk(stat, B(bd.hw * 2, 0.16, bd.hd * 2), soil, [bd.x, 0.06, bd.z]).castShadow = false;
    for (const s of [-1, 1]) { mk(stat, B(bd.hw * 2 + 0.24, 0.22, 0.12), edge, [bd.x, 0.11, bd.z + s * (bd.hd + 0.06)]); mk(stat, B(0.12, 0.22, bd.hd * 2), edge, [bd.x + s * (bd.hw + 0.06), 0.11, bd.z]); }
  }
  const COLS = 8, ROWS = 3;
  const flowerMesh = {};
  for (const kind of Object.keys(PLANT_COLS)) {
    const beds = FLOWER_BEDS.filter(b => b.kind === kind); if (!beds.length) continue;
    const [gg, bg] = plantGeo(THREE, kind), n = beds.length * COLS * ROWS;
    const gm = inst(gg, vmat({ flatShading: true }), n, false), bm = inst(bg, vmat({ roughness: 0.55 }), n, false);
    bm.userData.slots = []; bm.userData.green = gm; let k = 0;
    for (const bd of beds) {
      bd.first = k;
      // plant spots: the first row along the stand side holds the pickable ones, nearest the pet last
      const spots = [];
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        const lx = -bd.hw + 0.45 + c * ((bd.hw * 2 - 0.9) / (COLS - 1)) + (R() - 0.5) * 0.12, lz = -bd.hd + 0.4 + r * ((bd.hd * 2 - 0.8) / (ROWS - 1)) + (R() - 0.5) * 0.1;
        spots.push({ x: bd.x + lx, z: bd.z + lz });
      }
      const sd = s => Math.hypot(s.x - bd.stand.x, s.z - bd.stand.z);
      spots.sort((a, b2) => sd(a) - sd(b2));
      const front = spots.slice(0, GARDEN.max).sort((a, b2) => sd(b2) - sd(a)), rest = spots.slice(GARDEN.max);
      for (const p of [...front, ...rest]) {
        const s = 0.9 + R() * 0.3; m4.compose(v.set(p.x, 0.13, p.z), q.setFromAxisAngle(up, R() * 6.28), sc.set(s, s, s));
        gm.setMatrixAt(k, m4); bm.setMatrixAt(k, m4); bm.userData.slots.push(m4.clone());
        const pal = PLANT_COLS[kind]; bm.setColorAt(k, col.set(pal[Math.floor(R() * pal.length)])); k++;
      }
    }
    for (const im of [gm, bm]) { im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); }
    if (bm.instanceColor) bm.instanceColor.needsUpdate = true;
    flowerMesh[kind] = bm;
  }

  // the fountain: a round stone basin, a column with a bowl, water and a spray of drops
  const F = FOUNTAIN, stone = mat(0xd8d2c4), stone2 = mat(0xc2baa8);
  mk(stat, Cy(F.r, F.r + 0.15, 0.55, 32), stone, [F.x, 0.27, F.z]);
  mk(stat, T(F.r, 0.14), stone2, [F.x, 0.56, F.z], [Math.PI / 2, 0, 0]);
  const waterM = new THREE.MeshStandardMaterial({ color: 0x5fbfe8, roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.75 });
  mk(stat, Cy(F.r - 0.12, F.r - 0.12, 0.04, 32), waterM, [F.x, 0.5, F.z]).castShadow = false;
  mk(stat, Cy(0.22, 0.32, 1.5, 12), stone, [F.x, 0.9, F.z]);
  mk(stat, Cy(0.9, 0.5, 0.25, 20), stone, [F.x, 1.7, F.z]);
  mk(stat, Cy(0.78, 0.78, 0.03, 20), waterM, [F.x, 1.8, F.z]).castShadow = false;
  mk(stat, Cy(0.08, 0.12, 0.45, 8), stone2, [F.x, 2.0, F.z]);
  bk(F.x, F.z, F.r + 0.1);
  const DROPS = low ? 10 : 18;
  const drops = inst(new THREE.SphereGeometry(0.06, 6, 4), new THREE.MeshStandardMaterial({ color: 0xbfeaff, roughness: 0.1, transparent: true, opacity: 0.85 }), DROPS, false);
  const dropA = Array.from({ length: DROPS }, (_, k) => ({ a: (k / DROPS) * 6.28, ph: R() }));

  // benches round the fountain: white stone seat on two legs, with a wooden back
  for (const b of GARDEN_BENCHES) {
    const g = K.G(stat, [b.x, 0, b.z], [0, b.ry, 0]);
    mk(g, B(1.8, 0.1, 0.5), 0xb07c47, [0, 0.5, 0]); mk(g, B(1.8, 0.4, 0.08), 0xb07c47, [0, 0.85, -0.22]);
    [-0.75, 0.75].forEach(x => mk(g, B(0.14, 0.5, 0.45), stone2, [x, 0.25, 0]));
    bk(b.x, b.z, 0.7); bk(b.x + Math.cos(b.ry) * 0.7, b.z - Math.sin(b.ry) * 0.7, 0.45); bk(b.x - Math.cos(b.ry) * 0.7, b.z + Math.sin(b.ry) * 0.7, 0.45);
  }
  // a rose arch over the path into the garden from the farm road
  {
    const g = K.G(stat, [3.4, 0, F.z], [0, Math.PI / 2, 0]), white = mat(0xf2ede2);
    for (const s of [-1, 1]) { mk(g, B(0.14, 2.4, 0.14), white, [s * 1.2, 1.2, -0.3]); mk(g, B(0.14, 2.4, 0.14), white, [s * 1.2, 1.2, 0.3]); bk(3.4, F.z + s * 1.2, 0.25); }
    mk(g, T(1.2, 0.08, Math.PI), white, [0, 2.4, -0.3]); mk(g, T(1.2, 0.08, Math.PI), white, [0, 2.4, 0.3]);
    for (let k = 0; k < 26; k++) { const a = (k / 25) * Math.PI, rr = 1.2 + (R() - 0.5) * 0.15; mk(g, K.S(0.12, 6, 5), k % 2 ? 0x3f8a3a : 0x4f9e3e, [Math.cos(a) * rr, 2.4 + Math.sin(a) * rr - (a < 0.3 || a > 2.85 ? 0.4 + R() * 1.2 : 0), (R() - 0.5) * 0.7]);
      if (k % 2) mk(g, K.S(0.07, 6, 5), [0xff6fa0, 0xd81f3c, 0xffffff][k % 3], [Math.cos(a) * rr, 2.42 + Math.sin(a) * rr, (R() - 0.5) * 0.6]); }
  }
  // hedges along the garden's road side, with the opening for the path
  for (let z = 513; z < 548; z += 0.9) { if (Math.abs(z - F.z) < 1.8) continue; mk(stat, K.S(0.45, 7, 5), z % 1.8 < 0.9 ? 0x3f8a46 : 0x4a9a4e, [2.8, 0.38, z], null, [1, 0.85, 1]); bk(2.8, z, 0.4); }

  // butterflies: two wings each, flitting from bed to bed
  const NB = low ? 8 : 14, wingG = new THREE.CircleGeometry(0.11, 6); wingG.translate(0.1, 0, 0);
  const wingM = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.6 });
  const wl = inst(wingG, wingM, NB, false), wr = inst(wingG, wingM, NB, false);
  const BCOL = [0xffd23f, 0xff8fb5, 0x8fd3ff, 0xffffff, 0xff9a1a, 0xb08cff];
  const flies = Array.from({ length: NB }, (_, k) => { const b = FLOWER_BEDS[k % FLOWER_BEDS.length]; const c = BCOL[k % BCOL.length]; wl.setColorAt(k, col.set(c)); wr.setColorAt(k, col.set(c)); return { x: b.x, z: b.z, y: 0.8, tx: b.x, tz: b.z, ph: R() * 6, sp: 0.8 + R() * 0.6, t: 0 }; });
  for (const im of [wl, wr]) { im.frustumCulled = false; if (im.instanceColor) im.instanceColor.needsUpdate = true; }

  const step = (dt, t) => {
    for (let k = 0; k < DROPS; k++) { const d = dropA[k], f = (t * 0.7 + d.ph) % 1, r = 0.1 + f * 0.75;
      m4.makeTranslation(F.x + Math.cos(d.a) * r, 2.2 + f * 0.9 - f * f * 1.75, F.z + Math.sin(d.a) * r); drops.setMatrixAt(k, m4); }
    drops.instanceMatrix.needsUpdate = true;
    flies.forEach((b, k) => {
      b.t -= dt;
      if (b.t <= 0) { const bd = FLOWER_BEDS[Math.floor(Math.random() * FLOWER_BEDS.length)]; b.tx = bd.x + (Math.random() - 0.5) * bd.hw * 2; b.tz = bd.z + (Math.random() - 0.5) * bd.hd * 2; b.t = 4 + Math.random() * 6; }
      const dx = b.tx - b.x, dz = b.tz - b.z, d = Math.hypot(dx, dz) || 1, go = Math.min(d, b.sp * dt);
      b.x += dx / d * go + Math.sin(t * 2.3 + b.ph) * dt * 0.4; b.z += dz / d * go + Math.cos(t * 1.9 + b.ph) * dt * 0.4;
      b.y = 0.75 + Math.sin(t * 3 + b.ph) * 0.18 + Math.min(0.6, d * 0.08);
      const h = Math.atan2(dx, dz), flap = Math.sin(t * 22 + b.ph) * 0.9;
      q.setFromEuler(e.set(0, h, flap, 'YXZ')); m4.compose(v.set(b.x, b.y, b.z), q, sc.set(1, 1, 1)); wl.setMatrixAt(k, m4);
      q.setFromEuler(e.set(0, h + Math.PI, -flap, 'YXZ')); m4.compose(v, q, sc); wr.setMatrixAt(k, m4);
    });
    wl.instanceMatrix.needsUpdate = true; wr.instanceMatrix.needsUpdate = true;
  };

  // How many fruit hang on tree i, and flowers stand in bed b (the rest are hidden).
  const shown = { tree: {}, bed: {} };
  const setFruit = (i, n) => {
    const t = ORCH_TREES[i]; if (!t || shown.tree[i] === n) return; shown.tree[i] = n;
    const fm = fruitMesh[t.kind]; for (let s = 0; s < ORCHARD.max; s++) { const k = t.row * ORCHARD.max + s; fm.setMatrixAt(k, s < n ? fm.userData.slots[k] : zero); }
    fm.instanceMatrix.needsUpdate = true;
  };
  const setFlowers = (b, n) => {
    const bd = FLOWER_BEDS[b]; if (!bd || shown.bed[b] === n) return; shown.bed[b] = n;
    const bm = flowerMesh[bd.kind]; for (let s = 0; s < GARDEN.max; s++) { const k = bd.first + s; bm.setMatrixAt(k, s < n ? bm.userData.slots[k] : zero); }
    bm.instanceMatrix.needsUpdate = true;
  };
  // World position of the fruit or flower that goes next (slot n - 1 when n are left).
  const fruitPos = (i, n, out) => { const t = ORCH_TREES[i]; return out.setFromMatrixPosition(fruitMesh[t.kind].userData.slots[t.row * ORCHARD.max + Math.max(0, n - 1)]); };
  const flowerPos = (b, n, out) => { const bd = FLOWER_BEDS[b]; return out.setFromMatrixPosition(flowerMesh[bd.kind].userData.slots[bd.first + Math.max(0, n - 1)]).setY(0.55); };
  // A loose copy of a fruit or a bloom for the picking animation.
  const pieceOf = (type, key, b) => {
    if (type === 'fruit') return new THREE.Mesh(fruitGeos[key], fruitMat);
    const bd = FLOWER_BEDS[b], bm = flowerMesh[bd.kind], m = new THREE.Mesh(bm.geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }));
    bm.getColorAt(bd.first, col); m.material.color.copy(col); return m;
  };
  return { step, setFruit, setFlowers, fruitPos, flowerPos, pieceOf };
}
