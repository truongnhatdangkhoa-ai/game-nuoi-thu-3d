// Gives a still .glb model (for example one made in Meshy) simple moving parts by code:
// the vertices near the legs, paws, head, ears and tail are tied to bones, which the game
// then turns every frame. The regions come from a per-model config in models.js, written in
// the model's own units (before the game scales it).

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function segDist(p, a, b) {
  const abx = b[0] - a[0], aby = b[1] - a[1], abz = b[2] - a[2];
  const apx = p[0] - a[0], apy = p[1] - a[1], apz = p[2] - a[2];
  const t = Math.min(1, Math.max(0, (apx * abx + apy * aby + apz * abz) / (abx * abx + aby * aby + abz * abz)));
  const dx = apx - abx * t, dy = apy - aby * t, dz = apz - abz * t;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}
const dist = (p, c) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]);
const mir = (v, s) => [v[0] * s, v[1], v[2]];

// Bone order. Parents: body <- root; head, armL/R, tail <- body; earL/R <- head; legL/R <- root.
export const BONES = ['root', 'body', 'head', 'earL', 'earR', 'armL', 'armR', 'legL', 'legR', 'tail', 'wingL', 'wingR'];

// Four-legged models (c.quad): each leg is its own tube from its top to its foot, given per side because
// models made in Meshy often stand mid-step; the front legs use the arm bones, the back legs the leg bones.
// Ears may be given per side too (ears.L / ears.R), and wings (c.wings) get bones of their own.
function quadWeights(p, c) {
  const Q = c.quad;
  const tube = k => { const [a, b] = Q[k]; return (1 - ss(Q.r0, Q.r1, segDist(p, a, b))) * (1 - ss(a[1] - 0.06, a[1] + 0.04, p[1])); };
  const legs = [[5, tube('fl')], [6, tube('fr')], [7, tube('bl')], [8, tube('br')]];
  const T = c.tail;
  const tail = T ? (1 - ss(T.r0, T.r1, dist(p, T.at))) * (T.zMax !== undefined ? 1 - ss(T.zMax - 0.08, T.zMax, p[2]) : 1) : 0;
  return finish(p, c, [...legs, [9, tail]]);
}
function wingWeight(p, c) {
  const W = c.wings; if (!W) return [10, 0];
  const dx = p[0] - W.cx, w = ss(W.x0, W.x1, Math.abs(dx)) * (W.yMin !== undefined ? ss(W.yMin - 0.08, W.yMin, p[1]) : 1) * (W.zMax !== undefined ? 1 - ss(W.zMax - 0.06, W.zMax, p[2]) : 1);
  return [dx < 0 ? 10 : 11, w];
}
// the limbs' weights are given; the rest goes to the ears, head and body
function finish(p, c, limbs) {
  limbs = [...limbs, wingWeight(p, c)];
  let sum = limbs.reduce((a, o) => a + o[1], 0);
  if (sum > 1) { limbs = limbs.map(o => [o[0], o[1] / sum]); sum = 1; }
  const rem = 1 - sum, E = c.ears;
  let ear, earSide;
  if (E.L) {
    const l = 1 - ss(E.r0, E.r1, dist(p, E.L)), r = 1 - ss(E.r0, E.r1, dist(p, E.R));
    ear = Math.max(l, r); earSide = l >= r ? 3 : 4;
  } else {
    const sg = p[0] < 0 ? -1 : 1; earSide = sg < 0 ? 3 : 4;
    ear = E.y0 !== undefined ? ss(E.y0, E.y1, p[1]) * ss(E.x0, E.x1, Math.abs(p[0])) : (1 - ss(E.r0, E.r1, dist(p, mir(E.at, sg)))) * ss(E.h0, E.h1, dist(p, c.headCenter));
  }
  const head = ss(c.neck[0], c.neck[1], p[1]) * (c.headZ !== undefined ? ss(c.headZ - 0.1, c.headZ + 0.05, p[2]) : 1);
  const wEar = ear * rem, wHead = head * (1 - ear) * rem, wBody = rem - wEar - wHead;
  const out = [[1, wBody], [2, wHead], [earSide, wEar], ...limbs];
  return out.filter(o => o[1] > 1e-4).sort((a, b) => b[1] - a[1]).slice(0, 4);
}

// Weights for one vertex, as [boneIndex, weight] pairs.
export function vertexWeights(p, c) {
  if (c.quad) return quadWeights(p, c);
  if (c.wings || c.ears.L) {
    // the same body parts as below, finished by the shared helper
    const ax = Math.abs(p[0]), sg = p[0] < 0 ? -1 : 1, L = c.legs, A = c.arms, T = c.tail;
    const leg = (1 - ss(L.y0, L.y1, p[1])) * ss(L.x0, L.x1, ax) * ss(L.zBack - 0.12, L.zBack, p[2]);
    const arm = (1 - ss(A.r0, A.r1, segDist(p, mir(A.shoulder, sg), mir(A.paw, sg)))) * ss(A.zMin, A.zMin + 0.1, p[2]) * (1 - ss(A.yMax - 0.08, A.yMax, p[1]));
    const tail = T ? (1 - ss(T.r0, T.r1, dist(p, T.at))) : 0;
    return finish(p, c, [[sg < 0 ? 5 : 6, arm], [sg < 0 ? 7 : 8, leg], [9, tail]]);
  }
  const ax = Math.abs(p[0]), s = p[0] < 0 ? 'L' : 'R', sg = p[0] < 0 ? -1 : 1;
  // legs: the bottom slab on each side, front half of the body
  const L = c.legs;
  let leg = (1 - ss(L.y0, L.y1, p[1])) * ss(L.x0, L.x1, ax) * ss(L.zBack - 0.12, L.zBack, p[2]);
  // paws: a tube from the shoulder to the paw tip, on the front
  const A = c.arms;
  let arm = (1 - ss(A.r0, A.r1, segDist(p, mir(A.shoulder, sg), mir(A.paw, sg)))) * ss(A.zMin, A.zMin + 0.1, p[2]) * (1 - ss(A.yMax - 0.08, A.yMax, p[1]));
  // tail: a small bump at the back
  const T = c.tail;
  let tail = T ? (1 - ss(T.r0, T.r1, dist(p, T.at))) : 0;
  let sum = leg + arm + tail;
  if (sum > 1) { leg /= sum; arm /= sum; tail /= sum; sum = 1; }
  const rem = 1 - sum;
  // ears: around each ear, but not the head next to it; long ears (y0..) are everything above a line
  const E = c.ears;
  const ear = E.y0 !== undefined
    ? ss(E.y0, E.y1, p[1]) * ss(E.x0, E.x1, ax)
    : (1 - ss(E.r0, E.r1, dist(p, mir(E.at, sg)))) * ss(E.h0, E.h1, dist(p, c.headCenter));
  // head: everything above the neck band
  const head = ss(c.neck[0], c.neck[1], p[1]);
  const wEar = ear * rem, wHead = head * (1 - ear) * rem, wBody = rem - wEar - wHead;
  const out = [[1, wBody], [2, wHead], [s === 'L' ? 3 : 4, wEar], [s === 'L' ? 5 : 6, arm], [s === 'L' ? 7 : 8, leg], [9, tail]];
  return out.filter(o => o[1] > 1e-4).sort((a, b) => b[1] - a[1]).slice(0, 4);
}

function pivots(c) {
  const Q = c.quad, E = c.ears, W = c.wings;
  return {
    root: [0, c.ground, 0], body: c.body, head: c.head,
    earL: E.pivotL || mir(E.pivot, -1), earR: E.pivotR || mir(E.pivot, 1),
    armL: Q ? Q.fl[0] : mir(c.arms.shoulder, -1), armR: Q ? Q.fr[0] : mir(c.arms.shoulder, 1),
    legL: Q ? Q.bl[0] : mir(c.legs.hip, -1), legR: Q ? Q.br[0] : mir(c.legs.hip, 1),
    tail: c.tail ? c.tail.pivot : c.body,
    wingL: W ? W.pivotL : c.body, wingR: W ? W.pivotR : c.body,
  };
}
const PARENT = { root: null, body: 'root', head: 'body', earL: 'head', earR: 'head', armL: 'body', armR: 'body', legL: 'root', legR: 'root', tail: 'body', wingL: 'body', wingR: 'body' };

// Turns the first mesh in the model into a skinned mesh. Call before the model is scaled.
export function rigModel(THREE, model, c) {
  let mesh = null;
  model.traverse(o => { if (!mesh && o.isMesh && !o.isSkinnedMesh) mesh = o; });
  if (!mesh) return null;
  model.updateMatrixWorld(true);
  const geo = mesh.geometry, pos = geo.attributes.position, n = pos.count;
  const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  const v = new THREE.Vector3(), toModel = new THREE.Matrix4().copy(model.matrixWorld).invert().multiply(mesh.matrixWorld);
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(toModel);
    const w = vertexWeights([v.x, v.y, v.z], c);
    let tot = 0; w.forEach(o => { tot += o[1]; });
    w.forEach((o, k) => { si[i * 4 + k] = o[0]; sw[i * 4 + k] = o[1] / tot; });
  }
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  const sm = new THREE.SkinnedMesh(geo, mesh.material);
  sm.name = mesh.name; sm.castShadow = mesh.castShadow; sm.receiveShadow = mesh.receiveShadow;
  sm.position.copy(mesh.position); sm.quaternion.copy(mesh.quaternion); sm.scale.copy(mesh.scale);
  // bones live in model space; the mesh may sit under its own transform
  const piv = pivots(c), bones = {};
  const meshInv = new THREE.Matrix4().copy(toModel).invert();
  for (const name of BONES) {
    const b = new THREE.Bone(); b.name = 'rig_' + name; bones[name] = b;
    const at = new THREE.Vector3(...piv[name]).applyMatrix4(meshInv);
    const par = PARENT[name];
    if (par) { const pa = new THREE.Vector3(...piv[par]).applyMatrix4(meshInv); b.position.copy(at.sub(pa)); bones[par].add(b); }
    else b.position.copy(at);
  }
  sm.add(bones.root);
  mesh.parent.add(sm); mesh.parent.remove(mesh);
  sm.updateMatrixWorld(true);
  sm.bind(new THREE.Skeleton(BONES.map(k => bones[k])));
  sm.frustumCulled = false;
  const rest = {}; for (const k of BONES) rest[k] = bones[k].position.clone();
  const rig = { mesh: sm, bones, rest, c, twitch: { t: 9, side: 1, next: 2 + Math.random() * 3 }, look: { y: 0, x: 0, ty: 0, tx: 0, next: 1 } };
  if (c.whiskers) addWhiskers(THREE, rig, c, toModel);
  return rig;
}

// Thin whiskers on the muzzle (Meshy usually can't make hair this fine), tied to the head bone.
function addWhiskers(THREE, rig, c, toModel) {
  const W = c.whiskers, head = rig.bones.head, hp = c.head;
  const mat = new THREE.MeshStandardMaterial({ color: W.color || 0x8a6a55, roughness: 0.6 });
  const meshInv = new THREE.Matrix4().copy(toModel).invert();
  const g = new THREE.Group(); g.name = 'whiskers';
  for (const sg of [-1, 1]) {
    W.ends.forEach(e => {
      const a = new THREE.Vector3(W.root[0] * sg, W.root[1], W.root[2]);
      const b = new THREE.Vector3(e[0] * sg, e[1], e[2]);
      const m = a.clone().lerp(b, 0.5); m.y += W.sag || 0.015; m.z += 0.02;
      const curve = new THREE.QuadraticBezierCurve3(a, m, b);
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, W.r || 0.005, 4, false), mat);
      g.add(tube);
    });
  }
  // into head-bone space: model space -> mesh space, minus the head pivot
  g.applyMatrix4(meshInv);
  const hpm = new THREE.Vector3(...hp).applyMatrix4(meshInv);
  g.position.sub(hpm);
  head.add(g);
  rig.whiskers = g;
}

const lerp = (a, b, k) => a + (b - a) * k;

// Poses the bones for this frame. s: { t, dt, walk, walkPh, kind, p, sleeping, sad, happy, ride, swim, climb }
export function poseRig(rig, s) {
  const B = rig.bones, R = rig.rest, t = s.t, dt = Math.min(0.1, s.dt || 0.016);
  for (const k of ['body', 'head', 'earL', 'earR', 'armL', 'armR', 'legL', 'legR', 'tail', 'wingL', 'wingR']) { B[k].rotation.set(0, 0, 0); B[k].position.copy(R[k]); B[k].scale.set(1, 1, 1); }
  const breath = s.sleeping ? Math.sin(t * 1.4) : Math.sin(t * 2.4);
  B.body.scale.set(1 + breath * 0.018, 1 + breath * 0.012, 1 + breath * 0.022);
  // head: looks around now and then, follows the walk
  const L = rig.look;
  L.next -= dt;
  if (L.next <= 0) { L.ty = (Math.random() - 0.5) * 0.9; L.tx = (Math.random() - 0.5) * 0.2; L.next = 1.5 + Math.random() * 3; }
  L.y = lerp(L.y, L.ty, Math.min(1, dt * 3)); L.x = lerp(L.x, L.tx, Math.min(1, dt * 3));
  let hx = L.x + (s.sad ? 0.2 : 0), hy = L.y, hz = Math.sin(t * 0.8) * 0.04;
  // ears: a quick twitch every few seconds
  const T = rig.twitch;
  T.next -= dt; if (T.next <= 0) { T.t = 0; T.side = Math.random() < 0.5 ? -1 : 1; T.both = Math.random() < 0.3; T.next = 2 + Math.random() * 4; }
  T.t += dt;
  const tw = T.t < 0.32 ? Math.sin((T.t / 0.32) * Math.PI) * Math.sin(T.t * 60) * 0.25 : 0;
  let earL = (T.side < 0 || T.both ? tw : 0), earR = (T.side > 0 || T.both ? tw : 0), earDroop = s.sad ? 0.35 : s.sleeping ? 0.25 : 0, earX = 0;
  let armLx = Math.sin(t * 1.3) * 0.05, armRx = Math.sin(t * 1.3 + 1) * 0.05, armLz = 0, armRz = 0, armLy = 0, armRy = 0;
  let quadLift = null, legL = 0, legR = 0, liftL = 0, liftR = 0, tailY = Math.sin(t * (s.happy ? 9 : 4)) * (s.happy ? 0.5 : 0.25);
  const step = (ph, amp, lift) => { legL = Math.sin(ph) * amp; legR = -Math.sin(ph) * amp; liftL = Math.max(0, Math.sin(ph)) * lift; liftR = Math.max(0, -Math.sin(ph)) * lift; armLx = -Math.sin(ph) * amp * 0.6; armRx = Math.sin(ph) * amp * 0.6; };
  const k = s.kind, p = s.p || 0;
  if (s.swim === 'float') {
    // floating on the back: paws out wide, a slow paddle, face to the sky
    const ph = t * 2;
    armLx = -0.4 + Math.sin(ph) * 0.15; armRx = -0.4 + Math.sin(ph + 1) * 0.15; armLz = -0.9; armRz = 0.9;
    legL = Math.sin(ph * 1.5) * 0.18; legR = -legL; hx = 0.25; hy = Math.sin(t * 0.6) * 0.2; earDroop = 0.35; tailY = Math.sin(t * 2) * 0.15;
  } else if (s.swim) {
    // swimming belly down: the paws pull in turn (overarm), the back feet kick fast, the head stays up
    const ph = t * 7;
    armLx = -1.3 + Math.sin(ph) * 1.1; armRx = -1.3 + Math.sin(ph + Math.PI) * 1.1;
    armLz = -0.15 - Math.max(0, Math.cos(ph)) * 0.3; armRz = 0.15 + Math.max(0, -Math.cos(ph)) * 0.3;
    legL = Math.sin(ph * 2) * 0.35; legR = -legL; hx = -0.85; earDroop = -0.1; tailY = Math.sin(ph * 2) * 0.3;
  } else if (s.throwK != null) {
    // throwing a snowball: the arm swings up behind the head, then over and forward; the other arm points at the target
    const k = s.throwK, up = k < 0.4 ? Math.sin((k / 0.4) * Math.PI / 2) : 1, over = k < 0.4 ? 0 : Math.sin(Math.min(1, (k - 0.4) / 0.35) * Math.PI / 2);
    armRx = -2.9 * up + 2.3 * over; armRz = -0.25 * up; armRy = 0.2 * up;
    armLx = -1.1 * up + 0.5 * over; armLz = 0.15;
    legL = -0.25 * up + 0.1 * over; legR = 0.2 * up; hx = 0.1 * over; hy = 0; hz = 0.12 * up - 0.12 * over; tailY = 0;
  } else if (s.ride === 'lie') {
    // lying back on the lounger: paws behind the head, feet out, a slow look around
    armLx = armRx = -2.5; armLz = -0.35; armRz = 0.35; legL = legR = -0.15;
    hx = 0.35; hy = Math.sin(t * 0.5) * 0.3; earDroop = 0.2; tailY = Math.sin(t * 1.5) * 0.15;
  } else if (s.ride === 'lounge') {
    // leaning back on the lounger: hands behind the head, legs out straight along it
    armLx = armRx = -2.5; armLz = -0.35; armRz = 0.35; legL = -0.82; legR = -0.78;
    hx = 0.3; hy = Math.sin(t * 0.5) * 0.3; earDroop = 0.2;
  } else if (s.ride === 'drive') {
    // both paws on the wheel, sitting, leaning into the turns
    const jig = Math.sin(t * 9) * 0.05;
    armLx = armRx = -1.05 + jig; armLz = 0.15; armRz = -0.15; legL = legR = -0.9; hx = -0.05; earDroop = -0.15;
  } else if (s.ride === 'row') {
    // sitting in the boat, both paws pull the oars together
    const ph = s.rowPh || 0, pull = Math.sin(ph);
    armLx = armRx = -1.0 + pull * 0.45; armLz = -0.35 - Math.cos(ph) * 0.12; armRz = 0.35 + Math.cos(ph) * 0.12;
    legL = legR = -0.9; hx = -0.05 - pull * 0.06;
  } else if (s.ride === 'fast') {
    // hands up on the coaster and the slide
    const wv = Math.sin(t * 14) * 0.15;
    armLx = -0.7 + wv; armRx = -0.7 - wv; armLz = -0.25; armRz = 0.25; hx = -0.15; earDroop = -0.2;
    legL = -0.25; legR = -0.25;
  } else if (s.ride === 'coaster') {
    // sitting in the coaster car, knees bent, hands up and waving
    const wv = Math.sin(t * 14) * 0.15;
    armLx = -2.6 + wv; armRx = -2.6 - wv; armLz = -0.3; armRz = 0.3; hx = -0.1; earDroop = -0.25;
    legL = legR = -1.3;
  } else if (s.ride === 'board') {
    // snowboarding sideways: paws out for balance, tipping with the lean, head turned to look ahead;
    // in the air the knees tuck up and the paws go high
    const b = s.board || {}, lean = b.lean || 0, air = b.air ? 1 : 0, wob = Math.sin(t * 3.1) * 0.08;
    armLz = -1.2 + lean * 0.5 - air * 0.35 + wob; armRz = 1.2 + lean * 0.5 + air * 0.35 + wob;
    armLx = -0.25 - air * 0.3; armRx = -0.25 - air * 0.3;
    legL = legR = -0.12 - air * 0.55; hy = 0.95; hx = -0.08; hz = -lean * 0.3;
    earDroop = -0.3 - air * 0.15; tailY = Math.sin(t * 6) * 0.35;
  } else if (s.ride === 'bow') {
    // archery: the front paw holds the bow straight out, the other paw draws the string back to the cheek
    const d = s.draw || 0;
    armLx = -1.45; armLz = -0.4; armLy = 0.15;
    armRx = -1.35 + d * 0.45; armRz = -0.45 - d * 0.25; armRy = 0.25 + d * 0.3;
    legL = 0.14; legR = -0.14; hx = -0.04; hy = -0.12; hz = 0; earDroop = -0.1 - d * 0.15; tailY = Math.sin(t * 2) * 0.12 * (1 - d);
  } else if (s.ride === 'chair') {
    // sitting on the chair lift: legs forward and dangling, paws on the bar, looking around
    armLx = armRx = -0.8; armLz = 0.12; armRz = -0.12; legL = -1.25 + Math.sin(t * 2.2) * 0.12; legR = -1.25 - Math.sin(t * 2.2) * 0.12;
    hy = Math.sin(t * 0.7) * 0.5;
  } else if (s.ride === 'reach') {
    // reaching up into a tree with both paws
    const wv = Math.sin(t * 10) * 0.12;
    armLx = -2.75 + wv; armRx = -2.75 - wv; armLz = -0.25; armRz = 0.25; hx = -0.35; earDroop = -0.2; legL = 0.1; legR = -0.1;
  } else if (s.ride === 'sniff') {
    // bending down to a flower: head low, paws forward
    armLx = armRx = -0.9; armLz = 0.1; armRz = -0.1; hx = 0.55; hy = Math.sin(t * 3) * 0.15; earDroop = 0.15; tailY = Math.sin(t * 9) * 0.45;
  } else if (s.ride === 'sit') {
    armLx = -0.35; armRx = -0.35; legL = legR = -0.2;
  } else if (s.fishing) {
    // holding the rod out in front with both paws; a twitch on a bite, quick cranks on the reel
    const f = s.fishing, w = f === 'reel' ? Math.sin(t * 18) * 0.12 : f === 'bite' ? Math.sin(t * 16) * 0.06 : 0;
    armLx = -1.15 + w; armRx = -1.15 - w; armLz = 0.3; armRz = -0.3; armLy = -0.2; armRy = 0.2;
    hx = 0.12; hy = 0; earDroop = f === 'bite' || f === 'reel' ? -0.2 : 0;
  } else if (k === 'eat') {
    const chew = Math.abs(Math.sin(s.ft * 9));
    armLx = armRx = -0.5 + chew * 0.08; armLz = 0.12; armRz = -0.12; armLy = -0.15; armRy = 0.15;
    hx = 0.12 + chew * 0.06; hy = 0;
  } else if (k === 'pat' || k === 'level' || k === 'hatch' || k === 'win') {
    armRx = -0.8; armRz = 0.1 + Math.sin(s.ft * 16) * 0.35; armLx = -0.15; hy = -0.15; hz = 0.12;
    tailY = Math.sin(t * 12) * 0.5; earDroop = -0.15;
  } else if (k === 'play' || k === 'train') {
    const ph = s.ft * (k === 'train' ? 18 : 10);
    armLx = -0.5 + Math.sin(ph) * 0.3; armRx = -0.5 - Math.sin(ph) * 0.3; armLz = -0.1; armRz = 0.1;
    legL = Math.sin(ph) * 0.2; legR = -legL;
  } else if (k === 'bath') {
    armLx = -0.6; armRx = -0.6; armLz = -0.15 + Math.sin(s.ft * 18) * 0.2; armRz = 0.15 - Math.sin(s.ft * 18) * 0.2; hx = -0.1;
  } else if (k === 'lose') {
    armLx = armRx = 0.25; hx = 0.4; earDroop = 0.45;
  } else if (k === 'dig') {
    const ph = s.ft * 16; armLx = -0.3 + Math.sin(ph) * 0.3; armRx = -0.3 - Math.sin(ph) * 0.3; hx = 0.3;
  } else if (s.walk && rig.c.gait === 'hop') {
    // bunny hop: both back feet kick together, paws tuck in, long ears sweep back in the air
    // the back feet push off and trail behind in the air, the front paws reach forward to land first
    const a = s.walkAmt ?? 1, AIR = s.hopAir || 1, q = (s.walkPh % Math.PI) / Math.PI;
    const air = q < AIR ? Math.sin(q / AIR * Math.PI) : 0, gq = q < AIR ? 0 : (q - AIR) / (1 - AIR), land = Math.sin(gq * Math.PI);
    const push = q < AIR ? Math.sin(Math.min(1, q / AIR * 1.6) * Math.PI * 0.5) : 1 - gq;
    legL = legR = (push * 0.55 - land * 0.15) * a; liftL = liftR = air * 0.03 * a;
    armLx = armRx = (q < AIR ? -0.55 * (q / AIR) : -0.55 * (1 - gq)) * a; armLz = 0.08; armRz = -0.08;
    earX = (-0.32 * air + land * 0.14) * a;
    hx += (-0.06 * air + land * 0.06) * a; tailY = Math.sin(t * 9) * 0.3;
  } else if ((s.walk || s.climb) && rig.c.quad) {
    // four legs: a trot, each front leg swinging with the back leg on the other side, every foot lifting in turn
    const a = s.climb ? 1 : (s.walkAmt ?? 1), ph = s.walkPh, amp = 0.45 * a, lift = 0.05 * a;
    legL = Math.sin(ph) * amp; legR = -legL; armLx = -Math.sin(ph) * amp; armRx = -armLx;
    liftL = Math.max(0, Math.cos(ph)) * lift; liftR = Math.max(0, -Math.cos(ph)) * lift;
    quadLift = [liftR, liftL];
    hx += 0.03 * a; earL += Math.sin(ph * 2 - 0.6) * 0.08 * a; earR -= Math.sin(ph * 2 - 0.6) * 0.08 * a;
    tailY = tailY * (1 - a) + Math.sin(ph - 0.8) * 0.3 * a;
  } else if (s.walk || s.climb) {
    const a = s.climb ? 1 : (s.walkAmt ?? 1);
    step(s.walkPh, (s.climb ? 0.55 : s.stepAmp ?? 0.48) * a, (s.climb ? 0.09 : s.stepLift ?? 0.06) * a);
    // the ears and tail bounce a beat behind the steps
    hx += 0.05 * a; earL += Math.sin(s.walkPh * 2 - 0.6) * 0.1 * a; earR -= Math.sin(s.walkPh * 2 - 0.6) * 0.1 * a;
    tailY = tailY * (1 - a) + Math.sin(s.walkPh - 0.8) * 0.28 * a;
  } else if (s.sleeping) {
    hx = 0.32; hy = 0.2; hz = 0.12; armLx = armRx = 0.1;
  }
  if (s.walk && !s.kind) hy = hy * (1 - (s.walkAmt ?? 1) * 0.7) + Math.max(-0.4, Math.min(0.4, (s.turn || 0) * 0.1));
  const C = rig.c;
  if (C.quad) {
    // a four-legged pet can't raise its front legs like arms: keep the poses small
    const cl = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    armLx = cl(armLx, -1.1, 0.6); armRx = cl(armRx, -1.1, 0.6); armLz = cl(armLz, -0.35, 0.35); armRz = cl(armRz, -0.35, 0.35);
    armLy = armRy = 0; legL = cl(legL, -0.9, 0.7); legR = cl(legR, -0.9, 0.7);
  }
  if (C.tail && C.tail.amp !== undefined) tailY *= C.tail.amp;
  // a model made in an A-pose lets its arms hang closer to the body
  if (C.armDrop) { armLz += C.armDrop; armRz -= C.armDrop; }
  if (C.wings) {
    // wings beat all the time, faster while moving
    const W = C.wings, f = Math.sin(t * (s.walk || s.swim || s.ride ? 10 : 4.5)), o = W.amp * f;
    B.wingL.rotation.set(0, -o, W.tilt ? -o * W.tilt : 0); B.wingR.rotation.set(0, o, W.tilt ? o * W.tilt : 0);
  }
  B.head.rotation.set(hx, hy, hz);
  B.earL.rotation.set(earX, 0, earDroop + earL); B.earR.rotation.set(earX, 0, -earDroop - earR);
  B.armL.rotation.set(armLx, armLy, armLz); B.armR.rotation.set(armRx, armRy, armRz);
  B.legL.rotation.x = legL; B.legR.rotation.x = legR; B.legL.position.y += liftL; B.legR.position.y += liftR;
  if (quadLift) { B.armL.position.y += quadLift[0]; B.armR.position.y += quadLift[1]; }
  B.tail.rotation.set(0, tailY, 0);
  // a person's shoulders turn against the hips as the arms swing
  if (s.twist && s.walk) B.body.rotation.y = -Math.sin(s.walkPh) * s.twist;
}
