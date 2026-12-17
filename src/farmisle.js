// The farm island ("Đảo Nông Trại"), north of home across its bridge: a vegetable field of 12 plots where the
// girl sows, waters and harvests (carrots, radishes, tomatoes, cabbages, strawberries, corn, watermelons and
// pumpkins: crops.js), a seed stall where she picks what to sow, an orchard of six rows of fruit trees to pick
// from, a red barn with a silo, haystacks and a tractor, a well, a scarecrow, chickens in the yard and cows in a pen.
// The layout and the walking rules (FARM_HOOK) are set when this file loads; buildFarmIsle makes the meshes and
// FarmCtl is what the button does there (the game's farm, see game.js: plotState, plant, waterPlot, harvest,
// openPlot, pickFruit).
import * as THREE from 'three';
import { FARM, FARM_HOOK, islandU, groundY, islandGeo, vnoise, fbm, mix, C, ss, GRASS_A, GRASS_B, GRASS_C, SAND, SAND_W, rng } from './island.js';
import { kit } from './pets.js';
import { CROPS, FOODS, ORCHARD, PLOT_PRICES } from './data.js';
import { cropPlant, cropProduce, fruitTree, fruitOne, FRUIT_SLOTS } from './crops.js';

const PI = Math.PI;
export const FMX = FARM.x, FMZ = FARM.z;
const wx = x => FMX + x, wz = z => FMZ + z;

// ---------- layout (local metres; +z is south, toward home) ----------
export const FMK = {
  gate: { x: 0, z: 30 },
  yard: { x: 0, z: 9, r: 6.5 },
  stand: { x: -4.6, z: 6.4, w: 3.4, d: 1.5 },     // the seed stall, open to the south
  barn: { x: 0, z: -20, w: 8, d: 6.5 },
  silo: { x: 6.6, z: -21, r: 1.8 },
  well: { x: 4.6, z: 12.6, r: 0.95 },
  pen: { x: 12.6, z: 17, hw: 4.2, hd: 3.0 },
  scare: { x: -15.6, z: -6 },
  tractor: { x: 4.6, z: -14.2 },
  hay: [[-6.2, -18.2], [-6.6, -21.4], [-8.6, -19.6]],
  field: { x0: -26.2, z0: -15.2 },
};
// the plots: 3 rows of 4, the front row (nearest the yard) first, east to west; each is entered from its south side
export const PLOT_W = 3.8, PLOT_D = 3.1;
export const PLOTS = Array.from({ length: 12 }, (_, i) => {
  const r = Math.floor(i / 4), c = i % 4, x = -8.4 - c * 4.8, z = -r * 6;
  return { i, x: wx(x), z: wz(z), lx: x, lz: z, entry: [wx(x), wz(z + PLOT_D / 2 + 0.8)] };
});
// the orchard: one row of each fruit (ORCHARD.rows), north to south, ORCHARD.perRow trees in a row
export const TREES = Array.from({ length: ORCHARD.rows.length * ORCHARD.perRow }, (_, i) => {
  const r = Math.floor(i / ORCHARD.perRow), c = i % ORCHARD.perRow, x = 9.6 + c * 4.4, z = -18 + r * 4.4;
  return { i, kind: ORCHARD.rows[r], x: wx(x), z: wz(z), lx: x, lz: z, entry: [wx(x), wz(z + 1.5)] };
});
export const STAND_ENTRY = [wx(FMK.stand.x), wz(FMK.stand.z + FMK.stand.d / 2 + 0.9)];
// a plot's growth stage (0..4, see crops.js) from its state, or -1 for none
export function plotStage(st) {
  if (!st || st.status === 'locked' || st.status === 'empty') return -1;
  if (st.status === 'ready') return 4;
  const p = st.progress || 0;
  return p < 0.12 ? 0 : p < 0.35 ? 1 : p < 0.65 ? 2 : 3;
}

// ---------- paths (local) ----------
const PATHS = [
  { w: 1.3, pts: [[0, 40], [0, 30], [0, 15]] },
  { w: 1.1, pts: [[0, 3], [0, -16.4]] },
  { w: 0.9, pts: [[-5.6, 2.8], [-26, 2.8]] },          // along the front of the field
  { w: 0.9, pts: [[5.5, 7], [8.4, 6.4], [25, 6.4]] },   // to the orchard
  { w: 0.7, pts: [[3.2, 12], [4.0, 12.3]] },
];
function segDist(px, pz, ax, az, bx, bz) {
  const vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz, t = l2 ? Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / l2)) : 0;
  return Math.hypot(px - ax - vx * t, pz - az - vz * t);
}
function pathDist(x, z) {
  let d = 1e9;
  for (const p of PATHS) for (let i = 0; i < p.pts.length - 1; i++) { const a = p.pts[i], b = p.pts[i + 1]; d = Math.min(d, segDist(x, z, a[0], a[1], b[0], b[1]) - p.w); }
  return Math.min(d, Math.hypot(x - FMK.yard.x, z - FMK.yard.z) - FMK.yard.r);
}

// ---------- scenery models (props.js), world space ----------
export const FARM_SPOTS = (() => {
  const out = [], R = rng(131), S = (k, x, z, o) => out.push(Object.assign({ k, x: wx(x), z: wz(z) }, o));
  for (const [x, z] of [[2.2, 25], [-2.2, 25], [2.2, 18.5], [-2.2, 18.5], [2.0, -3.5], [-2.0, -10], [7.6, 9.4]]) S('plamp', x, z, { ry: R() * 6.28, h: 3.1 });
  // trees round the edge, leaving the way in and the corners that are used
  const kinds = ['maple', 'oak1', 'oak2', 'cherry', 'oak1', 'maple'];
  for (let i = 0; i < 34; i++) {
    const a = i / 34 * PI * 2 + R() * 0.08, r = 30.5 + R() * 2.2, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.abs(Math.atan2(Math.sin(a - PI / 2), Math.cos(a - PI / 2))) < 0.2) continue;
    const k = kinds[i % kinds.length]; S(k, x, z, { ry: R() * 6.28, h: (k === 'cherry' ? 4.0 : 4.8) * (0.85 + R() * 0.3) });
  }
  // benches by the yard and the orchard
  S('bench0', -2.6, 15.6, { ry: PI / 2, w: 1.8 }); S('bench1', 7.6, 3.4, { ry: 0, w: 1.8 });
  for (const [x, z] of [[1.9, 28], [-1.9, 28], [-6.6, 9.4], [-2.4, 5.2], [6.5, 14.8], [-26.5, 5], [-4.4, -13.8]]) S('flowerbush', x, z, { ry: R() * 6.28, h: 0.75 });
  for (let i = 0; i < 18; i++) { const a = R() * PI * 2, u = 1.03 + R() * 0.1; if (Math.abs(Math.atan2(Math.sin(a - PI / 2), Math.cos(a - PI / 2))) < 0.3) continue; const r = 46 * u, x = Math.cos(a) * r, z = Math.sin(a) * r; S('rock', x, z, { ry: R() * 6.28, w: 0.6 + R() * 0.9, y: groundY(islandU({ x: 0, z: 0, r: FARM.r, seed: FARM.seed }, x, z)) - 0.05, beach: true }); }
  return out;
})();

// ---------- walking rules ----------
FARM_HOOK.stand = (x, z) => groundY(islandU(FARM, x, z));
FARM_HOOK.walk = null; FARM_HOOK.swim = null;
{
  const B = FARM_HOOK.block, bk = (x, z, r) => B.push({ x: wx(x), z: wz(z), r }), bx = (x, z, hw, hd) => B.push({ x: wx(x), z: wz(z), hw, hd });
  const b = FMK.barn; bx(b.x, b.z, b.w / 2 + 0.25, b.d / 2 + 0.25);
  bk(FMK.silo.x, FMK.silo.z, FMK.silo.r + 0.2);
  const s = FMK.stand; bx(s.x, s.z, s.w / 2 + 0.1, s.d / 2 + 0.1);
  bk(FMK.well.x, FMK.well.z, FMK.well.r + 0.15);
  const p = FMK.pen; bx(p.x, p.z, p.hw + 0.1, p.hd + 0.1);
  bk(FMK.scare.x, FMK.scare.z, 0.3);
  bx(FMK.tractor.x, FMK.tractor.z, 1.7, 0.95);
  for (const [x, z] of FMK.hay) bk(x, z, 0.9);
  for (const q of PLOTS) bx(q.lx, q.lz, PLOT_W / 2, PLOT_D / 2);
  for (const t of TREES) bk(t.lx, t.lz, 0.32);
  // the field's fence on its west and north sides
  const F = FMK.field; bx(F.x0, (F.z0 + 3) / 2, 0.12, (3 - F.z0) / 2); bx((F.x0 - 5.8) / 2, F.z0, (-5.8 - F.x0) / 2, 0.12);
  for (const sx of [-1, 1]) bk(sx * 2.4, FMK.gate.z, 0.3);
  for (const sp of FARM_SPOTS) {
    if (sp.beach) continue;
    B.push({ x: sp.x, z: sp.z, r: sp.k === 'plamp' ? 0.18 : sp.k === 'flowerbush' ? 0.45 : sp.k.startsWith('bench') ? 0.7 : 0.5 });
  }
}

// ---------- the ground picture ----------
const DIRT_A = C(0xd9b47e), DIRT_B = C(0xc49a64), YARD = C(0xd8b98a), SOIL_A = C(0x7a4a2a), SOIL_B = C(0x5e3820), STRAW = C(0xe8cf86);
function farmPixels(N, half) {
  const out = new Uint8Array(N * N * 4);
  const G = 240, gs = half * 2 / (G - 1), pdf = new Float32Array(G * G);
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) pdf[j * G + i] = pathDist(-half + i * gs, -half + j * gs);
  const pdAt = (x, z) => {
    const fx = (x + half) / gs, fz = (z + half) / gs, i = Math.min(G - 2, Math.max(0, fx | 0)), j = Math.min(G - 2, Math.max(0, fz | 0)), u = fx - i, v = fz - j, k = j * G + i;
    return (pdf[k] * (1 - u) + pdf[k + 1] * u) * (1 - v) + (pdf[k + G] * (1 - u) + pdf[k + G + 1] * u) * v;
  };
  const isl = { x: 0, z: 0, r: FARM.r, seed: FARM.seed }, F = FMK.field;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = -half + (i + 0.5) / N * half * 2, z = -half + (j + 0.5) / N * half * 2;
    const u = islandU(isl, x, z), o = (j * N + i) * 4, n2 = vnoise(x * 1.7 + 30, z * 1.7 + 71);
    let c;
    if (u > 1.0) c = mix(mix(SAND, SAND_W, ss(1.06, 1.16, u) * 0.85), SAND, n2 * 0.2);
    else {
      const n = fbm(x * 0.18 + 17, z * 0.18 + 3);
      c = mix(GRASS_A, GRASS_B, ss(0.35, 0.75, n));
      c = mix(c, GRASS_C, ss(0.62, 0.9, vnoise(x * 0.09 + 2, z * 0.09 + 40)) * 0.6);
      c = mix(c, mix(SAND, SAND_W, n2 * 0.2), ss(0.955, 1.0, u + (n - 0.5) * 0.03));
      // the field: worn dirt between the plots, dark tilled soil in furrows on them
      if (x > F.x0 - 0.6 && x < -5.6 && z > F.z0 - 0.6 && z < 3.6) {
        const e = Math.min(x - F.x0 + 0.6, -5.6 - x, z - F.z0 + 0.6, 3.6 - z);
        c = mix(c, mix(DIRT_A, DIRT_B, n2 * 0.7), ss(0, 0.8, e + (n - 0.5) * 0.6));
      }
      for (const q of PLOTS) {
        const dx = Math.abs(x - q.lx) - PLOT_W / 2 + 0.12, dz = Math.abs(z - q.lz) - PLOT_D / 2 + 0.12;
        if (dx < 0 && dz < 0) { const fur = 0.5 + 0.5 * Math.cos((x - q.lx) / 0.42 * PI * 2); c = mix(mix(SOIL_A, SOIL_B, fur * 0.8), C(0x8a5a36), n2 * 0.25); }
      }
      // the orchard: shade and fallen leaves under each tree
      for (const t of TREES) { const d = Math.hypot(x - t.lx, z - t.lz); if (d < 1.7) c = mix(c, mix(GRASS_C, C(0x3f7f2a), 0.5), ss(1.7, 0.6, d) * 0.55); }
      // straw in the cow pen
      { const p = FMK.pen; if (Math.abs(x - p.x) < p.hw && Math.abs(z - p.z) < p.hd) c = mix(c, mix(STRAW, DIRT_A, n2), 0.85); }
      const pd = pdAt(x, z);
      if (pd < 0.25) {
        const yard = Math.hypot(x - FMK.yard.x, z - FMK.yard.z) < FMK.yard.r + 0.3;
        const dirt = mix(yard ? YARD : DIRT_A, DIRT_B, ss(0.3, 0.8, vnoise(x * 2.3, z * 2.3)) * 0.6);
        c = mix(c, dirt, ss(0.25, 0.0, pd + (n2 - 0.5) * 0.18));
      }
    }
    out[o] = Math.round(Math.min(1, c[0]) * 255); out[o + 1] = Math.round(Math.min(1, c[1]) * 255); out[o + 2] = Math.round(Math.min(1, c[2]) * 255); out[o + 3] = 255;
  }
  return out;
}

// ---------- animals ----------
function makeChicken(K, white) {
  const { mk, mat, S, Co } = K, g = new THREE.Group(), body = white ? 0xffffff : 0xd98a4a;
  mk(g, S(0.16, 12, 10), mat(body), [0, 0.2, 0], null, [0.9, 0.85, 1.15]);
  mk(g, S(0.1, 10, 8), mat(body), [0, 0.36, 0.13]);
  mk(g, Co(0.035, 0.08, 6), mat(0xffb02a), [0, 0.35, 0.24], [PI / 2, 0, 0]);
  mk(g, S(0.04, 8, 6), mat(0xe8343a), [0, 0.46, 0.13], null, [0.6, 1, 1.2]);
  mk(g, S(0.025, 6, 4), mat(0xe8343a), [0, 0.3, 0.2]);
  for (const s of [-1, 1]) mk(g, S(0.018, 6, 4), mat(0x222222), [s * 0.06, 0.39, 0.19]);
  mk(g, Co(0.08, 0.16, 6), mat(body), [0, 0.3, -0.18], [-2.3, 0, 0]);
  for (const s of [-1, 1]) mk(g, S(0.09, 8, 6), mat(white ? 0xf2f2f2 : 0xc87a3a), [s * 0.13, 0.22, -0.01], null, [0.3, 0.6, 1]);
  const legs = [];
  for (const s of [-1, 1]) { const l = new THREE.Group(); l.position.set(s * 0.05, 0.1, 0); mk(l, K.Cy(0.012, 0.012, 0.1, 4), mat(0xffb02a), [0, -0.05, 0]); g.add(l); legs.push(l); }
  g.userData.legs = legs;
  return g;
}
function makeCow(K) {
  const { mk, mat, S, B, Cy, Co } = K, g = new THREE.Group(), w = mat(0xffffff), blk = mat(0x2a2a2a), pink = mat(0xffb6c1);
  mk(g, S(0.5, 16, 12), w, [0, 0.85, 0], null, [0.85, 0.78, 1.35]);
  for (const [x, y, z, s] of [[0.3, 1.0, 0.2, 0.22], [-0.32, 0.85, -0.3, 0.25], [0.1, 1.2, -0.45, 0.18]]) mk(g, S(s, 10, 8), blk, [x, y, z], null, [0.6, 1, 1]);
  const head = new THREE.Group(); head.position.set(0, 1.15, 0.72); g.add(head);
  mk(head, S(0.28, 14, 10), w, [0, 0, 0.05], null, [0.9, 0.95, 1.05]);
  mk(head, S(0.2, 12, 10), pink, [0, -0.1, 0.27], null, [1.1, 0.75, 0.7]);
  for (const s of [-1, 1]) { mk(head, S(0.035, 6, 4), blk, [s * 0.1, 0.08, 0.27]); mk(head, S(0.025, 6, 4), mat(0x9a5a6a), [s * 0.07, -0.08, 0.41]); mk(head, Co(0.04, 0.13, 6), mat(0xf2e6c8), [s * 0.15, 0.26, 0], [0, 0, -s * 0.4]); mk(head, S(0.08, 8, 6), w, [s * 0.27, 0.12, -0.02], [0, 0, s * 0.5], [1.3, 0.5, 0.8]); }
  for (const [x, z] of [[0.24, 0.42], [-0.24, 0.42], [0.24, -0.42], [-0.24, -0.42]]) { mk(g, Cy(0.08, 0.07, 0.6, 8), w, [x, 0.3, z]); mk(g, Cy(0.08, 0.08, 0.08, 8), blk, [x, 0.04, z]); }
  mk(g, Cy(0.02, 0.02, 0.6, 5), w, [0, 0.75, -0.72], [0.3, 0, 0]); mk(g, S(0.05, 6, 4), blk, [0, 0.47, -0.8]);
  mk(g, S(0.09, 8, 6), pink, [0, 0.45, -0.15]);
  g.userData.head = head;
  return g;
}

// ---------- meshes ----------
export function buildFarmIsle(THREE_, opt = {}) {
  const K = kit(THREE), { mat, mk, S, B, Cy, Co, G } = K;
  const low = !!opt.low;
  const root = new THREE.Group(); root.name = 'farmIsle';
  const stat = new THREE.Group(); root.add(stat);
  const live = new THREE.Group(); live.name = 'farmLive'; root.add(live);
  const anim = [], signs = [], R = rng(57);
  const wood = mat(0xb98a55), woodD = mat(0x7a5232), woodL = mat(0xd6a86c), red = mat(0xd9483f), white = mat(0xffffff), grey = mat(0x9aa3ad);

  // ground
  const HALF = Math.ceil(FARM.r * 1.45), N = low ? 1024 : 1536;
  const tex = new THREE.DataTexture(farmPixels(N, HALF), N, N, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true;
  tex.anisotropy = low ? 2 : 8; tex.flipY = false; tex.needsUpdate = true;
  const ground = new THREE.Mesh(islandGeo(THREE, FARM, low ? 40 : 56, low ? 110 : 160, { half: HALF, cx: FMX, cz: FMZ }), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, metalness: 0 }));
  ground.receiveShadow = true; ground.name = 'farmGround'; live.add(ground);

  // ---- the entrance arch ----
  {
    const g = G(stat, [wx(FMK.gate.x), 0, wz(FMK.gate.z)]);
    for (const s of [-1, 1]) { mk(g, Cy(0.22, 0.26, 3.8, 10), woodD, [s * 2.4, 1.9, 0]); mk(g, Cy(0.34, 0.34, 0.2, 10), woodD, [s * 2.4, 0.1, 0]); }
    mk(g, B(5.8, 0.32, 0.4), wood, [0, 3.75, 0]); mk(g, B(6.4, 0.22, 0.55), red, [0, 4.0, 0]);
    mk(g, B(3.8, 1.05, 0.14), mat(0x5aa83c), [0, 3.0, 0.05]); mk(g, B(4.0, 1.2, 0.08), woodD, [0, 3.0, 0]);
    // a carrot and a pumpkin on top
    const top = new THREE.Mesh(cropProduce(THREE, 'pumpkin'), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 })); top.position.set(-0.8, 4.1, 0); top.scale.setScalar(1.6); g.add(top);
    const top2 = new THREE.Mesh(cropProduce(THREE, 'carrot'), top.material); top2.position.set(0.9, 4.4, 0); top2.scale.setScalar(1.8); g.add(top2);
    signs.push({ x: wx(FMK.gate.x), y: 3.0, z: wz(FMK.gate.z) + 0.13, ry: 0, w: 3.6, h: 0.95, text: 'Đảo Nông Trại', sub: 'Trồng rau, hái quả' });
  }

  // ---- the plots: a wooden frame round each; crops, weeds and signs go on in show() ----
  const cropMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 });
  const plotLive = PLOTS.map(q => {
    const g = G(stat, [q.x, 0, q.z]);
    for (const s of [-1, 1]) { mk(g, B(PLOT_W + 0.16, 0.2, 0.12), wood, [0, 0.08, s * PLOT_D / 2]); mk(g, B(0.12, 0.2, PLOT_D), wood, [s * PLOT_W / 2, 0.08, 0]); }
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) mk(g, B(0.18, 0.28, 0.18), woodD, [x * PLOT_W / 2, 0.12, z * PLOT_D / 2]);
    // the live parts of a plot
    const l = new THREE.Group(); l.position.set(q.x, 0, q.z); live.add(l);
    const crop = new THREE.Mesh(new THREE.BufferGeometry(), cropMat); crop.castShadow = true; crop.receiveShadow = true; l.add(crop);
    const wet = mk(l, B(PLOT_W - 0.25, 0.01, PLOT_D - 0.25), mat(0x1e5a8a, { transparent: true, opacity: 0.28, depthWrite: false }), [0, 0.06, 0]); wet.castShadow = false; wet.visible = false;
    // a locked plot: grown over, with a little sign and a padlock
    const lock = G(l);
    mk(lock, B(PLOT_W - 0.2, 0.08, PLOT_D - 0.2), mat(0x6cbf48), [0, 0.06, 0]);
    for (let k = 0; k < 7; k++) mk(lock, S(0.28, 10, 8), mat(k % 2 ? 0x5aa83c : 0x7ac84a), [(R() - 0.5) * (PLOT_W - 0.9), 0.12, (R() - 0.5) * (PLOT_D - 0.9)], null, [1, 0.55, 1]);
    mk(lock, Cy(0.05, 0.05, 1.0, 6), woodD, [0, 0.5, PLOT_D / 2 - 0.3]);
    mk(lock, B(0.9, 0.55, 0.08), woodL, [0, 0.95, PLOT_D / 2 - 0.3]);
    const pad = G(lock, [0, 0.95, PLOT_D / 2 - 0.25]);
    mk(pad, B(0.26, 0.22, 0.08), mat(0xffc23a, { metalness: 0.4, roughness: 0.4 }), [0, -0.04, 0]);
    mk(pad, new THREE.TorusGeometry(0.08, 0.025, 6, 16, PI), mat(0xb8bcc8, { metalness: 0.6, roughness: 0.3 }), [0, 0.07, 0]);
    // the next plot to open shows a coin sign in place of the padlock
    const coin = G(lock, [0, 0.95, PLOT_D / 2 - 0.25]);
    mk(coin, Cy(0.17, 0.17, 0.05, 18), mat(0xffd23f, { metalness: 0.5, roughness: 0.3 }), [0, 0, 0], [PI / 2, 0, 0]);
    mk(coin, B(0.05, 0.18, 0.02), mat(0xc89a20), [0, 0, 0.03]); mk(coin, B(0.18, 0.05, 0.02), mat(0xc89a20), [0, 0, 0.03]);
    // a star that bobs over a plot that is ready
    const star = G(l, [0, 1.6, 0]);
    mk(star, new THREE.OctahedronGeometry(0.32, 0), mat(0xffd23f, { emissive: 0xffb020, emissiveIntensity: 0.6 }), [0, 0, 0], null, [0.7, 1, 0.7]);
    star.visible = false;
    return { q, l, crop, wet, lock, pad, coin, star, key: '' };
  });
  anim.push({ update: (t) => { for (const p of plotLive) if (p.star.visible) { p.star.position.y = 1.5 + Math.sin(t * 3 + p.q.i) * 0.12; p.star.rotation.y = t * 2; } } });
  // plant geometries, made when first needed: crop/stage -> geometry
  const plantGeo = new Map(), getPlant = (c, s) => { const k = c + s; if (!plantGeo.has(k)) plantGeo.set(k, cropPlant(THREE, c, s)); return plantGeo.get(k); };
  const SLOTS = [[-1.2, -0.65], [0, -0.65], [1.2, -0.65], [-1.2, 0.65], [0, 0.65], [1.2, 0.65]];
  function plotGeo(crop, stage, i) {
    const src = getPlant(crop, stage), parts = [];
    SLOTS.forEach(([x, z], k) => { const g = src.clone(); g.rotateY(((i * 7 + k * 3) % 10) * 0.63); g.scale(1.35, 1.35, 1.35); g.translate(x, 0.05, z); parts.push(g); });
    const out = new THREE.BufferGeometry(), n = parts.reduce((a, g) => a + g.attributes.position.count, 0);
    for (const name of ['position', 'normal', 'color']) { const arr = new Float32Array(n * 3); let o = 0; for (const g of parts) { arr.set(g.attributes[name].array, o); o += g.attributes[name].array.length; } out.setAttribute(name, new THREE.BufferAttribute(arr, 3)); }
    out.computeBoundingSphere();
    return out;
  }

  // ---- the field's fence (west and north) and the scarecrow ----
  {
    const F = FMK.field, rail = (x0, z0, x1, z1) => {
      const len = Math.hypot(x1 - x0, z1 - z0), n = Math.round(len / 2), a = Math.atan2(x1 - x0, z1 - z0);
      for (let k = 0; k <= n; k++) mk(stat, B(0.14, 0.9, 0.14), woodD, [wx(x0 + (x1 - x0) * k / n), 0.45, wz(z0 + (z1 - z0) * k / n)]);
      for (const y of [0.35, 0.72]) mk(stat, B(0.06, 0.12, len), wood, [wx((x0 + x1) / 2), y, wz((z0 + z1) / 2)], [0, a, 0]);
    };
    rail(F.x0, 3, F.x0, F.z0); rail(F.x0, F.z0, -5.8, F.z0);
    const g = G(live, [wx(FMK.scare.x), 0, wz(FMK.scare.z)]);
    mk(g, Cy(0.05, 0.06, 2.1, 6), woodD, [0, 1.05, 0]);
    const body = G(g, [0, 1.55, 0]);
    mk(body, B(1.5, 0.08, 0.08), woodD, [0, 0, 0]);
    mk(body, Cy(0.22, 0.3, 0.7, 10), mat(0x3d7fc0), [0, -0.15, 0]);
    for (const s of [-1, 1]) { mk(body, Cy(0.09, 0.11, 0.55, 8), mat(0xe8484f), [s * 0.45, 0, 0], [0, 0, PI / 2]); mk(body, Co(0.08, 0.18, 6), mat(0xf2d27a), [s * 0.8, 0, 0], [0, 0, s * PI / 2]); }
    mk(body, S(0.22, 14, 10), mat(0xf2d27a), [0, 0.42, 0]);
    for (const s of [-1, 1]) mk(body, S(0.03, 6, 4), mat(0x222222), [s * 0.08, 0.46, 0.19]);
    mk(body, new THREE.TorusGeometry(0.07, 0.015, 4, 10, PI), mat(0x222222), [0, 0.38, 0.19], [0, 0, PI]);
    mk(body, Cy(0.38, 0.38, 0.04, 16), mat(0xe0b45a), [0, 0.58, 0]); mk(body, Cy(0.2, 0.24, 0.22, 14), mat(0xe0b45a), [0, 0.68, 0]);
    mk(body, Cy(0.245, 0.245, 0.06, 14), mat(0xe8484f), [0, 0.62, 0]);
    anim.push({ update: t => { body.rotation.z = Math.sin(t * 1.3) * 0.05; body.rotation.y = Math.sin(t * 0.7) * 0.08; } });
  }

  // ---- the seed stall ----
  {
    const s = FMK.stand, g = G(stat, [wx(s.x), 0, wz(s.z)]);
    mk(g, B(s.w, 0.9, s.d), wood, [0, 0.45, 0]); mk(g, B(s.w + 0.1, 0.08, s.d + 0.1), woodL, [0, 0.92, 0]);
    for (let k = 0; k < 6; k++) mk(g, B(s.w + 0.02, 0.04, 0.02), woodD, [0, 0.15 + k * 0.13, s.d / 2 + 0.01]);
    for (const x of [-1, 1]) for (const z of [-1, 1]) mk(g, Cy(0.06, 0.06, 2.4, 6), woodD, [x * (s.w / 2 - 0.08), 1.2, z * (s.d / 2 - 0.08)]);
    // the striped awning
    for (let k = 0; k < 8; k++) mk(g, B(s.w / 8 + 0.01, 0.06, s.d + 0.7), k % 2 ? white : red, [-s.w / 2 + (k + 0.5) * s.w / 8, 2.45, 0.2], [0.22, 0, 0]);
    for (let k = 0; k < 8; k++) mk(g, Co(s.w / 16, 0.22, 3), k % 2 ? white : red, [-s.w / 2 + (k + 0.5) * s.w / 8, 2.2, s.d / 2 + 0.52], [PI, 0, 0]);
    // baskets of every crop on the counter
    const pm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });
    Object.keys(CROPS).forEach((c, k) => {
      const x = -s.w / 2 + 0.22 + k * (s.w - 0.44) / 7, z = k % 2 ? -0.2 : 0.25;
      mk(g, Cy(0.2, 0.15, 0.16, 12), mat(0xc8964e), [x, 1.04, z]);
      const p = new THREE.Mesh(cropProduce(THREE, c), pm); p.position.set(x, 1.1, z); p.scale.setScalar(c === 'watermelon' || c === 'pumpkin' ? 0.6 : c === 'corn' ? 0.9 : 1.1); p.castShadow = true; g.add(p);
    });
    mk(g, B(2.0, 0.5, 0.08), woodL, [0, 1.75, s.d / 2 - 0.05]);
    signs.push({ x: wx(s.x), y: 1.75, z: wz(s.z + s.d / 2 - 0.0), ry: 0, w: 1.9, h: 0.46, text: 'Hạt giống', dark: true });
  }

  // ---- the barn, the silo, hay and the tractor ----
  {
    const b = FMK.barn, g = G(stat, [wx(b.x), 0, wz(b.z)]);
    mk(g, B(b.w, 3.6, b.d), red, [0, 1.8, 0]);
    for (const s of [-1, 1]) { mk(g, B(0.22, 3.6, 0.22), white, [s * b.w / 2, 1.8, b.d / 2]); mk(g, B(0.22, 3.6, 0.22), white, [s * b.w / 2, 1.8, -b.d / 2]); }
    // the gable fronts and the roof
    for (const s of [-1, 1]) { const tri = new THREE.Shape(); tri.moveTo(-b.w / 2, 0); tri.lineTo(b.w / 2, 0); tri.lineTo(0, 2.2); tri.lineTo(-b.w / 2, 0); const tg = new THREE.ExtrudeGeometry(tri, { depth: 0.1, bevelEnabled: false }); mk(g, tg, red, [0, 3.6, s * (b.d / 2) - (s > 0 ? 0.1 : 0)]); }
    for (const s of [-1, 1]) mk(g, B(b.w / 2 / Math.cos(0.5) + 0.45, 0.16, b.d + 0.5), mat(0x7a3a2a), [s * b.w / 4, 3.6 + 1.1 + 0.08, 0], [0, 0, -s * 0.502]);
    // big doors with white crosses, a hay loft window
    const dz = b.d / 2 + 0.06;
    for (const s of [-1, 1]) {
      mk(g, B(1.5, 2.6, 0.08), mat(0xb83a32), [s * 0.78, 1.3, dz]);
      mk(g, B(1.5, 0.14, 0.1), white, [s * 0.78, 2.55, dz + 0.02]); mk(g, B(0.14, 2.6, 0.1), white, [s * (0.78 + 0.68), 1.3, dz + 0.02]);
      const L = Math.hypot(1.36, 2.4); mk(g, B(0.12, L, 0.1), white, [s * 0.78, 1.3, dz + 0.03], [0, 0, s * Math.atan2(1.36, 2.4)]);
    }
    mk(g, B(1.3, 1.0, 0.1), mat(0xf2d27a), [0, 4.3, dz]); mk(g, B(1.5, 0.12, 0.12), white, [0, 4.85, dz + 0.02]);
    for (let k = 0; k < 5; k++) mk(g, B(0.14, 0.14, 0.1), mat(0xe0b45a), [-0.45 + k * 0.22, 3.92, dz + 0.04]);
    // the weathervane
    const vane = G(live, [wx(b.x), 6.05, wz(b.z)]);
    mk(vane, Cy(0.03, 0.03, 0.6, 5), mat(0x3a3a3a), [0, 0, 0]);
    mk(vane, B(0.5, 0.25, 0.04), mat(0x3a3a3a), [0.1, 0.25, 0]); mk(vane, Co(0.08, 0.2, 4), mat(0x3a3a3a), [-0.25, 0.25, 0], [0, 0, PI / 2]);
    anim.push({ update: t => { vane.rotation.y = Math.sin(t * 0.21) * 1.2 + Math.sin(t * 0.83) * 0.2; } });
    // the silo
    const si = FMK.silo, sg = G(stat, [wx(si.x), 0, wz(si.z)]);
    mk(sg, Cy(si.r, si.r, 7, 24), mat(0xc9d2db, { metalness: 0.3, roughness: 0.5 }), [0, 3.5, 0]);
    for (let k = 1; k < 7; k++) mk(sg, Cy(si.r + 0.03, si.r + 0.03, 0.08, 24), grey, [0, k, 0]);
    mk(sg, new THREE.SphereGeometry(si.r, 24, 12, 0, PI * 2, 0, PI / 2), mat(0xe8484f), [0, 7, 0]);
    // hay bales
    for (const [x, z] of FMK.hay) { const h = G(stat, [wx(x), 0, wz(z)], [0, R() * 3, 0]); mk(h, Cy(0.7, 0.7, 1.1, 16), mat(0xe8c86a), [0, 0.7, 0], [PI / 2, 0, 0]); for (const s of [-0.3, 0.3]) mk(h, Cy(0.72, 0.72, 0.06, 16), mat(0xc8a04a), [0, 0.7, s], [PI / 2, 0, 0]); }
    // a little red tractor
    const tg = G(stat, [wx(FMK.tractor.x), 0, wz(FMK.tractor.z)], [0, PI / 2 + 0.2, 0]);
    mk(tg, B(1.0, 0.7, 2.0), red, [0, 0.95, 0.2]); mk(tg, B(0.9, 0.5, 1.0), red, [0, 0.85, 1.4]);
    mk(tg, B(1.0, 0.08, 1.0), mat(0x333333), [0, 2.0, -0.35]); for (const x of [-0.45, 0.45]) for (const z of [-0.8, 0.1]) mk(tg, Cy(0.03, 0.03, 0.75, 5), mat(0x333333), [x, 1.62, z]);
    mk(tg, B(0.5, 0.4, 0.06), mat(0xbfe8ff), [0, 1.55, 0.15]);
    mk(tg, Cy(0.06, 0.06, 0.6, 8), mat(0x555555), [0.3, 1.55, 1.3]);
    for (const s of [-1, 1]) { mk(tg, Cy(0.62, 0.62, 0.36, 18), mat(0x2a2a2a), [s * 0.66, 0.62, -0.45], [0, 0, PI / 2]); mk(tg, Cy(0.34, 0.34, 0.38, 14), mat(0xffd23f), [s * 0.66, 0.62, -0.45], [0, 0, PI / 2]); mk(tg, Cy(0.36, 0.36, 0.26, 14), mat(0x2a2a2a), [s * 0.55, 0.36, 1.45], [0, 0, PI / 2]); mk(tg, Cy(0.2, 0.2, 0.28, 12), mat(0xffd23f), [s * 0.55, 0.36, 1.45], [0, 0, PI / 2]); }
  }

  // ---- the well ----
  {
    const w = FMK.well, g = G(stat, [wx(w.x), 0, wz(w.z)]);
    mk(g, Cy(w.r, w.r + 0.05, 0.8, 18), mat(0xbdb3a4), [0, 0.4, 0]); mk(g, Cy(w.r - 0.15, w.r - 0.15, 0.82, 18), mat(0x2a5a7a), [0, 0.42, 0]);
    for (const s of [-1, 1]) mk(g, Cy(0.06, 0.06, 1.6, 6), woodD, [s * (w.r - 0.1), 1.2, 0]);
    for (const s of [-1, 1]) mk(g, B(w.r * 1.2, 0.08, 1.5), mat(0x7a3a2a), [s * w.r * 0.5, 2.15, 0], [0, 0, -s * 0.55]);
    mk(g, Cy(0.05, 0.05, w.r * 2, 6), woodD, [0, 1.7, 0], [0, 0, PI / 2]);
    mk(g, Cy(0.15, 0.12, 0.22, 10), mat(0x9a6a3a), [0.2, 1.25, 0]);
  }

  // ---- the cow pen ----
  const cows = [];
  {
    const p = FMK.pen, rail = (x0, z0, x1, z1) => {
      const len = Math.hypot(x1 - x0, z1 - z0), n = Math.round(len / 1.8), a = Math.atan2(x1 - x0, z1 - z0);
      for (let k = 0; k <= n; k++) mk(stat, B(0.14, 1.0, 0.14), white, [wx(x0 + (x1 - x0) * k / n), 0.5, wz(z0 + (z1 - z0) * k / n)]);
      for (const y of [0.45, 0.85]) mk(stat, B(0.06, 0.12, len), white, [wx((x0 + x1) / 2), y, wz((z0 + z1) / 2)], [0, a, 0]);
    };
    const x0 = p.x - p.hw, x1 = p.x + p.hw, z0 = p.z - p.hd, z1 = p.z + p.hd;
    rail(x0, z0, x1, z0); rail(x1, z0, x1, z1); rail(x1, z1, x0, z1); rail(x0, z1, x0, z0);
    mk(stat, B(2.0, 0.4, 0.6), woodD, [wx(p.x + 2.4), 0.3, wz(z0 + 0.6)]); mk(stat, B(1.8, 0.05, 0.45), mat(0x5ab8e0), [wx(p.x + 2.4), 0.48, wz(z0 + 0.6)]);
    for (let i = 0; i < 2; i++) {
      const c = makeCow(K); c.position.set(wx(p.x - 1.6 + i * 2.6), 0, wz(p.z + (i ? -0.6 : 0.8))); c.rotation.y = i ? 2.4 : -0.6; live.add(c); cows.push(c);
    }
    anim.push({ update: t => cows.forEach((c, i) => { const h = c.userData.head; h.rotation.x = 0.25 + Math.max(0, Math.sin(t * 0.5 + i * 2)) * 0.5; h.rotation.y = Math.sin(t * 0.3 + i) * 0.3; }) });
  }

  // ---- chickens pecking about the yard ----
  const hens = [];
  {
    const y = FMK.yard, free = (x, z) => Math.hypot(x - y.x, z - y.z) < y.r - 0.6 && !(Math.abs(x - FMK.stand.x) < 2.4 && Math.abs(z - FMK.stand.z) < 1.6) && Math.hypot(x - FMK.well.x, z - FMK.well.z) > 1.6;
    const spot = () => { let x, z, k = 0; do { x = y.x + (R() * 2 - 1) * y.r; z = y.z + (R() * 2 - 1) * y.r; } while (!free(x, z) && k++ < 40); return [x, z]; };
    for (let i = 0; i < 6; i++) {
      const h = makeChicken(K, i % 3 !== 0), [x, z] = spot(); h.scale.setScalar(1.1); live.add(h);
      h.userData.st = { x, z, h: R() * 6, tx: x, tz: z, wait: R() * 3, peck: 0, ph: R() * 6, spot };
      hens.push(h);
    }
    anim.push({ update: (t, dt) => { for (const h of hens) stepHen(h, t, dt); } });
  }

  // ---- the orchard: the trees, and their fruit (one instanced mesh for each kind) ----
  const treeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
  const fruitSets = {};
  {
    const treeGeo = {};
    for (const t of TREES) {
      if (!treeGeo[t.kind]) treeGeo[t.kind] = fruitTree(THREE, t.kind);
      const m = new THREE.Mesh(treeGeo[t.kind], treeMat); m.position.set(t.x, 0, t.z); m.rotation.y = (t.i * 1.7) % 6.28; m.scale.setScalar(1.12); m.castShadow = true; m.receiveShadow = true; stat.add(m);
    }
    const fm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
    for (const kind of ORCHARD.rows) {
      const trees = TREES.filter(t => t.kind === kind), slots = FRUIT_SLOTS[kind === 'banana' ? 'banana' : 'round'];
      const im = new THREE.InstancedMesh(fruitOne(THREE, kind), fm, trees.length * slots.length); im.castShadow = true;
      const mats = [];
      trees.forEach((t, k) => slots.forEach(([x, y, z], j) => {
        const ry = (t.i * 1.7) % 6.28, c = Math.cos(ry), s = Math.sin(ry), px = (x * c + z * s) * 1.12, pz = (-x * s + z * c) * 1.12;
        m4.compose(v.set(t.x + px, y * 1.12, t.z + pz), q.setFromEuler(e.set(0, R() * 6, (R() - 0.5) * 0.4)), sc.setScalar(kind === 'banana' ? 1.9 : 1.45));
        mats.push(m4.clone()); im.setMatrixAt(k * slots.length + j, m4);
      }));
      live.add(im); fruitSets[kind] = { im, trees, n: slots.length, mats };
    }
  }

  // ---- show the farm as the game has it: { open, plots: [plotState], fruit: [left] } ----
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  function show(view) {
    if (!view) return;
    plotLive.forEach((p, i) => {
      const st = view.plots[i] || { status: 'locked' }, stage = plotStage(st), locked = st.status === 'locked';
      const key = locked ? 'L' + (i === view.open ? 'n' : '') : st.status === 'empty' ? 'E' : st.crop + stage + (st.watered ? 'w' : '');
      if (key === p.key) return;
      p.key = key;
      p.lock.visible = locked; p.pad.visible = locked && i !== view.open; p.coin.visible = locked && i === view.open;
      p.star.visible = st.status === 'ready';
      p.wet.visible = !!st.watered && st.status === 'growing';
      p.crop.geometry.dispose();
      p.crop.geometry = stage >= 0 ? plotGeo(st.crop, stage, i) : new THREE.BufferGeometry();
      p.crop.visible = stage >= 0;
    });
    for (const kind of ORCHARD.rows) {
      const F = fruitSets[kind];
      F.trees.forEach((t, k) => { const left = view.fruit ? view.fruit[t.i] : ORCHARD.max; for (let j = 0; j < F.n; j++) F.im.setMatrixAt(k * F.n + j, j < left ? F.mats[k * F.n + j] : zero); });
      F.im.instanceMatrix.needsUpdate = true;
    }
  }

  root.userData = { anim, live, ground, signs, show, plots: plotLive, hens, cows, fruitSets };
  return root;
}

// chickens walk a little, stop, peck, and walk on
function stepHen(h, t, dt) {
  const s = h.userData.st;
  const d = Math.hypot(s.tx - s.x, s.tz - s.z);
  if (d < 0.15) {
    s.wait -= dt;
    s.peck = Math.max(0, Math.sin(t * 9 + s.ph)) * (s.wait > 0 ? 1 : 0);
    if (s.wait <= 0) { [s.tx, s.tz] = s.spot(); s.wait = 1.5 + Math.random() * 3.5; }
  } else {
    const want = Math.atan2(s.tx - s.x, s.tz - s.z), diff = Math.atan2(Math.sin(want - s.h), Math.cos(want - s.h));
    s.h += Math.max(-4 * dt, Math.min(4 * dt, diff));
    const sp = 0.7 * Math.max(0, Math.cos(diff));
    s.x += Math.sin(s.h) * sp * dt; s.z += Math.cos(s.h) * sp * dt; s.peck = 0;
    const [a, b] = h.userData.legs; a.rotation.x = Math.sin(t * 14 + s.ph) * 0.6; b.rotation.x = -a.rotation.x;
  }
  h.position.set(s.x, Math.abs(Math.sin(t * 14 + s.ph)) * 0.02 * (d > 0.15 ? 1 : 0), s.z);
  h.rotation.set(s.peck * 0.6, s.h, 0);
}

// ================= what the button does on the farm =================
const priceText = p => p ? (p.gold ? `${p.gold} vàng` : `${p.gems} kim cương`) : 'miễn phí';
const timeText = ms => { const s = Math.ceil(ms / 1000), m = Math.floor(s / 60); return m ? `${m} phút${s % 60 ? ' ' + (s % 60) + ' giây' : ''}` : `${s} giây`; };
export const SEED_ORDER = Object.keys(CROPS);
export class FarmCtl {
  constructor(stage, isle) {
    this.st = stage; this.ud = isle.userData; this.view = null; this.seed = SEED_ORDER[0];
  }
  setView(v) { this.view = v; this.ud.show(v); }
  // what she stands by: a plot, a tree or the seed stall
  near() {
    const p = this.st.leadObj().position;
    if (Math.hypot(p.x - FMX, p.z - FMZ) > 34) return null;
    let best = null, bd = 1e9;
    const look = (kind, i, e, r) => { const d = Math.hypot(p.x - e[0], p.z - e[1]); if (d < r && d < bd) { bd = d; best = { kind, i }; } };
    for (const q of PLOTS) look('plot', q.i, q.entry, 1.35);
    for (const t of TREES) look('tree', t.i, t.entry, 1.3);
    look('stand', 0, STAND_ENTRY, 1.7);
    return best;
  }
  hint() {
    if (!this.view) return null;
    const n = this.near(); if (!n) return null;
    if (n.kind === 'stand') return 'Đổi hạt giống';
    if (n.kind === 'tree') { const k = TREES[n.i].kind, left = this.view.fruit[n.i]; return left > 0 ? `Hái ${FOODS[k].name.toLowerCase()}` : 'Chờ quả chín'; }
    const st = this.view.plots[n.i];
    if (st.status === 'locked') return n.i === this.view.open ? `Mở ô đất (${priceText(PLOT_PRICES[n.i])})` : 'Ô đất đang khóa';
    if (st.status === 'empty') return `Gieo ${CROPS[this.seed].name.toLowerCase()}`;
    if (st.status === 'ready') return 'Thu hoạch';
    return st.watered ? `Đang lớn ${Math.floor(st.progress * 100)}%` : 'Tưới nước';
  }
  // face the thing she works on
  face(x, z) { const p = this.st.leadObj().position, w = this.st.walk; w.face = Math.atan2(x - p.x, z - p.z); }
  press() {
    const n = this.near(), S = this.st; if (!n || !this.view) return false;
    const say = (m, bad) => S.onFarm && S.onFarm('say', -1, { msg: m, bad });
    if (n.kind === 'stand') {
      this.seed = SEED_ORDER[(SEED_ORDER.indexOf(this.seed) + 1) % SEED_ORDER.length];
      const c = CROPS[this.seed]; say(`Chọn hạt ${c.name.toLowerCase()}: ${priceText(c.seed)}, chín sau ${timeText(c.time * 1000)}`);
      this.face(wx(FMK.stand.x), wz(FMK.stand.z));
      return true;
    }
    if (n.kind === 'tree') {
      const t = TREES[n.i]; this.face(t.x, t.z);
      const res = S.onFarm ? S.onFarm('pick', n.i) : null;
      if (res && res.ok) this.puff('sparkle', t.x, 1.9, t.z, 8, 1.2);
      return true;
    }
    const q = PLOTS[n.i], st = this.view.plots[n.i]; this.face(q.x, q.z);
    if (st.status === 'locked') {
      if (n.i !== this.view.open) { say('Hãy mở các ô đất phía trước trước nhé', true); return true; }
      const res = S.onFarm ? S.onFarm('open', n.i) : null; if (res && res.ok) this.puff('star', q.x, 0.6, q.z, 14, 1.6);
    } else if (st.status === 'empty') {
      const res = S.onFarm ? S.onFarm('plant', n.i, { crop: this.seed }) : null; if (res && res.ok) this.puff('dust', q.x, 0.2, q.z, 12, 1.6);
    } else if (st.status === 'ready') {
      const res = S.onFarm ? S.onFarm('harvest', n.i) : null; if (res && res.ok) { this.puff('star', q.x, 0.8, q.z, 12, 1.6); this.puff('sparkle', q.x, 0.6, q.z, 10, 1.6); }
    } else if (!st.watered) {
      const res = S.onFarm ? S.onFarm('water', n.i) : null; if (res && res.ok) this.rain(q.x, q.z);
    } else say(`Còn ${timeText(st.left)} nữa là chín`);
    return true;
  }
  puff(kind, x, y, z, n, spread) {
    for (let i = 0; i < n; i++) { const a = Math.random() * PI * 2, r = Math.random() * spread; this.st.spawn(kind, new THREE.Vector3(x + Math.cos(a) * r, y, z + Math.sin(a) * r * 0.8), new THREE.Vector3(Math.cos(a) * 0.4, 1.2 + Math.random() * 1.2, Math.sin(a) * 0.4), 1.0 + Math.random() * 0.6, 0.22 + Math.random() * 0.15, true); }
  }
  // water drops falling all over the plot for a moment
  rain(x, z) {
    let k = 0;
    const tick = () => { for (let i = 0; i < 6; i++) this.st.spawn('drop', new THREE.Vector3(x + (Math.random() - 0.5) * PLOT_W, 1.6 + Math.random() * 0.4, z + (Math.random() - 0.5) * PLOT_D), new THREE.Vector3(0, -2.5, 0), 0.6, 0.12, true); if (++k < 10) setTimeout(tick, 70); };
    tick();
  }
  // a tap on a plot, a tree or the stall walks there
  tapGround(x, z) {
    if (Math.hypot(x - FMX, z - FMZ) > 34) return false;
    let e = null;
    for (const q of PLOTS) if (Math.abs(x - q.x) < PLOT_W / 2 + 0.3 && Math.abs(z - q.z) < PLOT_D / 2 + 0.3) e = q;
    for (const t of TREES) if (Math.hypot(x - t.x, z - t.z) < 1.4) e = t;
    if (Math.abs(x - wx(FMK.stand.x)) < FMK.stand.w / 2 + 0.3 && Math.abs(z - wz(FMK.stand.z)) < FMK.stand.d / 2 + 0.3) e = { x: wx(FMK.stand.x), z: wz(FMK.stand.z), entry: STAND_ENTRY };
    if (!e) return false;
    return this.st.walkPath(e.entry[0], e.entry[1], () => this.face(e.x, e.z)) ? 'walk' : false;
  }
}
