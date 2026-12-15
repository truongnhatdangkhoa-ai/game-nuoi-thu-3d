// The players on the snow island ("người chơi AI"): about thirty children in winter clothes who live there.
// Most of them walk about the bottom of the mountain, stop to chat and have snowball fights with each other;
// some ride the chair lift up and ski down the run, over and over. The girl can join in: the button "Ném tuyết"
// (or a tap on one of them) throws a snowball, and whoever she hits throws back at her.
// All of them are drawn with a few instanced meshes (one per body part), so thirty cost about as much as one.
import * as THREE from 'three';
import { SNOW, islandU, walkable, blocked, zoneAt } from './island.js';
import { SX, SZ, snowY, RUN, runZ, TOP, LIFT, LIFT_BOARD, LIFT_EXIT, SKI_START, FINISH_X, KICK } from './snowisle.js';

const PI = Math.PI;
export const KIDS_N = 30, SKIERS = 7;
const G = 9.8;
const lerpA = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[(Math.random() * a.length) | 0];

// ---------- where they play: open, gently sloping snow at the bottom of the mountain (world coordinates) ----------
export const SPOTS = (() => {
  const out = [];
  for (let lx = -40; lx <= 6; lx += 1.5) for (let lz = -38; lz <= 38; lz += 1.5) {
    const x = SX + lx, z = SZ + lz;
    if (islandU(SNOW, x, z) > 0.82 || zoneAt(x, z) !== zoneAt(SX, SZ)) continue;
    if (!walkable(x, z) || blocked(x, z, 0.9)) continue;
    // not on the ski run, where the skiers come down
    if (lx > RUN.x1 - 3 && Math.abs(lz - runZ(Math.min(RUN.x0, lx))) < RUN.w + 1.2) continue;
    // not up the mountain: the ground must be fairly flat and low
    const y = snowY(x, z), sl = Math.max(Math.abs(snowY(x + 0.8, z) - y), Math.abs(snowY(x, z + 0.8) - y)) / 0.8;
    if (y > 2.2 || sl > 0.32) continue;
    out.push([x, z]);
  }
  return out;
})();
// where the skiers wait for the lift (beside the girl's own place) and where they start down the run
const QUEUE = { x: LIFT_BOARD.x - LIFT.d.x * 1.6 - LIFT.side.x * 0.4, z: LIFT_BOARD.z - LIFT.d.z * 1.6 - LIFT.side.z * 0.4 };
const SKI_TOP = { x: SKI_START.x - 0.2, z: SKI_START.z + 1.1 };

// ---------- the look ----------
const COATS = [0xe8484f, 0x3d8fd6, 0x5cc96b, 0xffd23f, 0x9b6cf0, 0xff7ab3, 0xff9f2e, 0x2fb8b0, 0x7a5cff, 0xf25f8c, 0x4a6fe3, 0x8fd14f];
const HATS = [0xffffff, 0xe8484f, 0x3d8fd6, 0xffd23f, 0x5cc96b, 0xff7ab3, 0x9b6cf0, 0xff9f2e];
const PANTS = [0x2d3a5a, 0x4a4f66, 0x2f5d8a, 0x5a3a2e, 0x333344, 0x6b4f8a];
const SKIN = [0xffe0c7, 0xf6d0b1, 0xe8b894, 0xc98e66, 0xa8714a, 0xffd9bd];
const HAIR = [0x4a2e1c, 0x6a4428, 0x2e2628, 0x8a5a2b, 0xd9a55a, 0x7a3a20];
const BOARDS = [0x3d8fd6, 0xe8484f, 0x5cc96b, 0xffd23f, 0x9b6cf0];
export const NAMES = ['An', 'Bình', 'Chi', 'Dũng', 'Giang', 'Hà', 'Hải', 'Hân', 'Hoa', 'Huy', 'Khang', 'Khoa', 'Lan', 'Linh', 'Long', 'Mai', 'Minh', 'My', 'Nam', 'Ngân', 'Nhi', 'Phát', 'Phúc', 'Quân', 'Quỳnh', 'Tâm', 'Thảo', 'Trang', 'Tú', 'Vy'];

// the parts: geometry, where each sits on the body and which colour it takes
// (y up, facing +z, feet at 0; the hips at 0.42 and the shoulders at 0.8)
const HIP = 0.42, SHO = 0.8;
function partGeos() {
  const leg = new THREE.CylinderGeometry(0.08, 0.07, 0.36, 10); leg.translate(0, -0.18, 0);
  const boot = new THREE.BoxGeometry(0.14, 0.1, 0.22); boot.translate(0, -0.37, 0.03);
  const arm = new THREE.CylinderGeometry(0.065, 0.055, 0.32, 10); arm.translate(0, -0.16, 0);
  const mitt = new THREE.SphereGeometry(0.07, 10, 8); mitt.translate(0, -0.34, 0);
  const body = new THREE.CylinderGeometry(0.17, 0.24, 0.48, 14); body.translate(0, 0.62, 0);
  const scarf = new THREE.TorusGeometry(0.135, 0.055, 8, 18); scarf.rotateX(PI / 2); scarf.translate(0, 0.86, 0);
  const tail = new THREE.BoxGeometry(0.09, 0.26, 0.05); tail.translate(0.08, 0.74, 0.17);
  const head = new THREE.SphereGeometry(0.21, 18, 14); head.translate(0, 1.07, 0);
  const hair = new THREE.SphereGeometry(0.215, 16, 12, 0, PI * 2, 0, PI * 0.52); hair.rotateX(-0.55); hair.translate(0, 1.07, -0.01);
  const hat = new THREE.SphereGeometry(0.22, 16, 10, 0, PI * 2, 0, PI / 2); hat.scale(1, 0.95, 1); hat.translate(0, 1.11, 0);
  const brim = new THREE.TorusGeometry(0.2, 0.04, 8, 20); brim.rotateX(PI / 2); brim.translate(0, 1.12, 0);
  const pom = new THREE.SphereGeometry(0.075, 10, 8); pom.translate(0, 1.34, 0);
  const eye = new THREE.SphereGeometry(0.028, 8, 6); eye.scale(1, 1.3, 0.6);
  const mouth = new THREE.TorusGeometry(0.045, 0.011, 6, 12, PI); mouth.rotateZ(PI); mouth.translate(0, 0.985, 0.198);
  const board = new THREE.BoxGeometry(0.3, 0.035, 1.3);
  return { mouth, leg, boot, arm, mitt, body, scarf, tail, head, hair, hat, brim, pom, eye, board };
}

export class SnowKids {
  constructor(stage, nav) {
    this.st = stage; this.nav = nav;
    this.group = new THREE.Group(); this.group.name = 'snowKids';
    const geo = partGeos(), N = KIDS_N;
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75 });
    const mk = (g, n, m = mat) => { const im = new THREE.InstancedMesh(g, m, n); im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.group.add(im); return im; };
    const eyeM = new THREE.MeshStandardMaterial({ color: 0x2a2230, roughness: 0.3 });
    this.m = {
      legs: mk(geo.leg, N * 2), boots: mk(geo.boot, N * 2), arms: mk(geo.arm, N * 2), mitts: mk(geo.mitt, N * 2),
      body: mk(geo.body, N), scarf: mk(geo.scarf, N), tail: mk(geo.tail, N), head: mk(geo.head, N), hair: mk(geo.hair, N),
      hat: mk(geo.hat, N), brim: mk(geo.brim, N), pom: mk(geo.pom, N), eyes: mk(geo.eye, N * 2, eyeM), mouth: mk(geo.mouth, N, eyeM), board: mk(geo.board, N),
    };
    this.m.eyes.castShadow = false; this.m.mouth.castShadow = false;
    // the snowballs and the bursts of snow where they land
    const snowM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, emissive: 0x8899aa, emissiveIntensity: 0.15 });
    this.ballMesh = mk(new THREE.SphereGeometry(0.1, 10, 8), 48, snowM);
    this.puffMesh = mk(new THREE.SphereGeometry(0.075, 8, 6), 160, snowM); this.puffMesh.castShadow = false;
    this.balls = []; this.puffs = [];
    // the children
    const c = new THREE.Color();
    this.kids = [];
    for (let i = 0; i < N; i++) {
      const ski = i < SKIERS, [x, z] = ski ? [QUEUE.x + rnd(-2, 2), QUEUE.z + rnd(-2, 2)] : pick(SPOTS);
      const k = {
        i, name: NAMES[i % NAMES.length], ski, x, z, y: snowY(x, z), h: rnd(-PI, PI), v: 0, sc: rnd(1.15, 1.32),
        state: ski ? 'toLift' : 'idle', t: rnd(0, 3), path: [], speed: rnd(1.3, 1.8), ph: rnd(0, 6), lean: 0, side: 0,
        wob: rnd(0, 6), amp: rnd(0.6, 1.3), vmax: rnd(6, 8.5), act: null, actT: 0, tgt: null, cool: rnd(1, 3), throws: 0, grudge: 0, until: 0, fallT: 0, hitT: 0, sitK: 0, air: 0, vy: 0, chair: null,
      };
      if (ski && i < 3) { k.state = 'ski'; k.lx = RUN.x0 - i * 9; k.x = SX + k.lx; k.z = SZ + runZ(k.lx); k.v = 4; }
      this.kids.push(k);
      const col = (m, j, hex) => m.setColorAt(j, c.setHex(hex));
      const coat = COATS[(i * 5 + 3) % COATS.length], hat = HATS[(i * 3 + 1) % HATS.length], skin = SKIN[(i * 7) % SKIN.length];
      for (const s of [0, 1]) { col(this.m.legs, i * 2 + s, PANTS[i % PANTS.length]); col(this.m.boots, i * 2 + s, i % 3 ? 0x3a2a22 : 0xb03a3a); col(this.m.arms, i * 2 + s, coat); col(this.m.mitts, i * 2 + s, hat === 0xffffff ? 0xe8484f : hat); col(this.m.eyes, i * 2 + s, 0x2a2230); }
      col(this.m.body, i, coat); const sc = COATS[(i * 5 + 8) % COATS.length]; col(this.m.scarf, i, sc); col(this.m.tail, i, sc);
      col(this.m.head, i, skin); col(this.m.hair, i, HAIR[(i * 5) % HAIR.length]); col(this.m.hat, i, hat); col(this.m.brim, i, hat === 0xffffff ? 0xdfe8f2 : 0xffffff);
      col(this.m.pom, i, hat === 0xffffff ? COATS[i % COATS.length] : 0xffffff); col(this.m.board, i, BOARDS[i % BOARDS.length]);
    }
    for (const im of Object.values(this.m)) if (im.instanceColor) im.instanceColor.needsUpdate = true;
    this.hits = 0; this.gotHit = 0; this.sayT = 0; this.told = false; this.visible = true;
    this._m = new THREE.Matrix4(); this._r = new THREE.Matrix4(); this._p = new THREE.Matrix4(); this._v = new THREE.Vector3(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(); this._s = new THREE.Vector3();
    this.hide = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let j = 0; j < 48; j++) this.ballMesh.setMatrixAt(j, this.hide);
    for (let j = 0; j < 160; j++) this.puffMesh.setMatrixAt(j, this.hide);
    this.draw();
  }
  say(m) { if (this.st && this.st.onSay) this.st.onSay(m); }

  // ---------- the girl's part ----------
  girl() { const S = this.st; return S && S.player ? S.player : null; }
  girlHere() { const P = this.girl(); return !!P && islandU(SNOW, P.position.x, P.position.z) < 1.05; }
  canThrow() { const S = this.st; return this.girlHere() && !S.riding() && !S.swimming(S.player) && !(S.throwT > 0); }
  // throw at a child: the one tapped, else the nearest in front of her, else straight ahead
  girlThrow(kid) {
    const S = this.st, P = S.player; if (!this.canThrow()) return false;
    S.stopWalk();
    const v = this._v.set(0, 0, 1).applyQuaternion(P.quaternion), fx = v.x, fz = v.z;
    let tgt = kid || null;
    if (!tgt) {
      let best = 1e9;
      for (const k of this.kids) {
        if (k.state === 'lift') continue;
        const dx = k.x - P.position.x, dz = k.z - P.position.z, d = Math.hypot(dx, dz); if (d > 18 || d < 0.6) continue;
        const cos = (dx * fx + dz * fz) / d; if (cos < 0.45) continue;
        const sc = d * (1.6 - cos); if (sc < best) { best = sc; tgt = k; }
      }
    }
    const face = tgt ? Math.atan2(tgt.x - P.position.x, tgt.z - P.position.z) : Math.atan2(fx, fz);
    P.quaternion.setFromAxisAngle(this._v.set(0, 1, 0), face); P.rotation.set(0, face, 0);
    S.walk.face = face; S.walk.v = 0;
    S.throwT = 0.001; S.throwAt = tgt; S.throwFace = face; S.throwDone = false;
    return true;
  }
  // called by the stage when her arm comes over: the ball leaves her hand
  girlRelease() {
    const S = this.st, P = S.player, face = S.throwFace, tgt = S.throwAt;
    const from = new THREE.Vector3(P.position.x + Math.cos(face) * 0.28 + Math.sin(face) * 0.3, P.position.y + 1.45, P.position.z - Math.sin(face) * 0.28 + Math.cos(face) * 0.3);
    const to = tgt ? this.aimAt(tgt) : new THREE.Vector3(P.position.x + Math.sin(face) * 11, 0, P.position.z + Math.cos(face) * 11);
    if (!tgt) to.y = snowY(to.x, to.z) + 0.3;
    this.launch(from, to, 'girl', tgt, tgt ? 0.25 : 0);
  }
  // a tap on a child throws at them
  tap(ray) {
    if (!this.canThrow()) return false;
    const hit = ray.intersectObjects([this.m.body, this.m.head, this.m.hat], false)[0];
    if (!hit || hit.instanceId == null) return false;
    const k = this.kids[hit.instanceId];
    const P = this.girl().position; if (Math.hypot(k.x - P.x, k.z - P.z) > 22) return false;
    return this.girlThrow(k);
  }

  // ---------- snowballs ----------
  center(k) { return new THREE.Vector3(k.x, k.y + 0.62 * k.sc, k.z); }
  aimAt(k) {
    // where they'll be when the ball gets there, more or less
    const P = this.center(k), lead = 0.45;
    if (k.v > 0.1) { P.x += Math.sin(k.h) * k.v * lead; P.z += Math.cos(k.h) * k.v * lead; }
    return P;
  }
  launch(from, to, by, tgt, err = 0.5) {
    if (this.balls.length >= 48) return;
    to = to.clone(); to.x += rnd(-err, err); to.z += rnd(-err, err); to.y += rnd(-err * 0.4, err * 0.4);
    const d = Math.hypot(to.x - from.x, to.z - from.z), T = Math.max(0.3, Math.min(1.1, d / 13));
    const v = new THREE.Vector3((to.x - from.x) / T, (to.y - from.y) / T + 0.5 * G * T, (to.z - from.z) / T);
    this.balls.push({ p: from.clone(), v, by, tgt, life: 0 });
  }
  burst(p, n = 9) {
    for (let j = 0; j < n && this.puffs.length < 160; j++) this.puffs.push({ p: p.clone(), v: new THREE.Vector3(rnd(-1.6, 1.6), rnd(0.6, 2.6), rnd(-1.6, 1.6)), life: 0, max: rnd(0.35, 0.65), s: rnd(0.7, 1.4) });
  }
  stepBalls(dt) {
    const S = this.st, P = this.girl(), pen = S && S.pen;
    for (let j = this.balls.length - 1; j >= 0; j--) {
      const b = this.balls[j];
      b.life += dt; b.v.y -= G * dt; b.p.addScaledVector(b.v, dt);
      let hit = null;
      for (const k of this.kids) {
        if (k === b.by || k.state === 'lift') continue;
        const dx = b.p.x - k.x, dz = b.p.z - k.z; if (dx * dx + dz * dz > 0.3) continue;
        const dy = b.p.y - k.y; if (dy > 0.05 && dy < 1.45 * k.sc) { hit = k; break; }
      }
      if (hit) { this.burst(b.p); this.hitKid(hit, b.by); this.balls.splice(j, 1); continue; }
      if (P && b.by !== 'girl') {
        const dx = b.p.x - P.position.x, dz = b.p.z - P.position.z, dy = b.p.y - P.position.y;
        if (dx * dx + dz * dz < 0.16 && dy > 0.1 && dy < 1.8) { this.burst(b.p); this.hitGirl(); this.balls.splice(j, 1); continue; }
        if (pen) { const ex = b.p.x - pen.position.x, ez = b.p.z - pen.position.z, ey = b.p.y - pen.position.y; if (ex * ex + ez * ez < 0.12 && ey > -0.1 && ey < 0.7) { this.burst(b.p, 6); this.balls.splice(j, 1); continue; } }
      }
      if (b.p.y < snowY(b.p.x, b.p.z) || b.life > 3) { b.p.y = Math.max(b.p.y, snowY(b.p.x, b.p.z)); this.burst(b.p, 7); this.balls.splice(j, 1); }
    }
    for (let j = this.puffs.length - 1; j >= 0; j--) {
      const f = this.puffs[j]; f.life += dt; f.v.y -= 6 * dt; f.p.addScaledVector(f.v, dt);
      if (f.life > f.max) this.puffs.splice(j, 1);
    }
  }
  hitKid(k, by) {
    if (by === 'girl') {
      this.hits++;
      if (this.hits === 1) this.say(`Trúng ${k.name} rồi! Coi chừng bạn ấy ném lại đó`);
      else if (this.hits % 5 === 0) this.say(`Bé đã ném trúng ${this.hits} lần!`);
      k.grudge = 2 + ((Math.random() * 2) | 0);
    } else if (by && by.state !== 'lift') {
      // hit back at whoever threw it, if they're not too far
      if (k.state !== 'ski' && Math.hypot(by.x - k.x, by.z - k.z) < 14 && !k.ski) { k.tgt = by; if (k.state !== 'fight') this.startFight(k, by, rnd(6, 12)); }
    }
    if (k.state === 'ski' || k.state === 'lift' || k.state === 'toLift' || k.state === 'wait' || k.state === 'top') { k.hitT = 0.5; return; }
    k.act = Math.random() < 0.22 ? 'fall' : 'hit'; k.actT = 0; k.v = 0;
    if (by === 'girl' && k.grudge) { k.tgt = 'girl'; if (k.state !== 'fight') { k.state = 'fight'; k.until = 20; k.t = 0; } k.cool = Math.min(k.cool, rnd(0.6, 1.2)); }
  }
  hitGirl() {
    this.gotHit++;
    const S = this.st; S.girlHitT = 0.45;
    if (this.sayT <= 0) { this.say(this.gotHit === 1 ? 'Ối, bé bị trúng tuyết! Bấm "Ném tuyết" để ném lại nhé' : pick(['Ối, trúng bé rồi!', 'Bé bị trúng một quả!', 'Lạnh quá, ném lại đi!'])); this.sayT = 9; }
  }

  // ---------- what each child does ----------
  startFight(k, tgt, time) {
    k.state = 'fight'; k.tgt = tgt; k.until = time; k.t = 0; k.path = []; k.cool = Math.min(k.cool, rnd(0.4, 1.6));
  }
  goTo(k, x, z) {
    const p = this.nav ? this.nav.path(k.x, k.z, x, z) : [[x, z]];
    k.path = p ? p.slice() : []; k.state = 'walk';
  }
  free(x, z) { return walkable(x, z) && !blocked(x, z, 0.25) && islandU(SNOW, x, z) < 0.95; }
  // walk along the path; true when there
  walk(k, dt) {
    if (!k.path.length) return true;
    const [tx, tz] = k.path[0], dx = tx - k.x, dz = tz - k.z, d = Math.hypot(dx, dz);
    if (d < 0.3) { k.path.shift(); return !k.path.length; }
    k.v = Math.min(k.speed, k.v + dt * 3);
    const step = Math.min(d, k.v * dt);
    k.x += dx / d * step; k.z += dz / d * step;
    k.h = lerpA(k.h, Math.atan2(dx, dz), Math.min(1, dt * 8));
    k.ph += step * 3.4 / k.sc;
    return false;
  }
  // a step toward (dir +1) or away from (-1) a point, if the ground there is open
  edge(k, tx, tz, dir, dt) {
    const dx = (tx - k.x) * dir, dz = (tz - k.z) * dir, d = Math.hypot(dx, dz) || 1, s = k.speed * 0.8 * dt;
    const nx = k.x + dx / d * s, nz = k.z + dz / d * s;
    if (!this.free(nx, nz)) { k.v = 0; return; }
    k.x = nx; k.z = nz; k.v = k.speed * 0.8; k.ph += s * 3.4 / k.sc;
  }
  targetPos(k) {
    if (k.tgt === 'girl') { const P = this.girl(); return P && this.girlHere() ? P.position : null; }
    const o = k.tgt; if (!o || o.state === 'lift' || o.state === 'ski' || o.ski) return null;
    return o;
  }
  think(k, dt) {
    k.t += dt;
    if (k.act) {
      // being hit or lying in the snow stops everything else
      k.actT += dt;
      if (k.act === 'hit' && k.actT > 0.7) k.act = null;
      if (k.act === 'fall' && k.actT > 2.0) k.act = null;
      if (k.act === 'throw') {
        if (!k.released && k.actT > 0.95) { k.released = true; this.throwFrom(k); }
        if (k.actT > 1.25) k.act = null;
      }
      k.v = 0;
      return;
    }
    if (k.ski) return this.thinkSki(k, dt);
    const P = this.girl(), gHere = this.girlHere();
    if (k.state === 'idle') {
      k.v = Math.max(0, k.v - dt * 4);
      // look at someone close by
      if (k.look) k.h = lerpA(k.h, Math.atan2(k.look.x - k.x, k.look.z - k.z), Math.min(1, dt * 3));
      // now and then a friendly snowball at the girl as she passes
      if (gHere && Math.random() < dt * 0.04 && Math.hypot(P.position.x - k.x, P.position.z - k.z) < 10) { k.grudge = 1; return this.startFight(k, 'girl', 8); }
      if (k.t > (k.wait || 3)) {
        k.t = 0; k.look = null;
        const r = Math.random();
        if (r < 0.5) {
          // a snowball fight with someone close
          const near = this.kids.filter(o => o !== k && !o.ski && o.state !== 'fight' && !o.act && Math.hypot(o.x - k.x, o.z - k.z) < 15);
          if (near.length) { const o = pick(near), T = rnd(12, 24); this.startFight(k, o, T); this.startFight(o, k, T); return; }
        }
        if (r < 0.65) {
          const near = this.kids.filter(o => o !== k && !o.ski && Math.hypot(o.x - k.x, o.z - k.z) < 6);
          if (near.length) { k.look = pick(near); k.wait = rnd(2, 5); return; }
        }
        const [x, z] = pick(SPOTS); this.goTo(k, x, z);
      }
      return;
    }
    if (k.state === 'walk') {
      if (this.walk(k, dt)) { k.state = 'idle'; k.t = 0; k.wait = rnd(1.5, 5); k.v = 0; }
      else if (k.t > 40) { k.state = 'idle'; k.t = 0; k.path = []; }
      return;
    }
    if (k.state === 'fight') {
      const tp = this.targetPos(k);
      if (!tp || k.t > k.until || (k.tgt === 'girl' && k.grudge <= 0)) { k.state = 'idle'; k.t = 0; k.wait = rnd(1, 3); k.tgt = null; k.grudge = 0; return; }
      const dx = tp.x - k.x, dz = tp.z - k.z, d = Math.hypot(dx, dz);
      k.h = lerpA(k.h, Math.atan2(dx, dz), Math.min(1, dt * 6));
      if (d > 9) this.edge(k, tp.x, tp.z, 1, dt);
      else if (d < 3.2) this.edge(k, tp.x, tp.z, -1, dt);
      else {
        k.v = Math.max(0, k.v - dt * 5);
        // a little sidestep now and then, to dodge
        if (Math.sin(k.t * 1.3 + k.i) > 0.85) { const sx = k.x + Math.cos(k.h) * 0.6 * dt * 2, sz = k.z - Math.sin(k.h) * 0.6 * dt * 2; if (this.free(sx, sz)) { k.x = sx; k.z = sz; k.ph += dt * 2; } }
      }
      k.cool -= dt;
      if (k.cool <= 0 && d < 13) { k.act = 'throw'; k.actT = 0; k.released = false; k.cool = rnd(1.6, 3.4); }
      return;
    }
    // anything else: start again
    k.state = 'idle'; k.t = 0;
  }
  throwFrom(k) {
    const tp = this.targetPos(k); if (!tp) return;
    const c = Math.cos(k.h), s = Math.sin(k.h);
    const from = new THREE.Vector3(k.x + c * 0.25 * k.sc + s * 0.15, k.y + 1.15 * k.sc, k.z - s * 0.25 * k.sc + c * 0.15);
    let to;
    if (k.tgt === 'girl') { const P = this.girl().position; to = new THREE.Vector3(P.x, P.y + 1.0, P.z); k.grudge--; }
    else to = this.aimAt(k.tgt);
    this.launch(from, to, k, k.tgt, k.tgt === 'girl' ? 0.45 : 0.6);
  }
  // the skiers: wait for a chair, ride up, ski down, walk back to the lift
  thinkSki(k, dt) {
    const S = this.st, snow = S && S.rides && S.rides.mods.find(m => m.chairs);
    if (k.state === 'toLift') {
      if (!k.path.length) { const p = this.nav ? this.nav.path(k.x, k.z, QUEUE.x + rnd(-0.8, 0.8), QUEUE.z + rnd(-0.8, 0.8)) : null; k.path = p ? p.slice() : [[QUEUE.x, QUEUE.z]]; }
      if (this.walk(k, dt)) { k.state = 'wait'; k.t = 0; k.v = 0; }
      return;
    }
    if (k.state === 'wait') {
      k.h = lerpA(k.h, Math.atan2(LIFT.d.x, LIFT.d.z) + PI, Math.min(1, dt * 3));
      if (!snow || k.t < 1.5) return;
      const girlChair = S.rides.on && S.rides.on.chair;
      for (const c of snow.chairs) {
        const s = c.userData.s; if (s < 0.5 || s > 1.3 || c === girlChair) continue;
        const used = this.kids.filter(o => o.chair === c).length; if (used >= 2) continue;
        // the girl waiting for a chair goes first
        if (S.rides.on && S.rides.on.r.id === 'lift' && S.rides.on.phase === 'wait') continue;
        c.userData.kids = used + 1; k.chair = c; k.seat = used ? 'pet' : 'girl'; k.state = 'lift'; k.t = 0; k.from = [k.x, k.y, k.z]; return;
      }
      return;
    }
    if (k.state === 'lift') {
      const c = k.chair, m = c.userData[k.seat];
      m.getWorldPosition(this._v);
      const e = Math.min(1, k.t / 0.5);
      k.x = k.from[0] + (this._v.x - k.from[0]) * e; k.z = k.from[2] + (this._v.z - k.from[2]) * e;
      k.yOver = k.from[1] + (this._v.y - HIP * k.sc - k.from[1]) * e + Math.sin(e * PI) * 0.3;
      k.h = lerpA(k.h, c.rotation.y, Math.min(1, dt * 8)); k.sitK = Math.min(1, k.sitK + dt * 4); k.v = 0;
      if (c.userData.s > LIFT.L - 0.5 && c.userData.s < LIFT.L + 2) {
        c.userData.kids = Math.max(0, (c.userData.kids || 1) - 1); k.chair = null; k.yOver = null; k.sitK = 0; k.x = LIFT_EXIT.x + rnd(-0.8, 0.8); k.z = LIFT_EXIT.z + rnd(-0.6, 0.6);
        k.state = 'top'; k.t = 0; k.path = [[SKI_TOP.x + rnd(-0.6, 0.6), SKI_TOP.z + rnd(-0.6, 0.6)]];
      }
      return;
    }
    if (k.state === 'top') {
      if (this.walk(k, dt) && k.t > 2) {
        // wait for the run to be clear of the girl at the top
        const on = S && S.rides && S.rides.on;
        if (on && on.k && on.k.x - SX > RUN.x0 - 6 && !on.k.done) return;
        k.state = 'ski'; k.lx = Math.min(RUN.x0, k.x - SX); k.dz0 = k.z - SZ - runZ(k.lx); k.v = 1; k.t = 0; k.wob = rnd(0, 6); k.amp = rnd(0.6, 1.3); k.vmax = rnd(6, 8.5); k.air = 0; k.vy = 0;
      }
      return;
    }
    if (k.state === 'ski') {
      // down the run (toward -x), swinging from side to side; over the jump
      const lx0 = k.lx;
      const slope = (snowY(SX + k.lx + 0.5, SZ + runZ(k.lx)) - snowY(SX + k.lx - 0.5, SZ + runZ(k.lx)));
      const end = k.lx < FINISH_X;
      k.v += (end ? -11 : slope * 5 - 0.4) * dt; k.v = Math.max(end ? 0 : 1.2, Math.min(k.vmax, k.v));
      k.lx -= k.v * dt;
      const sway = Math.sin(k.t * 1.6 + k.wob) * k.amp * Math.min(1, (RUN.x0 - k.lx) / 4);
      k.dz0 = (k.dz0 || 0) * Math.exp(-dt * 2);
      const lz = runZ(k.lx) + sway + k.dz0, nx = SX + k.lx, nz = SZ + lz;
      k.h = Math.atan2(nx - k.x, nz - k.z) || k.h; k.side = Math.cos(k.t * 1.6 + k.wob) * 0.35;
      k.x = nx; k.z = nz;
      // the jump: off the lip into the air
      const g = snowY(k.x, k.z);
      const lip = KICK.x0 - KICK.len;
      if (!k.air && lx0 >= lip && k.lx < lip) { k.air = 1; k.vy = 2.6 + k.v * 0.2; k.yAir = g; }
      if (k.air) { k.vy -= G * dt; k.yAir += k.vy * dt; if (k.yAir <= g) { k.air = 0; } }
      k.yOver = k.air ? k.yAir : null;
      if (end && k.v <= 0.05) { k.state = 'toLift'; k.path = []; k.t = 0; k.side = 0; k.yOver = null; }
      return;
    }
    k.state = 'toLift';
  }

  // ---------- every frame ----------
  update(dt) {
    dt = Math.min(dt, 0.05);
    this.sayT -= dt;
    const S = this.st, here = this.girlHere();
    if (here && !this.told) { this.told = true; this.say('Ở Đảo Tuyết có các bạn đang chơi ném tuyết. Bấm "Ném tuyết" hoặc chạm vào một bạn để ném nhé!'); }
    // the girl's own throw: her arm comes over and the ball leaves at 0.25 s
    if (S && S.throwT > 0) {
      S.throwT += dt;
      if (!S.throwDone && S.throwT > 0.22) { S.throwDone = true; this.girlRelease(); }
      if (S.throwT > 0.5) S.throwT = 0;
    }
    if (S && S.girlHitT > 0) S.girlHitT -= dt;
    for (const k of this.kids) this.think(k, dt);
    // keep out of each other's way (and the girl's)
    const P = here ? this.girl().position : null;
    for (let a = 0; a < this.kids.length; a++) {
      const k = this.kids[a]; if (k.state === 'lift' || k.state === 'ski') continue;
      for (let b = a + 1; b < this.kids.length; b++) {
        const o = this.kids[b]; if (o.state === 'lift' || o.state === 'ski') continue;
        const dx = o.x - k.x, dz = o.z - k.z, d2 = dx * dx + dz * dz; if (d2 > 0.5 || d2 < 1e-6) continue;
        const d = Math.sqrt(d2), push = (0.71 - d) * 0.5;
        const kx = k.x - dx / d * push, kz = k.z - dz / d * push, ox = o.x + dx / d * push, oz = o.z + dz / d * push;
        if (this.free(kx, kz)) { k.x = kx; k.z = kz; } if (this.free(ox, oz)) { o.x = ox; o.z = oz; }
      }
      if (P) { const dx = k.x - P.x, dz = k.z - P.z, d = Math.hypot(dx, dz); if (d < 0.8 && d > 1e-3) { const nx = P.x + dx / d * 0.8, nz = P.z + dz / d * 0.8; if (this.free(nx, nz)) { k.x = nx; k.z = nz; } } }
    }
    for (const k of this.kids) k.y = k.yOver != null ? k.yOver : snowY(k.x, k.z);
    this.stepBalls(dt);
    this.t = (this.t || 0) + dt;
    // draw only when the camera is near enough to see them
    const cam = S && S.camera ? S.camera.position : null;
    const near = !cam || Math.hypot(cam.x - SX, cam.z - SZ) < 160;
    this.group.visible = near;
    if (near) this.draw();
  }

  // ---------- drawing: every part of every child, from its pose ----------
  draw() {
    const M = this._m, R = this._r, Pm = this._p, q = this._q, e = this._e, v = this._v, sv = this._s, m = this.m, t = this.t || 0;
    const set = (im, j, base, lx, ly, lz, rx, ry, rz) => {
      Pm.compose(v.set(lx, ly, lz), q.setFromEuler(e.set(rx, ry, rz)), sv.set(1, 1, 1));
      R.multiplyMatrices(base, Pm); im.setMatrixAt(j, R);
    };
    const root = new THREE.Matrix4();
    for (const k of this.kids) {
      const i = k.i;
      // the pose
      let lean = 0, roll = 0, legL = 0, legR = 0, armL = 0, armR = 0, armLz = 0.12, armRz = -0.12, bob = 0, headX = 0, lie = 0, sink = 0;
      const walkAmt = Math.min(1, k.v / 1.2), sw = Math.sin(k.ph);
      legL = sw * 0.55 * walkAmt; legR = -legL; armL = -sw * 0.45 * walkAmt; armR = -armL; bob = Math.abs(Math.cos(k.ph)) * 0.04 * walkAmt;
      if (k.state === 'idle' || k.state === 'wait') { armL += Math.sin(t * 1.7 + i) * 0.06; armR -= Math.sin(t * 1.7 + i) * 0.06; headX = Math.sin(t * 0.9 + i) * 0.08; }
      if (k.state === 'lift') { const s = k.sitK; legL = legR = -1.35 * s; armL = armR = -0.6 * s; }
      if (k.state === 'ski') { legL = legR = 0; lean = 0.22; roll = k.side; armL = armR = -0.35; armLz = 0.6; armRz = -0.6; sink = 0.08; if (k.air) { armLz = 1.2; armRz = -1.2; } }
      if (k.act === 'throw') {
        const a = k.actT;
        if (a < 0.55) { const s = Math.sin(Math.min(1, a / 0.3) * PI / 2); lean = 0.7 * s; armL = armR = -1.1 * s; sink = 0.12 * s; legL = legR = -0.35 * s; }       // scoop up the snow
        else if (a < 0.95) { const s = (a - 0.55) / 0.4; lean = 0.7 * (1 - s) - 0.15 * s; armR = -1.1 - 1.8 * s; armL = -1.1 + 0.4 * s; armRz = -0.3; }               // the arm goes back
        else { const s = Math.min(1, (a - 0.95) / 0.2); lean = -0.15 + 0.35 * s; armR = -2.9 + 2.1 * s; armL = -0.7; armRz = -0.25; }                                     // and over
      }
      if (k.act === 'hit') { const s = Math.sin(Math.min(1, k.actT / 0.7) * PI); lean = -0.35 * s; armL = armR = -2.4 * s; armLz = 0.5 * s; armRz = -0.5 * s; headX = -0.3 * s; }
      if (k.act === 'fall') { const a = k.actT, s = a < 0.35 ? a / 0.35 : a > 1.6 ? Math.max(0, 1 - (a - 1.6) / 0.4) : 1; lie = s; armL = armR = -2.6 * s; armLz = 0.9 * s; armRz = -0.9 * s; legL = -0.4 * s + Math.sin(a * 9) * 0.25 * s; legR = -0.4 * s - Math.sin(a * 9) * 0.25 * s; }
      if (k.hitT > 0) { k.hitT -= 1 / 60; roll += Math.sin(k.hitT * 30) * 0.15; }
      // the body
      const sc = k.sc;
      root.compose(v.set(k.x, k.y + bob * sc - sink * sc + (lie ? 0.08 * lie : 0), k.z), q.setFromEuler(e.set(lean - lie * 1.45, k.h, roll, 'YXZ')), sv.set(sc, sc, sc));
      e.order = 'XYZ';
      set(m.body, i, root, 0, 0, 0, 0, 0, 0);
      set(m.scarf, i, root, 0, 0, 0, 0, 0, 0);
      set(m.tail, i, root, 0, 0, 0, 0.15, 0, 0);
      // the head turns a little and nods
      const hr = new THREE.Matrix4().compose(v.set(0, 0.86, 0), q.setFromEuler(e.set(headX, 0, 0)), sv.set(1, 1, 1)), hb = new THREE.Matrix4().multiplyMatrices(root, hr).multiply(new THREE.Matrix4().makeTranslation(0, -0.86, 0));
      set(m.head, i, hb, 0, 0, 0, 0, 0, 0); set(m.hair, i, hb, 0, 0, 0, 0, 0, 0); set(m.hat, i, hb, 0, 0, 0, 0, 0, 0); set(m.brim, i, hb, 0, 0, 0, 0, 0, 0); set(m.mouth, i, hb, 0, 0, 0, 0, 0, 0); set(m.pom, i, hb, 0, 0, 0, 0, 0, 0);
      set(m.eyes, i * 2, hb, -0.072, 1.03, 0.192, 0, 0, 0); set(m.eyes, i * 2 + 1, hb, 0.072, 1.03, 0.192, 0, 0, 0);
      // legs and boots swing from the hips
      set(m.legs, i * 2, root, -0.09, HIP, 0, legL, 0, 0); set(m.boots, i * 2, root, -0.09, HIP, 0, legL, 0, 0);
      set(m.legs, i * 2 + 1, root, 0.09, HIP, 0, legR, 0, 0); set(m.boots, i * 2 + 1, root, 0.09, HIP, 0, legR, 0, 0);
      // arms and mittens from the shoulders
      set(m.arms, i * 2, root, -0.22, SHO, 0, armL, 0, -armLz); set(m.mitts, i * 2, root, -0.22, SHO, 0, armL, 0, -armLz);
      set(m.arms, i * 2 + 1, root, 0.22, SHO, 0, armR, 0, -armRz); set(m.mitts, i * 2 + 1, root, 0.22, SHO, 0, armR, 0, -armRz);
      // the snowboard under the skiers' feet
      if (k.state === 'ski') set(m.board, i, root, 0, -0.02, 0, 0, 0, 0); else m.board.setMatrixAt(i, this.hide);
    }
    for (const im of Object.values(this.m)) { im.instanceMatrix.needsUpdate = true; im.boundingSphere = null; }
    // the balls and the bursts
    for (let j = 0; j < 48; j++) {
      const b = this.balls[j];
      if (b) { M.makeTranslation(b.p.x, b.p.y, b.p.z); this.ballMesh.setMatrixAt(j, M); } else this.ballMesh.setMatrixAt(j, this.hide);
    }
    for (let j = 0; j < 160; j++) {
      const f = this.puffs[j];
      if (f) { const s = f.s * (1 - f.life / f.max * 0.7); M.compose(f.p, q.identity(), sv.set(s, s, s)); this.puffMesh.setMatrixAt(j, M); } else this.puffMesh.setMatrixAt(j, this.hide);
    }
    this.ballMesh.instanceMatrix.needsUpdate = true; this.puffMesh.instanceMatrix.needsUpdate = true;
  }
}
