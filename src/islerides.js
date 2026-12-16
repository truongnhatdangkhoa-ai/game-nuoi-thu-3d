// What you can do on the fishing island and the snow island: fish from the piers and the bank, row a boat,
// ride the chair lift and snowboard down the run. Each is a "mod" that Rides (rides.js) asks about its rides:
//   rides()            the list items ({ id, name, label, entry, r, face, hit })
//   board(on, r)       set up a ride that is starting (markers, poses, its own state)
//   step(dt, on)       every frame while on it; true means it placed the girl and the pet itself
//   exit(on, r)        where she stands after getting off ({ x, z, face }), or null to stay where she is
//   update(dt, on)     every frame, ridden or not; hint(on), press(on), picked(r, obj), tap(on, ray), left(on)
import * as THREE from 'three';
import { FK, FISH_SPOTS_AT, BOAT_HOME, BOAT_ENTRY, boatFree, KOI_COLS, FX, FZ } from './fishisle.js';
import { SX, SZ, snowY, LIFT, LIFT_BOARD, LIFT_EXIT, SKI_START, GATES, FINISH_X, COLORS, COLOR_NAMES, liftAt } from './snowisle.js';
import { SNOW, FISH, islandU, blocked } from './island.js';
import { kit } from './pets.js';

const PI = Math.PI, G = 9.8;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
const UP = new THREE.Vector3(0, 1, 0);
// the stick or the keys, turned to the camera's view: { sp: 0..1, dir: world angle or null }
function steer(S) {
  const w = S.walk, k = w.keys;
  const fx = w.move.y + (k.has('up') ? 1 : 0) - (k.has('down') ? 1 : 0), rx = w.move.x + (k.has('right') ? 1 : 0) - (k.has('left') ? 1 : 0);
  const sy = Math.sin(S.yaw), cy = Math.cos(S.yaw), dx = -fx * sy + rx * cy, dz = -fx * cy - rx * sy;
  const sp = Math.min(1, Math.hypot(fx, rx));
  return { sp, dir: sp > 0.15 ? Math.atan2(dx, dz) : null };
}
const marker = (parent, x, y, z, face) => { const m = new THREE.Object3D(); m.position.set(x, y, z); m.rotation.y = face; parent.add(m); return m; };

// ================= the fishing island =================
export class FishMod {
  constructor(stage, isle) {
    this.st = stage; this.isle = isle; const ud = isle.userData;
    this.boats = ud.boats; this.fishes = ud.fishes; this.swim = ud.swim; this.live = ud.live;
    const K = kit(THREE), { mk, mat, S, Cy } = K;
    // the rod, the line and the float, shown while she fishes
    this.rod = new THREE.Group(); this.rod.visible = false; this.live.add(this.rod);
    const rodLen = 2.3; this.rodLen = rodLen;
    mk(this.rod, Cy(0.012, 0.03, rodLen, 6), mat(0x2f62d8, { roughness: 0.4 }), [0, 0, rodLen / 2]).rotation.x = PI / 2;
    mk(this.rod, Cy(0.036, 0.042, 0.62, 8), mat(0x3a2a20), [0, 0, 0.24]).rotation.x = PI / 2; // the handle, long enough for both hands
    mk(this.rod, Cy(0.05, 0.05, 0.05, 10), mat(0xc9ccd4, { metalness: 0.6 }), [0.06, -0.03, 0.32]).rotation.z = PI / 2;
    const n = 14, pos = new Float32Array(n * 3); this.lineN = n;
    this.line = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 }));
    this.line.frustumCulled = false; this.line.visible = false; this.live.add(this.line);
    this.bob = new THREE.Group(); this.bob.visible = false; this.live.add(this.bob);
    mk(this.bob, S(0.08, 12, 8), mat(0xe8484f), [0, 0.04, 0]); mk(this.bob, S(0.08, 12, 8), mat(0xffffff), [0, -0.02, 0], null, [1, 0.6, 1]);
    mk(this.bob, Cy(0.012, 0.012, 0.16, 5), mat(0x222222), [0, 0.16, 0]);
    // what comes up on the line: a fish of each colour, or a little chest
    this.caught = new THREE.Group(); this.caught.visible = false; this.live.add(this.caught);
    this.chest = new THREE.Group(); mk(this.chest, new THREE.BoxGeometry(0.42, 0.28, 0.3), mat(0x9a5a2a), [0, 0, 0]); mk(this.chest, new THREE.BoxGeometry(0.44, 0.06, 0.32), mat(0xffd23f, { metalness: 0.5, roughness: 0.3 }), [0, 0.1, 0]);
    this.caught.add(this.chest);
    this.fishBody = new THREE.Group(); this.caught.add(this.fishBody);
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), mat(0xff7a3a, { roughness: 0.45 })); body.scale.set(0.75, 0.6, 1.6);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.24, 8), mat(0xff7a3a, { roughness: 0.5 })); tail.position.set(0, 0, -0.32); tail.rotation.x = -PI / 2; tail.scale.set(1, 1, 0.25);
    this.fishBody.add(body, tail); this.fishMat = body.material;
    this.fishBody.rotation.x = PI / 2; // hangs head up from the hook
  }
  rides() {
    const out = FISH_SPOTS_AT.map((s, i) => ({ id: 'fish', i, name: 'câu cá', label: 'Câu cá', entry: [s.x, s.z], r: 1.25, face: s.face, spot: s }));
    BOAT_HOME.forEach((b, i) => out.push({ id: 'boat', i, name: 'thuyền', label: 'Chèo thuyền', entry: [BOAT_ENTRY.x + (i ? -0.45 : 0.45), BOAT_ENTRY.z], r: 1.3, face: PI, hit: [this.boats[i]], boat: this.boats[i] }));
    return out;
  }
  board(on, r) {
    const S = this.st;
    if (r.id === 'boat') {
      const b = r.boat, st = b.userData.st;
      if (st.used) { on.taken = true; }
      st.used = true; st.v = 0; on.boat = b; on.girl = b.userData.girl; on.pet = b.userData.pet; on.pose = 'row'; on.petPose = 'sit'; on.lerp = 0.9; on.rowPh = 0;
      return;
    }
    // fishing: stand at the spot facing the water, the pet sits beside her
    const s = r.spot, y = S.standAt(s.x, s.z);
    const rx = Math.cos(s.face), rz = -Math.sin(s.face); // her right
    on.girl = marker(this.live, s.x, y + 0.5, s.z, s.face);
    const px = s.x + rx * 0.85 - Math.sin(s.face) * 0.25, pz = s.z + rz * 0.85 - Math.cos(s.face) * 0.25;
    on.pet = marker(this.live, px, S.standAt(px, pz), pz, s.face); on.petDrop = 0;
    on.temp = [on.girl, on.pet];
    on.pose = null; on.petPose = 'sit'; on.lerp = 0.5; on.walkAway = true;
    on.fishing = 'hold';
    on.f = { phase: 'ready', t: 0, wait: 0, fish: null, grade: 0, tx: s.tx, tz: s.tz, by: FK.lake.y, catch: null };
  }
  exit(on, r) {
    if (r.id === 'boat') return { x: BOAT_ENTRY.x + (r.i ? -0.35 : 0.35), z: BOAT_ENTRY.z + 0.6, face: 0 };
    return null;
  }
  left(on) {
    if (on.boat) { const st = on.boat.userData.st, h = st.home; st.x = h.x; st.z = h.z; st.h = h.h; st.v = 0; st.used = false; this.rowOars(on.boat, 0, 0); }
    if (on.f) { if (on.f.fish) on.f.fish.userData.st.chase = null; this.rod.visible = this.line.visible = this.bob.visible = this.caught.visible = false; }
  }
  hint(on) {
    const f = on.f; if (!f) return undefined;
    if (on.t < on.lerp) return null;
    return { ready: 'Thả câu', cast: 'Thu cần', wait: 'Thu cần', bite: 'Kéo cá!', reel: null, back: null }[f.phase];
  }
  press(on) {
    const f = on.f; if (!f) return false;
    const S = this.st;
    if (on.t < on.lerp) return true;
    if (f.phase === 'ready') {
      const ok = S.onFish ? S.onFish('cast') : true;
      if (ok) { f.phase = 'cast'; f.t = 0; f.wait = 1.2 + Math.random() * 2.5; f.chaseT = 0; }
    } else if (f.phase === 'wait' || f.phase === 'cast') { this.letGo(f); f.phase = 'back'; f.t = 0; }
    else if (f.phase === 'bite') {
      const rt = f.t; f.grade = rt < 0.45 ? 2 : rt < 0.9 ? 1 : 0;
      const res = S.onFish ? S.onFish('land', f.grade) : { catch: 'small' };
      f.catch = res && res.catch || 'small';
      if (f.fish) { const st = f.fish.userData.st; this.fishMat.color.copy(f.fish.children.find(o => o.isMesh).material.color); st.chase = null; st.gone = 7; f.fish.visible = false; }
      f.fish = null; f.phase = 'reel'; f.t = 0; on.fishing = 'reel';
    }
    return true;
  }
  letGo(f) { if (f.fish) { f.fish.userData.st.chase = null; f.fish.userData.st.wait = 0; f.fish = null; } }
  // the oars swing round and dip with each pull
  rowOars(b, ph, k) {
    for (const o of b.userData.oars) { const s = o.userData.s; o.rotation.set(0, -s * (0.15 + Math.cos(ph) * 0.55 * k), s * (Math.sin(ph) > 0 ? 0.32 : -0.05) * k + s * 0.12); }
  }
  step(dt, on) {
    const S = this.st;
    if (on.boat) {
      const b = on.boat, st = b.userData.st;
      const { sp, dir } = on.t < on.lerp ? { sp: 0, dir: null } : steer(S);
      let goal = 0;
      if (dir != null) { const d = wrap(dir - st.h); st.h += Math.max(-1.4 * dt, Math.min(1.4 * dt, d)); goal = sp * 2.6 * Math.max(0, Math.cos(d)); if (Math.cos(d) < -0.3) goal = -0.8 * sp; }
      st.v += (goal - st.v) * Math.min(1, dt * 1.2);
      const nx = st.x + Math.sin(st.h) * st.v * dt, nz = st.z + Math.cos(st.h) * st.v * dt;
      if (boatFree(nx, nz) || !boatFree(st.x, st.z)) { st.x = nx; st.z = nz; } else st.v *= -0.3;
      const pulling = Math.abs(goal) > 0.05;
      on.rowPh += dt * (pulling ? 2.2 + Math.abs(st.v) * 1.2 : 0); on.rowK = (on.rowK || 0) + ((pulling ? 1 : 0) - (on.rowK || 0)) * Math.min(1, dt * 3);
      this.rowOars(b, on.rowPh, on.rowK);
      b.position.set(st.x, FK.lake.y - 0.02, st.z); b.rotation.y = st.h; b.updateMatrixWorld(true);
      // a little wake behind
      if (Math.abs(st.v) > 0.6 && Math.random() < dt * 12) S.spawn('drop', new THREE.Vector3(st.x - Math.sin(st.h) * 1.4, FK.lake.y + 0.05, st.z - Math.cos(st.h) * 1.4), new THREE.Vector3((Math.random() - 0.5) * 0.6, 0.5 + Math.random() * 0.4, (Math.random() - 0.5) * 0.6), 0.5, 0.09, true);
      return false;
    }
    const f = on.f; if (!f) return false;
    // seat her at the spot first, then work the rod
    S.rides.seat(on.girl, on.pet, on.t / on.lerp);
    if (on.t < on.lerp) return true;
    f.t += dt;
    const P = S.player, face = on.r.face, fx = Math.sin(face), fz = Math.cos(face);
    // the butt of the rod: in front of her tummy, a little to her right; the rod points out over the water and
    // both her hands hold its handle (the stage closes them on it)
    // (where her arms reach: CharAnim's hold; the right hand is a few centimetres up the handle)
    const hold = (S.heroAnim && S.heroAnim.hold) || { x: -0.06, y: 0.95, z: 0.24 };
    const hx = P.position.x + fx * hold.z + Math.cos(face) * hold.x, hy = P.position.y + hold.y, hz = P.position.z + fz * hold.z - Math.sin(face) * hold.x;
    let pitch = 0.62;
    if (f.phase === 'cast') pitch = f.t < 0.25 ? 0.62 + f.t / 0.25 * 0.7 : Math.max(0.45, 1.32 - (f.t - 0.25) * 4);
    if (f.phase === 'bite') pitch = 0.5 + Math.sin(f.t * 22) * 0.05;
    if (f.phase === 'reel') pitch = 0.62 + Math.min(1, f.t / 0.5) * 0.55;
    this.rod.visible = true; this.rod.position.set(hx, hy, hz);
    _e.set(-pitch, face, 0); this.rod.quaternion.setFromEuler(_e);
    const tip = _v.set(0, 0, this.rodLen).applyQuaternion(this.rod.quaternion).add(this.rod.position);
    // where the float is
    const wy = FK.lake.y, bob = this.bob; let bx = tip.x, by = tip.y - 0.4, bz = tip.z, slack = 0.15, showBob = true;
    if (f.phase === 'ready') { by = tip.y - 0.5; slack = 0; }
    else if (f.phase === 'cast') {
      const k = Math.min(1, Math.max(0, (f.t - 0.25) / 0.65));
      bx = tip.x + (f.tx - tip.x) * k; bz = tip.z + (f.tz - tip.z) * k; by = tip.y + (wy - tip.y) * k + Math.sin(k * PI) * 1.4;
      if (k >= 1) { f.phase = 'wait'; f.t = 0; for (let i = 0; i < 8; i++) { const a = Math.random() * PI * 2; S.spawn('drop', new THREE.Vector3(f.tx, wy + 0.05, f.tz), new THREE.Vector3(Math.cos(a) * 0.6, 1 + Math.random() * 0.6, Math.sin(a) * 0.6), 0.5, 0.08, true); } }
    } else if (f.phase === 'wait' || f.phase === 'bite') {
      bx = f.tx; bz = f.tz; by = wy + Math.sin(this.st.t * 2.2) * 0.015;
      if (f.phase === 'wait') {
        f.wait -= dt;
        if (f.wait <= 0 && !f.fish) {
          // the nearest fish swims over to the float
          let best = null, bd = 1e9;
          for (const k of this.fishes) { const s = k.userData.st; if (s.gone > 0 || s.chase) continue; const d = Math.hypot(s.x - f.tx, s.z - f.tz); if (d < bd) { bd = d; best = k; } }
          if (best) { f.fish = best; best.userData.st.chase = { x: f.tx, z: f.tz }; f.chaseT = 0; }
        }
        if (f.fish) {
          f.chaseT += dt; const s = f.fish.userData.st;
          if (Math.hypot(s.x - f.tx, s.z - f.tz) < 0.4) { f.phase = 'bite'; f.t = 0; on.fishing = 'bite'; if (S.onFishBite) S.onFishBite(); }
          else if (f.chaseT > 14) { this.letGo(f); f.wait = 0.5; }
        }
      } else {
        // a bite: the float bobs under
        by = wy - 0.06 - Math.abs(Math.sin(f.t * 14)) * 0.1;
        if (Math.random() < dt * 14) S.spawn('drop', new THREE.Vector3(f.tx, wy + 0.04, f.tz), new THREE.Vector3((Math.random() - 0.5) * 0.8, 0.8 + Math.random() * 0.5, (Math.random() - 0.5) * 0.8), 0.4, 0.06, true);
        if (f.t > 1.6) { // too slow: it got away
          if (S.onFish) S.onFish('land', -1);
          if (f.fish) { const s = f.fish.userData.st; s.chase = null; s.h += PI; s.v = 1.2; s.wait = 0; }
          f.fish = null; f.phase = 'back'; f.t = 0; on.fishing = 'hold';
        }
      }
    } else if (f.phase === 'reel') {
      // up out of the water and swinging in to her
      const k = Math.min(1, f.t / 0.9), e = k * k * (3 - 2 * k);
      bx = f.tx + (tip.x - f.tx) * e; bz = f.tz + (tip.z - f.tz) * e; by = wy + (tip.y - 0.6 - wy) * e + Math.sin(e * PI) * 0.8;
      this.caught.visible = true; this.chest.visible = f.catch === 'chest'; this.fishBody.visible = f.catch !== 'chest';
      const sc = f.catch === 'big' ? 1.5 : f.catch === 'carp' ? 1.3 : 1;
      if (f.catch === 'carp') this.fishMat.color.set(0xffc23a);
      this.fishBody.scale.setScalar(sc);
      this.caught.position.set(bx, by - 0.28 * sc, bz); this.fishBody.rotation.y = Math.sin(this.st.t * 20) * 0.5;
      if (k < 0.3 && Math.random() < dt * 20) S.spawn('drop', new THREE.Vector3(bx, wy + 0.05, bz), new THREE.Vector3((Math.random() - 0.5) * 1.2, 1.4 + Math.random(), (Math.random() - 0.5) * 1.2), 0.6, 0.1, true);
      if (f.t > 2.0) { this.caught.visible = false; f.phase = 'ready'; f.t = 0; on.fishing = 'hold'; for (let i = 0; i < 6; i++) S.spawn('star', new THREE.Vector3(bx, by, bz), new THREE.Vector3((Math.random() - 0.5) * 2, 1.2 + Math.random(), (Math.random() - 0.5) * 2), 0.7, 0.2, true); }
      showBob = f.t < 0.9;
    } else if (f.phase === 'back') {
      const k = Math.min(1, f.t / 0.5); bx = f.tx + (tip.x - f.tx) * k; bz = f.tz + (tip.z - f.tz) * k; by = wy + (tip.y - 0.5 - wy) * k;
      if (k >= 1) { f.phase = 'ready'; f.t = 0; }
    }
    bob.visible = showBob; bob.position.set(bx, by, bz);
    // the line: from the tip to the float, sagging a little when slack
    const a = this.line.geometry.attributes.position.array, n = this.lineN;
    for (let i = 0; i < n; i++) { const t = i / (n - 1); a[i * 3] = tip.x + (bx - tip.x) * t; a[i * 3 + 1] = tip.y + (by + 0.08 - tip.y) * t - Math.sin(t * PI) * slack * (f.phase === 'cast' ? 0 : 1); a[i * 3 + 2] = tip.z + (bz - tip.z) * t; }
    this.line.geometry.attributes.position.needsUpdate = true; this.line.visible = true;
    return true;
  }
  update(dt, on) {
    // the koi and the ducks are small: draw them only when the camera is on or near the fishing island
    const c = this.st.camera && this.st.camera.position;
    if (c && this.swim) this.swim.visible = islandU(FISH, c.x, c.z) < 1.7;
    // a boat that is not being rowed drifts back to its mooring line slowly (it never does, but keep it still)
    for (const b of this.boats) { const st = b.userData.st; if (on && on.boat === b) continue; if (!st.used) { st.x += (st.home.x - st.x) * Math.min(1, dt * 0.5); st.z += (st.home.z - st.z) * Math.min(1, dt * 0.5); } }
  }
}

// ================= the snow island =================
export class SnowMod {
  constructor(stage, isle) {
    this.st = stage; this.isle = isle; const ud = isle.userData;
    this.lift = ud.lift; this.chairs = ud.chairs; this.flakes = ud.flakes; this.boardM = ud.board; this.sled = ud.sled; this.live = ud.live;
    this.want = null;
    this.hUp = Math.atan2(LIFT.d.x, LIFT.d.z);
    if (this.flakes.parent !== stage.scene && stage.scene) stage.scene.add(this.flakes);
  }
  rides() {
    return [
      { id: 'lift', name: 'cáp treo', label: 'Đi cáp treo', entry: [LIFT_BOARD.x, LIFT_BOARD.z], r: 2.4, face: this.hUp, hit: this.chairs },
      { id: 'ski', name: 'trượt tuyết', label: 'Trượt tuyết', entry: [SKI_START.x - 0.2, SKI_START.z - 1.2], r: 3.0, face: -PI / 2 },
    ];
  }
  picked(r, obj) {
    if (r.id !== 'lift') return;
    for (let o = obj; o; o = o.parent) if (this.chairs.includes(o)) { this.want = o.userData.color; return; }
  }
  // tapping a chair while waiting picks its colour
  tap(on, ray) {
    if (on.r.id !== 'lift' || on.phase !== 'wait') return false;
    const h = ray.intersectObjects(this.chairs, true)[0]; if (!h) return false;
    for (let o = h.object; o; o = o.parent) if (this.chairs.includes(o)) { on.want = o.userData.color; this.say(`Chờ ghế màu ${COLOR_NAMES[COLORS.indexOf(on.want)]} nhé`); return 'ride'; }
    return false;
  }
  say(m) { if (this.st.onSay) this.st.onSay(m); }
  board(on, r) {
    const S = this.st;
    if (r.id === 'lift') {
      on.phase = 'wait'; on.want = this.want; this.want = null; on.pose = null; on.petPose = 'sit'; on.lerp = 0.6;
      const x = LIFT_BOARD.x, z = LIFT_BOARD.z, y = S.standAt(x, z);
      const rx = Math.cos(this.hUp), rz = -Math.sin(this.hUp);
      on.girl = marker(this.live, x, y + 0.5, z, this.hUp + PI);
      on.pet = marker(this.live, x - rx * 0.8, S.standAt(x - rx * 0.8, z - rz * 0.8), z - rz * 0.8, this.hUp + PI); on.petDrop = 0;
      on.temp = [on.girl, on.pet];
      return;
    }
    if (r.id === 'ski') {
      const x = SKI_START.x, z = SKI_START.z, y = snowY(x, z);
      on.pose = 'board'; on.petPose = 'sit'; on.lerp = 0.5; on.board = { lean: 0, air: false };
      on.k = { x, z, y, vy: 0, h: SKI_START.h, v: 0.6, air: false, lean: 0, trail: [{ x, y, z, h: SKI_START.h, d: 0 }], dist: 0, gates: 0, time: 0, done: false, stop: 0, prevX: x - SX };
      on.cam = { pitchT: S.pitchT, distT: S.distT };
      this.boardM.visible = true; this.sled.visible = true;
    }
  }
  exit(on, r) {
    if (r.id === 'lift') return on.phase === 'ride' ? { x: LIFT_EXIT.x, z: LIFT_EXIT.z, face: Math.atan2(SKI_START.x - LIFT_EXIT.x, SKI_START.z - LIFT_EXIT.z) } : { x: r.entry[0] + 0.8, z: r.entry[1] - 0.8, face: this.hUp + PI };
    return null;
  }
  left(on) {
    const S = this.st;
    if (on.k) { this.boardM.visible = false; this.sled.visible = false; S.pitchT = on.cam.pitchT; S.distT = on.cam.distT; S.playerBody.rotation.set(0, 0, 0); }
    if (on.r.id === 'lift' && on.phase === 'ride') this.say('Lên tới đỉnh rồi! Bấm "Trượt tuyết" để trượt xuống nhé');
  }
  hint(on) {
    if (on.r.id === 'lift') return on.phase === 'wait' ? 'Thôi' : null;
    if (on.r.id === 'ski') return on.k.done ? null : 'Dừng trượt';
    return undefined;
  }
  update(dt, on) {
    this.lift.step(dt);
    // snow falls round the camera while it is over the snow island
    const c = this.st.camera && this.st.camera.position;
    if (c) { const near = islandU(SNOW, c.x, c.z) < 1.5; this.flakes.visible = near; if (near) this.flakes.position.set(c.x, 0, c.z); }
  }
  step(dt, on) {
    if (on.r.id === 'lift') return this.stepLift(dt, on);
    if (on.r.id === 'ski') return this.stepSki(dt, on);
    return false;
  }
  stepLift(dt, on) {
    const S = this.st;
    if (on.phase === 'wait') {
      if (on.t > on.lerp) {
        // the next chair (of the picked colour) coming round to her
        for (const c of this.chairs) {
          const s = c.userData.s; if (s < 0.4 || s > 1.4) continue;
          if (on.want != null && c.userData.color !== on.want) continue;
          if (c.userData.kids) continue; // a chair the children already sit on
          on.phase = 'ride'; on.chair = c; on.girl = c.userData.girl; on.pet = c.userData.pet; on.pose = 'chair'; on.petPose = 'sit'; on.petDrop = undefined;
          on.from = { g: S.player.position.clone(), gq: S.player.quaternion.clone(), p: S.pen.position.clone(), pq: S.pen.quaternion.clone() };
          on.t = 0; on.lerp = 0.55; on.canLeave = false;
          break;
        }
      }
      return false;
    }
    // riding up: off at the top
    if (on.chair.userData.s > LIFT.L - 0.5 && on.chair.userData.s < LIFT.L + 2) { S.rides.leave(); return true; }
    return false;
  }
  stepSki(dt, on) {
    const S = this.st, k = on.k, P = S.player;
    dt = Math.min(dt, 0.05);
    const blend = Math.min(1, on.t / on.lerp);
    if (blend >= 1 && !k.done) k.time += dt;
    // steering: the stick, turned to the camera's view (the camera sits behind her)
    const { sp, dir } = blend < 1 ? { sp: 0, dir: null } : steer(S);
    let turn = 0;
    if (k.done) { k.v = Math.max(0, k.v - 5 * dt); }
    else {
      if (dir != null) { const d = wrap(dir - k.h); turn = Math.max(-1.8 * dt, Math.min(1.8 * dt, d)); }
      else {
        // let go of the stick: she slowly turns down the hill
        const gx = snowY(k.x + 0.6, k.z) - snowY(k.x - 0.6, k.z), gz = snowY(k.x, k.z + 0.6) - snowY(k.x, k.z - 0.6);
        if (Math.hypot(gx, gz) > 0.05) { const down = Math.atan2(-gx, -gz), d = wrap(down - k.h); turn = Math.max(-0.35 * dt, Math.min(0.35 * dt, d)); }
      }
      k.h += turn;
      // round at the edge of the island
      if (islandU(SNOW, k.x, k.z) > 0.86) { const back = Math.atan2(SX - k.x, SZ - k.z), d = wrap(back - k.h); k.h += Math.max(-3 * dt, Math.min(3 * dt, d)); k.v *= 1 - dt * 1.5; }
      if (!k.air) {
        const g0 = snowY(k.x, k.z), ahead = snowY(k.x + Math.sin(k.h) * 0.5, k.z + Math.cos(k.h) * 0.5), slope = (g0 - ahead) / 0.5;
        let acc = G * slope * 0.62 - 0.35 - 0.016 * k.v * k.v - Math.abs(turn / dt) * k.v * 0.12;
        if (sp > 0.15 && slope < 0.1) acc += 1.8 * sp * Math.max(0, Math.cos(wrap((dir ?? k.h) - k.h))); // pushing along on the flat
        else if (blend >= 1 && slope < 0.08 && k.v < 2.2) acc += 1.4; // and kicking off by herself when the snow is flat
        k.v = Math.max(0, Math.min(11, k.v + acc * dt));
      }
    }
    k.lean += (Math.max(-1, Math.min(1, (turn / dt) * 0.55)) - k.lean) * Math.min(1, dt * 6);
    // move, bumping off trees and poles
    const nx = k.x + Math.sin(k.h) * k.v * dt, nz = k.z + Math.cos(k.h) * k.v * dt;
    if (!k.air && blocked(nx, nz, 0.3)) {
      k.v *= 0.3; k.h += PI * 0.6 * (Math.random() < 0.5 ? -1 : 1);
      for (let i = 0; i < 6; i++) S.spawn('star', new THREE.Vector3(k.x, k.y + 1.2, k.z), new THREE.Vector3((Math.random() - 0.5) * 2.5, 1.5 + Math.random(), (Math.random() - 0.5) * 2.5), 0.6, 0.22, true);
    } else { k.x = nx; k.z = nz; }
    // up and down: on the snow, or flying off the jump
    const gN = snowY(k.x, k.z);
    if (k.air) {
      k.vy -= G * dt; k.y += k.vy * dt;
      if (k.y <= gN) { k.y = gN; k.air = false; k.vy = 0; this.puff(k, 5); }
    } else {
      const pred = k.y + k.vy * dt - 0.5 * G * dt * dt;
      if (k.v > 3 && pred > gN + 0.03 && k.vy > 0.3) { k.air = true; k.y = pred; k.vy -= G * dt; if (!k.jumped) { k.jumped = true; } k.jumps = (k.jumps || 0) + 1; }
      else { k.vy = (gN - k.y) / Math.max(dt, 1e-3); k.y = gN; }
    }
    // the slalom gates and the finish
    const lx = k.x - SX, lz = k.z - SZ;
    for (const g of GATES) if (k.prevX > g.x && lx <= g.x) {
      if (Math.abs(lz - g.z) < g.w / 2) { k.gates++; for (let i = 0; i < 8; i++) S.spawn('sparkle', new THREE.Vector3(k.x, k.y + 1.0, k.z), new THREE.Vector3((Math.random() - 0.5) * 2, 1 + Math.random(), (Math.random() - 0.5) * 2), 0.8, 0.2, true); }
    }
    if (!k.done && k.prevX > FINISH_X && lx <= FINISH_X) {
      k.done = true;
      this.say(`Về đích sau ${k.time.toFixed(1)} giây, qua ${k.gates}/${GATES.length} cổng cờ${k.jumps ? ', bay qua dốc nhảy' : ''}!`);
      for (let i = 0; i < 20; i++) S.spawn('star', new THREE.Vector3(k.x, k.y + 1.5, k.z), new THREE.Vector3((Math.random() - 0.5) * 3, 2 + Math.random() * 1.5, (Math.random() - 0.5) * 3), 1, 0.25, true);
    }
    k.prevX = lx;
    if (k.done && k.v <= 0.05) { S.rides.leave(); return true; }
    // snow sprays off the board in turns and at speed
    if (!k.air && k.v > 2.5 && Math.random() < dt * (2 + Math.abs(k.lean) * 6)) this.puff(k, 1);
    // the trail the sled follows
    const last = k.trail[k.trail.length - 1], step = Math.hypot(k.x - last.x, k.z - last.z);
    if (step > 0.15) { k.dist += step; k.trail.push({ x: k.x, y: k.y, z: k.z, h: k.h, d: k.dist }); if (k.trail.length > 200) k.trail.shift(); }
    // place her (blending in from where she stood), the board under her feet
    const slopeA = Math.atan2(snowY(k.x - Math.sin(k.h) * 0.4, k.z - Math.cos(k.h) * 0.4) - snowY(k.x + Math.sin(k.h) * 0.4, k.z + Math.cos(k.h) * 0.4), 0.8);
    _v.set(k.x, k.y + 0.07, k.z);
    _e.set(0, k.h - PI / 2, 0); _q.setFromEuler(_e);
    if (blend < 1) { const e = blend * blend * (3 - 2 * blend); P.position.lerpVectors(on.from.g, _v, e); P.quaternion.slerpQuaternions(on.from.gq, _q, e); }
    else { P.position.copy(_v); P.quaternion.copy(_q); }
    S.playerBody.rotation.set(0, 0, -k.lean * 0.25);
    on.board.lean = k.lean; on.board.air = k.air;
    this.boardM.position.set(k.x, k.y + (k.air ? 0 : 0.01), k.z); this.boardM.rotation.set(k.air ? -0.15 : slopeA, k.h, k.lean * 0.3, 'YXZ');
    // the pet on its sled, a little way back along the trail
    const want = k.dist - 2.3; let p = k.trail[0];
    for (let i = k.trail.length - 1; i >= 0; i--) if (k.trail[i].d <= want) { p = k.trail[i]; break; }
    const sy = snowY(p.x, p.z);
    this.sled.position.set(p.x, sy, p.z); this.sled.rotation.set(0, p.h, 0, 'YXZ');
    this.sled.updateMatrixWorld(true); this.sled.userData.seat.getWorldPosition(_w);
    if (blend < 1) S.pen.position.lerpVectors(on.from.p, _w, blend); else S.pen.position.copy(_w);
    S.pen.quaternion.setFromEuler(_e.set(0, p.h, 0)); S.petRoot.rotation.y = 0;
    P.updateMatrixWorld(); S.pen.updateMatrixWorld();
    // the camera follows behind her, a little above
    const yawGoal = k.h + PI; S.yawT += wrap(yawGoal - S.yawT);
    S.pitchT = 0.42; S.distT = Math.min(S.distT, 9);
    return true;
  }
  puff(k, n) {
    for (let i = 0; i < n; i++) this.st.spawn('puff', new THREE.Vector3(k.x - Math.sin(k.h) * 0.5 + (Math.random() - 0.5) * 0.4, k.y + 0.15, k.z - Math.cos(k.h) * 0.5 + (Math.random() - 0.5) * 0.4), new THREE.Vector3((Math.random() - 0.5) * 1.2, 0.5 + Math.random() * 0.5, (Math.random() - 0.5) * 1.2), 0.7, 0.35 + Math.random() * 0.25, true);
  }
}
