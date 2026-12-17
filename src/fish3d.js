// Fish made in Meshy (assets/fish: each a small .glb, cut down to about 2,500 triangles, and a 256 px colour
// picture): five goldfish and koi for the fishing lake, and a tuna for the sea. Every fish's tail wags in the
// vertex shader, so a whole school is one instanced mesh per kind.
//   - in the lake: the koi of fishisle.js take a Meshy fish's look (lakeLook)
//   - in the sea: schools circle in the shallow water off each island's beach and under the docks, and now and
//     then a fish leaps out in an arc with a splash (SeaFish). Only the ones near the camera are drawn.
import * as THREE from 'three';
import { HOME, ZONES, WATER_Y, islandU, edgeR, nearestU } from './island.js';

export const FISH_FILES = {};   // filled by assets.js (tex: a picture URL) or tools/props-node.mjs (tex: { rgba, size })
export const FISH_KINDS = ['gold1', 'gold2', 'fantail1', 'fantail2', 'celestial', 'tuna'];
export const LAKE_KINDS = ['gold1', 'gold2', 'fantail1', 'fantail2', 'celestial'];
export const FISH_CREDIT = 'Cá vàng, cá chép và cá ngừ tạo bằng Meshy (meshy.ai)';
export const haveFishFiles = () => FISH_KINDS.every(k => FISH_FILES[k] && FISH_FILES[k].data);

// the time every fish's tail is wagged by (stage.js moves it on)
export const FISH_T = { value: 0 };
const parse = (loader, data) => new Promise((res, rej) => loader.parse(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength), '', res, rej));
async function loadTex(t) {
  let tex;
  if (typeof t === 'string') tex = await new THREE.TextureLoader().loadAsync(t);
  else { tex = new THREE.DataTexture(t.rgba, t.size, t.size, THREE.RGBAFormat); tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true; }
  tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
// The tail end bends from side to side, more toward the tip, in a wave that runs back along the body. Each fish
// gets its own beat from where it is. The model is 1 long along z, head at +z.
function wagging(mat) {
  mat.customProgramCacheKey = () => 'fish-wag';
  mat.onBeforeCompile = sh => {
    sh.uniforms.uFishT = FISH_T;
    sh.vertexShader = 'uniform float uFishT;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      {
        #ifdef USE_INSTANCING
          vec4 o = instanceMatrix[3];
        #else
          vec4 o = modelMatrix[3];
        #endif
        float ph = o.x * 1.7 + o.z * 1.3 + o.y * 3.1;
        float bend = smoothstep(0.2, -0.5, transformed.z);
        transformed.x += sin(uFishT * 7.0 + ph - transformed.z * 5.0) * 0.11 * bend + sin(uFishT * 7.0 + ph) * 0.015;
      }`);
  };
  return mat;
}
// One of each kind: { geo, mat }, the geometry centred, 1 long, head toward +z
export async function loadFishModels(loader) {
  const out = {};
  await Promise.all(FISH_KINDS.map(async k => {
    const f = FISH_FILES[k];
    const [gltf, tex] = await Promise.all([parse(loader, f.data), loadTex(f.tex)]);
    gltf.scene.updateMatrixWorld(true);
    let mesh = null; gltf.scene.traverse(o => { if (!mesh && o.isMesh) mesh = o; });
    const geo = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
    for (const n of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(n)) geo.deleteAttribute(n);
    geo.computeBoundingBox();
    const bb = geo.boundingBox, c = bb.getCenter(new THREE.Vector3()), len = bb.max.z - bb.min.z;
    geo.translate(-c.x, -c.y, -c.z); geo.scale(1 / len, 1 / len, 1 / len);
    geo.computeBoundingBox(); geo.computeBoundingSphere();
    const mat = wagging(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, metalness: 0.05, side: THREE.DoubleSide }));
    // the sea's own copy: drawn after the water and a little see-through, so the fish show as through clear water
    const seaMat = wagging(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, metalness: 0.05, side: THREE.DoubleSide, transparent: true, opacity: 0.8 })); seaMat.forceSinglePass = true;
    out[k] = { geo, mat, seaMat };
  }));
  return out;
}

// The fishing lake's koi (fishisle.js) take the Meshy fish's look: their shapes are hidden and a fish of about
// the same length swims in their place. They keep their way of swimming and coming to the bobber.
export function lakeLook(fishes, models) {
  fishes.forEach((f, i) => {
    const md = models[LAKE_KINDS[i % LAKE_KINDS.length]]; if (!md) return;
    for (const c of f.children) c.visible = false;
    const m = new THREE.Mesh(md.geo, md.seaMat); m.renderOrder = 3; m.scale.setScalar(0.7); m.position.y = 0.02; m.name = 'meshyFish';
    f.add(m);
  });
}

// ---------- the sea ----------
const ISLES = [HOME, ...ZONES.map(z => z.isl)];
const R = (s => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296))(41);
// a spot u out from an island at angle a
const offIsle = (isl, a, u) => { const r = edgeR(isl, a) * u; return [isl.x + Math.cos(a) * r, isl.z + Math.sin(a) * r]; };
export const SHOW = 60, LEAP_EVERY = [2.5, 6];
// the schools: round each island, in the clear shallow water (u 1.12 to 1.32), one kind each
export const SCHOOLS = (() => {
  const out = []; let n = 0;
  for (const isl of ISLES) {
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 + Math.PI / 4 + (R() - 0.5) * 0.6, u = 1.16 + R() * 0.1;
      const [x, z] = offIsle(isl, a, u);
      out.push({ x, z, r: 2.2 + R() * 1.5, kind: FISH_KINDS[n++ % FISH_KINDS.length], n: 5 + Math.floor(R() * 3), dir: R() < 0.5 ? -1 : 1, sp: 0.35 + R() * 0.2, ph: R() * 6.28, isl });
    }
  }
  return out;
})();
export const fishSize = k => k === 'tuna' ? 0.95 : 0.55;

export class SeaFish {
  constructor(models, parent) {
    this.models = models; this.group = new THREE.Group(); this.group.name = 'seaFish'; parent.add(this.group);
    this.extra = [];     // more schools placed by others (under the docks): { x, z, r, kind, n, dir, sp, ph }
    this.ims = {}; const cap = {};
    for (const s of SCHOOLS) cap[s.kind] = (cap[s.kind] || 0) + s.n;
    for (const k of FISH_KINDS) {
      const im = new THREE.InstancedMesh(models[k].geo, models[k].seaMat, (cap[k] || 0) + 24 + 2);
      im.frustumCulled = false; im.renderOrder = 3; im.castShadow = false; im.receiveShadow = false; im.count = 0; im.name = 'fish-' + k;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.group.add(im); this.ims[k] = im;
    }
    this.leap = null; this.leapT = 2; this.splash = null;
    this.m4 = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(0, 0, 0, 'YXZ'); this.v = new THREE.Vector3(); this.sc = new THREE.Vector3();
  }
  addSchool(s) { this.extra.push(Object.assign({ ph: Math.random() * 6.28, sp: 0.4, dir: 1 }, s)); const im = this.ims[s.kind]; if (im.count + s.n > im.instanceMatrix.count) this.grow(s.kind, s.n); }
  grow(k, n) {
    const old = this.ims[k], im = new THREE.InstancedMesh(old.geometry, old.material, old.instanceMatrix.count + n);
    im.frustumCulled = false; im.renderOrder = 3; im.count = 0; im.name = old.name; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.group.remove(old); old.dispose(); this.group.add(im); this.ims[k] = im;
  }
  put(k, x, y, z, h, pitch, len) {
    const im = this.ims[k]; if (im.count >= im.instanceMatrix.count) return;
    this.e.set(pitch, h, 0); this.q.setFromEuler(this.e); this.sc.setScalar(len);
    this.m4.compose(this.v.set(x, y, z), this.q, this.sc); im.setMatrixAt(im.count++, this.m4);
  }
  // cam: the camera's position; t: time; dt: the frame's step. spawn(kind, at, vel, life, size): a splash puff
  update(cam, t, dt, spawn) {
    for (const k in this.ims) this.ims[k].count = 0;
    FISH_T.value = t;
    const near = s => Math.hypot(s.x - cam.x, s.z - cam.z) < SHOW;
    let anyNear = null;
    for (const s of SCHOOLS.concat(this.extra)) {
      if (!near(s)) continue; anyNear = anyNear || s;
      const L = fishSize(s.kind);
      for (let i = 0; i < s.n; i++) {
        // each fish on its own ring round the school's middle, a little in front or behind the others
        const a = s.ph + t * s.sp * s.dir + i * (6.283 / s.n) + Math.sin(t * 0.7 + i * 2.1) * 0.25;
        const rr = s.r * (0.65 + 0.35 * ((i * 0.618) % 1));
        const x = s.x + Math.cos(a) * rr, z = s.z + Math.sin(a) * rr;
        const y = WATER_Y - 0.22 - ((i * 0.37) % 1) * 0.22 + Math.sin(t * 1.3 + i) * 0.04;
        // heading: along the ring (+z of the fish is its head)
        const h = Math.atan2(-Math.sin(a) * s.dir, Math.cos(a) * s.dir);
        this.put(s.kind, x, y, z, h, 0, L * (0.8 + ((i * 0.53) % 1) * 0.4));
      }
    }
    // now and then a fish leaps from a school near the camera
    this.leapT -= dt;
    if (!this.leap && this.leapT <= 0 && anyNear) {
      const s = anyNear, a = Math.random() * 6.28, h = Math.random() * 6.28;
      this.leap = { kind: s.kind === 'tuna' || Math.random() < 0.5 ? 'tuna' : s.kind, x: s.x + Math.cos(a) * s.r, z: s.z + Math.sin(a) * s.r, h, t: 0, dur: 1.1, hi: 1.3, run: 3.2 };
      spawn && spawn('splash', this.v.set(this.leap.x, WATER_Y + 0.05, this.leap.z));
    }
    if (this.leap) {
      const L = this.leap; L.t += dt; const p = L.t / L.dur;
      if (p >= 1) {
        spawn && spawn('splash', this.v.set(L.x + Math.sin(L.h) * L.run, WATER_Y + 0.05, L.z + Math.cos(L.h) * L.run));
        this.leap = null; this.leapT = LEAP_EVERY[0] + Math.random() * (LEAP_EVERY[1] - LEAP_EVERY[0]);
      } else {
        const d = (p - 0.5) * L.run, y = WATER_Y - 0.2 + (L.hi + 0.2) * 4 * p * (1 - p);
        this.put(L.kind, L.x + Math.sin(L.h) * (d + L.run / 2), y, L.z + Math.cos(L.h) * (d + L.run / 2), L.h, -(1 - 2 * p) * 1.1, fishSize(L.kind) * 1.1);
      }
    }
    for (const k in this.ims) this.ims[k].instanceMatrix.needsUpdate = true;
  }
}
// a school's spot is open sea a fish could be in (a test checks every one)
export const inShallowSea = (x, z) => { const u = nearestU(x, z); return u > 1.05 && u < 1.45; };
export { islandU };
