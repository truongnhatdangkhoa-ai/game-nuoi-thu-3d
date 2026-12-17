// The roads: a ring road round every island (for the cars, and for the children who drive them, aicars.js), a
// road from the home ring out along each bridge to the ring of the island across, and the bridges themselves:
// wide road bridges, 7 m across, low over the water on piers, with a white railing on each side.
// Each ring goes round outside the island's middle (its houses, rides, trees) and inside its beach: worked out
// here from the solid things of the island (BLOCK, the zone hooks), so the road never runs through one.
import * as THREE from 'three';
import { HOME, ZONES, BLOCK, BRIDGES, BRIDGE_LEN, BRIDGE_W, RAMP, bridgeY, rampY, edgeR, standY, WATER_Y } from './island.js';
import './park.js';
import './fishisle.js';
import './snowisle.js';
import './farmisle.js';

const PI = Math.PI, TAU = PI * 2;
export const ROAD_W = 4.6;      // a road's width (two cars side by side)
const N = 144;                  // points round a ring

// the hard solid things of an island (not the grass tufts), in the island's own list
function solids(list) { return list.filter(o => !o.soft); }
// how far out from the middle, at each of N angles, the island's things reach (with the road's half width round them)
function reach(isl, list) {
  const out = new Float32Array(N);
  for (const o of solids(list)) {
    const dx = o.x - isl.x, dz = o.z - isl.z, d = Math.hypot(dx, dz), r = o.r != null ? o.r : Math.hypot(o.hw, o.hd);
    if (d < 1) continue;
    const a = Math.atan2(dz, dx), span = Math.atan2(r + ROAD_W / 2 + 0.6, d);
    for (let i = 0; i < N; i++) {
      const ai = i / N * TAU, da = Math.abs(Math.atan2(Math.sin(ai - a), Math.cos(ai - a)));
      if (da < span) out[i] = Math.max(out[i], d + r);
    }
  }
  return out;
}
const smooth = (r, k, f) => { const o = new Float32Array(N); for (let i = 0; i < N; i++) { let v = f === 'max' ? -1e9 : 0; for (let j = -k; j <= k; j++) { const w = r[(i + j + N) % N]; v = f === 'max' ? Math.max(v, w) : v + w; } o[i] = f === 'max' ? v : v / (2 * k + 1); } return o; };
// a ring: [x, z] points round the island, closed
function ring(isl, list, uMin, uMax, rMin = 0) {
  const need = reach(isl, list);
  let r = new Float32Array(N);
  for (let i = 0; i < N; i++) { const e = edgeR(isl, i / N * TAU); r[i] = Math.min(e * uMax, Math.max(e * uMin, rMin, need[i] + ROAD_W / 2 + 0.9)); }
  r = smooth(smooth(r, 5, 'max'), 6, 'avg');
  for (let i = 0; i < N; i++) { const e = edgeR(isl, i / N * TAU); r[i] = Math.min(e * uMax, r[i]); }
  r = smooth(r, 2, 'avg');
  const pts = [];
  for (let i = 0; i < N; i++) { const a = i / N * TAU; pts.push([isl.x + Math.cos(a) * r[i], isl.z + Math.sin(a) * r[i]]); }
  return pts;
}
export const RINGS = [
  { id: 'home', isl: HOME, pts: ring(HOME, BLOCK, 0.66, 0.8, 28) },
  ...ZONES.map(zn => ({ id: zn.id, isl: zn.isl, pts: ring(zn.isl, zn.hook.block, 0.7, 0.84) })),
];
// the ring's point nearest an angle from its island's middle
function ringAt(R, a) { const i = Math.round((((a % TAU) + TAU) % TAU) / TAU * N) % N; return R.pts[i]; }
// the roads out to the bridges: from the home ring to the bridge's foot, and from the far foot to the island's ring
export const SPOKES = [];
for (const b of BRIDGES) {
  const h = ringAt(RINGS[0], b.a), far = RINGS.find(R => R.id === b.id), f = ringAt(far, b.a + PI);
  SPOKES.push({ b, pts: [h, [b.x0 - b.dx * RAMP, b.z0 - b.dz * RAMP]] });
  const ex = b.x0 + b.dx * (b.len + RAMP), ez = b.z0 + b.dz * (b.len + RAMP);
  SPOKES.push({ b, pts: [[ex, ez], f] });
}
// a closed path as an even list of points, with lengths, for the cars to drive along
export function pathOf(pts, closed = true, step = 1) {
  const P = closed ? [...pts, pts[0]] : pts, xs = [], zs = [];
  for (let i = 0; i < P.length - 1; i++) {
    const [ax, az] = P[i], [bx, bz] = P[i + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / step));
    for (let k = 0; k < n; k++) { xs.push(ax + (bx - ax) * k / n); zs.push(az + (bz - az) * k / n); }
  }
  if (!closed) { xs.push(P[P.length - 1][0]); zs.push(P[P.length - 1][1]); }
  const n = xs.length, d = new Float32Array(n + 1);
  for (let i = 1; i <= n; i++) { const j = i % n; d[i] = d[i - 1] + Math.hypot(xs[j] - xs[i - 1], zs[j] - zs[i - 1]); }
  return { xs, zs, d, len: d[n], n, closed };
}
// a point on a path at distance s: x, z and the heading (yaw, +z at 0)
export function pathAt(p, s, out = {}) {
  s = ((s % p.len) + p.len) % p.len;
  let lo = 0, hi = p.n; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (p.d[m] <= s) lo = m; else hi = m; }
  const i = lo, j = (i + 1) % p.n, k = (s - p.d[i]) / Math.max(1e-6, p.d[i + 1] - p.d[i]);
  out.x = p.xs[i] + (p.xs[j] - p.xs[i]) * k; out.z = p.zs[i] + (p.zs[j] - p.zs[i]) * k;
  const a = (i - 2 + p.n) % p.n, b = (i + 3) % p.n;
  out.h = Math.atan2(p.xs[b] - p.xs[a], p.zs[b] - p.zs[a]);
  return out;
}
export const RING_PATHS = RINGS.map(R => ({ id: R.id, isl: R.isl, path: pathOf(R.pts) }));

// ---------- the look ----------
// the road's picture: dark grey, a white line along each edge, a dashed yellow line down the middle
function roadTexture() {
  const W = 64, H = 128, d = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x / W, n = ((x * 73 + y * 151) % 17) / 17;
    let c = [84 + n * 14, 88 + n * 14, 96 + n * 14];
    if ((u > 0.055 && u < 0.085) || (u > 0.915 && u < 0.945)) c = [236, 236, 230];
    if (u > 0.485 && u < 0.515 && (y % 64) < 36) c = [255, 205, 60];
    if (u < 0.03 || u > 0.97) c = [200, 196, 184];
    const o = (y * W + x) * 4; d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
  }
  const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat);
  t.wrapS = THREE.ClampToEdgeWrapping; t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
// a strip of road along points, laid on the ground (lift above it); v runs one picture every 8 m
function ribbon(P, w, lift, yAt) {
  const pos = [], uv = [], idx = [];
  const n = P.n + (P.closed ? 1 : 0);
  for (let i = 0; i < n; i++) {
    const j = i % P.n, a = (j - 1 + P.n) % P.n, b = (j + 1) % P.n;
    const ia = P.closed ? a : Math.max(0, j - 1), ib = P.closed ? b : Math.min(P.n - 1, j + 1);
    const tx = P.xs[ib] - P.xs[ia], tz = P.zs[ib] - P.zs[ia], tl = Math.hypot(tx, tz) || 1, sx = tz / tl, sz = -tx / tl;
    for (const s of [-1, 1]) {
      const x = P.xs[j] + sx * s * w / 2, z = P.zs[j] + sz * s * w / 2;
      pos.push(x, yAt(x, z) + lift, z); uv.push(s < 0 ? 0 : 1, P.d[i] / 8);
    }
  }
  for (let i = 0; i < n - 1; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
// the ground under a road (never below the sea: a road out over the beach keeps to the sand)
const roadY = (x, z) => Math.max(standY(x, z), WATER_Y + 0.2);

export function buildRoads(opt = {}) {
  const root = new THREE.Group(); root.name = 'roads';
  const tex = roadTexture();
  const mk = (lift, off) => new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92, metalness: 0, polygonOffset: true, polygonOffsetFactor: off, polygonOffsetUnits: off });
  const ringM = mk(0.07, -3), spokeM = mk(0.06, -2);
  for (const R of RING_PATHS) { const m = new THREE.Mesh(ribbon(R.path, ROAD_W, 0.07, roadY), ringM); m.receiveShadow = true; root.add(m); }
  for (const S of SPOKES) { const m = new THREE.Mesh(ribbon(pathOf(S.pts, false, 0.8), ROAD_W, 0.055, (x, z) => { const y = roadY(x, z); return y; }), spokeM); m.receiveShadow = true; root.add(m); }
  for (const b of BRIDGES) root.add(buildBridge(b, tex, opt.low));
  return root;
}

// ---------- a bridge ----------
function buildBridge(b, tex, low) {
  const g = new THREE.Group(); g.name = 'bridge-' + b.id;
  g.position.set(b.x0, 0, b.z0); g.rotation.y = Math.atan2(b.dx, b.dz);   // local +z out along the bridge
  const conc = new THREE.MeshStandardMaterial({ color: 0xe9e2d2, roughness: 0.85 }), concD = new THREE.MeshStandardMaterial({ color: 0xc9bfa8, roughness: 0.9 });
  const white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }), blue = new THREE.MeshStandardMaterial({ color: 0x4aa3e8, roughness: 0.5 });
  const top = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 });
  // the deck: road on top, from one ramp's foot to the other's, following the low arch
  const W = BRIDGE_W, a0 = -RAMP, a1 = BRIDGE_LEN + RAMP, n = low ? 40 : 64;
  const yAt = al => al < 0 || al > BRIDGE_LEN ? rampY(al) : bridgeY(al);
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const al = a0 + (a1 - a0) * i / n, y = yAt(al) + 0.02;
    pos.push(-W / 2 + 0.25, y, al, W / 2 - 0.25, y, al); uv.push(0, al / 8, 1, al / 8);
  }
  for (let i = 0; i < n; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); dg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); dg.setIndex(idx); dg.computeVertexNormals();
  const deck = new THREE.Mesh(dg, top); deck.receiveShadow = true; g.add(deck);
  // the slab under it and the kerbs, piece by piece along the arch
  const NS = Math.round(BRIDGE_LEN / 5), seg = BRIDGE_LEN / NS;
  for (let i = 0; i < NS; i++) {
    const al = (i + 0.5) * seg, y = bridgeY(al), tilt = -Math.atan2(bridgeY(al + 0.5) - bridgeY(al - 0.5), 1);
    const s = new THREE.Mesh(new THREE.BoxGeometry(W, 0.5, seg + 0.05), conc); s.position.set(0, y - 0.28, al); s.rotation.x = tilt; s.castShadow = true; s.receiveShadow = true; g.add(s);
    for (const sd of [-1, 1]) { const k = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.22, seg + 0.05), concD); k.position.set(sd * (W / 2 - 0.12), y + 0.1, al); k.rotation.x = tilt; g.add(k); }
  }
  // the piers down into the sea
  for (let k = 1, np = Math.round(BRIDGE_LEN / 12.5); k < np; k++) { const al = BRIDGE_LEN * k / np;
    const y = bridgeY(al) - 0.45, h = y + 3.2;
    for (const sd of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, h, 14), concD); p.position.set(sd * (W / 2 - 1.2), y - h / 2, al); g.add(p); }
    const cap = new THREE.Mesh(new THREE.BoxGeometry(W - 0.4, 0.4, 1.1), concD); cap.position.set(0, y - 0.1, al); g.add(cap);
  }
  // the railings: white posts and a blue rail on top, along the bridge and its ramps
  const posts = [], rails = [];
  const n2 = Math.round((a1 - a0) / 1.6);
  for (let i = 0; i <= n2; i++) {
    const al = a0 + 1 + (a1 - a0 - 3.8) * i / n2, y = yAt(al);
    for (const sd of [-1, 1]) posts.push([sd * (W / 2 - 0.12), y + 0.21 + 0.45, al]);
  }
  const postG = new THREE.BoxGeometry(0.1, 0.9, 0.1), im = new THREE.InstancedMesh(postG, white, posts.length), m4 = new THREE.Matrix4();
  posts.forEach((p, i) => im.setMatrixAt(i, m4.makeTranslation(p[0], p[1], p[2]))); g.add(im);
  for (const sd of [-1, 1]) {
    const pts = []; for (let i = 0; i <= 48; i++) { const al = a0 + 1 + (a1 - a0 - 3.8) * i / 48; pts.push(new THREE.Vector3(sd * (W / 2 - 0.12), yAt(al) + 0.21 + 0.92, al)); }
    rails.push(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 96, 0.07, 6), blue));
  }
  for (const r of rails) { r.castShadow = true; g.add(r); }
  return g;
}
