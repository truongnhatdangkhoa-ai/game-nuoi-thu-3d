// Snow mountain: a big map of its own, far to the north of the garden. A long slope with pine woods,
// a chair lift up to the top, a log lodge at the bottom and three jumps on the run.
// The pet walks around the bottom, rides the lift up, and snowboards down under the player's control.
import { kit } from './world.js';

export const SNOW = {
  bounds: { minX: -46, maxX: 46, minZ: -330, maxZ: -133 },
  // the pet arrives near the lift, the camera turned so the bottom station and the slope both show
  arrive: { x: -13, z: -141 }, arriveYaw: 0.66,
  baseZ: -168, topZ: -320, top: 46,
  // the chair lift: the up line runs on the east cable (x + 1.3), the down line on the west one
  lift: { x: -28, zb: -158, zt: -326, stand: { x: -26.7, z: -155.2 } },
  start: { x: -22.5, z: -322.5 },
  kickers: [{ x: 1, z: -206 }, { x: 10, z: -248 }, { x: -6, z: -285 }],
  lodge: { x: 17, z: -148 },
};
// Chair colours on the lift: chair i has colour i % 6. The player picks one to sit in.
export const LIFT_COLORS = [
  { name: 'đỏ', hex: 0xe24b4b, css: '#e24b4b' }, { name: 'xanh dương', hex: 0x3f7fe0, css: '#3f7fe0' },
  { name: 'vàng', hex: 0xf2c21b, css: '#f2c21b' }, { name: 'xanh lá', hex: 0x3fb45a, css: '#3fb45a' },
  { name: 'hồng', hex: 0xff6fb0, css: '#ff6fb0' }, { name: 'tím', hex: 0x8a5cf0, css: '#8a5cf0' },
];
const sm = t => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
// How far up the slope a z is: 0 at the bottom flat, 1 at the top.
export function snowU(z) { return (SNOW.baseZ - z) / (SNOW.baseZ - SNOW.topZ); }
function kicker(dx, dz) {
  const side = 1 - sm((Math.abs(dx) - 2.8) / 1.2);
  if (side <= 0 || dz <= -6 || dz >= 1) return 0;
  // a curved ramp that kicks up to a lip, then a short steep drop back to the slope
  if (dz <= 0) { const q = (dz + 6) / 6; return 2.0 * q * q * side; }
  return 2.0 * (1 - dz) * side;
}
// Ground height at (x, z).
export function snowH(x, z) {
  const u = Math.min(1, Math.max(0, snowU(z)));
  let h = SNOW.top * (0.6 * (u - Math.sin(2 * Math.PI * u) / (2 * Math.PI)) + 0.4 * u);
  // soft rolls across the run
  h += 0.55 * Math.sin(x * 0.19 + z * 0.05) * Math.sin(z * 0.16 - x * 0.04) * sm(u * 6) * sm((1 - u) * 6);
  // the valley sides, the bank behind the top and the bank in front of the bottom flat
  const w = Math.max(0, Math.abs(x) - 30); h += w * w * 0.04 + w * 0.2;
  const back = Math.max(0, SNOW.topZ - 8 - z); h += back * back * 0.05;
  const front = Math.max(0, z + 131); h += front * front * 0.06;
  for (const k of SNOW.kickers) h += kicker(x - k.x, z - k.z);
  return h;
}
// The slope (dh/dx, dh/dz) at (x, z).
export function snowGrad(x, z, out = {}) {
  const e = 0.12;
  out.x = (snowH(x + e, z) - snowH(x - e, z)) / (2 * e);
  out.z = (snowH(x, z + e) - snowH(x, z - e)) / (2 * e);
  return out;
}
export function inSnow(x, z) { return z < -120; }

// Builds the mountain. Returns { group, terrain, block, lift, flakes, step(dt, t, camPos) }.
export function buildSnow(THREE, opt = {}) {
  const K = kit(THREE);
  const { mat, mk, S, B, Cy, Co, G, rng } = K;
  const low = !!opt.low, R = rng(31);
  const group = new THREE.Group(); group.name = 'snow';
  const stat = G(group), dyn = G(group);
  const block = [];
  const bk = (x, z, r) => block.push({ x, z, r });

  // ---------- ground ----------
  const X0 = -64, X1 = 64, Z0 = -350, Z1 = -122, res = low ? 1.6 : 1.0;
  const nx = Math.round((X1 - X0) / res), nz = Math.round((Z1 - Z0) / res);
  const tg = new THREE.PlaneGeometry(X1 - X0, Z1 - Z0, nx, nz); tg.rotateX(-Math.PI / 2); tg.translate((X0 + X1) / 2, 0, (Z0 + Z1) / 2);
  const tp = tg.attributes.position, tc = [], c = new THREE.Color();
  const white = new THREE.Color(0xf1f6fd), blue = new THREE.Color(0xc8d9f0), run = new THREE.Color(0xfbfdff), ramp = new THREE.Color(0xa9d4ff);
  for (let i = 0; i < tp.count; i++) {
    const x = tp.getX(i), z = tp.getZ(i);
    tp.setY(i, snowH(x, z));
    const n = Math.sin(x * 0.31 + z * 0.17) * Math.sin(z * 0.23 - x * 0.11);
    c.copy(white).lerp(blue, 0.3 + n * 0.25);
    // the groomed run in the middle is smoother and brighter, with faint lines down it
    if (Math.abs(x) < 20 && z < SNOW.baseZ + 4) c.lerp(run, 0.55 + 0.12 * Math.sin(x * 2.2));
    // the jumps are tinted blue so they show up from the top
    let kk = 0; for (const k of SNOW.kickers) kk = Math.max(kk, kicker(x - k.x, z - k.z));
    if (kk > 0.02) c.lerp(ramp, Math.min(0.6, 0.2 + kk * 0.3));
    tc.push(c.r, c.g, c.b);
  }
  tg.setAttribute('color', new THREE.Float32BufferAttribute(tc, 3)); tg.computeVertexNormals();
  const terrain = new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 }));
  terrain.receiveShadow = true; terrain.name = 'snowGround';
  group.add(terrain);

  // mountains far around, hazy in the fog
  const mt = G(stat);
  const peaks = [[-120, -420, 70, 95], [-40, -460, 85, 120], [60, -440, 75, 105], [140, -380, 60, 80], [-150, -300, 55, 70], [150, -260, 50, 65], [-140, -180, 45, 55], [130, -150, 40, 50],
    // the far side of the valley, seen when looking down the slope
    [-95, -45, 42, 60], [-25, -15, 50, 70], [50, -30, 46, 62], [115, -70, 40, 55], [0, 40, 60, 80]];
  for (const [x, z, h, r] of peaks) {
    // no fog on these: they keep a soft, far-away colour of their own
    const ry = R() * 3;
    mk(mt, Co(r, h, 7), mat(0xb4c4dc, { flatShading: true, fog: false }), [x, h / 2 - 4, z], [0, ry, 0]).castShadow = false;
    mk(mt, Co(r * 0.42, h * 0.42, 7), mat(0xf2f6fc, { flatShading: true, fog: false }), [x, h - h * 0.21 - 4 + 0.5, z], [0, ry, 0]).castShadow = false;
  }

  // ---------- pine woods (one instanced mesh each for trunks, needles and snow caps) ----------
  const trees = [];
  const free = (x, z) => {
    if (Math.abs(x) > 60 || z > -127 || z < -346) return false;
    if (Math.abs(x) < 21 && z < SNOW.baseZ + 2) return false; // the run
    if (Math.abs(x - SNOW.lift.x) < 5.5) return false; // under the lift
    if (z > SNOW.baseZ - 4 && Math.abs(x) < 34) return false; // the bottom flat
    if (z < SNOW.topZ + 2 && x > -36 && x < 22) return false; // the top flat
    for (const t of trees) if (Math.hypot(t.x - x, t.z - z) < 2.6) return false;
    return true;
  };
  const want = low ? 190 : 330;
  for (let i = 0; i < want * 8 && trees.length < want; i++) {
    const x = (R() * 2 - 1) * 60, z = -346 + R() * 220;
    // thicker near the run's edges and up the valley sides
    if (Math.abs(x) < 34 && R() < 0.25) continue;
    if (free(x, z)) trees.push({ x, z, s: 0.8 + R() * 0.75, ry: R() * 6.28 });
  }
  // a few pines dotted round the bottom flat
  for (const [x, z] of [[-36, -140], [-38, -150], [30, -138], [34, -160], [-14, -131], [26, -131]]) trees.push({ x, z, s: 0.9 + R() * 0.3, ry: R() * 6 });
  const foliage = (() => {
    const parts = [];
    [[1.9, 2.6, 2.2], [1.5, 2.2, 3.4], [1.0, 1.8, 4.5]].forEach(([r, h, y]) => { const g = new THREE.ConeGeometry(r, h, 8); g.translate(0, y, 0); parts.push(g.toNonIndexed()); });
    return parts;
  })();
  const caps = [[1.25, 0.9, 2.8], [1.0, 0.8, 3.9], [0.62, 0.8, 5.1]].map(([r, h, y]) => { const g = new THREE.ConeGeometry(r, h, 8); g.translate(0, y, 0); return g.toNonIndexed(); });
  const merge = list => { const out = new THREE.BufferGeometry(); const n = list.reduce((a, g) => a + g.attributes.position.count, 0); const p = new Float32Array(n * 3), nm = new Float32Array(n * 3); let o = 0; for (const g of list) { g.computeVertexNormals(); p.set(g.attributes.position.array, o * 3); nm.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; } out.setAttribute('position', new THREE.BufferAttribute(p, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nm, 3)); return out; };
  const trunkG = new THREE.CylinderGeometry(0.22, 0.32, 1.6, 6); trunkG.translate(0, 0.8, 0);
  const inst = (geo, m) => { const im = new THREE.InstancedMesh(geo, m, trees.length); im.castShadow = true; im.receiveShadow = true; dyn.add(im); return im; };
  const iT = inst(trunkG, mat(0x6b4426)), iF = inst(merge(foliage), mat(0x2f7a4a, { flatShading: true })), iC = inst(merge(caps), mat(0xffffff, { flatShading: true }));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  trees.forEach((t, i) => {
    t.y = snowH(t.x, t.z) - 0.15;
    m4.compose(new THREE.Vector3(t.x, t.y, t.z), q.setFromAxisAngle(up, t.ry), new THREE.Vector3(t.s, t.s, t.s));
    iT.setMatrixAt(i, m4); iF.setMatrixAt(i, m4); iC.setMatrixAt(i, m4);
    if (Math.abs(t.x) < 40) bk(t.x, t.z, 0.55 * t.s);
  });
  for (const im of [iT, iF, iC]) { im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); }

  // ---------- log lodge at the bottom ----------
  {
    const L = SNOW.lodge, g = G(stat, [L.x, 0, L.z], [0, -0.35, 0]);
    const log = mat(0x8a5a32), dark = mat(0x5e3a1e), snow = mat(0xffffff);
    for (let i = 0; i < 7; i++) {
      mk(g, Cy(0.22, 0.22, 7.0, 10), log, [0, 0.25 + i * 0.44, -2.4], [0, 0, Math.PI / 2]);
      mk(g, Cy(0.22, 0.22, 7.0, 10), log, [0, 0.25 + i * 0.44, 2.4], [0, 0, Math.PI / 2]);
      mk(g, Cy(0.22, 0.22, 5.2, 10), log, [-3.3, 0.47 + i * 0.44, 0], [Math.PI / 2, 0, 0]);
      mk(g, Cy(0.22, 0.22, 5.2, 10), log, [3.3, 0.47 + i * 0.44, 0], [Math.PI / 2, 0, 0]);
    }
    mk(g, B(6.4, 3.0, 4.6), mat(0xa8774a), [0, 1.5, 0]);
    // roof with a thick snow blanket, chimney, door, warm windows
    for (const s of [-1, 1]) {
      mk(g, B(7.8, 0.3, 3.5), dark, [0, 4.25, s * 1.35], [s * 0.62, 0, 0]);
      mk(g, B(7.9, 0.32, 3.4), snow, [0, 4.5, s * 1.45], [s * 0.62, 0, 0]);
    }
    mk(g, B(6.4, 1.6, 0.3), log, [0, 3.6, -2.35]); mk(g, B(6.4, 1.6, 0.3), log, [0, 3.6, 2.35]);
    mk(g, B(0.8, 2.2, 0.8), mat(0x9a9aa2), [2.1, 5.1, -0.6]); mk(g, B(0.95, 0.25, 0.95), snow, [2.1, 6.25, -0.6]);
    mk(g, B(1.3, 2.1, 0.12), dark, [0, 1.05, 2.66]);
    const glow = mat(0xffd77a, { emissive: 0xffb24a, emissiveIntensity: 0.8 });
    for (const x of [-2.1, 2.1]) { mk(g, B(1.1, 0.9, 0.1), glow, [x, 1.9, 2.66]); mk(g, B(1.3, 0.12, 0.2), snow, [x, 2.42, 2.7]); }
    for (const z of [-1.1, 1.1]) mk(g, B(0.1, 0.9, 1.1), glow, [3.56, 1.9, z]);
    // porch, bench and a rack of colourful snowboards
    mk(g, B(4.2, 0.2, 1.6), dark, [0, 0.1, 3.5]);
    mk(g, B(2.2, 0.12, 0.5), log, [-2.6, 0.55, 3.9]); for (const x of [-3.5, -1.7]) mk(g, B(0.12, 0.5, 0.4), dark, [x, 0.27, 3.9]);
    mk(g, B(2.6, 0.12, 0.12), dark, [2.6, 1.3, 3.5]); for (const x of [1.4, 3.8]) mk(g, Cy(0.06, 0.06, 1.3), dark, [x, 0.65, 3.5]);
    [0xff5f99, 0x3fb8ff, 0xffd23f, 0x7ed957].forEach((col, i) => mk(g, B(0.42, 1.5, 0.08), mat(col), [1.75 + i * 0.6, 0.78, 3.58], [-0.18, 0, 0]));
    bk(L.x, L.z, 4.0); bk(L.x + 1.2, L.z + 2.9, 1.6); bk(L.x - 1.6, L.z + 3.2, 1.4);
  }

  // ---------- snowmen, a sign, slalom flags, fence ----------
  const snowman = (x, z, s, ry) => {
    const g = G(stat, [x, snowH(x, z) - 0.05, z], [0, ry, 0], s), w = mat(0xffffff);
    mk(g, S(0.75, 20, 14), w, [0, 0.65, 0]); mk(g, S(0.55, 20, 14), w, [0, 1.6, 0]); mk(g, S(0.4, 20, 14), w, [0, 2.3, 0]);
    mk(g, Co(0.08, 0.45, 10), mat(0xff8a1c), [0, 2.3, 0.55], [Math.PI / 2, 0, 0]);
    for (const sx of [-0.14, 0.14]) mk(g, S(0.055, 10, 8), mat(0x1b2540), [sx, 2.42, 0.34]);
    for (const y of [1.45, 1.7, 1.95]) mk(g, S(0.05, 10, 8), mat(0x1b2540), [0, y, 0.53]);
    mk(g, Cy(0.32, 0.32, 0.08, 18), mat(0x1b2540), [0, 2.65, 0]); mk(g, Cy(0.22, 0.24, 0.42, 18), mat(0x1b2540), [0, 2.88, 0]);
    mk(g, T(0.42, 0.09, Math.PI * 2), mat(0xff4d5e), [0, 1.95, 0], [Math.PI / 2, 0, 0]);
    for (const s2 of [-1, 1]) mk(g, Cy(0.03, 0.04, 1.1, 6), mat(0x6b4426), [s2 * 0.8, 1.75, 0], [0, 0, s2 * 1.0]);
    bk(x, z, 0.9 * s);
  };
  const T = K.T;
  snowman(-6, -150, 1, 0.3); snowman(9, -136, 0.8, -0.4); snowman(-12, -162, 0.9, 0.8);
  {
    // a wooden sign with a little mountain painted on it
    const g = G(stat, [-3, 0, -143], [0, 0.2, 0]);
    for (const x of [-1.1, 1.1]) mk(g, Cy(0.1, 0.12, 2.4, 8), mat(0x6b4426), [x, 1.2, 0]);
    mk(g, B(2.8, 1.3, 0.14), mat(0x9a6a3a), [0, 1.9, 0]);
    mk(g, Co(0.7, 0.9, 3), mat(0x4f7fd0, { flatShading: true }), [-0.4, 1.85, 0.09]);
    mk(g, Co(0.55, 0.7, 3), mat(0x6fa0f0, { flatShading: true }), [0.5, 1.75, 0.09]);
    mk(g, B(2.9, 0.15, 0.3), mat(0xffffff), [0, 2.6, 0]);
    bk(-3, -143, 1.0);
  }
  // slalom flags down the run, red and blue in turn
  for (let i = 0; i < 10; i++) {
    const z = -300 + i * 12.5 + (i > 6 ? 4 : 0); if (SNOW.kickers.some(k => Math.abs(k.z - z) < 9)) continue;
    const x = (i % 2 ? 1 : -1) * (6 + (i % 3)), y = snowH(x, z), col = i % 2 ? 0x3f7bff : 0xff4d5e;
    mk(stat, Cy(0.04, 0.04, 1.8, 6), mat(0xffffff), [x, y + 0.9, z]);
    mk(stat, B(0.9, 0.6, 0.03), mat(col), [x + 0.45, y + 1.45, z]);
  }
  // jump kickers: a coloured lip and two marker poles each
  for (const k of SNOW.kickers) {
    const y = snowH(k.x, k.z - 0.12), gz = snowGrad(k.x, k.z - 0.3).z;
    mk(stat, B(5.8, 0.05, 0.3), mat(0x3fb8ff), [k.x, y + 0.01, k.z - 0.16], [-Math.atan(gz), 0, 0]);
    for (const s of [-1, 1]) { const px = k.x + s * 4.2, py = snowH(px, k.z); mk(stat, Cy(0.06, 0.06, 1.8, 6), mat(0xff8a1c), [px, py + 0.9, k.z]); mk(stat, S(0.14, 10, 8), mat(0xff8a1c), [px, py + 1.85, k.z]); }
  }
  // orange safety fence along the bottom edge of the run, with a gap in the middle
  for (let x = -20; x <= 20; x += 2.5) {
    if (Math.abs(x) < 11) continue;
    const z = SNOW.baseZ + 9, y = snowH(x, z);
    mk(stat, Cy(0.05, 0.05, 1.1, 6), mat(0x6b4426), [x, y + 0.55, z]);
    if (x + 2.5 <= 20 && Math.abs(x + 2.5) >= 11) mk(stat, B(2.5, 0.5, 0.04), mat(0xff8a1c), [x + 1.25, y + 0.75, z]);
  }

  // ---------- chair lift ----------
  const Lf = SNOW.lift, lift = { lines: [], chairs: [], speed: 9.5, gap: 9 };
  {
    const pts = [];
    const n = 11;
    for (let i = 0; i <= n; i++) {
      const z = Lf.zb + (Lf.zt - Lf.zb) * i / n, end = i === 0 || i === n;
      const gy = Math.max(snowH(Lf.x - 1.3, z), snowH(Lf.x + 1.3, z));
      pts.push({ z, y: gy + (end ? 2.15 : 5.4), gy });
    }
    for (const side of [1, -1]) {
      const line = pts.map(p => new THREE.Vector3(Lf.x + side * 1.3, p.y, p.z));
      if (side < 0) line.reverse();
      const len = [0]; for (let i = 1; i < line.length; i++) len.push(len[i - 1] + line[i].distanceTo(line[i - 1]));
      lift.lines.push({ pts: line, len, total: len[len.length - 1] });
      // the cable
      for (let i = 1; i < line.length; i++) {
        const a = line[i - 1], b = line[i], m = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, a.distanceTo(b), 5), mat(0x2b2b33));
        m.position.copy(a).lerp(b, 0.5); m.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize()); stat.add(m);
      }
    }
    // towers in between
    for (let i = 1; i < n; i++) {
      const p = pts[i], h = p.y - p.gy + 0.4;
      mk(stat, Cy(0.22, 0.3, h, 10), mat(0x9aa4b4, { metalness: 0.3 }), [Lf.x, p.gy + h / 2 - 0.3, p.z]);
      mk(stat, B(3.4, 0.22, 0.3), mat(0x7a8496, { metalness: 0.3 }), [Lf.x, p.y + 0.15, p.z]);
      for (const s of [-1, 1]) mk(stat, Cy(0.16, 0.16, 0.12, 12), mat(0x2b2b33), [Lf.x + s * 1.3, p.y + 0.02, p.z], [Math.PI / 2, 0, 0]);
      bk(Lf.x, p.z, 0.5);
    }
    // stations: a deck, posts and a roof over the big wheel
    for (const [z, dir] of [[Lf.zb, 1], [Lf.zt, -1]]) {
      const gy = snowH(Lf.x, z), g = G(stat, [Lf.x, gy, z]);
      mk(g, B(5.6, 0.3, 4.2), mat(0x8a5a32), [0, 0.15, 0]);
      for (const [x, zz] of [[-2.5, -1.8], [2.5, -1.8], [-2.5, 1.8], [2.5, 1.8]]) mk(g, Cy(0.14, 0.14, 3.6, 8), mat(0x7a8496), [x, 1.8, zz]);
      mk(g, B(6.4, 0.3, 5.0), mat(0xe24b4b), [0, 3.75, 0]); mk(g, B(6.5, 0.18, 5.1), mat(0xffffff), [0, 3.97, 0]);
      mk(g, Cy(1.35, 1.35, 0.18, 28), mat(0x5a6476, { metalness: 0.4 }), [0, 2.2, -dir * 0.6]);
      mk(g, B(0.3, 1.0, 0.3), mat(0x5a6476), [0, 2.75, -dir * 0.6]);
      // a small hut for the lift keeper
      mk(g, B(1.6, 2.0, 1.6), mat(0xffe9b0), [-3.6, 1.0, dir * 1.2]); mk(g, B(1.9, 0.25, 1.9), mat(0xe24b4b), [-3.6, 2.12, dir * 1.2]);
      mk(g, B(0.9, 0.6, 0.06), mat(0x9fd8ff), [-3.6, 1.3, dir * 1.2 + 0.81]);
      bk(Lf.x - 3.6, z + dir * 1.2, 1.3);
    }
    // chairs: seat, back, hanger and a foot bar, all instanced
    const total = lift.lines[0].total * 2, count = Math.floor(total / lift.gap);
    lift.loop = total; lift.count = count;
    const red = mat(0xffffff), grey = mat(0x5a6476, { metalness: 0.4 });
    const seat = new THREE.BoxGeometry(1.5, 0.12, 0.6); seat.translate(0, -1.6, 0);
    const back = new THREE.BoxGeometry(1.5, 0.6, 0.08); back.translate(0, -1.3, 0.3);
    const hang = new THREE.BoxGeometry(0.07, 1.6, 0.07); hang.translate(0, -0.8, 0.28);
    const bar = new THREE.BoxGeometry(1.4, 0.05, 0.05); bar.translate(0, -1.05, -0.45);
    lift.inst = [[seat, red], [back, red], [hang, grey], [bar, grey]].map(([g, m]) => { const im = new THREE.InstancedMesh(g, m, count); im.castShadow = true; im.frustumCulled = false; dyn.add(im); return im; });
    // each chair in its own colour (seat and back)
    const cc = new THREE.Color();
    for (let i = 0; i < count; i++) { cc.setHex(LIFT_COLORS[i % LIFT_COLORS.length].hex); lift.inst[0].setColorAt(i, cc); lift.inst[1].setColorAt(i, cc); }
    lift.inst[0].instanceColor.needsUpdate = lift.inst[1].instanceColor.needsUpdate = true;
    // an invisible box round the bottom station and the first chairs, so a tap anywhere there starts the lift
    const gyB = snowH(Lf.x, Lf.zb);
    lift.hit = new THREE.Mesh(new THREE.BoxGeometry(12, 7, 12), new THREE.MeshBasicMaterial({ visible: false }));
    lift.hit.position.set(Lf.x - 1, gyB + 3.2, Lf.zb + 0.5); dyn.add(lift.hit);
  }
  // A point on the lift loop at distance s (wrapping): the up line first, then the down line.
  const pv = new THREE.Vector3();
  lift.at = (s, out = new THREE.Vector3(), dir) => {
    const L = lift.lines[0].total; s = ((s % (2 * L)) + 2 * L) % (2 * L);
    const line = s < L ? lift.lines[0] : lift.lines[1], d = s < L ? s : s - L;
    let i = 1; while (i < line.len.length - 1 && line.len[i] < d) i++;
    const a = line.pts[i - 1], b = line.pts[i], k = (d - line.len[i - 1]) / (line.len[i] - line.len[i - 1]);
    out.lerpVectors(a, b, Math.min(1, Math.max(0, k)));
    if (dir) dir.subVectors(b, a).normalize();
    return out;
  };
  lift.chairS = (i, t) => i * lift.gap + t * lift.speed;
  lift.upLen = lift.lines[0].total;
  // The seat of chair i at time t, and the way it travels.
  lift.seat = (i, t, out, dir) => { lift.at(lift.chairS(i, t), out, dir); out.y -= 1.52; return out; };
  lift.hidden = -1;
  const d3 = new THREE.Vector3(), cq = new THREE.Quaternion();
  lift.update = t => {
    for (let i = 0; i < lift.count; i++) {
      lift.at(lift.chairS(i, t), pv, d3);
      cq.setFromAxisAngle(up, Math.atan2(-d3.x, -d3.z));
      m4.compose(pv, cq, new THREE.Vector3(1, 1, 1));
      for (const im of lift.inst) im.setMatrixAt(i, m4);
    }
    for (const im of lift.inst) { im.instanceMatrix.needsUpdate = true; if (!im.userData.bs) { im.computeBoundingSphere(); im.userData.bs = true; } }
  };
  lift.update(0);

  // ---------- falling snow round the camera ----------
  const nF = low ? 700 : 1600, fp = new Float32Array(nF * 3), BOX = { w: 60, h: 28 };
  for (let i = 0; i < nF; i++) { fp[i * 3] = (R() - 0.5) * BOX.w; fp[i * 3 + 1] = R() * BOX.h; fp[i * 3 + 2] = (R() - 0.5) * BOX.w; }
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(fp, 3));
  const flakes = new THREE.Points(fg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.13, transparent: true, opacity: 0.9, depthWrite: false }));
  flakes.frustumCulled = false; group.add(flakes);
  const fOff = new THREE.Vector3();
  const step = (dt, t, cam) => {
    lift.update(t);
    // flakes drift down and sideways; the box follows the camera, wrapping round
    fOff.set(Math.sin(t * 0.3) * 0.4 * dt, -1.1 * dt, Math.cos(t * 0.23) * 0.3 * dt);
    const a = fg.attributes.position.array;
    for (let i = 0; i < nF; i++) {
      let x = a[i * 3] + fOff.x, y = a[i * 3 + 1] + fOff.y + Math.sin(t * 2 + i) * 0.003, z = a[i * 3 + 2] + fOff.z;
      if (y < 0) y += BOX.h;
      a[i * 3] = x; a[i * 3 + 1] = y; a[i * 3 + 2] = z;
    }
    fg.attributes.position.needsUpdate = true;
    flakes.position.set(Math.floor(cam.x / BOX.w) * BOX.w, cam.y - BOX.h * 0.6, Math.floor(cam.z / BOX.w) * BOX.w);
    // wrap the box: draw it at the cell nearest the camera, shifting each flake into the camera's cell
    for (let i = 0; i < nF; i++) {
      const wx = a[i * 3] + flakes.position.x, wz = a[i * 3 + 2] + flakes.position.z;
      if (wx - cam.x > BOX.w / 2) a[i * 3] -= BOX.w; else if (cam.x - wx > BOX.w / 2) a[i * 3] += BOX.w;
      if (wz - cam.z > BOX.w / 2) a[i * 3 + 2] -= BOX.w; else if (cam.z - wz > BOX.w / 2) a[i * 3 + 2] += BOX.w;
    }
  };
  return { group, stat, dyn, terrain, block, lift, flakes, trees, step };
}
