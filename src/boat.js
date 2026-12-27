// The motorboat (ca nô) at the jetty on the home island's south-east beach: the child drives it out on the sea with
// her pet in the seat beside her. It rocks on the swell, lifts its bow when it goes fast, leans into turns, throws
// spray off its bow and leaves a widening white wake behind it. A "mod" for Rides (rides.js), like islerides.js.
// The model (made in Meshy) is 4.6 long with its bow toward -x, two seats side by side behind the windscreen and
// the outboard motor at the stern (+x). The steering wheel is made here, on the dash in front of the left seat
// (+z in the file), where the driver sits; the pet takes the right seat.
import * as THREE from 'three';
import { nearAirport } from './airport.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { JETTY, WATER_Y, nearestU, onBridge, onJetty, walkable, swimAt, standY, blocked } from './island.js';
import { SCENE_MODELS } from './models.js';
import { kit } from './pets.js';

const PI = Math.PI;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
// the file: half its length and width, how deep it sits (the water's line), the seats and the wheel
export const BOAT_FILE = {
  half: [2.25, 0.98], water: 0.36, stern: 2.05, bow: -2.2,
  driver: [0.16, 0.88, 0.36], pet: [0.02, 0.8, -0.36],
  wheel: { at: [-0.3, 1.08, 0.36], tilt: 0.55, r: 0.14 },
};
// on the sea: deep enough water (u past DEEP_U from every island) and not too far out
export const DEEP_U = 1.24, FAR = 330;
const TOP = 10, BACK = 2.4, ACC = 3.0, BRAKE = 6, DRAG = 1.1, MAX_RUDDER = 0.6, TURN = 1.25;
// where it waits: beside the jetty's end, bow out to sea, the jetty on the driver's (left) side
export const BOAT_HOME = (() => {
  const J = JETTY, h = Math.atan2(J.dx, J.dz), along = J.len - 0.9, gap = J.w / 2 + BOAT_FILE.half[1] + 0.12;
  const cx = J.x0 + J.dx * along, cz = J.z0 + J.dz * along, lx = Math.cos(h), lz = -Math.sin(h);
  return { x: cx - lx * gap, z: cz - lz * gap, h, gap };
})();

// sea pillars and other things in the water the boat must go round (filled by the train's line)
export const SEA_BLOCK = [];

export class BoatMod {
  constructor(stage, parent) {
    this.st = stage; const F = BOAT_FILE;
    this.root = new THREE.Group(); this.root.name = 'boat'; parent.add(this.root);
    this.body = new THREE.Group(); this.body.rotation.y = PI / 2; this.root.add(this.body);
    this.s = { x: BOAT_HOME.x, z: BOAT_HOME.z, h: BOAT_HOME.h, v: 0, rudder: 0, roll: 0, pitch: 0, t: Math.random() * 10, docked: true };
    const seat = (p) => { const m = new THREE.Object3D(); m.position.set(...p); m.rotation.y = -PI / 2; this.body.add(m); return m; };
    this.seatG = seat(F.driver); this.seatP = seat(F.pet);
    // the steering wheel on a short column out of the dash, tipped back toward the driver
    const W = F.wheel, dark = new THREE.MeshStandardMaterial({ color: 0x23324f, roughness: 0.5 }), chrome = new THREE.MeshStandardMaterial({ color: 0xdfe3ea, metalness: 0.7, roughness: 0.3 });
    this.wheelG = new THREE.Group(); this.wheelG.position.set(...W.at); this.wheelG.rotation.set(-W.tilt, PI / 2, 0, 'YXZ'); this.body.add(this.wheelG);
    this.spin = new THREE.Group(); this.spin.userData.r = W.r; this.wheelG.add(this.spin);
    this.spin.add(new THREE.Mesh(new THREE.TorusGeometry(W.r, 0.022, 10, 28), dark));
    for (let i = 0; i < 5; i++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.018, W.r, 0.012), chrome); const a = i * 2 * PI / 5; sp.position.set(Math.sin(a) * W.r / 2, Math.cos(a) * W.r / 2, 0); sp.rotation.z = -a; this.spin.add(sp); }
    this.spin.add(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.04, 14).rotateX(PI / 2), chrome));
    const colLen = 0.3, col = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.028, colLen, 8).rotateX(PI / 2), dark); col.position.z = -colLen / 2 - 0.02; this.wheelG.add(col);
    for (const o of [col, ...this.spin.children]) o.castShadow = true;
    this.jetty = buildJetty(); parent.add(this.jetty);
    this.wake = new Wake(); parent.add(this.wake.mesh);
    this.item = null; this.sprayT = 0; this.foamT = 0; this.entryAt = null;
    this.place();
    this.ready = this.load();
  }
  async load() {
    const M = SCENE_MODELS.boat; if (!M.data) return;
    try {
      const loader = this.st.loader || (this.st.loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder));
      const src = M.data;
      const gltf = await new Promise((res, rej) => loader.parse(src.buffer.slice(src.byteOffset, src.byteOffset + src.byteLength), '', res, rej));
      let tex = null;
      if (typeof M.texture === 'string') { tex = await new THREE.TextureLoader().loadAsync(M.texture); tex.flipY = false; }
      else if (M.texture) { tex = new THREE.DataTexture(M.texture.rgba, M.texture.size, M.texture.size, THREE.RGBAFormat); tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true; }
      if (tex) { tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; }
      const m = gltf.scene;
      m.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); if (tex) o.material.map = tex; o.material.roughness = 0.45; o.material.metalness = 0.05; o.material.needsUpdate = true; o.castShadow = true; o.receiveShadow = true; } });
      this.body.add(m); this.model = m;
    } catch (e) { console.warn('Không tải được ca nô', e); }
  }
  rides() {
    this.item = { id: 'boat-motor', name: 'ca nô', label: 'Lái ca nô', entry: [0, 0], r: 1.5, face: 0, hit: [this.root] };
    this.setEntry();
    return [this.item];
  }
  // the driver's side of the boat, d out from its middle (along its left)
  side(d) { const s = this.s; return [s.x + Math.cos(s.h) * d, s.z - Math.sin(s.h) * d]; }
  setEntry() {
    if (!this.item) return;
    const s = this.s;
    if (s.docked || !this.entryAt) { const [x, z] = this.side(BOAT_HOME.gap); this.item.entry[0] = x; this.item.entry[1] = z; this.item.face = s.h - PI / 2; }
    else { this.item.entry[0] = this.entryAt.x; this.item.entry[1] = this.entryAt.z; this.item.face = this.entryAt.face + PI; }
  }
  board(on) {
    on.girl = this.seatG; on.pet = this.seatP; on.pose = 'drive'; on.petPose = 'sit'; on.lerp = 0.9; on.petDrop = 0.04;
    on.wheel = this.spin; on.motorboat = true; this.s.v = 0;
  }
  // a dry spot to step out on, on either side of the boat (the driver's first), up to 3.5 out
  shore() {
    const s = this.s;
    for (const sg of [1, -1]) for (const d of [1.6, 2.2, 2.8, 3.5]) {
      for (const k of [0, 0.8, -0.8]) {
        const [x0, z0] = this.side(sg * d), x = x0 + Math.sin(s.h) * k, z = z0 + Math.cos(s.h) * k;
        if (walkable(x, z) && !swimAt(x, z) && standY(x, z) > WATER_Y + 0.1 && !blocked(x, z, 0.3)) return { x, z, face: Math.atan2(x - s.x, z - s.z) };
      }
    }
    return null;
  }
  nearDock() { const s = this.s; return Math.hypot(s.x - BOAT_HOME.x, s.z - BOAT_HOME.z) < 4.5; }
  exit() {
    const s = this.s;
    if (!this.nearDock()) {
      const e = this.shore();
      if (e) { s.docked = false; this.entryAt = e; return e; }
    }
    // back at the jetty: tie up and step onto it
    this.dock();
    const [x, z] = this.side(BOAT_HOME.gap);
    return { x, z, face: s.h - PI / 2 };
  }
  dock() { const s = this.s; s.x = BOAT_HOME.x; s.z = BOAT_HOME.z; s.h = BOAT_HOME.h; s.v = 0; s.rudder = 0; s.docked = true; this.entryAt = null; this.place(); }
  left() { this.s.v = 0; this.s.rudder = 0; this.setEntry(); }
  hint(on) {
    if (on.t < on.lerp) return null;
    return this.nearDock() || this.shore() ? 'Xuống' : 'Về bến';
  }
  // is the water here open and deep enough for the whole boat
  fits(x, z, h) {
    const c = Math.cos(h), sn = Math.sin(h), [L, Wd] = BOAT_FILE.half;
    for (const a of [-L, 0, L]) for (const b of [-Wd, 0, Wd]) {
      const px = x + a * sn + b * c, pz = z + a * c - b * sn;
      if (nearestU(px, pz) < DEEP_U || Math.hypot(px, pz) > FAR || onBridge(px, pz) || onJetty(px, pz, 0.15) || nearAirport(px, pz, 1.2)) return false;
      for (const p of SEA_BLOCK) if ((px - p.x) ** 2 + (pz - p.z) ** 2 < (p.r + 0.15) ** 2) return false;
    }
    return true;
  }
  stick() {
    const S = this.st, w = S.walk, k = w.keys;
    const fx = w.move.y + (k.has('up') ? 1 : 0) - (k.has('down') ? 1 : 0), rx = w.move.x + (k.has('right') ? 1 : 0) - (k.has('left') ? 1 : 0);
    const sy = Math.sin(S.yaw), cy = Math.cos(S.yaw), dx = -fx * sy + rx * cy, dz = -fx * cy - rx * sy;
    const sp = Math.min(1, Math.hypot(fx, rx));
    return { sp, dir: sp > 0.15 ? Math.atan2(dx, dz) : null };
  }
  step(dt, on) {
    const S = this.st, s = this.s;
    dt = Math.min(dt, 0.05);
    const { sp, dir } = on.t < on.lerp ? { sp: 0, dir: null } : this.stick();
    let goal = 0, want = 0;
    if (dir != null) {
      const d = wrap(dir - s.h);
      if (Math.cos(d) > -0.6 || s.v > 1.5) { want = Math.max(-MAX_RUDDER, Math.min(MAX_RUDDER, d * 1.1)); goal = sp * TOP * Math.max(0.3, Math.cos(d)); }
      else { const b = wrap(d - PI); want = -Math.max(-MAX_RUDDER, Math.min(MAX_RUDDER, b * 1.1)); goal = -sp * BACK; }
    }
    if (goal !== 0) s.docked = false;
    s.rudder += (want - s.rudder) * Math.min(1, dt * 4);
    // throttle toward the goal speed; with none the water slows it down
    const a = goal === 0 ? DRAG : goal > s.v ? (s.v < 0 ? BRAKE : ACC) : (s.v > 0 ? (goal < 0 ? BRAKE : DRAG * 1.6) : ACC);
    s.v += Math.max(-a * dt, Math.min(a * dt, goal - s.v));
    // the rudder turns it, more the faster the water runs past it
    const grip = Math.max(0.18, Math.min(1, Math.abs(s.v) / 3.5)), nh = s.h + s.rudder * TURN * grip * (s.v < -0.1 ? -1 : 1) * dt;
    const nx = s.x + Math.sin(nh) * s.v * dt, nz = s.z + Math.cos(nh) * s.v * dt;
    if (this.fits(nx, nz, nh)) { s.x = nx; s.z = nz; s.h = nh; }
    else if (this.fits(s.x, s.z, nh)) { s.h = nh; s.v *= 0.5; }
    else {
      if (Math.abs(s.v) > 2.5) this.splash(10);
      s.v *= -0.3;
    }
    s.lat = s.v * s.rudder * TURN * grip;
    // the camera comes round behind it while it goes
    if (Math.abs(s.v) > 1.5) S.yawT += wrap(s.h + PI - S.yawT) * Math.min(1, dt * 1.1);
    return false;
  }
  // every frame, ridden or not: rock on the water, draw the wake, throw spray
  update(dt, on) {
    dt = Math.min(dt, 0.05);
    const s = this.s; s.t += dt;
    if (!on) { s.v += -Math.sign(s.v) * Math.min(Math.abs(s.v), DRAG * dt); s.lat = 0; }
    const sp = Math.abs(s.v), k = Math.min(1, sp / TOP);
    // bow up when it goes fast, a lean into the turns, the swell under it all the time
    const pitchT = -0.075 * Math.min(1, sp / 6) * Math.sign(s.v) + Math.sin(s.t * 1.3) * 0.018 * (1 - k * 0.5);
    const rollT = Math.max(-0.13, Math.min(0.13, -(s.lat || 0) * 0.045)) + Math.sin(s.t * 1.05 + 0.7) * 0.03 * (1 - k * 0.6);
    s.pitch += (pitchT - s.pitch) * Math.min(1, dt * 3);
    s.roll += (rollT - s.roll) * Math.min(1, dt * 3);
    s.heave = Math.sin(s.t * 1.6) * 0.045 + Math.sin(s.t * 2.7 + 1.1) * 0.02 + k * 0.08;
    this.place(dt);
    this.wake.update(dt, this, k);
    this.spray(dt, sp);
  }
  place() {
    const s = this.s;
    this.root.position.set(s.x, WATER_Y - BOAT_FILE.water + (s.heave || 0), s.z); this.root.rotation.set(0, s.h, 0);
    this.body.rotation.set(s.roll, PI / 2, s.pitch, 'YXZ');
    this.spin.rotation.z = -s.rudder * 3;
    this.root.updateMatrixWorld(true);
    this.setEntry();
  }
  // a point on the water by the boat: a forward, b to the left
  at(a, b, y = WATER_Y + 0.05) { const s = this.s, c = Math.cos(s.h), sn = Math.sin(s.h); return new THREE.Vector3(s.x + a * sn + b * c, y, s.z + a * c - b * sn); }
  // white water off both sides of the bow and churned foam behind the motor
  spray(dt, sp) {
    if (sp < 1.2) return;
    const s = this.s, c = Math.cos(s.h), sn = Math.sin(s.h), fwd = Math.sign(s.v);
    this.sprayT += dt * sp * 2.4;
    while (this.sprayT > 1) {
      this.sprayT -= 1;
      for (const sg of [-1, 1]) {
        const p = this.at(fwd * (1.15 + Math.random() * 0.5), sg * 0.95), out = 0.8 + sp * 0.18 + Math.random() * 0.6;
        const v = new THREE.Vector3(c * sg * out - sn * s.v * 0.25, 1.1 + sp * 0.12 + Math.random() * 0.7, -sn * sg * out - c * s.v * 0.25);
        this.st.spawn('spray', p, v, 0.55 + Math.random() * 0.3, 0.22 + Math.random() * 0.18 + sp * 0.015, true);
      }
    }
    this.foamT += dt * sp * 1.6;
    while (this.foamT > 1) {
      this.foamT -= 1;
      const p = this.at(-fwd * (BOAT_FILE.stern + 0.3), (Math.random() - 0.5) * 0.5, WATER_Y + 0.1);
      const v = new THREE.Vector3(-sn * s.v * 0.2 + (Math.random() - 0.5) * 0.6, 0.25 + Math.random() * 0.3, -c * s.v * 0.2 + (Math.random() - 0.5) * 0.6);
      this.st.spawn('spray', p, v, 0.5 + Math.random() * 0.3, 0.35 + Math.random() * 0.25, true);
    }
  }
  splash(n) {
    for (let i = 0; i < n; i++) {
      const p = this.at(Math.sign(this.s.v) * 2.2, (Math.random() - 0.5) * 1.6), a = Math.random() * PI * 2;
      this.st.spawn('spray', p, new THREE.Vector3(Math.cos(a) * 1.5, 2 + Math.random() * 1.5, Math.sin(a) * 1.5), 0.7, 0.35, true);
    }
  }
}

// ---------- the wake: a white V that spreads and fades behind the boat, with churned water down its middle ----------
const LIFE = 2.8, MAXN = 64;
// across the wake: [where (-1 the left arm, 0 the middle, 1 the right arm, with an offset in metres), how white]
const CROSS = [[-1, 0.35, 0], [-1, 0, 1], [-1, -0.3, 0], [0, -0.55, 0], [0, 0, 0.7], [0, 0.55, 0], [1, 0.3, 0], [1, 0, 1], [1, -0.35, 0]];
class Wake {
  constructor() {
    this.pts = [];
    const nv = MAXN * CROSS.length;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nv * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(nv * 4), 4).setUsage(THREE.DynamicDrawUsage));
    const idx = [];
    for (let i = 0; i < MAXN - 1; i++) for (let j = 0; j < CROSS.length - 1; j++) {
      if (j === 2 || j === 5) continue; // the gaps between the arms and the middle
      const a = i * CROSS.length + j, b = a + CROSS.length;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
    g.setIndex(idx); g.setDrawRange(0, 0);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true }));
    this.mesh.name = 'wake'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 2;
    this.t = 0;
  }
  update(dt, boat, k) {
    const s = boat.s, P = this.pts;
    for (const p of P) p.age += dt;
    while (P.length && P[0].age > LIFE) P.shift();
    this.t += dt;
    const stern = Math.sign(s.v || 1) * -(BOAT_FILE.stern - 0.2);
    if (Math.abs(s.v) > 0.6 && this.t > 0.06) {
      this.t = 0;
      const c = Math.cos(s.h), sn = Math.sin(s.h);
      P.push({ x: s.x + stern * sn, z: s.z + stern * c, lx: c, lz: -sn, age: 0, k });
      if (P.length > MAXN) P.shift();
    }
    const g = this.mesh.geometry, pos = g.attributes.position.array, col = g.attributes.color.array, y = WATER_Y + 0.02;
    const n = P.length;
    for (let i = 0; i < n; i++) {
      const p = P[i], f = p.age / LIFE, w = 0.75 + p.age * (0.9 + p.k * 1.6), A = Math.min(1, p.k * 1.6 + 0.2) * (1 - f) ** 1.4 * Math.min(1, p.age * 8 + 0.3);
      for (let j = 0; j < CROSS.length; j++) {
        const [arm, off, wht] = CROSS[j], d = arm * w + off * (arm ? arm : 1) * (1 + p.age * 0.4), v = (i * CROSS.length + j);
        pos[v * 3] = p.x + p.lx * d; pos[v * 3 + 1] = y; pos[v * 3 + 2] = p.z + p.lz * d;
        const a = wht * A * (arm ? 0.85 : 0.75 * (1 - f) ** 1.5);
        col[v * 4] = 1; col[v * 4 + 1] = 1; col[v * 4 + 2] = 1; col[v * 4 + 3] = a;
      }
    }
    g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true;
    g.setDrawRange(0, Math.max(0, n - 1) * (CROSS.length - 3) * 6);
  }
}

// ---------- the jetty: planks on posts from the beach out over the deep water, with a rail on the far side ----------
function buildJetty() {
  const K = kit(THREE), { mat } = K, J = JETTY, g = new THREE.Group(); g.name = 'jetty';
  const plank = mat(0xc8935a, { roughness: 0.85 }), plankD = mat(0xa8743f, { roughness: 0.9 }), post = mat(0x7a5230, { roughness: 0.9 }), rope = mat(0xf2e2b8);
  g.position.set(J.x0, 0, J.z0); g.rotation.y = Math.atan2(J.dx, J.dz);
  // along +z (out to sea), across x
  const n = Math.ceil((J.len + 0.6) / 0.42);
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(J.w, 0.08, 0.38), i % 3 ? plank : plankD);
    m.position.set(0, J.y - 0.04, -0.6 + 0.21 + i * 0.42); m.receiveShadow = true; m.castShadow = true; g.add(m);
  }
  for (const sx of [-1, 1]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, J.len + 0.6), post); beam.position.set(sx * (J.w / 2 - 0.12), J.y - 0.16, J.len / 2 - 0.3); g.add(beam);
    for (let d = 0.6; d <= J.len + 0.01; d += 2.2) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 2.6, 8), post); p.position.set(sx * (J.w / 2 - 0.05), J.y - 1.1, d); p.castShadow = true; g.add(p);
      if (sx > 0 || d > J.len - 1) { const top = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.55, 8), post); top.position.set(sx * (J.w / 2 - 0.05), J.y + 0.27, d); g.add(top); }
    }
    // a rail on the sea-side (right, +x) where no boat ties up
    if (sx > 0) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, J.len - 0.4), rope); r.position.set(J.w / 2 - 0.05, J.y + 0.48, J.len / 2 + 0.3); g.add(r); }
  }
  // a mooring post by the boat with a coil of rope
  const bol = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.32, 10), post); bol.position.set(-J.w / 2 + 0.18, J.y + 0.16, J.len - 1.4); g.add(bol);
  const coil = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.035, 6, 14).rotateX(PI / 2), rope); coil.position.set(-J.w / 2 + 0.5, J.y + 0.03, J.len - 1.0); g.add(coil);
  // a little sign at the shore end
  const sp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.1, 0.08), post); sp.position.set(J.w / 2 + 0.25, J.y + 0.3, 0.2); g.add(sp);
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.4, 0.75), mat(0x3fa9f5)); board.position.set(J.w / 2 + 0.25, J.y + 0.95, 0.2); g.add(board);
  return g;
}
