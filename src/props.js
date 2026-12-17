// Hand-made scenery models (.glb from Meshy, reduced for phones): trees, benches, the fountain, bushes, planters,
// rocks, bridges and the popcorn cart. assets.js fills PROP_FILES with each model's bytes and colour picture;
// island.js says where each one stands (PROP_SPOTS). Every kind is drawn as one instanced mesh.
import * as THREE from 'three';

// data: the .glb bytes; tex: a picture URL (in the page) or { rgba, size } (in node tools)
export const PROP_FILES = {};
export const PROP_KINDS = ['maple', 'oak1', 'oak2', 'cherry', 'hydrangea', 'popcorn', 'fence', 'grass', 'flowerbush', 'bridge1', 'bench0', 'bench1', 'fountain', 'rock',
  // the amusement island: stalls and things round the rides, and the rides that move (park.js / rides.js)
  'ticket', 'icecream', 'cotton', 'umbrella', 'plamp', 'palm', 'cupcake', 'lounger', 'carousel', 'train', 'teacup', 'bumper'];
// kinds that move with a ride: loaded like the rest, placed by rides.js
export const RIDE_KINDS = new Set(['carousel', 'train', 'teacup', 'bumper']);
// leaves and petals are thin sheets: draw both sides
const TWO_SIDED = new Set(['maple', 'oak1', 'oak2', 'cherry', 'hydrangea', 'grass', 'flowerbush', 'fence', 'fountain', 'palm', 'umbrella', 'cotton']);
const NO_SHADOW = new Set(['grass', 'flowerbush']);
export const PROP_CREDIT = 'Cây, ghế, cầu, đài phun nước, bồn hoa, xe bắp rang, đá, ngựa gỗ xoay, tàu lượn, tách trà, xe điện đụng và các quầy hàng tạo bằng Meshy (meshy.ai)';

export function havePropFiles() { return PROP_KINDS.every(k => PROP_FILES[k] && PROP_FILES[k].data); }

// a glb's first mesh as plain float geometry, with its node transform applied and its foot at y = 0
function plainGeometry(scene) {
  scene.updateMatrixWorld(true);
  let mesh = null; scene.traverse(o => { if (!mesh && o.isMesh) mesh = o; });
  if (!mesh) throw new Error('no mesh');
  const src = mesh.geometry, g = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv']) {
    const a = src.getAttribute(name); if (!a) continue;
    const out = new Float32Array(a.count * a.itemSize);
    const get = [a.getX, a.getY, a.getZ, a.getW];
    for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) out[i * a.itemSize + k] = get[k].call(a, i);
    g.setAttribute(name, new THREE.BufferAttribute(out, a.itemSize));
  }
  if (src.index) g.setIndex(Array.from(src.index.array));
  g.applyMatrix4(mesh.matrixWorld);
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  g.computeBoundingBox();
  const b = g.boundingBox; g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
  g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}
// the top of a bridge's deck: the highest point near the middle line, away from the rails
function deckTop(g) {
  const p = g.getAttribute('position'), bb = g.boundingBox, hz = (bb.max.z - bb.min.z) / 2, hx = (bb.max.x - bb.min.x) / 2;
  let top = 0;
  for (let i = 0; i < p.count; i++) if (Math.abs(p.getZ(i)) < hz * 0.3 && Math.abs(p.getX(i)) < hx * 0.25) top = Math.max(top, p.getY(i));
  return top || (bb.max.y * 0.4);
}

async function loadTexture(t) {
  if (!t) return null;
  let tex;
  if (typeof t === 'string') tex = await new THREE.TextureLoader().loadAsync(t);
  else { tex = new THREE.DataTexture(t.rgba, t.size, t.size, THREE.RGBAFormat); tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true; }
  tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return tex;
}

const parse = (loader, data) => new Promise((res, rej) => loader.parse(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength), '', res, rej));

// One model of each kind, ready to place: { geo, mat, size: Vector3, deck }
export async function loadPropModels(loader) {
  const out = {};
  await Promise.all(PROP_KINDS.map(async k => {
    const f = PROP_FILES[k];
    const [gltf, tex] = await Promise.all([parse(loader, f.data), loadTexture(f.tex)]);
    const geo = plainGeometry(gltf.scene);
    const mat = new THREE.MeshStandardMaterial({ map: tex, color: tex ? 0xffffff : 0xb8c8a0, roughness: 0.85, metalness: 0, side: TWO_SIDED.has(k) ? THREE.DoubleSide : THREE.FrontSide });
    if (k === 'fountain') flowingWater(mat);
    out[k] = { geo, mat, size: geo.boundingBox.getSize(new THREE.Vector3()), deck: k.startsWith('bridge') ? deckTop(geo) : 0 };
  }));
  return out;
}

// The fountain's water flows: its blue parts get foam streaks running down the falls and rings spreading on the pools.
// stage.js moves t on and sets c to the fountain's middle.
export const PROP_FLOW = { t: { value: 0 }, c: { value: new THREE.Vector2() } };
function flowingWater(mat) {
  mat.customProgramCacheKey = () => 'fountain-flow';
  mat.onBeforeCompile = sh => {
    sh.uniforms.uFlowT = PROP_FLOW.t; sh.uniforms.uFlowC = PROP_FLOW.c;
    sh.vertexShader = 'varying vec3 vFlowW;\nvarying float vFlowNy;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 fwp = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        fwp = instanceMatrix * fwp;
      #endif
      vFlowW = (modelMatrix * fwp).xyz; vFlowNy = normalize(objectNormal).y;`);
    sh.fragmentShader = 'uniform float uFlowT;\nuniform vec2 uFlowC;\nvarying vec3 vFlowW;\nvarying float vFlowNy;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      {
        float wat = smoothstep(0.12, 0.3, diffuseColor.b - diffuseColor.r) * step(0.3, diffuseColor.b);
        if (wat > 0.0) {
          vec2 d = vFlowW.xz - uFlowC; float r = length(d), ang = atan(d.y, d.x);
          float side = 1.0 - smoothstep(0.45, 0.8, abs(vFlowNy));
          float fall = pow(0.5 + 0.5 * sin((vFlowW.y + uFlowT * 1.8) * 15.0 + sin(ang * 31.0) * 2.0), 5.0);
          float threads = 0.5 + 0.5 * sin(ang * 61.0 + vFlowW.y * 2.0);
          float ring = pow(0.5 + 0.5 * sin(r * 20.0 - uFlowT * 3.0 + sin(ang * 7.0) * 0.7), 9.0);
          float glint = pow(max(0.0, sin(vFlowW.x * 11.0 + uFlowT * 1.3) * sin(vFlowW.z * 13.0 - uFlowT * 1.1)), 3.0);
          float foam = side * (fall * 0.6 + threads * 0.1) + (1.0 - side) * (ring * 0.4 + glint * 0.3);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.97, 1.0), clamp(wat * foam, 0.0, 0.85));
        }
      }`);
  };
}

// A rougher copy of a model for drawing far off: nearby corners are merged onto one (a grid over the model,
// cell = its biggest side / n), keeping corners apart where the colour picture has a seam. Thin triangles drop out.
export function simplify(geo, n = 14, uq = 6) {
  const p = geo.getAttribute('position'), nr = geo.getAttribute('normal'), uv = geo.getAttribute('uv');
  const bb = geo.boundingBox, size = bb.getSize(new THREE.Vector3()), cell = Math.max(size.x, size.y, size.z) / n;
  const key = new Map(), map = new Int32Array(p.count), sum = [];
  for (let i = 0; i < p.count; i++) {
    const kx = Math.floor((p.getX(i) - bb.min.x) / cell), ky = Math.floor((p.getY(i) - bb.min.y) / cell), kz = Math.floor((p.getZ(i) - bb.min.z) / cell);
    const ku = uv ? Math.floor(uv.getX(i) * uq) + ',' + Math.floor(uv.getY(i) * uq) : '';
    const k = kx + ',' + ky + ',' + kz + ',' + ku;
    let j = key.get(k); if (j === undefined) { j = sum.length; key.set(k, j); sum.push([0, 0, 0, 0, 0, 0, 0, 0, 0]); }
    map[i] = j; const s = sum[j];
    s[0] += p.getX(i); s[1] += p.getY(i); s[2] += p.getZ(i);
    if (nr) { s[3] += nr.getX(i); s[4] += nr.getY(i); s[5] += nr.getZ(i); }
    if (uv) { s[6] += uv.getX(i); s[7] += uv.getY(i); } s[8]++;
  }
  const m = sum.length, P = new Float32Array(m * 3), N = new Float32Array(m * 3), U = new Float32Array(m * 2);
  sum.forEach((s, j) => {
    P.set([s[0] / s[8], s[1] / s[8], s[2] / s[8]], j * 3);
    const l = Math.hypot(s[3], s[4], s[5]) || 1; N.set([s[3] / l, s[4] / l, s[5] / l], j * 3);
    U.set([s[6] / s[8], s[7] / s[8]], j * 2);
  });
  const src = geo.index ? geo.index.array : Array.from({ length: p.count }, (_, i) => i), idx = [], seen = new Set();
  for (let t = 0; t < src.length; t += 3) {
    const a = map[src[t]], b = map[src[t + 1]], c = map[src[t + 2]];
    if (a === b || b === c || a === c) continue;
    // the same triangle twice (same corners, same way round) is kept once
    const w = a < b && a < c ? a + ',' + b + ',' + c : b < c ? b + ',' + c + ',' + a : c + ',' + a + ',' + b;
    if (seen.has(w)) continue; seen.add(w); idx.push(a, b, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  if (uv) g.setAttribute('uv', new THREE.BufferAttribute(U, 2));
  g.setIndex(idx); g.boundingBox = geo.boundingBox.clone(); g.boundingSphere = geo.boundingSphere.clone();
  return g;
}

// Place every spot. Each kind is cut into squares of CHUNK metres, one InstancedMesh per square, so that only the
// squares in view are drawn (and only those near the sun's shadow box cast shadows). stage.js calls
// propsLod(group, camera position) each frame: squares further than LOD_MID draw a rougher copy, further than
// LOD_FAR a rougher one still, and squares
// past HIDE_FAR (lost in the fog) are not drawn. standY(x, z) gives the ground height.
export const CHUNK = 40, LOD_MID = 15, LOD_FAR = 45, HIDE_FAR = 360;
// the leafy kinds: many leaves, and a rough copy looks the same. Benches, fences, the fountain and the stalls
// have hard edges that a rough copy breaks, and are light already: always the full model.
const LOD_KINDS = new Set(['maple', 'oak1', 'oak2', 'cherry', 'hydrangea', 'palm', 'grass', 'flowerbush']);
export function placeProps(models, spots, standY) {
  const group = new THREE.Group(); group.name = 'props';
  const by = {};
  for (const s of spots) {
    const md = models[s.k]; if (!md || RIDE_KINDS.has(s.k)) continue;
    const k = s.k + '@' + Math.floor(s.x / CHUNK) + ',' + Math.floor(s.z / CHUNK);
    (by[k] ||= []).push(s);
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  for (const [ck, list] of Object.entries(by)) {
    const k = ck.split('@')[0], md = models[k];
    if (LOD_KINDS.has(k) && !md.low) { md.mid = simplify(md.geo, 20, 8); md.low = simplify(md.geo); }
    const im = new THREE.InstancedMesh(md.geo, md.mat, list.length);
    list.forEach((s, i) => {
      // len/wid: stretched to a length (model x) and width (model z), its height kept in step with the width
      if (s.len) { const kz = s.wid / md.size.z; sc.set(s.len / md.size.x, kz * 1.1, kz); }
      else sc.setScalar(s.w ? s.w / Math.max(md.size.x, md.size.z) : s.h / md.size.y);
      const y = s.deckY != null ? s.deckY - md.deck * sc.y : s.y != null ? s.y : standY(s.x, s.z);
      m4.compose(v.set(s.x, y, s.z), q.setFromEuler(e.set(s.rx || 0, s.ry || 0, s.rz || 0)), sc);
      im.setMatrixAt(i, m4);
    });
    im.castShadow = !NO_SHADOW.has(k); im.receiveShadow = true; im.name = 'prop-' + k;
    im.computeBoundingSphere();
    im.userData.lod = LOD_KINDS.has(k) ? { hi: md.geo, mid: md.mid, lo: md.low } : null;
    group.add(im);
  }
  return group;
}
export function propsLod(group, cam) {
  for (const im of group.children) {
    const bs = im.boundingSphere; if (!bs) continue;
    const d = Math.max(0, Math.hypot(bs.center.x - cam.x, bs.center.z - cam.z) - bs.radius);
    im.visible = d < HIDE_FAR;
    const l = im.userData.lod; if (l) im.geometry = d > LOD_FAR ? l.lo : d > LOD_MID ? l.mid : l.hi;
  }
}
