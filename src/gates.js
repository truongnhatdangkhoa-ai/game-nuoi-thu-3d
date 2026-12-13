// Gates in the home garden that lead to the other maps. The pet walks through one and the
// next map opens. Each gate has its own look: icy for the snow mountain, logs for the farm,
// striped posts for the archery range, hazard stripes for the bumper-car arena.
import { kit } from './world.js';

// x, z: the middle of the gate; ry: which way its front faces (the front looks into the garden).
export const GATES = [
  { zone: 'snow', name: 'Núi tuyết', x: 0, z: -9.3, ry: 0 },
  { zone: 'farm', name: 'Nông trại lớn', x: 24.5, z: 24.5, ry: -Math.PI / 2 },
  { zone: 'archery', name: 'Trường bắn cung', x: -24.4, z: 29, ry: Math.PI / 2 },
  { zone: 'arena', name: 'Sân xe điện đụng', x: -24.4, z: 36, ry: Math.PI / 2 },
];
// A point d metres in front of a gate.
export const gateFront = (g, d = 1.4) => ({ x: g.x + Math.sin(g.ry) * d, z: g.z + Math.cos(g.ry) * d });
// Near a gate, or in the open lawn in front of it (kept clear so the gate shows from afar).
export const nearGate = (x, z, r = 3.4) => GATES.some(g => {
  if (Math.hypot(g.x - x, g.z - z) < r) return true;
  const dx = x - g.x, dz = z - g.z, lx = dx * Math.cos(g.ry) - dz * Math.sin(g.ry), lz = dx * Math.sin(g.ry) + dz * Math.cos(g.ry);
  return Math.abs(lx) < r && lz > 0 && lz < 6 + r;
});
// Waypoints the pet follows to each gate, from the middle of the garden outwards.
export const GATE_WAYS = {
  snow: [[0, -3.2]],
  farm: [[0.5, 14.5], [2.6, 18.2], [9, 19.5], [15.5, 23.4], [21, 24.4]],
  archery: [[0.5, 14.5], [-6.1, 21.6], [-13, 24.2], [-20, 25.4]],
  arena: [[0.5, 14.5], [-6.1, 21.6], [-13, 24.2], [-20, 25.4], [-21.6, 31]],
};
// Paths from the garden's paths to the gates: quadratic curves [a, b, c].
export const GATE_PATHS = [
  [[-0.7, -4.3], [-0.2, -6.6], [0, -8.4]],
  [[9, 19.5], [15.5, 24.6], [23.2, 24.5]],
  [[0.5, 15], [-6, 23.5], [-13, 24.2]], [[-13, 24.2], [-18.5, 24.4], [-22.6, 26]], [[-22.6, 26], [-22.8, 31], [-22.6, 36]],
];

const W = 1.9, H = 3.7; // half the opening's width, height of the beam

export function buildGates(THREE, scene, bk) {
  const { mk, B, Cy, Co, S, G } = kit(THREE);
  const group = G(scene), dyn = G(scene), hits = [], portals = [], motes = [];
  const flat = pts => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); return new THREE.ShapeGeometry(s); };
  const ring = (r0, r1) => new THREE.RingGeometry(r0, r1, 28);
  const disc = r => new THREE.CircleGeometry(r, 28);
  for (const gd of GATES) {
    const g = G(group, [gd.x, 0, gd.z], [0, gd.ry, 0]);
    g.userData.gate = gd;
    const d = G(dyn, [gd.x, 0, gd.z], [0, gd.ry, 0]); // what moves or hides stays out of the merged scenery
    // stone slab in front and under the arch
    mk(g, B(W * 2 + 0.6, 0.08, 3.6), 0xcfc4ad, [0, 0.04, 0.6]).castShadow = false;
    for (let k = 0; k < 5; k++) mk(g, B(0.9, 0.1, 0.6), 0xb9ae96, [-1.6 + k * 0.8, 0.05, 2.1 + (k % 2) * 0.1]).castShadow = false;
    const sign = G(g, [0, H - 0.55, 0.34]);
    let portalCol;
    if (gd.zone === 'snow') {
      for (const s of [-1, 1]) {
        mk(g, B(0.62, H + 0.2, 0.62), 0xe6eef7, [s * W, (H + 0.2) / 2, 0]);
        for (let k = 0; k < 4; k++) mk(g, B(0.7, 0.08, 0.7), 0xbfd3ea, [s * W, 0.5 + k * 0.9, 0]);
        mk(g, S(0.48, 12, 8), 0xffffff, [s * W, H + 0.35, 0], null, [1, 0.6, 1]);
      }
      mk(g, B(W * 2 + 1.1, 0.5, 0.7), 0xd6e4f2, [0, H + 0.1, 0]);
      mk(g, B(W * 2 + 1.3, 0.22, 0.85), 0xffffff, [0, H + 0.42, 0]);
      for (let k = 0; k < 9; k++) mk(g, Co(0.07 + (k % 3) * 0.02, 0.35 + (k % 4) * 0.12, 5), 0xbfe6ff, [-1.7 + k * 0.42, H - 0.3 - (k % 4) * 0.05, 0.3], [Math.PI, 0, 0]);
      mk(sign, B(2.4, 0.95, 0.12), 0x3f7fd0, [0, 0, 0]);
      mk(sign, flat([[-0.95, -0.34], [-0.35, 0.36], [0.15, -0.34]]), 0xffffff, [0, 0, 0.07]);
      mk(sign, flat([[-0.2, -0.34], [0.4, 0.3], [0.98, -0.34]]), 0xe6f2ff, [0, 0, 0.065]);
      mk(sign, flat([[-0.55, 0.1], [-0.35, 0.36], [-0.15, 0.1]]), 0x9fc9f2, [0, 0, 0.075]);
      portalCol = 0x9fd8ff;
      // a few small pines beside it, dusted with snow
      for (const [x, z, k] of [[-3.4, -0.9, 1], [3.5, -0.8, 0.9], [-4.6, 0.2, 0.7]]) { mk(g, Cy(0.12, 0.16, 0.6, 6), 0x6a4a2c, [x, 0.3, z]); for (let i = 0; i < 3; i++) { mk(g, Co((0.9 - i * 0.22) * k, 1.0 * k, 8), 0x3f7a52, [x, 0.9 + i * 0.6 * k, z]); mk(g, Co((0.55 - i * 0.14) * k, 0.35 * k, 8), 0xffffff, [x, 1.15 + i * 0.6 * k + 0.25 * k, z]); } bk(gd.x + Math.cos(gd.ry) * x + Math.sin(gd.ry) * z, gd.z - Math.sin(gd.ry) * x + Math.cos(gd.ry) * z, 0.7 * k); }
    } else if (gd.zone === 'farm') {
      for (const s of [-1, 1]) {
        mk(g, Cy(0.28, 0.32, H + 0.4, 10), 0x8a5a32, [s * W, (H + 0.4) / 2, 0]);
        mk(g, Cy(0.3, 0.3, 0.06, 10), 0xd8b07a, [s * W, H + 0.42, 0]);
        // a little fence running off each side
        for (let k = 1; k <= 3; k++) mk(g, Cy(0.08, 0.09, 1.1, 6), 0x7a5234, [s * (W + k * 1.0), 0.55, 0]);
        mk(g, B(3.2, 0.12, 0.08), 0x8f6a44, [s * (W + 1.7), 0.75, 0]); mk(g, B(3.2, 0.12, 0.08), 0x8f6a44, [s * (W + 1.7), 0.4, 0]);
      }
      mk(g, Cy(0.26, 0.26, W * 2 + 1.2, 10), 0x7a4f2c, [0, H + 0.05, 0], [0, 0, Math.PI / 2]);
      mk(g, B(W * 2 + 0.4, 0.14, 0.14), 0x6e4a2a, [0, H - 0.35, 0], [0, 0, 0]);
      mk(sign, B(2.5, 1.0, 0.12), 0xe8c27a, [0, 0, 0]);
      mk(sign, B(2.5, 0.08, 0.14), 0xb88a4e, [0, 0.46, 0]); mk(sign, B(2.5, 0.08, 0.14), 0xb88a4e, [0, -0.46, 0]);
      for (const x of [-0.6, 0, 0.6]) { mk(sign, B(0.04, 0.6, 0.02), 0x7a8a2a, [x, -0.08, 0.07]); for (let k = 0; k < 4; k++) for (const s of [-1, 1]) mk(sign, S(0.06, 6, 4), 0xd9a43a, [x + s * 0.06, 0.02 + k * 0.1, 0.08], [0, 0, s * 0.5], [0.7, 1.3, 0.5]); }
      mk(sign, disc(0.16), 0xf5c542, [0.95, 0.26, 0.07]);
      // a hay bale and a sunflower pot by the posts
      mk(g, Cy(0.55, 0.55, 0.9, 14), 0xe2c46a, [-W - 0.9, 0.55, 0.9], [Math.PI / 2, 0, 0]); bk(gd.x + Math.cos(gd.ry) * (-W - 0.9) + Math.sin(gd.ry) * 0.9, gd.z - Math.sin(gd.ry) * (-W - 0.9) + Math.cos(gd.ry) * 0.9, 0.6);
      mk(g, Cy(0.03, 0.03, 1.2, 5), 0x4f8a2e, [W + 0.8, 0.6, 0.8]); mk(g, Cy(0.22, 0.22, 0.05, 12), 0xf5c018, [W + 0.8, 1.25, 0.86], [Math.PI / 2, 0, 0]); mk(g, Cy(0.1, 0.1, 0.06, 10), 0x6a3a18, [W + 0.8, 1.25, 0.9], [Math.PI / 2, 0, 0]);
      portalCol = 0xffd66b;
    } else if (gd.zone === 'archery') {
      for (const s of [-1, 1]) {
        for (let k = 0; k < 8; k++) mk(g, Cy(0.27, 0.27, H / 8, 12), k % 2 ? 0xffffff : 0xd8343c, [s * W, H / 16 + k * H / 8, 0]);
        mk(g, Co(0.34, 0.6, 12), 0xd8343c, [s * W, H + 0.3, 0]);
        mk(g, flat([[0, 0], [0.7, -0.18], [0, -0.38]]), 0xffd23f, [s * W, H + 0.45, 0]);
        mk(g, Cy(0.02, 0.02, 0.8, 4), 0x555555, [s * W, H + 0.55, 0]);
      }
      mk(g, B(W * 2 + 0.9, 0.42, 0.5), 0x6a3a22, [0, H, 0]);
      mk(sign, B(2.0, 1.0, 0.12), 0xfaf3e0, [0, 0, 0]);
      [[0.42, 0xd8343c], [0.32, 0xffffff], [0.22, 0xd8343c], [0.12, 0xffd23f]].forEach(([r, c], i) => mk(sign, disc(r), c, [0, 0, 0.07 + i * 0.004]));
      mk(sign, Cy(0.02, 0.02, 0.9, 5), 0x6a4a2a, [0.2, 0.18, 0.2], [0.9, 0, 0.7]);
      mk(sign, flat([[0, 0], [0.12, 0.06], [0.12, -0.06]]), 0x3a7bd5, [0.55, 0.48, 0.24]);
      portalCol = 0xffa0a0;
      // a target on a stand beside it
      mk(g, Cy(0.04, 0.04, 1.3, 5), 0x7a5234, [W + 1.0, 0.65, 0.5], [0.2, 0, 0]);
      [[0.5, 0xd8343c], [0.36, 0xffffff], [0.22, 0xd8343c], [0.1, 0xffd23f]].forEach(([r, c], i) => mk(g, disc(r), c, [W + 1.0, 1.25, 0.63 + i * 0.006]));
    } else {
      for (const s of [-1, 1]) {
        mk(g, B(0.56, H + 0.2, 0.56), 0x3b3f4a, [s * W, (H + 0.2) / 2, 0]);
        for (let k = 0; k < 6; k++) mk(g, B(0.6, 0.26, 0.6), 0xffc21f, [s * W, 0.4 + k * 0.6, 0], [0, 0, 0]);
        mk(g, S(0.22, 12, 8), 0x7dd3ff, [s * W, H + 0.42, 0], null, null).material = new THREE.MeshStandardMaterial({ color: 0x7dd3ff, emissive: 0x3aa0ff, emissiveIntensity: 0.8 });
      }
      mk(g, B(W * 2 + 0.8, 0.5, 0.56), 0x2c303a, [0, H + 0.1, 0]);
      for (let k = 0; k < 9; k++) mk(g, B(0.26, 0.52, 0.58), 0xffc21f, [-2.0 + k * 0.5, H + 0.1, 0]);
      mk(sign, B(2.3, 1.0, 0.12), 0x1f2a44, [0, 0, 0]);
      mk(sign, B(0.9, 0.34, 0.1), 0xe8453c, [-0.25, -0.02, 0.08]); mk(sign, B(0.5, 0.2, 0.1), 0xffffff, [-0.3, 0.2, 0.08]);
      for (const x of [-0.55, 0.05]) mk(sign, disc(0.11), 0x222222, [x, -0.22, 0.14]);
      mk(sign, flat([[0.55, 0.38], [0.35, 0.0], [0.5, 0.0], [0.38, -0.36], [0.82, 0.08], [0.64, 0.08], [0.78, 0.38]]), 0xffd23f, [0, 0, 0.07]);
      portalCol = 0xb59cff;
      // a little tyre stack beside it
      for (let k = 0; k < 3; k++) mk(g, new THREE.TorusGeometry(0.32, 0.13, 8, 16), 0x2a2a2a, [W + 1.0, 0.13 + k * 0.24, 0.5], [Math.PI / 2, 0, 0]);
    }
    // the glowing doorway: a soft colour that fades upwards, and motes drifting up through it
    const pg = new THREE.PlaneGeometry(W * 2 - 0.5, H - 0.25, 1, 8), cols = [], pp = pg.attributes.position, c0 = new THREE.Color(portalCol), c1 = new THREE.Color(0xffffff);
    for (let i = 0; i < pp.count; i++) { const t = (pp.getY(i) + (H - 0.25) / 2) / (H - 0.25), c = c0.clone().lerp(c1, t * 0.7); cols.push(c.r, c.g, c.b); }
    pg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    const pm = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false });
    pm.userData.occ = true;
    const portal = mk(d, pg, pm, [0, (H - 0.25) / 2, 0]); portal.castShadow = false; portal.receiveShadow = false; portals.push(portal);
    for (let k = 0; k < 7; k++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 })); m.userData = { ph: k / 7, x: -1.1 + (k * 0.37) % 2.2 }; m.castShadow = false; d.add(m); motes.push(m); }
    // posts block the way; the opening between them stays open
    for (const s of [-1, 1]) bk(gd.x + Math.cos(gd.ry) * s * W, gd.z - Math.sin(gd.ry) * s * W, 0.5);
    // what a tap on the gate hits
    const hit = new THREE.Mesh(new THREE.BoxGeometry(W * 2 + 1, H + 1, 1.2), new THREE.MeshBasicMaterial()); hit.position.set(0, (H + 1) / 2, 0); hit.visible = false; hit.userData.gate = gd; d.add(hit); hits.push(hit);
  }
  function step(t) {
    portals.forEach((p, i) => { p.material.opacity = 0.42 + 0.12 * Math.sin(t * 2 + i); });
    motes.forEach(m => { const f = (t * 0.25 + m.userData.ph) % 1; m.position.set(m.userData.x + Math.sin(t + m.userData.ph * 9) * 0.15, 0.2 + f * (H - 0.4), 0.05); m.material.opacity = Math.sin(f * Math.PI) * 0.9; });
  }
  return { group, dyn, hits, step };
}
