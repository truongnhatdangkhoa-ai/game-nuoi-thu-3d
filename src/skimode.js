// The ski mode: a valley of its own with the long run of skicourse.js, drawn in its own scene. While she skis the big
// world is neither updated nor drawn (stage.js asks this.frame() and draws this.scene), so the long run costs no more
// than the islands. It is a ride of the snow island (rides.js): walk through the blue gate by the plaza and press
// "Màn trượt tuyết"; the ✕, or "Về đảo tuyết" on the results, brings her back to the gate.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { L, FINISH, HALF, WALL, SIDE, JUMPS, GATES, STARS, ROCKS, groundAt, placeAt, SkiRun, rng } from './skicourse.js';
import { SX, SZ, SK, snowY, makeBoard, makeSled } from './snowisle.js';
import { kit } from './pets.js';
import { fuseGroup } from './util3d.js';

const PI = Math.PI;
const SKY = 0xcfe8fb;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const _p = {}, _e = new THREE.Euler(0, 0, 0, 'YXZ'), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _c = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

// ---------- the gate on the snow island (its local coordinates), facing the plaza ----------
export const SKI_GATE = (() => {
  const lx = -17.6, lz = 6.2, face = Math.atan2(SK.plaza.x - lx, SK.plaza.z - lz);
  return { lx, lz, face, x: SX + lx + Math.sin(face) * 1.5, z: SZ + lz + Math.cos(face) * 1.5 };
})();

// a word on a coloured board, as a texture (none where there is no canvas, as in the picture tools)
function label(text, bg, fg = '#fff', w = 512, h = 128) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); if (!g) return null;
  g.fillStyle = bg; g.beginPath(); if (g.roundRect) g.roundRect(4, 4, w - 8, h - 8, 26); else g.rect(4, 4, w - 8, h - 8); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 8; g.stroke();
  g.fillStyle = fg; g.font = `900 ${Math.round(h * 0.5)}px Nunito, system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, w / 2, h / 2 + 4, w - 40);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function checker(n = 16) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = n * 16; c.height = 32; const g = c.getContext('2d'); if (!g) return null;
  for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#222' : '#fff'; g.fillRect(i * 16, j * 16, 16, 16); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; return t;
}
// a banner board, its words on both faces
function banner(text, bg, w, h) {
  const g = new THREE.Group(), t = label(text, bg);
  const front = new THREE.MeshBasicMaterial(t ? { map: t } : { color: bg });
  for (const back of [0, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), front); m.rotation.y = back * PI; m.position.z = back ? -0.02 : 0.02; g.add(m); }
  const edge = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, h + 0.1, 0.03), new THREE.MeshLambertMaterial({ color: 0xffffff })); g.add(edge);
  return g;
}
function tint(g, c) {
  g = g.index ? g.toNonIndexed() : g;
  const col = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([col.r, col.g, col.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g;
}
const at = (g, x, y, z) => { g.translate(x, y, z); return g; };

// the blue gate on the snow island that leads to the ski mode
export function buildSkiGate() {
  const K = kit(THREE), { mk, mat, Cy, B } = K, g = new THREE.Group();
  const blue = mat(0x2f86d8), white = mat(0xffffff);
  for (const s of [-1, 1]) { mk(g, Cy(0.16, 0.2, 3.4, 8), blue, [s * 1.7, 1.7, 0]); mk(g, Cy(0.3, 0.3, 0.12, 10), white, [s * 1.7, 3.45, 0]); }
  const b = banner('MÀN TRƯỢT TUYẾT', '#2f86d8', 3.9, 0.95); b.position.set(0, 3.0, 0); g.add(b);
  // two skis crossed on top
  for (const s of [-1, 1]) mk(g, B(0.16, 1.7, 0.06), mat(s > 0 ? 0xff4f8a : 0xffd23f), [0, 4.1, 0], [0, 0, s * 0.5]);
  const y = snowY(SX + SKI_GATE.lx, SZ + SKI_GATE.lz);
  g.position.set(SX + SKI_GATE.lx, y - 0.05, SZ + SKI_GATE.lz); g.rotation.y = SKI_GATE.face;
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}

// ================= the mode =================
export class SkiMode {
  constructor(stage) {
    this.st = stage; this.run = new SkiRun(); this.scene = null; this.jumpQ = false; this.count = 0; this.resT = null; this.shown = false;
    this.gate = buildSkiGate(); if (stage.scene) stage.scene.add(this.gate);
  }
  rides() { return [{ id: 'skimode', name: 'màn trượt tuyết', label: 'Màn trượt tuyết', entry: [SKI_GATE.x, SKI_GATE.z], r: 2.6, face: SKI_GATE.face, hit: [this.gate] }]; }

  // ---------- building the valley (the first time only) ----------
  build() {
    const low = !!this.st.low;
    const scene = this.scene = new THREE.Scene(); scene.name = 'skiMode';
    scene.background = new THREE.Color(SKY); scene.fog = new THREE.Fog(SKY, 55, low ? 170 : 240);
    scene.add(new THREE.HemisphereLight(0xeef7ff, 0x9db4cc, 1.35));
    const sun = this.sun = new THREE.DirectionalLight(0xfff4e2, 1.65);
    if (!low) { sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 70 }); sun.shadow.bias = -0.0006; }
    scene.add(sun, sun.target);
    this.buildGround(low); this.buildNets(low); this.buildTrees(low); this.buildHills();
    this.buildGates(); this.buildStars(); this.buildRocks(); this.buildJumps(); this.buildArches(); this.buildSnowfall(low);
    const K = kit(THREE);
    this.boardM = fuseGroup(makeBoard(K)); this.sled = fuseGroup(makeSled(K));
    for (const o of [this.boardM, this.sled]) o.traverse(m => { if (m.isMesh) m.castShadow = true; });
    scene.add(this.boardM, this.sled);
    this.hud = new SkiHud(this);
  }
  buildGround(low) {
    const ds = low ? 2 : 1, CH = 150, inner = low ? 1.5 : 1;
    const us = [];
    for (const u of [-SIDE, -40, -34, -28, -23, -19, -16.5]) us.push(u);
    for (let u = -WALL - 1; u <= WALL + 1 + 1e-6; u += inner) us.push(+u.toFixed(2));
    for (const u of [16.5, 19, 23, 28, 34, 40, SIDE]) us.push(u);
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const nz = rng(5);
    this.ground = [];
    for (let c0 = -24; c0 < L; c0 += CH) {
      const s0 = c0, s1 = Math.min(L, c0 + CH), rows = [];
      for (let s = s0; s < s1 + 1e-6; s += ds) rows.push(s);
      if (rows[rows.length - 1] < s1) rows.push(s1);
      const nu = us.length, pos = new Float32Array(rows.length * nu * 3), col = new Float32Array(rows.length * nu * 3);
      rows.forEach((s, i) => us.forEach((u, j) => {
        placeAt(s, u, _p); const y = groundAt(s, u), k = (i * nu + j) * 3, au = Math.abs(u);
        pos[k] = _p.x; pos[k + 1] = y; pos[k + 2] = _p.z;
        let r = 0.97, g = 0.985, b = 1.0;
        if (au <= HALF) { const cord = (Math.round(s / ds) % 2) ? 0.985 : 1; r *= cord; g *= cord; }
        else if (au <= WALL + 1) { r = 0.9; g = 0.94; b = 0.99; }
        else { const n = 0.95 + nz() * 0.05; r = 0.9 * n; g = 0.94 * n; b = 0.995; }
        if (JUMPS.some(jp => s >= jp.s0 - 0.5 && s <= jp.s0 + jp.len + 0.5 && au < jp.w)) { r = 0.84; g = 0.92; b = 1.0; }
        col[k] = r; col[k + 1] = g; col[k + 2] = b;
      }));
      const idx = [];
      for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < nu - 1; j++) {
        const a = i * nu + j, b = a + nu, c = a + 1, d = b + 1;
        idx.push(a, c, b, c, d, b);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      geo.setIndex(idx); geo.computeVertexNormals(); geo.computeBoundingSphere();
      const m = new THREE.Mesh(geo, mat); m.receiveShadow = !low; m.matrixAutoUpdate = false; this.scene.add(m); this.ground.push(m);
    }
    // the start and finish lines on the snow
    const line = (s, map, color) => {
      const w = HALF * 2, pts = [], n = 12;
      for (let k = 0; k <= n; k++) { const u = -HALF + (k / n) * w; for (const ds2 of [-0.6, 0.6]) { placeAt(s + ds2, u, _p); pts.push(_p.x, groundAt(s + ds2, u) + 0.03, _p.z); } }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      const uv = []; for (let k = 0; k <= n; k++) uv.push(k / n, 0, k / n, 1); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      const id = []; for (let k = 0; k < n; k++) { const a = k * 2; id.push(a, a + 2, a + 1, a + 2, a + 3, a + 1); } geo.setIndex(id); geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial(map ? { map } : { color })); m.receiveShadow = !low; this.scene.add(m);
    };
    line(8, null, 0x3d8fd6); line(FINISH, checker(), 0xe8484f);
  }
  buildNets(low) {
    const mat = new THREE.MeshLambertMaterial({ color: 0xff7a30, side: THREE.DoubleSide });
    for (const side of [-1, 1]) {
      const u = side * (WALL + 0.35), pts = [], id = [];
      let n = 0;
      for (let s = 2; s <= L; s += 2) { placeAt(s, u, _p); const y = groundAt(s, u); pts.push(_p.x, y + 0.12, _p.z, _p.x, y + 0.95, _p.z); n++; }
      for (let k = 0; k < n - 1; k++) { const a = k * 2; id.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); geo.setIndex(id); geo.computeVertexNormals();
      this.scene.add(new THREE.Mesh(geo, mat));
    }
    // the posts holding the nets up
    const step = low ? 16 : 8, cnt = Math.floor((L - 2) / step) * 2;
    const posts = new THREE.InstancedMesh(at(new THREE.CylinderGeometry(0.06, 0.07, 1.25, 5), 0, 0.62, 0), new THREE.MeshLambertMaterial({ color: 0x4b5566 }), cnt);
    let k = 0;
    for (let s = 2 + step; s <= L && k < cnt; s += step) for (const side of [-1, 1]) { const u = side * (WALL + 0.35); placeAt(s, u, _p); _m.makeTranslation(_p.x, groundAt(s, u), _p.z); posts.setMatrixAt(k++, _m); }
    posts.count = k; posts.computeBoundingSphere(); this.scene.add(posts);
  }
  buildTrees(low) {
    const geo = mergeGeometries([
      tint(at(new THREE.CylinderGeometry(0.22, 0.3, 1.2, 6), 0, 0.6, 0), 0x7a5232),
      tint(at(new THREE.ConeGeometry(1.7, 3.0, 8), 0, 2.6, 0), 0x2f7d4f),
      tint(at(new THREE.ConeGeometry(1.25, 2.4, 8), 0, 3.9, 0), 0x37905a),
      tint(at(new THREE.ConeGeometry(0.62, 1.0, 8), 0, 5.0, 0), 0xf4f8ff),
    ]);
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true }), r = rng(9), CH = 150, chunks = new Map();
    const put = (s, u, sc) => { const c = Math.floor((s + 30) / CH); if (!chunks.has(c)) chunks.set(c, []); chunks.get(c).push([s, u, sc, r() * 6.28]); };
    for (let s = -28; s < L + 20; s += low ? 6.5 : 3.4) for (const side of [-1, 1]) {
      put(s + r() * 2, side * (15.5 + Math.pow(r(), 1.5) * 29), 0.75 + r() * 0.7);
      if (!low && r() < 0.45) put(s + r() * 2, side * (24 + r() * 20), 0.9 + r() * 0.6);
    }
    for (const list of chunks.values()) {
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach(([s, u, sc, rot], i) => { placeAt(s, u, _p); _q.setFromAxisAngle(UP, rot); _m.compose(_v.set(_p.x, groundAt(s, u) - 0.1, _p.z), _q, _s.setScalar(sc)); im.setMatrixAt(i, _m); });
      im.computeBoundingSphere(); this.scene.add(im);
    }
  }
  buildHills() {
    const geo = new THREE.ConeGeometry(1, 1, 9, 3).toNonIndexed(), p = geo.attributes.position, col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) + 0.5, w = y > 0.55 ? 1 : 0.72 + y * 0.4; col.set([w * 0.93, w * 0.96, w], i * 3); }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
    const list = [], r = rng(31);
    for (let s = -40; s < L + 200; s += 140) for (const side of [-1, 1]) list.push([s + r() * 60, side * (110 + r() * 90), 70 + r() * 50, 90 + r() * 70]);
    const im = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), list.length);
    list.forEach(([s, u, rad, h], i) => { placeAt(s, u, _p); _m.compose(_v.set(_p.x, groundAt(s, 0) - 25 + h / 2, _p.z), _q.setFromAxisAngle(UP, i), _s.set(rad, h, rad)); im.setMatrixAt(i, _m); });
    im.computeBoundingSphere(); this.scene.add(im);
  }
  buildGates() {
    const n = GATES.length;
    this.poles = new THREE.InstancedMesh(at(new THREE.CylinderGeometry(0.05, 0.05, 1.85, 6), 0, 0.92, 0), new THREE.MeshLambertMaterial({ color: 0xffffff }), n * 2);
    this.flags = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.42, 0.03), new THREE.MeshLambertMaterial({ color: 0xffffff }), n);
    GATES.forEach((g, i) => {
      for (const k of [0, 1]) { const u = g.u + (k ? 1 : -1) * g.w / 2; placeAt(g.s, u, _p); _m.makeTranslation(_p.x, groundAt(g.s, u), _p.z); this.poles.setMatrixAt(i * 2 + k, _m); }
      placeAt(g.s, g.u, _p); _q.setFromAxisAngle(UP, -_p.th);
      _m.compose(_v.set(_p.x, Math.max(groundAt(g.s, g.u - g.w / 2), groundAt(g.s, g.u + g.w / 2)) + 1.6, _p.z), _q, _s.set(g.w, 1, 1)); this.flags.setMatrixAt(i, _m);
    });
    for (const im of [this.poles, this.flags]) { im.computeBoundingSphere(); im.castShadow = true; this.scene.add(im); }
    this.colorGates();
  }
  // red and blue in turn; green once she went through, grey if she missed it
  colorGates(i = null, how = null) {
    const C = new THREE.Color();
    const set = (k, c) => { C.setHex(c); this.flags.setColorAt(k, C); this.poles.setColorAt(k * 2, C); this.poles.setColorAt(k * 2 + 1, C); };
    if (i == null) GATES.forEach((g, k) => set(k, k % 2 ? 0x2f86d8 : 0xe8484f)); else set(i, how === 'pass' ? 0x4fcf6a : 0x9aa4b2);
    this.flags.instanceColor.needsUpdate = true; this.poles.instanceColor.needsUpdate = true;
  }
  buildStars() {
    const sh = new THREE.Shape();
    for (let k = 0; k < 10; k++) { const a = PI / 2 + k * PI / 5, rr = k % 2 ? 0.17 : 0.4; k ? sh.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : sh.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.1, bevelEnabled: false }); geo.translate(0, 0, -0.05);
    this.starM = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0xffd23f, emissive: 0xffa000, emissiveIntensity: 0.5, roughness: 0.35, metalness: 0.3 }), STARS.length);
    this.starM.frustumCulled = false; this.scene.add(this.starM);
    this.placeStars(0, true);
  }
  placeStars(t, all) {
    const run = this.run, m = this.starM;
    const i0 = all ? 0 : Math.max(0, run.starI - 3);
    for (let i = i0; i < STARS.length; i++) {
      const st = STARS[i]; if (!all && st.s > run.s + 120) break;
      if (run.got[i]) _s.setScalar(0); else _s.setScalar(1);
      placeAt(st.s, st.u, _p); _q.setFromAxisAngle(UP, t * 2.2 + i);
      _m.compose(_v.set(_p.x, st.y + Math.sin(t * 3 + i) * 0.08, _p.z), _q, _s); m.setMatrixAt(i, _m);
    }
    m.instanceMatrix.needsUpdate = true;
  }
  buildRocks() {
    const rockG = tint(new THREE.DodecahedronGeometry(0.85, 0), 0x8a94a3); rockG.scale(1, 0.72, 1); rockG.translate(0, 0.35, 0); rockG.computeVertexNormals();
    const manG = mergeGeometries([
      tint(at(new THREE.SphereGeometry(0.62, 12, 8), 0, 0.55, 0), 0xffffff), tint(at(new THREE.SphereGeometry(0.42, 12, 8), 0, 1.32, 0), 0xffffff),
      tint(at(new THREE.ConeGeometry(0.07, 0.36, 6).rotateX(PI / 2), 0, 1.34, 0.52), 0xff8a2a),
      tint(at(new THREE.CylinderGeometry(0.3, 0.3, 0.36, 10), 0, 1.86, 0), 0x2a2a35), tint(at(new THREE.CylinderGeometry(0.45, 0.45, 0.05, 12), 0, 1.68, 0), 0x2a2a35),
      tint(at(new THREE.SphereGeometry(0.055, 6, 4), -0.15, 1.45, 0.37), 0x2a2a35), tint(at(new THREE.SphereGeometry(0.055, 6, 4), 0.15, 1.45, 0.37), 0x2a2a35),
      tint(at(new THREE.TorusGeometry(0.42, 0.07, 6, 14).rotateX(PI / 2), 0, 1.02, 0), 0xe8484f),
    ]);
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    for (const [kind, geo] of [['rock', rockG], ['snowman', manG]]) {
      const list = ROCKS.filter(o => o.kind === kind); if (!list.length) continue;
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((o, i) => { placeAt(o.s, o.u, _p); _q.setFromAxisAngle(UP, kind === 'snowman' ? -_p.th + PI : o.rot); _m.compose(_v.set(_p.x, groundAt(o.s, o.u) - 0.05, _p.z), _q, _s.setScalar(1)); im.setMatrixAt(i, _m); });
      im.computeBoundingSphere(); im.castShadow = true; this.scene.add(im);
    }
  }
  buildJumps() {
    const lip = new THREE.MeshLambertMaterial({ color: 0xff7a30 }), cone = at(new THREE.ConeGeometry(0.2, 0.55, 8), 0, 0.27, 0);
    for (const j of JUMPS) {
      const s = j.s0 + j.len - 0.12; placeAt(s, 0, _p);
      const m = new THREE.Mesh(new THREE.BoxGeometry(j.w * 2 - 1.2, 0.06, 0.28), lip); m.position.set(_p.x, groundAt(s, 0) + 0.02, _p.z); m.rotation.y = -_p.th; this.scene.add(m);
      for (const ss of [j.s0 - 1, j.s0 + j.len]) for (const side of [-1, 1]) { const u = side * (j.w + 0.4); placeAt(ss, u, _p); const c = new THREE.Mesh(cone, lip); c.position.set(_p.x, groundAt(ss, u), _p.z); this.scene.add(c); }
    }
  }
  buildArches() {
    const post = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const arch = (s, text, bg) => {
      placeAt(s, 0, _p); const g = new THREE.Group(); g.position.set(_p.x, groundAt(s, 0), _p.z); g.rotation.y = -_p.th;
      for (const side of [-1, 1]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 6.4, 8), post); m.position.set(side * (HALF + 1.2), 3.2, 0); g.add(m); }
      const b = banner(text, bg, HALF * 2 + 2.6, 1.2); b.position.set(0, 5.9, 0); g.add(b);
      this.scene.add(g);
    };
    arch(8, 'XUẤT PHÁT', '#3d8fd6'); arch(FINISH, 'VỀ ĐÍCH', '#e8484f');
    // a little hut at the top, and flags along the start
    placeAt(-9, 7, _p); const K = kit(THREE), hut = new THREE.Group();
    K.mk(hut, K.B(4, 2.6, 3.4), K.mat(0xc98a4a), [0, 1.3, 0]); K.mk(hut, K.B(4.6, 0.5, 4.0), K.mat(0xffffff), [0, 2.85, 0]);
    K.mk(hut, K.B(1, 1.6, 0.1), K.mat(0x7a5232), [0, 0.8, 1.72]);
    hut.position.set(_p.x, groundAt(-9, 7), _p.z); hut.rotation.y = -_p.th + PI; this.scene.add(fuseGroup(hut));
  }
  buildSnowfall(low) {
    const n = low ? 220 : 450, pos = new Float32Array(n * 3), spd = new Float32Array(n), r = rng(3);
    for (let i = 0; i < n; i++) { pos[i * 3] = (r() - 0.5) * 44; pos[i * 3 + 1] = (r() - 0.3) * 20; pos[i * 3 + 2] = (r() - 0.5) * 44; spd[i] = 0.8 + r() * 0.9; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.flakes = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 0.13, transparent: true, opacity: 0.9, depthWrite: false }));
    this.flakes.frustumCulled = false; this.flakes.userData.spd = spd; this.scene.add(this.flakes);
  }

  // ---------- going in and out (rides.js) ----------
  board(on) {
    const S = this.st; if (!this.scene) this.build();
    on.pose = 'board'; on.petPose = 'sit'; on.lerp = 0.01; on.board = { lean: 0, air: false }; on.canLeave = false;
    this.on = on; this.scene.add(S.player, S.pen);
    S.skiWorld = this; S.fxScene = this.scene;
    if (typeof document !== 'undefined' && document.body) document.body.classList.add('skiing');
    this.restart();
  }
  restart() {
    const run = this.run; run.reset(); this.count = 3.4; this.resT = null; this.shown = false; this.reward = null; this.jumpQ = false;
    this.colorGates(); this.placeStars(0, true);
    // the sled's trail, laid behind her start
    this.trail = []; this.dist = 0;
    for (let s = run.s - 4; s <= run.s + 1e-6; s += 0.5) { placeAt(s, 0, _p); const gy = groundAt(s, 0); if (this.trail.length) this.dist += 0.5; this.trail.push({ s, u: 0, x: _p.x, y: gy, gy, z: _p.z, h: PI - _p.th, d: this.dist }); }
    this.camH = null; this.t = 0;
    this.hud.show(); this.hud.results(null); this.hud.tip(true);
    this.place(0);
  }
  exit() { return { x: SKI_GATE.x, z: SKI_GATE.z, face: SKI_GATE.face }; }
  left() {
    const S = this.st;
    S.scene.add(S.player, S.pen);
    for (let i = S.particles.length - 1; i >= 0; i--) { const p = S.particles[i]; if (p.s.parent === this.scene) { this.scene.remove(p.s); p.s.material.dispose(); S.particles.splice(i, 1); } }
    S.skiWorld = null; S.fxScene = null; S.playerBody.rotation.set(0, 0, 0); this.on = null;
    this.hud.hide();
    if (typeof document !== 'undefined' && document.body) document.body.classList.remove('skiing');
  }
  hint() { return null; }   // the ride button hides: the mode has its own buttons
  press() { return true; }
  quit() { if (this.st.rides.on && this.st.rides.on.r.mod === this) this.st.rides.leave(); }
  jump() { this.jumpQ = true; }

  // ---------- every frame while in the mode (stage.update calls this instead of the world) ----------
  frame(dt) {
    const S = this.st, on = S.rides && S.rides.on;
    if (!on || on.r.mod !== this) { if (S.skiWorld === this) this.left(); return; }
    on.t += dt; this.step(dt, on);
  }
  step(dt) {
    const run = this.run; this.t += dt;
    if (this.count > 0) {
      const before = Math.ceil(this.count); this.count -= dt; const now = Math.ceil(this.count);
      if (now !== before || this.t <= dt) { this.hud.count(now > 0 ? String(now) : 'Xuất phát!'); this.sound(now > 0 ? 'click' : 'level'); }
      if (this.count <= 0) { run.started = true; setTimeout(() => this.hud.count(''), 700); }
    }
    const w = this.st.walk, k = w.keys;
    const inp = { x: clamp(w.move.x + (k.has('right') ? 1 : 0) - (k.has('left') ? 1 : 0), -1, 1), y: clamp(w.move.y + (k.has('up') ? 1 : 0) - (k.has('down') ? 1 : 0), -1, 1), jump: this.jumpQ };
    this.jumpQ = false;
    if (run.started && Math.abs(inp.x) + Math.abs(inp.y) > 0.3 && this.t > 5) this.hud.tip(false);
    for (const e of run.step(dt, inp)) this.event(e);
    this.place(dt);
    this.hud.update(run);
    if (this.resT != null) { this.resT -= dt; if (this.resT <= 0) { this.resT = null; this.results(); } }
    return true;
  }
  sound(n) { if (this.st.sfx) this.st.sfx(n); }
  burst(kind, n, up = 1.1) {
    const S = this.st, p = this.st.player.position;
    for (let i = 0; i < n; i++) S.spawn(kind, new THREE.Vector3(p.x, p.y + up, p.z), new THREE.Vector3((Math.random() - 0.5) * 3, 1.5 + Math.random() * 1.5, (Math.random() - 0.5) * 3), 0.8, 0.22 + Math.random() * 0.1, true);
  }
  event(e) {
    const H = this.hud;
    if (e.type === 'gate') { this.colorGates(e.i, 'pass'); H.pop(`+${e.pts}${e.combo > 1 ? ` cổng x${e.combo}` : ''}`, 'good'); this.sound('coin'); this.burst('sparkle', 6); }
    else if (e.type === 'miss') { this.colorGates(e.i, 'miss'); H.pop('Lỡ cổng', 'bad'); }
    else if (e.type === 'star') { this.sound('pat'); this.burst('sparkle', 3, 0.9); }
    else if (e.type === 'air') H.pop(`Bay ${e.t.toFixed(1)} giây +${e.pts}`, 'good');
    else if (e.type === 'spin') { H.pop(`Xoay ${e.n * 360}° +${e.pts}`, 'big'); this.sound('level'); this.burst('star', 10); }
    else if (e.type === 'fall') { H.pop('Ngã rồi! Tiếp đất lệch quá', 'bad'); this.sound('hit'); this.burst('puff', 8, 0.3); }
    else if (e.type === 'hit') { H.pop(e.kind === 'snowman' ? 'Ối! Đụng người tuyết' : 'Ối! Đụng tảng đá', 'bad'); this.sound('hit'); this.burst('star', 6); }
    else if (e.type === 'jump') this.sound('click');
    else if (e.type === 'finish') {
      H.pop('Về đích!', 'big'); this.sound('win'); this.burst('star', 20, 1.5);
      this.reward = this.st.onSki ? this.st.onSki(e.result) : null; this.resT = 2.2;
    } else if (e.type === 'stopped' && this.resT != null) { this.resT = Math.min(this.resT, 0.4); }
  }
  results() { if (this.shown) return; this.shown = true; this.hud.results(this.run.result, this.reward); }

  // put her, the board, the sled with the pet and the camera where the run says
  place(dt) {
    const S = this.st, run = this.run, P = S.player, cam = S.camera;
    placeAt(run.s, run.u, _p); const th = _p.th, h = PI - (th + run.a), x = _p.x, z = _p.z, y = run.y;
    const fs = Math.cos(run.a), fu = Math.sin(run.a);
    const slopeA = Math.atan2(groundAt(run.s - fs * 0.4, run.u - fu * 0.4) - groundAt(run.s + fs * 0.4, run.u + fu * 0.4), 0.8);
    P.position.set(x, y + 0.07, z); P.quaternion.setFromEuler(_e.set(0, h - PI / 2 + run.spin, 0));
    S.playerBody.rotation.set(0, 0, -run.lean * 0.25);
    if (this.on) { this.on.board.lean = run.lean; this.on.board.air = run.air; }
    this.boardM.position.set(x, y + 0.01, z); this.boardM.rotation.set(run.air ? -0.15 : slopeA, h + run.spin, run.lean * 0.3, 'YXZ');
    // the pet on its sled, a little way back along her trail
    const gy = groundAt(run.s, run.u), last = this.trail[this.trail.length - 1], step = Math.hypot(x - last.x, z - last.z);
    if (step > 0.15) { this.dist += step; this.trail.push({ s: run.s, u: run.u, x, y, gy, z, h, d: this.dist }); if (this.trail.length > 240) this.trail.shift(); }
    const want = this.dist - 2.6; let p = this.trail[0];
    for (let i = this.trail.length - 1; i >= 0; i--) if (this.trail[i].d <= want) { p = this.trail[i]; break; }
    // a little to her right, so the camera behind sees them both
    const su = clamp(p.u + 0.95, -WALL + 0.6, WALL - 0.6); placeAt(p.s, su, _p);
    this.sled.position.set(_p.x, groundAt(p.s, su), _p.z); this.sled.rotation.set(0, p.h, 0, 'YXZ');
    this.sled.updateMatrixWorld(true); this.sled.userData.seat.getWorldPosition(_w);
    S.pen.position.copy(_w); S.pen.quaternion.setFromEuler(_e.set(0, p.h, 0)); if (S.petRoot) S.petRoot.rotation.y = 0;
    P.updateMatrixWorld(); S.pen.updateMatrixWorld();
    // the camera behind her and a little above, turning with the run more than with her skis
    const ch = th + run.a * 0.45, snap = this.camH == null;
    this.camH = snap ? ch : this.camH + (ch - this.camH) * Math.min(1, dt * 3);
    const fx = Math.sin(this.camH), fz = -Math.cos(this.camH), back = 7.6 + run.v * 0.07, up = 3.7 + run.v * 0.03;
    _c.set(x - fx * back, Math.max(y, gy) + up, z - fz * back);
    const cs = run.s - back * Math.cos(run.a * 0.45), cu = clamp(run.u - back * Math.sin(run.a * 0.45), -WALL - 4, WALL + 4);
    _c.y = Math.max(_c.y, groundAt(cs, cu) + 1.4);
    if (snap) { cam.position.copy(_c); this.look = new THREE.Vector3(x + fx * 6, y + 0.5, z + fz * 6); }
    else { cam.position.lerp(_c, 1 - Math.pow(0.002, dt)); this.look.lerp(_v.set(x + fx * 6, y + 0.5, z + fz * 6), 1 - Math.pow(0.0005, dt)); }
    cam.lookAt(this.look);
    this.sun.position.set(x - 10, y + 24, z + 8); this.sun.target.position.set(x, y, z); this.sun.target.updateMatrixWorld();
    // falling snow around the camera, and the stars ahead turning
    const fl = this.flakes, a = fl.geometry.attributes.position.array, sp = fl.userData.spd;
    fl.position.copy(cam.position);
    for (let i = 0; i < sp.length; i++) { a[i * 3 + 1] -= sp[i] * (dt || 0); if (a[i * 3 + 1] < -8) a[i * 3 + 1] += 20; }
    fl.geometry.attributes.position.needsUpdate = true;
    this.placeStars(this.t, false);
  }
}

// ---------- the score display over the picture ----------
const fmtT = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
const MEDAL = { gold: ['🥇', 'Huy chương vàng'], silver: ['🥈', 'Huy chương bạc'], bronze: ['🥉', 'Huy chương đồng'] };
class SkiHud {
  constructor(mode) {
    this.mode = mode; this.el = null;
    if (typeof document === 'undefined' || !document.body) return;
    const el = this.el = document.createElement('div'); el.className = 'skihud hidden'; el.id = 'skiHud';
    el.innerHTML = `<button class="sk-x" data-ski="exit">✕ Thoát</button>
<div class="sk-top"><div class="sk-box"><b id="skScore">0</b><span>điểm</span></div><div class="sk-box"><b id="skTime">0:00.0</b><span>thời gian</span></div><div class="sk-box"><b id="skSpeed">0</b><span>km/h</span></div></div>
<div class="sk-bar"><i id="skBar"></i><em id="skLeft"></em></div>
<div class="sk-combo" id="skCombo"></div>
<div class="sk-pops" id="skPops"></div>
<div class="sk-count" id="skCount"></div>
<button class="sk-jump" data-ski="jump">Nhảy</button>
<div class="sk-tip" id="skTip">Kéo cần sang trái, phải để rẽ. Kéo lên để lao nhanh, kéo xuống để phanh.<br>Bấm "Nhảy" (phím cách) để bật lên. Trên không, kéo sang một bên để xoay vòng, tiếp đất thẳng là được điểm lớn.</div>
<div class="sk-res hidden" id="skRes"></div>`;
    (document.getElementById('app') || document.body).appendChild(el);
    const doc = this.doc = document; this.$ = id => doc.getElementById(id);
    el.addEventListener('pointerdown', e => { const b = e.target.closest('[data-ski]'); if (!b) return; e.preventDefault(); e.stopPropagation(); this.act(b.dataset.ski); });
    el.addEventListener('click', e => { if (e.target.closest('[data-ski]')) e.stopPropagation(); });
    addEventListener('keydown', e => {
      if (!this.on || e.repeat) return;
      if (e.code === 'Space') { e.preventDefault(); if (this.$('skRes').classList.contains('hidden')) this.mode.jump(); else this.act('again'); }
      else if (e.code === 'Escape') this.act('exit');
    });
    this.last = {};
  }
  act(a) {
    const m = this.mode;
    if (a === 'jump') m.jump();
    else if (a === 'exit' || a === 'home') m.quit();
    else if (a === 'again') m.restart();
  }
  show() { this.on = true; if (this.el) this.el.classList.remove('hidden'); }
  hide() { this.on = false; if (this.el) this.el.classList.add('hidden'); }
  tip(on) { if (this.el) this.$('skTip').classList.toggle('gone', !on); }
  count(t) { if (this.el) { const c = this.$('skCount'); c.textContent = t; c.classList.remove('go'); void c.offsetWidth; if (t) c.classList.add('go'); } }
  set(id, v) { if (this.last[id] === v) return; this.last[id] = v; this.$(id).textContent = v; }
  update(run) {
    if (!this.el) return;
    this.set('skScore', String(run.score)); this.set('skTime', fmtT(run.time)); this.set('skSpeed', String(Math.round(run.v * 3.6)));
    const f = clamp(run.s / FINISH, 0, 1); this.$('skBar').style.width = (f * 100).toFixed(1) + '%';
    this.set('skLeft', run.done ? 'Đã về đích' : `còn ${Math.max(0, Math.round(FINISH - run.s))} m`);
    this.set('skCombo', run.combo > 1 ? `Chuỗi ${run.combo} cổng` : '');
  }
  pop(text, kind = '') {
    if (!this.el) return;
    const box = this.$('skPops'), d = this.doc.createElement('div'); d.className = 'sk-pop ' + kind; d.textContent = text; box.appendChild(d);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => d.remove(), 1400);
  }
  results(r, reward) {
    if (!this.el) return;
    const box = this.$('skRes');
    if (!r) { box.classList.add('hidden'); box.innerHTML = ''; return; }
    const md = MEDAL[r.medal], best = reward && reward.best;
    box.innerHTML = `<div class="sk-card">
<div class="sk-medal">${md ? md[0] : '⛷️'}</div><h2>${md ? md[1] : 'Về đích rồi!'}</h2>
<div class="sk-total">${r.total.toLocaleString('vi-VN')} điểm</div>
${reward ? `<div class="sk-best">${best ? 'Kỷ lục mới!' : `Kỷ lục: ${(reward.record || 0).toLocaleString('vi-VN')} điểm`}${reward.gold ? ` · Nhận ${reward.gold} vàng` : ''}</div>` : ''}
<div class="sk-rows"><span>Thời gian</span><b>${fmtT(r.time)}</b><span>Cổng cờ</span><b>${r.gates}/${r.gatesAll}</b><span>Ngôi sao</span><b>${r.stars}/${r.starsAll}</b>
<span>Pha xoay vòng</span><b>${r.tricks}</b><span>Bay lâu nhất</span><b>${r.bestAir.toFixed(1)} giây</b><span>Thưởng về nhanh</span><b>+${r.bonus}</b></div>
<div class="sk-btns"><button data-ski="again">Trượt lại</button><button class="sk-home" data-ski="home">Về đảo tuyết</button></div></div>`;
    box.classList.remove('hidden');
  }
}
