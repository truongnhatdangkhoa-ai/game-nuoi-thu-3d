// Motion for a character rigged in Meshy on the Mixamo skeleton: the girl, the boy, and the hamster pet.
// Walking and running come from the animation clips in the file: the two are blended by speed and played
// at the pace of the feet, so they don't slide on the ground. Everything the file has no clip for
// (standing still, sitting on the rides, swimming, fishing, snowboarding, throwing a snowball, and for the
// pet eating, playing, bathing, waving, sleeping) is a pose made here by turning the same bones, and the
// clips and the poses fade into each other.
// The clips the code looks for are in CLIP_NAMES: Walking and Running, and for the girl and the boy a
// swimming clip, played in a loop in the water (see SWIM_LOOP).
import * as THREE from 'three';

// bone names as GLTFLoader leaves them (it drops the ':' of "mixamorig:Hips")
// (the first name found is used: the hamster's short arms are only a shoulder bone and a paw bone)
const B = {
  hips: 'Hips', spine: 'Spine', spine1: 'Spine1', spine2: 'Spine2', neck: 'Neck', head: 'Head',
  lArm: 'LeftArm|LeftShoulder', lFore: 'LeftForeArm|LeftHand', lHand: 'LeftHand', rArm: 'RightArm|RightShoulder', rFore: 'RightForeArm|RightHand', rHand: 'RightHand',
  lUp: 'LeftUpLeg', lLeg: 'LeftLeg', lFoot: 'LeftFoot', rUp: 'RightUpLeg', rLeg: 'RightLeg', rFoot: 'RightFoot',
};
// clips the code looks for, by name (any case)
export const CLIP_NAMES = { walk: /^walk/i, run: /^run/i, swim: /swim/i };
// The part of each swimming clip that loops, in seconds: one whole stroke, chosen with the bones closest
// at the two ends (the girl's "swimming_to_edge" swims for the first two seconds, then she stands up to hold
// the edge, so only its first stroke is used). The last SWIM_FADE seconds of each round fade into the next.
const SWIM_LOOP = [[/to_edge/i, 0.267, 1.4], [/swim_forward/i, 0.7, 2.767]];
const SWIM_FADE = 0.3;
// How far the body travels in one whole cycle of each clip (two steps), in the file's own size, measured
// from the planted foot with tools/clip-stride.mjs (the three files agree within a few centimetres).
const CYCLE = { walk: 1.23, run: 2.64 };
const FILE_H = 1.9;                       // the height Meshy exports at
const RUN_FROM = 0.77, RUN_FULL = 1.23;   // body heights a second: walking below, running above, a mix between
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export class CharAnim {
  // model: the loaded scene (already scaled and placed by the stage); clips: gltf.animations
  // opts.pet: the hamster's poses in place of a child's; opts.handIn: how far to turn the hanging hands in to the legs
  constructor(model, clips, opts = {}) {
    this.model = model; this.pet = !!opts.pet; this.baseY = model.position.y; this._ws = new THREE.Vector3();
    model.traverse(o => { if (o.isSkinnedMesh) { this.mesh = o; o.frustumCulled = false; } });
    this.b = {};
    const find = n => model.getObjectByName('mixamorig' + n) || model.getObjectByName('mixamorig:' + n);
    for (const [k, ns] of Object.entries(B)) this.b[k] = ns.split('|').map(find).find(Boolean);
    if (this.b.lFore === this.b.lHand) { this.b.lHand = null; this.b.rHand = null; }
    this.ok = !!(this.mesh && this.b.hips && this.b.lArm && this.b.lUp);
    // the rest pose (a T-pose) to start every made pose from
    this.restQ = new Map(); this.restP = this.b.hips.position.clone();
    // how far the body comes down to sit: a child onto the seat markers the rides were made with,
    // the pet right down onto its seat or the ground (in the units of the model's parent)
    const hipsH = this.restP.y * model.scale.y;
    this.sitDropBy = this.pet ? hipsH * 0.6 : Math.max(0, hipsH - 0.6);
    // swimming, the hips come down near the water line
    this.swimDropBy = Math.max(0, hipsH - 0.2);
    model.traverse(o => { if (o.isBone) this.restQ.set(o, o.quaternion.clone()); });
    this.all = [...this.restQ.keys()];
    // how far each arm is raised above level in the rest pose (a T-pose has 0; the hamster holds its arms up),
    // so 'down' below always counts from level
    model.updateMatrixWorld(true);
    const inv = model.matrixWorld.clone().invert(), wp = o => o.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv);
    const lift = (up, fo) => { if (!up || !fo) return 0; const end = fo.children.find(c => c.isBone) || fo; const d = wp(end).sub(wp(up)).normalize(); return Math.max(0, Math.asin(Math.max(-1, Math.min(1, d.y)))); };
    this.armUp = { 1: lift(this.b.lArm, this.b.lFore), [-1]: lift(this.b.rArm, this.b.rFore) };
    // the hands for holding a pole (the fishing rod), worked out in the rest pose: a T-pose with the palms down,
    // where the fingers curl down about a line along the knuckles (the character's forward line, Z).
    // For each hand: that line and the way the fingers point, in the hand's own space; the middle of the palm;
    // and each finger bone with the same line in its own space and how far it curls (the thumb less)
    this.grips = {};
    if (!this.pet) {
      const mq = model.getWorldQuaternion(new THREE.Quaternion()), oq = new THREE.Quaternion();
      const inBone = (o, v) => v.clone().applyQuaternion(mq).applyQuaternion(o.getWorldQuaternion(oq).invert()).normalize();
      for (const side of [1, -1]) {
        const hand = side > 0 ? this.b.lHand : this.b.rHand; if (!hand) continue;
        const kids = hand.children.filter(c => c.isBone), mid = kids.find(c => /Middle1/.test(c.name)) || kids[0]; if (!mid) continue;
        const line = Z.clone().multiplyScalar(-side), fingers = [];
        hand.traverse(o => {
          if (!o.isBone || o === hand) return;
          const k = /HandThumb/.test(o.name) ? 0.45 : /Hand(Index|Middle|Ring|Pinky)/.test(o.name) ? 1 : 0;
          if (k) fingers.push([o, inBone(o, line), k * (/[1]$/.test(o.name) ? 1.0 : /[2]$/.test(o.name) ? 1.15 : 0.8)]);
        });
        this.grips[side] = { hand, line: inBone(hand, line), point: mid.position.clone().normalize(), palm: mid.position.clone().multiplyScalar(0.55), down: inBone(hand, Y.clone().negate()), fingers };
      }
      // where a rod is held, in the space the model stands in (metres from her feet; x to her left, z forward), made
      // to fit the arms (the chibi children have short arms and big heads): the right hand at (x, y, z) and the left
      // hand gap further up the rod. The stage and the crowd place the rod from this.
      if (this.grips[1] && this.grips[-1]) {
        const sc = model.scale.y, sh = wp(this.b.lArm).y * sc + model.position.y;
        const len = (wp(this.b.lFore).distanceTo(wp(this.b.lArm)) + wp(this.b.lHand).distanceTo(wp(this.b.lFore))) * sc;
        this.hold = { x: -0.02, y: sh - 0.75 * len, z: 0.5 * len, gap: 0.5 * len };
      }
    }
    // the clips
    this.mixer = new THREE.AnimationMixer(model);
    this.act = {};
    for (const [k, re] of Object.entries(CLIP_NAMES)) {
      const c = clips.find(c => re.test(c.name)); if (!c) continue;
      const a = this.mixer.clipAction(c); a.play(); a.setEffectiveWeight(0); this.act[k] = a;
    }
    // the swim: the stroke part of the clip, and a second copy of it to fade one round into the next
    if (this.act.swim) {
      const c = this.act.swim.getClip(), r = SWIM_LOOP.find(([re]) => re.test(c.name));
      const a0 = r ? r[1] : 0, a1 = r ? r[2] : c.duration;
      this.swimLoop = { a0, len: a1 - a0 - SWIM_FADE };
      const b = this.mixer.clipAction(c.clone()); b.play(); b.setEffectiveWeight(0); this.act.swim2 = b;
    }
    this.swimT = 0; this.swimW = 0; this.swimQ = new Map(); this.swimP = new THREE.Vector3();
    // the arms and hands as they hang in the walk clip, averaged over a whole step: the made poses start the
    // hands and fingers from here (relaxed, palms in) rather than from the T-pose (flat, fingers spread),
    // and standing still uses the whole hanging arm
    this.relax = new Map();
    if (!this.pet && this.act.walk) {
      const w = this.act.walk, dur = w.getClip().duration, N = 24, acc = new Map();
      const pick = [...this.restQ.keys()].filter(b => /Shoulder|Arm|Hand/.test(b.name));
      w.setEffectiveWeight(1);
      for (let i = 0; i < N; i++) {
        w.time = (i / N) * dur; this.mixer.update(0);
        for (const b of pick) {
          const q = b.quaternion, a = acc.get(b);
          if (!a) { acc.set(b, new THREE.Vector4(q.x, q.y, q.z, q.w)); continue; }
          const sg = a.x * q.x + a.y * q.y + a.z * q.z + a.w * q.w < 0 ? -1 : 1;
          a.x += sg * q.x; a.y += sg * q.y; a.z += sg * q.z; a.w += sg * q.w;
        }
      }
      w.setEffectiveWeight(0); this.mixer.update(0);
      for (const [b, a] of acc) { a.normalize(); this.relax.set(b, new THREE.Quaternion(a.x, a.y, a.z, a.w)); }
      for (const [b, q] of this.restQ) b.quaternion.copy(q);
      this.b.hips.position.copy(this.restP);
    }
    this.hands = [...this.relax.keys()].filter(b => /Hand/.test(b.name));
    this.handIn = opts.handIn || 0;
    this.phase = 0; this.move = 0; this.run = 0; this.sit = 0;
    this.look = { x: 0, y: 0, tx: 0, ty: 0, next: 1 };
    this.clipQ = new Map(); this.clipP = new THREE.Vector3();
    this._q = new THREE.Quaternion(); this._pq = new THREE.Quaternion(); this._rq = new THREE.Quaternion(); this._a = new THREE.Vector3(); this._b = new THREE.Vector3();
  }
  has(k) { return !!this.act[k]; }

  // ---- turning bones about the character's own axes (x to her left, y up, z forward) ----
  turn(bone, axis, angle) {
    if (!bone || !angle) return;
    this.model.getWorldQuaternion(this._rq);
    bone.parent.getWorldQuaternion(this._pq);
    const a = this._a.copy(axis).applyQuaternion(this._rq);
    const qw = this._q.setFromAxisAngle(a, angle);
    // the same turn, said in the parent's space: pq⁻¹ · qw · pq
    const d = this._pq.clone().invert().multiply(qw).multiply(this._pq);
    bone.quaternion.premultiply(d);
    bone.updateMatrixWorld(true);
  }
  // an arm from the T-pose: down (0 level, π/2 hanging), raised forward, bent at the elbow
  // roll: the forearm turned about its own length (palm down when the arm is held out in front)
  arm(side, down, fwd, elbow = 0, twist = 0, roll = 0) {
    const up = side > 0 ? this.b.lArm : this.b.rArm, fo = side > 0 ? this.b.lFore : this.b.rFore;
    this.turn(up, Z, -side * (down + this.armUp[side]));
    this.turn(up, X, -fwd);
    if (twist) this.turn(up, Y, side * twist);
    this.turn(fo, X, -elbow);
    if (roll) this.spin(fo, side * roll);
  }
  // a bone turned about its own length (towards its first child bone)
  spin(bone, angle) {
    const end = bone && bone.children.find(c => c.isBone); if (!end) return;
    const a = end.getWorldPosition(new THREE.Vector3()).sub(bone.getWorldPosition(this._a)).normalize();
    bone.parent.getWorldQuaternion(this._pq);
    const qw = this._q.setFromAxisAngle(a, angle);
    bone.quaternion.premultiply(this._pq.clone().invert().multiply(qw).multiply(this._pq));
    bone.updateMatrixWorld(true);
  }
  // ---- holding a pole with both hands ----
  // a bone turned by a turn given in the world
  rotW(bone, qw) {
    bone.parent.getWorldQuaternion(this._pq);
    bone.quaternion.premultiply(this._pq.clone().invert().multiply(qw).multiply(this._pq));
    bone.updateMatrixWorld(true);
  }
  // the middle of the palm, in the world (a little to the palm side, where a pole lies in the closed hand)
  palmAt(G, v) {
    const ws = this.model.getWorldScale(this._ws).y;
    v.copy(G.palm).applyMatrix4(G.hand.matrixWorld);
    return v.add(this._b.copy(G.down).applyQuaternion(G.hand.getWorldQuaternion(this._q)).multiplyScalar(0.025 * FILE_H * ws / 1.75));
  }
  // one arm: the elbow bent to the right length, the arm turned to point there, the elbow kept down and out
  reach(side, p) {
    const G = this.grips[side], up = side > 0 ? this.b.lArm : this.b.rArm, fo = side > 0 ? this.b.lFore : this.b.rFore;
    const S = up.getWorldPosition(new THREE.Vector3()), E = fo.getWorldPosition(new THREE.Vector3()), H = this.palmAt(G, new THREE.Vector3());
    const a = S.clone().sub(E), b = H.clone().sub(E), l1 = a.length(), l2 = b.length();
    const d = Math.min(l1 + l2 - 1e-3, Math.max(Math.abs(l1 - l2) + 1e-3, p.distanceTo(S)));
    const want = Math.acos(Math.min(1, Math.max(-1, (l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2)))), now = a.angleTo(b);
    const mq = this.model.getWorldQuaternion(this._rq);
    const n = a.clone().cross(b); if (n.lengthSq() < 1e-10) n.copy(X).applyQuaternion(mq).multiplyScalar(-side).cross(a);
    this.rotW(fo, new THREE.Quaternion().setFromAxisAngle(n.normalize(), want - now));
    // point the arm
    this.palmAt(G, H);
    this.rotW(up, new THREE.Quaternion().setFromUnitVectors(H.sub(S).normalize(), p.clone().sub(S).normalize()));
    // the elbow down, a little out and back, turning the arm about the line from the shoulder to the hand
    const u = p.clone().sub(S).normalize(), e = fo.getWorldPosition(new THREE.Vector3()).sub(S);
    const pole = new THREE.Vector3(side * 0.5, -1, -0.3).applyQuaternion(mq);
    e.addScaledVector(u, -e.dot(u)); pole.addScaledVector(u, -pole.dot(u));
    if (e.lengthSq() > 1e-8 && pole.lengthSq() > 1e-8) {
      const ang = Math.atan2(e.clone().cross(pole).dot(u), e.dot(pole));
      this.rotW(up, new THREE.Quaternion().setFromAxisAngle(u, ang));
    }
  }
  // the hand turned so the line of its knuckles lies along the pole (thumbs towards the tip) and the wrist straight
  wrist(side, axis) {
    const G = this.grips[side], h = G.hand, hq = h.getWorldQuaternion(new THREE.Quaternion());
    const x1 = G.line.clone().applyQuaternion(hq), f1 = G.point.clone().applyQuaternion(hq);
    const y1 = f1.addScaledVector(x1, -f1.dot(x1)).normalize();
    const x2 = axis.clone().multiplyScalar(-side).normalize();
    const fore = side > 0 ? this.b.lFore : this.b.rFore;
    const f2 = h.getWorldPosition(new THREE.Vector3()).sub(fore.getWorldPosition(new THREE.Vector3())).normalize();
    const y2 = f2.addScaledVector(x2, -f2.dot(x2)); if (y2.lengthSq() < 1e-8) return; y2.normalize();
    const m1 = new THREE.Matrix4().makeBasis(x1, y1, x1.clone().cross(y1)), m2 = new THREE.Matrix4().makeBasis(x2, y2, x2.clone().cross(y2));
    this.rotW(h, new THREE.Quaternion().setFromRotationMatrix(m2.multiply(m1.transpose())));
  }
  // both hands round a pole: g = { a, b, axis } in the world, the right hand at a (the butt end), the left at b
  // further up, axis along the pole towards its tip; the fingers closed round it. A ring (the steering wheel)
  // gives each hand its own axis: axisA for the right, axisB for the left
  grip(g, k = 1) {
    if (!this.grips[1] || !this.grips[-1] || k <= 0) return;
    this.model.updateMatrixWorld(true);
    for (let i = 0; i < 3; i++) for (const [side, p] of [[-1, g.a], [1, g.b]]) { this.reach(side, p); this.wrist(side, (side < 0 ? g.axisA : g.axisB) || g.axis); }
    for (const side of [1, -1]) for (const [o, line, c] of this.grips[side].fingers) { o.quaternion.multiply(this._q.setFromAxisAngle(line, c * 1.25 * k)); o.updateMatrixWorld(true); }
  }

  // a leg: lifted forward at the hip, bent at the knee, turned out
  leg(side, flex, knee = 0, out = 0) {
    const up = side > 0 ? this.b.lUp : this.b.rUp, lg = side > 0 ? this.b.lLeg : this.b.rLeg, ft = side > 0 ? this.b.lFoot : this.b.rFoot;
    this.turn(up, Z, side * out);
    this.turn(up, X, -flex);
    this.turn(lg, X, knee);
    // the foot stays about level with the ground
    this.turn(ft, X, -(flex - knee) * 0.35);
  }

  // ---- the made poses ----
  // s: { t, dt, pose, swim, fishing, board, rowPh, throwK }
  makePose(s) {
    for (const b of this.all) b.quaternion.copy(this.restQ.get(b));
    for (const b of this.hands) b.quaternion.copy(this.relax.get(b));
    this.b.hips.position.copy(this.restP);
    this.model.updateMatrixWorld(true);
    const t = s.t, L = this.look, br = Math.sin(t * 2.4);
    // a look round now and then
    // (a child mostly looks straight ahead; a short glance to one side now and then)
    L.next -= s.dt;
    if (L.next <= 0) {
      const glance = this.pet ? true : Math.random() < 0.35;
      L.ty = glance ? (Math.random() - 0.5) * (this.pet ? 0.9 : 0.5) : 0; L.tx = this.pet ? (Math.random() - 0.5) * 0.2 : 0;
      L.next = glance && !this.pet ? 1 + Math.random() * 1.2 : 2 + Math.random() * 3;
    }
    L.y += (L.ty - L.y) * Math.min(1, s.dt * 3); L.x += (L.tx - L.x) * Math.min(1, s.dt * 3);
    let hx = L.x, hy = L.y, lean = 0.02 + br * 0.01, twist = 0, sit = 0;
    const p = s.pose;
    if (this.pet) { [hx, hy, sit] = this.petPose(s, hx, hy, br); this.head(hx, hy); return sit; }
    if (s.swim) {
        // swimming belly down (the stage tips her whole body): overarm strokes, quick kicks, head up
        const ph = t * 6;
        this.spine(lean, 0);
        this.arm(1, 1.2, 1.6 + Math.sin(ph) * 1.25, 0.3, 0, -0.5); this.arm(-1, 1.2, 1.6 + Math.sin(ph + Math.PI) * 1.25, 0.3, 0, -0.5);
        this.leg(1, Math.sin(ph * 2) * 0.35, 0.25); this.leg(-1, -Math.sin(ph * 2) * 0.35, 0.25);
        hx = -0.9; hy = 0;
    } else if (p === 'chair' || p === 'drive' || p === 'row' || p === 'coaster' || p === 'fast' || p === 'lounge' || p === 'horse') {
      sit = 1;
      const swing = Math.sin(t * 2.2) * 0.12;
      if (p === 'horse') {
        // astride the rocking horse: legs either side, hands on its neck, leaning with the rock
        const r = s.rock || 0;
        this.spine(0.1 + r * 0.5, 0);
        this.leg(1, 0.95, 1.0, 0.38); this.leg(-1, 0.95, 1.0, 0.38);
        this.arm(1, 1.2, 0.95 + r * 0.6, 0.75); this.arm(-1, 1.2, 0.95 + r * 0.6, 0.75);
        hx = -0.05 - r * 0.3; hy = 0;
      } else if (p === 'lounge') { this.spine(-0.05, 0); this.leg(1, 1.5, 0.05, 0.05); this.leg(-1, 1.5, 0.05, 0.05); this.arm(1, 1.25, 2.7, 2.1); this.arm(-1, 1.25, 2.7, 2.1); hx = 0.3; hy = Math.sin(t * 0.5) * 0.3; }
      else if (p === 'fast') { const wv = Math.sin(t * 14) * 0.15; this.spine(-0.05, 0); this.leg(1, 1.35, 0.35, 0.1); this.leg(-1, 1.35, 0.35, 0.1); this.arm(1, 1.0, 1.0 + wv, 0.2); this.arm(-1, 1.0, 1.0 - wv, 0.2); hx = -0.1; }
      else {
        const k = p === 'row' ? 0.9 : 1.35;
        this.spine(p === 'row' ? 0.05 - Math.sin(s.rowPh || 0) * 0.12 : 0.04, 0);
        this.leg(1, 1.45, k + (p === 'chair' ? swing : 0), 0.08); this.leg(-1, 1.45, k - (p === 'chair' ? swing : 0), 0.08);
        if (p === 'chair') { this.arm(1, 1.35, 0.45, 0.75, 0, -1.5); this.arm(-1, 1.35, 0.45, 0.75, 0, -1.5); /* hands on the knees, palms down */ hy = Math.sin(t * 0.5) * 0.2; }
        else if (p === 'drive') { const j = Math.sin(t * 9) * 0.05; this.arm(1, 1.4, 1.05 + j, 0.55); this.arm(-1, 1.4, 1.05 - j, 0.55); hx = -0.05; hy = 0; }
        else if (p === 'row') { const pull = Math.sin(s.rowPh || 0); this.arm(1, 1.3, 1.1 + pull * 0.35, 0.5 - pull * 0.4, 0, -0.4); this.arm(-1, 1.3, 1.1 + pull * 0.35, 0.5 - pull * 0.4, 0, -0.4); hx = -0.05; hy = 0; }
        else { const wv = Math.sin(t * 14) * 0.15; this.arm(1, 1.3, 2.75 + wv, 0.25); this.arm(-1, 1.3, 2.75 - wv, 0.25); hx = -0.1; }
      }
    } else if (p === 'board') {
      // snowboarding side on: knees bent, arms out for balance, head turned to look down the hill
      const b = s.board || {}, ln = b.lean || 0, air = b.air ? 1 : 0, wob = Math.sin(t * 3.1) * 0.06;
      this.spine(0.12 + air * 0.1, 0.15);
      this.leg(1, 0.45 + air * 0.6, 0.75 + air * 0.6, 0.22); this.leg(-1, 0.45 + air * 0.6, 0.75 + air * 0.6, 0.22);
      this.arm(1, 0.45 - ln * 0.4 + wob - air * 0.3, 0.25, 0.25, 0, -0.8); this.arm(-1, 0.45 + ln * 0.4 - wob - air * 0.3, 0.25, 0.25, 0, -0.8);
      hx = 0.05; hy = 0.95; this.sitDrop = 0.06 + air * 0.08;
    } else if (s.fishing) {
      // holding the rod out in front with both hands; a twitch on a bite, fast turns of the reel
      const f = s.fishing, w = f === 'reel' ? Math.sin(t * 18) * 0.1 : f === 'bite' ? Math.sin(t * 16) * 0.05 : 0;
      this.spine(0.06, 0); this.leg(1, 0.05, 0.08, 0.05); this.leg(-1, -0.05, 0.08, 0.05);
      this.arm(1, 1.45, 1.05 + w, 0.55, 0.25); this.arm(-1, 1.45, 1.05 - w, 0.55, 0.25); hx = 0.15; hy = 0;
    } else if (s.throwK != null) {
      // a snowball: the right arm goes up behind the head, then over and down in front; the left points the way
      const k = s.throwK, up = k < 0.4 ? Math.sin((k / 0.4) * Math.PI / 2) : 1, over = k < 0.4 ? 0 : Math.sin(Math.min(1, (k - 0.4) / 0.35) * Math.PI / 2);
      this.spine(-0.12 * up + 0.3 * over, 0.35 * up - 0.55 * over);
      this.leg(1, 0.3 * up, 0.15, 0.05); this.leg(-1, -0.25 * up, 0.2, 0.05);
      this.arm(-1, 1.2, 2.9 * up - 2.0 * over, 1.2 * up - 0.9 * over);
      this.arm(1, 1.3, 1.25 * up - 0.4 * over, 0.2);
      hx = 0.05; hy = 0;
    } else {
      // standing: arms down by her sides, breathing, a little sway from foot to foot
      const sway = Math.sin(t * 0.9) * 0.025;
      this.spine(lean, 0);
      this.b.hips.position.x += sway * 0.4;
      this.leg(1, 0.02, 0.04, 0.04 - sway); this.leg(-1, -0.02, 0.04, 0.04 + sway);
      if (this.relax.size) {
        // the arms hang as they do between steps of the walk, breathing a little
        for (const [b, q] of this.relax) b.quaternion.copy(q);
        this.model.updateMatrixWorld(true);
        this.turn(this.b.lArm, Z, -br * 0.02); this.turn(this.b.rArm, Z, br * 0.02);
        // the palms turned in to face the legs (in the walk clip they open forward)
        if (this.handIn) { this.spin(this.b.lFore, this.handIn); this.spin(this.b.rFore, -this.handIn); }
      } else { this.arm(1, 1.3 + br * 0.02, 0.08, 0.2); this.arm(-1, 1.3 - br * 0.02, 0.08, 0.2); }
    }
    this.head(hx, hy);
    return sit;
  }
  // the hamster: paws held up in front of the tummy, and the care actions done with the paws
  petPose(s, hx, hy, br) {
    const t = s.t, k = s.kind, ft = s.ft || 0;
    let sit = 0, lean = 0.04 + br * 0.015;
    const pa = (side, down, fwd, elbow, twist = -0.5) => this.arm(side, down, fwd, elbow, twist);
    const paws = (down, fwd, elbow, twist = -0.6) => { pa(1, down, fwd, elbow, twist); pa(-1, down, fwd, elbow, twist); };
    const stand = (bend = 0.06) => { this.leg(1, bend, bend * 1.6, 0.08); this.leg(-1, bend, bend * 1.6, 0.08); };
    const sitDown = (knee = 0.25) => { sit = 1; this.leg(1, 1.45, knee, 0.25); this.leg(-1, 1.45, knee, 0.25); };
    if (s.swim) {
      // paddling: the front paws pull in turn, the feet kick, the head up
      const ph = t * 7;
      pa(1, 1.0, 1.4 + Math.sin(ph) * 0.8, 0.6); pa(-1, 1.0, 1.4 + Math.sin(ph + Math.PI) * 0.8, 0.6);
      this.leg(1, Math.sin(ph * 2) * 0.4, 0.3); this.leg(-1, -Math.sin(ph * 2) * 0.4, 0.3); hx = -0.5; hy = 0;
    } else if (s.pose === 'fast') {
      // down the slide: legs out in front, paws up
      sitDown(0.05); const wv = Math.sin(t * 14) * 0.2; pa(1, 0.2, 1.2 + wv, 0.3); pa(-1, 0.2, 1.2 - wv, 0.3); hx = -0.1;
    } else if (s.pose) {
      // sitting on a ride: legs forward, paws on the knees
      sitDown(0.4); paws(1.1, 0.9, 0.7); hy = Math.sin(t * 0.7) * 0.5;
    } else if (k === 'eat') {
      // nibbling with both paws at the mouth
      const chew = Math.abs(Math.sin(ft * 9));
      stand(0.1); paws(0.8, 1.5, 1.6 + chew * 0.2, -0.8); hx = 0.12 + chew * 0.08; hy = 0;
    } else if (k === 'pat' || k === 'level' || k === 'hatch' || k === 'win' || k === 'evolve') {
      // a happy wave with one paw, the other at the tummy
      stand(); pa(-1, -0.35, 0.35, 0.5 + Math.sin(ft * 14) * 0.45); pa(1, 1.1, 0.6, 1.3, 0.3); hx = -0.1; hy = -0.2;
    } else if (k === 'play' || k === 'train') {
      // pumping the paws, a little jog on the spot
      const ph = ft * (k === 'train' ? 18 : 10);
      pa(1, 0.9, 0.8 + Math.sin(ph) * 0.6, 1.3); pa(-1, 0.9, 0.8 - Math.sin(ph) * 0.6, 1.3);
      this.leg(1, Math.max(0, Math.sin(ph)) * 0.5, Math.max(0, Math.sin(ph)) * 0.8); this.leg(-1, Math.max(0, -Math.sin(ph)) * 0.5, Math.max(0, -Math.sin(ph)) * 0.8); hx = -0.1;
    } else if (k === 'bath') {
      // scrubbing its head with both paws
      const sc = Math.sin(ft * 18) * 0.3; stand(0.1); pa(1, 0.35, 1.5, 2.0 + sc); pa(-1, 0.35, 1.5, 2.0 - sc); hx = 0.15;
    } else if (k === 'dig') {
      const ph = ft * 16; stand(0.25); pa(1, 1.2, 0.9 + Math.sin(ph) * 0.4, 0.4); pa(-1, 1.2, 0.9 - Math.sin(ph) * 0.4, 0.4); hx = 0.4; lean = 0.3;
    } else if (k === 'lose' || s.sad) {
      stand(0.08); paws(1.35, 0.15, 0.3); hx = 0.4; hy *= 0.3;
    } else if (s.sleeping) {
      // curled up on the ground: paws tucked under the chin, head down to one side
      sitDown(0.6); paws(1.2, 0.9, 1.8, 0.4); hx = 0.45; hy = 0.3; lean = 0.25 + br * 0.02;
    } else {
      // standing: paws up in front of the tummy, as hamsters do
      stand(); paws(0.95 + br * 0.03, 1.2, 1.2); if (s.happy) hy += Math.sin(t * 3) * 0.15;
    }
    this.spine(lean, 0);
    return [hx, hy, sit];
  }
  spine(lean, twist) {
    const sp = [this.b.spine, this.b.spine1, this.b.spine2];
    for (const b of sp) { this.turn(b, X, lean / 3); if (twist) this.turn(b, Y, twist / 3); }
  }
  head(pitch, yaw) { this.turn(this.b.neck, Y, yaw * 0.4); this.turn(this.b.head, Y, yaw * 0.6); this.turn(this.b.head, X, pitch); }

  // each frame. s: { t, dt, moved (metres walked this frame, in the world), speed (m/s), walk (0..1 how much it walks),
  //   pose (ride pose or null), swim, fishing, board, rowPh, throwK; for the pet: kind, ft, sleeping, sad, happy }
  update(s) {
    const dt = Math.min(0.1, s.dt || 0.016);
    const ws = this.model.getWorldScale(this._ws).y, bodyH = FILE_H * ws;
    // the walk and run clips: which, how much, and where in the step
    const m = Math.max(0, Math.min(1, s.walk || 0));
    this.move += (m - this.move) * Math.min(1, dt * 10);
    const runK = this.act.run ? ss(RUN_FROM * bodyH, RUN_FULL * bodyH, s.speed || 0) : 0;
    this.run += (runK - this.run) * Math.min(1, dt * 6);
    const cyc = (CYCLE.walk * (1 - this.run) + CYCLE.run * this.run) * ws;
    this.phase = (this.phase + Math.max(0, Math.min(0.5, s.moved || 0)) / cyc) % 1;
    let sit = 0; this.sitDrop = 0;
    // the swimming clip, in a loop: sampled first, mixed over the rest at the end
    const swimming = !!(s.swim && this.swimLoop);
    this.swimW += ((swimming ? 1 : 0) - this.swimW) * Math.min(1, dt * 5);
    if (this.swimW > 0.001) {
      const L = this.swimLoop, a = this.act.swim, b = this.act.swim2;
      this.swimT = (this.swimT + dt * (0.85 + 0.3 * Math.min(1, (s.speed || 0) / Math.max(0.1, bodyH)))) % L.len;
      const tau = this.swimT, k = tau < SWIM_FADE ? tau / SWIM_FADE : 1;
      for (const n in this.act) this.act[n].setEffectiveWeight(0);
      a.setEffectiveWeight(k); a.time = L.a0 + tau;
      b.setEffectiveWeight(1 - k); b.time = L.a0 + L.len + tau;
      this.mixer.update(0);
      for (const bn of this.all) { const q = this.swimQ.get(bn); if (q) q.copy(bn.quaternion); else this.swimQ.set(bn, bn.quaternion.clone()); }
      // the clip swims forward through the file; here she stays where the stage puts her, bobbing a little
      this.swimP.copy(this.restP); this.swimP.y += Math.sin(s.t * 3) * 0.02 * this.restP.y;
      a.setEffectiveWeight(0); b.setEffectiveWeight(0);
    }
    if (this.move > 0.001 && this.act.walk) {
      const w = this.act.walk, r = this.act.run;
      w.setEffectiveWeight(r ? 1 - this.run : 1); w.time = this.phase * w.getClip().duration;
      if (r) { r.setEffectiveWeight(this.run); r.time = ((this.phase + 0.02) % 1) * r.getClip().duration; }
      for (const k in this.act) if (k !== 'walk' && k !== 'run') this.act[k].setEffectiveWeight(0);
      this.mixer.update(0);
      for (const b of this.all) { const q = this.clipQ.get(b); if (q) q.copy(b.quaternion); else this.clipQ.set(b, b.quaternion.clone()); }
      this.clipP.copy(this.b.hips.position);
    }
    if (this.move < 0.999) {
      sit = this.makePose({ ...s, dt, swim: s.swim && !this.swimLoop });
      if (this.move > 0.001) {
        // the made pose and the walk, mixed
        for (const b of this.all) b.quaternion.slerp(this.clipQ.get(b), this.move);
        this.b.hips.position.lerp(this.clipP, this.move);
      }
    } else {
      for (const b of this.all) b.quaternion.copy(this.clipQ.get(b));
      this.b.hips.position.copy(this.clipP);
    }
    if (this.swimW > 0.001) {
      // the swim over whatever else she was doing, and the body let down to lie in the water
      const w = this.swimW;
      for (const b of this.all) b.quaternion.slerp(this.swimQ.get(b), w);
      this.b.hips.position.lerp(this.swimP, w);
      sit *= 1 - w; this.sitDrop = (this.sitDrop || 0) * (1 - w) + this.swimDropBy * w;
    }
    this.sit += (sit - this.sit) * Math.min(1, dt * 8);
    this.model.position.y = this.baseY - this.sitDropBy * this.sit - (this.sitDrop || 0);
    // the hands closed on the rod, where the stage holds it (s.grip, in the world)
    if (s.grip && (s.fishing || s.grip.ring) && this.move < 0.5 && this.swimW < 0.01) this.grip(s.grip);
  }
}

// where two hands hold a pole: the right hand at a along it from its butt, the left at b (in the pole's own units);
// line: the pole's own length axis ('y' or 'z'). For CharAnim.update's grip.
export function rodGrip(rod, line, a, b) {
  rod.updateMatrixWorld(true);
  const d = line === 'y' ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1);
  return { a: rod.localToWorld(d.clone().multiplyScalar(a)), b: rod.localToWorld(d.clone().multiplyScalar(b)), axis: d.clone().applyQuaternion(rod.getWorldQuaternion(new THREE.Quaternion())) };
}

// both hands on a ring (the car's steering wheel), at ten to two: ring is the turning part, its own z the axis it
// turns about, its own y up the wheel (12 o'clock) and x to the driver's right; r its radius. The thumbs lie
// along the rim toward the top, so the hands go round with the wheel when it turns.
export function ringGrip(ring, r, ang = 1.05) {
  ring.updateMatrixWorld(true);
  const q = ring.getWorldQuaternion(new THREE.Quaternion()), s = Math.sin(ang), c = Math.cos(ang);
  return {
    ring: true,
    a: ring.localToWorld(new THREE.Vector3(r * s, r * c, 0)), b: ring.localToWorld(new THREE.Vector3(-r * s, r * c, 0)),
    axisA: new THREE.Vector3(-c, s, 0).applyQuaternion(q), axisB: new THREE.Vector3(c, s, 0).applyQuaternion(q),
  };
}
