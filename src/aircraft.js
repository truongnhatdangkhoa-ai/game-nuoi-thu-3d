// The three aircraft at the airport (airport.js): a red jet, a blue propeller plane and a pink helicopter. The
// child sits in the cockpit with her pet and flies over the islands. A "mod" for Rides (rides.js), like boat.js.
// The models (made in Meshy, cut up by tools/aircraft-prep.py) have their nose toward -x and up +y. The plane's
// propeller and its two wheels, and the helicopter's main rotor, come as parts of their own so they can turn; the
// jet's canopy and the helicopter's windscreen as a part of glass to see her through. The rest is made here: the
// jet's landing gear that folds away in the air, its afterburner flames, the helicopter's tail rotor, the yokes, and
// the white streaks of wind that rush past when it flies fast.
// The aeroplanes taxi on the airport with the stick; ▲ sends them out along the taxiway to the runway's end, where
// they take off on their own. In the air the stick turns (left, right) and sets the speed (forward, back), ▲ and ▼
// climb and dive, and "Về sân bay" flies the approach and lands on the runway. The helicopter goes straight up with
// ▲, flies where the stick points, and comes down with ▼ on any flat open ground, or back to its pad.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { BLOCK, ZONES, WATER_Y, walkable, blocked, swimAt, standY } from './island.js';
import { AIRPORT, toWorld, toLocal, onAirport, onRunway } from './airport.js';
import { SCENE_MODELS } from './models.js';

const PI = Math.PI;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const toward = (x, t, r) => x + clamp(t - x, -r, r);
// a heading (game's: 0 along +z, +PI/2 along +x) for a direction in the airport's frame
const headLocal = (du, dv) => { const [RX, RZ] = AIRPORT.R, [VX, VZ] = AIRPORT.V; return Math.atan2(du * RX + dv * VX, du * RZ + dv * VZ); };
export const ALT_MAX = 85, FAR = 300;
const DECK = AIRPORT.y;
// each craft: its model and size, how high its middle stands off the ground, where she and the pet sit (file units,
// nose -x), and how it flies (m/s, m/s², rad/s); park is its spot on the apron (u, v)
export const CRAFTS = [
  {
    id: 'jet', kind: 'jet', name: 'máy bay phản lực đỏ', label: 'Lái máy bay phản lực', scale: 4.5, rest: 1.62, park: [-16, 21],
    girl: [-0.25, -0.075, 0], pet: [-0.03, -0.05, 0], yoke: [-0.37, 0.0, 0], len: 3.4, wide: 1.0, side: 1.3, cam: 17,
    taxi: 7, lift: 28, cruise: 36, top: 52, min: 22, climb: 9, turn: 0.8, acc: 8, land: 24, brake: 8,
  },
  {
    id: 'plane', kind: 'plane', name: 'máy bay cánh quạt xanh', label: 'Lái máy bay cánh quạt', scale: 4.2, rest: 1.5, park: [12, 20],
    girl: [0.035, -0.065, 0.065], pet: [0.04, -0.06, -0.065], yoke: [-0.065, -0.015, 0.065], len: 2.2, wide: 0.9, side: 1.2, cam: 14,
    taxi: 6, lift: 17, cruise: 22, top: 32, min: 14, climb: 6, turn: 0.85, acc: 4.5, land: 16, brake: 6,
  },
  {
    id: 'heli', kind: 'heli', name: 'trực thăng hồng', label: 'Lái trực thăng', scale: 3.8, rest: 1.83, park: [AIRPORT.pad.u, AIRPORT.pad.v],
    girl: [-0.5, -0.26, 0.12], pet: [-0.5, -0.24, -0.12], yoke: [-0.66, -0.15, 0.12], len: 1.8, wide: 1.3, side: 1.4, cam: 14,
    top: 14, climb: 5, acc: 5,
  },
];
// where the jet's legs come down (file units) and the wheels' radius (m); the helicopter's tail rotor
const GEAR = [{ x: -0.6, z: 0, top: -0.13, r: 0.26 }, { x: 0.22, z: 0.2, top: -0.16, r: 0.32 }, { x: 0.22, z: -0.2, top: -0.16, r: 0.32 }];
const NOZZLES = [[0.95, -0.087, 0.217], [0.95, -0.087, -0.217]];
const TAIL = { at: [0.87, -0.055, 0.13], r: 0.08 };

class Craft {
  constructor(mod, c) {
    this.mod = mod; this.st = mod.st; this.c = c;
    const [x, z] = toWorld(c.park[0], c.park[1]), h = headLocal(0, -1);
    this.home = { x, z, h };
    this.s = { x, z, y: DECK + c.rest, h, v: 0, vy: 0, vx: 0, vz: 0, tr: 0, pitch: 0, roll: 0, mode: 'ground', phase: null, rot: 0, gear: 1, t: Math.random() * 9 };
    this.root = new THREE.Group(); this.root.name = c.id; mod.group.add(this.root);
    this.body = new THREE.Group(); this.body.rotation.y = PI / 2; this.root.add(this.body);
    this.file = new THREE.Group(); this.file.scale.setScalar(c.scale); this.body.add(this.file);
    const at = p => new THREE.Vector3(p[0] * c.scale, p[1] * c.scale, p[2] * c.scale);
    const seat = p => { const m = new THREE.Object3D(); m.position.copy(at(p)); m.rotation.y = -PI / 2; this.body.add(m); return m; };
    this.seatG = seat(c.girl); this.seatP = seat(c.pet);
    this.makeYoke(at(c.yoke));
    if (c.kind === 'jet') this.makeJet(at);
    if (c.kind === 'heli') this.makeTail(at);
    this.spinners = { prop: null, rotor: null, wheels: [] };
    // where it stands in the way of walkers: two circles along its body
    this.blocks = [{ x: 0, z: 0, r: c.wide }, { x: 0, z: 0, r: c.wide }];
    BLOCK.push(...this.blocks); for (const zn of ZONES) zn.hook.block.push(...this.blocks);
    this.item = null; this.fxT = 0; this.upWas = false;
    this.place();
  }
  makeYoke(p) {
    const dark = new THREE.MeshStandardMaterial({ color: 0x2a2f3a, roughness: 0.5 });
    this.yokeG = new THREE.Group(); this.yokeG.position.copy(p); this.yokeG.rotation.set(-0.5, PI / 2, 0, 'YXZ'); this.body.add(this.yokeG);
    this.spin = new THREE.Group(); this.spin.userData.r = 0.12; this.yokeG.add(this.spin);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.018, 8, 22, PI * 1.25), dark); ring.rotation.z = -PI * 0.125 - PI / 2 + PI; this.spin.add(ring);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.03, 0.02), dark); this.spin.add(bar);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.022, 0.3, 8).rotateX(PI / 2), dark); col.position.z = -0.16; this.yokeG.add(col);
  }
  // the jet: three legs with their wheels that fold up into the body, and a flame out of each nozzle
  makeJet(at) {
    const metal = new THREE.MeshStandardMaterial({ color: 0xc9ced6, metalness: 0.6, roughness: 0.35 }), tyre = new THREE.MeshStandardMaterial({ color: 0x24262b, roughness: 0.8 }), hub = new THREE.MeshStandardMaterial({ color: 0xe8e8e8, metalness: 0.4, roughness: 0.4 });
    this.legs = [];
    for (const g of GEAR) {
      const top = at([g.x, g.top, g.z]), len = top.y + this.c.rest - g.r;
      const leg = new THREE.Group(); leg.position.copy(top); this.body.add(leg);
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, len, 8), metal); strut.position.y = -len / 2; leg.add(strut);
      const axle = new THREE.Group(); axle.position.y = -len; leg.add(axle);
      const wheel = new THREE.Group(); axle.add(wheel); wheel.userData.r = g.r;
      const tw = g.r * 0.7;
      wheel.add(new THREE.Mesh(new THREE.CylinderGeometry(g.r, g.r, tw, 16).rotateX(PI / 2), tyre));
      wheel.add(new THREE.Mesh(new THREE.CylinderGeometry(g.r * 0.55, g.r * 0.55, tw + 0.02, 10).rotateX(PI / 2), hub));
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(g.r * 1.1, 0.05, tw + 0.04), hub); wheel.add(spoke);
      for (const o of [strut, ...wheel.children]) o.castShadow = true;
      leg.userData.fold = g.x < 0 ? 1 : (g.z > 0 ? 1 : -1); leg.userData.nose = g.x < 0;
      this.legs.push(leg);
    }
    // the afterburner: a bright cone with a blue core, pointing back out of each nozzle
    this.flames = [];
    const outer = new THREE.MeshBasicMaterial({ color: 0xff5a14, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, fog: true });
    const inner = new THREE.MeshBasicMaterial({ color: 0xffc04a, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, fog: true });
    for (const n of NOZZLES) {
      const f = new THREE.Group(); f.position.copy(at(n)); this.body.add(f);
      const r = 0.055 * this.c.scale;
      const a = new THREE.Mesh(new THREE.ConeGeometry(r, 1, 14, 1, true).translate(0, 0.5, 0).rotateZ(-PI / 2), outer); f.add(a);
      const b = new THREE.Mesh(new THREE.ConeGeometry(r * 0.55, 0.6, 10, 1, true).translate(0, 0.3, 0).rotateZ(-PI / 2), inner); f.add(b);
      a.renderOrder = 4; b.renderOrder = 5; f.visible = false;
      this.flames.push(f);
    }
  }
  // the helicopter's little rotor on the right of its tail ring (made here: in the model it is part of the tail)
  makeTail(at) {
    const m = new THREE.MeshStandardMaterial({ color: 0xf4f4f6, roughness: 0.4 }), hubM = new THREE.MeshStandardMaterial({ color: 0x555a66, roughness: 0.5 });
    this.tail = new THREE.Group(); this.tail.position.copy(at(TAIL.at)); this.body.add(this.tail);
    const r = TAIL.r * this.c.scale;
    for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.07, r, 0.02).translate(0, r / 2, 0), m); b.rotation.z = i * 2 * PI / 3; this.tail.add(b); }
    this.tail.add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.06, 10).rotateX(PI / 2), hubM));
  }
  async load(loader) {
    const M = SCENE_MODELS[this.c.id]; if (!M || !M.data) return;
    try {
      const src = M.data;
      const gltf = await new Promise((res, rej) => loader.parse(src.buffer.slice(src.byteOffset, src.byteOffset + src.byteLength), '', res, rej));
      let tex = null;
      if (typeof M.texture === 'string') { tex = await new THREE.TextureLoader().loadAsync(M.texture); tex.flipY = false; }
      else if (M.texture) { tex = new THREE.DataTexture(M.texture.rgba, M.texture.size, M.texture.size, THREE.RGBAFormat); tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true; }
      if (tex) { tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; }
      const body = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.42, metalness: 0.12, side: THREE.DoubleSide });
      const glass = new THREE.MeshStandardMaterial({ color: 0xbfe4ff, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide });
      const m = gltf.scene;
      m.traverse(o => {
        if (!o.isMesh) return;
        if (o.name === 'glass') { o.material = glass; o.renderOrder = 3; return; }
        o.material = body; o.castShadow = true; o.receiveShadow = true;
        if (o.name === 'prop') this.spinners.prop = o;
        if (o.name === 'rotor') this.spinners.rotor = o;
        if (o.name === 'wheelL' || o.name === 'wheelR') { o.userData.r = 0.105 * this.c.scale; this.spinners.wheels.push(o); }
      });
      this.file.add(m); this.model = m;
    } catch (e) { console.warn('Không tải được ' + this.c.name, e); }
  }
  // the spot beside the cockpit on her (left) side, d out
  side(d, a = 0) { const s = this.s, f = -this.c.girl[0] * this.c.scale + a; return [s.x + Math.sin(s.h) * f + Math.cos(s.h) * d, s.z + Math.cos(s.h) * f - Math.sin(s.h) * d]; }
  setEntry() {
    if (!this.item) return;
    const [x, z] = this.side(this.c.side + 0.9); this.item.entry[0] = x; this.item.entry[1] = z; this.item.face = this.s.h - PI / 2;
  }
  away(on) { for (const b of this.blocks) b.x += on ? 1e6 : -1e6; }
  free(x, z, pad) { this.away(true); const out = blocked(x, z, pad); this.away(false); return !out; }
  // a dry, open spot to step out on, her side first
  exitSpot() {
    for (const sg of [1, -1]) for (const d of [0.9, 1.6, 2.4]) for (const a of [0, 1, -1, 2]) {
      const [x, z] = this.side(sg * (this.c.side + d), a);
      if (walkable(x, z) && !swimAt(x, z) && standY(x, z) > WATER_Y + 0.1 && this.free(x, z, 0.3)) return { x, z, face: this.s.h - sg * PI / 2 };
    }
    return null;
  }
  onGround() { return this.s.mode === 'ground'; }
  // the ground (or water) under a point, and whether something tall stands there
  floorAt(x, z) { if (onAirport(x, z)) return DECK; return Math.max(WATER_Y, standY(x, z)); }
  // ---------- the aeroplanes ----------
  // how low it may go here: near the ground only over the runway when lined up with it
  lowest(x, z) {
    const c = this.c, s = this.s;
    if (onAirport(x, z, -6)) { const al = Math.abs(Math.sin(s.h - AIRPORT.hU)) < 0.35; return DECK + c.rest + (al && onRunway(x, z, 10) ? 0 : 6); }
    const land = walkable(x, z) && !swimAt(x, z) && standY(x, z) > WATER_Y + 0.05;
    return land ? standY(x, z) + 14 : WATER_Y + c.rest + 2.5;
  }
  floorAhead() {
    const s = this.s, sn = Math.sin(s.h), cs = Math.cos(s.h);
    let f = -1e9;
    for (const t of [0, 1, 2.2, 3.5]) f = Math.max(f, this.lowest(s.x + sn * s.v * t, s.z + cs * s.v * t));
    return f;
  }
  // the four corners of the aeroplane on the ground: all on the concrete and none against a building or another craft
  fits(x, z, h) {
    const c = this.c, L = c.len, W = c.scale * 0.9, sn = Math.sin(h), cs = Math.cos(h);
    for (const [a, b, pad] of [[L, 0, c.wide * 0.8], [-L, 0, c.wide * 0.8], [0, W, 0.2], [0, -W, 0.2]]) {
      const px = x + a * sn + b * cs, pz = z + a * cs - b * sn;
      if (!onAirport(px, pz, 0.3) || !this.free(px, pz, pad)) return false;
    }
    return true;
  }
  stepTaxi(dt, sp, dir) {
    const c = this.c, s = this.s;
    let goal = 0;
    if (dir != null) {
      const d = wrap(dir - s.h);
      s.h += clamp(d, -1, 1) * Math.min(1, 0.3 + s.v / 3) * 1.1 * dt;
      goal = sp * c.taxi * Math.max(0, Math.cos(d));
    }
    s.v = toward(s.v, goal, (goal > s.v ? 3 : 5) * dt);
    const nx = s.x + Math.sin(s.h) * s.v * dt, nz = s.z + Math.cos(s.h) * s.v * dt;
    if (this.fits(nx, nz, s.h)) { s.x = nx; s.z = nz; } else s.v = 0;
  }
  // the way out to the runway's nearer end, along the taxiway, and the heading to take off on
  takeoffPath() {
    const s = this.s, [u0, v0] = toLocal(s.x, s.z), E = u0 >= 0 ? 1 : -1, T = AIRPORT.taxi;
    const P = Math.abs(v0) > AIRPORT.runway.v + 0.5 ? [[u0, T.v], [E * (T.u - 2), T.v], [E * (T.u + 1.5), 4], [E * T.u, 0]] : [[E * T.u, 0]];
    return { E, way: P.map(([u, v]) => toWorld(u, v)), h: headLocal(-E, 0) };
  }
  pursue(x, z, dt, speed, turn) {
    const s = this.s, d = Math.hypot(x - s.x, z - s.z), e = wrap(Math.atan2(x - s.x, z - s.z) - s.h);
    s.h += clamp(e * 2, -turn, turn) * dt;
    s.v = toward(s.v, speed * clamp(1.2 - Math.abs(e), 0.25, 1) * Math.min(1, d / 5 + 0.35), 4 * dt);
    s.x += Math.sin(s.h) * s.v * dt; s.z += Math.cos(s.h) * s.v * dt;
    return d;
  }
  stepAuto(dt) {
    const c = this.c, s = this.s, A = s.auto;
    if (A.phase === 'taxi') {
      const [x, z] = A.way[A.i];
      if (this.pursue(x, z, dt, c.taxi, 1.3) < 2.2 && ++A.i >= A.way.length) A.phase = 'line';
    } else if (A.phase === 'line') {
      s.v = toward(s.v, 0, 4 * dt); const e = wrap(A.h - s.h); s.h += clamp(e * 2, -0.8, 0.8) * dt;
      s.x += Math.sin(s.h) * s.v * dt; s.z += Math.cos(s.h) * s.v * dt;
      if (Math.abs(e) < 0.03 && s.v < 0.5) { A.phase = 'roll'; s.h = A.h; }
    } else {
      // down the runway, faster and faster, then up: the nose lifts, the wheels leave the ground, it climbs away
      s.v = Math.min(c.cruise, s.v + c.acc * dt);
      const [, v] = toLocal(s.x, s.z); s.h += clamp(wrap(A.h + clamp(v * 0.04, -0.15, 0.15) * -A.E - s.h), -0.2 * dt, 0.2 * dt);
      s.x += Math.sin(s.h) * s.v * dt; s.z += Math.cos(s.h) * s.v * dt;
      if (s.v > c.lift || A.phase === 'climb') {
        A.phase = 'climb';
        s.vy = toward(s.vy, c.climb * 0.8, 6 * dt); s.y += s.vy * dt;
        s.y = Math.max(s.y, Math.min(this.floorAhead(), s.y + 3 * dt));
        if (s.y > DECK + c.rest + 20) { s.mode = 'fly'; s.auto = null; s.tr = 0; }
      }
    }
  }
  stepFly(dt, fx, rx, up, down) {
    const c = this.c, s = this.s;
    let turn = -rx * c.turn;
    // too far out: it comes round toward the islands on its own
    const r = Math.hypot(s.x, s.z);
    if (r > FAR) turn = clamp(wrap(Math.atan2(-s.x, -s.z) - s.h) * 1.5, -c.turn, c.turn);
    s.tr = toward(s.tr, turn, 1.6 * dt); s.h += s.tr * dt;
    const goal = fx > 0 ? c.cruise + fx * (c.top - c.cruise) : c.cruise + fx * (c.cruise - c.min);
    s.v = toward(s.v, goal, c.acc * 0.6 * dt);
    const vyT = up ? c.climb : down ? -c.climb : 0;
    s.vy = toward(s.vy, vyT, 8 * dt);
    s.x += Math.sin(s.h) * s.v * dt; s.z += Math.cos(s.h) * s.v * dt;
    s.y += s.vy * dt;
    const fl = this.floorAhead();
    if (s.y < fl) { s.y = toward(s.y, fl, Math.max(4, (fl - s.y) * 2) * dt); if (s.vy < 0) s.vy = 0; }
    if (s.y > ALT_MAX) { s.y = ALT_MAX; if (s.vy > 0) s.vy = 0; }
    // brought down onto the runway by hand, lined up with it: it lands
    if (down && onRunway(s.x, s.z, -3) && Math.abs(Math.sin(s.h - AIRPORT.hU)) < 0.35 && s.y - (DECK + c.rest) < 0.8) {
      const E = Math.cos(s.h - AIRPORT.hU) > 0 ? -1 : 1;
      s.mode = 'land'; s.land = { E, phase: 'roll' }; s.y = DECK + c.rest; s.vy = 0;
    }
  }
  startLanding() {
    const s = this.s, [u] = toLocal(s.x, s.z);
    let E = u >= 0 ? 1 : -1;
    if (Math.abs(u) < 70) E = Math.cos(s.h - headLocal(-1, 0)) > 0 ? 1 : -1;
    s.mode = 'land'; s.land = { E, phase: 'out' };
  }
  stepLand(dt) {
    const c = this.c, s = this.s, L = s.land, [u, v] = toLocal(s.x, s.z), along = u * L.E, hL = headLocal(-L.E, 0), rest = DECK + c.rest;
    if (L.phase === 'roll') {
      s.v = toward(s.v, 0, c.brake * dt);
      s.h = toward(s.h, s.h + wrap(hL + clamp(v * 0.05, -0.2, 0.2) * L.E - s.h), 0.4 * dt);
      s.x += Math.sin(s.h) * s.v * dt; s.z += Math.cos(s.h) * s.v * dt; s.y = rest; s.vy = 0;
      if (s.v < 0.3) { s.v = 0; s.mode = 'ground'; s.land = null; }
      return;
    }
    let hd;
    if (L.phase === 'out') {
      const [ax, az] = toWorld(L.E * 160, 0); hd = Math.atan2(ax - s.x, az - s.z);
      s.v = toward(s.v, c.cruise, c.acc * 0.5 * dt);
      s.vy = toward(s.vy, clamp((rest + 24 - s.y) * 0.5, -5, c.climb), 6 * dt);
      // out past the runway's end and near its line (or close to the turning point): turn in for the final approach
      if ((along > 110 && Math.abs(v) < 45) || Math.hypot(ax - s.x, az - s.z) < 50) L.phase = 'final';
    } else {
      // the final approach: along the runway's line, down a gentle slope, slowing to land
      hd = headLocal(-L.E, clamp(-v * 0.035, -1.3, 1.3));
      s.v = toward(s.v, along < 200 ? c.land : c.cruise, c.acc * 0.5 * dt);
      const yT = rest + clamp((along - 42) * 0.12, 0, 26);
      s.vy = toward(s.vy, clamp((yT - s.y) * 1.2, -6, 3), 8 * dt);
      if (Math.abs(u) < AIRPORT.runway.u - 4 && s.y - rest < 0.3 && Math.abs(v) < AIRPORT.runway.v) { L.phase = 'roll'; s.y = rest; s.vy = 0; return this.stepLand(dt); }
      // missed it (off to the side or past the far end still in the air): go round and try again
      if (along < -30 || (along < 50 && Math.abs(v) > 12)) L.phase = 'out';
    }
    const e = wrap(hd - s.h);
    s.tr = toward(s.tr, clamp(e * 1.6, -c.turn, c.turn), 1.6 * dt); s.h += s.tr * dt;
    s.x += Math.sin(s.h) * s.v * dt; s.z += Math.cos(s.h) * s.v * dt; s.y += s.vy * dt;
    if (L.phase === 'out') { const fl = this.floorAhead(); if (s.y < fl) s.y = toward(s.y, fl, 6 * dt); }
    else s.y = Math.max(s.y, rest);
  }
  // ---------- the helicopter ----------
  canSet(x, z) {
    const c = this.c;
    if (onAirport(x, z, c.wide)) return this.free(x, z, c.wide + 0.4);
    const y0 = standY(x, z);
    if (!walkable(x, z) || swimAt(x, z) || y0 < WATER_Y + 0.1) return false;
    for (const [a, b] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) { const px = x + a, pz = z + b; if (!walkable(px, pz) || swimAt(px, pz) || Math.abs(standY(px, pz) - y0) > 0.35) return false; }
    return this.free(x, z, c.wide + 0.6);
  }
  stepHeli(dt, dir, sp, up, down) {
    const c = this.c, s = this.s;
    s.rot = toward(s.rot, 1, dt / 2.2);
    if (s.mode === 'ground') {
      s.vx = s.vz = s.v = 0;
      if (up && s.rot > 0.85) { s.mode = 'air'; s.vy = 1; }
      return;
    }
    let tx = 0, tz = 0;
    if (s.mode === 'home') {
      const [px, pz] = toWorld(AIRPORT.pad.u, AIRPORT.pad.v), dx = px - s.x, dz = pz - s.z, d = Math.hypot(dx, dz);
      const k = Math.min(c.top, d * 0.6) / Math.max(d, 1e-3); tx = dx * k; tz = dz * k;
      const high = this.floorAt(s.x, s.z) + c.rest + 12;
      if (d > 3) { up = s.y < high; down = false; }
      else { up = false; down = true; if (d < 0.6) { tx = dx * 2; tz = dz * 2; } }
    } else if (dir != null) { tx = Math.sin(dir) * sp * c.top; tz = Math.cos(dir) * sp * c.top; }
    const r = Math.hypot(s.x, s.z);
    if (r > FAR) { tx = -s.x / r * c.top * 0.6; tz = -s.z / r * c.top * 0.6; }
    const ax = clamp(tx - s.vx, -c.acc * dt, c.acc * dt), az = clamp(tz - s.vz, -c.acc * dt, c.acc * dt);
    s.vx += ax; s.vz += az;
    s.vy = toward(s.vy, up ? c.climb : down ? -c.climb * 0.7 : 0, 6 * dt);
    s.x += s.vx * dt; s.z += s.vz * dt; s.y += s.vy * dt;
    // it turns to face the way it flies, and leans: nose down to go forward, over to the side it slides to
    const hs = Math.hypot(s.vx, s.vz);
    if (hs > 1.5) s.h += clamp(wrap(Math.atan2(s.vx, s.vz) - s.h) * 1.5, -1.3, 1.3) * dt;
    const fwd = s.vx * Math.sin(s.h) + s.vz * Math.cos(s.h), lat = s.vx * Math.cos(s.h) - s.vz * Math.sin(s.h);
    s.pitchT = clamp(fwd * 0.018 + (ax * Math.sin(s.h) + az * Math.cos(s.h)) / Math.max(dt, 1e-3) * 0.02, -0.25, 0.3);
    s.rollT = clamp(-lat * 0.035, -0.35, 0.35);
    s.v = hs;
    // how low it may go: onto open flat ground (where it can land), else above the water, the trees and the houses
    const g = this.floorAt(s.x, s.z), rest = g + c.rest, ok = this.canSet(s.x, s.z);
    const low = ok ? rest : g === WATER_Y && !walkable(s.x, s.z) ? WATER_Y + c.rest + 2.5 : this.free(s.x, s.z, 3) ? rest + 2 : rest + 9;
    if (s.y < low) { s.y = toward(s.y, low, Math.max(3, (low - s.y) * 3) * dt); if (s.vy < 0) s.vy = 0; }
    if (s.y > ALT_MAX) { s.y = ALT_MAX; s.vy = Math.min(0, s.vy); }
    if (ok && down && s.y - rest < 0.12 && hs < 3) { s.y = rest; s.mode = 'ground'; s.vy = 0; s.vx = s.vz = 0; s.pitchT = 0; s.rollT = 0; }
  }
  // ---------- each frame ----------
  stick() {
    const S = this.st, w = S.walk, k = w.keys;
    const fx = clamp(w.move.y + (k.has('up') ? 1 : 0) - (k.has('down') ? 1 : 0), -1, 1), rx = clamp(w.move.x + (k.has('right') ? 1 : 0) - (k.has('left') ? 1 : 0), -1, 1);
    const sy = Math.sin(S.yaw), cy = Math.cos(S.yaw), dx = -fx * sy + rx * cy, dz = -fx * cy - rx * sy;
    const sp = Math.min(1, Math.hypot(fx, rx));
    return { fx, rx, sp, dir: sp > 0.15 ? Math.atan2(dx, dz) : null, up: k.has('climb'), down: k.has('dive') };
  }
  step(dt, on) {
    const S = this.st, c = this.c, s = this.s;
    const input = on.t < on.lerp ? { fx: 0, rx: 0, sp: 0, dir: null, up: false, down: false } : this.stick();
    const { fx, rx, sp, dir, up, down } = input, press = up && !this.upWas; this.upWas = up;
    s.h = wrap(s.h);
    if (c.kind === 'heli') this.stepHeli(dt, dir, sp, up, down);
    else if (s.mode === 'ground') { if (press) { s.mode = 'auto'; s.auto = { phase: 'taxi', i: 0, ...this.takeoffPath() }; } else this.stepTaxi(dt, sp, dir); }
    else if (s.mode === 'auto') this.stepAuto(dt);
    else if (s.mode === 'fly') this.stepFly(dt, fx, rx, up, down);
    else if (s.mode === 'land') this.stepLand(dt);
    // the camera comes round behind it while it goes
    if (s.v > 2 || s.mode !== 'ground') S.yawT += wrap(s.h + PI - S.yawT) * Math.min(1, dt * (s.mode === 'ground' ? 1.1 : 1.6));
    S.camFree = s.y > this.floorAt(s.x, s.z) + c.rest + 3;
    this.animate(dt, on);
  }
  // the turning parts, the lean, the legs, the flames and the smoke; then put it where it is
  animate(dt, on) {
    const c = this.c, s = this.s; s.t += dt;
    const air = s.mode === 'fly' || s.mode === 'air' || s.mode === 'home' || (s.mode === 'auto' && s.auto && s.auto.phase === 'climb') || (s.mode === 'land' && s.land && s.land.phase !== 'roll');
    if (c.kind === 'heli') {
      if (!on && s.mode === 'ground') s.rot = toward(s.rot, 0, dt / 4);
      if (s.mode === 'ground') { s.pitchT = 0; s.rollT = 0; }
      s.pitch += ((s.pitchT || 0) - s.pitch) * Math.min(1, dt * 3);
      s.roll += ((s.rollT || 0) - s.roll) * Math.min(1, dt * 3);
      if (air) s.y += Math.sin(s.t * 1.7) * 0.004;
    } else {
      const pT = air ? clamp(-Math.atan2(s.vy, Math.max(s.v, 8)) * 1.1 - (s.mode === 'auto' ? 0.12 : 0.03), -0.4, 0.3) : 0;
      s.pitch += (pT - s.pitch) * Math.min(1, dt * 2.5);
      s.roll += ((air ? clamp(-s.tr * 0.85, -0.75, 0.75) : 0) - s.roll) * Math.min(1, dt * 3);
      s.rot = toward(s.rot, on ? (air ? 1 : 0.55 + Math.min(0.45, s.v / 20)) : 0, dt / 1.5);
      s.gear = toward(s.gear, air && s.y > DECK + c.rest + 6 ? 0 : 1, dt / 1.6);
    }
    const P = this.spinners;
    if (P.prop) P.prop.rotation.x += s.rot * 48 * dt;
    if (P.rotor) P.rotor.rotation.y += s.rot * 22 * dt;
    if (this.tail) this.tail.rotation.z += s.rot * 60 * dt;
    if (s.mode !== 'fly' && s.mode !== 'air' && !air) for (const w of P.wheels) w.rotation.z += s.v / w.userData.r * dt;
    if (this.legs) {
      const g = s.gear, e = g * g * (3 - 2 * g);
      for (const leg of this.legs) {
        // the nose leg folds forward, the main legs inward, into the body
        if (leg.userData.nose) leg.rotation.z = -(1 - e) * PI / 2; else leg.rotation.x = leg.userData.fold * (1 - e) * PI / 2;
        leg.visible = g > 0.02;
        const w = leg.children[1].children[0]; if (!air) w.rotation.z += s.v / w.userData.r * dt;
      }
    }
    this.spin.rotation.z = -clamp(s.tr || 0, -1, 1) * 0.8 - (s.rollT || 0) * 1.5;
    this.place();
    this.effects(dt, on, air);
  }
  place() {
    const s = this.s;
    this.root.position.set(s.x, s.y, s.z); this.root.rotation.set(s.pitch, s.h, s.roll, 'YXZ');
    this.root.updateMatrixWorld(true);
    // in the air it stands in no one's way
    const d = this.c.len * 0.55, sn = Math.sin(s.h), c = Math.cos(s.h), high = s.y > this.floorAt(s.x, s.z) + this.c.rest + 1.5;
    this.blocks[0].x = high ? 1e7 : s.x + sn * d; this.blocks[0].z = s.z + c * d; this.blocks[1].x = high ? 1e7 : s.x - sn * d; this.blocks[1].z = s.z - c * d;
    this.setEntry();
  }
  at(p) { return this.body.localToWorld(new THREE.Vector3(p[0] * this.c.scale, p[1] * this.c.scale, p[2] * this.c.scale)); }
  effects(dt, on, air) {
    const c = this.c, s = this.s, S = this.st, low = S.low, fwd = new THREE.Vector3(Math.sin(s.h), 0, Math.cos(s.h));
    if (this.flames) {
      // the afterburner burns longer and brighter the harder it pushes; smoke and sparks stream out behind
      const k = on ? (s.mode === 'auto' && s.auto.phase !== 'roll' && s.auto.phase !== 'climb' ? 0.15 : clamp(0.35 + (s.v - c.min) / (c.top - c.min) * 0.65 + (s.vy > 1 ? 0.2 : 0), 0.3, 1)) : 0;
      this.flames.forEach((f, i) => {
        f.visible = k > 0.02;
        const fl = 0.85 + Math.sin(s.t * 40 + i * 2) * 0.08 + Math.random() * 0.1;
        f.scale.set(k * (1.6 + 2.2 * k) * fl, 1, 1);
      });
      if (k > 0.2 && s.v > 3) {
        this.fxT += dt * (low ? 10 : 22) * k;
        while (this.fxT > 1) {
          this.fxT -= 1;
          for (const n of NOZZLES) {
            const p = this.at([n[0] + 0.25, n[1], n[2]]);
            const v = fwd.clone().multiplyScalar(-2 - Math.random() * 2).add(new THREE.Vector3((Math.random() - 0.5) * 0.8, 0.3 + Math.random() * 0.5, (Math.random() - 0.5) * 0.8));
            S.spawn('smoke', p, v, 1.3 + Math.random() * 0.6, 0.9 + Math.random() * 0.6 + k * 0.6, true);
            if (Math.random() < 0.6) {
              const q = this.at([n[0] + 0.05, n[1], n[2]]);
              S.spawn('sparkle', q, fwd.clone().multiplyScalar(-6 - Math.random() * 5).add(new THREE.Vector3((Math.random() - 0.5) * 2.5, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2.5)), 0.35 + Math.random() * 0.25, 0.22 + Math.random() * 0.2, true);
            }
          }
        }
      }
    }
    // dust (or spray over water) blown down by the helicopter's rotor when it is near the ground
    if (c.kind === 'heli' && s.rot > 0.6) {
      const g = this.floorAt(s.x, s.z), hgt = s.y - c.rest - g;
      if (hgt < 6) {
        this.fxT += dt * (low ? 6 : 14) * (1 - hgt / 6);
        while (this.fxT > 1) {
          this.fxT -= 1;
          const a = Math.random() * PI * 2, r = 1.5 + Math.random() * 2.5, kind = g === WATER_Y ? 'spray' : 'dust';
          S.spawn(kind, new THREE.Vector3(s.x + Math.cos(a) * r, g + 0.1, s.z + Math.sin(a) * r), new THREE.Vector3(Math.cos(a) * 4, 0.6 + Math.random(), Math.sin(a) * 4), 0.8, 0.5 + Math.random() * 0.4, true);
        }
      }
    }
    // a puff of white from the plane's engine when it starts
    if (c.kind === 'plane' && on && s.rot > 0.1 && s.rot < 0.5 && Math.random() < dt * 8) S.spawn('puff', this.at([-0.62, 0.05, 0]), fwd.clone().multiplyScalar(-1.5), 0.8, 0.5, true);
  }
}

// ---------- the wind: white streaks that rush past the camera when it flies fast ----------
const STREAKS = 70;
class Wind {
  constructor(parent, low) {
    this.n = low ? 36 : STREAKS;
    this.o = Array.from({ length: this.n }, () => new THREE.Vector3(1e3, 0, 0));
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.n * 6), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.n * 8), 4).setUsage(THREE.DynamicDrawUsage));
    this.mesh = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: false }));
    this.mesh.frustumCulled = false; this.mesh.name = 'wind'; this.mesh.visible = false; this.mesh.renderOrder = 6;
    parent.add(this.mesh); this.k = 0;
  }
  spawn(o, dir, R, ahead) {
    // somewhere ahead (or anywhere around, the first time), off to the side of the line of flight
    const side = new THREE.Vector3(-dir.z, 0, dir.x).normalize(), upv = new THREE.Vector3().crossVectors(dir, side).normalize();
    const a = Math.random() * PI * 2, r = 2.5 + Math.random() * R * 0.55;
    o.copy(dir).multiplyScalar(ahead ? R * (0.6 + Math.random() * 0.4) : (Math.random() * 2 - 1) * R).addScaledVector(side, Math.cos(a) * r).addScaledVector(upv, Math.sin(a) * r * 0.7);
  }
  update(dt, centre, vel, speed) {
    const want = clamp((speed - 9) / 22, 0, 1);
    this.k = toward(this.k, want, dt * 1.5);
    this.mesh.visible = this.k > 0.01;
    if (!this.mesh.visible) { this.fresh = true; return; }
    const R = 30, dir = speed > 0.1 ? vel.clone().normalize() : new THREE.Vector3(0, 0, 1), len = 1 + speed * 0.12;
    const pos = this.mesh.geometry.attributes.position.array, col = this.mesh.geometry.attributes.color.array;
    for (let i = 0; i < this.n; i++) {
      const o = this.o[i];
      if (this.fresh) this.spawn(o, dir, R, false);
      // the air stands still: seen from the moving craft it streams back past it
      o.addScaledVector(vel, -dt);
      if (o.dot(dir) < -R || o.length() > R * 1.2) this.spawn(o, dir, R, true);
      const p = centre.clone().add(o), q = p.clone().addScaledVector(dir, -len);
      pos.set([p.x, p.y, p.z, q.x, q.y, q.z], i * 6);
      const fade = clamp(1 - o.length() / (R * 1.1), 0, 1) * this.k * 0.75;
      col.set([1, 1, 1, fade, 1, 1, 1, 0], i * 8);
    }
    this.fresh = false;
    this.mesh.geometry.attributes.position.needsUpdate = true; this.mesh.geometry.attributes.color.needsUpdate = true;
  }
}

export class AirMod {
  constructor(stage, parent) {
    this.st = stage;
    this.group = new THREE.Group(); this.group.name = 'aircraft'; parent.add(this.group);
    this.crafts = CRAFTS.map(c => new Craft(this, c));
    this.wind = new Wind(parent, stage.low);
    this.ready = this.load();
  }
  async load() {
    const loader = this.st.loader || (this.st.loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder));
    await Promise.all(this.crafts.map(k => k.load(loader)));
  }
  craft(id) { return this.crafts.find(k => k.c.id === id); }
  rides() {
    return this.crafts.map(k => { k.item = { id: k.c.id, name: k.c.name, label: k.c.label, entry: [0, 0], r: 2.4, face: 0, hit: [k.root], craft: k }; k.setEntry(); return k.item; });
  }
  board(on, r) {
    const k = r.craft, S = this.st;
    on.girl = k.seatG; on.pet = k.seatP; on.pose = 'drive'; on.petPose = 'sit'; on.lerp = 0.9; on.petDrop = 0.04;
    on.wheel = k.spin; on.aircraft = k.c.id;
    on.cam = { pitchT: S.pitchT, distT: S.distT };
    S.distT = k.c.cam; S.pitchT = 0.32; k.upWas = true;
  }
  exit(on) {
    const k = on.r.craft;
    const e = k.exitSpot(); if (e) return e;
    const [x, z] = k.side(k.c.side + 0.9); return { x, z, face: k.s.h - PI / 2 };
  }
  left(on) {
    const S = this.st, k = on.r.craft;
    if (on.cam) { S.pitchT = on.cam.pitchT; S.distT = on.cam.distT; }
    S.camFree = false; k.s.v = 0; k.s.tr = 0; k.setEntry();
  }
  hint(on) {
    if (on.t < on.lerp) return null;
    const k = on.r.craft, s = k.s;
    if (k.c.kind === 'heli') return s.mode === 'ground' ? 'Xuống' : s.mode === 'home' ? 'Tự lái' : 'Về sân bay';
    if (s.mode === 'ground') return s.v < 0.5 ? 'Xuống' : null;
    if (s.mode === 'auto') return s.auto.phase === 'taxi' || s.auto.phase === 'line' ? 'Dừng lại' : null;
    if (s.mode === 'fly') return 'Về sân bay';
    if (s.mode === 'land') return s.land.phase === 'roll' ? null : 'Bay tiếp';
    return null;
  }
  press(on) {
    const k = on.r.craft, s = k.s;
    if (k.c.kind === 'heli') {
      if (s.mode === 'air') { s.mode = 'home'; return true; }
      if (s.mode === 'home') { s.mode = 'air'; return true; }
      return false;
    }
    if (s.mode === 'auto') { s.mode = 'ground'; s.auto = null; return true; }
    if (s.mode === 'fly') { k.startLanding(); return true; }
    if (s.mode === 'land' && s.land.phase !== 'roll') { s.mode = 'fly'; s.land = null; return true; }
    return false;
  }
  // which of the ▲ ▼ buttons to show while she flies one (null: none)
  pad(on) {
    if (!on || on.r.mod !== this || on.t < on.lerp) return null;
    const k = on.r.craft, s = k.s;
    if (k.c.kind === 'heli') return s.mode === 'home' ? null : s.mode === 'ground' ? 'up' : 'both';
    if (s.mode === 'ground') return 'up';
    if (s.mode === 'fly') return 'both';
    return null;
  }
  step(dt, on) {
    dt = Math.min(dt, 0.05);
    on.r.craft.step(dt, on);
    return false;
  }
  update(dt, on) {
    dt = Math.min(dt, 0.05);
    const mine = on && on.r.mod === this ? on.r.craft : null;
    for (const k of this.crafts) if (k !== mine) { const s = k.s; s.v = toward(s.v, 0, 5 * dt); if (s.v > 0) { s.x += Math.sin(s.h) * s.v * dt; s.z += Math.cos(s.h) * s.v * dt; } k.animate(dt, null); }
    // the wind is drawn round the craft she flies
    if (mine) {
      const s = mine.s, vel = mine.c.kind === 'heli' ? new THREE.Vector3(s.vx, s.vy, s.vz) : new THREE.Vector3(Math.sin(s.h) * s.v, s.vy, Math.cos(s.h) * s.v);
      this.wind.update(dt, mine.root.position, vel, vel.length());
    } else this.wind.update(dt, new THREE.Vector3(), new THREE.Vector3(), 0);
  }
}
