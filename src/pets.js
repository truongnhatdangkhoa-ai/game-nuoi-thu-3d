// The pets: their look (PETS) and the built-in 3D pet made of simple shapes (three r160). Usable in browser and node.
export function kit(THREE) {
  const cache = new Map();
  function mat(color, o = {}) {
    const key = color + JSON.stringify(o);
    if (cache.has(key)) return cache.get(key);
    const m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.82, metalness: 0 }, o));
    cache.set(key, m);
    return m;
  }
  function mk(parent, geo, m, p, r, s) {
    const mesh = new THREE.Mesh(geo, typeof m === 'number' ? mat(m) : m);
    if (p) mesh.position.set(p[0], p[1], p[2]);
    if (r) mesh.rotation.set(r[0], r[1], r[2]);
    if (s) typeof s === 'number' ? mesh.scale.setScalar(s) : mesh.scale.set(s[0], s[1], s[2]);
    mesh.castShadow = true; mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  const S = (r, w = 32, h = 24) => new THREE.SphereGeometry(r, w, h);
  const B = (x, y, z) => new THREE.BoxGeometry(x, y, z);
  const Cy = (a, b, h, n = 24) => new THREE.CylinderGeometry(a, b, h, n);
  const Co = (r, h, n = 24) => new THREE.ConeGeometry(r, h, n);
  const T = (r, t, a = Math.PI * 2) => new THREE.TorusGeometry(r, t, 16, 48, a);
  const G = (parent, p, r, s) => { const g = new THREE.Group(); if (p) g.position.set(...p); if (r) g.rotation.set(...r); if (s) g.scale.setScalar(s); parent && parent.add(g); return g; };
  // rounded box via scaled sphere-ish: use RoundedBox-like capsule
  function capsule(r, len) { return new THREE.CapsuleGeometry(r, len, 8, 16); }
  function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
  return { mat, mk, S, B, Cy, Co, T, G, capsule, rng };
}

export const PETS = [
  { id: 'spirit', name: 'Tinh Linh', fur: 0xf8faff, acc: 0x5d9bff, acc2: 0x2f62d8, inner: 0xffb6c8, eye: 0x2f7bff, ears: 'fox', wings: 'feather', tail: 'fluffy', gem: 0x55d0ff, collar: 0x7b3fb5, bg: ['#9fd3ff', '#5a8fe8'] },
  { id: 'fire', name: 'Hỏa Hồ', fur: 0xff7a2e, acc: 0xffc23d, acc2: 0xd8381e, inner: 0xffd0a0, eye: 0xd9471e, ears: 'fox', wings: null, tail: 'flame', gem: 0xffd23d, collar: 0x8a2a1a, bg: ['#ffb27a', '#e0543a'] },
  { id: 'leaf', name: 'Lộc Diệp', fur: 0x8fd16a, acc: 0xe9f7c9, acc2: 0x4d9a3c, inner: 0xffc6a8, eye: 0x2f8a3a, ears: 'fox', wings: null, tail: 'fluffy', horns: 'antler', gem: 0xffd23d, collar: 0x6a4a2a, bg: ['#c4ec9a', '#5aa84a'] },
  { id: 'dragon', name: 'Tử Long', fur: 0x9b6cf0, acc: 0xd9c8ff, acc2: 0x5b33b8, inner: 0xffb6e0, eye: 0x7a3fe0, ears: 'fox', wings: 'bat', tail: 'dragon', horns: 'dragon', gem: 0xff6bd5, collar: 0x3a2370, bg: ['#c9b3ff', '#6c45d6'] },
  { id: 'panda', name: 'Gấu Trúc', fur: 0xfbfbfb, acc: 0x26262b, acc2: 0x26262b, inner: 0x3a3a40, eye: 0x26262b, ears: 'round', wings: null, tail: 'small', patches: true, gem: null, collar: 0x3f9a4c, bg: ['#d7f0c2', '#7fbf6a'] },
  { id: 'sky', name: 'Thiên Điểu', fur: 0x63b8ff, acc: 0xfff2b0, acc2: 0x2f7fd8, inner: 0xffd6a0, eye: 0x1c4f9c, ears: 'tuft', wings: 'feather', tail: 'small', beak: true, gem: null, collar: 0xffb02e, bg: ['#bfe6ff', '#3f8fe0'] },
  { id: 'bunny', name: 'Thỏ Hồng', fur: 0xffe3ee, acc: 0xff8fb8, acc2: 0xff5f99, inner: 0xff9fc2, eye: 0xd63d7a, ears: 'bunny', wings: null, tail: 'small', gem: 0xff6b9a, collar: 0xffffff, bg: ['#ffd1e3', '#f07aa8'] },
  { id: 'gold', name: 'Kim Long', fur: 0xffcc3d, acc: 0xfff0b0, acc2: 0xe08a14, inner: 0xffb27a, eye: 0xc2620c, ears: 'fox', wings: 'bat', tail: 'dragon', horns: 'dragon', gem: 0x3ad1ff, collar: 0x9a4a10, bg: ['#ffe39a', '#f0a43a'] },
  // Its look comes from the player's Meshy model (models.js); this built-in shape is the stand-in.
  { id: 'hamster', name: 'Hamster Má Phính', fur: 0xffa53d, acc: 0xfff4e8, acc2: 0xe07a1e, inner: 0xffb3b3, eye: 0x5a2d14, ears: 'round', wings: null, tail: 'small', gem: null, collar: 0xff7aa0, bg: ['#ffe0b0', '#ff9f45'] },
  { id: 'corgi', name: 'Corgi Khăn Đỏ', fur: 0xf2a23a, acc: 0xffffff, acc2: 0xd9581e, inner: 0xffb6c1, eye: 0x2a1a10, ears: 'fox', wings: null, tail: 'small', gem: null, collar: 0xe0302a, bg: ['#ffe3b8', '#f0a64a'] },
  { id: 'pinkcat', name: 'Mèo Hồng', fur: 0xffc6dc, acc: 0xffffff, acc2: 0xff8fb8, inner: 0xff9fc2, eye: 0x3f8fe0, ears: 'fox', wings: null, tail: 'fluffy', gem: 0xffd23d, collar: 0xe0457a, bg: ['#ffd6e8', '#f48fb8'] },
  { id: 'blackcat', name: 'Mèo Đen', fur: 0x2a2433, acc: 0x8a4fd8, acc2: 0x5b2fa0, inner: 0xb07ae0, eye: 0xb46bff, ears: 'fox', wings: null, tail: 'fluffy', gem: 0xffd23d, collar: 0xd9a63a, bg: ['#cdb8f0', '#6a48b8'] },
  { id: 'fox', name: 'Cáo Pha Lê', fur: 0xdfe4ff, acc: 0xffffff, acc2: 0x9aa8f0, inner: 0xf0c8f0, eye: 0x4a6ad8, ears: 'fox', wings: null, tail: 'fluffy', gem: 0x9fd8ff, collar: 0x7b8fe0, bg: ['#dde6ff', '#8a9ef0'] },
];

export function buildPet(THREE, v) {
  const { mat, mk, S, Cy, Co, T, G } = kit(THREE);
  const pet = G(null);
  const body = G(pet);
  const fur = v.fur, acc = v.acc, acc2 = v.acc2;
  const eyes = [];
  // torso
  mk(body, S(0.72), fur, [0, 0.82, 0], null, [1, 1.08, 0.95]);
  // chest fluff
  const chestC = v.patches ? fur : (['fire', 'leaf', 'gold', 'sky', 'hamster'].includes(v.id) ? acc : fur);
  [[0, 1.0, 0.42, 0.42, [1, 1.05, 0.75]], [-0.22, 0.78, 0.5, 0.26, [1, 1, 0.8]], [0.22, 0.78, 0.5, 0.26, [1, 1, 0.8]]].forEach(f =>
    mk(body, S(f[3], 24, 16), chestC, [f[0], f[1], f[2]], null, f[4]));
  // legs
  // each leg hangs from a pivot at its hip or shoulder, so the walk can swing it
  const legs = [];
  for (const s of [-1, 1]) {
    const front = G(body, [s * 0.3, 0.72, 0.5]);
    mk(front, Cy(0.17, 0.19, 0.62), v.patches ? acc : fur, [0, -0.3, 0]);
    mk(front, S(0.21), v.patches ? acc : fur, [s * 0.01, -0.59, 0.12], null, [1, 0.62, 1.3]);
    if (!v.patches) mk(front, S(0.13), acc, [s * 0.01, -0.6, 0.32], null, [1.2, 0.45, 0.6]);
    const back = G(body, [s * 0.56, 0.48, 0.05]);
    mk(back, S(0.4), v.patches ? acc : fur, [0, -0.08, 0], null, [0.85, 0.9, 1.05]);
    mk(back, S(0.22), v.patches ? acc : fur, [s * 0.06, -0.36, 0.37], null, [1, 0.6, 1.35]);
    legs.push(front, back);
  }
  // head
  const head = G(body, [0, 2.0, 0.12]);
  mk(head, S(0.92), fur, [0, 0, 0], null, [1.1, 0.95, 0.96]);
  // cheek fluff
  for (const s of [-1, 1]) {
    mk(head, Co(0.26, 0.6), fur, [s * 0.95, -0.25, 0.1], [0, 0, s * 2.0]);
    mk(head, Co(0.2, 0.46), fur, [s * 0.9, -0.48, 0.2], [0, 0, s * 2.4]);
  }
  // muzzle, nose, mouth
  if (v.beak) {
    mk(head, Co(0.16, 0.36), 0xffa62e, [0, -0.2, 1.02], [Math.PI / 2, 0, 0]);
  } else {
    mk(head, S(0.36), v.patches ? fur : fur, [0, -0.25, 0.68], null, [1.25, 0.78, 0.85]);
    mk(head, S(0.075), 0x33303d, [0, -0.12, 0.98], null, [1.35, 0.85, 0.8]);
    mk(head, S(0.18), 0x8f2a3e, [0, -0.4, 0.84], null, [1.2, 0.72, 0.55]);
    mk(head, S(0.11), 0xff7f9a, [0, -0.46, 0.9], null, [1.15, 0.55, 0.5]);
  }
  // eyes
  for (const s of [-1, 1]) {
    const eg = G(head, [s * 0.39, 0.06, 0.78], [0, s * 0.38, 0]);
    if (v.patches) mk(eg, S(0.3), 0x26262b, [s * 0.03, -0.02, -0.05], [0, 0, s * 0.5], [0.85, 1.15, 0.4]);
    const base = mk(eg, S(0.25), 0x111a33, [0, 0, 0], null, [0.86, 1.06, 0.45]);
    const iris = mk(eg, S(0.2), v.eye, [0, -0.02, 0.04], null, [0.86, 1.06, 0.45]);
    mk(eg, S(0.13), new THREE.MeshStandardMaterial({ color: v.eye, roughness: 0.5, emissive: v.eye, emissiveIntensity: 0.25 }), [0, -0.07, 0.07], null, [0.86, 0.8, 0.45]);
    mk(eg, S(0.1), 0x0b1020, [0, 0.01, 0.08], null, [0.8, 1.0, 0.4]);
    mk(eg, S(0.065), new THREE.MeshBasicMaterial({ color: 0xffffff }), [s * -0.06, 0.09, 0.12], null, [1, 1, 0.5]);
    mk(eg, S(0.032), new THREE.MeshBasicMaterial({ color: 0xffffff }), [s * 0.06, -0.08, 0.12], null, [1, 1, 0.5]);
    eyes.push(eg);
    // blush
    mk(head, S(0.13), new THREE.MeshStandardMaterial({ color: 0xff8fb0, transparent: true, opacity: 0.55, roughness: 1 }), [s * 0.66, -0.22, 0.62], [0, s * 0.6, 0], [1.2, 0.6, 0.3]);
  }
  // gem on forehead
  if (v.gem) {
    if (!v.patches) mk(head, S(0.2), acc, [0, 0.42, 0.79], [-0.4, 0, 0], [0.8, 1.2, 0.25]);
    mk(head, new THREE.OctahedronGeometry(0.12), new THREE.MeshStandardMaterial({ color: v.gem, emissive: v.gem, emissiveIntensity: 0.5, roughness: 0.15, metalness: 0.2 }), [0, 0.44, 0.84], [-0.35, 0, 0], [0.75, 1.25, 0.5]);
  }
  // ears
  for (const s of [-1, 1]) {
    if (v.ears === 'fox') {
      const e = G(head, [s * 0.55, 0.68, -0.05], [-0.12, 0, -s * 0.38]);
      mk(e, Co(0.4, 1.05), fur, [0, 0.5, 0], null, [1, 1, 0.62]);
      mk(e, Co(0.25, 0.7), v.inner, [0, 0.38, 0.17], null, [1, 1, 0.3]);
      mk(e, Co(0.175, 0.44), acc2 === 0x26262b ? fur : acc, [0, 0.82, 0.005], null, [1, 1, 0.66]);
    } else if (v.ears === 'round') {
      mk(head, S(0.3), acc, [s * 0.68, 0.72, -0.1], null, [1, 1, 0.6]);
    } else if (v.ears === 'bunny') {
      const e = G(head, [s * 0.32, 0.7, -0.1], [-0.15, 0, -s * 0.18]);
      mk(e, S(0.25), fur, [0, 0.7, 0], null, [0.9, 3.0, 0.55]);
      mk(e, S(0.16), v.inner, [0, 0.66, 0.09], null, [0.85, 3.2, 0.35]);
    } else if (v.ears === 'tuft') {
      mk(head, Co(0.14, 0.5), acc2, [s * 0.18, 0.95, -0.05], [0, 0, -s * 0.35]);
    }
  }
  if (v.ears === 'tuft') mk(head, Co(0.16, 0.6), acc2, [0, 1.0, 0]);
  // horns
  if (v.horns === 'dragon') for (const s of [-1, 1]) mk(head, Co(0.12, 0.55), acc, [s * 0.25, 0.92, -0.25], [-0.5, 0, -s * 0.3]);
  if (v.horns === 'antler') for (const s of [-1, 1]) {
    const a = G(head, [s * 0.3, 0.8, -0.2], [-0.2, 0, -s * 0.45]);
    mk(a, Cy(0.05, 0.07, 0.7, 10), 0xd9b07a, [0, 0.35, 0]);
    mk(a, Cy(0.04, 0.05, 0.38, 10), 0xd9b07a, [s * 0.14, 0.45, 0], [0, 0, -s * 0.9]);
    mk(a, Cy(0.035, 0.045, 0.3, 10), 0xd9b07a, [-s * 0.1, 0.65, 0], [0, 0, s * 0.8]);
    mk(a, S(0.08, 10, 8), 0x6cc45a, [s * 0.24, 0.55, 0]);
  }
  // collar
  if (v.collar != null) {
    mk(body, T(0.46, 0.065), v.collar, [0, 1.36, 0.1], [Math.PI / 2 - 0.25, 0, 0], [1, 1, 1]);
    if (v.gem) {
      mk(body, T(0.1, 0.025), new THREE.MeshStandardMaterial({ color: 0xf2c14e, metalness: 0.6, roughness: 0.3 }), [0, 1.2, 0.6], [0.2, 0, 0]);
      mk(body, new THREE.OctahedronGeometry(0.09), new THREE.MeshStandardMaterial({ color: v.gem, emissive: v.gem, emissiveIntensity: 0.4, roughness: 0.2 }), [0, 1.2, 0.62], null, [0.8, 1.2, 0.6]);
    }
  }
  // wings
  const wings = [];
  if (v.wings) for (const s of [-1, 1]) {
    const w = G(body, [s * 0.55, 1.35, -0.38], [0.1, s * -0.5, -s * 0.75], 1.35);
    if (v.wings === 'feather') {
      mk(w, S(0.3), fur, [0, 0.15, 0], null, [0.8, 1.1, 0.45]);
      for (let i = 0; i < 6; i++) {
        const p = G(w, [0, 0.05, -i * 0.02], [0, 0, -s * (0.1 + i * 0.2)]);
        const L = 1.4 - i * 0.12;
        mk(p, S(0.5, 20, 12), fur, [0, L * 0.5, 0], null, [0.42, L, 0.12]);
        mk(p, S(0.5, 16, 10), i === 0 ? acc2 : acc, [0, L * 0.82, 0.004], null, [0.36, L * 0.38, 0.12]);
      }
      for (let i = 0; i < 4; i++) {
        const p = G(w, [0, 0.1, 0.06], [0, 0, -s * (0.2 + i * 0.28)]);
        mk(p, S(0.5, 16, 10), fur, [0, 0.42, 0], null, [0.36, 0.7, 0.14]);
      }
    } else {
      mk(w, Cy(0.05, 0.05, 1.0, 8), acc2, [0, 0.5, 0]);
      for (let i = 0; i < 3; i++) {
        const p = G(w, [0, 0.9, 0], [0, 0, -s * (0.6 + i * 0.55)]);
        mk(p, Cy(0.03, 0.03, 0.9 - i * 0.12, 6), acc2, [0, 0.42, 0]);
      }
      mk(w, S(0.6, 20, 12), new THREE.MeshStandardMaterial({ color: acc, roughness: 0.7, side: THREE.DoubleSide }), [s * 0.42, 0.62, 0], [0, 0, -s * 0.7], [1.0, 0.75, 0.06]);
    }
    wings.push(w);
  }
  // tail
  const tail = G(body, [0.25, 0.45, -0.62]);
  if (v.tail === 'fluffy' || v.tail === 'flame') {
    const n = 8;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const r = 0.28 + Math.sin(t * Math.PI) * 0.24 - t * 0.08;
      const col = v.tail === 'flame' ? (t > 0.6 ? 0xffd23d : t > 0.3 ? 0xff9a2e : fur) : (i === 3 || i === 5 || i === 7 ? acc : fur);
      mk(tail, S(r, 24, 16), v.tail === 'flame' && t > 0.3 ? new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.35 }) : col,
        [Math.sin(t * 1.6) * 0.95, t * 1.6, -0.15 + Math.sin(t * 3) * 0.12]);
    }
  } else if (v.tail === 'dragon') {
    for (let i = 0; i < 6; i++) { const t = i / 5; mk(tail, S(0.22 - t * 0.14, 16, 12), fur, [t * 0.9, t * 0.4, -t * 0.3]); }
    mk(tail, Co(0.14, 0.3, 4), acc2, [1.0, 0.48, -0.32], [0, 0, -1.2]);
  } else {
    mk(tail, S(0.22), v.patches ? fur : acc, [-0.25, 0.1, -0.05]);
  }
  pet.userData = { body, head, eyes, wings, tail, legs }; // legs: front L, back L, front R, back R
  return pet;
}


export function portrait(THREE, v) {
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8899aa, 1.5));
  const d = new THREE.DirectionalLight(0xfff2dd, 2.4); d.position.set(-3, 5, 6); scene.add(d);
  scene.add(new THREE.AmbientLight(0xffffff, 0.3));
  const p = buildPet(THREE, v); scene.add(p);
  p.rotation.y = -0.35;
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  cam.position.set(0, 2.2, 9.2); cam.lookAt(0, 1.55, 0);
  return { scene, camera: cam };
}
