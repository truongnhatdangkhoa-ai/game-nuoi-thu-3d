// Hand-made scenery models (.glb from Meshy, reduced for phones): trees, benches, the fountain, bushes, planters,
// rocks, bridges and the popcorn cart. assets.js fills PROP_FILES with each model's bytes and colour picture;
// island.js says where each one stands (PROP_SPOTS). Every kind is drawn as one instanced mesh.
import * as THREE from 'three';

// data: the .glb bytes; tex: a picture URL (in the page) or { rgba, size } (in node tools)
export const PROP_FILES = {};
export const PROP_KINDS = ['maple', 'oak1', 'oak2', 'cherry', 'hydrangea', 'popcorn', 'fence', 'grass', 'flowerbush', 'bridge1', 'bridge2', 'bench0', 'bench1', 'fountain', 'rock',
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

// Place every spot: one InstancedMesh per kind. standY(x, z) gives the ground height.
export function placeProps(models, spots, standY) {
  const group = new THREE.Group(); group.name = 'props';
  const by = {};
  for (const s of spots) (by[s.k] ||= []).push(s);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  for (const [k, list] of Object.entries(by)) {
    const md = models[k]; if (!md || RIDE_KINDS.has(k)) continue;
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
    group.add(im);
  }
  return group;
}
