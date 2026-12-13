// The fishing pond west of the home garden, its dock and the wooden stands on its bank.
// Kept on its own so the scenery list (decor.js) can place things round the pond without a loop of imports.

// The pond (an ellipse of water) and its dock (the dock runs from x, z along local -x for len, w wide).
export const POND = { x: -17, z: 4.5, rx: 7.2, rz: 6.0 };
export const DOCK = { x: POND.x + POND.rx - 0.4, z: POND.z + 0.9, ang: 0.2, len: 3.6, w: 1.5, top: 0.33 };

// A point on the bank: angle a round the ellipse, k times its size.
export const bank = (a, k = 1) => ({ x: POND.x + Math.cos(a) * POND.rx * k, z: POND.z + Math.sin(a) * POND.rz * k });

// Low wooden stands on the bank where the pet can fish too (as well as the end of the dock).
// x, z is where the pet stands, face is the way it looks (out over the water).
export const FISH_SPOTS = [-1.5, 3.05, 2.05].map(a => {
  const p = bank(a), nx = Math.cos(a) / POND.rx, nz = Math.sin(a) / POND.rz, n = Math.hypot(nx, nz);
  const ox = nx / n, oz = nz / n; // outward, square to the bank
  return { a, x: p.x + ox * 0.55, z: p.z + oz * 0.55, face: Math.atan2(-ox, -oz), ox, oz };
});

// Scenery that was laid out round the old, smaller pond (centre -17, 7, size 5.6 by 4.2) keeps its place relative to the bank.
export const nearPond = (x, z) => [POND.x + (x + 17) * POND.rx / 5.6, POND.z + (z - 7) * POND.rz / 4.2];
