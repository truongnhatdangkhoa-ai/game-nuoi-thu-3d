// Other pets in the world, run by the computer: they walk the paths, fish at the pond, swim in the pool,
// ride the carousel, the Ferris wheel and the trampoline, help on the farm and wave at the player's pet.
// They use the player's Meshy models (hamster and bunny) with their own colours and names.
// When the player's pet goes to another map, a group of them comes along and plays round it there:
// walking and waving on every map, snowboarding down the slope at the snow mountain, cheering behind
// the shooting line at the archery range, watching the cars at the arena and digging on the farm.
import * as THREE from 'three';
import { clone as skClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { PET_MODELS } from './models.js';
import { rigModel, poseRig, BONES } from './rig.js';
import { kit, POND, DOCK, RIDES, SOUTH_RIDES, POOL, HOME_BEDS, PATH_PTS, BUMPER, fishMesh, inPool, inBumper } from './world.js';
import { SNOW, snowH } from './snow.js';
import { ARCH } from './archery.js';
import { ARENA, inArena } from './arena.js';
import { FARM, FARM_BEDS, BED, makeNav } from './farm.js';

const SCALE = 0.36; // PET_SCALE
const NAMES = ['Mít', 'Bông', 'Su Su', 'Kẹo', 'Bơ', 'Cốm', 'Mochi', 'Tôm', 'Đậu', 'Na', 'Xoài', 'Mây',
  'Bin', 'Bắp', 'Gạo', 'Nấm', 'Sữa', 'Táo', 'Chuối', 'Bé Ba', 'Lu Lu', 'Ken', 'Mint', 'Pudding', 'Kem', 'Sóc', 'Hạt Dẻ', 'Bánh Bao', 'Dâu', 'Thóc'];
// colour washes over the model's own picture, so each friend looks different (15 washes x 2 models = 30 looks)
const TINTS = [0xffb46e, 0xa8c8ff, 0xff9fc8, 0xb4e894, 0xffe066, 0xc6b0ff, 0xffffff, 0xc09a7c, 0x8fe0d6, 0xff9a86, 0xe0b8ff, 0xd8f080, 0xffd0a0, 0x9fd4ff, 0xf0a0a0];
const TAG_COL = ['#ff8a3d', '#4f8df0', '#ff5f99', '#44b05a', '#e0a400', '#8a5cf0', '#5a6a80', '#9a6a40', '#1fa6a0', '#ff5a4a', '#b05ce0', '#6aa030', '#d07a20', '#2f8fd0', '#d04a6a'];
const POOL_IN = { x0: POOL.x - POOL.w / 2 + 0.8, x1: POOL.x + POOL.w / 2 - 0.8, z0: POOL.z - POOL.d / 2 + 0.8, z1: POOL.z + POOL.d / 2 - 0.8 };
const SWIM_Y = -0.22;
// bank spots for fishing (angles round the pond), clear of the dock, the boat's landing and the thick reeds
// PATH_PTS holds [x, z] pairs
const pathPt = q => Array.isArray(q) ? V(q[0], q[1]) : V(q.x, q.z);
const BANK = [0.62, 1.55, 1.95, 2.8, 3.4, 4.45];
const LIMIT = { fish: 5, swim: 5, carousel: 4, wheel: 3, trampoline: 1, ski: 5 };
// how far round the player's pet the friends gather on the other maps
const NEAR = [3, 13], WIDE = [10, 26];
const V = (x, z, y = 0) => new THREE.Vector3(x, y, z);
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = l => l[Math.floor(Math.random() * l.length)];

function nameTag(name, col) {
  const cv = typeof document !== 'undefined' && document.createElement('canvas');
  if (!cv || !cv.getContext) return null;
  cv.width = 256; cv.height = 72;
  const g = cv.getContext('2d'); if (!g) return null;
  g.font = '800 38px sans-serif';
  const w = Math.min(244, g.measureText(name).width + 52);
  const x = (256 - w) / 2;
  g.fillStyle = 'rgba(255,255,255,.92)'; g.beginPath(); g.roundRect ? g.roundRect(x, 8, w, 56, 28) : g.rect(x, 8, w, 56); g.fill();
  g.fillStyle = col; g.beginPath(); g.arc(x + 26, 36, 10, 0, 7); g.fill();
  g.fillStyle = '#2b3348'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(name, x + 42, 38);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  s.scale.set(0.95, 0.27, 1); s.renderOrder = 5;
  return s;
}

export class Crowd {
  constructor(stage, n = 30, visit = 14) {
    this.S = stage; this.n = n; this.visit = Math.min(n, visit); this.list = []; this.ready = false; this.t = 0;
    this.zone = 'home'; this.navs = {};
    this.busy = { seats: new Set(), bank: new Set(), trampoline: null };
    this.loading = this.load().catch(e => console.warn('Không tạo được các bạn thú', e));
  }

  async template(id) {
    const m = PET_MODELS[id]; if (!m || !m.data || !m.rig) return null;
    const S = this.S;
    if (!S.loader) S.loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const src = m.data;
    const gltf = typeof src === 'string' ? await S.loader.loadAsync(src)
      : await new Promise((res, rej) => S.loader.parse(src.buffer.slice(src.byteOffset, src.byteOffset + src.byteLength), '', res, rej));
    const model = gltf.scene;
    if (m.texture) {
      const tex = await new THREE.TextureLoader().loadAsync(m.texture);
      tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
      model.traverse(o => { if (o.isMesh) { o.material.map = tex; o.material.needsUpdate = true; } });
    }
    const rig = rigModel(THREE, model, m.rig); if (!rig) return null;
    const box = new THREE.Box3().setFromObject(model), size = box.getSize(new THREE.Vector3());
    model.scale.setScalar(3.2 / (size.y || 1));
    box.setFromObject(model); model.position.y -= box.min.y;
    const holder = new THREE.Group(); holder.add(model);
    return { holder, cfg: m.rig };
  }

  async load() {
    const tpl = {};
    for (const id of ['hamster', 'bunny']) { const t = await this.template(id); if (t) tpl[id] = t; }
    const ids = Object.keys(tpl); if (!ids.length) return;
    const starts = ['fish', 'swim', 'carousel', 'stroll', 'farm', 'wheel', 'stroll', 'fish', 'watch', 'swim', 'trampoline', 'stroll'];
    for (let i = 0; i < this.n; i++) {
      const id = ids[i % ids.length], T = tpl[id];
      const holder = skClone(T.holder);
      let sm = null; holder.traverse(o => { if (o.isSkinnedMesh) sm = o; });
      const mat = sm.material.clone(); mat.color.set(TINTS[i % TINTS.length]); sm.material = mat;
      holder.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
      const bones = {}; for (const k of BONES) bones[k] = holder.getObjectByName('rig_' + k);
      const rest = {}; for (const k of BONES) rest[k] = bones[k].position.clone();
      const rig = { mesh: sm, bones, rest, c: T.cfg, twitch: { t: 9, side: 1, next: 2 + Math.random() * 3 }, look: { y: 0, x: 0, ty: 0, tx: 0, next: Math.random() * 2 } };
      const g = new THREE.Group(), body = new THREE.Group(); g.add(body); body.add(holder);
      const k = rnd(0.86, 1.04);
      g.scale.setScalar(SCALE * k);
      this.S.scene.add(g);
      const tag = nameTag(NAMES[i % NAMES.length], TAG_COL[i % TAG_COL.length]); if (tag) this.S.scene.add(tag);
      const N = { i, id, zone: 'home', name: NAMES[i % NAMES.length], g, body, holder, rig, tag, k, ks: k, speed: rnd(1.7, 2.2), seed: Math.random() * 50,
        steps: [], act: null, pose: {}, face: Math.random() * 6.28, moving: false, lean: 0, wave: 0, cool: 5 + Math.random() * 10, stuck: 0 };
      this.list.push(N);
      // spread them out: each starts at its first activity's doorstep
      const spot = PATH_PTS.length ? pathPt(pick(PATH_PTS)) : V(0, 6);
      g.position.set(spot.x, 0.02, spot.z);
      this.begin(N, starts[i % starts.length], true);
    }
    this.ready = true;
    if (this.zone !== 'home') { const z = this.zone; this.zone = 'home'; this.setZone(z); }
  }

  // ---------- going to the other maps ----------
  // The player's pet went to map z: a group of friends comes along and appears round it;
  // the rest wait in the garden (frozen and hidden). Back home, everyone plays in the garden again.
  setZone(z) {
    if (!this.ready) { this.zone = z; return; }
    this.zone = z;
    for (const N of this.list) if (N.zone !== 'home') { this.unboard(N); N.zone = 'home'; this.free(N); N.steps = []; N.g.position.y = 0.02; this.begin(N, null, true); }
    const pen = this.S.pen.position;
    if (z === 'home') {
      // a few come to say hello at the gate the pet came back through
      const near = this.list.slice().sort(() => Math.random() - 0.5).slice(0, 6);
      for (const N of near) { const at = this.spotNear('home', pen.x, pen.z, 3, 9); if (at) { this.free(N); N.act = 'near'; N.steps = []; N.g.position.set(at.x, 0.02, at.z); N.face = Math.atan2(pen.x - at.x, pen.z - at.z); N.steps.push({ type: 'wait', dur: rnd(1, 4), kind: 'play', faceTo: pen.clone(), fx: 'heart' }); } }
      return;
    }
    const group = this.list.slice().sort(() => Math.random() - 0.5).slice(0, this.visit);
    for (const N of group) {
      this.free(N); N.steps = []; N.zone = z; N.act = null; N.wave = 0;
      const at = this.spotNear(z, pen.x, pen.z, 4, 22) || this.spotNear(z, pen.x, pen.z, 4, 40);
      if (!at) { N.zone = 'home'; this.begin(N, null, true); continue; }
      N.g.position.set(at.x, this.groundY(z, at.x, at.z), at.z); N.face = Math.random() * 6.28; N.g.rotation.y = N.face;
      this.beginAway(N, true);
    }
  }
  zoneNav(z) {
    if (z === 'home') return null;
    if (this.navs[z]) return this.navs[z];
    const S = this.S;
    if (z === 'farm') return (this.navs[z] = S.farmNav);
    const blk = z === 'snow' ? S.snow.block : z === 'archery' ? S.arch.block : S.arena.block, b = z === 'snow' ? SNOW.bounds : z === 'archery' ? ARCH.bounds : ARENA.bounds;
    return (this.navs[z] = makeNav(blk, b));
  }
  boundsOf(z) { return z === 'snow' ? SNOW.bounds : z === 'archery' ? ARCH.bounds : z === 'arena' ? ARENA.bounds : z === 'farm' ? FARM.bounds : this.S.homeBounds; }
  groundY(z, x, zz) {
    if (z === 'snow') return snowH(x, zz) + 0.02;
    if (z === 'arena') return inArena(x, zz, 0.5) ? 0.12 : 0.02;
    if (z === 'archery') return Math.abs(x) < 27 && zz > ARCH.line - 5.4 && zz < ARCH.line - 1.0 ? 0.13 : 0.02;
    return 0.02;
  }
  // Somewhere a friend can stand on map z, between r0 and r1 from (cx, cz), or null.
  okSpot(z, x, zz) {
    const b = this.boundsOf(z), S = this.S;
    if (!b || x < b.minX + 2 || x > b.maxX - 2 || zz < b.minZ + 2 || zz > b.maxZ - 2) return false;
    if (z === 'home') {
      if (S.inWater(x, zz) || inPool(x, zz, 0.5) || inBumper(x, zz, 1.2)) return false;
      for (const r of [...Object.values(RIDES), ...Object.values(SOUTH_RIDES)]) if (r.r && Math.hypot(x - r.x, zz - r.z) < r.r + 1) return false;
      for (const o of S.homeBlock || []) if (Math.hypot(o.x - x, o.z - zz) < o.r + 0.5) return false;
      return true;
    }
    const nv = this.zoneNav(z); if (nv && !nv.free(x, zz)) return false;
    if (z === 'snow') { const L = SNOW.lift; if (Math.abs(x - L.x) < 4.5 && zz < L.zb + 4) return false; if (zz < SNOW.topZ + 4) return false; }
    if (z === 'archery' && zz > ARCH.line - 1.6) return false;
    if (z === 'arena' && inArena(x, zz, 1.6)) return false;
    return true;
  }
  spotNear(z, cx, cz, r0, r1) {
    for (let k = 0; k < 40; k++) { const a = Math.random() * 6.28, r = rnd(r0, r1), x = cx + Math.cos(a) * r, zz = cz + Math.sin(a) * r; if (this.okSpot(z, x, zz)) return V(x, zz); }
    return null;
  }
  // A walk on map z from where N stands to `to`, round the blockers.
  walkAway(N, to) {
    const p = N.g.position, nv = this.zoneNav(N.zone), raw = nv ? nv.path(p.x, p.z, to.x, to.z) : null;
    N.steps.push({ type: 'walk', pts: raw ? raw.map(q => V(q[0], q[1])) : [to.clone()] });
  }
  // Something to do on the other maps: mostly round the player's pet.
  beginAway(N, first = false) {
    this.free(N); this.unboard(N); N.steps = [];
    const z = N.zone, S = this.S, pen = S.pen.position, p = N.g.position;
    const W = { roam: 3, wide: 1.4, ski: z === 'snow' ? 2.2 : 0, cheer: z === 'archery' ? 1.8 : 0, watch: z === 'arena' ? 1.8 : 0, dig: z === 'farm' ? 1.5 : 0 };
    if (this.count('ski') >= LIMIT.ski) W.ski = 0;
    if (N.act && W[N.act] && N.act !== 'roam') W[N.act] *= 0.4;
    if (first) W.ski = 0;
    let tot = 0; for (const a in W) tot += W[a];
    let r = Math.random() * tot, act = 'roam'; for (const a in W) { r -= W[a]; if (r <= 0) { act = a; break; } }
    N.act = act;
    if (act === 'ski' && this.planSki(N)) return;
    if (act === 'cheer') {
      // behind the shooting line, near the pet, looking down the range
      const at = this.spotNear(z, pen.x, Math.min(pen.z, ARCH.line - 3), 2, 12); if (at) { at.z = Math.min(at.z, ARCH.line - 2.2); this.walkAway(N, at); N.steps.push({ type: 'wait', dur: rnd(5, 10), kind: 'play', faceTo: V(at.x, ARCH.line + 30), fx: 'note' }); if (Math.random() < 0.5) N.steps.push({ type: 'wait', dur: 1.6, kind: 'win', faceTo: V(at.x, ARCH.line + 30), fx: 'star' }); return; }
    }
    if (act === 'watch') {
      // round the edge of the car floor, cheering the cars
      const A = ARENA.A, a = Math.random() * 6.28, x = A.x + Math.cos(a) * (A.hw + rnd(2.2, 4)), zz = A.z + Math.sin(a) * (A.hd + rnd(2.2, 4));
      if (this.okSpot(z, x, zz)) { this.walkAway(N, V(x, zz)); N.steps.push({ type: 'wait', dur: rnd(6, 11), kind: 'play', faceTo: V(A.x, A.z), fx: 'note' }); return; }
    }
    if (act === 'dig') {
      const bd = pick(FARM_BEDS), side = Math.random() < 0.5 ? -1 : 1, at = V(bd.x + rnd(-0.6, 0.6), bd.z + side * (BED.d / 2 + 0.75));
      if (this.okSpot(z, at.x, at.z)) { this.walkAway(N, at); N.steps.push({ type: 'wait', dur: rnd(5, 9), kind: 'dig', faceTo: V(bd.x, bd.z), fx: 'sparkle' }); N.steps.push({ type: 'wait', dur: 1.5, kind: 'win', fx: 'heart' }); return; }
    }
    const far = act === 'wide', at = this.spotNear(z, pen.x, pen.z, ...(far ? WIDE : NEAR)) || this.spotNear(z, p.x, p.z, 2, 10);
    if (at) this.walkAway(N, at);
    const look = Math.random() < 0.5;
    N.steps.push({ type: 'wait', dur: rnd(2, 6), look: true, faceTo: look ? null : pen.clone() });
    if (Math.random() < 0.45) N.steps.push({ type: 'wait', dur: 1.6, kind: pick(['play', 'win', 'pat']), fx: z === 'snow' ? 'sparkle' : 'note' });
  }
  // ---------- snowboarding down the slope (snow mountain) ----------
  // A run that starts up the slope above the pet and weaves down past it, clear of trees and the lift.
  planSki(N) {
    const pen = this.S.pen.position, nv = this.zoneNav('snow'), L = SNOW.lift;
    for (let k = 0; k < 12; k++) {
      const z0 = Math.max(SNOW.topZ + 6, pen.z - rnd(26, 46)), z1 = Math.min(-146, Math.max(z0 + 18, pen.z + rnd(4, 14)));
      const x0 = THREE.MathUtils.clamp(pen.x + rnd(-14, 14), L.x + 6, 26), A = rnd(2.5, 6), f = rnd(0.12, 0.22), ph = Math.random() * 6.28;
      const pts = []; let ok = true;
      for (let zz = z0; zz <= z1; zz += 1.5) {
        const x = THREE.MathUtils.clamp(x0 + Math.sin((zz - z0) * f + ph) * A, L.x + 5, 28);
        if (!nv.free(x, zz)) { ok = false; break; }
        pts.push(V(x, zz));
      }
      if (!ok || pts.length < 8) continue;
      const cam = this.S.camera.position, st = pts[0];
      // out of sight: just appear at the top of the run; in sight: walk up to it
      if (Math.hypot(cam.x - st.x, cam.z - st.z) > 30 && Math.hypot(cam.x - N.g.position.x, cam.z - N.g.position.z) > 30) N.g.position.set(st.x, snowH(st.x, st.z) + 0.02, st.z);
      else this.walkAway(N, st);
      N.steps.push({ type: 'ski', pts, v: 2 });
      return true;
    }
    return false;
  }
  board(N) {
    if (N.board) { N.board.visible = true; return; }
    const { mk, B, Cy, G } = kit(THREE), b = G(N.body), col = pick([0xff5f99, 0x3fb8ff, 0xffd23f, 0x7ed957, 0xff8a3d, 0x8a5cf0]);
    mk(b, B(3.3, 0.16, 1.25), col, [0, -0.08, 0]);
    for (const s of [-1, 1]) { mk(b, Cy(0.625, 0.625, 0.16, 20), col, [s * 1.65, 0, 0], [0, 0, s * 0.18]); mk(b, B(0.55, 0.22, 1.0), 0x2b2b33, [s * 0.55, 0.05, 0]); }
    mk(b, B(3.3, 0.04, 0.3), 0xffffff, [0, 0.01, 0]);
    b.traverse(o => { if (o.isMesh) o.castShadow = true; });
    N.board = b;
  }
  unboard(N) { if (N.board) N.board.visible = false; N.body.rotation.set(0, 0, 0); }
  stepSki(N, s, dt) {
    const p = N.g.position, S = this.S;
    if (!s.started) { s.started = true; this.board(N); s.i = 1; s.lean = 0; s.h = 0; S.spawn('sparkle', V(p.x, p.z, p.y + 1), V(0, 0, 0.6), 1, 0.25, true); }
    s.v = Math.min(8.5, s.v + dt * 3.2);
    let tgt = s.pts[s.i];
    while (tgt && Math.hypot(tgt.x - p.x, tgt.z - p.z) < 0.6) tgt = s.pts[++s.i];
    if (!tgt) { this.unboard(N); S.spawn('heart', V(p.x, p.z, p.y + 1.3), V(0, 0, 0.6), 1.2, 0.28, true); return true; }
    const dx = tgt.x - p.x, dz = tgt.z - p.z, len = Math.hypot(dx, dz), st = Math.min(len, s.v * dt);
    p.x += dx / len * st; p.z += dz / len * st; p.y = snowH(p.x, p.z) + 0.08;
    const h = Math.atan2(dx, dz), turn = angDiff(h, s.h); s.h = h;
    s.lean += (THREE.MathUtils.clamp(turn / Math.max(dt, 1e-3) * 0.05, -0.5, 0.5) - s.lean) * Math.min(1, dt * 5);
    N.face = h - Math.PI / 2; N.body.rotation.set(0, 0, -s.lean * 0.6);
    N.pose = { ride: 'board', board: { lean: s.lean, air: false } };
    if (Math.random() < dt * 14) S.spawn('puff', V(p.x - dx / len * 0.4 + rnd(-0.3, 0.3), p.z - dz / len * 0.4 + rnd(-0.3, 0.3), p.y + 0.1), V(rnd(-0.8, 0.8), rnd(-0.8, 0.8), 1 + Math.random()), 0.6, 0.3, true);
    return false;
  }

  // ---------- planning ----------
  count(act) { return this.list.filter(N => N.act === act).length; }
  choose(N) {
    const W = { stroll: 3, near: 2.2, fish: 2.2, swim: 2, carousel: 1.6, wheel: 1, trampoline: 0.8, farm: 1.3, watch: 1.2 };
    for (const a in LIMIT) if (this.count(a) >= LIMIT[a]) W[a] = 0;
    if (N.act && W[N.act]) W[N.act] *= 0.3; // something new next
    let tot = 0; for (const a in W) tot += W[a];
    let r = Math.random() * tot; for (const a in W) { r -= W[a]; if (r <= 0) return a; }
    return 'stroll';
  }
  begin(N, act, warp = false) {
    if (N.zone !== 'home') { this.beginAway(N); return; }
    this.free(N);
    if (act && LIMIT[act] && this.count(act) >= LIMIT[act]) act = 'stroll';
    N.act = act || this.choose(N); N.steps = [];
    const go = to => { if (warp) { N.g.position.set(to.x, 0.02, to.z); warp = false; } else N.steps.push({ type: 'walk', pts: this.nav(N.g.position, to) }); };
    const P = this.S.park;
    switch (N.act) {
      case 'fish': {
        const free = BANK.filter(a => !this.busy.bank.has(a)); if (!free.length) return this.begin(N, 'stroll', warp);
        const a = pick(free); this.busy.bank.add(a); N.bank = a;
        const st = V(POND.x + Math.cos(a) * (POND.rx + 0.75), POND.z + Math.sin(a) * (POND.rz + 0.75));
        go(st);
        N.steps.push({ type: 'fish', at: st, a, dur: rnd(18, 40) });
        break;
      }
      case 'swim': {
        const x = rnd(POOL_IN.x0 + 0.5, POOL_IN.x1 - 0.5);
        go(V(x, POOL.z - POOL.d / 2 - 1.1));
        N.steps.push({ type: 'swim', x, dur: rnd(20, 40) });
        break;
      }
      case 'carousel': case 'wheel': {
        if (!P) return this.begin(N, 'stroll', warp);
        const r = RIDES[N.act];
        go(V(r.stand.x + rnd(-0.8, 0.8), r.stand.z + rnd(-0.3, 0.5)));
        N.steps.push({ type: 'ride', id: N.act, dur: N.act === 'carousel' ? rnd(18, 30) : 0 });
        break;
      }
      case 'trampoline': {
        if (!P || this.busy.trampoline || (this.S.rideState && this.S.rideState.id === 'trampoline')) return this.begin(N, 'stroll', warp);
        this.busy.trampoline = N;
        const r = RIDES.trampoline; go(V(r.stand.x + rnd(-0.5, 0.5), r.stand.z));
        N.steps.push({ type: 'bounce', n: 0 });
        break;
      }
      case 'farm': {
        // in the walkway in front of the first row or behind the second, never on the beds
        const i = Math.floor(Math.random() * HOME_BEDS.length), p = HOME_BEDS[i], row = Math.floor(i / 3);
        const at = V(p.x + rnd(-0.5, 0.5), p.z + (row ? 1.55 : -1.55));
        go(at);
        N.steps.push({ type: 'wait', dur: rnd(5, 9), kind: 'dig', faceTo: V(p.x, p.z), fx: 'sparkle' });
        N.steps.push({ type: 'wait', dur: 1.5, kind: 'win', fx: 'heart' });
        break;
      }
      case 'watch': {
        const spots = [
          { at: V(SOUTH_RIDES.coaster.stand.x + 1.4, SOUTH_RIDES.coaster.stand.z - 0.6), see: V(SOUTH_RIDES.coaster.x, SOUTH_RIDES.coaster.z) },
          { at: V(BUMPER.stand.x + rnd(-1.6, 1.6), BUMPER.stand.z - 0.3), see: V(BUMPER.x, BUMPER.z) },
          { at: V(RIDES.wheel.stand.x + 1.5, RIDES.wheel.stand.z - 0.4), see: V(RIDES.wheel.x, RIDES.wheel.z) },
          { at: V(RIDES.carousel.stand.x + 0.6, RIDES.carousel.stand.z + 1.4), see: V(RIDES.carousel.x, RIDES.carousel.z) },
        ];
        const s = pick(spots); go(s.at);
        N.steps.push({ type: 'wait', dur: rnd(6, 11), kind: 'play', faceTo: s.see, fx: 'note' });
        break;
      }
      case 'near': {
        // come over to the player's pet and play next to it for a bit
        const pen = this.S.pen.position, at = this.spotNear('home', pen.x, pen.z, 2.5, 8);
        if (!at) return this.begin(N, 'stroll', warp);
        go(at);
        N.steps.push({ type: 'wait', dur: rnd(3, 7), look: true, faceTo: pen.clone() });
        N.steps.push({ type: 'wait', dur: 1.6, kind: pick(['play', 'win', 'pat']), faceTo: pen.clone(), fx: pick(['heart', 'note']) });
        break;
      }
      default: {
        const one = () => PATH_PTS.length ? pathPt(pick(PATH_PTS)) : V(rnd(-10, 10), rnd(0, 20));
        let to = one();
        for (let k = 0; k < 6 && (this.S.inWater(to.x, to.z) || Math.hypot(to.x - N.g.position.x, to.z - N.g.position.z) < 6); k++) to = one();
        go(V(to.x + rnd(-0.6, 0.6), to.z + rnd(-0.6, 0.6)));
        N.steps.push({ type: 'wait', dur: rnd(2, 6), look: true });
        if (Math.random() < 0.4) N.steps.push({ type: 'wait', dur: 1.6, kind: 'play', fx: 'note' });
      }
    }
  }
  // let go of a bank spot, a seat or the trampoline
  free(N) {
    if (N.bank != null) { this.busy.bank.delete(N.bank); N.bank = null; }
    if (N.seat) { this.busy.seats.delete(N.seat); N.seat = null; }
    if (this.busy.trampoline === N) this.busy.trampoline = null;
    this.dropRod(N);
  }
  seatTaken(o) { return this.busy.seats.has(o); }
  // The player gets on the trampoline: whoever is on it hops off.
  yieldRide(id) { if (id === 'trampoline' && this.busy.trampoline) { const N = this.busy.trampoline; this.hopOff(N); } }

  // ---------- paths ----------
  // A way there along the paths, round the pond and the pool rather than through them.
  nav(from, to) {
    const raw = this.S.route(to.x, to.z, from.clone ? from.clone() : V(from.x, from.z));
    const out = []; let a = V(from.x, from.z);
    for (const b of raw) { out.push(...this.round(a, b)); out.push(b.clone()); a = b; }
    return out;
  }
  round(a, b) {
    const hitE = (cx, cz, rx, rz) => { for (let i = 1; i < 16; i++) { const t = i / 16, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t; if (((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2 < 1) return true; } return false; };
    if (hitE(POND.x, POND.z, POND.rx + 0.9, POND.rz + 0.9)) {
      const ang = q => Math.atan2((q.z - POND.z) / POND.rz, (q.x - POND.x) / POND.rx);
      const a0 = ang(a), d = angDiff(ang(b), a0), n = Math.max(2, Math.ceil(Math.abs(d) / 0.5)), pts = [];
      for (let i = 1; i < n; i++) { const u = a0 + d * i / n; pts.push(V(POND.x + Math.cos(u) * (POND.rx + 1.4), POND.z + Math.sin(u) * (POND.rz + 1.4))); }
      return pts;
    }
    const hw = POOL.w / 2 + 1.4, hd = POOL.d / 2 + 1.4;
    const inR = (x, z) => Math.abs(x - POOL.x) < hw - 0.3 && Math.abs(z - POOL.z) < hd - 0.3;
    let hit = false; for (let i = 1; i < 16 && !hit; i++) { const t = i / 16; hit = inR(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t); }
    if (hit) {
      const C = [V(POOL.x + hw, POOL.z - hd), V(POOL.x + hw, POOL.z + hd), V(POOL.x - hw, POOL.z + hd), V(POOL.x - hw, POOL.z - hd)];
      const near = q => { let bi = 0, bd = 1e9; C.forEach((c, i) => { const d = c.distanceTo(q); if (d < bd) { bd = d; bi = i; } }); return bi; };
      const i0 = near(a), i1 = near(b), fw = (i1 - i0 + 4) % 4, bw = (i0 - i1 + 4) % 4, pts = [];
      if (fw <= bw) for (let k = 0; k <= fw; k++) pts.push(C[(i0 + k) % 4].clone()); else for (let k = 0; k <= bw; k++) pts.push(C[(i0 - k + 4) % 4].clone());
      return pts;
    }
    return [];
  }

  // ---------- each frame ----------
  update(dt) {
    if (!this.ready) return;
    this.t += dt;
    const S = this.S, cam = S.camera.position, pen = S.pen.position;
    for (const N of this.list) {
      // the ones waiting in the garden while the pet is away are hidden and still
      if (N.zone !== this.zone) { if (N.g.visible) { N.g.visible = false; if (N.tag) N.tag.visible = false; } continue; }
      N.cool -= dt;
      const s = N.steps[0];
      N.pose = {}; N.moving = false; N.inWater = false; N.k = N.ks;
      if (!s) this.begin(N);
      else if (this.step(N, s, dt)) { N.steps.shift(); N.t = 0; if (N.steps[0]) N.steps[0].t0 = true; }
      // say hello to the player's pet when it comes close
      const p = N.g.position, dp = Math.hypot(pen.x - p.x, pen.z - p.z);
      const onFoot = s && (s.type === 'wait' || s.type === 'walk') && !N.inWater;
      const home = this.zone === 'home';
      if (onFoot && dp < 2.6 && N.cool <= 0 && !S.rideState) { N.cool = 25; N.wave = 1.8; S.spawn('heart', V(p.x, p.z, 1.4), V(0, 0, 0.6), 1.2, 0.3, true); }
      if (N.wave > 0) { N.wave -= dt; N.pose = { kind: 'pat', ft: 1.8 - N.wave }; N.moving = false; N.face = Math.atan2(pen.x - p.x, pen.z - p.z); }
      // keep a little room from each other and from the player's pet when on foot
      if (onFoot) {
        const push = (q, r) => { const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz); if (d > 0.001 && d < r) { const m = (r - d) * Math.min(1, dt * 6); p.x += dx / d * m; p.z += dz / d * m; } };
        push(pen, 0.85);
        for (const O of this.list) if (O !== N && O.zone === N.zone && O.steps[0] && (O.steps[0].type === 'walk' || O.steps[0].type === 'wait')) push(O.g.position, 0.7);
        if (home && S.inWater(p.x, p.z)) { const a = Math.atan2((p.z - POND.z) / POND.rz, (p.x - POND.x) / POND.rx); if (S.inPond(p.x, p.z)) { p.x = POND.x + Math.cos(a) * (POND.rx + 0.5); p.z = POND.z + Math.sin(a) * (POND.rz + 0.5); } }
      }
      // turn to face the way it goes
      const d = angDiff(N.face, N.g.rotation.y);
      N.g.rotation.y += d * Math.min(1, dt * (N.moving ? 9 : 4));
      N.g.scale.setScalar(SCALE * N.k);
      // far away: hide and skip the posing
      const far = cam.distanceTo(p) > 42;
      N.g.visible = !far;
      if (N.tag) { N.tag.visible = !far && cam.distanceTo(p) < 17; N.tag.position.set(p.x, p.y + 1.42 * N.k / 0.95 + (N.inWater ? 0.2 : 0), p.z); }
      if (far) continue;
      this.lean(N, dt);
      poseRig(N.rig, { t: this.t + N.seed, dt, walk: N.moving, walkPh: (this.t + N.seed) * (N.rig.c.gait === 'hop' ? 7 : 11), ...N.pose });
      if (N.rod) this.holdRod(N, dt);
    }
  }
  // lying in the water (crawl) tilts the whole body forward, like the player's pet
  lean(N, dt) {
    const a = N.inWater ? (N.moving ? 1.15 : -1.35) : 0;
    N.lean += (a - N.lean) * Math.min(1, dt * 4);
    const h = N.holder, P = 1.35;
    h.rotation.x = N.lean; h.position.set(0, P - P * Math.cos(N.lean), -P * Math.sin(N.lean));
    if (N.inWater) h.position.y += Math.sin((this.t + N.seed) * (N.moving ? 8 : 2)) * (N.moving ? 0.06 : 0.04);
  }
  walkTo(N, to, dt, speed = N.speed) {
    const p = N.g.position, dx = to.x - p.x, dz = to.z - p.z, len = Math.hypot(dx, dz);
    if (len < 0.08) return true;
    const st = Math.min(len, speed * dt);
    p.x += dx / len * st; p.z += dz / len * st;
    N.face = Math.atan2(dx, dz); N.moving = true;
    return len - st < 0.08;
  }
  hop(N, s, dt, to, h = 1.0, dur = 0.7) {
    if (!s.from) { s.from = N.g.position.clone(); s.ht = 0; }
    s.ht += dt; const k = Math.min(1, s.ht / dur);
    N.g.position.lerpVectors(s.from, to, k); N.g.position.y += Math.sin(k * Math.PI) * h;
    if (to.x !== s.from.x || to.z !== s.from.z) N.face = Math.atan2(to.x - s.from.x, to.z - s.from.z);
    if (k >= 1) { s.from = null; return true; }
    return false;
  }

  step(N, s, dt) {
    const S = this.S, p = N.g.position;
    s.t = (s.t || 0) + dt;
    if (s.type === 'walk') {
      const tgt = s.pts[0]; if (!tgt) return true;
      const before = p.clone();
      if (this.walkTo(N, tgt, dt)) s.pts.shift();
      // stand on the dock boards and the plaza, on the grass elsewhere; on the slope at the snow mountain
      if (N.zone === 'snow') p.y = snowH(p.x, p.z) + 0.02;
      else if (N.zone !== 'home') p.y += (this.groundY(N.zone, p.x, p.z) - p.y) * Math.min(1, dt * 10);
      else p.y += ((S.onDock(p.x, p.z) && S.inPond(p.x, p.z, 0.1) ? DOCK.top : Math.hypot(p.x, p.z) < 3 ? 0.14 : 0.02) - p.y) * Math.min(1, dt * 10);
      N.stuck = before.distanceTo(p) < dt * 0.2 ? N.stuck + dt : 0;
      if (N.stuck > 2) { N.stuck = 0; N.steps = []; return false; }
      return !s.pts.length;
    }
    if (s.type === 'wait') {
      if (s.faceTo) N.face = Math.atan2(s.faceTo.x - p.x, s.faceTo.z - p.z);
      if (s.kind) N.pose = { kind: s.kind, ft: s.t, p: s.t / s.dur, happy: true };
      if (s.fx && Math.random() < dt * 0.9) S.spawn(s.fx, V(p.x + rnd(-0.3, 0.3), p.z + rnd(-0.3, 0.3), p.y + 1.3), V(0, 0, 0.6), 1.2, 0.26, true);
      return s.t >= s.dur;
    }
    if (s.type === 'fish') return this.stepFish(N, s, dt);
    if (s.type === 'swim') return this.stepSwim(N, s, dt);
    if (s.type === 'ride') return this.stepRide(N, s, dt);
    if (s.type === 'bounce') return this.stepBounce(N, s, dt);
    if (s.type === 'ski') return this.stepSki(N, s, dt);
    return true;
  }

  // ---------- fishing from the bank ----------
  stepFish(N, s, dt) {
    const S = this.S, p = N.g.position;
    const c = V(POND.x, POND.z); N.face = Math.atan2(c.x - p.x, c.z - p.z);
    if (!N.rod) this.makeRod(N, s);
    const f = N.rod;
    f.t += dt;
    if (f.phase === 'cast' && f.t > 0.8) { f.phase = 'wait'; f.t = 0; f.next = rnd(5, 12); }
    else if (f.phase === 'wait' && f.t > f.next) { f.phase = 'bite'; f.t = 0; }
    else if (f.phase === 'bite' && f.t > 1.4) { f.phase = 'reel'; f.t = 0; }
    else if (f.phase === 'reel' && f.t > 1.1) {
      f.phase = 'catch'; f.t = 0;
      for (let k = 0; k < 8; k++) S.spawn('drop', f.bob.position.clone(), V(rnd(-1, 1), rnd(-1, 1), rnd(2, 3.4)), 0.8, 0.15, true);
      if (Math.random() < 0.75) { const o = fishMesh(THREE, pick([0xffa62b, 0xff5a3d, 0x6fa8dc]), 0xffe0b0, 0.3); f.fish = new THREE.Group(); f.fish.add(o); S.scene.add(f.fish); }
    } else if (f.phase === 'catch') {
      N.pose = { kind: 'win', ft: f.t, happy: true };
      if (f.fish) { f.fish.position.set(p.x, p.y + 1.55 + Math.sin(f.t * 6) * 0.05, p.z); f.fish.rotation.y += dt * 4; }
      if (Math.random() < dt * 3) S.spawn('star', V(p.x, p.z, p.y + 1.6), V(rnd(-0.4, 0.4), rnd(-0.4, 0.4), 0.8), 0.9, 0.24, true);
      if (f.t > 1.8) { if (f.fish) { S.scene.remove(f.fish); f.fish = null; } f.phase = 'cast'; f.t = 0; }
    }
    if (f.phase !== 'catch') N.pose = { fishing: f.phase === 'cast' ? 'wait' : f.phase };
    // the float bobs out on the water, the line runs from the rod tip to it
    const bob = f.bob.position; bob.copy(f.spot);
    if (f.phase === 'bite') bob.y = 0.1 - Math.abs(Math.sin(f.t * 14)) * 0.08;
    else if (f.phase === 'reel') bob.lerpVectors(f.spot, V(p.x, p.z, 0.1), Math.min(1, f.t / 1.1) * 0.7);
    else if (f.phase === 'catch' || f.phase === 'cast') bob.set(p.x, p.y + 0.5, p.z).lerp(f.spot, f.phase === 'cast' ? Math.min(1, f.t / 0.8) : 0);
    else bob.y = 0.1 + Math.sin(f.t * 2.4) * 0.012;
    f.bob.visible = f.phase !== 'catch';
    return s.t >= s.dur && (f.phase === 'wait' || f.phase === 'cast');
  }
  makeRod(N, s) {
    const S = this.S, { mk, Cy, S: Sp, G } = kit(THREE);
    const rod = G(N.body, [0.25, 1.2, 0.9], [0.85, 0, 0]);
    mk(rod, Cy(0.11, 0.1, 0.9, 8), 0xc99a62, [0, 0.45, 0]); mk(rod, Cy(0.05, 0.08, 3.0, 6), pick([0x3a3f55, 0x2f6a3a, 0x7a3a2a]), [0, 2.4, 0]);
    mk(rod, Cy(0.15, 0.15, 0.12, 10), 0xe8403c, [0.16, 1.0, 0], [0, 0, Math.PI / 2]);
    const tip = new THREE.Object3D(); tip.position.set(0, 3.9, 0); rod.add(tip);
    const bob = G(S.scene); mk(bob, Sp(0.08, 10, 8), 0xffffff, [0, 0, 0]); mk(bob, new THREE.SphereGeometry(0.082, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0xe8403c, [0, 0, 0]);
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(0, 0), V(0, 0)]), new THREE.LineBasicMaterial({ color: 0xf4f4f4 }));
    line.frustumCulled = false; S.scene.add(line);
    const p = N.g.position, c = V(POND.x, POND.z), dir = c.clone().sub(V(p.x, p.z)).normalize();
    const spot = V(p.x + dir.x * 2.3, p.z + dir.z * 2.3, 0.1);
    N.rod = { rod, tip, bob, line, spot, phase: 'cast', t: 0, fish: null };
  }
  dropRod(N) {
    const f = N.rod; if (!f) return;
    f.rod.parent && f.rod.parent.remove(f.rod); this.S.scene.remove(f.bob); this.S.scene.remove(f.line); if (f.fish) this.S.scene.remove(f.fish);
    N.rod = null;
  }
  holdRod(N) {
    const f = N.rod;
    const tilt = 0.85 + (f.phase === 'reel' ? Math.sin(f.t * 18) * 0.1 + 0.3 : f.phase === 'bite' ? Math.sin(f.t * 16) * 0.08 : f.phase === 'cast' ? -0.9 * Math.sin(Math.min(1, f.t / 0.5) * Math.PI) : f.phase === 'catch' ? 0.6 : 0);
    f.rod.rotation.set(tilt, 0, 0);
    const dir = V(0, Math.sin(tilt), Math.cos(tilt));
    const c = N.rig.c.arms, B = N.rig.bones, a = new THREE.Vector3(), b = new THREE.Vector3();
    const off = sg => V((c.paw[0] - c.shoulder[0]) * sg, c.paw[2] - c.shoulder[2], c.paw[1] - c.shoulder[1]);
    N.g.updateMatrixWorld(true);
    B.armL.localToWorld(a.copy(off(-1))); B.armR.localToWorld(b.copy(off(1)));
    const mid = a.add(b).multiplyScalar(0.5); N.body.worldToLocal(mid);
    f.rod.position.copy(mid).addScaledVector(dir, -0.5);
    f.rod.updateMatrixWorld(true);
    const tipW = f.tip.getWorldPosition(new THREE.Vector3());
    const pos = f.line.geometry.attributes.position; pos.setXYZ(0, tipW.x, tipW.y, tipW.z); pos.setXYZ(1, f.bob.position.x, f.bob.position.y, f.bob.position.z); pos.needsUpdate = true;
    f.line.visible = f.bob.visible;
  }

  // ---------- swimming in the pool ----------
  stepSwim(N, s, dt) {
    const p = N.g.position, S = this.S;
    if (!s.phase) { s.phase = 'in'; s.edge = V(s.x, POOL.z - POOL.d / 2 - 1.1); s.water = V(s.x, POOL.z - POOL.d / 2 + 1.2, SWIM_Y); }
    if (s.phase === 'in') { if (this.hop(N, s, dt, s.water, 1.0)) { s.phase = 'swim'; s.t = 0; s.tgt = null; S.burst && S.spawn('drop', V(p.x, p.z, 0.4), V(0, 0, 1.5), 0.7, 0.2, true); } return false; }
    if (s.phase === 'swim') {
      N.inWater = true;
      if (!s.tgt || s.rest > 0) {
        if (s.rest > 0) { s.rest -= dt; N.pose = { swim: 'float' }; return false; }
        s.tgt = V(rnd(POOL_IN.x0, POOL_IN.x1), rnd(POOL_IN.z0, POOL_IN.z1));
      }
      if (this.walkTo(N, s.tgt, dt, 1.4)) { s.tgt = null; s.rest = Math.random() < 0.5 ? rnd(1.5, 4) : 0; }
      p.y = SWIM_Y;
      N.pose = { swim: N.moving ? 'crawl' : 'float' };
      if (N.moving && Math.random() < dt * 4) S.spawn('bubble', V(p.x + rnd(-0.2, 0.2), p.z + rnd(-0.2, 0.2), 0.4), V(0, 0, 0.5), 1.0, 0.12, true);
      // keep apart from the other swimmers and the player's pet
      for (const O of [...this.list.map(o => o.g.position), S.pen.position]) { if (O === p) continue; const dx = p.x - O.x, dz = p.z - O.z, d = Math.hypot(dx, dz); if (d > 0.01 && d < 0.9) { p.x += dx / d * (0.9 - d) * Math.min(1, dt * 5); p.z += dz / d * (0.9 - d) * Math.min(1, dt * 5); } }
      p.x = THREE.MathUtils.clamp(p.x, POOL_IN.x0, POOL_IN.x1); p.z = THREE.MathUtils.clamp(p.z, POOL_IN.z0, POOL_IN.z1);
      if (s.t > s.dur) { s.phase = 'back'; s.tgt = V(THREE.MathUtils.clamp(p.x, POOL_IN.x0 + 0.5, POOL_IN.x1 - 0.5), POOL.z - POOL.d / 2 + 1.2); }
      return false;
    }
    if (s.phase === 'back') {
      N.inWater = true; p.y = SWIM_Y;
      if (this.walkTo(N, s.tgt, dt, 1.4)) { s.phase = 'out'; s.out = V(p.x, POOL.z - POOL.d / 2 - 1.1, 0.02); }
      N.pose = { swim: 'crawl' };
      return false;
    }
    if (this.hop(N, s, dt, s.out, 1.0)) { S.spawn('drop', V(p.x, p.z, 0.6), V(0, 0, 1), 0.7, 0.2, true); return true; }
    return false;
  }

  // ---------- carousel and Ferris wheel ----------
  seatPos(id, seat, out) { return id === 'carousel' ? seat.localToWorld(out.set(-0.05, 0.24, 0)) : seat.localToWorld(out.set(0, -0.97, 0)); }
  stepRide(N, s, dt) {
    const S = this.S, P = S.park, p = N.g.position, v = new THREE.Vector3();
    if (!s.seat) {
      // a horse or a cabin nobody (and not the player's pet) is on, the nearest or the lowest
      const own = S.rideState && S.rideState.seat;
      const list = s.id === 'carousel' ? P.horses : P.cabins;
      let best = null, bd = 1e9;
      list.forEach(o => { if (o === own || this.busy.seats.has(o)) return; o.getWorldPosition(v); const d = s.id === 'carousel' ? v.distanceTo(p) : v.y; if (d < bd) { bd = d; best = o; } });
      if (!best) { N.steps = []; return false; }
      if (s.id === 'wheel' && bd > 3.2) { N.pose = { kind: 'play', ft: s.t }; N.face = Math.atan2(RIDES.wheel.x - p.x, RIDES.wheel.z - p.z); return false; } // wait for a cabin to come down
      s.seat = best; N.seat = best; this.busy.seats.add(best); s.phase = 'on'; s.from = p.clone(); s.ht = 0; s.stand = p.clone(); s.w0 = P.wheel.rotation.z;
    }
    const k0 = s.id === 'carousel' ? 0.72 : 0.7;
    if (s.phase === 'on') {
      s.ht += dt; const k = Math.min(1, s.ht / 0.7); this.seatPos(s.id, s.seat, v);
      p.lerpVectors(s.from, v, k); p.y += Math.sin(k * Math.PI) * 1.2; N.k = N.ks * (1 + (k0 - 1) * k);
      N.face = Math.atan2(v.x - s.from.x, v.z - s.from.z); N.moving = true;
      if (k >= 1) { s.phase = 'ride'; s.t = 0; s.w0 = P.wheel.rotation.z; }
      return false;
    }
    if (s.phase === 'ride') {
      this.seatPos(s.id, s.seat, v); p.copy(v); N.k = N.ks * k0;
      N.pose = { ride: 'sit', happy: true };
      if (s.id === 'carousel') {
        const c = RIDES.carousel; N.face = Math.atan2(-(v.z - c.z), v.x - c.x) + Math.PI; N.g.rotation.y = N.face;
        if (Math.random() < dt * 0.8) S.spawn('note', v.clone().add(V(0, 0, 0.5)), V(0, 0, 0.7), 1.2, 0.24, true);
        if (s.t > s.dur) { s.phase = 'off'; s.ht = 0; s.from = p.clone(); }
      } else {
        N.face = Math.PI; N.g.rotation.y = N.face;
        if (Math.random() < dt * 0.4) S.spawn('heart', v.clone().add(V(0, 0, 0.5)), V(0, 0, 0.6), 1.3, 0.24, true);
        if (Math.abs(P.wheel.rotation.z - s.w0) >= Math.PI * 2) { s.phase = 'off'; s.ht = 0; s.from = p.clone(); }
      }
      return false;
    }
    s.ht += dt; const k = Math.min(1, s.ht / 0.7);
    p.lerpVectors(s.from, s.stand, k); p.y += Math.sin(k * Math.PI) * 1.2; N.k = N.ks * (k0 + (1 - k0) * k);
    N.face = Math.atan2(s.stand.x - s.from.x, s.stand.z - s.from.z); N.moving = true;
    if (k >= 1) { p.copy(s.stand); p.y = 0.02; this.busy.seats.delete(s.seat); N.seat = null; S.spawn('heart', V(p.x, p.z, 1.3), V(0, 0, 0.6), 1.2, 0.28, true); return true; }
    return false;
  }

  // ---------- trampoline: five bounces ----------
  stepBounce(N, s, dt) {
    const p = N.g.position, r = RIDES.trampoline, S = this.S;
    if (!s.phase) { s.phase = 'on'; s.stand = p.clone(); s.top = V(r.x, r.z, 0.56); }
    if (s.phase === 'on') { if (this.hop(N, s, dt, s.top, 1.2)) { s.phase = 'jump'; s.t = 0; } return false; }
    if (s.phase === 'jump') {
      const per = 1.1, i = Math.min(4, Math.floor(s.t / per)), f = (s.t % per) / per;
      p.set(r.x, 0.56 + Math.sin(f * Math.PI) * (1.3 + i * 0.22), r.z);
      N.face += dt * 1.1; N.g.rotation.y = N.face; N.pose = { ride: 'fast' };
      if (i > (s.n || 0)) { s.n = i; S.spawn('star', V(p.x, p.z, p.y + 0.6), V(rnd(-0.5, 0.5), rnd(-0.5, 0.5), 1), 0.8, 0.26, true); }
      if (s.t >= per * 5) { s.phase = 'off'; }
      return false;
    }
    if (this.hop(N, s, dt, s.stand, 1.2)) { if (this.busy.trampoline === N) this.busy.trampoline = null; return true; }
    return false;
  }
  hopOff(N) {
    const s = N.steps[0]; if (!s || s.type !== 'bounce') return;
    s.phase = 'off'; s.from = null; if (!s.stand) s.stand = V(RIDES.trampoline.stand.x, RIDES.trampoline.stand.z, 0.02);
    this.busy.trampoline = null;
  }

  // dots for the small map
  dots() { return this.ready ? this.list.filter(N => N.zone === this.zone).map(N => ({ x: N.g.position.x, z: N.g.position.z, i: N.i })) : []; }
}
