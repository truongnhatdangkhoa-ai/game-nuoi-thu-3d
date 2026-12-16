// The rides on the amusement island: what each one does on its own (the wheel turns, the cars drive about),
// and how the girl and her pet get on, ride and get off. Stage calls update() every frame.
import * as THREE from 'three';
import { trackAt } from './track.js';
import { PK, PX, PZ, COASTER, TRAIN, SLIDE, STAIR, stairAt, LOUNGERS } from './park.js';

const PI = Math.PI, G = 9.8;
const wx = x => PX + x, wz = z => PZ + z;
const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const basis = (t, u, s) => _m.makeBasis(_s.copy(s).negate(), u, t);
const yawQ = (a, q = new THREE.Quaternion()) => q.setFromAxisAngle(UP, a);
// how far the hips sit above the feet: the seat marker is the top of the seat
const DROP = { girl: 0.5, pet: 0.3 };
// which end of the lounger model is its back rest (+1: model +x)
const LOUNGE_HEAD = 1;

export class Rides {
  constructor(stage, park, mods = []) {
    this.st = stage; this.park = park; const ud = park.userData; this.mods = mods;
    this.on = null; this.t = 0;
    this.coast = { d: TRAIN.park, v: 0, run: false };
    this.ferris = ud.ferris; this.cups = ud.cups; this.carousel = ud.carousel; this.arena = ud.arena; this.train = ud.train;
    const F = PK.ferris, A = PK.arena, Q = PK.teacups, K = PK.carousel, T = PK.tower, st = PK.station;
    // each ride: where you get on (entry), the name on the button, what can be tapped
    this.list = [
      { id: 'coaster', name: 'tàu lượn', entry: [wx(st.x + 0.1), wz(st.z1 - 1.2)], r: 2.4, hit: ud.train.cars, face: -PI / 2 },
      { id: 'slide', name: 'cầu trượt', entry: [wx(T.x) + Math.sin(STAIR.a0) * 2.3, wz(T.z) + Math.cos(STAIR.a0) * 2.3], r: 2.0, face: -PI / 2 },
      { id: 'ferris', name: 'vòng đu quay', entry: [wx(F.x - 3.2), wz(F.z)], r: 2.4, hit: [ud.ferris.wheel, ...ud.ferris.cabins], face: PI / 2 },
      { id: 'carousel', name: 'ngựa xoay', entry: [wx(K.x - K.r - 1.1), wz(K.z)], r: 2.6, hit: [ud.carousel.group], face: PI / 2 },
      { id: 'cups', name: 'tách trà xoay', entry: [wx(Q.x - Q.r - 0.9), wz(Q.z)], r: 2.4, hit: [ud.cups.turn], face: PI / 2 },
      { id: 'bumper', name: 'xe điện đụng', entry: [wx(A.gate), wz(A.z - A.hd) - 1.0], r: 2.3, hit: ud.arena.cars, face: 0 },
      ...LOUNGERS.map((l, i) => ({ id: 'lounger', i, name: 'ghế nằm', entry: [l.x, l.z + 1.1], r: 1.3, lounger: l, face: PI })),
    ];
    // the rides of the other islands (islerides.js)
    for (const m of mods) for (const r of m.rides()) { r.mod = m; this.list.push(r); }
    // bumper cars: all but the first drive about by themselves
    for (const c of this.arena.cars) { const s = c.userData.st; s.tx = s.x; s.tz = s.z; s.wander = Math.random() * 3; c.position.set(s.x, 0.08, s.z); c.rotation.y = s.h; }
    this.ferris.place();
    this.placeTrain();
  }

  // ---------- the button: what pressing it would do ----------
  near() {
    if (this.on) return null;
    const p = this.st.leadObj().position;
    let best = null, bd = 1e9;
    for (const r of this.list) { const d = Math.hypot(p.x - r.entry[0], p.z - r.entry[1]); if (d < r.r && d < bd) { bd = d; best = r; } }
    return best;
  }
  hint() {
    const on = this.on;
    if (on) { const m = on.r.mod, h = m && m.hint ? m.hint(on) : undefined; if (h !== undefined) return h; return on.canLeave ? 'Xuống' : null; }
    const r = this.near();
    return r ? (r.label || (r.lounger ? 'Nằm ghế' : 'Chơi ' + r.name)) : null;
  }
  press() {
    const on = this.on;
    if (on) { const m = on.r.mod; if (m && m.press && m.press(on)) return; if (on.canLeave) this.leave(); return; }
    const r = this.near(); if (r) this.board(r);
  }
  // a tap on a ride walks there and gets on
  tapHit(ray) {
    if (this.on) return false;
    for (const r of this.list) {
      if (!r.hit) continue;
      const h = ray.intersectObjects(r.hit, true)[0]; if (!h) continue;
      if (r.mod && r.mod.picked) r.mod.picked(r, h.object);
      return this.walkTo(r);
    }
    return false;
  }
  // a tap while on a ride (picking a chair's colour while waiting for it)
  tapRiding(ray) { const on = this.on, m = on && on.r.mod; return m && m.tap ? m.tap(on, ray) : false; }
  tapGround(x, z) {
    if (this.on) return false;
    for (const r of this.list) if (Math.hypot(x - r.entry[0], z - r.entry[1]) < 1.2) return this.walkTo(r);
    return false;
  }
  walkTo(r) { return this.st.walkPath(r.entry[0], r.entry[1], () => this.board(r)) ? 'ride' : false; }

  // ---------- getting on and off ----------
  board(r) {
    const S = this.st; if (!S.player || this.on) return;
    S.stopWalk(); S.clearKeys();
    const on = this.on = { r, t: 0, canLeave: true, girl: null, pet: null, pose: 'chair', petPose: 'sit', from: { g: S.player.position.clone(), gq: S.player.quaternion.clone(), p: S.pen.position.clone(), pq: S.pen.quaternion.clone() } };
    if (r.id === 'coaster') {
      const seats = this.train.seats.filter(s => s.car === 0);
      on.girl = seats.find(s => s.side === 1).m; on.pet = seats.find(s => s.side === 0).m;
      on.pose = 'coaster'; on.petPose = 'fast'; on.canLeave = false; on.wait = 1.2;
      this.coast.run = true; this.coast.v = 0; this.coast.d = TRAIN.park;
    } else if (r.id === 'slide') {
      on.canLeave = false; on.phase = 'climb'; on.f = 0; on.pose = null; on.petPose = null;
    } else if (r.id === 'ferris') {
      // the cabin nearest the bottom
      let k = 0, best = -1e9; this.ferris.cabins.forEach((c, i) => { if (-c.position.y > best) { best = -c.position.y; k = i; } });
      on.girl = this.ferris.seats[k][0]; on.pet = this.ferris.seats[k][1]; on.turned = 0; on.lerp = 1.0;
    } else if (r.id === 'carousel') {
      on.girl = this.carousel.seats[0]; on.pet = this.carousel.seats[1]; on.lerp = 0.9;
    } else if (r.id === 'cups') {
      const p = S.player.position; let k = 0, bd = 1e9;
      this.cups.list.forEach((c, i) => { c.getWorldPosition(_v); const d = _v.distanceTo(p); if (d < bd) { bd = d; k = i; } });
      on.girl = this.cups.seats[k][0]; on.pet = this.cups.seats[k][1]; on.lerp = 0.8;
    } else if (r.id === 'bumper') {
      const car = this.arena.cars[0]; on.car = car; on.girl = this.arena.seats[0][0]; on.pet = this.arena.seats[0][1];
      on.pose = 'drive'; on.petPose = 'sit'; on.lerp = 1.0;
      const s = car.userData.st; s.v = 0;
    } else if (r.id === 'lounger') {
      // lying along the lounger, head at its back rest, the pet sitting on the deck beside it
      const l = r.lounger, m = new THREE.Object3D(), pm = new THREE.Object3D();
      // feet toward the lounger's foot end; her head goes back toward the back rest
      const hx = Math.cos(l.ry) * LOUNGE_HEAD, hz = -Math.sin(l.ry) * LOUNGE_HEAD;
      m.position.set(l.x + hx * 0.15, l.y + 0.31, l.z + hz * 0.15); m.rotation.y = Math.atan2(-hx, -hz); this.park.add(m);
      pm.position.set(l.x - hz * 1.0 - hx * 0.3, l.y, l.z + hx * 1.0 - hz * 0.3); pm.rotation.y = Math.atan2(hz, -hx); this.park.add(pm);
      on.girl = m; on.pet = pm; on.pose = 'lounge'; on.petPose = 'sit'; on.lie = true; on.temp = [m, pm]; on.petDrop = 0;
    }
    if (r.mod) r.mod.board(on, r);
    on.lerp ??= 0.6;
    S.walk.v = 0; S.pwalk.v = 0; S.walk.turn = 0; S.pwalk.turn = 0;
    if (S.onRide) S.onRide(r, true);
  }
  leave() {
    const S = this.st, on = this.on; if (!on) return;
    const r = on.r, F = PK.ferris;
    let x = r.entry[0], z = r.entry[1], face = r.face;
    if (r.id === 'coaster') { x = wx(PK.station.x); z = wz(PK.station.z0 + 1.8); face = PI; }
    if (r.id === 'ferris') { x = wx(F.x - 2.4); z = wz(F.z); face = -PI / 2; }
    if (r.id === 'slide') { const e = SLIDE.P.at(-1); x = e.x - 0.6; z = e.z; face = PI / 2; }
    if (r.id === 'bumper') { const A = PK.arena; x = wx(A.gate); z = wz(A.z - A.hd) + 1.2; face = PI; }
    if (r.mod) {
      const e = r.mod.exit(on, r);
      if (e) { x = e.x; z = e.z; face = e.face; }
      else { x = S.player.position.x; z = S.player.position.z; _v.set(0, 0, 1).applyQuaternion(S.player.quaternion); face = Math.atan2(_v.x, _v.z); if (on.k) face = on.k.h; }
      if (r.mod.left) r.mod.left(on);
    }
    if (on.temp) for (const o of on.temp) o.parent.remove(o);
    this.on = null;
    const P = S.player, w = S.walk, f = S.pwalk;
    P.position.set(x, 0, z); P.position.y = S.standAt(x, z);
    P.quaternion.copy(yawQ(face)); P.rotation.set(0, face, 0);
    w.face = face; w.v = 0; w.turn = 0; w.target = null;
    const px = x - Math.sin(face) * 1.0 + Math.cos(face) * 0.7, pz = z - Math.cos(face) * 1.0 - Math.sin(face) * 0.7;
    S.pen.position.set(px, S.standAt(px, pz), pz); S.pen.quaternion.identity(); S.pen.rotation.set(0, 0, 0);
    S.petRoot.rotation.y = face; f.face = face; f.v = 0;
    S.playerBody.rotation.set(0, 0, 0); S.playerBody.position.set(0, 0, 0);
    if (r.id === 'coaster') { this.coast.run = false; this.coast.d = TRAIN.park; this.coast.v = 0; this.placeTrain(); }
    if (S.onRide) S.onRide(r, false);
  }

  // ---------- every frame ----------
  update(dt) {
    this.t += dt;
    // the wheel, the carousel and the cups turn all the time
    this.ferris.ang += dt * 0.2; this.ferris.place();
    this.carousel.group.rotation.y += dt * 0.55;
    this.cups.turn.rotation.y += dt * 0.32;
    this.cups.list.forEach((c, i) => { c.rotation.y += dt * (0.9 + i * 0.25) * (i % 2 ? -1 : 1); });
    this.stepCoaster(dt);
    this.stepBumpers(dt);
    for (const m of this.mods) if (m.update) m.update(dt, this.on && this.on.r.mod === m ? this.on : null);
    const on = this.on; if (!on) return;
    on.t += dt;
    if (on.r.mod && on.r.mod.step(dt, on)) return;
    if (this.on !== on) return;
    if (on.r.id === 'slide') return this.stepSlide(dt);
    if (on.r.id === 'ferris') { on.turned += dt * 0.2; if (on.turned > PI * 2 + 0.05) return this.leave(); }
    if (on.r.id === 'coaster' && !this.coast.run && on.t > 2) return this.leave();
    this.seat(on.girl, on.pet, on.t / on.lerp);
  }
  // put the girl and the pet on their markers (blending in from where they stood for the first moments)
  seat(gm, pm, k) {
    const S = this.st, on = this.on, e = Math.min(1, k), ee = e * e * (3 - 2 * e);
    gm.updateWorldMatrix(true, false);
    gm.matrixWorld.decompose(_p, _q, _v);
    _p.addScaledVector(_v.set(0, 1, 0).applyQuaternion(_q), -DROP.girl);
    if (ee < 1) { S.player.position.lerpVectors(on.from.g, _p, ee); S.player.position.y += Math.sin(ee * PI) * 0.5; S.player.quaternion.slerpQuaternions(on.from.gq, _q, ee); }
    else { S.player.position.copy(_p); S.player.quaternion.copy(_q); }
    if (pm) {
      pm.updateWorldMatrix(true, false);
      pm.matrixWorld.decompose(_p, _q, _v);
      _p.addScaledVector(_v.set(0, 1, 0).applyQuaternion(_q), -(on.petDrop ?? DROP.pet));
      if (ee < 1) { S.pen.position.lerpVectors(on.from.p, _p, ee); S.pen.position.y += Math.sin(ee * PI) * 0.4; S.pen.quaternion.slerpQuaternions(on.from.pq, _q, ee); }
      else { S.pen.position.copy(_p); S.pen.quaternion.copy(_q); }
      S.petRoot.rotation.y = 0;
    }
    S.player.updateMatrixWorld(); S.pen.updateMatrixWorld();
  }

  // ---------- the coaster ----------
  placeTrain() {
    const c = this.coast, a = {};
    this.train.cars.forEach((car, k) => {
      trackAt(COASTER, c.d - k * TRAIN.gap, a);
      car.position.copy(a.p); car.quaternion.setFromRotationMatrix(basis(a.t, a.u, a.s));
    });
  }
  coasterSpeed(d) {
    const M = COASTER.marks, end = COASTER.len + TRAIN.park;
    if (d < M.lift) return 2.5;
    if (d < M.top + 0.5) return 3.2;
    const y = trackAt(COASTER, d, this._a ||= {}).p.y;
    let v = Math.sqrt(Math.max(0, 2 * G * (COASTER.top - y) * 0.92) + 9);
    // brakes into the station
    const left = end - d;
    if (left < 16) v = Math.min(v, 1.2 + left * 0.45);
    return v;
  }
  stepCoaster(dt) {
    const c = this.coast;
    if (!c.run) { this.placeTrain(); return; }
    const on = this.on;
    if (on && on.wait > 0) { on.wait -= dt; this.placeTrain(); return; }
    const end = COASTER.len + TRAIN.park, goal = this.coasterSpeed(c.d);
    c.v += (goal - c.v) * Math.min(1, dt * (goal > c.v ? 2.5 : 4));
    c.d += c.v * dt;
    if (c.d >= end) { c.d = TRAIN.park; c.v = 0; c.run = false; }
    this.placeTrain();
  }

  // ---------- the water slide: up the stairs, over the bridge, down the tube, into the pool ----------
  stepSlide(dt) {
    const S = this.st, on = this.on, P = S.player, T = PK.tower;
    const start = SLIDE.P[0];
    if (on.phase === 'climb') {
      // up the spiral, a step at a time, facing along the stairs
      on.f = Math.min(1, on.f + dt / 6.5);
      const a = stairAt(on.f, _p), b = stairAt(Math.min(1, on.f + 0.02), _v);
      const k = Math.min(1, on.t / 0.5); P.position.lerp(a, k < 1 ? k : 1);
      if (k >= 1) P.position.copy(a);
      const face = Math.atan2(b.x - a.x, b.z - a.z); P.quaternion.copy(yawQ(face));
      S.walk.dist += dt * 1.6; S.walk.v = 0.6;
      this.petFollow(stairAt(Math.max(0, on.f - 0.12), _s), face, dt);
      if (on.f >= 1) { on.phase = 'cross'; on.c = 0; on.cFrom = P.position.clone(); }
    } else if (on.phase === 'cross') {
      on.c = Math.min(1, on.c + dt / 1.4);
      P.position.lerpVectors(on.cFrom, start, on.c); P.quaternion.copy(yawQ(PI / 2));
      S.walk.dist += dt * 1.6; S.walk.v = 0.6;
      this.petFollow(_s.set(wx(T.x) + 1.0, T.top, wz(T.z) + 0.4), PI / 2, dt);
      if (on.c >= 1) { on.phase = 'slide'; on.d = 0; on.v = 1.2; on.pd = -2.5; on.pv = 1.2; S.walk.v = 0; on.pose = 'fast'; on.petPose = 'fast'; }
    } else if (on.phase === 'slide') {
      const a = trackAt(SLIDE, on.d, {}), y0 = SLIDE.P[0].y;
      on.v += ((Math.sqrt(Math.max(0, 2 * G * (y0 - a.p.y) * 0.55) + 1.4)) - on.v) * Math.min(1, dt * 3);
      on.v = Math.min(on.v, 8.5); on.d += on.v * dt;
      P.position.copy(a.p).addScaledVector(a.u, -0.3); P.quaternion.setFromRotationMatrix(basis(a.t, a.u, a.s));
      // the pet comes down a moment behind
      on.pd += on.pv * dt;
      if (on.pd > 0) { const b = trackAt(SLIDE, on.pd, {}); on.pv += ((Math.sqrt(Math.max(0, 2 * G * (y0 - b.p.y) * 0.55) + 1.4)) - on.pv) * Math.min(1, dt * 3); on.pv = Math.min(on.pv, 8.5); S.pen.position.copy(b.p).addScaledVector(b.u, -0.15); S.pen.quaternion.setFromRotationMatrix(basis(b.t, b.u, b.s)); S.petRoot.rotation.y = 0; }
      else { on.pv = 1.2; this.petFollow(_s.copy(start).add(_v.set(-0.6, 0, 0)), PI / 2, dt); }
      if (Math.random() < dt * 30) S.spawn('drop', P.position.clone().add(_v.set(0, 0.3, 0)), new THREE.Vector3((Math.random() - 0.5) * 2, 1 + Math.random(), (Math.random() - 0.5) * 2), 0.5, 0.12, true);
      if (on.d >= SLIDE.len - 0.05) {
        // splash
        for (let i = 0; i < 24; i++) { const ang = Math.random() * PI * 2, sp = 1 + Math.random() * 2.5; S.spawn('drop', P.position.clone().add(_v.set(0, 0.2, 0)), new THREE.Vector3(Math.cos(ang) * sp, 2 + Math.random() * 2.5, Math.sin(ang) * sp), 0.9, 0.16 + Math.random() * 0.1, true); }
        on.phase = 'splash'; on.s = 0;
      }
    } else if (on.phase === 'splash') {
      on.s += dt; on.pose = null;
      on.pd += on.pv * dt;
      if (on.pd < SLIDE.len) { const b = trackAt(SLIDE, on.pd, {}); S.pen.position.copy(b.p).addScaledVector(b.u, -0.15); S.pen.quaternion.setFromRotationMatrix(basis(b.t, b.u, b.s)); }
      if (on.s > 0.7) {
        // into the water: she is swimming now and can swim where she likes
        const e = SLIDE.P.at(-1), w = S.walk, f = S.pwalk;
        this.on = null;
        P.position.set(e.x - 0.3, S.standAt(e.x - 0.3, e.z), e.z); P.quaternion.copy(yawQ(PI / 2)); P.rotation.set(0, PI / 2, 0);
        w.face = PI / 2; w.v = 0; w.target = null;
        S.pen.position.set(e.x - 1.4, S.standAt(e.x - 1.4, e.z + 0.6), e.z + 0.6); S.pen.quaternion.identity(); S.pen.rotation.set(0, 0, 0); S.petRoot.rotation.y = PI / 2; f.face = PI / 2; f.v = 0;
        S.playerBody.rotation.set(0, 0, 0);
        if (S.onRide) S.onRide(on.r, false);
      }
    }
    P.updateMatrixWorld(); S.pen.updateMatrixWorld();
  }
  petFollow(target, face, dt) {
    const S = this.st, pen = S.pen;
    pen.quaternion.identity(); pen.rotation.set(0, 0, 0);
    pen.position.lerp(target, Math.min(1, dt * 5));
    S.petRoot.rotation.y = face; S.pwalk.dist += dt * 2; S.pwalk.v = 0.6;
  }

  // ---------- bumper cars ----------
  stepBumpers(dt) {
    const cars = this.arena.cars, B = this.arena.box, on = this.on, mine = on && on.r.id === 'bumper' ? on.car : null;
    for (const car of cars) {
      const s = car.userData.st;
      let want, sp;
      if (car === mine) {
        // the stick or the keys, turned to the camera's view, like walking
        const S = this.st, w = S.walk, k = w.keys;
        const fx = w.move.y + (k.has('up') ? 1 : 0) - (k.has('down') ? 1 : 0), rx = w.move.x + (k.has('right') ? 1 : 0) - (k.has('left') ? 1 : 0);
        const sy = Math.sin(S.yaw), cy = Math.cos(S.yaw), dx = -fx * sy + rx * cy, dz = -fx * cy - rx * sy;
        sp = Math.min(1, Math.hypot(fx, rx)); want = sp > 0.12 ? Math.atan2(dx, dz) : null;
        if (on.t < on.lerp) { sp = 0; want = null; }
      } else {
        // the others wander: a new spot to drive to every few seconds
        s.wander -= dt;
        if (s.wander <= 0 || Math.hypot(s.tx - s.x, s.tz - s.z) < 1) { s.tx = B.x + (Math.random() * 2 - 1) * (B.hw - 1.4); s.tz = B.z + (Math.random() * 2 - 1) * (B.hd - 1.4); s.wander = 2.5 + Math.random() * 3; }
        want = Math.atan2(s.tx - s.x, s.tz - s.z); sp = 0.55;
      }
      if (want != null) { const d = Math.atan2(Math.sin(want - s.h), Math.cos(want - s.h)); s.h += Math.max(-2.6 * dt, Math.min(2.6 * dt, d)); sp *= Math.max(0.2, Math.cos(d)); }
      const top = car === mine ? 4.2 : 2.4;
      s.v += (sp * top - s.v) * Math.min(1, dt * 2.2);
      s.vx += (Math.sin(s.h) * s.v - s.vx) * Math.min(1, dt * 4); s.vz += (Math.cos(s.h) * s.v - s.vz) * Math.min(1, dt * 4);
      s.x += s.vx * dt; s.z += s.vz * dt; s.h += s.spin * dt; s.spin *= Math.exp(-dt * 3);
      // the walls push back
      const R = 1.05;
      if (s.x < B.x - B.hw + R) { s.x = B.x - B.hw + R; s.vx = Math.abs(s.vx) * 0.7; s.spin += (Math.random() - 0.5) * 3; }
      if (s.x > B.x + B.hw - R) { s.x = B.x + B.hw - R; s.vx = -Math.abs(s.vx) * 0.7; s.spin += (Math.random() - 0.5) * 3; }
      if (s.z < B.z - B.hd + R) { s.z = B.z - B.hd + R; s.vz = Math.abs(s.vz) * 0.7; s.spin += (Math.random() - 0.5) * 3; }
      if (s.z > B.z + B.hd - R) { s.z = B.z + B.hd - R; s.vz = -Math.abs(s.vz) * 0.7; s.spin += (Math.random() - 0.5) * 3; }
    }
    // cars bump: pushed apart, the faster one gives its speed to the other, both spin a little
    for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i].userData.st, b = cars[j].userData.st, dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), R = 2.0;
      if (d >= R || d < 1e-4) continue;
      const nx = dx / d, nz = dz / d, push = (R - d) / 2;
      a.x -= nx * push; a.z -= nz * push; b.x += nx * push; b.z += nz * push;
      const rel = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
      if (rel > 0) {
        a.vx -= rel * nx * 0.9; a.vz -= rel * nz * 0.9; b.vx += rel * nx * 0.9; b.vz += rel * nz * 0.9;
        a.spin += (Math.random() - 0.5) * rel * 1.5; b.spin += (Math.random() - 0.5) * rel * 1.5;
        if (rel > 1.2) {
          const S = this.st, at = new THREE.Vector3((a.x + b.x) / 2, 0.8, (a.z + b.z) / 2);
          for (let k = 0; k < 6; k++) S.spawn('star', at.clone(), new THREE.Vector3((Math.random() - 0.5) * 3, 1.5 + Math.random(), (Math.random() - 0.5) * 3), 0.6, 0.25, true);
          if (this.onBump && (cars[i] === mine || cars[j] === mine)) this.onBump();
        }
      }
    }
    for (const car of cars) { const s = car.userData.st; car.position.set(s.x, 0.08, s.z); car.rotation.y = s.h; }
  }

  // the poses for this frame: { girl: ride pose or null, pet, lie, ..., rod: the fishing rod she holds }
  poses() {
    const on = this.on; if (!on) return null;
    return { girl: on.pose, pet: on.petPose, lie: !!on.lie, slide: on.r.id === 'slide' ? on.phase : null, rowPh: on.rowPh || 0, board: on.board || null, fishing: on.fishing || null, rod: on.fishing && on.r.mod && on.r.mod.rod && on.r.mod.rod.visible ? on.r.mod.rod : null, wheel: on.wheel || null, rock: on.rock || 0, walkAway: !!on.walkAway };
  }
}
