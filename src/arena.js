// Bumper car arena: a big covered floor of its own, far south of the archery field.
// 30 by 22 metres of rubber-walled floor under a striped roof and a spark net, two round
// light pillars to drive around, stands on both sides and ten cars (the pet's and nine
// cars that drive themselves, wander and chase each other).
import { kit } from './world.js';

const CZ = 330;
export const ARENA = {
  bounds: { minX: -38, maxX: 38, minZ: 300, maxZ: 362 },
  arrive: { x: 0, z: 304 },
  // the floor: same shape as the garden's little one (centre, half sizes, gate, where to wait)
  A: { x: 0, z: CZ, hw: 15, hd: 11, gate: { x: 0, z: CZ - 11 + 0.75 }, stand: { x: 0, z: CZ - 11 - 2.2 } },
  pillars: [{ x: -7, z: CZ, r: 1.0 }, { x: 7, z: CZ, r: 1.0 }],
  net: 4.4,
  cars: 10,
};
export const inArena = (x, z, m = 0) => Math.abs(x - ARENA.A.x) < ARENA.A.hw + m && Math.abs(z - ARENA.A.z) < ARENA.A.hd + m;
// light tints over the yellow Meshy car so the cars are told apart
const TINT = [0xffffff, 0xff9a9a, 0xb8ffb0, 0xffb8f0, 0xffd0a0];
const CAR_COL = [0xffd23f, 0xff4f5e, 0x3fb8ff, 0x7ed957, 0xff8a3d, 0xb08cff, 0xff7eb6, 0x1fd6c8, 0xffffff, 0x6f84ff];

export function buildArena(THREE, opt = {}) {
  const K = kit(THREE);
  const { mat, mk, S, B, Cy, Co, T, G, rng } = K;
  const low = !!opt.low, R = rng(91), A = ARENA.A;
  const group = new THREE.Group(); group.name = 'arena';
  const stat = G(group), dyn = G(group);
  const block = [];
  const bk = (x, z, r) => block.push({ x, z, r });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), col = new THREE.Color();

  // ---------- ground: a lawn with a paved square in front of the gate ----------
  const X0 = -120, X1 = 120, Z0 = 250, Z1 = 420, res = low ? 3 : 2;
  const gg = new THREE.PlaneGeometry(X1 - X0, Z1 - Z0, Math.round((X1 - X0) / res), Math.round((Z1 - Z0) / res));
  gg.rotateX(-Math.PI / 2); gg.translate((X0 + X1) / 2, 0, (Z0 + Z1) / 2);
  const gp = gg.attributes.position, gc = [], c = new THREE.Color();
  const lawn = new THREE.Color(0x7cc95a), wild = new THREE.Color(0x8fbf55), dry = new THREE.Color(0xb3c768), pave = new THREE.Color(0xd8cdb8), pave2 = new THREE.Color(0xc9bca4);
  const hAt = (x, z) => { const far = Math.max(0, Math.abs(x) - 50, z - 372, 290 - z); return far > 0 ? Math.min(10, Math.pow(far / 26, 1.6) * 6) * (0.7 + 0.3 * Math.sin(x * 0.07 + z * 0.05)) : 0; };
  for (let i = 0; i < gp.count; i++) {
    const x = gp.getX(i), z = gp.getZ(i);
    const n = Math.sin(x * 0.13 + z * 0.07) * Math.sin(z * 0.11 - x * 0.05);
    c.copy(lawn).lerp(Math.abs(x) < 36 && z > 298 && z < 364 ? lawn : wild, 0.5).lerp(dry, Math.max(0, n) * 0.4);
    // paved: the square at the gate and a walk all round the arena
    const sq = Math.abs(x) < 10 && z > 301 && z < 318, ring = Math.abs(x) < 21 && z > 314 && z < 346;
    if (sq || ring) c.copy((Math.floor(x / 1.5) + Math.floor(z / 1.5)) % 2 ? pave : pave2);
    gp.setY(i, hAt(x, z));
    gc.push(c.r, c.g, c.b);
  }
  gg.setAttribute('color', new THREE.Float32BufferAttribute(gc, 3)); gg.computeVertexNormals();
  const ground = new THREE.Mesh(gg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  ground.receiveShadow = true; ground.name = 'arenaGround';
  group.add(ground);

  // ---------- the floor: dark blue with lane rings and stars ----------
  const w = A.hw * 2, d = A.hd * 2;
  mk(stat, B(w + 1.0, 0.1, d + 1.0), mat(0x2c3858, { roughness: 0.55 }), [A.x, 0.05, A.z]).castShadow = false;
  // a racing oval painted on the floor and a ring of stars
  const oval = (rx, rz, colr, wd) => { const n = 64, pts = []; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; pts.push([A.x + Math.cos(a) * rx, A.z + Math.sin(a) * rz, a]); }
    for (const [x, z, a] of pts) mk(stat, B(wd, 0.01, (2 * Math.PI * Math.max(rx, rz)) / n * 0.6), mat(colr), [x, 0.105, z], [0, -a, 0]).castShadow = false; };
  oval(11.5, 8, 0x6f84b5, 0.14); oval(5, 3.4, 0x6f84b5, 0.14);
  for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; mk(stat, new THREE.CircleGeometry(0.28, 5), mat([0xffd23f, 0xff7eb6, 0x3fb8ff][i % 3]), [A.x + Math.cos(a) * 13.2, 0.108, A.z + Math.sin(a) * 9.4], [-Math.PI / 2, 0, a]).castShadow = false; }
  // checkered start strip by the gate
  for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) mk(stat, B(0.5, 0.01, 0.5), mat((i + j) % 2 ? 0xffffff : 0x22252e), [A.x - 3.75 + i * 0.5, 0.107, A.z - A.hd + 2.2 + j * 0.5]).castShadow = false;

  // ---------- rubber walls: red and yellow, open at the gate on the south side ----------
  const wall = (x, z, len, along) => { const n = Math.max(1, Math.round(len / 1.0)); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n - 0.5;
    mk(stat, along ? B(len / n - 0.05, 0.42, 0.3) : B(0.3, 0.42, len / n - 0.05), mat(i % 2 ? 0xffd23f : 0xff4f5e, { roughness: 0.6 }), along ? [x + t * len, 0.31, z] : [x, 0.31, z + t * len]); } };
  const gw = 2.0, side = (w + 0.6 - gw) / 2, zS = A.z - A.hd - 0.25, zN = A.z + A.hd + 0.25, xW = A.x - A.hw - 0.25, xE = A.x + A.hw + 0.25;
  wall(A.x - gw / 2 - side / 2, zS, side, true); wall(A.x + gw / 2 + side / 2, zS, side, true);
  wall(A.x, zN, w + 0.6, true); wall(xW, A.z, d, false); wall(xE, A.z, d, false);
  // walkers stay out, except through the gate
  for (let x = A.x - A.hw; x <= A.x + A.hw; x += 1.2) { if (Math.abs(x - A.x) > gw / 2 + 0.5) bk(x, zS, 0.6); bk(x, zN, 0.6); }
  for (let z = A.z - A.hd; z <= A.z + A.hd; z += 1.2) { bk(xW, z, 0.6); bk(xE, z, 0.6); }

  // ---------- roof: posts round the floor, two light pillars, a spark net and a striped roof ----------
  const steel = mat(0xe8edf5, { metalness: 0.3, roughness: 0.4 }), roofA = mat(0xff4f5e), roofB = mat(0xfff4dc);
  const posts = [];
  for (const x of [-15.9, -8, 0, 8, 15.9]) for (const z of [zS - 0.5, zN + 0.5]) if (!(x === 0 && z < A.z)) posts.push([x, z]);
  for (const z of [A.z - 5.5, A.z + 5.5]) for (const x of [xW - 0.5, xE + 0.5]) posts.push([x, z]);
  for (const [x, z] of posts) { mk(stat, Cy(0.16, 0.2, 5.4, 10), steel, [x, 2.7, z]); bk(x, z, 0.35); }
  // the light pillars in the middle: round padded bases the cars bounce off
  for (const p of ARENA.pillars) {
    mk(stat, Cy(p.r, p.r * 1.05, 0.5, 24), mat(0xff7eb6, { roughness: 0.6 }), [p.x, 0.35, p.z]);
    mk(stat, Cy(p.r * 0.8, p.r * 0.8, 0.12, 24), mat(0xffd23f), [p.x, 0.66, p.z]);
    mk(stat, Cy(0.2, 0.24, 6.2, 10), steel, [p.x, 3.4, p.z]);
    for (let k = 0; k < 6; k++) mk(stat, S(0.12, 8, 6), mat(CAR_COL[k], { emissive: CAR_COL[k], emissiveIntensity: 0.8 }), [p.x + Math.cos(k) * 0.28, 1.1 + k * 0.45, p.z + Math.sin(k) * 0.28]).castShadow = false;
  }
  // spark net over the floor: one set of lines
  {
    const pts = [], y = ARENA.net;
    for (let x = A.x - A.hw; x <= A.x + A.hw + 0.01; x += 1.5) pts.push(x, y, A.z - A.hd, x, y, A.z + A.hd);
    for (let z = A.z - A.hd; z <= A.z + A.hd + 0.01; z += 1.5) pts.push(A.x - A.hw, y, z, A.x + A.hw, y, z);
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    stat.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x8a96b0 })));
    for (const s of [-1, 1]) { mk(stat, B(w + 1.2, 0.14, 0.14), steel, [A.x, y + 0.05, A.z + s * (A.hd + 0.2)]); mk(stat, B(0.14, 0.14, d + 1.2), steel, [A.x + s * (A.hw + 0.2), y + 0.05, A.z]); }
  }
  // a two-sided striped roof that rises to a ridge over the middle; it casts no shadow so the floor stays bright.
  // It is a group of its own so it can fade away while the camera looks down from above it.
  const roof = G(group), roofMats = [roofA, roofB, mat(0xe8edf5, { metalness: 0.3, roughness: 0.4 })];
  for (const m of roofMats) { m.transparent = true; m.opacity = 1; }
  {
    const n = 16, pw = (w + 3) / n, run = A.hd + 1.6, rise = 1.6, len = Math.hypot(run, rise), ang = Math.atan2(rise, run);
    for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
      const m = mk(roof, B(pw, 0.1, len), i % 2 ? roofA : roofB, [A.x - (w + 3) / 2 + pw / 2 + i * pw, 5.4 + rise / 2, A.z + s * run / 2], [s * ang, 0, 0]);
      m.castShadow = false;
    }
    mk(roof, B(w + 3.2, 0.24, 0.24), roofMats[2], [A.x, 5.42 + rise, A.z]).castShadow = false;
    // scalloped edges
    for (const s of [-1, 1]) for (let i = 0; i < 17; i++) mk(roof, Co(0.55, 0.6, 3), i % 2 ? roofA : roofB, [A.x - 16 + i * 2, 5.15, A.z + s * (run + 0.05)], [Math.PI, 0, 0]).castShadow = false;
    // string lights under the eaves
    const bulbs = []; for (const s of [-1, 1]) for (let x = -16; x <= 16; x += 0.8) bulbs.push([A.x + x, 4.95 + Math.sin((x + 16) / 0.8 * Math.PI / 5) * 0.08, A.z + s * (run - 0.3)]);
    const im = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 6, 5), mat(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.9 }), bulbs.length);
    bulbs.forEach(([x, y, z], i) => { m4.compose(v.set(x, y, z), q.identity(), new THREE.Vector3(1, 1, 1)); im.setMatrixAt(i, m4); im.setColorAt(i, col.set(CAR_COL[i % 8])); });
    im.instanceMatrix.needsUpdate = true; im.castShadow = false; dyn.add(im);
  }

  // ---------- stands on the east and west sides ----------
  for (const s of [-1, 1]) {
    const g = G(stat, [A.x + s * (A.hw + 4.2), 0, A.z]);
    for (let r = 0; r < 4; r++) {
      mk(g, B(1.0, 0.45 + r * 0.45, d - 2), mat(0x8a96b0), [s * r * 1.0, (0.45 + r * 0.45) / 2, 0]);
      mk(g, B(0.95, 0.08, d - 2), mat([0x3fb8ff, 0xff7eb6, 0xffd23f, 0x7ed957][r]), [s * r * 1.0, 0.49 + r * 0.45, 0]);
    }
    for (let z = -d / 2 + 1; z <= d / 2 - 1; z += 1.2) bk(A.x + s * (A.hw + 5.7), A.z + z, 1.9);
    // flags along the top row
    for (let z = -9; z <= 9; z += 3) { mk(g, Cy(0.04, 0.04, 1.6, 5), mat(0xffffff), [s * 3.2, 2.6, z]); mk(g, B(0.03, 0.4, 0.6), mat(CAR_COL[(z + 9) / 3 % 8 | 0]), [s * 3.2, 3.2, z + 0.3]); }
  }

  // ---------- the entrance: an arch with a bumper car sign, a ticket booth, benches ----------
  {
    const a = G(stat, [0, 0, 310]);
    for (const s of [-1, 1]) { mk(a, Cy(0.25, 0.3, 4.6, 10), mat(0x3fb8ff), [s * 3.0, 2.3, 0]); mk(a, S(0.36, 12, 10), mat(0xffd23f), [s * 3.0, 4.75, 0]); bk(s * 3.0, 310, 0.45); }
    mk(a, B(6.8, 1.1, 0.3), mat(0xff4f5e), [0, 4.2, 0]);
    // the sign: a little car seen from the side with a pole and a spark
    const sg = G(a, [0, 4.2, -0.17]);
    mk(sg, B(1.6, 0.42, 0.05), mat(0xffd23f), [0, -0.12, 0]); mk(sg, B(0.7, 0.3, 0.05), mat(0xffd23f), [-0.15, 0.2, 0]);
    for (const x of [-0.55, 0.55]) mk(sg, new THREE.CircleGeometry(0.17, 14), mat(0x22252e), [x, -0.36, -0.03], [0, Math.PI, 0]).castShadow = false;
    mk(sg, B(0.05, 0.6, 0.05), mat(0xffffff), [0.45, 0.42, 0]); mk(sg, new THREE.CircleGeometry(0.12, 5), mat(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.6 }), [0.45, 0.76, -0.03], [0, Math.PI, 0]).castShadow = false;
    for (const x of [-2.4, 2.4]) mk(sg, new THREE.CircleGeometry(0.16, 5), mat(0xffffff), [x, 0, -0.03], [0, Math.PI, 0.3]).castShadow = false;
    // ticket booth
    const tb = G(stat, [-7.5, 0, 314.5]);
    mk(tb, B(2.2, 2.2, 1.8), mat(0xfff4dc), [0, 1.1, 0]); mk(tb, B(1.4, 0.8, 0.05), mat(0x9fd8ff), [0, 1.4, -0.92]);
    mk(tb, Co(1.7, 0.9, 4), mat(0xff4f5e), [0, 2.65, 0], [0, Math.PI / 4, 0]); bk(-7.5, 314.5, 1.5);
    for (const [x, z] of [[7.5, 306], [-7.5, 306], [11, 312]]) { const b = G(stat, [x, 0, z]); mk(b, B(2.4, 0.12, 0.6), mat(0x3fb8ff), [0, 0.5, 0]); for (const sx of [-1, 1]) mk(b, B(0.1, 0.5, 0.5), mat(0x6e4524), [sx, 0.25, 0]); bk(x, z, 1.3); }
    // lamp posts along the walk to the gate
    for (const z of [305, 312]) for (const s of [-1, 1]) { mk(stat, Cy(0.06, 0.08, 3.2, 6), mat(0x3a3f4a), [s * 4.6, 1.6, z]); mk(stat, S(0.24, 10, 8), mat(0xfff2c0, { emissive: 0xfff2c0, emissiveIntensity: 0.6 }), [s * 4.6, 3.3, z]); bk(s * 4.6, z, 0.25); }
  }

  // ---------- trees and flowers around the arena (instanced) ----------
  const trees = [];
  const freeT = (x, z) => {
    if (Math.abs(x) < 25 && z > 300 && z < 350) return false;
    if (Math.abs(x) < 13 && z < 320) return false;
    if (Math.abs(x) > 95 || z < 262 || z > 400) return false;
    for (const t of trees) if (Math.hypot(t.x - x, t.z - z) < 3.4) return false;
    return true;
  };
  const want = low ? 110 : 200;
  for (let i = 0; i < want * 10 && trees.length < want; i++) { const x = (R() * 2 - 1) * 90, z = 264 + R() * 130; if (freeT(x, z)) trees.push({ x, z, s: 0.85 + R() * 0.7, ry: R() * 6.28, k: R() < 0.3 ? 1 : 0 }); }
  for (const t of trees) if (Math.abs(t.x) < 40 && t.z > 296 && t.z < 366) bk(t.x, t.z, 0.6);
  const trunkG = new THREE.CylinderGeometry(0.22, 0.34, 2.2, 6); trunkG.translate(0, 1.1, 0);
  const crown = (() => {
    const parts = [[0, 3.0, 0, 1.6], [0.8, 2.6, 0.3, 1.1], [-0.7, 2.7, -0.4, 1.15], [0.1, 3.9, -0.1, 1.05]].map(([x, y, z, r]) => { const g = new THREE.IcosahedronGeometry(r, 1); g.translate(x, y, z); return g.toNonIndexed(); });
    const out = new THREE.BufferGeometry(); const n = parts.reduce((a, g) => a + g.attributes.position.count, 0);
    const p = new Float32Array(n * 3); let o = 0; for (const g of parts) { p.set(g.attributes.position.array, o * 3); o += g.attributes.position.count; }
    out.setAttribute('position', new THREE.BufferAttribute(p, 3)); out.computeVertexNormals(); return out;
  })();
  [trees.filter(t => !t.k), trees.filter(t => t.k)].forEach((list, kk) => {
    if (!list.length) return;
    const iT = new THREE.InstancedMesh(trunkG, mat(0x7a4c2a), list.length), iC = new THREE.InstancedMesh(crown, mat(kk ? 0x9fd35a : 0x3f9a4a, { flatShading: true }), list.length);
    list.forEach((t, i) => { m4.compose(v.set(t.x, hAt(t.x, t.z) - 0.1, t.z), q.setFromAxisAngle(up, t.ry), new THREE.Vector3(t.s, t.s, t.s)); iT.setMatrixAt(i, m4); iC.setMatrixAt(i, m4); });
    for (const im of [iT, iC]) { im.castShadow = true; im.receiveShadow = true; im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); dyn.add(im); }
  });
  {
    const fc = [0xff7eb6, 0xffd23f, 0xffffff, 0xb08cff, 0xff8a3d], fG = new THREE.SphereGeometry(0.16, 8, 6), pts = [];
    for (let z = 302; z < 318; z += 1.3) for (const s of [-1, 1]) if (R() < 0.85) pts.push([s * (10.6 + R() * 0.8), z + R()]);
    for (let x = -21; x <= 21; x += 1.3) if (R() < 0.7) pts.push([x, 346.8 + R() * 0.6]);
    const im = new THREE.InstancedMesh(fG, mat(0xffffff), pts.length);
    pts.forEach(([x, z], i) => { m4.compose(v.set(x, 0.25, z), q.identity(), new THREE.Vector3(1, 1, 1)); im.setMatrixAt(i, m4); im.setColorAt(i, col.set(fc[i % fc.length])); });
    im.instanceMatrix.needsUpdate = true; im.castShadow = false; dyn.add(im);
  }

  // ---------- the cars: a built-in shape until the Meshy car is ready, a pole up to the net, a flag ----------
  const cars = [];
  for (let i = 0; i < ARENA.cars; i++) {
    const g = G(dyn), colr = CAR_COL[i];
    const fb = G(g);
    mk(fb, B(1.0, 0.32, 1.25), mat(colr, { roughness: 0.4 }), [0, 0.3, 0]);
    mk(fb, T(0.62, 0.1, Math.PI * 2), mat(0x22252e), [0, 0.22, 0], [Math.PI / 2, 0, 0]).scale.set(1, 1.25, 1);
    mk(fb, B(0.7, 0.4, 0.14), mat(colr), [0, 0.62, -0.42]); mk(fb, Cy(0.13, 0.13, 0.08, 12), mat(0x22252e), [0, 0.62, 0.3], [0.8, 0, 0]);
    mk(g, Cy(0.03, 0.03, ARENA.net - 0.9, 5), mat(0xcfd6e0), [0, 0.9 + (ARENA.net - 0.9) / 2, -0.5]);
    mk(g, B(0.03, 0.3, 0.42), mat(colr), [0, 1.9, -0.3]);
    // car i starts on a grid: two rows near the gate, the rest further in
    const row = Math.floor(i / 5), k = i % 5;
    const x = A.x - 8 + k * 4, z = A.z - A.hd + 3.6 + row * 3.4 + (k % 2) * 0.6;
    cars.push({ i, g, fb, x, z, h: 0, v: 0, turn: 0, bump: 0, col: colr });
    g.position.set(x, 0.1, z);
  }
  // swap each car's built-in shape for the Meshy car (the same copies the garden uses)
  const useModel = out => {
    if (!out || cars[0].model) return;
    const norm = out.userData.norm;
    for (const c of cars) {
      const m = G(c.g);
      for (const inst of out.children) {
        const mt = inst.material.clone(); mt.color = new THREE.Color(TINT[c.i % TINT.length]);
        const mesh = new THREE.Mesh(inst.geometry, mt);
        mesh.matrixAutoUpdate = false; mesh.matrix.copy(norm).multiply(inst.userData.node);
        mesh.castShadow = true; mesh.receiveShadow = true; m.add(mesh);
      }
      c.model = m; c.fb.visible = false;
    }
  };
  // fade the roof while the camera is above it and over the floor
  let roofA_ = 1;
  const fadeRoof = (cam, dt) => {
    const over = cam.y > 4.6 && Math.abs(cam.x - A.x) < A.hw + 4 && Math.abs(cam.z - A.z) < A.hd + 8;
    roofA_ += ((over ? 0 : 1) - roofA_) * Math.min(1, dt * 6);
    for (const m of roofMats) { m.opacity = roofA_; m.depthWrite = roofA_ > 0.95; }
    roof.visible = roofA_ > 0.02;
  };
  const place = c => { c.g.position.set(c.x, 0.1, c.z); c.g.rotation.y = c.h; };

  return { group, stat, dyn, ground, block, cars, place, useModel, roof, fadeRoof };
}
