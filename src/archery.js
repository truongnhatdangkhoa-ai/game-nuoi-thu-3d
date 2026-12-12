// Archery field: a wide meadow of its own, far to the south of the garden. A wooden shooting
// pavilion, five lanes with straw targets from 12 to 52 metres, a target that slides on a rail,
// balloons bobbing over the range and an earth bank at the back that stops the arrows.
// The pet stands at the line with a bow; the player taps where to shoot (or aims with the keys).
import { kit } from './world.js';

const LINE = 170;
export const ARCH = {
  bounds: { minX: -40, maxX: 40, minZ: 153, maxZ: 236 },
  arrive: { x: 0, z: 157 },
  line: LINE,
  lanes: [{ x: -20, d: 12, col: 0x7ed957 }, { x: -10, d: 20, col: 0x3fb8ff }, { x: 0, d: 30, col: 0xffd23f }, { x: 10, d: 40, col: 0xff8a3d }, { x: 20, d: 52, col: 0xff5f99 }],
  R: 1.2, cy: 1.4, tilt: 0.16,
  mover: { z: 228, x0: -26, x1: 26, speed: 3.2, R: 0.95 },
  berm: 240,
};
// rings from the outside in: white, black, blue, red, gold (two scores each)
const RING_COL = [0xf6f6f2, 0xf6f6f2, 0x2a2d36, 0x2a2d36, 0x2f8fe8, 0x2f8fe8, 0xe8403c, 0xe8403c, 0xffd23f, 0xffd23f];

export function inArchery(z) { return z > 120; }
// The shooting mark for a lane: the pet stands just behind the line, facing down the range.
export function laneMark(i) { return { x: ARCH.lanes[i].x, z: LINE - 0.9 }; }
export function nearestLane(x) { let b = 0; ARCH.lanes.forEach((l, i) => { if (Math.abs(l.x - x) < Math.abs(ARCH.lanes[b].x - x)) b = i; }); return b; }

export function buildArchery(THREE, opt = {}) {
  const K = kit(THREE);
  const { mat, mk, S, B, Cy, Co, T, G, rng } = K;
  const low = !!opt.low, R = rng(77);
  const group = new THREE.Group(); group.name = 'archery';
  const stat = G(group), dyn = G(group);
  const block = [];
  const bk = (x, z, r) => block.push({ x, z, r });

  // ---------- ground: mown stripes on the range, longer grass outside, a gravel path in ----------
  const X0 = -130, X1 = 130, Z0 = 100, Z1 = 380, res = low ? 3 : 2;
  const gg = new THREE.PlaneGeometry(X1 - X0, Z1 - Z0, Math.round((X1 - X0) / res), Math.round((Z1 - Z0) / res));
  gg.rotateX(-Math.PI / 2); gg.translate((X0 + X1) / 2, 0, (Z0 + Z1) / 2);
  const gp = gg.attributes.position, gc = [], c = new THREE.Color();
  const lawn = new THREE.Color(0x7cc95a), lawn2 = new THREE.Color(0x6bbb4d), wild = new THREE.Color(0x8fbf55), dry = new THREE.Color(0xb3c768), path = new THREE.Color(0xd9c39a);
  for (let i = 0; i < gp.count; i++) {
    const x = gp.getX(i), z = gp.getZ(i);
    const inRange = Math.abs(x) < 38 && z > 150 && z < 246;
    if (inRange) c.copy(Math.floor((z - LINE) / 4) % 2 ? lawn : lawn2);
    else { const n = Math.sin(x * 0.13 + z * 0.07) * Math.sin(z * 0.11 - x * 0.05); c.copy(wild).lerp(dry, 0.35 + n * 0.35); }
    // hills far away so the meadow does not end in a hard edge
    const far = Math.max(0, Math.abs(x) - 55, z - 285, 125 - z);
    let y = far > 0 ? Math.min(11, Math.pow(far / 30, 1.6) * 6) * (0.7 + 0.3 * Math.sin(x * 0.07 + z * 0.05)) : 0;
    if (Math.abs(x) < 2.2 && z < 165) { c.lerp(path, 0.85); y = 0; }
    gp.setY(i, y);
    gc.push(c.r, c.g, c.b);
  }
  gg.setAttribute('color', new THREE.Float32BufferAttribute(gc, 3)); gg.computeVertexNormals();
  const ground = new THREE.Mesh(gg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  ground.receiveShadow = true; ground.name = 'archGround';
  group.add(ground);
  // the white shooting line and short lane lines
  mk(stat, B(56, 0.02, 0.18), mat(0xffffff), [0, 0.03, LINE]).castShadow = false;
  for (const l of ARCH.lanes) for (const s of [-1, 1]) mk(stat, B(0.1, 0.02, 6), mat(0xffffff), [l.x + s * 4.5, 0.03, LINE + 3]).castShadow = false;

  // ---------- shooting pavilion: a wooden deck and roof along the line ----------
  {
    const wood = mat(0xa8743f), dark = mat(0x6e4524), roofA = mat(0xe8403c), roofB = mat(0xfff4dc);
    const g = G(stat, [0, 0, LINE - 3.2]);
    mk(g, B(54, 0.12, 4.4), mat(0xc79a62), [0, 0.06, 0]);
    for (let z = -2.0; z <= 2.0; z += 0.44) mk(g, B(54, 0.01, 0.035), mat(0x9a6e40), [0, 0.125, z]).castShadow = false;
    // posts stand between the lanes so they never block the view down a lane
    for (const x of [-25, -15, -5, 5, 15, 25]) for (const z of [-2, 2]) { mk(g, Cy(0.14, 0.16, 3.6, 10), wood, [x, 1.9, z]); bk(x, LINE - 3.2 + z, 0.25); }
    // striped canvas roof, sloped toward the back
    for (let i = 0; i < 16; i++) mk(g, B(54 / 16, 0.12, 5.2), i % 2 ? roofA : roofB, [-27 + 54 / 32 + i * 54 / 16, 3.85, 0], [-0.12, 0, 0]);
    mk(g, B(54.4, 0.2, 0.2), dark, [0, 3.62, 2.55]);
    // scalloped edge along the front
    for (let i = 0; i < 27; i++) mk(g, Co(0.5, 0.55, 3), i % 2 ? roofA : roofB, [-26 + i * 2, 3.4, 2.62], [Math.PI, 0, 0]).castShadow = false;
    // a bow rack and arrow barrels at the back of the deck
    for (const x of [-20, 20]) {
      mk(g, B(2.6, 0.12, 0.3), dark, [x, 1.5, -1.9]); mk(g, B(2.6, 0.12, 0.3), dark, [x, 0.7, -1.9]);
      for (let k = 0; k < 4; k++) mk(g, T(0.5, 0.04, Math.PI), mat([0x8a5a32, 0xc0392b, 0x2f6fd6, 0x2e8b57][k]), [x - 0.9 + k * 0.6, 1.1, -1.75], [0, Math.PI / 2, Math.PI / 2]);
    }
    for (const x of [-10, 10]) {
      const br = G(g, [x, 0.22, -1.6]);
      mk(br, Cy(0.35, 0.3, 0.8, 14), wood, [0, 0.4, 0]); mk(br, T(0.35, 0.04), dark, [0, 0.62, 0], [Math.PI / 2, 0, 0]);
      for (let k = 0; k < 7; k++) { const a = k * 0.9; mk(br, Cy(0.015, 0.015, 0.9, 5), mat(0xd9b77a), [Math.cos(a) * 0.15, 1.0, Math.sin(a) * 0.15], [Math.cos(a) * 0.15, 0, -Math.sin(a) * 0.15]); mk(br, B(0.02, 0.16, 0.12), mat([0xff5f99, 0x3fb8ff, 0xffd23f][k % 3]), [Math.cos(a) * 0.22, 1.38, Math.sin(a) * 0.22]); }
      bk(x, LINE - 4.8, 0.5); bk(x * 2, LINE - 5.1, 1.0);
    }
    // coloured bunting along the roof edge
    const pen = [0xff5f99, 0xffd23f, 0x3fb8ff, 0x7ed957, 0xff8a3d];
    for (let i = 0; i < 44; i++) mk(g, Co(0.2, 0.42, 3), mat(pen[i % 5]), [-25.8 + i * 1.2, 3.05, 2.72], [Math.PI, 0, 0]).castShadow = false;
  }

  // ---------- lane marks, flags and the targets ----------
  const targets = [];
  const ringGeo = [];
  for (let k = 0; k < 10; k++) { const r1 = ARCH.R * (1 - k / 10), r0 = ARCH.R * (1 - (k + 1) / 10); ringGeo.push(r0 > 0.001 ? new THREE.RingGeometry(r0, r1, 40) : new THREE.CircleGeometry(r1, 40)); }
  const makeTarget = (parent, x, y, z, scale) => {
    const g = G(parent, [x, y, z]);
    const face = G(g, [0, ARCH.cy * scale, 0], [ARCH.tilt, 0, 0], scale);
    mk(face, Cy(ARCH.R * 1.12, ARCH.R * 1.12, 0.42, 32), mat(0xd9b25a), [0, 0, 0.22], [Math.PI / 2, 0, 0]);
    mk(face, T(ARCH.R * 1.12, 0.05, Math.PI * 2), mat(0xb08a3a), [0, 0, -0.01]).castShadow = false;
    ringGeo.forEach((rg, k) => { const m = mk(face, rg, mat(RING_COL[k], { roughness: 0.7 }), [0, 0, -0.012 - k * 0.0015], [0, Math.PI, 0]); m.castShadow = false; });
    mk(face, S(0.03, 8, 6), mat(0x222222), [0, 0, -0.03]).castShadow = false;
    return { g, face };
  };
  ARCH.lanes.forEach((l, i) => {
    const z = LINE + l.d;
    const { g, face } = makeTarget(stat, l.x, 0, z, 1);
    // A-frame stand behind the straw
    for (const s of [-1, 1]) mk(g, B(0.14, 2.6, 0.14), mat(0x8a5a32), [s * 0.9, 1.1, 0.75], [0.42, 0, s * -0.1]);
    mk(g, B(2.2, 0.14, 0.14), mat(0x8a5a32), [0, 0.35, 0.35]);
    bk(l.x, z + 0.4, 1.3);
    targets.push({ face, lane: i, x: l.x, z, R: ARCH.R, moving: false });
    // lane flag beside the target and a coloured mark on the line
    const fg = G(stat, [l.x + 2.2, 0, z]);
    mk(fg, Cy(0.05, 0.05, 3.2, 6), mat(0xeeeeee), [0, 1.6, 0]); mk(fg, B(0.04, 0.55, 0.9), mat(l.col), [0, 2.85, 0.45]);
    mk(stat, B(1.4, 0.03, 0.5), mat(l.col), [l.x, 0.04, LINE - 0.4]).castShadow = false;
    // distance pegs every 10 m down the lane: one peg for each ten metres
    for (let d = 10; d < l.d - 2; d += 10) for (let k = 0; k < d / 10; k++) mk(stat, Cy(0.06, 0.06, 0.5, 6), mat(l.col), [l.x - 4.2 + k * 0.22, 0.25, LINE + d]);
  });

  // ---------- moving target on a rail ----------
  const M = ARCH.mover;
  for (const s of [-1, 1]) mk(stat, B(M.x1 - M.x0 + 6, 0.12, 0.12), mat(0x7a7f8a), [0, 0.35, M.z + s * 0.45]);
  for (let x = M.x0 - 3; x <= M.x1 + 3; x += 4) mk(stat, B(0.16, 0.4, 1.2), mat(0x6e4524), [x, 0.2, M.z]);
  const mv = makeTarget(dyn, 0, 0.45, M.z, M.R / ARCH.R);
  mk(mv.g, B(1.6, 0.25, 1.2), mat(0xe8403c), [0, 0.3, 0]);
  for (const s of [-1, 1]) mk(mv.g, B(0.1, 1.1, 0.1), mat(0x6e4524), [s * 0.5, 0.75, 0.25]);
  const mover = { face: mv.face, g: mv.g, lane: -1, x: 0, z: M.z, R: M.R, moving: true };
  targets.push(mover);

  // ---------- balloons over the range ----------
  const balloons = [];
  const BCOL = [0xff5f99, 0xffd23f, 0x3fb8ff, 0x7ed957, 0xff8a3d, 0xb08cff, 0xff4d5e, 0x1fd6c8, 0xffffff];
  const bG = new THREE.SphereGeometry(0.42, 18, 14); bG.scale(1, 1.18, 1);
  for (let i = 0; i < (low ? 7 : 10); i++) {
    const b = G(dyn);
    mk(b, bG, mat(BCOL[i % BCOL.length], { roughness: 0.35 }), [0, 0, 0]);
    mk(b, Co(0.08, 0.12, 6), mat(BCOL[i % BCOL.length]), [0, -0.52, 0], [Math.PI, 0, 0]);
    const str = mk(b, Cy(0.008, 0.008, 1.6, 4), mat(0xffffff), [0, -1.35, 0]); str.castShadow = false;
    const home = { x: -28 + (i / ((low ? 7 : 10) - 1)) * 56 + (R() - 0.5) * 4, z: LINE + 24 + R() * 30, y: 3.2 + R() * 3.6, ph: R() * 6 };
    balloons.push({ g: b, home, popped: 0, r: 0.6 });
  }

  // ---------- earth bank and hay at the back ----------
  {
    const bm = mk(stat, new THREE.CylinderGeometry(5, 5, 84, 24, 1, false, 0, Math.PI), mat(0x5fa845, { flatShading: true }), [0, 0, ARCH.berm + 2], [0, 0, Math.PI / 2]);
    bm.scale.set(1, 1, 0.9);
    for (let x = -38; x <= 38; x += 2.4) { mk(stat, B(2.3, 1.1, 1.2), mat(0xe0bd62), [x, 0.55, ARCH.berm - 4.2], [0, (R() - 0.5) * 0.1, 0]); if (R() < 0.5) mk(stat, B(2.2, 1.0, 1.1), mat(0xd6b058), [x + 0.8, 1.6, ARCH.berm - 4.1]); }
    for (let x = -38; x <= 38; x += 4) bk(x, ARCH.berm - 4.2, 1.6);
  }

  // ---------- fence, entrance arch, benches, flags, windsock, scoreboard ----------
  {
    const fw = mat(0xf0e2c4), fd = mat(0xc79a62);
    const fence = (x1, z1, x2, z2) => {
      const len = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.round(len / 2.4)), ang = -Math.atan2(z2 - z1, x2 - x1);
      for (let i = 0; i <= n; i++) { const t = i / n; mk(stat, B(0.16, 1.0, 0.16), fd, [x1 + (x2 - x1) * t, 0.5, z1 + (z2 - z1) * t]); }
      for (const h of [0.4, 0.8]) mk(stat, B(len, 0.1, 0.06), fw, [(x1 + x2) / 2, h, (z1 + z2) / 2], [0, ang, 0]);
    };
    fence(-41, 152, -41, 247); fence(41, 152, 41, 247); fence(-41, 152, -3, 152); fence(3, 152, 41, 152);
    // entrance arch with a bow and target sign
    const a = G(stat, [0, 0, 152]);
    for (const s of [-1, 1]) { mk(a, Cy(0.22, 0.26, 4.4, 10), mat(0x8a5a32), [s * 2.6, 2.2, 0]); mk(a, S(0.32, 12, 10), mat(0xffd23f), [s * 2.6, 4.5, 0]); }
    mk(a, B(6.0, 0.9, 0.25), mat(0x2e8b57), [0, 4.0, 0]);
    const sign = G(a, [0, 4.0, -0.16]);
    [0xf6f6f2, 0x2a2d36, 0x2f8fe8, 0xe8403c, 0xffd23f].forEach((col, k) => mk(sign, new THREE.CircleGeometry(0.38 - k * 0.07, 24), mat(col), [-1.6, 0, -0.002 - k * 0.002], [0, Math.PI, 0]).castShadow = false);
    mk(sign, T(0.5, 0.05, Math.PI), mat(0xffffff), [1.4, 0, -0.03], [0, 0, -Math.PI / 2]);
    mk(sign, B(1.3, 0.05, 0.05), mat(0xffffff), [1.6, 0, -0.03]);
    bk(-2.6, 152, 0.4); bk(2.6, 152, 0.4);
    // spectator benches on both sides of the deck
    for (const [x, z] of [[-34, 160], [-34, 165], [34, 160], [34, 165]]) {
      const b = G(stat, [x, 0, z]);
      mk(b, B(3.2, 0.14, 0.7), mat(0x3fb8ff), [0, 0.55, 0]); mk(b, B(3.2, 0.6, 0.12), mat(0x3fb8ff), [0, 0.95, x < 0 ? -0.35 : 0.35]);
      for (const s of [-1.3, 1.3]) mk(b, B(0.12, 0.55, 0.6), mat(0x6e4524), [s, 0.27, 0]);
      bk(x, z, 1.6);
    }
    // pennant poles down both sides of the range
    const pen = [0xff5f99, 0xffd23f, 0x3fb8ff, 0x7ed957, 0xff8a3d, 0xb08cff];
    for (let z = 176, i = 0; z <= 232; z += 8, i++) for (const s of [-1, 1]) {
      const p = G(stat, [s * 37, 0, z]);
      mk(p, Cy(0.07, 0.07, 4.6, 6), mat(0xffffff), [0, 2.3, 0]); mk(p, S(0.12, 8, 6), mat(0xffd23f), [0, 4.65, 0]);
      mk(p, B(0.04, 0.7, 1.3), mat(pen[(i + (s > 0 ? 3 : 0)) % 6]), [0, 4.1, 0.65]);
      bk(s * 37, z, 0.3);
    }
    // a windsock beside the line
    const w = G(stat, [30, 0, 173]);
    mk(w, Cy(0.06, 0.06, 5, 6), mat(0xdddddd), [0, 2.5, 0]);
    const sock = G(w, [0, 4.8, 0], [0, 0.6, 0]);
    for (let k = 0; k < 4; k++) mk(sock, Cy(0.28 - k * 0.04, 0.24 - k * 0.04, 0.4, 12, 1, true), mat(k % 2 ? 0xffffff : 0xff6a2a, { side: THREE.DoubleSide }), [0, -0.05 * k, 0.25 + k * 0.4], [Math.PI / 2 + 0.15, 0, 0]);
    bk(30, 173, 0.3);
    // scoreboard: a green board with coloured score lights
    const sb = G(stat, [-29, 0, 174], [0, 0.45, 0]);
    for (const s of [-1, 1]) mk(sb, B(0.2, 3.2, 0.2), mat(0x6e4524), [s * 1.8, 1.6, 0]);
    mk(sb, B(4.0, 2.0, 0.2), mat(0x2e6b4a), [0, 2.4, 0]);
    for (let r = 0; r < 3; r++) for (let k = 0; k < 5; k++) mk(sb, B(0.5, 0.36, 0.05), mat(RING_COL[9 - k * 2], { emissive: RING_COL[9 - k * 2], emissiveIntensity: 0.25 }), [-1.4 + k * 0.7, 3.0 - r * 0.55, -0.12]).castShadow = false;
    bk(-29, 174, 2.0);
    // hay bales and pumpkins scattered by the gate
    for (const [x, z, ry] of [[-9, 156, 0.3], [9, 156, -0.2], [-12, 158, 1.2], [13, 159, 0.8]]) { mk(stat, Cy(0.65, 0.65, 1.2, 16), mat(0xe0bd62), [x, 0.65, z], [Math.PI / 2, ry, 0]); bk(x, z, 0.8); }
  }

  // ---------- round trees all around the field (instanced) ----------
  const trees = [];
  const freeT = (x, z) => {
    if (Math.abs(x) < 44 && z > 148 && z < 250) return false;
    if (Math.abs(x) < 6 && z < 152) return false;
    if (Math.abs(x) > 100 || z < 118 || z > 300) return false;
    for (const t of trees) if (Math.hypot(t.x - x, t.z - z) < 3.4) return false;
    return true;
  };
  const want = low ? 120 : 220;
  for (let i = 0; i < want * 10 && trees.length < want; i++) {
    const x = (R() * 2 - 1) * 95, z = 120 + R() * 175;
    if (Math.abs(x) > 70 && R() < 0.5) continue;
    if (freeT(x, z)) trees.push({ x, z, s: 0.85 + R() * 0.7, ry: R() * 6.28, k: R() < 0.3 ? 1 : 0 });
  }
  const trunkG = new THREE.CylinderGeometry(0.22, 0.34, 2.2, 6); trunkG.translate(0, 1.1, 0);
  const crown = (() => {
    const parts = [[0, 3.0, 0, 1.6], [0.8, 2.6, 0.3, 1.1], [-0.7, 2.7, -0.4, 1.15], [0.1, 3.9, -0.1, 1.05]].map(([x, y, z, r]) => { const g = new THREE.IcosahedronGeometry(r, 1); g.translate(x, y, z); return g.toNonIndexed(); });
    const out = new THREE.BufferGeometry(); const n = parts.reduce((a, g) => a + g.attributes.position.count, 0);
    const p = new Float32Array(n * 3); let o = 0; for (const g of parts) { p.set(g.attributes.position.array, o * 3); o += g.attributes.position.count; }
    out.setAttribute('position', new THREE.BufferAttribute(p, 3)); out.computeVertexNormals(); return out;
  })();
  const kinds = [trees.filter(t => !t.k), trees.filter(t => t.k)];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3();
  const hAt = (x, z) => { const far = Math.max(0, Math.abs(x) - 55, z - 285, 125 - z); return far > 0 ? Math.min(11, Math.pow(far / 30, 1.6) * 6) * (0.7 + 0.3 * Math.sin(x * 0.07 + z * 0.05)) : 0; };
  kinds.forEach((list, kk) => {
    if (!list.length) return;
    const iT = new THREE.InstancedMesh(trunkG, mat(0x7a4c2a), list.length), iC = new THREE.InstancedMesh(crown, mat(kk ? 0x9fd35a : 0x3f9a4a, { flatShading: true }), list.length);
    list.forEach((t, i) => { m4.compose(v.set(t.x, hAt(t.x, t.z) - 0.1, t.z), q.setFromAxisAngle(up, t.ry), new THREE.Vector3(t.s, t.s, t.s)); iT.setMatrixAt(i, m4); iC.setMatrixAt(i, m4); });
    for (const im of [iT, iC]) { im.castShadow = true; im.receiveShadow = true; im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); dyn.add(im); }
  });
  // flower clumps along the fence
  {
    const fc = [0xff7eb6, 0xffd23f, 0xffffff, 0xb08cff, 0xff8a3d], fG = new THREE.SphereGeometry(0.16, 8, 6);
    const pts = [];
    for (let z = 156; z < 244; z += 1.6) for (const s of [-1, 1]) if (R() < 0.8) pts.push([s * (42 + R() * 1.2), z + R()]);
    for (let x = -40; x < 40; x += 1.4) if (Math.abs(x) > 4 && R() < 0.8) pts.push([x, 150.4 + R() * 0.8]);
    const im = new THREE.InstancedMesh(fG, mat(0xffffff), pts.length); const col = new THREE.Color();
    pts.forEach(([x, z], i) => { m4.compose(v.set(x, 0.25, z), q.identity(), new THREE.Vector3(1, 1, 1)); im.setMatrixAt(i, m4); im.setColorAt(i, col.set(fc[i % fc.length])); });
    im.instanceMatrix.needsUpdate = true; im.castShadow = false; dyn.add(im);
  }

  // ---------- arrows ----------
  const arrowGeo = (() => {
    const shaft = new THREE.CylinderGeometry(0.018, 0.018, 0.78, 5); shaft.rotateX(Math.PI / 2);
    return shaft;
  })();
  const headGeo = new THREE.ConeGeometry(0.04, 0.12, 6); headGeo.rotateX(Math.PI / 2); headGeo.translate(0, 0, 0.45);
  const fletch = new THREE.BoxGeometry(0.005, 0.09, 0.16); fletch.translate(0, 0.05, -0.3);
  const makeArrow = col => {
    const a = new THREE.Group();
    mk(a, arrowGeo, mat(0xd9b77a)).castShadow = false; mk(a, headGeo, mat(0x9aa0aa, { metalness: 0.5, roughness: 0.4 })).castShadow = false;
    for (let k = 0; k < 3; k++) { const f = mk(a, fletch, mat(col)); f.rotation.z = k * Math.PI * 2 / 3; f.castShadow = false; }
    return a;
  };
  const arrows = [], flying = [];
  const trailM = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 });
  const G9 = 9.8;
  // hit test for one flight step from p0 to p1; returns the first thing hit
  const P0 = new THREE.Vector3(), Pn = new THREE.Vector3(), Pc = new THREE.Vector3(), tmp = new THREE.Vector3();
  const hitTest = (p0, p1) => {
    let best = null;
    const seg = tmp.subVectors(p1, p0), L = seg.length();
    for (const tg of targets) {
      tg.face.updateWorldMatrix(true, false);
      Pc.setFromMatrixPosition(tg.face.matrixWorld);
      Pn.set(0, 0, -1).transformDirection(tg.face.matrixWorld);
      const den = seg.dot(Pn); if (Math.abs(den) < 1e-6) continue;
      const t = P0.subVectors(Pc, p0).dot(Pn) / den; if (t < 0 || t > 1) continue;
      const hp = p0.clone().addScaledVector(seg, t), r = hp.distanceTo(Pc) / (tg.R);
      if (r > 1.12) continue;
      if (!best || t < best.t) best = { t, kind: 'target', tg, point: hp, r, score: r > 1 ? 0 : Math.min(10, 10 - Math.floor(r * 10)) };
    }
    for (const b of balloons) {
      if (b.popped > 0) continue;
      const c0 = b.g.position, f = P0.subVectors(p0, c0), bq = 2 * f.dot(seg), cq = f.dot(f) - b.r * b.r, aq = L * L, disc = bq * bq - 4 * aq * cq;
      if (disc < 0) continue;
      const t = (-bq - Math.sqrt(disc)) / (2 * aq); if (t < 0 || t > 1) continue;
      if (!best || t < best.t) best = { t, kind: 'balloon', b, point: p0.clone().addScaledVector(seg, t) };
    }
    if (!best) {
      // the earth bank, the hay, then the grass
      if (p1.z > ARCH.berm - 4.8 && p1.y < (p1.z > ARCH.berm - 3.6 ? 4.6 : 1.8) && Math.abs(p1.x) < 42) best = { t: 1, kind: 'bank', point: p1.clone() };
      else if (p1.y < 0.02) { const t = p0.y / Math.max(1e-6, p0.y - p1.y); best = { t, kind: 'ground', point: p0.clone().addScaledVector(seg, t) }; best.point.y = 0.02; }
    }
    return best;
  };
  // Shoot from a point to an aim point. spread: how far (m) off the arrow may land at the aim.
  const shoot = (from, aim, spread, col = 0xff5f99) => {
    const to = aim.clone();
    if (spread > 0) { const a = R() * 6.28, r = spread * Math.sqrt(R()); to.x += Math.cos(a) * r; to.y += Math.sin(a) * r * 0.8; }
    const d = Math.hypot(to.x - from.x, to.z - from.z), sp = 42, T0 = Math.max(0.05, d / sp);
    const vel = new THREE.Vector3((to.x - from.x) / T0, (to.y - from.y + 0.5 * G9 * T0 * T0) / T0, (to.z - from.z) / T0);
    const mesh = makeArrow(col); mesh.position.copy(from); dyn.add(mesh);
    const tg = new THREE.BufferGeometry().setFromPoints([from.clone(), from.clone()]); const trail = new THREE.Line(tg, trailM); dyn.add(trail);
    const a = { mesh, vel, pos: from.clone(), t: 0, trail, tail: from.clone() };
    flying.push(a); arrows.push(a);
    while (arrows.length > 40) { const old = arrows.shift(); dyn.remove(old.mesh); if (old.trail) dyn.remove(old.trail); const fi = flying.indexOf(old); if (fi >= 0) flying.splice(fi, 1); }
    return a;
  };
  const clearArrows = () => { for (const a of arrows) { dyn.remove(a.mesh); if (a.trail) dyn.remove(a.trail); } arrows.length = 0; flying.length = 0; };
  const fwd = new THREE.Vector3(0, 0, 1), dirv = new THREE.Vector3();
  let onHit = null;
  // where a balloon bobs to at time t
  const balloonAt = (b, t, v) => v.set(b.home.x + Math.sin(t * 0.5 + b.home.ph) * 0.6, b.home.y + Math.sin(t * 1.1 + b.home.ph) * 0.35, b.home.z);
  // where the rail target is at time t (it slides x0 → x1 and back)
  const moverX = t => { const span = M.x1 - M.x0, ph = (t * M.speed) % (span * 2); return M.x0 + (ph < span ? ph : span * 2 - ph); };

  const step = (dt, t) => {
    // the rail target slides back and forth, the balloons bob and come back after a pop
    const mx = moverX(t);
    const dx = mx - mover.g.position.x; mover.g.position.x = mx; mover.x = mx;
    for (const a of arrows) if (a.on === mover) a.mesh.position.x += dx;
    for (const b of balloons) {
      if (b.popped > 0) { b.popped -= dt; b.g.visible = b.popped <= 0; if (b.popped <= 0) b.popped = 0; continue; }
      balloonAt(b, t, b.g.position);
      b.g.rotation.z = Math.sin(t * 0.9 + b.home.ph) * 0.12;
    }
    for (let i = flying.length - 1; i >= 0; i--) {
      const a = flying[i];
      a.t += dt;
      const p0 = a.pos.clone();
      a.vel.y -= G9 * dt;
      a.pos.addScaledVector(a.vel, dt);
      const hit = hitTest(p0, a.pos);
      dirv.copy(a.vel).normalize();
      a.mesh.quaternion.setFromUnitVectors(fwd, dirv);
      if (hit) {
        a.mesh.position.copy(hit.point).addScaledVector(dirv, hit.kind === 'target' ? -0.2 : hit.kind === 'balloon' ? 0 : -0.3);
        flying.splice(i, 1);
        if (a.trail) { dyn.remove(a.trail); a.trail = null; }
        if (hit.kind === 'target') a.on = hit.tg;
        if (hit.kind === 'balloon') { hit.b.popped = 6; hit.b.g.visible = false; a.vel.multiplyScalar(0.8); a.popped = true; flying.push(a); a.pos.copy(hit.point).addScaledVector(dirv, 0.6); a.trail = null; }
        if (onHit) onHit(hit, a);
        continue;
      }
      a.mesh.position.copy(a.pos);
      // a short white streak behind the flying arrow
      if (a.trail) { const tp = a.trail.geometry.attributes.position; a.tail.lerp(a.pos, Math.min(1, dt * 9)); tp.setXYZ(0, a.tail.x, a.tail.y, a.tail.z); tp.setXYZ(1, a.pos.x, a.pos.y, a.pos.z); tp.needsUpdate = true; a.trail.geometry.computeBoundingSphere(); }
      if (a.t > 6 || a.pos.y < -2) { flying.splice(i, 1); if (a.trail) { dyn.remove(a.trail); a.trail = null; } }
    }
  };

  // things a tap can aim at: target faces and balloons, then the ground
  const hittables = () => [...targets.map(t => t.face), ...balloons.filter(b => b.popped <= 0).map(b => b.g)];
  return {
    group, stat, dyn, ground, block, targets, balloons, step, shoot, clearArrows, hittables, moverX, balloonAt,
    get flying() { return flying.length; },
    set onHit(f) { onHit = f; },
    makeArrow,
  };
}
