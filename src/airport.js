// The airport: a flat island of concrete built out in the sea south-west of the home island, between the bridges to
// the fishing island and the fun island, joined to the home beach by a walkway. It has a runway with its white
// markings and edge lights, a taxiway, an apron where the three aircraft wait (aircraft.js), a round helipad, a
// small terminal, a control tower, a hangar and two windsocks. Everything here is built in code.
// The layout is kept in the airport's own frame: u along the runway, v across it toward the home island.
import * as THREE from 'three';
import { HOME, STANDS, BLOCK, ZONES, WATER_Y, edgeR } from './island.js';
import { kit } from './pets.js';
import { mergeStatic } from './util3d.js';

const PI = Math.PI;
// the way out from the home island's middle to the airport, and how far its runway's middle is
const A = 2.32, DIST = 100;
const VX = -Math.cos(A), VZ = -Math.sin(A);            // across the runway, toward home (+v)
const RX = VZ, RZ = -VX;                                 // along the runway (+u)
export const AIRPORT = {
  x: Math.cos(A) * DIST, z: Math.sin(A) * DIST, a: A,
  R: [RX, RZ], V: [VX, VZ],
  y: 0.25,                                                // the top of the concrete
  // the concrete: the runway strip, the apron and the walkway to the home beach (u0, u1, v0, v1)
  rects: [[-54, 54, -11, 11], [-34, 34, 11, 38], [-3.5, 3.5, 38, 66]],
  runway: { u: 50, v: 6.5 },                              // half its length and width
  taxi: { v: 8.8, u: 46 },                                // the taxiway's line, parallel to the runway, and its ends
  pad: { u: 25, v: 24, r: 5 },                            // the helipad
  // the walkway runs down onto the beach from here
  slope0: 54,
};
// the runway's heading (+u) as a game heading (+z at 0)
AIRPORT.hU = Math.atan2(RX, RZ);
AIRPORT.hV = Math.atan2(VX, VZ);
export const toWorld = (u, v) => [AIRPORT.x + u * RX + v * VX, AIRPORT.z + u * RZ + v * VZ];
export const toLocal = (x, z) => { const dx = x - AIRPORT.x, dz = z - AIRPORT.z; return [dx * RX + dz * RZ, dx * VX + dz * VZ]; };
// the buildings, in the airport's frame (u, v, half sizes along u and v, height)
export const BUILDINGS = {
  terminal: { u: -27, v: 31.5, hu: 6.5, hv: 5.5, h: 4.6 },
  tower: { u: -10, v: 34, r: 1.7, h: 11 },
  hangar: { u: 22, v: 33.5, hu: 9, hv: 4.5, h: 6.2 },
};
export const WINDSOCKS = [[-44, -9], [44, -9]];

const inUnion = (u, v) => AIRPORT.rects.some(([u0, u1, v0, v1]) => u >= u0 && u <= u1 && v >= v0 && v <= v1);
// on the concrete, at least pad in from its edge
export function onAirport(x, z, pad = 0) { const [u, v] = toLocal(x, z); return inUnion(u - pad, v) && inUnion(u + pad, v) && inUnion(u, v - pad) && inUnion(u, v + pad); }
// within m of the concrete (for the boats and the ships to keep off)
export function nearAirport(x, z, m = 0) { const [u, v] = toLocal(x, z); return AIRPORT.rects.some(([u0, u1, v0, v1]) => u >= u0 - m && u <= u1 + m && v >= v0 - m && v <= v1 + m); }
// the floor of the airport at (x, z), or null off it
export function airportFloor(x, z) {
  if (!onAirport(x, z, 0.25)) return null;
  // the walkway goes gently down onto the sand at its far end
  const v = toLocal(x, z)[1];
  return v > AIRPORT.slope0 ? AIRPORT.y - (v - AIRPORT.slope0) * 0.035 : AIRPORT.y;
}
// on the runway itself (where an aeroplane may touch down)
export function onRunway(x, z, pad = 0) { const [u, v] = toLocal(x, z); return Math.abs(u) < AIRPORT.runway.u + pad && Math.abs(v) < AIRPORT.runway.v + pad; }
STANDS.push(airportFloor);
// the buildings stand in the way of walkers (blocked() looks in BLOCK near home, in an island's own list elsewhere)
{
  const out = [];
  for (const k of ['terminal', 'hangar']) {
    const b = BUILDINGS[k];
    // a box turned with the runway: a shape of its own inside its circle
    const [x, z] = toWorld(b.u, b.v);
    out.push({ x, z, r: Math.hypot(b.hu, b.hv) + 0.5, f: (px, pz, pad) => { const [u, v] = toLocal(px, pz); return Math.abs(u - b.u) < b.hu + pad && Math.abs(v - b.v) < b.hv + pad; } });
  }
  const t = BUILDINGS.tower, [tx, tz] = toWorld(t.u, t.v); out.push({ x: tx, z: tz, r: t.r + 0.2 });
  for (const [u, v] of WINDSOCKS) { const [x, z] = toWorld(u, v); out.push({ x, z, r: 0.25 }); }
  BLOCK.push(...out); for (const zn of ZONES) zn.hook.block.push(...out);
}

// ---------- the meshes ----------
export function buildAirport(opt = {}) {
  const low = !!opt.low, K = kit(THREE), { mat, mk, B, Cy, Co } = K;
  const root = new THREE.Group(); root.name = 'airport';
  const g = new THREE.Group(); g.name = 'airport-static';
  // the frame: local x = u (along the runway), local z = v (toward home)
  root.position.set(AIRPORT.x, 0, AIRPORT.z); root.rotation.y = Math.atan2(-RZ, RX); root.add(g);
  const Y = AIRPORT.y;
  const conc = mat(0xd9d4c8, { roughness: 0.92 }), wall = mat(0xb9b2a2, { roughness: 0.95 }), asph = mat(0x4a4e57, { roughness: 0.95 }), taxiM = mat(0x5a5e66, { roughness: 0.95 });
  const white = mat(0xffffff, { roughness: 0.6 }), yellow = mat(0xffcf3a, { roughness: 0.6 }), red = mat(0xf2545b, { roughness: 0.6 }), glass = mat(0x8fd3ff, { roughness: 0.2, metalness: 0.2 }), roofM = mat(0x5aa9e6, { roughness: 0.7 }), grey = mat(0x9aa3ad, { roughness: 0.6 });
  const flat = (parent, u0, u1, v0, v1, y, m) => { const p = mk(parent, B(u1 - u0, 0.02, v1 - v0), m, [(u0 + u1) / 2, y, (v0 + v1) / 2]); p.castShadow = false; return p; };
  // the concrete slabs, with a sea wall down into the water
  for (const [u0, u1, v0, v1] of AIRPORT.rects) {
    const deep = 2.6, top = mk(g, B(u1 - u0, deep, v1 - v0), conc, [(u0 + u1) / 2, Y - deep / 2, (v0 + v1) / 2]); top.castShadow = false;
    // a darker band at the water line, so the island's edge reads from afar
    for (const [cu, cv, w, d] of [[(u0 + u1) / 2, v0, u1 - u0, 0.06], [(u0 + u1) / 2, v1, u1 - u0, 0.06], [u0, (v0 + v1) / 2, 0.06, v1 - v0], [u1, (v0 + v1) / 2, 0.06, v1 - v0]]) {
      const s = mk(g, B(w + 0.04, 0.5, d + 0.04), wall, [cu, WATER_Y + 0.15, cv]); s.castShadow = false;
    }
  }
  const R = AIRPORT.runway, TV = AIRPORT.taxi.v;
  // the runway, the taxiway beside it and the two ways between them
  flat(g, -R.u, R.u, -R.v, R.v, Y + 0.012, asph);
  flat(g, -AIRPORT.taxi.u - 2, AIRPORT.taxi.u + 2, R.v, 11.2, Y + 0.011, taxiM);
  // markings: the edge lines, the dashed middle line, the piano keys at each end, the aiming bars
  const mY = Y + 0.026;
  for (const sv of [-1, 1]) flat(g, -R.u + 0.5, R.u - 0.5, sv * (R.v - 0.55), sv * (R.v - 0.25), mY, white);
  for (let u = -38; u <= 38; u += 7) flat(g, u - 2, u + 2, -0.2, 0.2, mY, white);
  for (const su of [-1, 1]) {
    for (let i = 0; i < 8; i++) { const v = -R.v + 1.1 + i * ((2 * R.v - 2.2) / 7); if (Math.abs(v) < 0.8) continue; flat(g, su * (R.u - 4.2), su * (R.u - 1.2), v - 0.3, v + 0.3, mY, white); }
    for (const sv of [-1, 1]) flat(g, su * 33 - 3, su * 33 + 3, sv * 2.2 - 0.6, sv * 2.2 + 0.6, mY, white);
    // a big arrow of three bars before each piano key
    flat(g, su * (R.u - 7.4) - 0.9, su * (R.u - 7.4) + 0.9, -0.25, 0.25, mY, white);
  }
  // the taxiway's yellow line, and its turns onto the runway at both ends
  flat(g, -AIRPORT.taxi.u, AIRPORT.taxi.u, TV - 0.12, TV + 0.12, mY, yellow);
  for (const su of [-1, 1]) flat(g, su * AIRPORT.taxi.u - 0.12, su * AIRPORT.taxi.u + 0.12, 0.6, TV + 0.12, mY, yellow);
  // a hold line across the taxiway turns (two solid and two dashed yellow lines)
  for (const su of [-1, 1]) for (const dv of [0, 0.5]) flat(g, su * AIRPORT.taxi.u - 2, su * AIRPORT.taxi.u + 2, R.v + 0.5 + dv - 0.07, R.v + 0.5 + dv + 0.07, mY, yellow);
  // parking spots on the apron: a yellow T for each aeroplane, the helipad's ring and H
  for (const u of [-16, 12]) { flat(g, u - 0.12, u + 0.12, 13, 27, mY, yellow); flat(g, u - 3, u + 3, 26.8, 27.1, mY, yellow); flat(g, u - 0.12, u + 0.12, TV, 13, mY, yellow); }
  const P = AIRPORT.pad;
  { const ring = new THREE.Mesh(new THREE.RingGeometry(P.r - 0.45, P.r, low ? 32 : 48).rotateX(-PI / 2), yellow); ring.position.set(P.u, mY, P.v); g.add(ring);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(P.r - 0.45, low ? 32 : 48).rotateX(-PI / 2), mat(0x3c8f5a, { roughness: 0.9 })); disc.position.set(P.u, mY - 0.006, P.v); g.add(disc);
    flat(g, P.u - 1.6, P.u - 0.9, P.v - 2, P.v + 2, mY + 0.003, white); flat(g, P.u + 0.9, P.u + 1.6, P.v - 2, P.v + 2, mY + 0.003, white); flat(g, P.u - 0.9, P.u + 0.9, P.v - 0.3, P.v + 0.3, mY + 0.003, white); }
  // the walkway's two rails, white posts and a blue bar
  for (const su of [-1, 1]) {
    const v0 = 38.2, v1 = 66, n = Math.round((v1 - v0) / 2.4);
    for (let i = 0; i <= n; i++) { const v = v0 + (v1 - v0) * i / n, y = v > AIRPORT.slope0 ? Y - (v - AIRPORT.slope0) * 0.035 : Y; mk(g, B(0.14, 0.9, 0.14), white, [su * 3.3, y + 0.45, v]); }
    const bar = mk(g, B(0.12, 0.1, v1 - v0), roofM, [su * 3.3, Y + 0.95 - 0.12, (v0 + v1) / 2]); bar.rotation.x = Math.atan(0.035 * (v1 - AIRPORT.slope0) / (v1 - v0)) * 0.5;
  }
  // the edge lights along the runway and at its ends (white along, green and red at the ends), instanced
  {
    const pts = [];
    for (let u = -R.u + 2; u <= R.u - 2; u += 8) for (const sv of [-1, 1]) pts.push([u, sv * (R.v + 0.5), 0]);
    for (const su of [-1, 1]) for (let v = -R.v + 0.6; v <= R.v - 0.5; v += 1.6) pts.push([su * (R.u + 0.5), v, su > 0 ? 1 : 2]);
    const geo = new THREE.CylinderGeometry(0.12, 0.12, 0.3, 8);
    for (const kind of [0, 1, 2]) {
      const list = pts.filter(p => p[2] === kind), col = [0xfff6c8, 0x6dff8a, 0xff6a6a][kind];
      const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.8 }), list.length);
      list.forEach(([u, v], i) => im.setMatrixAt(i, new THREE.Matrix4().makeTranslation(u, Y + 0.15, v)));
      root.add(im);
    }
  }
  // the terminal: a low building with a strip of windows, a blue roof and a canopy over the door
  {
    const T = BUILDINGS.terminal, b = new THREE.Group(); b.position.set(T.u, Y, T.v); g.add(b);
    mk(b, B(T.hu * 2, T.h, T.hv * 2), mat(0xfff6e6, { roughness: 0.8 }), [0, T.h / 2, 0]);
    mk(b, B(T.hu * 2 + 0.05, 1.5, T.hv * 2 + 0.05), glass, [0, T.h * 0.55, 0]);
    mk(b, B(T.hu * 2 + 0.8, 0.45, T.hv * 2 + 0.8), roofM, [0, T.h + 0.2, 0]);
    mk(b, B(4, 0.25, 2.2), roofM, [T.hu - 2.5, 2.7, -T.hv - 1.0]);
    mk(b, B(2.6, 2.4, 0.08), mat(0x6fc2f0, { roughness: 0.2 }), [T.hu - 2.5, 1.2, -T.hv - 0.02]);
    for (const du of [-1.9, 1.9]) mk(b, Cy(0.09, 0.09, 2.6, 8), white, [T.hu - 2.5 + du, 1.3, -T.hv - 2.0]);
    // a big round sign on the roof: a red ring with a white aeroplane shape inside
    const sg = new THREE.Group(); sg.position.set(-1.5, T.h + 2.0, -T.hv + 1.2); b.add(sg);
    mk(sg, Cy(1.4, 1.4, 0.2, 28).rotateX(PI / 2), red, [0, 0, 0]);
    mk(sg, B(1.9, 0.32, 0.1), white, [0, 0, -0.14]); mk(sg, B(0.3, 1.5, 0.1), white, [0.25, 0.1, -0.14]); mk(sg, B(0.24, 0.7, 0.1), white, [-0.75, 0.15, -0.14]);
    mk(b, B(0.15, 1.2, 0.15), grey, [-1.5, T.h + 0.6, -T.hv + 1.2]);
  }
  // the control tower: a white column with a glass room and a red-and-white mast on top
  {
    const T = BUILDINGS.tower, b = new THREE.Group(); b.position.set(T.u, Y, T.v); g.add(b);
    mk(b, Cy(T.r * 0.75, T.r, T.h - 2.4, 16), mat(0xfaf7f0), [0, (T.h - 2.4) / 2, 0]);
    mk(b, Cy(T.r * 1.45, T.r * 1.1, 0.4, 16), white, [0, T.h - 2.3, 0]);
    mk(b, Cy(T.r * 1.35, T.r * 1.35, 1.6, 16), glass, [0, T.h - 1.3, 0]);
    mk(b, Cy(T.r * 1.6, T.r * 1.45, 0.4, 16), roofM, [0, T.h - 0.3, 0]);
    for (let i = 0; i < 4; i++) mk(b, Cy(0.08, 0.08, 0.5, 6), i % 2 ? white : red, [0, T.h + 0.25 + i * 0.5, 0]);
  }
  // the hangar: a curved roof over the aeroplanes' workshop, its wide door open toward the apron
  {
    const H = BUILDINGS.hangar, b = new THREE.Group(); b.position.set(H.u, Y, H.v); g.add(b);
    const shell = new THREE.CylinderGeometry(H.h, H.h, H.hv * 2, low ? 16 : 24, 1, true, -PI / 2, PI);
    shell.rotateX(-PI / 2); shell.scale(H.hu / H.h, 1, 1);
    const sm = new THREE.Mesh(shell, mat(0xc7d6e6, { roughness: 0.6, metalness: 0.3, side: THREE.DoubleSide })); sm.castShadow = true; sm.receiveShadow = true; b.add(sm);
    mk(b, new THREE.CircleGeometry(H.h, low ? 16 : 24, 0, PI).scale(H.hu / H.h, 1, 1), mat(0x8aa1b8, { roughness: 0.7, side: THREE.DoubleSide }), [0, 0, H.hv - 0.05]);
    mk(b, B(H.hu * 2 - 0.4, 0.06, H.hv * 2 - 0.4), mat(0x707780, { roughness: 0.9 }), [0, 0.03, 0]);
    // stripes on the arch at the door
    mk(b, B(H.hu * 2 + 0.1, 0.5, 0.3), yellow, [0, 0.25, -H.hv]);
  }
  // cones and a little baggage cart on the apron
  for (const [u, v] of [[-4, 14], [-2.5, 14], [5, 14], [6.5, 14], [31, 18], [31, 30]]) { mk(g, Co(0.25, 0.7, 10), mat(0xff7a2f), [u, Y + 0.35, v]); mk(g, B(0.55, 0.06, 0.55), mat(0xff7a2f), [u, Y + 0.03, v]); }
  {
    const c = new THREE.Group(); c.position.set(-6, Y, 30); c.rotation.y = 0.3; g.add(c);
    mk(c, B(2.4, 0.25, 1.3), mat(0x3d7be0), [0, 0.55, 0]); for (const [a, b] of [[-0.9, -0.55], [0.9, -0.55], [-0.9, 0.55], [0.9, 0.55]]) mk(c, Cy(0.22, 0.22, 0.14, 12).rotateX(PI / 2), mat(0x2b2b30), [a, 0.22, b]);
    mk(c, B(0.9, 0.5, 0.7), mat(0xffb84d), [-0.4, 0.95, 0]); mk(c, B(0.7, 0.4, 0.6), mat(0x8fd16a), [0.5, 0.9, 0.1]);
  }
  // merged in the airport's own frame (mergeStatic bakes world matrices, so g is taken off the turned root for it)
  root.remove(g); mergeStatic(g, []); root.add(g);
  // the windsocks: an orange and white striped sock on a pole, filled out by the wind and swinging a little
  const socks = [];
  for (const [u, v] of WINDSOCKS) {
    const s = new THREE.Group(); s.position.set(u, Y, v); root.add(s);
    mk(s, Cy(0.07, 0.09, 4.2, 8), white, [0, 2.1, 0]);
    const piv = new THREE.Group(); piv.position.set(0, 4.1, 0); s.add(piv);
    for (let i = 0; i < 4; i++) { const r0 = 0.42 - i * 0.07, r1 = r0 - 0.07, len = 0.5; const seg = mk(piv, new THREE.CylinderGeometry(r1, r0, len, 12, 1, true).rotateZ(PI / 2), mat(i % 2 ? 0xffffff : 0xff6a2a, { side: THREE.DoubleSide }), [0.45 + i * len, 0, 0]); seg.castShadow = false; }
    mk(piv, new THREE.TorusGeometry(0.42, 0.03, 6, 16).rotateY(PI / 2), grey, [0.2, 0, 0]);
    socks.push(piv);
  }
  root.userData.anim = [{ update(t) { socks.forEach((p, i) => { p.rotation.y = 0.6 + Math.sin(t * 0.4 + i) * 0.25; p.rotation.z = -0.12 + Math.sin(t * 2.3 + i * 2) * 0.05; }); } }];
  return root;
}

// how far the home beach is from the walkway's end (for the tests)
export const WALK_END = (() => { const [x, z] = toWorld(0, 64); return { x, z, u: Math.hypot(x - HOME.x, z - HOME.z) / edgeR(HOME, Math.atan2(z, x)) }; })();
