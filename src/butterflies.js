// Butterflies from hand-made models (Meshy): four single ones and a sheet of sixteen small ones, split apart.
// Each flies from flower to flower, flaps its wings (bent in the shader), glides now and then, rests on a flower
// with its wings slowly opening and closing, and flies off when the pet comes close.
import * as THREE from 'three';

export const FLYER_FILES = {}; // bf1..bf5: { data, tex } filled by assets.js (tex: URL, or { rgba, size } in node)
const SPAN = 0.5;              // wingspan in world units (the pet is about 1.15 tall)

const parse = (loader, data) => new Promise((res, rej) => loader.parse(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength), '', res, rej));
async function loadTex(t) {
  if (!t) return null;
  let tex;
  if (typeof t === 'string') tex = await new THREE.TextureLoader().loadAsync(t);
  else { tex = new THREE.DataTexture(t.rgba, t.size, t.size, THREE.RGBAFormat); tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true; }
  tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
// the model's first mesh as float arrays, turned so the head points +z, the back up +y and the wings along x
function floatMesh(scene) {
  scene.updateMatrixWorld(true);
  let mesh = null; scene.traverse(o => { if (!mesh && o.isMesh) mesh = o; });
  const src = mesh.geometry, out = {};
  for (const name of ['position', 'normal', 'uv']) {
    const a = src.getAttribute(name); if (!a) continue;
    const arr = new Float32Array(a.count * a.itemSize), get = [a.getX, a.getY, a.getZ, a.getW];
    for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) arr[i * a.itemSize + k] = get[k].call(a, i);
    out[name] = arr;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(out.position, 3));
  if (out.normal) g.setAttribute('normal', new THREE.BufferAttribute(out.normal, 3));
  if (out.uv) g.setAttribute('uv', new THREE.BufferAttribute(out.uv, 2));
  g.setIndex(Array.from(src.index ? src.index.array : [...Array(out.position.length / 3).keys()]));
  g.applyMatrix4(mesh.matrixWorld);
  g.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0)));
  return g;
}
// centre a butterfly on its body and size it to SPAN
function fit(g) {
  g.computeBoundingBox();
  const b = g.boundingBox, c = b.getCenter(new THREE.Vector3()), w = Math.max(b.max.x - b.min.x, (b.max.z - b.min.z) * 1.1);
  g.translate(-c.x, -c.y, -c.z); const s = SPAN / (w || 1); g.scale(s, s, s);
  g.userData.shape = (b.max.x - b.min.x) / (b.max.z - b.min.z); // wide when seen from above with the wings spread
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}
// the sheet of sixteen: split by where each triangle lies on the 4 x 4 grid (in model x and z, before turning)
function splitGrid(g, n = 4) {
  g.computeBoundingBox();
  const bb = g.boundingBox, pos = g.getAttribute('position'), nor = g.getAttribute('normal'), uv = g.getAttribute('uv'), idx = g.index.array;
  const cells = Array.from({ length: n * n }, () => []);
  for (let t = 0; t < idx.length; t += 3) {
    let cx = 0, cz = 0; for (let k = 0; k < 3; k++) { cx += pos.getX(idx[t + k]); cz += pos.getZ(idx[t + k]); }
    cx /= 3; cz /= 3;
    const i = Math.min(n - 1, Math.max(0, Math.floor((cx - bb.min.x) / (bb.max.x - bb.min.x) * n)));
    const j = Math.min(n - 1, Math.max(0, Math.floor((cz - bb.min.z) / (bb.max.z - bb.min.z) * n)));
    cells[j * n + i].push(idx[t], idx[t + 1], idx[t + 2]);
  }
  const cw = (bb.max.x - bb.min.x) / n, ch = (bb.max.z - bb.min.z) / n;
  const tc = (t, k) => (k ? pos.getZ(t[0]) + pos.getZ(t[1]) + pos.getZ(t[2]) : pos.getX(t[0]) + pos.getX(t[1]) + pos.getX(t[2])) / 3;
  const med = a => a.slice().sort((p, q) => p - q)[a.length >> 1];
  return cells.filter(c => c.length > 30).map(all => {
    // drop bits of the neighbours that the grid line cut through
    const tri = []; for (let t = 0; t < all.length; t += 3) tri.push([all[t], all[t + 1], all[t + 2]]);
    const mx = med(tri.map(t => tc(t, 0))), mz = med(tri.map(t => tc(t, 1)));
    const tris = tri.filter(t => Math.abs(tc(t, 0) - mx) < cw * 0.5 && Math.abs(tc(t, 1) - mz) < ch * 0.5).flat();
    const map = new Map(), P = [], N = [], U = [], I = [];
    for (const v of tris) {
      if (!map.has(v)) { map.set(v, P.length / 3); P.push(pos.getX(v), pos.getY(v), pos.getZ(v)); if (nor) N.push(nor.getX(v), nor.getY(v), nor.getZ(v)); if (uv) U.push(uv.getX(v), uv.getY(v)); }
      I.push(map.get(v));
    }
    const c = new THREE.BufferGeometry();
    c.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    if (nor) c.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    if (uv) c.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    c.setIndex(I);
    return fit(c);
  });
}

// wings bend up about the body line (z): the farther from the body, the more
function flapMaterial(tex) {
  const flap = { value: 0 };
  const m = new THREE.MeshStandardMaterial({ map: tex, color: tex ? 0xffffff : 0xffb6d3, roughness: 0.7, side: THREE.DoubleSide });
  m.userData.flap = flap;
  m.onBeforeCompile = sh => {
    sh.uniforms.uFlap = flap;
    const bend = `float fk = smoothstep(${(SPAN * 0.03).toFixed(4)}, ${(SPAN * 0.22).toFixed(4)}, abs(position.x)) * sign(position.x) * uFlap;
      float fc = cos(fk), fs = sin(fk);`;
    sh.vertexShader = 'uniform float uFlap;\n' + sh.vertexShader
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      ${bend}
      objectNormal = vec3(objectNormal.x * fc - objectNormal.y * fs, objectNormal.x * fs + objectNormal.y * fc, objectNormal.z);`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      { ${bend}
      transformed = vec3(transformed.x * fc - transformed.y * fs, transformed.x * fs + transformed.y * fc, transformed.z); }`);
  };
  m.customProgramCacheKey = () => 'butterfly';
  return m;
}

// Load the models and make `count` butterflies (kinds mixed). Returns the list of meshes.
export async function loadButterflies(loader, count) {
  const kinds = [];
  for (const k of ['bf1', 'bf2', 'bf3', 'bf4']) {
    const f = FLYER_FILES[k]; if (!f) continue;
    const [gltf, tex] = await Promise.all([parse(loader, f.data), loadTex(f.tex)]);
    kinds.push({ geo: fit(floatMesh(gltf.scene)), tex });
  }
  const sheet = FLYER_FILES.bf5;
  if (sheet) {
    const [gltf, tex] = await Promise.all([parse(loader, sheet.data), loadTex(sheet.tex)]);
    // the sheet's grid lies across x and z once turned
    // keep the ones lying flat with their wings out (some on the sheet are drawn from the side)
    for (const geo of splitGrid(floatMesh(gltf.scene))) if (geo.userData.shape > 0.9) kinds.push({ geo, tex });
  }
  const list = [];
  for (let i = 0; i < count && kinds.length; i++) {
    // the four big ones first, then the small ones in turn
    const k = i < 4 ? kinds[i % kinds.length] : kinds[4 + (i - 4) * 5 % Math.max(1, kinds.length - 4)] || kinds[i % kinds.length];
    const mesh = new THREE.Mesh(k.geo, flapMaterial(k.tex));
    mesh.name = 'butterfly'; mesh.frustumCulled = true;
    list.push(mesh);
  }
  return list;
}

// ---- flying ----
const rnd = (a, b) => a + Math.random() * (b - a);
// spots: [{ x, z, y }] flowers to visit; inside(x, z): still over the island
export function makeFlight(mesh, spots, i) {
  const s = spots[(i * 7) % spots.length];
  const u = { mode: 'fly', t: 0, ph: Math.random() * 6, speed: rnd(1.1, 1.6), yaw: Math.random() * 6.28, roll: 0, glide: 0, target: null, rest: 0, size: rnd(0.85, 1.15) };
  mesh.position.set(s.x + rnd(-2, 2), s.y + rnd(0.8, 1.6), s.z + rnd(-2, 2));
  mesh.scale.setScalar(u.size);
  mesh.rotation.order = 'YXZ';
  mesh.userData.fly = u;
  return u;
}
export function stepFlight(mesh, dt, t, spots, pet) {
  const u = mesh.userData.fly, p = mesh.position, flap = mesh.material.userData.flap;
  u.t += dt;
  if (!u.target) { const s = spots[(Math.random() * spots.length) | 0]; u.target = { x: s.x + rnd(-0.25, 0.25), z: s.z + rnd(-0.25, 0.25), y: s.y }; u.t = 0; }
  const tg = u.target, dx = tg.x - p.x, dz = tg.z - p.z, d = Math.hypot(dx, dz);
  const near = pet && Math.hypot(pet.x - p.x, pet.z - p.z) < 1.4;
  if (u.mode === 'rest') {
    u.rest -= dt;
    // wings fold up slowly and open again
    flap.value = 0.75 + Math.sin(u.t * 1.6) * 0.6;
    mesh.rotation.z += (0 - mesh.rotation.z) * Math.min(1, dt * 6);
    if (u.rest <= 0 || near) { u.mode = 'fly'; u.target = null; u.t = 0; if (near) { u.scare = 1.2; } }
    return;
  }
  // steer: turn toward the target at a limited rate, with a little wander
  const want = Math.atan2(dx, dz) + Math.sin(t * 1.7 + u.ph) * 0.5 * Math.min(1, d / 2);
  let diff = Math.atan2(Math.sin(want - u.yaw), Math.cos(want - u.yaw));
  const turn = Math.max(-2.6, Math.min(2.6, diff * 3));
  u.yaw += turn * dt;
  const sp = u.speed * (u.scare > 0 ? 1.8 : 1) * Math.min(1, 0.35 + d / 1.5);
  if (u.scare > 0) u.scare -= dt;
  p.x += Math.sin(u.yaw) * sp * dt; p.z += Math.cos(u.yaw) * sp * dt;
  // height: cruise above the flower, coming down to land
  const land = d < 0.9 && !(u.scare > 0);
  const hy = land ? tg.y + 0.04 + d * 0.5 : tg.y + 0.7 + Math.sin(t * 0.9 + u.ph) * 0.35 + (u.scare > 0 ? 1.0 : 0);
  p.y += (hy - p.y) * Math.min(1, dt * (land ? 3 : 1.5)) + Math.sin(t * 9 + u.ph) * 0.12 * dt * 6 * (land ? 0.2 : 1);
  // flap, and glide now and then
  if (u.glide > 0) u.glide -= dt; else if (Math.random() < dt * 0.25 && !land) u.glide = rnd(0.35, 0.8);
  const rate = u.scare > 0 ? 16 : 11;
  flap.value = u.glide > 0 ? 0.18 + Math.sin(t * 3) * 0.05 : 0.35 + Math.sin(t * rate + u.ph) * 0.85;
  // lean into turns, nose a little up while climbing
  mesh.rotation.y = u.yaw;
  mesh.rotation.z += (Math.max(-0.5, Math.min(0.5, -turn * 0.18)) - mesh.rotation.z) * Math.min(1, dt * 5);
  mesh.rotation.x = Math.max(-0.4, Math.min(0.4, -(hy - p.y) * 0.6));
  if (land && d < 0.12 && Math.abs(p.y - tg.y) < 0.12) { u.mode = 'rest'; u.rest = rnd(2, 6); u.t = 0; mesh.rotation.x = 0; }
  if (u.t > 14) { u.target = null; } // give up on a flower it cannot reach and choose another
}
