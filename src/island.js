// The home island: grass with a sandy beach in a turquoise sea, the house, windmill, gazebo, fountain,
// trees, flowers and the wooden bridges toward the islands that open later. Built from simple shapes (three r160),
// usable in the browser and in node (no canvas needed: the ground picture is computed pixel by pixel).
import { kit } from './pets.js';

// ---------- shape of the islands ----------
// An island's edge is a wobbly circle: radius R(angle). u = distance / R(angle) is 1 at the grass edge.
export const HOME = { x: 0, z: 0, r: 40, seed: 0 };
export const WATER_Y = -0.55;
const wob = (a, seed) => 1 + 0.06 * Math.sin(3 * a + 0.4 + seed) + 0.04 * Math.sin(5 * a + 1.3 + seed * 2.1) + 0.025 * Math.sin(7 * a + 2.1 + seed * 3.7);
export function edgeR(isl, a) { return isl.r * wob(a, isl.seed); }
export function islandU(isl, x, z) { const dx = x - isl.x, dz = z - isl.z; return Math.hypot(dx, dz) / edgeR(isl, Math.atan2(dz, dx)); }
export const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// ground height from u: flat grass, a soft rounded edge, a sandy beach just above the water, then the sea floor
export function groundY(u) {
  if (u <= 0.9) return 0;
  if (u <= 1.0) return -0.28 * ss(0.9, 1.0, u);
  if (u <= 1.13) return -0.28 - 0.2 * ss(1.0, 1.13, u);
  return -0.48 - 2.6 * ss(1.13, 1.65, u);
}

// ---------- small value noise ----------
export function hash(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
export function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export const fbm = (x, y) => vnoise(x, y) * 0.55 + vnoise(x * 2.1 + 5.2, y * 2.1 + 1.3) * 0.3 + vnoise(x * 4.3 + 9.1, y * 4.3 + 7.7) * 0.15;

// ---------- layout (world units; the pet stands about 1.15 tall, a door is about 2) ----------
export const HOUSE = { x: 0, z: -12, w: 7, d: 5.4 };
export const DOOR = { x: 0, z: HOUSE.z + HOUSE.d / 2 + 1.9 };
export const PLAZA = { x: 0, z: 1.5, r: 4.4 };
export const FOUNTAIN = { x: 0, z: 1.5, r: 2.1 };
export const WINDMILL = { x: 13.5, z: -9.5, r: 2.0 };
export const GAZEBO = { x: -12.5, z: 7.5, r: 2.9 };
export const KENNEL = { x: -6.2, z: -9.2, ry: 0.35 };
export const POND = { x: 11.5, z: 10.5, rx: 3.4, rz: 2.5 };
// bridges to the islands that open later; a is the direction from the island's middle
export const BRIDGES = [
  { id: 'fish', a: Math.PI, name: 'Đảo Câu Cá', open: true },
  { id: 'snow', a: 0, name: 'Đảo Tuyết', open: true },
  { id: 'park', a: Math.PI / 2, name: 'Đảo Vui Chơi', open: true },
  { id: 'farm', a: -Math.PI / 2, name: 'Đảo Nông Trại', open: true },
];
// the islands are about 100 m apart: each bridge runs that far over the sea
export const BRIDGE_LEN = 100, BRIDGE_W = 7;
for (const b of BRIDGES) {
  const r0 = edgeR(HOME, b.a) * 1.06;
  b.dx = Math.cos(b.a); b.dz = Math.sin(b.a);
  b.x0 = b.dx * r0; b.z0 = b.dz * r0; b.len = BRIDGE_LEN;
  b.gate = { x: b.x0 + b.dx * (BRIDGE_LEN - 0.6), z: b.z0 + b.dz * (BRIDGE_LEN - 0.6) };
}
// The open bridges land on the beach of an island of their own: each sits just past its bridge's end.
const across = (id, isl) => { const b = BRIDGES.find(b => b.id === id), d = b.len + edgeR(isl, b.a + Math.PI) * 1.05; isl.x = b.x0 + b.dx * d; isl.z = b.z0 + b.dz * d; return isl; };
export const PARK = across('park', { x: 0, z: 0, r: 46, seed: 3.1 });   // the amusement island, south (park.js)
export const FISH = across('fish', { x: 0, z: 0, r: 43, seed: 7.7 });   // the fishing island, west (fishisle.js)
export const SNOW = across('snow', { x: 0, z: 0, r: 54, seed: 8.9 });   // the snow island, east (snowisle.js)
export const FARM = across('farm', { x: 0, z: 0, r: 48, seed: 4.3 });   // the farm island, north (farmisle.js)
// the box the walking maps (nav.js) cover: every island out to its swimming water
export const NAV_BOUNDS = { minX: FISH.x - FISH.r * 1.45, maxX: SNOW.x + SNOW.r * 1.45, minZ: FARM.z - FARM.r * 1.45, maxZ: PARK.z + PARK.r * 1.45 };
// each island's own file fills its hook: floor heights (stand), where it can't be walked (walk),
// its solid things (block) and where one swims (swim)
const hook = () => ({ stand: null, walk: null, block: [], swim: null });
export const PARK_HOOK = hook(), FISH_HOOK = hook(), SNOW_HOOK = hook(), FARM_HOOK = hook();
export const ZONES = [{ id: 'park', isl: PARK, hook: PARK_HOOK }, { id: 'fish', isl: FISH, hook: FISH_HOOK }, { id: 'snow', isl: SNOW, hook: SNOW_HOOK }, { id: 'farm', isl: FARM, hook: FARM_HOOK }];
// which island a point belongs to: the one it is most inside (null: home)
export function zoneAt(x, z) {
  if (Math.abs(x) < HOME.r * 1.2 && Math.abs(z) < HOME.r * 1.2) return null;
  let best = null, bu = islandU(HOME, x, z);
  for (const zn of ZONES) { const u = islandU(zn.isl, x, z); if (u < bu) { bu = u; best = zn; } }
  return best;
}
// paths: polylines of [x, z], half width w
export const PATHS = [
  { w: 0.85, pts: [[0, DOOR.z - 0.6], [0, -4], [0, PLAZA.z - PLAZA.r + 0.3]] },
  { w: 0.85, pts: [[0, PLAZA.z + PLAZA.r - 0.3], [0.3, 9], [1.4, 15], [0.6, 20], [0, edgeR(HOME, Math.PI / 2) * 1.08]] },
  { w: 0.85, pts: [[PLAZA.r - 0.3, PLAZA.z], [8, 2.6], [14, 0.8], [19, 0.2], [edgeR(HOME, 0) * 1.08, 0]] },
  { w: 0.85, pts: [[-PLAZA.r + 0.3, PLAZA.z], [-8, 0.6], [-14, 1.8], [-19, 0.4], [-edgeR(HOME, Math.PI) * 1.08, 0]] },
  { w: 0.65, pts: [[2.6, DOOR.z + 0.2], [7, -7.6], [11.2, -8.3]] },
  { w: 0.65, pts: [[-9.5, 1.0], [-11.2, 4.2], [-12.0, 5.3]] },
  { w: 0.6, pts: [[-1.6, DOOR.z + 0.4], [-4.4, -7.6], [-5.6, -8.2]] },
];
// flower beds: soil ellipses filled with flowers, some with a little white fence
export const BEDS = [
  { x: -4.3, z: -7.2, rx: 1.5, rz: 0.75, fence: false },
  { x: 4.3, z: -7.2, rx: 1.5, rz: 0.75, fence: false },
  ...[0.55, 2.6, 3.7, 5.75].map(a => ({ x: PLAZA.x + Math.cos(a) * 6.0, z: PLAZA.z + Math.sin(a) * 6.0, rx: 1.35, rz: 0.95, ry: -a, fence: true })),
  { x: 6.5, z: -12.5, rx: 2.4, rz: 1.1, fence: true, veg: true },
];
// trees: [x, z, kind, size]
export const TREES = [
  [-6.4, -2.4, 'cherry', 1], [6.6, -2.2, 'cherry', 1], [-7.5, 12.5, 'cherry', 1.1], [6.2, 14.2, 'cherry', 0.9], [-15.5, -6.2, 'cherry', 1.15],
  [-4.0, -17.0, 'round', 1.2], [1.5, -17.0, 'round', 1.0], [-9.5, -14.0, 'round', 1.1], [9.5, -15.8, 'pine', 1.0], [12.5, -14.5, 'pine', 0.85],
  [-13.5, -11.0, 'pine', 1.05], [-17.8, -1.0, 'round', 1.0], [-18.5, 7.0, 'round', 0.9], [-16.5, 13.0, 'pine', 0.95], [-11.0, 16.5, 'round', 1.0],
  [-4.8, 19.0, 'round', 0.9], [5.5, 19.5, 'pine', 0.85], [15.0, 15.5, 'round', 1.0], [18.6, 6.5, 'round', 0.95], [18.4, -5.0, 'cherry', 1.0],
  [16.8, -9.0, 'round', 0.85], [-8.5, -19.0, 'pine', 0.9], [-21.0, -6.5, 'palm', 1.0], [21.5, 9.5, 'palm', 1.0], [-6.0, 23.5, 'palm', 0.95], [7.5, 23.0, 'palm', 1.05],
];
export const BENCHES = [0.95, 2.2, 4.1, 5.35].map(a => ({ x: PLAZA.x + Math.cos(a) * 3.7, z: PLAZA.z + Math.sin(a) * 3.7, ry: -a - Math.PI / 2 }));
export const LAMPS = [[-1.5, -5.2], [1.5, -5.2], [-1.6, 8.6], [1.9, 15.2], [-1.4, 19.8], [7, 3.9], [13, 2.2], [-7, -0.8], [-13.5, 3.2], [3.9, -8.9], [9.5, -6.9]];
export const ARCH = { x: 1.25, z: 16.2, ry: -0.17 };

// bushes round the edge and by the house: [x, z, size, flower colour or null]
export const BUSHES = [[-4.3, -9.4, 0.9, 0xff6f91], [4.3, -9.4, 0.9, 0xffffff], [-3.6, -14.8, 1, null], [3.6, -14.9, 1, null], [-8.0, -11.5, 0.9, 0xffd23f], [8.0, -11.6, 0.9, null],
  [-20, 3, 1, null], [20.5, 1.5, 0.9, 0xff6f91], [-9, 19.5, 1, null], [10.5, 18.5, 0.9, 0xffffff], [16, -12.5, 0.9, null], [-17.5, -9.5, 1, 0xff6f91], [2.8, 21.5, 0.8, null],
  [8.6, 8.5, 0.7, null], [14.6, 12.5, 0.7, 0xff6f91], [-12.5, -3.5, 0.8, null]];
export const POPCORN = { x: 3.4, z: 9.0, ry: -Math.PI / 2 };
export const POND_BRIDGE = { x: POND.x, z: POND.z, len: 5.8 };
export const ROCKS = [[15.9, 7.6, 1.5, 0.4], [-14.6, -4.4, 1.3, 2.1], [10.0, -11.6, 1.6, 4.0], [-10.4, 13.6, 1.4, 1.0], [17.2, 9.0, 0.9, 5.2]];
// Spots for the hand-made scenery models (see props.js). Each is { k: model, x, z, ry, h or w, y?, rz? }.
// the rocking horses in the little play corner south-west of the plaza (horse.js): the child's, and a small one
// beside it for the pet; h is the way the head points (0 is +z), s the size (the model is 1.9 tall)
export const HORSES = [{ x: -5.8, z: 8.9, h: Math.PI / 2, s: 0.92 }, { x: -5.8, z: 7.2, h: Math.PI / 2, s: 0.72, pet: true }];
export const PROP_SPOTS = (() => {
  const out = [], rnd = rng(19), round = ['maple', 'oak1', 'oak2'];
  let ri = 0;
  for (const [x, z, k, s] of TREES) {
    if (k === 'round') out.push({ k: round[ri++ % 3], x, z, ry: rnd() * 6.28, h: 4.9 * s });
    else if (k === 'cherry') out.push({ k: 'cherry', x, z, ry: rnd() * 6.28, h: 4.0 * s });
  }
  BENCHES.forEach((b, i) => out.push({ k: i % 2 ? 'bench1' : 'bench0', x: b.x, z: b.z, ry: b.ry, w: 1.8 }));
  out.push({ k: 'fountain', x: FOUNTAIN.x, z: FOUNTAIN.z, ry: Math.PI / 2, w: 4.4 });
  for (const b of BEDS) if (b.fence && !b.veg) {
    const c = Math.cos(b.ry || 0), sn = Math.sin(b.ry || 0);
    out.push({ k: 'hydrangea', x: b.x, z: b.z, ry: rnd() * 6.28, h: 1.25 });
    for (const d of [-0.82, 0.82]) out.push({ k: 'flowerbush', x: b.x + c * d, z: b.z + sn * d, ry: rnd() * 6.28, h: 0.5 });
  }
  for (const [x, z, s, f] of BUSHES) out.push(f != null ? { k: 'flowerbush', x, z, ry: rnd() * 6.28, h: 0.85 * s } : { k: 'grass', x, z, ry: rnd() * 6.28, h: 0.62 * s });
  // flower planters along both sides of the house path and the south path
  const planter = (x, z, dx, dz) => out.push({ k: 'fence', x, z, ry: Math.atan2(-dz, dx), w: 2.0, planter: true });
  for (const z of [-7.0, -3.9]) for (const sx of [-1, 1]) planter(sx * 1.75, z, 0, 1);
  const southX = z => 0.3 + (z - 9) / 6 * 1.1;
  for (const z of [10.6, 12.9]) for (const sx of [-1, 1]) planter(southX(z) + sx * 1.75, z, 1.1 / 6, 1);
  out.push({ k: 'popcorn', x: POPCORN.x, z: POPCORN.z, ry: POPCORN.ry, h: 1.9 });
  out.push({ k: 'bridge1', x: POND_BRIDGE.x, z: POND_BRIDGE.z, ry: Math.PI / 2, w: POND_BRIDGE.len, y: -0.05 });
  for (const [x, z, w, ry] of ROCKS) out.push({ k: 'rock', x, z, ry, w });
  // the beach: rocks round the shore
  for (let i = 0; i < 24; i++) {
    const a = rnd() * 6.28, u = 1.03 + rnd() * 0.12, r = edgeR(HOME, a) * u;
    if (BRIDGES.some(b => Math.abs(Math.atan2(Math.sin(a - b.a), Math.cos(a - b.a))) < 0.2)) continue;
    out.push({ k: 'rock', x: Math.cos(a) * r, z: Math.sin(a) * r, y: groundY(u) - 0.05, ry: rnd() * 6.28, w: 0.6 + rnd() * 0.9, beach: true });
  }
  return out;
})();

// Where the pet may stand: the island (grass and beach) or a bridge up to its gate.
export function onBridge(x, z) {
  for (const b of BRIDGES) {
    const px = x - b.x0, pz = z - b.z0, along = px * b.dx + pz * b.dz, side = -px * b.dz + pz * b.dx;
    if (along > -RAMP && along < b.len + (b.open ? RAMP : -1.1) && Math.abs(side) < BRIDGE_W / 2 - 0.25) return { b, along };
  }
  return null;
}
// The boat jetty on the home island's south-east beach: a wooden walk from the sand out over deep water, where
// the motorboat (boat.js) waits. a: its way out from the island's middle; it runs from u0 to u1 (see islandU).
export const JETTY = (() => {
  const a = 0.85, dx = Math.cos(a), dz = Math.sin(a), r = edgeR(HOME, a), u0 = 1.0, u1 = 1.38;
  return { a, dx, dz, x0: dx * r * u0, z0: dz * r * u0, len: r * (u1 - u0), w: 1.7, y: 0.1 };
})();
export function onJetty(x, z, pad = 0) {
  const J = JETTY, px = x - J.x0, pz = z - J.z0, along = px * J.dx + pz * J.dz, side = -px * J.dz + pz * J.dx;
  return along > -0.6 - pad && along < J.len + pad && Math.abs(side) < J.w / 2 - 0.2 + pad;
}
export function bridgeY(along) { const t = Math.min(1, Math.max(0, along / BRIDGE_LEN)); return -0.22 + Math.sin(t * Math.PI) * 1.0 + 0.02; }
// each end of a bridge runs down onto the beach in a ramp RAMP long (the road's end, on the sand)
export const RAMP = 6;
export function rampY(along) { const out = along < 0 ? -along : along - BRIDGE_LEN; return bridgeY(0) - Math.max(0, out) * 0.07; }
// raised floors one can walk on (the station platforms and their stairs): each a function (x, z) giving the floor's
// height there, or null off it. They are filled in by the modules that build them.
export const STANDS = [];
export function onStand(x, z) { let h = null; for (const f of STANDS) { const v = f(x, z); if (v != null && (h == null || v > h)) h = v; } return h; }
function floorY(x, z) {
  const sh = onStand(x, z); if (sh != null) return Math.max(sh, floorY0(x, z));
  return floorY0(x, z);
}
// the floor without the raised ones (what is under a platform)
export function groundUnder(x, z) { return floorY0(x, z); }
function floorY0(x, z) {
  const br = onBridge(x, z), zn = zoneAt(x, z);
  let g = groundY(islandU(HOME, x, z));
  if (zn) {
    const h = zn.hook.stand && zn.hook.stand(x, z);
    if (h != null && !br) return h;
    g = Math.max(g, h != null ? h : groundY(islandU(zn.isl, x, z)));
  }
  if (br && br.along > 0 && br.along < br.b.len) return Math.max(g, bridgeY(br.along));
  if (br) return Math.max(g, rampY(br.along));
  if (onJetty(x, z)) return Math.max(g, JETTY.y);
  if (Math.hypot(x - GAZEBO.x, z - GAZEBO.z) < GAZEBO.r - 0.2) return 0.24;
  return g;
}
// The sea off every island's beach can be swum in, out to SEA_U (u, see islandU: 1 is the grass edge), wherever the
// floor is deeper than SEA_DEEP under the water; the pool and the fishing lake are swum in by their own hooks.
export const SEA_U = 1.42, SEA_DEEP = 0.25, SWIM_SINK = 0.18;
export const nearestU = (x, z) => { let u = islandU(HOME, x, z); for (const zn of ZONES) u = Math.min(u, islandU(zn.isl, x, z)); return u; };
function inSea(x, z) { return nearestU(x, z) > 1.0 && floorY(x, z) < WATER_Y - SEA_DEEP; }
export function swimAt(x, z) {
  if (onBridge(x, z) || onJetty(x, z) || onStand(x, z) != null) return false;
  const zn = zoneAt(x, z);
  if (zn && zn.hook.swim && zn.hook.swim(x, z)) return true;
  return inSea(x, z);
}
// how high one stands: on the ground, or swimming, a little under the water's top
export function standY(x, z) {
  if (!onBridge(x, z) && !onJetty(x, z) && onStand(x, z) == null && inSea(x, z)) return WATER_Y - SWIM_SINK;
  return floorY(x, z);
}
export function walkable(x, z) {
  if (onBridge(x, z) || onJetty(x, z) || onStand(x, z) != null) return true;
  const zn = zoneAt(x, z);
  if (zn) return islandU(zn.isl, x, z) <= SEA_U && (!zn.hook.walk || zn.hook.walk(x, z));
  if (islandU(HOME, x, z) > SEA_U) return false;
  const p = POND, e = ((x - p.x) / (p.rx + 0.25)) ** 2 + ((z - p.z) / (p.rz + 0.25)) ** 2;
  return e > 1;
}

// Solid things, as circles {x, z, r} and boxes {x, z, hw, hd}, or a shape of its own {x, z, r, f} inside the circle,
// f(x, z, pad) telling whether one is that close to it.
export const BLOCK = [
  { x: HOUSE.x, z: HOUSE.z, hw: HOUSE.w / 2 + 0.25, hd: HOUSE.d / 2 + 0.25 },
  { x: HOUSE.x + 3.3, z: HOUSE.z + 3.0, r: 0.45 }, { x: HOUSE.x - 3.3, z: HOUSE.z + 3.0, r: 0.45 },
  { x: FOUNTAIN.x, z: FOUNTAIN.z, r: FOUNTAIN.r + 0.15 },
  { x: WINDMILL.x, z: WINDMILL.z, r: WINDMILL.r + 0.2 },
  { x: KENNEL.x, z: KENNEL.z, r: 1.0 },
  ...TREES.map(([x, z, k, s]) => ({ x, z, r: (k === 'palm' ? 0.35 : 0.45) * s })),
  ...BENCHES.map(b => ({ x: b.x, z: b.z, r: 0.75 })),
  ...LAMPS.map(([x, z]) => ({ x, z, r: 0.2 })),
  ...BEDS.map(b => ({ x: b.x, z: b.z, r: Math.max(b.rx, b.rz) * 0.85 })),
  { x: ARCH.x - 1.55, z: ARCH.z, r: 0.25 }, { x: ARCH.x + 1.55, z: ARCH.z, r: 0.25 },
  // gazebo posts (the floor is open to walk on)
  ...[0, 1, 2, 3, 4].map(i => { const a = Math.PI / 2 + 0.52 + i * (Math.PI * 2 - 1.04) / 4; return { x: GAZEBO.x + Math.cos(a) * 2.45, z: GAZEBO.z + Math.sin(a) * 2.45, r: 0.2 }; }),
  ...BRIDGES.filter(b => !b.open).map(b => ({ x: b.gate.x, z: b.gate.z, r: 0.9 })),
  ...HORSES.flatMap(h => [-1, 1].map(d => ({ x: h.x + Math.sin(h.h) * d * 0.55 * h.s, z: h.z + Math.cos(h.h) * d * 0.55 * h.s, r: 0.65 * h.s }))),
];
// the scenery models that stand in the way
for (const p of PROP_SPOTS) {
  if (p.planter) { const c = Math.cos(p.ry), sn = -Math.sin(p.ry); for (const d of [-0.55, 0.55]) BLOCK.push({ x: p.x + c * d, z: p.z + sn * d, r: 0.42 }); }
  else if (p.k === 'rock' && !p.beach) BLOCK.push({ x: p.x, z: p.z, r: p.w * 0.42 });
  else if (p.k === 'popcorn') BLOCK.push({ x: p.x, z: p.z, r: 0.85 });
  else if (p.k === 'bridge1') for (const d of [-1, 1]) BLOCK.push({ x: p.x, z: p.z + d * (p.w / 2 - 0.4), r: 0.6 });
  else if (p.k === 'flowerbush' || p.k === 'grass') { if (!BEDS.some(b => Math.hypot(p.x - b.x, p.z - b.z) < 1.2)) BLOCK.push({ x: p.x, z: p.z, r: 0.55 * (p.h / 0.7), soft: true }); }
}
// soft: things a car drives through (tufts of grass and little flowering bushes); people walk round them
export function blocked(x, z, pad = 0.35, hard = false) {
  const zn = zoneAt(x, z);
  for (const o of zn ? zn.hook.block : BLOCK) {
    if (hard && o.soft) continue;
    if (o.f) { const dx = x - o.x, dz = z - o.z, rr = o.r + pad; if (dx * dx + dz * dz < rr * rr && o.f(x, z, pad)) return true; }
    else if (o.r != null) { const dx = x - o.x, dz = z - o.z, rr = o.r + pad; if (dx * dx + dz * dz < rr * rr) return true; }
    else if (Math.abs(x - o.x) < o.hw + pad && Math.abs(z - o.z) < o.hd + pad) return true;
  }
  return false;
}

// ---------- the ground picture ----------
function segDist(px, pz, ax, az, bx, bz) {
  const vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz, t = l2 ? Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / l2)) : 0;
  return Math.hypot(px - ax - vx * t, pz - az - vz * t);
}
export function pathDist(x, z) {
  let d = 1e9;
  for (const p of PATHS) for (let i = 0; i < p.pts.length - 1; i++) { const a = p.pts[i], b = p.pts[i + 1]; d = Math.min(d, segDist(x, z, a[0], a[1], b[0], b[1]) - p.w); }
  d = Math.min(d, Math.hypot(x - PLAZA.x, z - PLAZA.z) - PLAZA.r);
  return d;
}
// cobbles: distance to the nearest and second nearest stone centre on a jittered grid
export function cobble(x, z, cell) {
  const gx = Math.floor(x / cell), gz = Math.floor(z / cell); let d1 = 9, d2 = 9, id = 0;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    const cx = gx + i, cz = gz + j, px = (cx + 0.15 + hash(cx, cz) * 0.7) * cell, pz = (cz + 0.15 + hash(cz + 31, cx + 7) * 0.7) * cell;
    const d = Math.hypot(x - px, z - pz);
    if (d < d1) { d2 = d1; d1 = d; id = hash(cx * 3 + 1, cz * 5 + 2); } else if (d < d2) d2 = d;
  }
  return { edge: d2 - d1, id };
}
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const C = h => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255];
export const GRASS_A = C(0x63b83f), GRASS_B = C(0x8fd450), GRASS_C = C(0x4fa236), SAND = C(0xf5e0a6), SAND_W = C(0xd9be84), SOIL = C(0x8a5a36), SOIL_D = C(0x6a4228);
export const STONE = C(0xf0e2c2), STONE_B = C(0xe3cfa5), GROUT = C(0xb89c70), PLAZA_C = C(0xf4e9d2);
// One square picture covering [-half, half] around the island, RGBA bytes (in sRGB).
export function groundPixels(N, half) {
  const out = new Uint8Array(N * N * 4);
  // distance to the paths on a coarse grid, read back smoothly per pixel (far quicker than per pixel)
  const G = 288, gs = half * 2 / (G - 1), pdf = new Float32Array(G * G);
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) pdf[j * G + i] = pathDist(-half + i * gs, -half + j * gs);
  const pdAt = (x, z) => {
    const fx = (x + half) / gs, fz = (z + half) / gs, i = Math.min(G - 2, Math.max(0, fx | 0)), j = Math.min(G - 2, Math.max(0, fz | 0)), u = fx - i, v = fz - j, k = j * G + i;
    return (pdf[k] * (1 - u) + pdf[k + 1] * u) * (1 - v) + (pdf[k + G] * (1 - u) + pdf[k + G + 1] * u) * v;
  };
  const beds = BEDS.map(b => ({ ...b, ca: Math.cos(b.ry || 0), sa: Math.sin(b.ry || 0), R: Math.max(b.rx, b.rz) * 1.2 }));
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = -half + (i + 0.5) / N * half * 2, z = -half + (j + 0.5) / N * half * 2;
    const u = islandU(HOME, x, z);
    const o = (j * N + i) * 4;
    const n2 = vnoise(x * 1.7, z * 1.7);
    let c;
    if (u > 1.0) {
      const sand = mix(SAND, SAND_W, ss(1.06, 1.16, u) * 0.85);
      c = mix(sand, SAND, n2 * 0.2);
    } else {
      const n = fbm(x * 0.18, z * 0.18);
      c = mix(GRASS_A, GRASS_B, ss(0.35, 0.75, n));
      c = mix(c, GRASS_C, ss(0.62, 0.9, vnoise(x * 0.09 + 30, z * 0.09 + 11)) * 0.6);
      if (n2 > 0.82) c = mix(c, GRASS_B, 0.35);
      c = mix(c, mix(SAND, SAND_W, n2 * 0.2), ss(0.955, 1.0, u + (n - 0.5) * 0.03));
      for (const b of beds) {
        const px = x - b.x, pz = z - b.z; if (Math.abs(px) > b.R || Math.abs(pz) > b.R) continue;
        const lx = px * b.ca + pz * b.sa, lz = -px * b.sa + pz * b.ca, e = Math.hypot(lx / b.rx, lz / b.rz);
        if (e < 1.12) c = mix(c, mix(SOIL, SOIL_D, n2 * 0.6), ss(1.12, 1.0, e));
      }
      const pd = pdAt(x, z);
      if (pd < 0.25) {
        const r = Math.hypot(x - PLAZA.x, z - PLAZA.z);
        let st;
        if (r < PLAZA.r + 0.1) {
          // the plaza: rings of stones round the fountain
          const a = Math.atan2(z - PLAZA.z, x - PLAZA.x), ring = Math.floor(r / 0.7), k = Math.max(6, ring * 6), seg = (a / (Math.PI * 2) + 0.5) * k + ring * 0.5;
          const er = Math.min(r / 0.7 - ring, 1 - (r / 0.7 - ring)) * 0.7, ea = Math.min(seg % 1, 1 - seg % 1) * (Math.PI * 2 * r / k);
          const id = hash(ring, Math.floor(seg));
          st = mix(mix(PLAZA_C, STONE_B, id * 0.5), GROUT, ss(0.075, 0.025, Math.min(er, ea)));
        } else {
          const cb = cobble(x, z, 0.78);
          st = mix(mix(STONE, STONE_B, cb.id * 0.7), GROUT, ss(0.085, 0.03, cb.edge));
        }
        c = mix(c, st, ss(0.25, 0.0, pd + (n2 - 0.5) * 0.12));
      }
    }
    out[o] = Math.round(Math.min(1, c[0]) * 255); out[o + 1] = Math.round(Math.min(1, c[1]) * 255); out[o + 2] = Math.round(Math.min(1, c[2]) * 255); out[o + 3] = 255;
  }
  return out;
}

// ---------- building blocks ----------
export function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// A disc-like height field around an island: polar rings out to 1.7 x its radius, vertex colours for the far islands.
export function islandGeo(THREE, isl, rings, segs, opt = {}) {
  const pos = [], uv = [], col = [], idx = [];
  const tOf = k => { const t = k / rings; return t < 0.55 ? t / 0.55 * 0.88 : 0.88 + (t - 0.55) / 0.45 * 0.82; };
  for (let k = 0; k <= rings; k++) {
    const t = tOf(k);
    for (let s = 0; s <= segs; s++) {
      const a = s / segs * Math.PI * 2, R = edgeR(isl, a) * t;
      const x = isl.x + Math.cos(a) * R, z = isl.z + Math.sin(a) * R, u = t;
      let y = groundY(u) * (opt.yk || 1);
      if (opt.hill) y += opt.hill(u, a, x, z);
      pos.push(x, y, z);
      const cx = opt.cx || 0, cz = opt.cz || 0;
      uv.push((x - cx - (opt.half ? -opt.half : 0)) / ((opt.half || 1) * 2), (z - cz - (opt.half ? -opt.half : 0)) / ((opt.half || 1) * 2));
      if (opt.colour) { const c = opt.colour(u, a, y); col.push(c[0], c[1], c[2]); }
    }
  }
  const W = segs + 1;
  for (let k = 0; k < rings; k++) for (let s = 0; s < segs; s++) { const a = k * W + s, b = a + 1, c = a + W, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (opt.colour) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// ---------- the scene ----------
export function buildIsland(THREE, opt = {}) {
  const K = kit(THREE), { mat, mk, S, B, Cy, Co, T, G } = K;
  const low = !!opt.low, MP = !!opt.modelProps; // MP: the scenery models (props.js) stand in for some of these
  const later = []; // what the models replace, built only if they fail to load
  const either = f => { if (MP) later.push(f); else f(root); };
  const root = new THREE.Group(); root.name = 'island';
  const anim = [];            // things that move: { update(t, dt) }
  const live = new THREE.Group(); live.name = 'live'; root.add(live); // kept out of the static merge

  // ground with its picture
  const HALF = Math.ceil(HOME.r * 1.45), N = low ? 1536 : 2048;
  const tex = new THREE.DataTexture(groundPixels(N, HALF), N, N, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true;
  tex.anisotropy = low ? 2 : 8; tex.flipY = false; tex.needsUpdate = true;
  const groundGeo = islandGeo(THREE, HOME, low ? 46 : 70, low ? 128 : 200, { half: HALF });
  const ground = new THREE.Mesh(groundGeo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, metalness: 0 }));
  ground.receiveShadow = true; ground.name = 'ground';
  live.add(ground);

  const R = rng(7);
  // ---- materials ----
  const M = {
    cream: mat(0xfff6e6), wood: mat(0xa8703f), woodL: mat(0xd6a067), woodD: mat(0x7a4a28), roof: mat(0xef6450), roofD: mat(0xcc4b3c),
    white: mat(0xffffff), stone: mat(0xddd5c8), stoneD: mat(0xbfb5a6), green: mat(0x3f5f4f), gold: mat(0xf2c14e, { metalness: 0.4, roughness: 0.4 }),
    glass: mat(0xbfe6ff, { emissive: 0x6fb8e8, emissiveIntensity: 0.25, roughness: 0.25 }), pink: mat(0xff8fb3), pinkD: mat(0xf06a98),
    lamp: new THREE.MeshStandardMaterial({ color: 0xfff4c0, emissive: 0xffd77a, emissiveIntensity: 0.9, roughness: 0.4 }),
    rope: mat(0xd8b47a), blue: mat(0x8cc8ff), brick: mat(0xc9715a), sail: mat(0xfff8ec),
  };
  const leafCols = [0x5cb444, 0x6cc650, 0x4ea53a, 0x7bcf55], pinkCols = [0xff9cc8, 0xff84b6, 0xffb6d8, 0xff93c0];

  // ---- the house ----
  const house = G(root, [HOUSE.x, 0, HOUSE.z]);
  {
    const W = HOUSE.w, D = HOUSE.d, H = 3.1;
    mk(house, B(W + 0.5, 0.45, D + 0.5), M.stone, [0, 0.2, 0]);
    mk(house, B(W, H, D), M.cream, [0, 0.42 + H / 2, 0]);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) mk(house, Cy(0.17, 0.17, H + 0.1, 12), M.woodL, [sx * W / 2, 0.42 + H / 2, sz * D / 2]);
    mk(house, B(W + 0.1, 0.22, D + 0.1), M.woodL, [0, 0.42 + H, 0]);
    // gable roof: ridge along z, front gable faces +z
    const RW = W + 1.3, RH = 2.7, sh = new THREE.Shape();
    sh.moveTo(-RW / 2, 0); sh.lineTo(0, RH); sh.lineTo(RW / 2, 0); sh.lineTo(RW / 2 - 0.5, 0); sh.lineTo(0, RH - 0.55); sh.lineTo(-RW / 2 + 0.5, 0); sh.closePath();
    const roofGeo = new THREE.ExtrudeGeometry(sh, { depth: D + 1.2, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.1, bevelSegments: 2, curveSegments: 4 });
    roofGeo.translate(0, 0, -(D + 1.2) / 2);
    mk(house, roofGeo, M.roof, [0, 0.42 + H + 0.05, 0]);
    // shingle lines
    for (let i = 1; i < 5; i++) for (const s of [-1, 1]) {
      const t = i / 5, x = s * (RW / 2 - 0.25) * (1 - t), y = 0.42 + H + 0.12 + (RH - 0.25) * t;
      mk(house, B(0.08, 0.08, D + 1.35), M.roofD, [x, y, 0], [0, 0, -s * Math.atan2(RH, RW / 2)]);
    }
    mk(house, Cy(0.16, 0.16, D + 1.5, 12), M.roofD, [0, 0.42 + H + RH + 0.05, 0], [Math.PI / 2, 0, 0]);
    // gable fill with a round attic window
    const gs = new THREE.Shape(); gs.moveTo(-W / 2, 0); gs.lineTo(0, RH - 0.5); gs.lineTo(W / 2, 0); gs.closePath();
    for (const sz of [-1, 1]) mk(house, new THREE.ExtrudeGeometry(gs, { depth: 0.12, bevelEnabled: false }), M.cream, [0, 0.42 + H, sz * (D / 2) - 0.06]);
    mk(house, Cy(0.48, 0.48, 0.1, 24), M.white, [0, 0.42 + H + 0.9, D / 2 + 0.08], [Math.PI / 2, 0, 0]);
    mk(house, Cy(0.38, 0.38, 0.12, 24), M.glass, [0, 0.42 + H + 0.9, D / 2 + 0.1], [Math.PI / 2, 0, 0]);
    mk(house, B(0.08, 0.76, 0.06), M.white, [0, 0.42 + H + 0.9, D / 2 + 0.17]);
    mk(house, B(0.76, 0.08, 0.06), M.white, [0, 0.42 + H + 0.9, D / 2 + 0.17]);
    // door with a rounded top
    const ds = new THREE.Shape(); ds.moveTo(-0.62, 0); ds.lineTo(-0.62, 1.45); ds.absarc(0, 1.45, 0.62, Math.PI, 0, true); ds.lineTo(0.62, 0); ds.closePath();
    mk(house, new THREE.ExtrudeGeometry(ds, { depth: 0.14, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.04, bevelSegments: 2 }), M.woodD, [0, 0.42, D / 2 - 0.02]);
    const dsi = new THREE.Shape(); dsi.moveTo(-0.5, 0); dsi.lineTo(-0.5, 1.4); dsi.absarc(0, 1.4, 0.5, Math.PI, 0, true); dsi.lineTo(0.5, 0); dsi.closePath();
    mk(house, new THREE.ExtrudeGeometry(dsi, { depth: 0.1, bevelEnabled: false }), M.wood, [0, 0.48, D / 2 + 0.1]);
    for (const x of [-0.22, 0.22]) mk(house, B(0.05, 1.5, 0.04), M.woodD, [x, 1.25, D / 2 + 0.21]);
    mk(house, S(0.08, 12, 8), M.gold, [0.32, 1.35, D / 2 + 0.24]);
    // small porch roof over the door on two posts
    const pr = new THREE.Shape(); pr.moveTo(-1.3, 0); pr.lineTo(0, 0.7); pr.lineTo(1.3, 0); pr.closePath();
    mk(house, new THREE.ExtrudeGeometry(pr, { depth: 1.3, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 2 }), M.roof, [0, 2.75, D / 2 - 0.05]);
    for (const sx of [-1, 1]) mk(house, Cy(0.08, 0.08, 2.35, 10), M.white, [sx * 1.1, 1.6, D / 2 + 1.15]);
    // porch deck and steps
    mk(house, B(3.2, 0.25, 1.6), M.woodL, [0, 0.45, D / 2 + 0.75]);
    mk(house, B(2.4, 0.2, 0.5), M.woodL, [0, 0.2, D / 2 + 1.75]);
    // windows with flower boxes
    const win = (x, z, ry) => {
      const w = G(house, [x, 0, z], [0, ry, 0]);
      mk(w, B(1.35, 1.25, 0.12), M.white, [0, 2.0, 0]);
      mk(w, B(1.1, 1.0, 0.14), M.glass, [0, 2.0, 0.02]);
      mk(w, B(0.08, 1.0, 0.18), M.white, [0, 2.0, 0.03]); mk(w, B(1.1, 0.08, 0.18), M.white, [0, 2.0, 0.03]);
      for (const s of [-1, 1]) mk(w, B(0.42, 1.2, 0.08), mat(0x6fb0e8), [s * 0.9, 2.0, 0.02]);
      mk(w, B(1.45, 0.32, 0.38), M.wood, [0, 1.28, 0.2]);
      for (let i = 0; i < 6; i++) mk(w, S(0.13, 10, 8), i % 2 ? mat(0xff6f91) : mat(0xffd23f), [-0.55 + i * 0.22, 1.5, 0.22 + (i % 3) * 0.04]);
      for (let i = 0; i < 4; i++) mk(w, S(0.12, 8, 6), mat(0x5cb444), [-0.45 + i * 0.3, 1.45, 0.12]);
    };
    win(-2.35, D / 2 + 0.06, 0); win(2.35, D / 2 + 0.06, 0);
    win(W / 2 + 0.06, 0, Math.PI / 2); win(-W / 2 - 0.06, 0, -Math.PI / 2);
    // chimney
    mk(house, B(0.8, 1.8, 0.8), M.brick, [2.0, 0.42 + H + 2.0, -1.2]);
    mk(house, B(1.0, 0.22, 1.0), M.stoneD, [2.0, 0.42 + H + 2.95, -1.2]);
    house.userData.chimney = new THREE.Vector3(HOUSE.x + 2.0, 0.42 + H + 3.2, HOUSE.z - 1.2);
    // planters by the porch
    for (const sx of [-1, 1]) {
      mk(house, B(0.7, 0.55, 0.7), M.wood, [sx * 2.0, 0.27, D / 2 + 1.5]);
      mk(house, S(0.42, 14, 10), mat(0x5cb444), [sx * 2.0, 0.75, D / 2 + 1.5], null, [1, 0.8, 1]);
      for (let i = 0; i < 5; i++) mk(house, S(0.1, 8, 6), mat([0xff6f91, 0xffffff, 0xffd23f][i % 3]), [sx * 2.0 + Math.cos(i * 1.3) * 0.28, 0.98, D / 2 + 1.5 + Math.sin(i * 1.3) * 0.28]);
    }
  }
  const chimney = house.userData.chimney;

  // ---- windmill ----
  const mill = G(root, [WINDMILL.x, 0, WINDMILL.z], [0, -0.6, 0]);
  const blades = G(live, [0, 0, 0]);
  {
    mk(mill, Cy(1.7, 2.1, 0.5, 24), M.stone, [0, 0.25, 0]);
    mk(mill, Cy(1.3, 1.85, 5.6, 24), M.cream, [0, 3.0, 0]);
    for (const y of [1.6, 3.4, 5.2]) mk(mill, T(1.85 - y * 0.098, 0.07), M.woodL, [0, y, 0], [Math.PI / 2, 0, 0]);
    mk(mill, Co(1.75, 2.0, 24), M.roof, [0, 6.8, 0]);
    mk(mill, S(0.2, 12, 8), M.gold, [0, 7.85, 0]);
    const ds = new THREE.Shape(); ds.moveTo(-0.45, 0); ds.lineTo(-0.45, 1.0); ds.absarc(0, 1.0, 0.45, Math.PI, 0, true); ds.lineTo(0.45, 0); ds.closePath();
    mk(mill, new THREE.ExtrudeGeometry(ds, { depth: 0.2, bevelEnabled: false }), M.woodD, [0, 0.5, 1.72], [-0.07, 0, 0]);
    mk(mill, Cy(0.32, 0.32, 0.1, 18), M.glass, [0, 3.6, 1.6], [Math.PI / 2 - 0.08, 0, 0]);
    mk(mill, T(0.32, 0.06), M.white, [0, 3.6, 1.62], [-0.08, 0, 0]);
    mk(mill, Cy(0.22, 0.22, 0.8, 12), M.woodD, [0, 5.6, 1.55], [Math.PI / 2, 0, 0]);
    // the turning blades
    blades.position.copy(new THREE.Vector3(0, 5.6, 1.95).applyAxisAngle(new THREE.Vector3(0, 1, 0), -0.6).add(new THREE.Vector3(WINDMILL.x, 0, WINDMILL.z)));
    blades.rotation.y = -0.6;
    const hubWrap = G(blades);
    mk(hubWrap, S(0.32, 14, 10), M.roofD);
    for (let i = 0; i < 4; i++) {
      const arm = G(hubWrap, null, [0, 0, i * Math.PI / 2]);
      mk(arm, B(0.16, 3.6, 0.1), M.woodD, [0, 1.9, 0]);
      mk(arm, B(0.95, 2.6, 0.05), M.sail, [0.55, 2.2, -0.02]);
      for (let k = 0; k < 4; k++) mk(arm, B(0.95, 0.05, 0.07), M.woodL, [0.55, 1.05 + k * 0.75, 0]);
    }
    anim.push({ update: (t, dt) => { hubWrap.rotation.z -= dt * 0.7; } });
  }

  // ---- gazebo ----
  {
    const gz = G(root, [GAZEBO.x, 0, GAZEBO.z]);
    mk(gz, Cy(2.9, 3.0, 0.24, 6), M.woodL, [0, 0.12, 0], [0, Math.PI / 6, 0]);
    mk(gz, Cy(2.75, 2.75, 0.05, 6), mat(0xe8c79a), [0, 0.25, 0], [0, Math.PI / 6, 0]);
    const posts = [];
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + Math.PI / 2; posts.push([Math.cos(a) * 2.45, Math.sin(a) * 2.45]); }
    // the opening faces the path (toward +x, -z, the island's middle)
    for (let i = 0; i < 5; i++) {
      const a = Math.PI / 2 + 0.52 + i * (Math.PI * 2 - 1.04) / 4, x = Math.cos(a) * 2.45, z = Math.sin(a) * 2.45;
      mk(gz, Cy(0.11, 0.13, 2.7, 12), M.white, [x, 1.6, z]);
      if (i < 4) {
        const a2 = Math.PI / 2 + 0.52 + (i + 1) * (Math.PI * 2 - 1.04) / 4, x2 = Math.cos(a2) * 2.45, z2 = Math.sin(a2) * 2.45;
        const mx = (x + x2) / 2, mz = (z + z2) / 2, len = Math.hypot(x2 - x, z2 - z), ry = -Math.atan2(z2 - z, x2 - x);
        mk(gz, B(len, 0.1, 0.1), M.white, [mx, 1.0, mz], [0, ry, 0]);
        mk(gz, B(len, 0.08, 0.08), M.white, [mx, 0.6, mz], [0, ry, 0]);
      }
    }
    mk(gz, Cy(3.0, 3.0, 0.2, 6), M.white, [0, 2.95, 0], [0, Math.PI / 6, 0]);
    mk(gz, Co(3.35, 1.9, 6), M.pink, [0, 4.0, 0], [0, Math.PI / 6, 0]);
    mk(gz, Co(1.2, 0.8, 6), M.pinkD, [0, 4.85, 0], [0, Math.PI / 6, 0]);
    mk(gz, S(0.2, 12, 8), M.gold, [0, 5.35, 0]);
    // scalloped trim
    for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; mk(gz, S(0.24, 10, 8), M.pinkD, [Math.cos(a) * 3.05, 3.0, Math.sin(a) * 3.05], null, [1, 0.55, 1]); }
    mk(gz, Cy(0.6, 0.45, 0.7, 16), M.woodL, [0, 0.6, 0]);
    mk(gz, Cy(0.75, 0.75, 0.08, 20), M.woodL, [0, 0.98, 0]);
  }

  // ---- fountain ----
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x6fd5f7, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.88, emissive: 0x2a9fd0, emissiveIntensity: 0.18 });
  either(root => {
    const f = G(root, [FOUNTAIN.x, 0, FOUNTAIN.z]);
    mk(f, Cy(2.05, 2.15, 0.6, 32), M.stone, [0, 0.3, 0]);
    mk(f, T(2.0, 0.16), M.white, [0, 0.62, 0], [Math.PI / 2, 0, 0]);
    const w1 = mk(f, Cy(1.85, 1.85, 0.06, 32), waterMat, [0, 0.5, 0]); w1.castShadow = false;
    mk(f, Cy(0.28, 0.36, 1.5, 16), M.stone, [0, 1.15, 0]);
    mk(f, Cy(1.0, 0.45, 0.35, 28), M.white, [0, 1.9, 0]);
    const w2 = mk(f, Cy(0.92, 0.92, 0.05, 28), waterMat, [0, 2.06, 0]); w2.castShadow = false;
    mk(f, Cy(0.14, 0.2, 0.6, 12), M.stone, [0, 2.3, 0]);
    mk(f, S(0.22, 14, 10), M.white, [0, 2.65, 0]);
    // falling sheets of water from the top bowl
    const sheet = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.25, 1.45, 32, 1, true), new THREE.MeshStandardMaterial({ color: 0xbfefff, transparent: true, opacity: 0.35, roughness: 0.1, side: THREE.DoubleSide, depthWrite: false }));
    sheet.position.set(FOUNTAIN.x, 1.3, FOUNTAIN.z); sheet.name = 'fountainWater'; live.add(sheet);
    const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.16, 0.9, 12, 1, true), sheet.material);
    jet.position.set(FOUNTAIN.x, 3.1, FOUNTAIN.z); live.add(jet);
    anim.push({ update: t => { sheet.scale.set(1 + Math.sin(t * 6) * 0.02, 1, 1 + Math.cos(t * 5) * 0.02); jet.scale.y = 1 + Math.sin(t * 9) * 0.12; sheet.material.opacity = 0.3 + Math.sin(t * 4) * 0.05; } });
  });

  // ---- pet house ----
  {
    const k = G(root, [KENNEL.x, 0, KENNEL.z], [0, KENNEL.ry, 0]);
    mk(k, B(1.7, 0.15, 1.9), M.woodL, [0, 0.08, 0]);
    mk(k, B(1.5, 1.15, 1.7), M.blue, [0, 0.72, 0]);
    const rs = new THREE.Shape(); rs.moveTo(-1.05, 0); rs.lineTo(0, 0.75); rs.lineTo(1.05, 0); rs.closePath();
    mk(k, new THREE.ExtrudeGeometry(rs, { depth: 2.0, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 2 }), M.roof, [0, 1.28, -1.0]);
    const ds = new THREE.Shape(); ds.moveTo(-0.38, 0); ds.lineTo(-0.38, 0.45); ds.absarc(0, 0.45, 0.38, Math.PI, 0, true); ds.lineTo(0.38, 0); ds.closePath();
    mk(k, new THREE.ExtrudeGeometry(ds, { depth: 0.05, bevelEnabled: false }), mat(0x3a2a40), [0, 0.15, 0.84]);
    mk(k, B(0.8, 0.26, 0.05), M.white, [0, 1.38, 0.88]);
    // a bone shape over the door
    mk(k, Cy(0.05, 0.05, 0.42, 8), M.woodD, [0, 1.38, 0.92], [0, 0, Math.PI / 2]);
    for (const s of [-1, 1]) for (const t of [-1, 1]) mk(k, S(0.06, 8, 6), M.woodD, [s * 0.22, 1.38 + t * 0.04, 0.92]);
    // bowl in front
    mk(root, Cy(0.32, 0.24, 0.16, 20), mat(0xff7a9a), [KENNEL.x + 0.9, 0.08, KENNEL.z + 1.4]);
    mk(root, Cy(0.26, 0.26, 0.04, 20), mat(0xa8632e), [KENNEL.x + 0.9, 0.16, KENNEL.z + 1.4]);
  }

  // ---- trees ----
  const blob = (g, p, r, c, sq = 1) => mk(g, S(r, 18, 14), c, p, null, [1, sq, 1]);
  function tree(x, z, kind, s, root) {
    const t = G(root, [x, 0, z], [0, R() * 6.28, 0], s);
    if (kind === 'round' || kind === 'cherry') {
      const trunk = kind === 'cherry' ? mat(0x8a5a44) : mat(0x9a6a42);
      mk(t, Cy(0.22, 0.34, 2.2, 10), trunk, [0, 1.1, 0]);
      mk(t, Cy(0.12, 0.16, 1.0, 8), trunk, [0.4, 2.0, 0.1], [0, 0, -0.7]);
      const cols = kind === 'cherry' ? pinkCols : leafCols;
      const parts = [[0, 3.0, 0, 1.35], [0.95, 2.7, 0.3, 0.95], [-0.9, 2.75, -0.2, 1.0], [0.2, 2.6, 1.0, 0.9], [-0.25, 2.6, -1.0, 0.95], [0.3, 3.75, -0.2, 0.9], [-0.55, 3.55, 0.45, 0.8]];
      parts.forEach((p, i) => blob(t, [p[0], p[1], p[2]], p[3], mat(cols[i % cols.length], { roughness: 0.9 }), 0.92));
      if (kind === 'cherry') for (let i = 0; i < 8; i++) { const a = i * 0.8; mk(t, S(0.09, 8, 6), M.white, [Math.cos(a) * 1.3, 2.6 + (i % 3) * 0.45, Math.sin(a) * 1.3]); }
    } else if (kind === 'pine') {
      mk(t, Cy(0.2, 0.28, 1.2, 8), mat(0x8a5a36), [0, 0.6, 0]);
      [[0, 1.4, 1.7, 1.9], [0, 2.4, 1.35, 1.7], [0, 3.3, 1.0, 1.5], [0, 4.1, 0.62, 1.2]].forEach((p, i) =>
        mk(t, Co(p[2], p[3], 14), mat([0x3f9a4c, 0x4aa956, 0x3f9a4c, 0x52b45c][i], { roughness: 0.9 }), [p[0], p[1], 0]));
    } else if (kind === 'palm') {
      let px = 0, py = 0;
      for (let i = 0; i < 7; i++) { const k2 = i / 7; mk(t, Cy(0.17 - k2 * 0.04, 0.2 - k2 * 0.04, 0.62, 8), mat(i % 2 ? 0xb88a5a : 0xa57a4c), [px, py + 0.3, 0], [0, 0, -0.12 - k2 * 0.1]); px += 0.09 + k2 * 0.1; py += 0.6; }
      for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; const lf = G(t, [px, py + 0.1, 0], [0, a, 0]); mk(lf, S(0.6, 12, 8), mat(i % 2 ? 0x4caf50 : 0x5cbf5a), [0.95, -0.25, 0], [0, 0, -0.45], [1.7, 0.12, 0.42]); }
      for (let i = 0; i < 3; i++) mk(t, S(0.16, 10, 8), mat(0x7a5a32), [px + Math.cos(i * 2.1) * 0.2, py - 0.1, Math.sin(i * 2.1) * 0.2]);
    }
  }
  for (const [x, z, k, s] of TREES) if (k === 'round' || k === 'cherry') either(r => tree(x, z, k, s, r)); else tree(x, z, k, s, root);

  // ---- bushes round the edge and by the house ----
  const bushAt = (x, z, s, flower, root) => {
    const b = G(root, [x, 0, z], [0, R() * 6, 0], s);
    blob(b, [0, 0.45, 0], 0.62, mat(leafCols[(R() * 4) | 0]), 0.85); blob(b, [0.5, 0.35, 0.15], 0.45, mat(leafCols[(R() * 4) | 0]), 0.85); blob(b, [-0.45, 0.33, -0.1], 0.42, mat(leafCols[(R() * 4) | 0]), 0.85);
    if (flower != null) for (let i = 0; i < 6; i++) { const a = i * 1.1; mk(b, S(0.09, 8, 6), mat(flower), [Math.cos(a) * 0.5, 0.55 + (i % 2) * 0.25, Math.sin(a) * 0.5]); }
  };
  either(r => BUSHES.forEach(([x, z, s, f]) => bushAt(x, z, s, f, r)));

  // ---- benches round the plaza ----
  either(root => { for (const b of BENCHES) {
    const g = G(root, [b.x, 0, b.z], [0, b.ry, 0]);
    for (let i = 0; i < 3; i++) mk(g, B(1.7, 0.08, 0.18), M.woodL, [0, 0.52, -0.2 + i * 0.2]);
    for (let i = 0; i < 2; i++) mk(g, B(1.7, 0.16, 0.06), M.woodL, [0, 0.78 + i * 0.24, -0.35], [-0.15, 0, 0]);
    for (const s of [-1, 1]) { mk(g, B(0.08, 0.52, 0.5), M.green, [s * 0.75, 0.26, -0.02]); mk(g, B(0.08, 0.6, 0.08), M.green, [s * 0.75, 0.85, -0.38]); }
  } });

  // ---- lamps ----
  const lampMeshes = [];
  for (const [x, z] of LAMPS) {
    const g = G(root, [x, 0, z]);
    mk(g, Cy(0.18, 0.24, 0.3, 10), M.green, [0, 0.15, 0]);
    mk(g, Cy(0.07, 0.08, 2.3, 10), M.green, [0, 1.3, 0]);
    lampMeshes.push(mk(g, Cy(0.2, 0.15, 0.42, 8), M.lamp, [0, 2.65, 0]));
    mk(g, Co(0.3, 0.3, 8), M.green, [0, 3.01, 0]);
    mk(g, S(0.06, 8, 6), M.gold, [0, 3.2, 0]);
  }

  // ---- flower arch over the south path ----
  {
    const g = G(root, [ARCH.x, 0, ARCH.z], [0, ARCH.ry, 0]);
    for (const s of [-1, 1]) mk(g, Cy(0.12, 0.14, 2.4, 10), M.white, [s * 1.55, 1.2, 0]);
    const arc = new THREE.TorusGeometry(1.55, 0.13, 10, 32, Math.PI);
    mk(g, arc, M.white, [0, 2.4, 0]);
    for (let i = 0; i <= 26; i++) {
      const a = i / 26 * Math.PI, x = Math.cos(a) * 1.55, y = 2.4 + Math.sin(a) * 1.55;
      blob(g, [x + (R() - 0.5) * 0.1, y, (R() - 0.5) * 0.25], 0.22 + R() * 0.08, mat(leafCols[i % 4]), 1);
      if (i % 2 === 0) mk(g, S(0.12, 10, 8), mat([0xff6f91, 0xffffff, 0xffb6d3, 0xffd23f][i % 4]), [x * 1.05, y + 0.1, (R() - 0.5) * 0.4 + 0.15]);
    }
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const y = 0.4 + i * 0.36; blob(g, [s * 1.55 + (R() - 0.5) * 0.2, y, 0.12], 0.17, mat(leafCols[i % 4]), 1); if (i % 2) mk(g, S(0.1, 8, 6), mat(0xff6f91), [s * 1.55, y + 0.1, 0.25]); }
  }

  // ---- flower beds ----
  const flowerCols = [0xff6f91, 0xffd23f, 0xffffff, 0xb48cff, 0xff9a4a, 0xff4f6a, 0x7fc8ff];
  for (const b of BEDS) {
    const g = G(root, [b.x, 0, b.z], [0, -(b.ry || 0), 0]);
    mk(g, Cy(1, 1, 0.12, 28), mat(0x7a4a2a), [0, 0.06, 0], null, [b.rx, 1, b.rz]);
    if (b.veg) {
      for (let i = 0; i < 3; i++) for (let j = 0; j < 7; j++) {
        const x = -b.rx * 0.75 + j * (b.rx * 1.5 / 6), z = -b.rz * 0.55 + i * b.rz * 0.55;
        if (i === 1) { mk(g, S(0.2, 10, 8), mat(0x7cc85a), [x, 0.25, z], null, [1, 0.7, 1]); mk(g, S(0.14, 8, 6), mat(0x9ad870), [x, 0.38, z]); }
        else { mk(g, Co(0.1, 0.3, 8), mat(0xff8a2e), [x, 0.18, z], [Math.PI, 0, 0]); for (let k = 0; k < 3; k++) mk(g, Co(0.04, 0.3, 6), mat(0x4caf50), [x + (k - 1) * 0.05, 0.42, z], [0, 0, (k - 1) * 0.3]); }
      }
    } else (b.fence ? either : f => f(root))(root => {
      const g = G(root, [b.x, 0, b.z], [0, -(b.ry || 0), 0]), n = Math.round(b.rx * b.rz * 9);
      for (let i = 0; i < n; i++) {
        const a = R() * 6.28, r = Math.sqrt(R()) * 0.85, x = Math.cos(a) * r * b.rx, z = Math.sin(a) * r * b.rz, h = 0.25 + R() * 0.25;
        mk(g, Cy(0.02, 0.02, h, 5), mat(0x4caf50), [x, h / 2 + 0.1, z]);
        const c = mat(flowerCols[(R() * flowerCols.length) | 0]);
        mk(g, S(0.12, 10, 8), c, [x, h + 0.12, z], null, [1, 0.6, 1]);
        mk(g, S(0.05, 8, 6), mat(0xffe066), [x, h + 0.17, z]);
        if (i % 3 === 0) mk(g, S(0.13, 8, 6), mat(0x5cb444), [x + 0.1, 0.2, z], null, [1, 0.6, 1]);
      }
    });
    if (b.fence) {
      const n = 18;
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2, x = Math.cos(a) * (b.rx + 0.18), z = Math.sin(a) * (b.rz + 0.18);
        mk(g, B(0.09, 0.42, 0.05), M.white, [x, 0.21, z], [0, -a + Math.PI / 2, 0]);
        mk(g, Co(0.065, 0.1, 4), M.white, [x, 0.47, z], [0, -a + Math.PI / 4, 0]);
      }
      const rail = new THREE.TorusGeometry(1, 0.025, 6, 40); rail.rotateX(Math.PI / 2);
      mk(g, rail, M.white, [0, 0.3, 0], null, [b.rx + 0.18, 1, b.rz + 0.18]);
    }
  }

  // ---- pond with lilies ----
  {
    const g = G(root, [POND.x, 0, POND.z]);
    mk(g, Cy(1, 1, 0.08, 40), mat(0x8a6a48), [0, -0.02, 0], null, [POND.rx + 0.35, 1, POND.rz + 0.35]);
    const w = mk(g, Cy(1, 1, 0.08, 40), waterMat, [0, 0.03, 0], null, [POND.rx, 1, POND.rz]); w.castShadow = false;
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; mk(g, S(0.32 + R() * 0.12, 10, 8), M.stoneD, [Math.cos(a) * (POND.rx + 0.3), 0.05, Math.sin(a) * (POND.rz + 0.3)], null, [1, 0.5, 1]); }
    for (let i = 0; i < 5; i++) { const a = i * 1.3, r = 0.5 + (i % 3) * 0.5; mk(g, Cy(0.32, 0.32, 0.02, 14, 1), mat(0x4caf50), [Math.cos(a) * r * POND.rx * 0.5, 0.09, Math.sin(a) * r * POND.rz * 0.5]); if (i % 2 === 0) mk(g, S(0.1, 8, 6), mat(0xffb6d3), [Math.cos(a) * r * POND.rx * 0.5, 0.15, Math.sin(a) * r * POND.rz * 0.5]); }
    for (let i = 0; i < 6; i++) { const a = 2.2 + i * 0.25; for (let k = 0; k < 3; k++) mk(g, Cy(0.025, 0.03, 0.9 + k * 0.2, 5), mat(0x5a8a3a), [Math.cos(a) * (POND.rx - 0.2) + k * 0.08, 0.45, Math.sin(a) * (POND.rz - 0.2)]); }
  }
  BLOCK.push({ x: POND.x, z: POND.z, r: 0.01 }); // the pond's edge is handled by walkable()

  // ---- beach: rocks, shells and a starfish ----
  if (!MP) for (let i = 0; i < 26; i++) {
    const a = R() * 6.28, u = 1.03 + R() * 0.12, r = edgeR(HOME, a) * u, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (BRIDGES.some(b => Math.abs(Math.atan2(Math.sin(a - b.a), Math.cos(a - b.a))) < 0.18)) continue;
    const s = 0.35 + R() * 0.55;
    mk(root, new THREE.DodecahedronGeometry(s, 1), mat([0xcfc6b8, 0xbdb3a4, 0xd9d1c3][i % 3]), [x, groundY(u) + s * 0.25, z], [R(), R(), R()], [1, 0.65, 1]);
  }
  for (let i = 0; i < 10; i++) {
    const a = R() * 6.28, u = 1.02 + R() * 0.08, r = edgeR(HOME, a) * u, x = Math.cos(a) * r, z = Math.sin(a) * r, y = groundY(u);
    if (i % 3 === 0) {
      const st = G(root, [x, y + 0.04, z], [0, R() * 6, 0]);
      for (let k = 0; k < 5; k++) { const aa = k / 5 * Math.PI * 2; mk(st, S(0.12, 8, 6), mat(0xff8a5a), [Math.cos(aa) * 0.14, 0, Math.sin(aa) * 0.14], [0, -aa, 0], [1.6, 0.35, 0.7]); }
    } else mk(root, S(0.12, 10, 8), mat([0xffe6ef, 0xfff3d6][i % 2]), [x, y + 0.04, z], [0, R() * 6, 0], [1, 0.5, 1.3]);
  }

  // ---- mailbox by the house path ----
  {
    const g = G(root, [1.7, 0, DOOR.z + 1.6]);
    mk(g, Cy(0.06, 0.06, 1.0, 8), M.woodD, [0, 0.5, 0]);
    mk(g, B(0.42, 0.34, 0.6), mat(0xe8484f), [0, 1.12, 0]);
    mk(g, Cy(0.21, 0.21, 0.6, 14, 1, false, 0, Math.PI), mat(0xe8484f), [0, 1.29, 0], [Math.PI / 2, 0, Math.PI / 2]);
    mk(g, B(0.04, 0.3, 0.06), mat(0xffd23f), [0.23, 1.35, -0.15]);
    BLOCK.push({ x: 1.7, z: DOOR.z + 1.6, r: 0.25 });
  }

  // the bridges are built with the roads (roads.js)
  const signs = [];

  // ---- the far islands (to come), seen across the sea ----
  const far = new THREE.Group(); far.name = 'far'; root.add(far);
  const FAR = [
    { id: 'lava', x: 230, z: -330, r: 30, seed: 5.6, look: 'lava' },
    { id: 'forest', x: -270, z: -300, r: 34, seed: 6.8, look: 'forest' },
  ];
  for (const f of FAR) {
    const isl = { x: f.x, z: f.z, r: f.r, seed: f.seed };
    const top = f.look === 'snow' ? C(0xeef6ff) : f.look === 'lava' ? C(0x6a5a5a) : f.look === 'beach' ? C(0xf2dca0) : C(0x6cbf48);
    const hill = f.look === 'snow' ? (u => (u < 0.9 ? (1 - u / 0.9) ** 1.3 * 26 : 0)) : f.look === 'lava' ? (u => (u < 0.9 ? Math.min(14, (1 - u / 0.9) ** 0.9 * 18) - (u < 0.16 ? (0.16 - u) * 30 : 0) : 0)) : (u => (u < 0.9 ? (1 - u / 0.9) ** 2 * 3 : 0));
    const geo = islandGeo(THREE, isl, 18, 64, {
      yk: 1.4, hill,
      colour: (u, a, y) => {
        if (u > 1.0) return mix(SAND, SAND_W, ss(1.0, 1.15, u));
        if (f.look === 'snow') return y > 6 ? C(0xf8fbff) : mix(C(0x6cbf48), C(0xeef6ff), ss(1, 6, y));
        if (f.look === 'lava') return y > 11 ? C(0xff7a2a) : mix(C(0x5a8a3a), C(0x5a4848), ss(0.5, 4, y));
        return mix(top, SAND, ss(0.93, 1.0, u));
      },
    });
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
    far.add(m);
    const g = G(far, [f.x, 0, f.z]);
    if (f.look === 'farm') {
      mk(g, B(7, 5, 6), mat(0xd9483f), [2, 2.5 + 0.4, -4]); mk(g, Co(5.6, 3.5, 4), mat(0x8a5a3a), [2, 6.6, -4], [0, Math.PI / 4, 0]);
      for (let i = 0; i < 5; i++) mk(g, B(14, 0.3, 1.6), mat(i % 2 ? 0xf2c84a : 0x8fd45a), [-6, 0.5, 5 + i * 2.1]);
      for (let i = 0; i < 4; i++) blob(g, [-12 + i * 7, 3, -12], 2.4, mat(leafCols[i % 4]));
    } else if (f.look === 'beach') {
      for (let i = 0; i < 7; i++) { const a = i * 0.9, t = G(g, [Math.cos(a) * 11, 0, Math.sin(a) * 11], null, 2.4); let px = 0, py = 0; for (let k = 0; k < 5; k++) { mk(t, Cy(0.18, 0.22, 0.75, 6), mat(0xb88a5a), [px, py + 0.37, 0], [0, 0, -0.15]); px += 0.12; py += 0.72; } for (let k = 0; k < 6; k++) { const lf = G(t, [px, py, 0], [0, k, 0]); mk(lf, S(0.6, 8, 6), mat(0x4caf50), [0.9, -0.2, 0], [0, 0, -0.4], [1.7, 0.14, 0.45]); } }
      mk(g, Cy(1.6, 1.6, 0.2, 10), mat(0xff6f91), [-3, 2.6, 2], null, null);
      mk(g, Cy(0.08, 0.08, 2.6, 6), M.white, [-3, 1.3, 2]);
    } else if (f.look === 'park') {
      const wheel = G(g, [0, 9, -4]);
      mk(wheel, T(7, 0.35), mat(0xff6f91), [0, 0, 0]);
      for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; mk(wheel, Cy(0.12, 0.12, 7, 6), M.white, [Math.cos(a) * 3.5, Math.sin(a) * 3.5, 0], [0, 0, a + Math.PI / 2]); mk(wheel, B(1.2, 1.2, 1.2), mat(flowerCols[i % 7]), [Math.cos(a) * 7, Math.sin(a) * 7 - 0.8, 0]); }
      for (const s of [-1, 1]) mk(g, Cy(0.35, 0.35, 10, 8), M.white, [s * 2.5, 4.5, -4], [0, 0, s * 0.22]);
      anim.push({ update: (t, dt) => { wheel.rotation.z += dt * 0.12; } });
      for (let i = 0; i < 8; i++) mk(g, Cy(0.25, 0.25, 4 + (i % 3) * 2, 6), mat(0x5ab0ff), [-10 + i * 2.8, 2 + (i % 3), 6 + Math.sin(i) * 2]);
      mk(g, Co(2.4, 4, 12), mat(0xffd23f), [9, 2.5, 6]); mk(g, Cy(2.4, 2.4, 3, 12), mat(0xff6f91), [9, 0.8, 6]);
    } else if (f.look === 'snow') {
      for (let i = 0; i < 9; i++) { const a = i * 0.7, r = 13 + (i % 3) * 3; const t = G(g, [Math.cos(a) * r, 0, Math.sin(a) * r], null, 2); mk(t, Co(1.2, 2.4, 8), mat(0x3f8a4c), [0, 1.6, 0]); mk(t, Co(0.9, 1.6, 8), mat(0xeef6ff), [0, 2.7, 0]); }
    } else if (f.look === 'lava') {
      const glow = new THREE.Mesh(new THREE.CircleGeometry(3.4, 20), new THREE.MeshBasicMaterial({ color: 0xff8a2a })); glow.rotation.x = -Math.PI / 2; glow.position.set(0, 18.6, 0); g.add(glow);
      anim.push({ update: t => glow.material.color.setHSL(0.07, 1, 0.52 + Math.sin(t * 2) * 0.06) });
    } else if (f.look === 'forest') {
      for (let i = 0; i < 18; i++) { const a = i * 2.4, r = 3 + (i % 6) * 2.6; blob(g, [Math.cos(a) * r, 3 + (i % 3), Math.sin(a) * r], 2.6 + (i % 3) * 0.5, mat([0x2f8a3c, 0x3f9a4c, 0x52b45c, 0xb48cff][i % 4])); mk(g, Cy(0.5, 0.6, 3, 6), mat(0x7a5a3a), [Math.cos(a) * r, 1.4, Math.sin(a) * r]); }
    }
  }

  // ---- little lives: grass tufts and meadow flowers (instanced) ----
  const tuftGeo = (() => {
    const parts = [];
    for (let i = 0; i < 4; i++) { const c = new THREE.ConeGeometry(0.04, 0.24, 4); c.translate(0, 0.12, 0); c.rotateZ((i - 1.5) * 0.28); c.rotateY(i * 1.7); parts.push(c); }
    const pos = [], nor = [];
    for (const p of parts) { const q = p.toNonIndexed(); pos.push(...q.attributes.position.array); nor.push(...q.attributes.normal.array); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return g;
  })();
  const free = (x, z, pad) => { const u = islandU(HOME, x, z); if (u > 0.93) return false; if (pathDist(x, z) < 0.35) return false; if (blocked(x, z, pad)) return false; if (!walkable(x, z)) return false; for (const b of BEDS) if (Math.hypot((x - b.x) / (b.rx + 0.5), (z - b.z) / (b.rz + 0.5)) < 1) return false; return Math.hypot(x - GAZEBO.x, z - GAZEBO.z) > GAZEBO.r + 0.2; };
  const NT = low ? 900 : 2200, tufts = new THREE.InstancedMesh(tuftGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }), NT);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
  let n = 0;
  for (let tries = 0; n < NT && tries < NT * 6; tries++) {
    const x = (R() - 0.5) * 48, z = (R() - 0.5) * 48;
    if (!free(x, z, 0.1)) continue;
    const s = 0.7 + R() * 0.6;
    m4.compose(v.set(x, 0, z), q.setFromEuler(e.set(0, R() * 6.28, 0)), sc.set(s, s * (0.7 + R() * 0.5), s));
    tufts.setMatrixAt(n, m4); tufts.setColorAt(n, col.setHex(leafCols[(R() * 4) | 0]).multiplyScalar(0.9 + R() * 0.25)); n++;
  }
  tufts.count = n; tufts.receiveShadow = true; live.add(tufts);
  const NF = low ? 220 : 480;
  const petal = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }), NF);
  const heart = new THREE.InstancedMesh(new THREE.SphereGeometry(0.045, 6, 4), new THREE.MeshStandardMaterial({ color: 0xffe066, roughness: 0.8 }), NF);
  n = 0;
  for (let tries = 0; n < NF && tries < NF * 8; tries++) {
    // flowers grow in little clumps
    const cx = (R() - 0.5) * 46, cz = (R() - 0.5) * 46; if (!free(cx, cz, 0.3)) continue;
    const kind = flowerCols[(R() * flowerCols.length) | 0];
    for (let k = 0; k < 4 && n < NF; k++) {
      const x = cx + (R() - 0.5) * 1.2, z = cz + (R() - 0.5) * 1.2; if (!free(x, z, 0.2)) continue;
      const h = 0.18 + R() * 0.12;
      m4.compose(v.set(x, h, z), q.identity(), sc.set(1, 0.55, 1)); petal.setMatrixAt(n, m4); petal.setColorAt(n, col.setHex(kind));
      m4.compose(v.set(x, h + 0.04, z), q.identity(), sc.set(1, 1, 1)); heart.setMatrixAt(n, m4); n++;
    }
  }
  petal.count = heart.count = n; live.add(petal, heart);

  // the sign words go on later (main draws them with the page's canvas)
  // if the scenery models cannot load, the hand-built pieces they replace go up instead
  const fallback = () => { const g = new THREE.Group(); g.name = 'fallback'; live.add(g); for (const f of later.splice(0)) f(g); return g; };
  root.userData = { anim, live, chimney, lampMeshes, signs, far, ground, FAR, fallback };
  return root;
}
