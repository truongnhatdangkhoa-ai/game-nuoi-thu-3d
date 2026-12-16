// The red car on the home island: the child drives, the pet sits beside her, the wheels roll and steer, and dust
// blows up behind the back wheels. A "mod" for Rides (rides.js), like the ones in islerides.js.
// The model (made in Meshy) is 3.9 long with its front toward -x and its two seats side by side; its four wheels
// are separate pieces (wheelFL, wheelFR, wheelRL, wheelRR), each turned here about its own axle. The steering
// wheel is made here. The driver sits on the left seat (+z in the file), the pet on the right one.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { BLOCK, ZONES, WATER_Y, walkable, blocked, swimAt, standY } from './island.js';
import { SCENE_MODELS } from './models.js';

const PI = Math.PI;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
// where the car waits at the start: east of the plaza by the path, pointing east (h: world heading, +z at 0)
export const CAR_HOME = { x: 11.5, z: -0.5, h: PI / 2 };
export const CAR_SCALE = 1.0;
// the file: wheel radius and axles, the length between the axles, the seats (top of the cushion) and the wheel
export const CAR_FILE = {
  R: 0.425, base: 2.19, half: [1.9, 1.08],
  axles: { wheelFL: [-1.096, 0.425, 0.981], wheelFR: [-1.096, 0.425, -0.983], wheelRL: [1.096, 0.425, 0.981], wheelRR: [1.096, 0.425, -0.983] },
  driver: [0.6, 0.86, 0.4], pet: [0.45, 0.8, -0.4],
  wheel: { at: [0.17, 1.06, 0.4], tilt: 0.35, r: 0.14 },
};
const TOP = 6.5, BACK = 2.6, ACC = 3.2, BRAKE = 7, MAX_STEER = 0.55;

export class CarMod {
  constructor(stage, parent) {
    this.st = stage; const F = CAR_FILE, s = CAR_SCALE;
    this.root = new THREE.Group(); this.root.name = 'car'; parent.add(this.root);
    // body: the file's frame (front -x, left +z), turned so its front points along the heading
    this.body = new THREE.Group(); this.body.scale.setScalar(s); this.body.rotation.y = PI / 2; this.root.add(this.body);
    this.s = { x: CAR_HOME.x, z: CAR_HOME.z, h: CAR_HOME.h, v: 0, steer: 0, roll: 0, pitch: 0 };
    // seats: the markers face the front (file -x)
    const seat = (p) => { const m = new THREE.Object3D(); m.position.set(...p); m.rotation.y = -PI / 2; this.body.add(m); return m; };
    this.seatG = seat(F.driver); this.seatP = seat(F.pet);
    // the steering wheel on its column, tipped back toward the driver; spin turns it with the front wheels
    const W = F.wheel, dark = new THREE.MeshStandardMaterial({ color: 0x2b2b30, roughness: 0.55 }), chrome = new THREE.MeshStandardMaterial({ color: 0xd9dde4, metalness: 0.7, roughness: 0.3 });
    this.wheelG = new THREE.Group(); this.wheelG.position.set(...W.at); this.wheelG.rotation.set(-W.tilt, PI / 2, 0, 'YXZ'); this.body.add(this.wheelG);
    this.spin = new THREE.Group(); this.spin.userData.r = W.r; this.wheelG.add(this.spin);
    this.spin.add(new THREE.Mesh(new THREE.TorusGeometry(W.r, 0.024, 10, 28), dark));
    for (let i = 0; i < 3; i++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.022, W.r, 0.014), chrome); const a = PI + i * 2 * PI / 3; sp.position.set(Math.sin(a) * W.r / 2, Math.cos(a) * W.r / 2, 0); sp.rotation.z = -a; this.spin.add(sp); }
    this.spin.add(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 14).rotateX(PI / 2), chrome));
    const colLen = 0.72, col = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.03, colLen, 8).rotateX(PI / 2), dark); col.position.z = -colLen / 2 - 0.02; this.wheelG.add(col);
    for (const o of [col, ...this.spin.children]) { o.castShadow = true; }
    this.wheels = [];
    // where the car stands in the way of walkers (two circles, front and back half), kept up to date
    this.blocks = [{ x: 0, z: 0, r: 1.15 }, { x: 0, z: 0, r: 1.15 }]; BLOCK.push(...this.blocks); for (const zn of ZONES) zn.hook.block.push(...this.blocks);
    this.item = null; this.dustT = 0;
    this.place();
    this.ready = this.load();
  }
  async load() {
    const M = SCENE_MODELS.car; if (!M.data) return;
    try {
      const loader = this.st.loader || (this.st.loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder));
      const src = M.data;
      const gltf = await new Promise((res, rej) => loader.parse(src.buffer.slice(src.byteOffset, src.byteOffset + src.byteLength), '', res, rej));
      let tex = null;
      if (typeof M.texture === 'string') { tex = await new THREE.TextureLoader().loadAsync(M.texture); tex.flipY = false; }
      else if (M.texture) { tex = new THREE.DataTexture(M.texture.rgba, M.texture.size, M.texture.size, THREE.RGBAFormat); tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true; }
      if (tex) { tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; }
      const m = gltf.scene;
      m.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); if (tex) o.material.map = tex; o.material.roughness = 0.5; o.material.metalness = 0.05; o.material.needsUpdate = true; o.castShadow = true; o.receiveShadow = true; } });
      this.body.add(m); this.model = m; this.body.updateMatrixWorld(true);
      // each wheel on two pivots at its axle: steer (front wheels, about up) and roll (about the axle)
      for (const [name, at] of Object.entries(CAR_FILE.axles)) {
        const w = m.getObjectByName(name); if (!w) continue;
        const steer = new THREE.Group(); steer.position.set(...at); this.body.add(steer);
        const roll = new THREE.Group(); steer.add(roll); steer.updateMatrixWorld(true);
        roll.attach(w);
        this.wheels.push({ steer, roll, front: name[5] === 'F' });
      }
    } catch (e) { console.warn('Không tải được xe', e); }
  }
  rides() {
    this.item = { id: 'car', name: 'xe', label: 'Lái xe', entry: [0, 0], r: 1.5, face: 0, hit: [this.root] };
    this.setEntry();
    return [this.item];
  }
  // the door on the driver's side, beside the car wherever it stands
  side(d = 1.95) { const s = this.s; return [s.x + Math.cos(s.h) * d * CAR_SCALE, s.z - Math.sin(s.h) * d * CAR_SCALE]; }
  setEntry() {
    if (!this.item) return;
    const [x, z] = this.side(); this.item.entry[0] = x; this.item.entry[1] = z;
    this.item.face = this.s.h;
  }
  board(on) {
    on.girl = this.seatG; on.pet = this.seatP; on.pose = 'drive'; on.petPose = 'sit'; on.lerp = 0.8; on.petDrop = 0.04;
    on.wheel = this.spin; on.car = true; this.s.v = 0;
  }
  exit(on) {
    // out on the driver's side, or the other side, or behind
    const s = this.s, ok = (x, z) => walkable(x, z) && !swimAt(x, z) && !this.hits(x, z, 0.3);
    for (const d of [1.95, -1.95]) { const [x, z] = this.side(d); if (ok(x, z)) return { x, z, face: s.h }; }
    const bx = s.x - Math.sin(s.h) * 2.6, bz = s.z - Math.cos(s.h) * 2.6;
    return { x: bx, z: bz, face: s.h + PI };
  }
  left() { this.s.v = 0; this.s.steer = 0; this.place(); }
  // is (x, z) in the way, with the car's own circles left out
  hits(x, z, pad) {
    this.away(true); const out = blocked(x, z, pad); this.away(false);
    return out;
  }
  // can the car stand here: every corner on dry ground (any island, the road bridges) and nothing in the way
  fits(x, z, h) {
    const c = Math.cos(h), sn = Math.sin(h), [hl, hw] = CAR_FILE.half, L = hl * CAR_SCALE, Wd = hw * CAR_SCALE;
    this.away(true); let ok = true;
    // the outline: corners, the middles of the sides and the ends (what it bumps into: trees, lamps, walls, benches;
    // it drives over grass tufts and little bushes)
    for (const a of [-L, -L / 2, 0, L / 2, L]) for (const b of [-Wd, 0, Wd]) {
      if (b === 0 && Math.abs(a) < L) continue;
      const px = x + a * sn + b * c, pz = z + a * c - b * sn;
      if (!walkable(px, pz) || swimAt(px, pz) || standY(px, pz) < WATER_Y + 0.2 || blocked(px, pz, 0.04, true)) { ok = false; break; }
    }
    this.away(false);
    return ok;
  }
  // move the car's own circles far off while it looks round itself, and back
  away(on) { for (const b of this.blocks) b.x += on ? 1e6 : -1e6; }
  // the stick or the keys, turned to the camera's view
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
    // where the stick points: ahead (drive on, steering toward it) or behind (back up)
    let goal = 0, want = 0;
    if (dir != null) {
      const d = wrap(dir - s.h);
      if (Math.cos(d) > -0.55 || s.v > 1) { want = Math.max(-MAX_STEER, Math.min(MAX_STEER, d * 1.2)); goal = sp * TOP * Math.max(0.35, Math.cos(d)); }
      else { const b = wrap(d - PI); want = -Math.max(-MAX_STEER, Math.min(MAX_STEER, b * 1.2)); goal = -sp * BACK; }
    }
    s.steer += (want - s.steer) * Math.min(1, dt * 5);
    const a = goal > s.v ? (s.v < 0 ? BRAKE : ACC) : (s.v > 0 ? (goal < 0 ? BRAKE : ACC * 0.9) : ACC);
    s.v += Math.max(-a * dt, Math.min(a * dt, goal - s.v));
    // turn by the front wheels: the heading follows the arc they set
    const L = CAR_FILE.base * CAR_SCALE, nh = s.h + s.v * Math.tan(s.steer) / L * dt;
    const nx = s.x + Math.sin(nh) * s.v * dt, nz = s.z + Math.cos(nh) * s.v * dt;
    if (this.fits(nx, nz, nh)) { s.x = nx; s.z = nz; s.h = nh; }
    else if (this.fits(s.x, s.z, nh)) { s.h = nh; s.v *= 0.4; }
    else {
      // a bump: stop and bounce back a little
      if (Math.abs(s.v) > 2.5) for (let i = 0; i < 5; i++) S.spawn('star', new THREE.Vector3(s.x + Math.sin(s.h) * 2 * Math.sign(s.v), 1.1, s.z + Math.cos(s.h) * 2 * Math.sign(s.v)), new THREE.Vector3((Math.random() - 0.5) * 2.5, 1.5 + Math.random(), (Math.random() - 0.5) * 2.5), 0.6, 0.22, true);
      s.v *= -0.25;
    }
    // the body leans a little in turns and dips under the brakes
    const lat = s.v * s.v * Math.tan(s.steer) / L, lon = (goal - s.v);
    s.roll += (Math.max(-0.06, Math.min(0.06, -lat * 0.006)) - s.roll) * Math.min(1, dt * 4);
    s.pitch += (Math.max(-0.035, Math.min(0.035, -lon * 0.006)) - s.pitch) * Math.min(1, dt * 4);
    this.place(dt);
    this.dust(dt, Math.abs(goal - s.v));
    // the camera comes round behind the car while it drives
    if (Math.abs(s.v) > 1.2) S.yawT += wrap(s.h + PI - S.yawT) * Math.min(1, dt * 1.2);
    return false;
  }
  // the car at its place: the body on the ground, the wheels rolled and steered, the wheel in her hands turned
  place(dt = 0) {
    const s = this.s, y = standY(s.x, s.z);
    this.root.position.set(s.x, y, s.z); this.root.rotation.set(0, s.h, 0);
    this.body.rotation.set(s.roll, PI / 2, s.pitch, 'YXZ'); // roll about the car's length, pitch about its width
    s.rollA = (s.rollA || 0) + s.v * dt / (CAR_FILE.R * CAR_SCALE);
    for (const w of this.wheels) { w.roll.rotation.z = s.rollA; w.steer.rotation.y = w.front ? s.steer : 0; }
    this.spin.rotation.z = -s.steer * 2.6;
    this.root.updateMatrixWorld(true);
    const c = Math.cos(s.h), sn = Math.sin(s.h), d = 0.95 * CAR_SCALE;
    this.blocks[0].x = s.x + sn * d; this.blocks[0].z = s.z + c * d; this.blocks[1].x = s.x - sn * d; this.blocks[1].z = s.z - c * d;
    this.setEntry();
  }
  // dust from behind the back wheels: more the faster it goes and when it pulls away hard
  dust(dt, push) {
    const s = this.s, sp = Math.abs(s.v); if (sp < 0.8) return;
    this.dustT += dt * (sp * 3.2 + push * 2.5);
    const c = Math.cos(s.h), sn = Math.sin(s.h), back = -Math.sign(s.v) * 1.25 * CAR_SCALE;
    while (this.dustT > 1) {
      this.dustT -= 1;
      for (const side of [-0.98, 0.98]) {
        const px = s.x + sn * back + c * side * CAR_SCALE, pz = s.z + c * back - sn * side * CAR_SCALE;
        const v = new THREE.Vector3(-sn * s.v * 0.18 + (Math.random() - 0.5) * 0.7, 0.35 + Math.random() * 0.5, -c * s.v * 0.18 + (Math.random() - 0.5) * 0.7);
        this.st.spawn('dust', new THREE.Vector3(px + (Math.random() - 0.5) * 0.3, this.root.position.y + 0.15, pz + (Math.random() - 0.5) * 0.3), v, 0.8 + Math.random() * 0.5, 0.38 + Math.random() * 0.3 + sp * 0.02, true);
      }
    }
  }
}
