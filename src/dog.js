// Motion for a pet rigged in Meshy on its four-legged dog skeleton (the corgi). The file brings one clip,
// "dog_run": it plays for walking and running, at the pace of the ground covered (slower and with shorter
// steps at a walk). Everything else (standing and breathing, sitting, lying down and sleeping, eating,
// playing, a happy hop, shaking off the bath water, paddling in the water, sitting on the rides) is a pose
// made here by turning the same bones, and the clip and the poses fade into each other.
// The bones, as GLTFLoader names them: spine_01 (the root, at the hips) → spine_02..06 towards the head and
// spine_07 to the tail end; head_01 (neck) → head_02 (head) → ears head_03..05 (right) and head_06..08 (left);
// tail_01..03; frontLegL_01..04 and frontLegR_01..04 from the shoulder to the paw; rearLegL_01, _02 and
// rearFootL_01, _02 from the hip to the paw (and R). The model faces +z, with its left side at +x.
import * as THREE from 'three';

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
// how far the body moves in one whole cycle of the run clip, and of the same clip played as a walk,
// in the file's units (the corgi is 0.75 tall), measured from the planted paws (tools/dog-view.mjs)
const CYCLE = { walk: 0.42, run: 0.62 };
const RUN_FROM = 1.2, RUN_FULL = 2.2;     // body heights a second: a walk below, a full run above
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export class DogAnim {
  constructor(model, clips) {
    this.model = model; this.pet = true; this.baseY = model.position.y; this._ws = new THREE.Vector3();
    model.traverse(o => { if (o.isSkinnedMesh) { this.mesh = o; o.frustumCulled = false; } });
    const f = n => model.getObjectByName(n) || model.getObjectByName(n.replace(/([LR])_/, '.$1_'));
    const leg = (a, b, c, d) => [f(a), f(b), f(c), f(d)];
    this.b = {
      root: f('spine_01'), back: ['spine_02', 'spine_03', 'spine_04', 'spine_05', 'spine_06'].map(f), rump: f('spine_07'),
      neck: f('head_01'), head: f('head_02'), earR: f('head_03'), earL: f('head_06'), tail: ['tail_01', 'tail_02', 'tail_03'].map(f),
      fl: leg('frontLegL_01', 'frontLegL_02', 'frontLegL_03', 'frontLegL_04'), fr: leg('frontLegR_01', 'frontLegR_02', 'frontLegR_03', 'frontLegR_04'),
      rl: leg('rearLegL_01', 'rearLegL_02', 'rearFootL_01', 'rearFootL_02'), rr: leg('rearLegR_01', 'rearLegR_02', 'rearFootR_01', 'rearFootR_02'),
    };
    this.ok = !!(this.mesh && this.b.root && this.b.head && this.b.fl[0] && this.b.rl[0]);
    this.restQ = new Map(); model.traverse(o => { if (o.isBone) this.restQ.set(o, o.quaternion.clone()); });
    this.all = [...this.restQ.keys()];
    this.restP = this.b.root ? this.b.root.position.clone() : new THREE.Vector3();
    this.sitDropBy = 0;
    this.mixer = new THREE.AnimationMixer(model);
    const c = clips.find(c => /run/i.test(c.name)) || clips[0];
    this.runA = c ? this.mixer.clipAction(c) : null;
    if (this.runA) { this.runA.play(); this.runA.setEffectiveWeight(0); }
    this.phase = 0; this.move = 0; this.run = 0; this.drop = 0;
    this.look = { x: 0, y: 0, tx: 0, ty: 0, next: 1 };
    this.clipQ = new Map(); this.clipP = new THREE.Vector3();
    this._q = new THREE.Quaternion(); this._pq = new THREE.Quaternion(); this._rq = new THREE.Quaternion(); this._a = new THREE.Vector3();
  }
  has() { return false; }

  // a bone turned about the dog's own axes (x to its left, y up, z forward); a positive turn about x tips
  // what points forward down, and swings a leg that hangs down backwards
  turn(bone, axis, angle) {
    if (!bone || !angle) return;
    this.model.getWorldQuaternion(this._rq);
    bone.parent.getWorldQuaternion(this._pq);
    const a = this._a.copy(axis).applyQuaternion(this._rq);
    const qw = this._q.setFromAxisAngle(a, angle);
    bone.quaternion.premultiply(this._pq.clone().invert().multiply(qw).multiply(this._pq));
    bone.updateMatrixWorld(true);
  }
  // a front leg: swung forward at the shoulder, bent at the elbow (back) and the wrist (forward), turned out
  front(side, fwd, bend = 0, out = 0) {
    const l = side > 0 ? this.b.fl : this.b.fr;
    this.turn(l[0], Z, -side * out); this.turn(l[0], X, -fwd);
    this.turn(l[1], X, bend); this.turn(l[2], X, -bend * 1.4); this.turn(l[3], X, bend * 0.4);
  }
  // a hind leg: swung forward at the hip, the hock bent, turned out
  rear(side, fwd, bend = 0, out = 0) {
    const l = side > 0 ? this.b.rl : this.b.rr;
    this.turn(l[0], Z, -side * out); this.turn(l[0], X, -fwd);
    this.turn(l[1], X, bend); this.turn(l[2], X, -bend * 1.2); this.turn(l[3], X, bend * 0.2);
  }
  tail(wag, lift = 0) { this.b.tail.forEach((b, i) => { this.turn(b, Y, wag * (0.6 + i * 0.3)); this.turn(b, X, -lift / 3); }); }
  ears(back, flop = 0) { this.turn(this.b.earL, X, -back); this.turn(this.b.earR, X, -back); this.turn(this.b.earL, Z, -flop); this.turn(this.b.earR, Z, flop); }
  headTo(pitch, yaw, tilt = 0) { this.turn(this.b.neck, Y, yaw * 0.4); this.turn(this.b.head, Y, yaw * 0.6); this.turn(this.b.neck, X, pitch * 0.5); this.turn(this.b.head, X, pitch * 0.5); if (tilt) this.turn(this.b.head, Z, tilt); }
  bend(pitch, yaw = 0) { for (const b of this.b.back) { this.turn(b, X, pitch / 5); if (yaw) this.turn(b, Y, yaw / 5); } }

  // the made poses. s: { t, dt, kind, ft, pose, swim, sleeping, sad, happy }; returns how far the body is lowered
  // (file units)
  makePose(s) {
    for (const b of this.all) b.quaternion.copy(this.restQ.get(b));
    if (this.b.root) this.b.root.position.copy(this.restP);
    this.model.updateMatrixWorld(true);
    const t = s.t, k = s.kind, ft = s.ft || 0, L = this.look, br = Math.sin(t * 2.6);
    L.next -= s.dt;
    if (L.next <= 0) { L.ty = (Math.random() - 0.5) * 0.9; L.tx = (Math.random() - 0.5) * 0.25; L.next = 1.5 + Math.random() * 3; }
    L.y += (L.ty - L.y) * Math.min(1, s.dt * 3); L.x += (L.tx - L.x) * Math.min(1, s.dt * 3);
    const wag = (sp, amp) => Math.sin(t * sp) * amp;
    let drop = 0;
    const sitDown = () => {
      // sitting: the front up on straight front legs, the hind legs folded under, the tail on the ground
      this.turn(this.b.root, X, -0.45); this.turn(this.b.rump, X, 0.25); this.turn(this.b.neck, X, 0.35);
      this.front(1, -0.45, 0, 0.03); this.front(-1, -0.45, 0, 0.03);
      this.rear(1, 1.15, 1.9, 0.18); this.rear(-1, 1.15, 1.9, 0.18);
      drop = 0.07;
    };
    const lieDown = (head) => {
      // lying with the front paws out ahead, the hind legs tucked in
      this.front(1, 1.05, 0.1, 0.05); this.front(-1, 1.05, 0.1, 0.05);
      this.rear(1, 0.9, 2.0, 0.35); this.rear(-1, 0.9, 2.0, 0.35);
      drop = 0.13; this.headTo(head, 0);
    };
    if (s.swim) {
      // paddling: chin up, the paws pulling in turn, the tail out behind as a rudder
      const ph = t * 7;
      this.turn(this.b.root, X, -0.25);
      this.front(1, 0.4 + Math.sin(ph) * 0.6, 0.5 + Math.max(0, Math.cos(ph)) * 0.6); this.front(-1, 0.4 + Math.sin(ph + Math.PI) * 0.6, 0.5 + Math.max(0, -Math.cos(ph)) * 0.6);
      this.rear(1, -0.3 + Math.sin(ph + 1) * 0.4, 0.4); this.rear(-1, -0.3 + Math.sin(ph + 1 + Math.PI) * 0.4, 0.4);
      this.tail(wag(5, 0.25), -0.3); this.headTo(-0.35, 0); this.ears(0.4);
    } else if (s.pose) {
      // on a ride: sitting up, looking about
      sitDown(); this.headTo(-0.1 + L.x, Math.sin(t * 0.7) * 0.5); this.tail(wag(4, 0.2));
    } else if (s.sleeping || k === 'sleep') {
      // curled up asleep: head down on the front paws, slow breathing
      lieDown(1.0); this.bend(0, 0.35); this.turn(this.b.neck, Y, 0.35); this.ears(0.5, 0.2); this.tail(0.6);
      this.turn(this.b.root, Z, 0.08); this.bend(br * 0.03);
    } else if (k === 'eat') {
      // head down in the bowl, chewing; the tail going
      const chew = Math.abs(Math.sin(ft * 9));
      this.front(1, 0.15, 0.25, 0.12); this.front(-1, 0.15, 0.25, 0.12);
      this.headTo(0.95 + chew * 0.12, 0); this.tail(wag(12, 0.45), 0.2); drop = 0.03;
    } else if (k === 'play' || k === 'train') {
      // a play bow, then a hop: front down and paws out, rump up, the tail going hard
      const ph = ft * (k === 'train' ? 9 : 6), hop = Math.max(0, Math.sin(ph));
      this.turn(this.b.root, X, 0.35 - hop * 0.45);
      this.front(1, 0.9 - hop * 0.7, 0.5); this.front(-1, 0.9 - hop * 0.7, 0.5);
      this.rear(1, -0.25 + hop * 0.3, 0.2); this.rear(-1, -0.25 + hop * 0.3, 0.2);
      this.headTo(-0.5 + hop * 0.3, Math.sin(ph * 0.5) * 0.3); this.tail(wag(18, 0.5), 0.3); this.ears(-0.15);
      drop = 0.06 - hop * 0.18;
    } else if (k === 'bath') {
      // shaking off the water, from the head to the tail
      const sh = Math.sin(ft * 24) * 0.35;
      this.turn(this.b.root, Z, sh * 0.4); this.bend(0, sh); this.headTo(0.1, -sh * 1.2, sh * 0.5); this.tail(-sh * 1.5); this.ears(0.2, sh);
    } else if (k === 'pat' || k === 'level' || k === 'hatch' || k === 'win' || k === 'evolve') {
      // a happy hop with the head tipped to one side
      const hop = Math.max(0, Math.sin(ft * 9));
      this.turn(this.b.root, X, -0.3 * hop);
      this.front(1, 0.5 * hop, 0.9 * hop); this.front(-1, 0.5 * hop, 0.9 * hop);
      this.headTo(-0.25, 0, 0.3); this.tail(wag(20, 0.55), 0.35); drop = -hop * 0.12;
    } else if (s.sad) {
      // sad: head low, ears back, the tail still
      this.headTo(0.8, L.y * 0.4); this.ears(0.7); this.tail(0, -0.4); drop = 0.02;
    } else {
      // standing, breathing, panting a little; now and then it sits down for a while
      const sitK = Math.max(0, Math.sin(t * 0.11) * 2.2 - 1.4);
      if (sitK > 0.5) sitDown();
      this.bend(br * 0.02); this.headTo(L.x - 0.05 + Math.sin(t * 8) * 0.015, L.y, Math.sin(t * 0.37) * 0.08);
      this.tail(wag(s.happy ? 11 : 5, s.happy ? 0.45 : 0.2), s.happy ? 0.25 : 0);
      this.ears(Math.max(0, Math.sin(t * 1.3 + 2) * 8 - 7.6) * 0.3);
    }
    return drop;
  }

  // each frame, as CharAnim.update: s.walk (0..1 how much it walks), s.moved (metres this frame), s.speed (m/s)
  update(s) {
    const dt = Math.min(0.1, s.dt || 0.016);
    const ws = this.model.getWorldScale(this._ws).y, bodyH = 0.75 * ws;
    const m = Math.max(0, Math.min(1, s.walk || 0));
    this.move += (m - this.move) * Math.min(1, dt * 10);
    this.run += (ss(RUN_FROM * bodyH, RUN_FULL * bodyH, s.speed || 0) - this.run) * Math.min(1, dt * 6);
    const cyc = (CYCLE.walk * (1 - this.run) + CYCLE.run * this.run) * ws;
    this.phase = (this.phase + Math.max(0, Math.min(0.5, s.moved || 0)) / cyc) % 1;
    if (this.move > 0.001 && this.runA) {
      // the run clip; at a walk mixed with standing, so the steps are shorter and the body bounces less
      this.runA.setEffectiveWeight(1); this.runA.time = this.phase * this.runA.getClip().duration;
      this.mixer.update(0);
      for (const b of this.all) { const q = this.clipQ.get(b); if (q) q.copy(b.quaternion); else this.clipQ.set(b, b.quaternion.clone()); }
      this.clipP.copy(this.b.root.position);
      const k = 0.6 + 0.4 * this.run;
      for (const b of this.all) b.quaternion.copy(this.restQ.get(b)).slerp(this.clipQ.get(b), k), this.clipQ.get(b).copy(b.quaternion);
      this.clipP.lerpVectors(this.restP, this.clipP, k);
    }
    let drop = 0;
    if (this.move < 0.999) {
      drop = this.makePose({ ...s, dt });
      if (this.move > 0.001) {
        for (const b of this.all) b.quaternion.slerp(this.clipQ.get(b), this.move);
        this.b.root.position.lerp(this.clipP, this.move);
        drop *= 1 - this.move;
      }
    } else {
      for (const b of this.all) b.quaternion.copy(this.clipQ.get(b));
      this.b.root.position.copy(this.clipP);
    }
    this.drop += (drop - this.drop) * Math.min(1, dt * 8);
    this.model.position.y = this.baseY - this.drop * this.model.scale.y;
  }
}
