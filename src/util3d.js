// Shared 3D helpers: merging static meshes, the see-through hole round the pet, effect pictures and the care props.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { kit } from './pets.js';

// Merge the many small static meshes into one mesh per material, so phones draw it quickly.
export function mergeStatic(scene, skip) {
  scene.updateMatrixWorld(true);
  const groups = new Map(), old = [];
  scene.traverse(o => {
    if (!o.isMesh) return;
    for (let p = o; p; p = p.parent) if (skip.includes(p)) return;
    const g = o.geometry;
    const wp = o.getWorldPosition(new THREE.Vector3());
    const cell = Math.floor(wp.x / 24) + ',' + Math.floor(wp.z / 24);
    const key = [o.material.uuid, g.index ? 1 : 0, Object.keys(g.attributes).sort().join(','), o.castShadow, o.receiveShadow, cell].join('|');
    if (!groups.has(key)) groups.set(key, { mat: o.material, cast: o.castShadow, recv: o.receiveShadow, geos: [] });
    const c = g.clone(); c.clearGroups(); c.applyMatrix4(o.matrixWorld);
    groups.get(key).geos.push(c); old.push(o);
  });
  for (const o of old) o.parent.remove(o);
  for (const { mat, cast, recv, geos } of groups.values()) {
    const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
    if (!merged) continue;
    const m = new THREE.Mesh(merged, mat);
    m.castShadow = cast; m.receiveShadow = recv; m.matrixAutoUpdate = false;
    scene.add(m);
  }
  return groups.size;
}

// Fuse one moving thing (a lift chair, a boat, a fish) into one mesh per material, in its own space, so it still
// moves as one piece; parts under `skip` (an oar that swings, a tail that wags) and markers stay as they are.
export function fuseGroup(g, skip = []) {
  g.updateMatrixWorld(true);
  const inv = g.matrixWorld.clone().invert(), groups = new Map(), old = [];
  g.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh) return;
    for (let p = o; p && p !== g; p = p.parent) if (skip.includes(p)) return;
    const geo = o.geometry, key = [o.material.uuid, geo.index ? 1 : 0, Object.keys(geo.attributes).sort().join(','), o.castShadow, o.receiveShadow].join('|');
    if (!groups.has(key)) groups.set(key, { mat: o.material, cast: o.castShadow, recv: o.receiveShadow, geos: [] });
    const c = geo.clone(); c.clearGroups(); c.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    groups.get(key).geos.push(c); old.push(o);
  });
  if (old.length < 2) return g;
  for (const o of old) o.parent.remove(o);
  for (const { mat, cast, recv, geos } of groups.values()) {
    const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
    if (!merged) continue;
    const m = new THREE.Mesh(merged, mat); m.castShadow = cast; m.receiveShadow = recv; g.add(m);
  }
  return g;
}

// See-through hole: anything between the camera and the pet (trees, roofs, walls) is cut away
// in a soft dithered tube around the line of sight, so the pet never disappears behind it.
// Shadows keep their own depth material, so they stay whole.
export const OCC = { uOccCam: { value: new THREE.Vector3() }, uOccPet: { value: new THREE.Vector3() }, uOccR: { value: 1.25 }, uOccTMax: { value: 0 }, uOccOn: { value: 0 } };
function occPatchMat(mat) {
  if (!mat || mat.userData.occ || !(mat.isMeshStandardMaterial || mat.isMeshLambertMaterial || mat.isMeshPhongMaterial || mat.isMeshBasicMaterial || mat.isMeshToonMaterial)) return;
  mat.userData.occ = true;
  // a material may already change its shader (the fountain's flowing water): keep that and add to it
  const before = mat.onBeforeCompile, beforeKey = mat.customProgramCacheKey !== THREE.Material.prototype.customProgramCacheKey ? mat.customProgramCacheKey() : '';
  mat.onBeforeCompile = (sh, r) => {
    if (before !== THREE.Material.prototype.onBeforeCompile) before(sh, r);
    Object.assign(sh.uniforms, OCC);
    sh.vertexShader = 'varying vec3 vOccWp;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 occP = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        occP = instanceMatrix * occP;
      #endif
      vOccWp = (modelMatrix * occP).xyz;`);
    sh.fragmentShader = 'varying vec3 vOccWp;\nuniform vec3 uOccCam;\nuniform vec3 uOccPet;\nuniform float uOccR;\nuniform float uOccTMax;\nuniform float uOccOn;\n'
      + sh.fragmentShader.replace(/void main\(\)\s*\{/, `void main() {
      if (uOccOn > 0.5 && vOccWp.y > 0.22) {
        vec3 occD = uOccPet - uOccCam, occW = vOccWp - uOccCam;
        float occT = dot(occW, occD) / dot(occD, occD);
        if (occT > 0.0 && occT < uOccTMax) {
          float occR = length(occW - occD * occT);
          float occE = clamp((uOccR - occR) / 0.45, 0.0, 1.0) * smoothstep(uOccTMax, uOccTMax - 0.04, occT);
          float occH = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          if (occH < occE) discard;
        }
      }`);
  };
  mat.customProgramCacheKey = () => 'occ' + beforeKey;
  mat.needsUpdate = true;
}
export function occPatch(root, skip) {
  root.traverse(o => {
    if (!o.isMesh || o.isSprite) return;
    for (let p = o; p; p = p.parent) if (skip.includes(p)) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) occPatchMat(m);
  });
}


// Small canvas textures for floating effects. Falls back to plain colours without a DOM.
export function makeTextures() {
  const kinds = ['heart', 'star', 'bubble', 'z', 'note', 'crumb', 'sparkle', 'drop', 'puff', 'dust', 'spray', 'smoke'];
  const out = {};
  const hasDom = typeof document !== 'undefined' && document.createElement;
  for (const k of kinds) {
    if (!hasDom) { out[k] = null; continue; }
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d');
    if (!x) { out[k] = null; continue; }
    x.lineJoin = 'round';
    if (k === 'heart') {
      x.fillStyle = '#ff4f8a'; x.strokeStyle = '#fff'; x.lineWidth = 5;
      x.beginPath(); x.moveTo(32, 54); x.bezierCurveTo(4, 36, 6, 10, 22, 10); x.bezierCurveTo(28, 10, 31, 14, 32, 18);
      x.bezierCurveTo(33, 14, 36, 10, 42, 10); x.bezierCurveTo(58, 10, 60, 36, 32, 54); x.closePath(); x.stroke(); x.fill();
    } else if (k === 'star' || k === 'sparkle') {
      x.fillStyle = k === 'star' ? '#ffd23f' : '#ffffff'; x.strokeStyle = k === 'star' ? '#fff3b0' : '#bfe8ff'; x.lineWidth = 4;
      x.beginPath();
      const n = k === 'star' ? 5 : 4, r1 = 28, r2 = k === 'star' ? 12 : 7;
      for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? r2 : r1; x.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); }
      x.closePath(); x.stroke(); x.fill();
    } else if (k === 'bubble') {
      const g = x.createRadialGradient(24, 22, 2, 32, 32, 28); g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(0.35, 'rgba(200,240,255,0.25)'); g.addColorStop(1, 'rgba(150,220,255,0.55)');
      x.fillStyle = g; x.beginPath(); x.arc(32, 32, 27, 0, 7); x.fill();
      x.strokeStyle = 'rgba(255,255,255,0.9)'; x.lineWidth = 3; x.stroke();
    } else if (k === 'z') {
      x.font = 'bold 50px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.lineWidth = 8; x.strokeStyle = '#fff'; x.strokeText('Z', 32, 34); x.fillStyle = '#6b5bd8'; x.fillText('Z', 32, 34);
    } else if (k === 'note') {
      x.fillStyle = '#3d8bfd'; x.strokeStyle = '#fff'; x.lineWidth = 4;
      x.beginPath(); x.ellipse(24, 46, 11, 8, -0.4, 0, 7); x.stroke(); x.fill();
      x.fillRect(31, 10, 6, 38); x.beginPath(); x.moveTo(31, 10); x.quadraticCurveTo(52, 14, 50, 30); x.lineTo(37, 22); x.fill();
    } else if (k === 'crumb') {
      x.fillStyle = '#a8632e'; x.beginPath(); x.arc(32, 32, 16, 0, 7); x.fill();
    } else if (k === 'puff') {
      const g = x.createRadialGradient(32, 32, 2, 32, 32, 30); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.55, 'rgba(240,248,255,0.75)'); g.addColorStop(1, 'rgba(230,242,255,0)');
      x.fillStyle = g; x.beginPath(); x.arc(32, 32, 30, 0, 7); x.fill();
    } else if (k === 'smoke') {
      // a grey puff of a steam engine's smoke
      const g = x.createRadialGradient(30, 30, 2, 32, 32, 30); g.addColorStop(0, 'rgba(150,150,158,0.95)'); g.addColorStop(0.5, 'rgba(175,175,182,0.65)'); g.addColorStop(1, 'rgba(200,200,206,0)');
      x.fillStyle = g; x.beginPath(); x.arc(32, 32, 30, 0, 7); x.fill();
    } else if (k === 'dust') {
      // a soft cloud of dry earth kicked up by wheels
      const g = x.createRadialGradient(30, 30, 2, 32, 32, 30); g.addColorStop(0, 'rgba(206,176,128,0.95)'); g.addColorStop(0.45, 'rgba(190,158,112,0.6)'); g.addColorStop(1, 'rgba(180,150,108,0)');
      x.fillStyle = g; x.beginPath(); x.arc(32, 32, 30, 0, 7); x.fill();
    } else if (k === 'spray') {
      // white water thrown off a boat's bow
      const g = x.createRadialGradient(30, 28, 2, 32, 32, 30); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.5, 'rgba(225,245,255,0.8)'); g.addColorStop(1, 'rgba(200,235,255,0)');
      x.fillStyle = g; x.beginPath(); x.arc(32, 32, 30, 0, 7); x.fill();
    } else if (k === 'drop') {
      x.fillStyle = '#5ec8ff'; x.strokeStyle = '#fff'; x.lineWidth = 4;
      x.beginPath(); x.moveTo(32, 6); x.quadraticCurveTo(54, 36, 32, 56); x.quadraticCurveTo(10, 36, 32, 6); x.stroke(); x.fill();
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; out[k] = t;
  }
  return out;
}
export const FALLBACK = { heart: 0xff4f8a, star: 0xffd23f, sparkle: 0xffffff, bubble: 0xbfe8ff, z: 0x6b5bd8, note: 0x3d8bfd, crumb: 0xa8632e, drop: 0x5ec8ff, puff: 0xffffff, dust: 0xd8c3a0, spray: 0xeaf8ff, smoke: 0x9a9aa2 };

export function buildProps() {
  const { mk, S, Cy, T, G, B, Co } = kit(THREE);
  const bowl = G(null);
  mk(bowl, Cy(0.55, 0.4, 0.32, 32), 0x5d9bff, [0, 0.16, 0]);
  mk(bowl, T(0.54, 0.05), 0x8fbaff, [0, 0.32, 0], [Math.PI / 2, 0, 0]);
  const food = G(bowl);
  for (let i = 0; i < 14; i++) { const a = i * 2.4, r = 0.1 + (i % 4) * 0.1; mk(food, S(0.09, 8, 6), [0x8a4f24, 0xa8632e, 0x6f3e1c][i % 3], [Math.cos(a) * r, 0.36 + (i % 3) * 0.03, Math.sin(a) * r]); }
  bowl.userData.food = food;
  const ball = G(null);
  [0xff5a5f, 0xffffff, 0x3d8bfd, 0xffffff, 0xffd23f, 0xffffff].forEach((c, i) => mk(ball, new THREE.SphereGeometry(0.32, 20, 14, (i / 6) * Math.PI * 2, Math.PI / 3), c));
  const tub = G(null);
  mk(tub, Cy(1.25, 1.05, 0.5, 40), 0x8fd3ff, [0, 0.25, 0]);
  mk(tub, T(1.22, 0.08), 0xbfe8ff, [0, 0.5, 0], [Math.PI / 2, 0, 0]);
  const water = mk(tub, Cy(1.18, 1.18, 0.05, 40), new THREE.MeshStandardMaterial({ color: 0x6cc6f5, transparent: true, opacity: 0.7, roughness: 0.1 }), [0, 0.42, 0]);
  water.castShadow = false;
  const dumb = G(null);
  mk(dumb, Cy(0.06, 0.06, 1.3, 12), 0x9aa4b5, [0, 0, 0], [0, 0, Math.PI / 2]);
  [-1, 1].forEach(s => mk(dumb, Cy(0.26, 0.26, 0.18, 24), 0x3f5bd8, [s * 0.5, 0, 0], [0, 0, Math.PI / 2]));
  const egg = G(null);
  mk(egg, S(0.5, 28, 20), 0xfff6e8, [0, 0.62, 0], null, [0.85, 1.12, 0.85]);
  [[0.2, 0.8, 0.36, 0xff9fc2], [-0.25, 0.55, 0.36, 0x8fd3ff], [0.05, 0.42, 0.42, 0xffd23f], [-0.1, 0.95, 0.3, 0xb08cff]].forEach(p => mk(egg, S(0.09, 10, 8), p[3], [p[0], p[1], p[2]], null, [1, 1, 0.4]));
  mk(egg, Cy(0.55, 0.62, 0.12, 24), 0xf2cf6a, [0, 0.06, 0]);
  const aura = G(null);
  const auraMat = new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0.8, depthWrite: false });
  const r1 = mk(aura, T(1.25, 0.05), auraMat, [0, 0.08, 0], [Math.PI / 2, 0, 0]); r1.castShadow = false;
  const r2 = mk(aura, T(1.45, 0.025), auraMat, [0, 0.08, 0], [Math.PI / 2, 0, 0]); r2.castShadow = false;
  aura.userData.mat = auraMat;
  const halo = G(null);
  const haloMat = new THREE.MeshStandardMaterial({ color: 0xffd23f, emissive: 0xffb000, emissiveIntensity: 0.8, roughness: 0.3 });
  mk(halo, T(0.5, 0.06), haloMat, [0, 0, 0], [Math.PI / 2, 0, 0]).castShadow = false;
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; mk(halo, Co(0.08, 0.22, 4), haloMat, [Math.cos(a) * 0.5, 0.12, Math.sin(a) * 0.5]).castShadow = false; }
  return { bowl, ball, tub, dumb, egg, aura, halo };
}
