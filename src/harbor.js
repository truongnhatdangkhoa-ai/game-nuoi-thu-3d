// Docks and ships round the islands.
//   DOCKS: wooden piers from the beach out over the water, one or two on every island, with a wide head at the end
//          where boats are tied up (a sailing boat, a fishing boat, a little motor boat). One can walk out on them.
//   LANES: rings of open sea between the islands, clear of the bridges, the railway and the shallows, where ships
//          sail round all day (a sailing ship, a ferry with a funnel, a fishing boat, a yacht).
// Each dock's place is picked here, from the islands' shapes, away from the bridges, the railway, the home jetty
// and the trees and things on the beach. The speedboat (boat.js) goes round the docks, the tied boats and the ships.
import * as THREE from 'three';
import { HOME, ZONES, BRIDGES, JETTY, WATER_Y, STANDS, PROP_SPOTS, edgeR, nearestU, standY, islandU } from './island.js';
import { LINE } from './train.js';
import { SEA_BLOCK } from './boat.js';
import { PARK_SPOTS } from './park.js';
import { FISH_SPOTS } from './fishisle.js';
import { FARM_SPOTS } from './farmisle.js';
import { kit } from './pets.js';
import { fuseGroup } from './util3d.js';

const PI = Math.PI;
export const DOCK_W = 2.2, HEAD_W = 7, HEAD_D = 3.2, DOCK_U0 = 0.97, DOCK_U1 = 1.5;
// how many docks each island gets
const PER_ISLE = { home: 1, park: 2, fish: 1, snow: 2, farm: 1 };
const ISLES = [{ id: 'home', isl: HOME }, ...ZONES.map(z => ({ id: z.id, isl: z.isl }))];

// things a dock must stay clear of
const RAIL = []; for (let i = 0; i < LINE.n; i += 2) RAIL.push([LINE.px[i], LINE.pz[i]]);
const BEACH = PROP_SPOTS.concat(PARK_SPOTS, FISH_SPOTS, FARM_SPOTS);
function clearance(x, z) {
  let d = 1e9;
  for (const [a, b] of RAIL) d = Math.min(d, Math.hypot(a - x, b - z) - 8);
  for (const b of BRIDGES) {
    const px = x - b.x0, pz = z - b.z0, al = px * b.dx + pz * b.dz, si = -px * b.dz + pz * b.dx;
    const da = al < -8 ? -8 - al : al > b.len + 8 ? al - b.len - 8 : 0; d = Math.min(d, Math.hypot(da, Math.max(0, Math.abs(si) - 4)) - 10);
  }
  { const J = JETTY, jx = J.x0 + J.dx * J.len / 2, jz = J.z0 + J.dz * J.len / 2; d = Math.min(d, Math.hypot(x - jx, z - jz) - 16); }
  for (const s of BEACH) d = Math.min(d, Math.hypot(s.x - x, s.z - z) - 2.5);
  return d;
}
// the points a dock at angle a covers: along its walk and across its head
function dockPoints(isl, a) {
  const pts = [], dx = Math.cos(a), dz = Math.sin(a), r = edgeR(isl, a);
  for (let u = DOCK_U0 - 0.06; u <= DOCK_U1 + 0.02; u += 0.04) pts.push([isl.x + dx * r * u, isl.z + dz * r * u]);
  const ex = isl.x + dx * r * DOCK_U1, ez = isl.z + dz * r * DOCK_U1;
  for (const s of [-1, 1]) pts.push([ex - dz * s * (HEAD_W / 2 + 3), ez + dx * s * (HEAD_W / 2 + 3)]);
  return pts;
}
export const DOCKS = (() => {
  const out = [];
  for (const { id, isl } of ISLES) {
    const cand = [];
    for (let k = 0; k < 144; k++) {
      const a = k / 144 * 2 * PI, pts = dockPoints(isl, a);
      // its end must be out in open water, clear of the other islands' shallows
      const r = edgeR(isl, a), ex = isl.x + Math.cos(a) * r * DOCK_U1, ez = isl.z + Math.sin(a) * r * DOCK_U1;
      if (nearestU(ex, ez) < DOCK_U1 - 0.05) continue;
      cand.push({ a, c: Math.min(...pts.map(p => clearance(p[0], p[1]))) });
    }
    for (let n = 0; n < PER_ISLE[id]; n++) {
      let best = null;
      for (const c of cand) {
        if (out.some(d => d.isl === isl && Math.abs(Math.atan2(Math.sin(d.a - c.a), Math.cos(d.a - c.a))) < 1.1)) continue;
        if (c.c > 0 && (!best || c.c > best.c)) best = c;
      }
      if (!best) break;
      const a = best.a, dx = Math.cos(a), dz = Math.sin(a), r = edgeR(isl, a);
      const x0 = isl.x + dx * r * DOCK_U0, z0 = isl.z + dz * r * DOCK_U0, len = r * (DOCK_U1 - DOCK_U0);
      const y = Math.min(0.45, Math.max(0.08, standY(isl.x + dx * r * (DOCK_U0 - 0.04), isl.z + dz * r * (DOCK_U0 - 0.04)) + 0.06));
      out.push({ id: id + (n ? n + 1 : ''), isl, a, dx, dz, x0, z0, len, y, clear: best.c });
    }
  }
  return out;
})();
// where a point is on a dock: along its walk (0 at the beach) and to its side (+ is the dock's left looking out)
const local = (D, x, z) => { const px = x - D.x0, pz = z - D.z0; return [px * D.dx + pz * D.dz, -px * D.dz + pz * D.dx]; };
export function onDock(x, z, pad = 0) {
  for (const D of DOCKS) {
    const [al, si] = local(D, x, z);
    if (al > -0.6 - pad && al < D.len + pad && Math.abs(si) < DOCK_W / 2 - 0.2 + pad) return D;
    if (al > D.len - pad && al < D.len + HEAD_D + pad && Math.abs(si) < HEAD_W / 2 - 0.2 + pad) return D;
  }
  return null;
}
// one can walk out on them (island.js reads STANDS)
STANDS.push((x, z) => { const D = onDock(x, z); return D ? D.y : null; });

// length and width of each kind of boat
export const BOAT_SIZE = { sail: [6.5, 2.2], fisher: [6, 2.3], motor: [4.6, 1.8], ferry: [15, 4.4], ship: [16, 3.8], trawler: [11, 3.4], yacht: [10, 2.8] };
// the boats tied at each dock's head: one each side, lying along the head
export const MOORED = DOCKS.flatMap((D, i) => [-1, 1].map((s, k) => {
  const kind = ['sail', 'fisher', 'motor'][(i * 2 + k) % 3], half = BOAT_SIZE[kind][0] / 2, w = BOAT_SIZE[kind][1] / 2;
  const al = D.len + HEAD_D / 2 + (k ? -0.4 : 0.4), si = s * (HEAD_W / 2 + w + 0.35);
  return { kind, x: D.x0 + D.dx * al - D.dz * si, z: D.z0 + D.dz * al + D.dx * si, h: Math.atan2(D.dx, D.dz) + (k ? PI : 0), half, dock: D };
}));

// the rings the ships sail round (found by a search of the open sea, rounded), and who sails each
export const LANES = [
  { x: -150, z: -140, r: 62, ships: ['ship', 'trawler'] },
  { x: -170, z: 150, r: 57, ships: ['ferry', 'yacht'] },
  { x: 150, z: -175, r: 52, ships: ['yacht', 'ship'] },
  { x: 145, z: 175, r: 52, ships: ['trawler', 'ferry'] },
];
export const SHIP_SPEED = 3.2;

// the sea round them: the docks' posts, the tied boats and the ships (moved each frame) block the speedboat
for (const D of DOCKS) {
  for (let al = 2; al < D.len; al += 2.5) SEA_BLOCK.push({ x: D.x0 + D.dx * al, z: D.z0 + D.dz * al, r: DOCK_W / 2 + 0.3, dock: true });
  for (let s = -HEAD_W / 2 + 1.5; s <= HEAD_W / 2 - 1.5; s += 2) { const al = D.len + HEAD_D / 2; SEA_BLOCK.push({ x: D.x0 + D.dx * al - D.dz * s, z: D.z0 + D.dz * al + D.dx * s, r: 1.9, dock: true }); }
}
for (const m of MOORED) for (const f of [-0.6, 0, 0.6]) SEA_BLOCK.push({ x: m.x + Math.sin(m.h) * m.half * f, z: m.z + Math.cos(m.h) * m.half * f, r: BOAT_SIZE[m.kind][1] / 2 + 0.6 });

// ---------- building ----------
// a boat of a kind, its bow toward +z, its waterline at y = 0
function makeBoat(K, kind, hue = 0) {
  const { mat, mk, B, Cy, Co, S } = K, g = new THREE.Group();
  const [L, W] = BOAT_SIZE[kind];
  const cols = [0xe8443a, 0x2f7fd8, 0x3fae5a, 0xf2a53a, 0x8a5ad8];
  const hullC = kind === 'sail' || kind === 'yacht' ? 0xffffff : cols[hue % cols.length], trim = cols[(hue + 2) % cols.length];
  const white = mat(0xffffff, { roughness: 0.5 }), wood = mat(0xc08a52), dark = mat(0x2a3344, { roughness: 0.6 });
  // the hull: the deck's outline (square stern, sides curving in to a pointed bow) raised hh, a band of colour on top
  const hh = kind === 'ferry' || kind === 'ship' ? 1.6 : kind === 'trawler' || kind === 'yacht' ? 1.2 : 0.75;
  const hullGeo = (w, l, h) => {
    const o = new THREE.Shape(); o.moveTo(-w / 2, -l / 2); o.lineTo(w / 2, -l / 2); o.lineTo(w / 2, l * 0.1);
    o.quadraticCurveTo(w / 2, l * 0.34, 0, l / 2); o.quadraticCurveTo(-w / 2, l * 0.34, -w / 2, l * 0.1); o.lineTo(-w / 2, -l / 2);
    return new THREE.ExtrudeGeometry(o, { depth: h, bevelEnabled: false, curveSegments: 8 }).rotateX(PI / 2).translate(0, h, 0);
  };
  mk(g, hullGeo(W, L, hh), mat(hullC, { roughness: 0.55 }), [0, -0.35, 0]);
  mk(g, hullGeo(W + 0.06, L + 0.06, 0.16), mat(trim), [0, hh - 0.42, 0]);
  mk(g, B(W - 0.3, 0.04, L * 0.6), wood, [0, hh - 0.33, -L * 0.15]);
  if (kind === 'sail' || kind === 'ship') {
    const mh = kind === 'ship' ? 13 : 7;
    const masts = kind === 'ship' ? [L * 0.18, -L * 0.18] : [L * 0.05];
    for (const mz of masts) {
      mk(g, Cy(0.08, 0.11, mh, 8), wood, [0, hh - 0.3 + mh / 2, mz]);
      const sail = new THREE.Shape(); sail.moveTo(0, 0); sail.lineTo(0, mh * 0.82); sail.quadraticCurveTo(L * 0.18, mh * 0.4, L * (kind === 'ship' ? 0.3 : 0.42), 0); sail.lineTo(0, 0);
      const sg = new THREE.ShapeGeometry(sail, 10);
      const sm = mk(g, sg, mat(kind === 'ship' ? 0xfff6e2 : 0xffffff, { side: THREE.DoubleSide, roughness: 0.7 }), [0.05, hh - 0.05, mz - 0.1], [0, -PI / 2, 0]);
      sm.scale.x = -1;
      mk(g, Cy(0.05, 0.05, L * (kind === 'ship' ? 0.3 : 0.42), 6), wood, [0, hh + 0.05, mz - L * (kind === 'ship' ? 0.15 : 0.21)], [PI / 2, 0, 0]);
    }
    if (kind === 'ship') { mk(g, B(W * 0.8, 1.2, L * 0.2), mat(0xc08a52), [0, hh + 0.3, -L * 0.36]); mk(g, B(W * 0.6, 0.25, 0.25), mat(trim), [0, hh + 1.0, -L * 0.36]); }
  } else if (kind === 'fisher' || kind === 'trawler') {
    const cw = W * 0.75, ch = kind === 'trawler' ? 1.8 : 1.2;
    mk(g, B(cw, ch, L * 0.22), white, [0, hh - 0.3 + ch / 2, -L * 0.18]);
    mk(g, B(cw + 0.1, 0.12, L * 0.25), mat(trim), [0, hh - 0.3 + ch + 0.06, -L * 0.18]);
    for (const s of [-1, 1]) mk(g, B(0.04, ch * 0.35, L * 0.14), mat(0x9fd8ff, { roughness: 0.15, metalness: 0.2 }), [s * cw / 2, hh - 0.3 + ch * 0.68, -L * 0.18]);
    mk(g, Cy(0.06, 0.08, kind === 'trawler' ? 5 : 3.2, 6), mat(0xdddddd), [0, hh + (kind === 'trawler' ? 2.4 : 1.5), L * 0.12]);
    mk(g, Cy(0.04, 0.04, L * 0.35, 6), mat(0xdddddd), [0, hh + (kind === 'trawler' ? 3.6 : 2.4), L * 0.0], [0.6, 0, 0]);
    mk(g, B(W * 0.6, 0.35, L * 0.12), mat(0x3a8a5a), [0, hh - 0.15, -L * 0.42]);
  } else if (kind === 'motor') {
    mk(g, B(W * 0.7, 0.5, L * 0.16), mat(0x9fd8ff, { roughness: 0.15, metalness: 0.2, transparent: true, opacity: 0.7 }), [0, hh, L * 0.05], [-0.4, 0, 0]);
    mk(g, B(W * 0.75, 0.4, L * 0.22), white, [0, hh - 0.15, -L * 0.22]);
    mk(g, B(0.3, 0.5, 0.4), dark, [0, hh - 0.25, -L * 0.48]);
  } else if (kind === 'ferry') {
    mk(g, B(W * 0.92, 1.3, L * 0.6), white, [0, hh + 0.35, -L * 0.08]);
    mk(g, B(W * 0.75, 1.1, L * 0.34), white, [0, hh + 1.55, -L * 0.04]);
    for (const s of [-1, 1]) for (let i = 0; i < 7; i++) mk(g, B(0.04, 0.5, 0.8), mat(0x2f5f8f, { roughness: 0.2 }), [s * W * 0.46, hh + 0.45, -L * 0.33 + i * L * 0.083]);
    mk(g, Cy(0.55, 0.65, 1.8, 14), mat(trim), [0, hh + 2.9, -L * 0.18]);
    mk(g, Cy(0.57, 0.57, 0.3, 14), dark, [0, hh + 3.75, -L * 0.18]);
    g.userData.funnel = new THREE.Vector3(0, hh + 4.1, -L * 0.18);
  } else if (kind === 'yacht') {
    mk(g, B(W * 0.8, 0.9, L * 0.4), white, [0, hh + 0.1, -L * 0.1]);
    mk(g, B(W * 0.82, 0.32, L * 0.38), mat(0x24364f, { roughness: 0.2, metalness: 0.3 }), [0, hh + 0.35, -L * 0.1]);
    mk(g, B(W * 0.6, 0.6, L * 0.2), white, [0, hh + 0.85, -L * 0.14]);
    mk(g, B(W * 0.62, 0.2, L * 0.2), mat(0x24364f, { roughness: 0.2, metalness: 0.3 }), [0, hh + 0.95, -L * 0.14]);
  }
  // a life ring on the side
  mk(g, new THREE.TorusGeometry(0.22, 0.06, 6, 14), mat(0xff5a3a), [W / 2 + 0.04, hh * 0.6 - 0.3, -L * 0.3], [0, PI / 2, 0]);
  return fuseGroup(g);
}

function buildDock(K, D) {
  const { mat, mk, B, Cy } = K, g = new THREE.Group(); g.name = 'dock-' + D.id;
  g.position.set(D.x0, 0, D.z0); g.rotation.y = Math.atan2(D.dx, D.dz);
  const plank = mat(0xc8935a, { roughness: 0.85 }), plankD = mat(0xa8743f, { roughness: 0.9 }), post = mat(0x7a5230, { roughness: 0.9 }), rope = mat(0xf2e2b8);
  const y = D.y, deep = y - WATER_Y + 1.6;
  // the walk: planks across, beams under, posts down into the sea
  const n = Math.ceil((D.len + 0.6) / 0.45);
  for (let i = 0; i < n; i++) { const m = mk(g, B(DOCK_W, 0.09, 0.42), i % 3 ? plank : plankD, [0, y - 0.045, -0.6 + 0.225 + i * 0.45]); m.castShadow = false; }
  for (const s of [-1, 1]) {
    mk(g, B(0.15, 0.18, D.len + 0.6), post, [s * (DOCK_W / 2 - 0.12), y - 0.18, D.len / 2 - 0.3]);
    for (let d = 1; d <= D.len + 0.01; d += 2.6) mk(g, Cy(0.12, 0.13, deep, 8), post, [s * (DOCK_W / 2 - 0.05), y - deep / 2, d]);
    // a rope rail on low posts along both sides
    for (let d = 1; d <= D.len + 0.01; d += 2.6) mk(g, Cy(0.07, 0.07, 0.7, 6), post, [s * (DOCK_W / 2 - 0.05), y + 0.35, d]);
    mk(g, B(0.06, 0.06, D.len - 1), rope, [s * (DOCK_W / 2 - 0.05), y + 0.62, D.len / 2 + 0.5]);
  }
  // the head
  for (let i = 0; i < Math.ceil(HEAD_W / 0.45); i++) { const m = mk(g, B(0.42, 0.09, HEAD_D), i % 3 ? plank : plankD, [-HEAD_W / 2 + 0.225 + i * 0.45, y - 0.045, D.len + HEAD_D / 2]); m.castShadow = false; }
  for (const sx of [-1, 1]) for (const sz of [0, 1]) mk(g, Cy(0.14, 0.15, deep, 8), post, [sx * (HEAD_W / 2 - 0.1), y - deep / 2, D.len + 0.1 + sz * (HEAD_D - 0.2)]);
  // bollards, a lamp, crates, a barrel and a life ring
  for (const sx of [-1, 1]) for (const sz of [0.5, HEAD_D - 0.5]) mk(g, Cy(0.1, 0.12, 0.35, 10), post, [sx * (HEAD_W / 2 - 0.3), y + 0.17, D.len + sz]);
  mk(g, Cy(0.07, 0.09, 3, 8), mat(0x2d3a4a), [HEAD_W / 2 - 0.5, y + 1.5, D.len + HEAD_D - 0.4]);
  mk(g, K.S(0.22, 12, 8), mat(0xfff3c4, { emissive: 0xffe08a, emissiveIntensity: 0.6 }), [HEAD_W / 2 - 0.5, y + 3.1, D.len + HEAD_D - 0.4]);
  mk(g, B(0.7, 0.55, 0.7), mat(0xb5844e), [-HEAD_W / 2 + 0.9, y + 0.28, D.len + HEAD_D - 0.6]);
  mk(g, B(0.55, 0.45, 0.55), mat(0x9c6e3c), [-HEAD_W / 2 + 0.85, y + 0.78, D.len + HEAD_D - 0.65], [0, 0.4, 0]);
  mk(g, Cy(0.28, 0.28, 0.7, 12), mat(0x3a7ab8), [-HEAD_W / 2 + 1.8, y + 0.35, D.len + HEAD_D - 0.5]);
  mk(g, new THREE.TorusGeometry(0.28, 0.07, 6, 16), mat(0xff5a3a), [0, y + 0.55, D.len + HEAD_D - 0.08]);
  // a sign by the beach end
  mk(g, B(0.08, 1.2, 0.08), post, [DOCK_W / 2 + 0.3, y + 0.35, 0.1]);
  mk(g, B(0.06, 0.45, 0.85), mat(0x3fa9f5), [DOCK_W / 2 + 0.3, y + 1.0, 0.1]);
  return g;
}

export class Harbor {
  // stage: for the speedboat's place (stage.boat.s) and the funnel's smoke (stage.spawn)
  constructor(stage, parent) {
    this.st = stage; const K = kit(THREE);
    this.root = new THREE.Group(); this.root.name = 'harbor'; parent.add(this.root);
    for (const D of DOCKS) { const g = buildDock(K, D); fuseGroup(g); this.root.add(g); }
    // the tied boats bob at their docks
    this.moored = MOORED.map((m, i) => { const b = makeBoat(K, m.kind, i); b.position.set(m.x, WATER_Y, m.z); b.rotation.y = m.h; b.userData.m = m; b.userData.ph = i * 1.7; this.root.add(b); return b; });
    // the ships, each half a ring apart on its lane
    this.ships = [];
    LANES.forEach((L, li) => L.ships.forEach((kind, k) => {
      const b = makeBoat(K, kind, li * 2 + k + 1), dir = li % 2 ? 1 : -1;
      const blocks = [{ x: 0, z: 0, r: BOAT_SIZE[kind][1] / 2 + 1.2, ship: true }, { x: 0, z: 0, r: BOAT_SIZE[kind][1] / 2 + 1.2, ship: true }];
      SEA_BLOCK.push(...blocks);
      this.root.add(b); this.ships.push({ b, L, kind, dir, a: k * PI + li, v: SHIP_SPEED, blocks, puff: 0 });
    }));
    this.t = 0;
    this.update(0);
  }
  update(dt) {
    this.t += dt; const t = this.t;
    for (const b of this.moored) {
      const m = b.userData.m, p = b.userData.ph;
      b.position.y = WATER_Y + Math.sin(t * 1.4 + p) * 0.04;
      b.rotation.set(Math.sin(t * 1.1 + p) * 0.02, m.h, Math.sin(t * 0.9 + p * 2) * 0.035);
    }
    const boat = this.st && this.st.boat && this.st.boat.s, cam = this.st && this.st.camera && this.st.camera.position;
    for (const S of this.ships) {
      const L = S.L, len = BOAT_SIZE[S.kind][0];
      const x = L.x + Math.cos(S.a) * L.r, z = L.z + Math.sin(S.a) * L.r;
      // heading along the ring (bow is +z)
      const tx = -Math.sin(S.a) * S.dir, tz = Math.cos(S.a) * S.dir, h = Math.atan2(tx, tz);
      // slow down and wait when the speedboat is just ahead
      let want = SHIP_SPEED;
      if (boat) { const bx = boat.x - x, bz = boat.z - z, ahead = bx * tx + bz * tz, side = Math.abs(-bx * tz + bz * tx); if (ahead > 0 && ahead < len / 2 + 9 && side < BOAT_SIZE[S.kind][1] / 2 + 3) want = 0; }
      S.v += (want - S.v) * Math.min(1, dt * 0.8);
      S.a += S.dir * S.v * dt / L.r;
      S.b.position.set(x, WATER_Y + Math.sin(t * 1.2 + S.a * 7) * 0.06, z);
      S.b.rotation.set(Math.sin(t * 0.9 + S.a * 5) * 0.02, h, Math.sin(t * 0.7 + S.a * 3) * 0.04 - S.dir * 0.03 * S.v / SHIP_SPEED);
      for (let i = 0; i < 2; i++) { const f = (i ? 0.3 : -0.3) * len; S.blocks[i].x = x + tx * f; S.blocks[i].z = z + tz * f; }
      // the ferry's funnel smokes when the camera is near
      const fu = S.b.userData.funnel;
      if (fu && cam && this.st.spawn && Math.hypot(cam.x - x, cam.z - z) < 120) {
        S.puff -= dt;
        if (S.puff <= 0) { S.puff = 0.35; const w = S.b.localToWorld(fu.clone()); this.st.spawn('smoke', w, new THREE.Vector3(-tx * S.v * 0.6, 1.2, -tz * S.v * 0.6), 3.5, 1.4 + Math.random() * 0.6, true); }
      }
    }
  }
}
export { islandU };
