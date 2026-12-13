// The big farm: a map of its own far south, past the bumper car arena.
// By the gate the player's twelve raised beds; around them a golden wheat field with round hay bales
// and a tractor, rows of cabbage, carrots and lettuce, a greenhouse, a pumpkin patch, rice paddies
// fed by a canal, a farmyard with a barn, two silos and a farmhouse, a sheep and calf paddock,
// a chicken run, a corn field, a windmill and an orchard along the far fence.
import { kit } from './world.js';
import { buildOrchard, gardenGround } from './orchard.js';

export const FARM = {
  bounds: { minX: -46, maxX: 46, minZ: 418, maxZ: 548 },
  arrive: { x: 0, z: 421.2 },
  cross: 458, // the east-west farm track
  garden: { x0: -21, x1: -2.4, z0: 427, z1: 442 },
};
// The player's beds, in save order: four across and three deep, west of the main track by the gate.
export const BED = { w: 2.6, d: 2.0 };
export const FARM_BEDS = Array.from({ length: 12 }, (_, i) => ({ x: -5.6 - (i % 4) * 4.0, z: 430 + Math.floor(i / 4) * 4.4 }));
// walking lanes between the bed columns (x) and in front of each row (z = bed z - LANE)
export const BED_LANES = [-3.2, -7.6, -11.6, -15.6, -19.8];
export const LANE = 1.6;
export const inGarden = (x, z) => x > FARM.garden.x0 && x < FARM.garden.x1 && z > FARM.garden.z0 && z < FARM.garden.z1;

// one geometry from coloured parts: [geometry, colour] (vertex colours, so a field is one draw call)
function partsGeo(THREE, parts) {
  const list = parts.map(([g, c]) => { const n = g.index ? g.toNonIndexed() : g; n.computeVertexNormals(); const col = new THREE.Color(c), k = n.attributes.position.count, a = new Float32Array(k * 3); for (let i = 0; i < k; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; } return { p: n.attributes.position.array, nr: n.attributes.normal.array, c: a }; });
  const n = list.reduce((s, l) => s + l.p.length, 0), P = new Float32Array(n), N = new Float32Array(n), C = new Float32Array(n);
  let o = 0; for (const l of list) { P.set(l.p, o); N.set(l.nr, o); C.set(l.c, o); o += l.p.length; }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.BufferAttribute(N, 3)); out.setAttribute('color', new THREE.BufferAttribute(C, 3));
  out.computeBoundingSphere();
  return out;
}

export function buildFarm(THREE, opt = {}) {
  const K = kit(THREE);
  const { mat, mk, S, B, Cy, Co, G, rng } = K;
  const low = !!opt.low, R = rng(57);
  const group = new THREE.Group(); group.name = 'farm';
  const stat = G(group), dyn = G(group);
  const block = [], fb = {};
  const bk = (x, z, r) => block.push({ x, z, r });
  const bkRect = (x0, z0, x1, z1, r = 0.6, step = 1.1) => {
    for (let x = x0; x <= x1 + 0.01; x += step) { bk(x, z0, r); bk(x, z1, r); }
    for (let z = z0 + step; z < z1 - 0.01; z += step) { bk(x0, z, r); bk(x1, z, r); }
  };
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
  // wind: crops sway together, a little out of step across the field
  const wind = { uFarmT: { value: 0 } };
  const windMat = (o = {}) => {
    const m = new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: 0.85 }, o));
    m.userData.occ = true; // never cut away round the pet: they are low
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, wind);
      sh.vertexShader = 'uniform float uFarmT;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 wip = vec3(0.0);
        #ifdef USE_INSTANCING
          wip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        #endif
        float wsw = sin(uFarmT * 1.6 + wip.x * 0.31 + wip.z * 0.17) + 0.45 * sin(uFarmT * 2.7 + wip.x * 0.83 - wip.z * 0.4);
        float wh = max(position.y, 0.0);
        transformed.x += wsw * 0.045 * wh * wh;
        transformed.z += wsw * 0.025 * wh * wh;`);
    };
    return m;
  };
  // an instanced field split into 16 m cells, so cells out of view are skipped
  const field = (geo, material, pts, cast = false) => {
    const cells = new Map();
    for (const p of pts) { const key = Math.floor(p[0] / 16) + ',' + Math.floor(p[1] / 16); if (!cells.has(key)) cells.set(key, []); cells.get(key).push(p); }
    const out = [];
    for (const list of cells.values()) {
      const im = new THREE.InstancedMesh(geo, material, list.length);
      list.forEach(([x, z, s = 1, ry = 0, y = 0, c], i) => { m4.compose(v.set(x, y, z), q.setFromAxisAngle(up, ry), sc.set(s, s, s)); im.setMatrixAt(i, m4); if (c !== undefined) im.setColorAt(i, col.set(c)); });
      im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.castShadow = cast; im.receiveShadow = true; im.computeBoundingSphere(); dyn.add(im); out.push(im);
    }
    return out;
  };

  // ---------- ground ----------
  const hAt = (x, z) => { const far = Math.max(0, Math.abs(x) - 62, z - 575, 400 - z); return far > 0 ? Math.min(14, Math.pow(far / 24, 1.5) * 6) * (0.7 + 0.3 * Math.sin(x * 0.06 + z * 0.045)) : 0; };
  const grass = new THREE.Color(0x7cc95a), wild = new THREE.Color(0x92c257), dry = new THREE.Color(0xb7c46a), c = new THREE.Color();
  const dirt = new THREE.Color(0xc4a676), rut = new THREE.Color(0xa88a5e), gravel = new THREE.Color(0xc9b896), straw = new THREE.Color(0xc8ab6a),
    soil = new THREE.Color(0x6b4529), gold = new THREE.Color(0xc9a24a), stub = new THREE.Color(0xd6c07c), mud = new THREE.Color(0x5d5236), yard = new THREE.Color(0xb9a77f), past = new THREE.Color(0x88d05c);
  const GCOL = { soil, mud, gravel, dirt, grass, wild, stone: new THREE.Color(0xe2dccd) };
  const colAt = (x, z) => {
    const n = Math.sin(x * 0.53 + z * 0.29) * Math.sin(z * 0.41 - x * 0.37), n2 = Math.sin(x * 2.1 + z * 1.7) * 0.5 + Math.sin(x * 3.3 - z * 2.9) * 0.5;
    c.copy(grass).lerp(wild, 0.5 + 0.5 * Math.sin(x * 0.11 + z * 0.07)).lerp(dry, Math.max(0, n) * 0.35);
    const road = Math.abs(x) < 1.9 && z > 412 && z < 548, cross = Math.abs(z - FARM.cross) < 1.7 && Math.abs(x) < 45.5;
    if (z < 426.5 && Math.abs(x) < 7.5 && z > 414) return c.copy(gravel).lerp(rut, Math.max(0, n2) * 0.25);
    if (road || cross) { const d = road ? Math.abs(x) : Math.abs(z - FARM.cross); c.copy(dirt); if (Math.abs(d - 0.85) < 0.28) c.lerp(rut, 0.8); else if (d < 0.35) c.lerp(grass, 0.45); return c.lerp(rut, Math.max(0, n2) * 0.2); }
    if (z > 511 && gardenGround(x, z, c, GCOL)) return c;
    if (inGarden(x, z)) return c.copy(straw).lerp(dirt, 0.3 + n2 * 0.15);
    if (x > -44.5 && x < -22.5 && z > 426.5 && z < 440.5) return c.copy(soil).lerp(mud, 0.3 + 0.3 * n2);
    if (x > -39 && x < -28.5 && z > 443 && z < 455.5) return c.copy(gravel);
    if (x > -28 && x < -22.5 && z > 443.5 && z < 455.5) return c.copy(soil).lerp(grass, 0.35 + n2 * 0.1);
    if (x > 3.2 && x < 43.5 && z > 426.5 && z < 455.5) return x < 9.8 ? c.copy(stub).lerp(gold, 0.25 + n2 * 0.15) : c.copy(gold).lerp(stub, 0.15 + Math.max(0, n2) * 0.25);
    if (x > -45 && x < -5 && z > 461 && z < 506) return c.copy(mud);
    if (x > 3.2 && x < 26 && z > 460.5 && z < 487) return c.copy(yard).lerp(dirt, 0.3 + n2 * 0.2);
    if (x > 4.5 && x < 26.5 && z > 489 && z < 507) return c.copy(soil).lerp(mud, 0.25 + 0.2 * n2);
    if (x > 27.5 && x < 43.5 && z > 462.5 && z < 485.5) return c.copy(past).lerp(dry, Math.max(0, n) * 0.25);
    if (x > 27.5 && x < 43.5 && z > 487.5 && z < 500.5) return c.copy(dirt).lerp(grass, 0.45 + n2 * 0.2);
    return c;
  };
  {
    // fine ground over the farm itself, coarse (with hills) round it
    const res = low ? 1.5 : 1, X0 = -52, X1 = 52, Z0 = 410, Z1 = 554;
    const gg = new THREE.PlaneGeometry(X1 - X0, Z1 - Z0, Math.round((X1 - X0) / res), Math.round((Z1 - Z0) / res));
    gg.rotateX(-Math.PI / 2); gg.translate((X0 + X1) / 2, 0, (Z0 + Z1) / 2);
    const gp = gg.attributes.position, gc = new Float32Array(gp.count * 3);
    for (let i = 0; i < gp.count; i++) { colAt(gp.getX(i), gp.getZ(i)); gc[i * 3] = c.r; gc[i * 3 + 1] = c.g; gc[i * 3 + 2] = c.b; }
    gg.setAttribute('color', new THREE.BufferAttribute(gc, 3)); gg.computeVertexNormals();
    const ground = new THREE.Mesh(gg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
    ground.receiveShadow = true; ground.name = 'farmGround'; group.add(ground);
    const og = new THREE.PlaneGeometry(320, 300, low ? 64 : 96, low ? 60 : 90);
    og.rotateX(-Math.PI / 2); og.translate(0, 0, 462);
    const op = og.attributes.position, oc = new Float32Array(op.count * 3);
    for (let i = 0; i < op.count; i++) { const x = op.getX(i), z = op.getZ(i); const inside = Math.abs(x) < 52 && z > 410 && z < 554; op.setY(i, inside ? -0.05 : hAt(x, z) - 0.04);
      c.copy(grass).lerp(wild, 0.5 + 0.5 * Math.sin(x * 0.09 + z * 0.05)).lerp(dry, Math.max(0, Math.sin(x * 0.2) * Math.sin(z * 0.13)) * 0.4); oc[i * 3] = c.r; oc[i * 3 + 1] = c.g; oc[i * 3 + 2] = c.b; }
    og.setAttribute('color', new THREE.BufferAttribute(oc, 3)); og.computeVertexNormals();
    const outer = new THREE.Mesh(og, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
    outer.receiveShadow = true; group.add(outer);
  }

  // ---------- fences: rustic post and rail ----------
  const wood = mat(0x8a6038, { roughness: 0.9 }), wood2 = mat(0xa87a4a, { roughness: 0.9 }), white = mat(0xf2ede2);
  const fence = (x1, z1, x2, z2, { gaps = [], h = 1.0, m = wood, rails = 2, blockIt = false } = {}) => {
    const len = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.round(len / 2.2)), ang = -Math.atan2(z2 - z1, x2 - x1);
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t;
      if (gaps.some(g => Math.hypot(g[0] - x, g[1] - z) < g[2])) continue;
      mk(stat, B(0.14, h, 0.14), m, [x, h / 2, z], [0, ang + (i % 3) * 0.05, 0]);
      if (i < n) {
        const t2 = (i + 1) / n, x2_ = x1 + (x2 - x1) * t2, z2_ = z1 + (z2 - z1) * t2, mx = (x + x2_) / 2, mz = (z + z2_) / 2;
        if (gaps.some(g => Math.hypot(g[0] - mx, g[1] - mz) < g[2])) continue;
        for (let r = 0; r < rails; r++) mk(stat, B(len / n + 0.1, 0.09, 0.06), wood2, [mx, h * (0.42 + r * 0.4), mz], [0, ang, (r - 0.5) * 0.03]);
        if (blockIt) for (let k = 0; k < 2; k++) bk(x + (x2_ - x) * (k + 0.5) / 2, z + (z2_ - z) * (k + 0.5) / 2, 0.5);
      }
    }
  };

  // ---------- the gate: log posts, a crossbeam and a hanging board, hedges either side ----------
  {
    const g = G(stat, [0, 0, 424]);
    for (const s of [-1, 1]) { mk(g, Cy(0.26, 0.3, 4.4, 10), mat(0x7a5233), [s * 3.2, 2.2, 0]); mk(g, Co(0.36, 0.5, 10), mat(0x5c3d22), [s * 3.2, 4.65, 0]); bk(s * 3.2, 424, 0.45); }
    mk(g, B(7.4, 0.36, 0.36), mat(0x7a5233), [0, 4.0, 0]);
    mk(g, B(3.4, 1.1, 0.12), mat(0xa0703f), [0, 3.15, -0.1]);
    for (const s of [-1, 1]) mk(g, Cy(0.02, 0.02, 0.45, 4), mat(0x3a3f4a), [s * 1.3, 3.75, -0.1]);
    // a painted wheat sheaf and a sun on the board
    for (let k = -3; k <= 3; k++) { const a = k * 0.12; mk(g, B(0.05, 0.7, 0.03), mat(0xffd23f), [-0.7 + Math.sin(a) * 0.3, 3.15, -0.18], [0, 0, -a]); mk(g, S(0.06, 6, 5), mat(0xffd23f), [-0.7 + Math.sin(a) * 0.65, 3.5, -0.18], null, [1, 2.2, 0.5]); }
    mk(g, new THREE.CircleGeometry(0.32, 18), mat(0xff9f2e), [0.75, 3.18, -0.17], [0, Math.PI, 0]).castShadow = false;
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; mk(g, B(0.05, 0.16, 0.02), mat(0xff9f2e), [0.75 + Math.cos(a) * 0.45, 3.18 + Math.sin(a) * 0.45, -0.17], [0, 0, a - Math.PI / 2]); }
    for (const s of [-1, 1]) { mk(g, Cy(0.05, 0.06, 0.4, 6), mat(0x3a3f4a), [s * 2.4, 3.7, -0.25]); mk(g, S(0.16, 10, 8), mat(0xfff2c0, { emissive: 0xffd88a, emissiveIntensity: 0.5 }), [s * 2.4, 3.45, -0.25]); }
    // hedges along the front of the farm
    const hedge = mat(0x3f8f3f, { roughness: 0.95 });
    for (const s of [-1, 1]) for (let x = 4.2; x < 46; x += 2.4) { mk(stat, B(2.45, 1.0, 1.0), hedge, [s * (x + 1.2), 0.5, 424.6]); mk(stat, S(0.7, 8, 6), hedge, [s * (x + 1.2), 1.0, 424.6], null, [1.6, 0.55, 0.9]); }
    for (let x = -46; x <= 46; x += 1.2) if (Math.abs(x) > 3.8) bk(x, 424.6, 0.6);
    // a farm cart and a mailbox by the gate, gravel lamps
    for (const s of [-1, 1]) { mk(stat, Cy(0.06, 0.08, 3.0, 6), mat(0x3a3f4a), [s * 5.6, 1.5, 419.5]); mk(stat, S(0.22, 10, 8), mat(0xfff2c0, { emissive: 0xfff2c0, emissiveIntensity: 0.5 }), [s * 5.6, 3.1, 419.5]); bk(s * 5.6, 419.5, 0.25); }
  }

  // ---------- the garden: fence and tools round the player's beds ----------
  const GD = FARM.garden;
  fence(GD.x0 - 0.6, GD.z0 - 0.4, GD.x0 - 0.6, GD.z1 + 0.6, { h: 0.85, m: white, rails: 2 });
  fence(GD.x0 - 0.6, GD.z1 + 0.6, -2.4, GD.z1 + 0.6, { h: 0.85, m: white, rails: 2, gaps: [[-12, GD.z1 + 0.6, 1.4]] });
  fence(GD.x0 - 0.6, GD.z0 - 0.4, -2.4, GD.z0 - 0.4, { h: 0.85, m: white, rails: 2, gaps: [[-3.4, GD.z0 - 0.4, 1.6]] });
  for (let x = GD.x0 - 0.6; x <= -2.4; x += 1.1) { if (Math.abs(x + 3.4) > 1.6) bk(x, GD.z0 - 0.4, 0.4); if (Math.abs(x + 12) > 1.4) bk(x, GD.z1 + 0.6, 0.4); }
  for (let z = GD.z0; z <= GD.z1; z += 1.1) bk(GD.x0 - 0.6, z, 0.4);
  {
    // water barrel and a little tool shed in the garden's north-west corner
    const bx = -20.2, bz = 441.2;
    mk(stat, Cy(0.42, 0.38, 0.95, 14), mat(0x6e4524), [bx, 0.48, bz]);
    for (const y of [0.2, 0.75]) mk(stat, Cy(0.44, 0.44, 0.06, 14), mat(0x3a3f4a), [bx, y, bz]);
    mk(stat, Cy(0.4, 0.4, 0.02, 14), mat(0x4f9fd0, { roughness: 0.1 }), [bx, 0.95, bz]);
    bk(bx, bz, 0.5);
  }

  // ---------- vegetable rows: earth ridges with cabbage, carrots and lettuce ----------
  const ridgeMat = mat(0x5e3c22, { roughness: 1 }), ridgeG = new THREE.CylinderGeometry(0.34, 0.34, 12.4, 8, 1); ridgeG.rotateX(Math.PI / 2);
  const rowsX = []; for (let x = -43.6; x <= -23.6; x += 1.25) rowsX.push(x);
  for (const x of rowsX) mk(stat, ridgeG, ridgeMat, [x, 0.02, 433.5], null, [1, 0.42, 1]).castShadow = false;
  const cabbageSpots = [], carrotTops = [], lettuce = [];
  rowsX.forEach((x, k) => { for (let z = 428.2; z <= 438.8; z += 0.82) { const j = (R() - 0.5) * 0.08; if (k < 7) cabbageSpots.push([x + j, z + j, 0.8 + R() * 0.35, R() * 6.28, 0.1]); else if (k < 12) carrotTops.push([x + j, z, 0.85 + R() * 0.3, R() * 6.28, 0.12]); else lettuce.push([x + j, z, 0.85 + R() * 0.3, R() * 6.28, 0.1]); } });
  {
    // stand-in cabbages until the Meshy cabbage is ready
    const cg = partsGeo(THREE, [[new THREE.SphereGeometry(0.2, 8, 6).scale(1, 0.85, 1).translate(0, 0.15, 0), 0x9fd36a],
      ...[0, 1, 2, 3, 4].map(k => [new THREE.SphereGeometry(0.16, 6, 4).scale(1.2, 0.35, 0.8).translate(0.2, 0.06, 0).rotateY(k * 1.26), 0x4f9a3f])]);
    fb.cabbage = field(cg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), cabbageSpots);
    const leaf = new THREE.ConeGeometry(0.035, 0.42, 4); leaf.translate(0, 0.21, 0);
    const tg = partsGeo(THREE, [...[0, 1, 2, 3, 4, 5].map(k => [leaf.clone().rotateZ(0.25 + (k % 2) * 0.15).rotateY(k * 1.05), k % 2 ? 0x4e9a38 : 0x65b246]), [new THREE.ConeGeometry(0.05, 0.08, 6).rotateX(Math.PI).translate(0, 0.02, 0), 0xf07a22]]);
    field(tg, windMat(), carrotTops);
    const lg = partsGeo(THREE, [...[0, 1, 2, 3, 4, 5, 6].map(k => [new THREE.SphereGeometry(0.12, 6, 4).scale(1.3, 0.45, 0.9).translate(0.1, 0.08 + (k % 2) * 0.03, 0).rotateY(k * 0.9), k < 4 ? 0x8fd34f : 0xb6e46a])]);
    field(lg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), lettuce);
  }

  // ---------- greenhouse: white arches, glass, tables of seedlings and tomatoes inside ----------
  {
    const gx = -33.8, gz = 449.3, hw = 4.2, hl = 5.4, rise = 0.78;
    const g = G(stat, [gx, 0, gz]);
    const frame = mat(0xf4f6f8, { metalness: 0.3, roughness: 0.35 });
    mk(g, B(hw * 2 + 0.3, 0.3, hl * 2 + 0.3), mat(0xcfc6b5), [0, 0.15, 0]);
    for (let k = 0; k <= 6; k++) { const z = -hl + k * (hl * 2 / 6); const a = new THREE.TorusGeometry(hw, 0.06, 6, 20, Math.PI); mk(g, a, frame, [0, 0.3, z], null, [1, rise, 1]); }
    for (const s of [-1, 1]) mk(g, B(0.1, 0.1, hl * 2), frame, [s * hw, 0.35, 0]);
    mk(g, B(0.1, 0.1, hl * 2), frame, [0, 0.3 + hw * rise, 0]);
    const glass = new THREE.MeshStandardMaterial({ color: 0xe6f6ff, roughness: 0.05, metalness: 0.15, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false });
    const gc = new THREE.CylinderGeometry(hw, hw, hl * 2, 24, 1, true, -Math.PI / 2, Math.PI); gc.rotateX(-Math.PI / 2);
    const gm = mk(g, gc, glass, [0, 0.3, 0], null, [1, rise, 1]); gm.castShadow = false;
    for (const s of [-1, 1]) { const e = mk(g, new THREE.CircleGeometry(hw, 24, 0, Math.PI), glass, [0, 0.3, s * hl], null, [1, rise, 1]); e.castShadow = false; }
    // a door frame on the side facing the track
    mk(g, B(0.08, 2.2, 0.08), frame, [hw - 0.4, 1.4, -hl - 0.02]);
    for (const s of [-1, 1]) {
      mk(g, B(1.1, 0.08, hl * 2 - 1.6), mat(0x9a6a3e), [s * 2.0, 0.95, 0]);
      for (const sx of [-0.45, 0.45]) for (const z of [-hl + 1, 0, hl - 1]) mk(g, B(0.08, 0.65, 0.08), mat(0x7a5233), [s * 2.0 + sx, 0.62, z]);
    }
    // pots on the tables: seedlings on one, tomato plants with red fruit on the other
    const pots = [], tom = [], fruit = [];
    for (const s of [-1, 1]) for (let z = -hl + 1.2; z <= hl - 1.2; z += 0.55) for (const sx of [-0.3, 0.1, 0.4]) { const x = gx + s * 2.0 + sx, zz = gz + z; pots.push([x, zz, 1, 0, 0.99]); if (s > 0) { tom.push([x, zz, 0.9 + R() * 0.3, R() * 6, 1.08]); for (let k = 0; k < 3; k++) fruit.push([x + (R() - 0.5) * 0.2, zz + (R() - 0.5) * 0.2, 1, 0, 1.25 + R() * 0.25, [0xe0332f, 0xf2552a, 0x5fb04a][(k + (R() * 3 | 0)) % 3]]); } else tom.push([x, zz, 0.45 + R() * 0.2, R() * 6, 1.08]); }
    field(new THREE.CylinderGeometry(0.11, 0.08, 0.18, 8).translate(0, 0.09, 0), mat(0xc0643a), pots);
    field(partsGeo(THREE, [[new THREE.SphereGeometry(0.14, 6, 5).scale(1, 1.6, 1).translate(0, 0.25, 0), 0x3f8f3a], [new THREE.SphereGeometry(0.1, 6, 4).translate(0.06, 0.42, 0.03), 0x4fa044]]), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), tom);
    field(new THREE.SphereGeometry(0.045, 6, 5), mat(0xffffff, { roughness: 0.4 }), fruit);
    bkRect(gx - hw - 0.2, gz - hl - 0.2, gx + hw + 0.2, gz + hl + 0.2, 0.55, 1.0);
  }

  // ---------- pumpkin patch: vines and leaves, pumpkins of all sizes ----------
  const pumpkinSpots = [];
  {
    const leaves = [];
    for (let x = -27.6; x <= -23.2; x += 0.62) for (let z = 444.2; z <= 455; z += 0.62) {
      if (R() < 0.8) leaves.push([x + (R() - 0.5) * 0.3, z + (R() - 0.5) * 0.3, 0.8 + R() * 0.6, R() * 6.28, 0.05]);
      if (R() < 0.22) pumpkinSpots.push([x + (R() - 0.5) * 0.3, z + (R() - 0.5) * 0.3, 0.9 + R() * 0.8, R() * 6.28, 0]);
    }
    const lg = partsGeo(THREE, [[new THREE.CircleGeometry(0.24, 7).rotateX(-Math.PI / 2).rotateZ(0.25).translate(0.16, 0.16, 0), 0x3f8a36], [new THREE.CircleGeometry(0.2, 7).rotateX(-Math.PI / 2).rotateZ(-0.3).translate(-0.1, 0.1, 0.14), 0x4f9e40], [new THREE.CylinderGeometry(0.012, 0.012, 0.6, 3).rotateZ(Math.PI / 2).translate(0, 0.04, 0), 0x5c8a32]]);
    field(lg, windMat({ side: THREE.DoubleSide }), leaves);
    const pg = new THREE.SphereGeometry(0.26, 16, 10), pp = pg.attributes.position;
    for (let i = 0; i < pp.count; i++) { const x = pp.getX(i), y = pp.getY(i), z = pp.getZ(i), a = Math.atan2(z, x), k = 1 - 0.07 * (0.5 + 0.5 * Math.cos(a * 8)); pp.setXYZ(i, x * k, y * 0.72, z * k); }
    pg.translate(0, 0.17, 0);
    fb.pumpkin = field(partsGeo(THREE, [[pg, 0xe8781f], [new THREE.CylinderGeometry(0.025, 0.035, 0.12, 5).translate(0, 0.38, 0), 0x6a5a2c]]), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), pumpkinSpots, true);
  }

  // ---------- wheat: a golden field that sways, a cut strip with round bales and a tractor ----------
  {
    const parts = [];
    for (let k = 0; k < 6; k++) {
      const a = k / 6 * Math.PI * 2 + 0.3, r = 0.06 + (k % 2) * 0.05, h = 0.95 + (k % 3) * 0.12, tilt = 0.05 + (k % 2) * 0.06;
      // a stalk is one thin triangle, an ear two three-sided cones tip to tip
      const st = new THREE.BufferGeometry(); st.setAttribute('position', new THREE.Float32BufferAttribute([-0.012, 0, 0, 0.012, 0, 0, 0, h, 0], 3));
      const e1 = new THREE.ConeGeometry(0.036, 0.09, 3, 1, true).translate(0, h + 0.045, 0), e2 = new THREE.ConeGeometry(0.036, 0.05, 3, 1, true).rotateX(Math.PI).translate(0, h - 0.025, 0);
      for (const gg of [st, e1, e2]) { gg.rotateZ(tilt); gg.rotateY(a); gg.translate(Math.cos(a) * r, 0, Math.sin(a) * r); }
      parts.push([st, 0xcfa64a], [e1, k % 2 ? 0xe9c766 : 0xdcb655], [e2, k % 2 ? 0xe9c766 : 0xdcb655]);
    }
    const wg = partsGeo(THREE, parts), pts = [], sp = low ? 0.72 : 0.5;
    for (let x = 10.2; x < 43.2; x += sp) for (let z = 427.2; z < 455.2; z += sp) { if (Math.hypot(x - 26, z - 441) < 1.4) continue; pts.push([x + (R() - 0.5) * sp * 0.8, z + (R() - 0.5) * sp * 0.8, 0.85 + R() * 0.35, R() * 6.28, 0, R() < 0.5 ? 0xffffff : 0xf1e2c0]); }
    field(wg, windMat({ side: THREE.DoubleSide }), pts);
    // the cut strip: short stubble
    const stb = [];
    for (let x = 3.8; x < 9.6; x += 0.5) for (let z = 427.2; z < 455.2; z += 0.5) if (R() < 0.7) stb.push([x + (R() - 0.5) * 0.3, z + (R() - 0.5) * 0.3, 0.8 + R() * 0.4, R() * 6]);
    field(partsGeo(THREE, [0, 1, 2].map(k => [new THREE.CylinderGeometry(0.01, 0.014, 0.16, 3, 1, true).translate(0, 0.08, 0).rotateZ(0.2).rotateY(k * 2.1).translate(0.04 * Math.cos(k * 2.1), 0, 0.04 * Math.sin(k * 2.1)), 0xd7bd72])), new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), stb);
    // round bales: straw sides, spiral ends
    const bale = mat(0xe3c46a, { roughness: 0.95 }), baleEnd = mat(0xcfa94f, { roughness: 1 });
    for (const [x, z, ry] of [[5.2, 430.5, 0.2], [7.6, 433.8, 1.3], [5.6, 438.2, 0.5], [8.2, 442.6, 1.8], [5.0, 447.5, 0.9], [7.4, 452.2, 0.1], [6.2, 452.3, 0.1]]) {
      const g = G(stat, [x, 0, z], [0, ry, 0]);
      mk(g, Cy(0.72, 0.72, 1.15, 18), bale, [0, 0.72, 0], [0, 0, Math.PI / 2]);
      for (const s of [-1, 1]) { mk(g, Cy(0.7, 0.7, 0.02, 18), baleEnd, [s * 0.585, 0.72, 0], [0, 0, Math.PI / 2]); mk(g, new THREE.TorusGeometry(0.42, 0.02, 4, 18), mat(0xb8913f), [s * 0.6, 0.72, 0], [0, Math.PI / 2, 0]); mk(g, new THREE.TorusGeometry(0.2, 0.02, 4, 14), mat(0xb8913f), [s * 0.6, 0.72, 0], [0, Math.PI / 2, 0]); }
      bk(x, z, 0.85);
    }
    // the tractor, parked in the stubble with its nose to the track
    const t = G(stat, [6.6, 0, 445.2], [0, Math.PI, 0]);
    const red = mat(0xc8322c, { roughness: 0.45, metalness: 0.15 }), tyre = mat(0x23262c, { roughness: 0.9 }), rim = mat(0xf2c230, { roughness: 0.5 });
    mk(t, B(1.1, 0.75, 2.0), red, [0, 1.0, 0.2]); mk(t, B(0.95, 0.6, 1.2), red, [0, 1.0, 1.55]);
    mk(t, B(0.9, 0.08, 0.05), mat(0x9aa3ad, { metalness: 0.6, roughness: 0.3 }), [0, 0.9, 2.17]);
    for (const sx of [-1, 1]) for (let k = 0; k < 4; k++) mk(t, B(0.02, 0.05, 0.7), mat(0x3a3f4a), [sx * 0.49, 1.0 + k * 0.1 - 0.15, 1.55]);
    mk(t, Cy(0.06, 0.06, 0.9, 8), mat(0x3a3f4a), [0.3, 1.75, 1.6]);
    const cab = G(t, [0, 1.38, -0.45]);
    for (const sx of [-0.55, 0.55]) for (const sz of [-0.5, 0.55]) mk(cab, B(0.07, 1.1, 0.07), mat(0x3a3f4a), [sx, 0.55, sz]);
    mk(cab, B(1.3, 0.1, 1.25), red, [0, 1.12, 0]);
    const tg = mk(cab, B(1.08, 0.95, 1.0), new THREE.MeshStandardMaterial({ color: 0xbfe6ff, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.35 }), [0, 0.55, 0]); tg.castShadow = false;
    mk(cab, B(0.36, 0.1, 0.36), mat(0x3a3f4a), [0, 0.2, 0]);
    for (const sx of [-1, 1]) {
      mk(t, Cy(0.78, 0.78, 0.48, 20), tyre, [sx * 0.86, 0.78, -0.45], [0, 0, Math.PI / 2]); mk(t, Cy(0.42, 0.42, 0.5, 14), rim, [sx * 0.86, 0.78, -0.45], [0, 0, Math.PI / 2]);
      mk(t, Cy(0.45, 0.45, 0.3, 16), tyre, [sx * 0.68, 0.45, 1.65], [0, 0, Math.PI / 2]); mk(t, Cy(0.24, 0.24, 0.32, 12), rim, [sx * 0.68, 0.45, 1.65], [0, 0, Math.PI / 2]);
      mk(t, B(0.55, 0.08, 1.0), red, [sx * 0.86, 1.6, -0.45]);
    }
    bk(6.6, 445.2, 1.3); bk(6.6, 443.6, 1.0); bk(6.6, 446.8, 1.1);
    // keep walkers out of the standing wheat
    bkRect(10.2, 427.4, 43.2, 455.2, 0.6, 1.15);
  }
  fence(3.2, 426.4, 43.5, 426.4, { gaps: [[6.5, 426.4, 2.0]] });
  fence(43.5, 426.4, 43.5, 455.8);
  fence(-2.4, 461, -2.4, 506, { blockIt: true, gaps: [] });

  // ---------- rice paddies: water squares behind earth banks, fed by a canal ----------
  {
    const water = new THREE.MeshStandardMaterial({ color: 0x6aa6b6, roughness: 0.08, metalness: 0.35, transparent: true, opacity: 0.82 });
    water.userData.occ = true;
    const bank = mat(0x7a6a46, { roughness: 1 }), bankTop = mat(0x7ea84c, { roughness: 1 });
    const X = [-44.6, -31.6, -18.6, -5.6], Zs = [461.6, 476.4, 491.2, 506];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      const x0 = X[i], x1 = X[i + 1], z0 = Zs[j], z1 = Zs[j + 1], cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
      const wm = mk(stat, B(w - 0.6, 0.02, d - 0.6), water, [cx, 0.1, cz]); wm.castShadow = false; wm.receiveShadow = true;
    }
    for (const x of X) { mk(stat, B(0.7, 0.3, Zs[3] - Zs[0] + 0.7), bank, [x, 0.13, (Zs[0] + Zs[3]) / 2]).castShadow = false; mk(stat, B(0.5, 0.04, Zs[3] - Zs[0] + 0.6), bankTop, [x, 0.3, (Zs[0] + Zs[3]) / 2]).castShadow = false; }
    for (const z of Zs) { mk(stat, B(X[3] - X[0] + 0.7, 0.3, 0.7), bank, [(X[0] + X[3]) / 2, 0.13, z]).castShadow = false; mk(stat, B(X[3] - X[0] + 0.6, 0.04, 0.5), bankTop, [(X[0] + X[3]) / 2, 0.3, z]).castShadow = false; }
    // rice tufts in neat rows; the far paddies are younger (greener, shorter)
    const blades = []; for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2, b = new THREE.BufferGeometry(); const h = 0.5 + (k % 3) * 0.08, l = 0.16;
      b.setAttribute('position', new THREE.Float32BufferAttribute([-0.018, 0, 0, 0.018, 0, 0, l * 0.6, h, 0.0], 3)); b.rotateY(a); blades.push([b, k % 2 ? 0x6cbf3f : 0x8fd44a]); }
    const rg = partsGeo(THREE, blades), pts = [], spc = low ? 0.62 : 0.46;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) for (let x = X[i] + 0.7; x < X[i + 1] - 0.5; x += spc) for (let z = Zs[j] + 0.7; z < Zs[j + 1] - 0.5; z += spc) {
      const ripe = (i + j) % 3 === 0; pts.push([x + (R() - 0.5) * 0.06, z + (R() - 0.5) * 0.06, (0.8 + R() * 0.3) * (j === 2 ? 0.75 : 1), R() * 6.28, 0.06, ripe ? 0xffe6a0 : 0xffffff]);
    }
    field(rg, windMat({ side: THREE.DoubleSide }), pts);
    // the canal along the track, stone edged, with little sluice boards into the paddies
    const cw = new THREE.MeshStandardMaterial({ color: 0x5f9fb6, roughness: 0.06, metalness: 0.35 }); cw.userData.occ = true;
    mk(stat, B(1.1, 0.02, 45), cw, [-3.6, 0.06, 483.5]).castShadow = false;
    for (const s of [-1, 1]) mk(stat, B(0.28, 0.32, 45), mat(0xa8a39a, { roughness: 0.9 }), [-3.6 + s * 0.68, 0.14, 483.5]).castShadow = false;
    for (const z of [468.5, 483.5, 498.5]) { mk(stat, B(0.5, 0.5, 0.12), mat(0x7a5233), [-4.6, 0.3, z]); mk(stat, Cy(0.03, 0.03, 0.6, 5), mat(0x3a3f4a), [-4.6, 0.7, z]); }
    bkRect(-45.2, 460.9, -4.2, 506.6, 0.6, 1.15);
    // a scarecrow and a field hut on stilts over the paddies
    const hut = G(stat, [-18.6, 0, 491.2]);
    for (const sx of [-0.9, 0.9]) for (const sz of [-0.9, 0.9]) mk(hut, Cy(0.08, 0.1, 1.6, 6), mat(0x7a5233), [sx, 0.8, sz]);
    mk(hut, B(2.2, 0.12, 2.2), mat(0xa0703f), [0, 1.6, 0]);
    mk(hut, Co(1.9, 1.3, 4), mat(0xd8b765, { roughness: 1 }), [0, 2.85, 0], [0, Math.PI / 4, 0]);
    for (const sx of [-0.9, 0.9]) mk(hut, Cy(0.05, 0.06, 1.0, 5), mat(0x7a5233), [sx, 2.1, 0.9]);
  }

  // ---------- the farmyard: barn, silos, farmhouse, well, a dog ----------
  {
    // stand-in barn and farmhouse until the Meshy models are ready
    const barn = fb.barn = G(dyn, [15.2, 0, 476.5], [0, -Math.PI / 2, 0]);
    mk(barn, B(7.0, 4.4, 6.0), 0xb8382f, [0, 2.2, 0]);
    const roof = new THREE.CylinderGeometry(3.7, 3.7, 6.6, 3, 1); roof.rotateZ(Math.PI / 2); roof.rotateX(Math.PI / 6);
    mk(barn, roof, 0x6a3328, [0, 5.25, 0], [0, Math.PI / 2, 0], [1, 0.62, 1.12]);
    mk(barn, B(2.6, 3.0, 0.1), 0xf4e4c6, [0, 1.5, 3.02]); mk(barn, B(2.3, 2.7, 0.12), 0x8e3029, [0, 1.4, 3.05]);
    bkRect(11.8, 472.4, 18.6, 480.6, 0.8, 1.1);
    const house = fb.farmhouse = G(dyn, [9.6, 0, 466.5], [0, -Math.PI / 2, 0]);
    mk(house, B(5.0, 3.0, 4.0), 0xf2e2c4, [0, 1.5, 0]);
    mk(house, Co(3.9, 2.0, 4), 0x9a4a32, [0, 4.0, 0], [0, Math.PI / 4, 0], [1, 1, 0.85]);
    mk(house, B(1.0, 1.8, 0.1), 0x7a5233, [0, 0.9, 2.02]);
    bkRect(7.6, 463.8, 11.8, 469.2, 0.8, 1.1);
    // two silos with banded steel and domed tops
    const steel = mat(0xc9d0d8, { metalness: 0.55, roughness: 0.35 }), band = mat(0x9aa3ad, { metalness: 0.6, roughness: 0.3 });
    for (const [x, z, h, r] of [[21.8, 472.2, 8.5, 1.55], [22.2, 477.8, 10.5, 1.8]]) {
      mk(stat, Cy(r, r, h, 24), steel, [x, h / 2, z]);
      for (let y = 1; y < h; y += 1.1) mk(stat, new THREE.TorusGeometry(r + 0.02, 0.04, 4, 24), band, [x, y, z], [Math.PI / 2, 0, 0]).castShadow = false;
      mk(stat, new THREE.SphereGeometry(r, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), steel, [x, h, z], null, [1, 0.6, 1]);
      mk(stat, Co(0.3, 0.4, 8), band, [x, h + r * 0.6 + 0.15, z]);
      for (let y = 0.5; y < h; y += 0.4) mk(stat, B(0.5, 0.04, 0.04), mat(0x3a3f4a), [x - r - 0.08, y, z]);
      for (const s of [-1, 1]) mk(stat, B(0.04, h, 0.04), mat(0x3a3f4a), [x - r - 0.08, h / 2, z + s * 0.25]);
      bk(x, z, r + 0.2);
    }
    // a feed trough, a stack of square bales and a cart by the barn
    for (let i = 0; i < 6; i++) mk(stat, B(1.1, 0.5, 0.55), mat(0xe3c46a, { roughness: 1 }), [10.6 + (i % 3) * 1.12, 0.25 + Math.floor(i / 3) * 0.5, 483.2]);
    bk(11.7, 483.2, 1.8);
    const cart = G(stat, [6.5, 0, 482.6], [0, 0.5, 0]);
    mk(cart, B(1.4, 0.4, 2.0), mat(0xa0703f), [0, 0.8, 0]);
    for (const s of [-1, 1]) mk(cart, Cy(0.5, 0.5, 0.1, 14), mat(0x6e4524), [s * 0.78, 0.5, 0], [0, 0, Math.PI / 2]);
    mk(cart, B(0.08, 0.08, 1.6), mat(0x7a5233), [0, 0.6, -1.6]);
    for (let k = 0; k < 4; k++) mk(cart, S(0.18, 8, 6), mat(0xe8781f), [(k % 2 - 0.5) * 0.5, 1.15, (k - 1.5) * 0.4]);
    bk(6.5, 482.6, 1.2);
    // gravel yard edge and a vegetable stand by the cross track
    const st = G(stat, [6.0, 0, 461.6]);
    mk(st, B(2.4, 0.9, 0.9), mat(0xa0703f), [0, 0.45, 0]);
    for (const sx of [-1.1, 1.1]) mk(st, B(0.08, 2.2, 0.08), mat(0x7a5233), [sx, 1.1, 0.3]);
    for (let k = 0; k < 6; k++) mk(st, B(0.4, 0.08, 0.4), mat(0xc8322c), [-1.0 + k * 0.4, 2.25, 0.35], [0.35, 0, 0]);
    for (let k = 0; k < 6; k++) mk(st, S(0.12, 8, 6), mat([0xe8781f, 0x9fd36a, 0xe0332f][k % 3]), [-0.9 + k * 0.36, 0.98, 0]);
    bk(6.0, 461.6, 1.3);
  }

  // ---------- animals: a sheep and calf paddock, a chicken run ----------
  fence(27.6, 462.6, 43.5, 462.6, { blockIt: true }); fence(43.5, 462.6, 43.5, 485.6, { blockIt: true }); fence(27.6, 485.6, 43.5, 485.6, { blockIt: true });
  fence(27.6, 462.6, 27.6, 485.6, { blockIt: true, gaps: [[27.6, 474, 1.0]] });
  fence(27.6, 487.6, 43.5, 487.6, { h: 0.7, blockIt: true }); fence(43.5, 487.6, 43.5, 500.6, { h: 0.7, blockIt: true }); fence(27.6, 500.6, 43.5, 500.6, { h: 0.7, blockIt: true }); fence(27.6, 487.6, 27.6, 500.6, { h: 0.7, blockIt: true });
  {
    // a water trough and a hay rack in the paddock
    mk(stat, B(2.2, 0.5, 0.7), mat(0x9aa3ad, { metalness: 0.4, roughness: 0.4 }), [30.5, 0.25, 470]); mk(stat, B(2.0, 0.04, 0.5), mat(0x6aa6b6, { roughness: 0.05 }), [30.5, 0.48, 470]);
    mk(stat, B(1.6, 1.0, 0.8), mat(0x7a5233), [41, 0.9, 480]); mk(stat, B(1.4, 0.4, 0.6), mat(0xe3c46a), [41, 1.5, 480]);
    for (const sx of [-0.7, 0.7]) mk(stat, B(0.1, 1.4, 0.1), mat(0x7a5233), [41 + sx, 0.7, 480]);
  }
  // stand-in coop
  { const g = fb.coop = G(dyn, [40.2, 0, 494.2], [0, -Math.PI / 2, 0]); mk(g, B(2.4, 1.6, 1.8), 0xc8a26a, [0, 1.2, 0]); mk(g, Co(1.9, 0.9, 4), 0x9a4a32, [0, 2.45, 0], [0, Math.PI / 4, 0]); for (const sx of [-1, 1]) for (const sz of [-0.8, 0.8]) mk(g, B(0.12, 0.5, 0.12), 0x7a5233, [sx * 1.1, 0.25, sz]); }

  // ---------- corn: tall stalks with leaves, tassels and cobs ----------
  {
    const parts = [[new THREE.CylinderGeometry(0.025, 0.04, 2.1, 4, 1, true).translate(0, 1.05, 0), 0x6a9a3a], [new THREE.ConeGeometry(0.06, 0.32, 4).translate(0, 2.25, 0), 0xd8c070]];
    for (let k = 0; k < 6; k++) {
      const lf = new THREE.PlaneGeometry(0.11, 0.95, 1, 2), lp = lf.attributes.position;
      for (let i = 0; i < lp.count; i++) { const y = lp.getY(i) + 0.475; lp.setXYZ(i, lp.getX(i) * (1 - y * 0.8), y * 0.85, y * y * 0.45); }
      lf.rotateY(k * 2.4); lf.translate(0, 0.45 + k * 0.26, 0); parts.push([lf, k % 2 ? 0x4f8f33 : 0x67a640]);
    }
    parts.push([new THREE.SphereGeometry(0.06, 5, 3).scale(1, 2.6, 1).rotateZ(0.35).translate(0.08, 1.15, 0), 0xa8c86a]);
    const cg = partsGeo(THREE, parts), pts = [];
    for (let x = 5.4; x < 26.2; x += low ? 1.1 : 0.85) for (let z = 489.6; z < 506.4; z += low ? 0.6 : 0.45) pts.push([x + (R() - 0.5) * 0.1, z + (R() - 0.5) * 0.12, 0.85 + R() * 0.3, R() * 6.28, 0]);
    field(cg, windMat({ side: THREE.DoubleSide }), pts);
    bkRect(4.8, 489, 26.8, 507, 0.6, 1.15);
  }

  // ---------- windmill stand-in ----------
  {
    const g = fb.windmill = G(dyn, [36.5, 0, 505.2], [0, Math.PI, 0]);
    mk(g, Cy(1.2, 1.8, 6.5, 8), 0xf2ede2, [0, 3.25, 0]); mk(g, Co(1.6, 1.6, 8), 0x9a4a32, [0, 7.3, 0]);
    const bl = fb.blades = G(g, [0, 6.2, 1.5]);
    for (let k = 0; k < 4; k++) { const a = G(bl, [0, 0, 0], [0, 0, k * Math.PI / 2]); mk(a, B(0.5, 3.0, 0.05), 0xe9dcc0, [0, 1.6, 0]); }
    bk(36.5, 505.2, 2.0);
  }

  // ---------- trees: a wood round the farm and an orchard with fruit along the far fence ----------
  const trees = [];
  const freeT = (x, z) => {
    if (Math.abs(x) < 47.5 && z > 416 && z < 551) return false;
    if (Math.abs(x) < 9 && z < 418) return false;
    if (Math.abs(x) > 110 || z < 392 || z > 600) return false;
    for (const t of trees) if (Math.hypot(t.x - x, t.z - z) < 3.6) return false;
    return true;
  };
  const want = low ? 120 : 220;
  for (let i = 0; i < want * 10 && trees.length < want; i++) { const x = (R() * 2 - 1) * 105, z = 394 + R() * 200; if (freeT(x, z)) trees.push({ x, z, s: 0.9 + R() * 0.8, ry: R() * 6.28, k: R() < 0.3 ? 1 : 0 }); }
  const trunkG = new THREE.CylinderGeometry(0.22, 0.34, 2.2, 6); trunkG.translate(0, 1.1, 0);
  const crown = partsGeo(THREE, [[0, 3.0, 0, 1.6], [0.8, 2.6, 0.3, 1.1], [-0.7, 2.7, -0.4, 1.15], [0.1, 3.9, -0.1, 1.05]].map(([x, y, z, r]) => [new THREE.IcosahedronGeometry(r, 1).translate(x, y, z), 0xffffff]));
  const treeSet = (list, cc) => {
    if (!list.length) return;
    const iT = new THREE.InstancedMesh(trunkG, mat(0x7a4c2a), list.length), iC = new THREE.InstancedMesh(crown, mat(cc, { flatShading: true, vertexColors: true }), list.length);
    list.forEach((t, i) => { m4.compose(v.set(t.x, hAt(t.x, t.z) - 0.1, t.z), q.setFromAxisAngle(up, t.ry), sc.set(t.s, t.s, t.s)); iT.setMatrixAt(i, m4); iC.setMatrixAt(i, m4); });
    for (const im of [iT, iC]) { im.castShadow = true; im.receiveShadow = true; im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); dyn.add(im); }
  };
  treeSet(trees.filter(t => !t.k), 0x3f9a4a); treeSet(trees.filter(t => t.k), 0x9fd35a);
  // the old south fence now opens on the orchard and the flower garden; a new fence closes them in
  fence(-46, 511, 46, 511, { gaps: [[0, 511, 2.6]], blockIt: true });
  for (const s of [-1, 1]) fence(s * 46.5, 425, s * 46.5, 549.5);
  fence(-46.5, 549.5, 46.5, 549.5);
  const orchard = buildOrchard(THREE, K, stat, dyn, bk, low);

  // ---------- signposts and sunflowers ----------
  const sunflowers = [];
  for (let x = 4.2; x < 43.5; x += 1.5) sunflowers.push([x, 456.1 + (R() - 0.5) * 0.2, 0.85 + R() * 0.25, Math.PI + (R() - 0.5) * 0.5]);
  for (let z = 427.4; z < 455.5; z += 1.75) sunflowers.push([2.6, z, 0.8 + R() * 0.2, -Math.PI / 2 + (R() - 0.5) * 0.4]);
  for (const p of sunflowers) bk(p[0], p[1], 0.35);

  // Meshy models: where each kind stands (x, z, size, turn)
  const SPOTS = {
    barn: [[15.2, 476.5, 1.45, -Math.PI / 2]],
    farmhouse: [[9.6, 466.5, 1.15, -Math.PI / 2]],
    windmill: [[36.5, 505.2, 1.25, Math.PI]],
    coop: [[40.2, 494.2, 1.0, -Math.PI / 2]],
    well: [[5.0, 471.5, 0.9, 0.4]],
    scarecrow: [[26, 441, 1.1, Math.PI], [-24.5, 449.5, 1.0, Math.PI * 0.8], [15.5, 497.8, 1.1, Math.PI]],
    hay: [[19.5, 483.5, 0.9, 0.3], [24.4, 467, 0.8, 1.1]],
    barrow: [[-19.6, 428.6, 1.0, 0.8], [8.2, 470.8, 1.0, -0.6]],
    wcan: [[-3.4, 441.6, 1.0, 0.3], [-19.4, 439.6, 1.0, 1.2]],
    sign: [[2.9, 456.4, 1.0, Math.PI * 0.75]],
    mailbox: [[3.0, 464, 1.0, -Math.PI / 2]],
    dog: [[7.6, 468.8, 1.0, 2.2]],
    sheep: [[31, 466, 1.1, 0.5], [34.5, 468.5, 1.0, 2.1], [38, 465.2, 1.15, -0.8], [33.2, 473.8, 1.05, 1.4], [39.4, 471.5, 1.1, 3.0], [36, 478.6, 1.0, -2.2], [31.4, 481.5, 1.1, 0.9]],
    lamb: [[32.2, 467.3, 1.0, 0.2], [37.1, 476.8, 1.0, -1.9], [34.2, 482.2, 1.0, 2.6]],
    calf: [[40.2, 483.0, 1.2, -1.2], [30.6, 476.8, 1.15, 2.5]],
    hen: [[30, 490, 1.1, 0.4], [32.4, 492.8, 1.1, 2.4], [35.2, 490.8, 1.1, -1.2], [33.6, 497.6, 1.1, 1.7], [30.6, 496.2, 1.1, -2.6]],
    chick: [[30.6, 490.6, 1.2, 0.2], [31, 491.2, 1.2, 1.8], [33.1, 493.4, 1.2, -1], [33.6, 492.6, 1.2, 2.2], [36, 491.6, 1.2, -2.5], [34.2, 498.2, 1.2, 1.1]],
    cabbage: cabbageSpots.map(p => [p[0], p[1], p[2] * 0.95, p[3]]),
    pumpkin: pumpkinSpots.map(p => [p[0], p[1], p[2] * 0.85, p[3]]),
    sunflower: sunflowers.map(p => [p[0], p[1], p[2], p[3]]),
  };
  for (const [x, z] of SPOTS.well) bk(x, z, 0.9);
  for (const [x, z] of SPOTS.hay) bk(x, z, 1.0);
  for (const [x, z] of SPOTS.coop) bk(x, z, 1.6);
  for (const [x, z] of SPOTS.barrow) bk(x, z, 0.5);
  // a stand-in sunflower row (stem, leaves, yellow head) until the Meshy sunflower is ready
  {
    const sg = partsGeo(THREE, [[new THREE.CylinderGeometry(0.03, 0.04, 1.5, 5).translate(0, 0.75, 0), 0x5f9a3a], [new THREE.CircleGeometry(0.26, 12).translate(0, 0, 0.04).rotateX(-0.25).translate(0, 1.55, 0.04), 0xffc61a], [new THREE.CircleGeometry(0.12, 10).translate(0, 0, 0.05).rotateX(-0.25).translate(0, 1.55, 0.05), 0x6a4a2c], [new THREE.SphereGeometry(0.12, 5, 3).scale(1.4, 0.2, 0.8).translate(0.12, 0.8, 0), 0x4f8f33]]);
    fb.sunflower = field(sg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }), sunflowers);
  }

  // Swap the stand-ins for the Meshy models: one instanced mesh per model part and kind.
  // get(kind) gives the loaded prop: { userData: { norm, src: [{ geometry, material, node }] } }.
  const NO_SHADOW = ['cabbage', 'sunflower', 'pumpkin', 'chick', 'hen', 'mailbox', 'wcan', 'lamb'];
  const useModels = get => {
    for (const [kind, list] of Object.entries(SPOTS)) {
      const out = get(kind); if (!out || !out.userData.src || !list.length || out.userData.farm) continue;
      const norm = out.userData.norm;
      for (const s of out.userData.src) {
        const im = new THREE.InstancedMesh(s.geometry, s.material, list.length);
        list.forEach(([x, z, k, ry], i) => { m4.compose(v.set(x, 0, z), q.setFromAxisAngle(up, ry), sc.set(k, k, k)); im.setMatrixAt(i, m4.multiply(norm).multiply(s.node)); });
        im.castShadow = !NO_SHADOW.includes(kind); im.receiveShadow = true; im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere();
        dyn.add(im);
      }
      const f = fb[kind]; if (f) for (const o of Array.isArray(f) ? f : [f]) o.visible = false;
    }
  };
  const step = (dt, t) => { wind.uFarmT.value = t; if (fb.blades && fb.windmill.visible) fb.blades.rotation.z -= dt * 0.6; orchard.step(dt, t); };

  return { group, stat, dyn, block, useModels, step, orchard, kinds: Object.keys(SPOTS) };
}

// Walking on the farm (and short trips in the home garden): a grid over the map (half-metre cells) with the blockers and the beds marked,
// A* from cell to cell, then the path pulled straight wherever the way is clear.
export function makeNav(block, bounds, beds = [], wet = null) {
  const C = 0.5, x0 = bounds.minX, z0 = bounds.minZ, W = Math.ceil((bounds.maxX - x0) / C) + 1, H = Math.ceil((bounds.maxZ - z0) / C) + 1;
  const wall = new Uint8Array(W * H);
  for (const o of block) { const rr = o.r + 0.42, i0 = Math.max(0, Math.floor((o.x - rr - x0) / C)), i1 = Math.min(W - 1, Math.ceil((o.x + rr - x0) / C)), j0 = Math.max(0, Math.floor((o.z - rr - z0) / C)), j1 = Math.min(H - 1, Math.ceil((o.z + rr - z0) / C));
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const dx = x0 + i * C - o.x, dz = z0 + j * C - o.z; if (dx * dx + dz * dz < rr * rr) wall[j * W + i] = 1; } }
  for (const b of beds) { const i0 = Math.max(0, Math.floor((b.x - b.hw - 0.35 - x0) / C)), i1 = Math.min(W - 1, Math.ceil((b.x + b.hw + 0.35 - x0) / C)), j0 = Math.max(0, Math.floor((b.z - b.hd - 0.35 - z0) / C)), j1 = Math.min(H - 1, Math.ceil((b.z + b.hd + 0.35 - z0) / C));
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) wall[j * W + i] = 1; }
  // water or anything else the caller marks as closed
  if (wet) for (let i = 0; i < W; i++) for (let j = 0; j < H; j++) if (wet(x0 + i * C, z0 + j * C)) wall[j * W + i] = 1;
  const cell = (x, z) => [Math.max(0, Math.min(W - 1, Math.round((x - x0) / C))), Math.max(0, Math.min(H - 1, Math.round((z - z0) / C)))];
  const free = (x, z) => { const [i, j] = cell(x, z); return !wall[j * W + i]; };
  // the nearest open cell to a point (for taps on a fence, a field or a building)
  const nearestFree = (i, j) => { if (!wall[j * W + i]) return [i, j]; for (let r = 1; r < 40; r++) { let best = null, bd = 1e9; for (let a = -r; a <= r; a++) for (const [ii, jj] of [[i + a, j - r], [i + a, j + r], [i - r, j + a], [i + r, j + a]]) { if (ii < 0 || jj < 0 || ii >= W || jj >= H || wall[jj * W + ii]) continue; const d = (ii - i) ** 2 + (jj - j) ** 2; if (d < bd) { bd = d; best = [ii, jj]; } } if (best) return best; } return [i, j]; };
  const clear = (ax, az, bx, bz) => { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.2); for (let k = 1; k < n; k++) { const t = k / n; if (!free(ax + (bx - ax) * t, az + (bz - az) * t)) return false; } return true; };
  const g = new Float32Array(W * H), from = new Int32Array(W * H), seen = new Uint32Array(W * H); let stamp = 0;
  const path = (sx, sz, tx, tz) => {
    stamp++;
    let [si, sj] = cell(sx, sz); [si, sj] = nearestFree(si, sj);
    let [ti, tj] = cell(tx, tz); const tBlocked = !!wall[tj * W + ti]; [ti, tj] = nearestFree(ti, tj);
    const goal = tj * W + ti, start = sj * W + si;
    // binary heap of [f, index]
    const hf = [], hi = [];
    const push = (f, i) => { hf.push(f); hi.push(i); let k = hf.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (hf[p] <= hf[k]) break; [hf[p], hf[k]] = [hf[k], hf[p]]; [hi[p], hi[k]] = [hi[k], hi[p]]; k = p; } };
    const pop = () => { const top = hi[0], lf = hf.pop(), li = hi.pop(); if (hf.length) { hf[0] = lf; hi[0] = li; let k = 0; for (;;) { const l = k * 2 + 1, r = l + 1; let m = k; if (l < hf.length && hf[l] < hf[m]) m = l; if (r < hf.length && hf[r] < hf[m]) m = r; if (m === k) break; [hf[m], hf[k]] = [hf[k], hf[m]]; [hi[m], hi[k]] = [hi[k], hi[m]]; k = m; } } return top; };
    const hh = i => { const dx = Math.abs(i % W - ti), dz = Math.abs(((i / W) | 0) - tj); return Math.max(dx, dz) + 0.414 * Math.min(dx, dz); };
    g[start] = 0; from[start] = -1; seen[start] = stamp; push(hh(start), start);
    const closed = new Set(); let found = start === goal;
    while (hf.length && !found) {
      const cur = pop(); if (closed.has(cur)) continue; closed.add(cur);
      if (cur === goal) { found = true; break; }
      const ci = cur % W, cj = (cur / W) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue; const ni = ci + di, nj = cj + dj; if (ni < 0 || nj < 0 || ni >= W || nj >= H) continue;
        const n = nj * W + ni; if (wall[n] || closed.has(n)) continue;
        if (di && dj && (wall[cj * W + ni] || wall[nj * W + ci])) continue;
        const ng = g[cur] + (di && dj ? 1.414 : 1);
        if (seen[n] !== stamp || ng < g[n]) { seen[n] = stamp; g[n] = ng; from[n] = cur; push(ng + hh(n), n); }
      }
    }
    if (!found) return null;
    const cells = []; for (let k = goal; k !== -1; k = from[k]) { cells.push([x0 + (k % W) * C, z0 + ((k / W) | 0) * C]); if (k === start) break; }
    cells.reverse();
    // the exact spot at the end when it is open
    const end = tBlocked ? cells[cells.length - 1] : [tx, tz];
    cells[cells.length - 1] = end;
    const out = []; let a = [sx, sz], k = 0;
    while (k < cells.length - 1) { let far = k + 1; for (let m = cells.length - 1; m > k + 1; m--) if (clear(a[0], a[1], cells[m][0], cells[m][1])) { far = m; break; } out.push(cells[far]); a = cells[far]; k = far; }
    if (!out.length) out.push(end);
    return out;
  };
  return { path, free };
}
