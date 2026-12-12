// Live 3D stage: the garden, the active pet, its animations and effects.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildWorld, buildPet, kit, PETS, POND, DOCK, FARM_PLOTS, RIDES, SOUTH_RIDES, POOL, TOWER, STAIR, inPool, fishMesh, LOUNGERS, BUMPER, inBumper } from './world.js';
import { trackAt } from './track.js';
import { SLIDE_START } from './layouts.js';
import { PET_MODELS, PROP_MODELS } from './models.js';
import { rigModel, poseRig } from './rig.js';
import { Crowd } from './npcs.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const PET_POS = new THREE.Vector3(0, 0.14, 0.2);
// The bumper car model's front, as a turn from +z.
const Bumper = { FWD: 0 };
// The pet, its props and its effects are built in "pet units" (the pet is about 3.2 tall).
// PET_SCALE turns that into world size: a door is about 2 tall, so the pet stands about 1.15 tall.
export const PET_SCALE = 0.36;
// How far the camera sits, relative to the first layout, now that the pet is smaller.
const CAM_K = { wide: 0.56, tall: 0.48 };

// Merge the many small static meshes into one mesh per material, so phones draw it quickly.
function mergeStatic(scene, skip) {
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

// See-through hole: anything between the camera and the pet (trees, roofs, walls) is cut away
// in a soft dithered tube around the line of sight, so the pet never disappears behind it.
// Shadows keep their own depth material, so they stay whole.
const OCC = { uOccCam: { value: new THREE.Vector3() }, uOccPet: { value: new THREE.Vector3() }, uOccR: { value: 1.25 }, uOccTMax: { value: 0 }, uOccOn: { value: 0 } };
function occPatchMat(mat) {
  if (!mat || mat.userData.occ || !(mat.isMeshStandardMaterial || mat.isMeshLambertMaterial || mat.isMeshPhongMaterial || mat.isMeshBasicMaterial || mat.isMeshToonMaterial)) return;
  mat.userData.occ = true;
  mat.onBeforeCompile = sh => {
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
  mat.customProgramCacheKey = () => 'occ';
  mat.needsUpdate = true;
}
function occPatch(root, skip) {
  root.traverse(o => {
    if (!o.isMesh || o.isSprite) return;
    for (let p = o; p; p = p.parent) if (skip.includes(p)) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) occPatchMat(m);
  });
}

// Small canvas textures for floating effects. Falls back to plain colours without a DOM.
function makeTextures() {
  const kinds = ['heart', 'star', 'bubble', 'z', 'note', 'crumb', 'sparkle', 'drop'];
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
    } else if (k === 'drop') {
      x.fillStyle = '#5ec8ff'; x.strokeStyle = '#fff'; x.lineWidth = 4;
      x.beginPath(); x.moveTo(32, 6); x.quadraticCurveTo(54, 36, 32, 56); x.quadraticCurveTo(10, 36, 32, 6); x.stroke(); x.fill();
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; out[k] = t;
  }
  return out;
}
const FALLBACK = { heart: 0xff4f8a, star: 0xffd23f, sparkle: 0xffffff, bubble: 0xbfe8ff, z: 0x6b5bd8, note: 0x3d8bfd, crumb: 0xa8632e, drop: 0x5ec8ff };

function buildProps() {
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

// Live farm plots: soil, a lock for unopened plots, crops that grow with the save.
const CROP_MATS = {};
function cropMat(c) { return CROP_MATS[c] || (CROP_MATS[c] = new THREE.MeshStandardMaterial({ color: c, roughness: 0.75 })); }
function cropModel(kind) {
  const { mk, S, Co, Cy, G } = kit(THREE);
  const g = G(null);
  for (let i = 0; i < 6; i++) {
    const px = -0.7 + (i % 3) * 0.7, pz = -0.4 + Math.floor(i / 3) * 0.8;
    if (kind === 'carrot') { mk(g, S(0.13, 8, 6), cropMat(0xff8a2a), [px, 0.27, pz], null, [1, 0.7, 1]); mk(g, Co(0.12, 0.42, 5), cropMat(0x4caf50), [px, 0.52, pz]); }
    else if (kind === 'berry') { mk(g, S(0.24, 10, 8), cropMat(0x3f9e4a), [px, 0.38, pz]); [[0.12, 0.45, 0.14], [-0.13, 0.5, 0.1], [0.02, 0.62, -0.05], [0.15, 0.36, -0.12]].forEach(b => mk(g, S(0.06, 8, 6), cropMat(0xd83a5c), [px + b[0], b[1], pz + b[2]])); }
    else if (kind === 'pumpkin') { mk(g, S(0.28, 12, 8), cropMat(0xf28c28), [px, 0.4, pz], null, [1, 0.75, 1]); mk(g, Cy(0.03, 0.04, 0.15, 5), cropMat(0x6a4a2c), [px, 0.65, pz]); }
    else mk(g, Co(0.07, 0.24, 5), cropMat(0x6fcf5a), [px, 0.32, pz]);
  }
  return g;
}
function buildPlots(scene) {
  const { mk, B, Cy, T, G } = kit(THREE);
  const hitMat = new THREE.MeshBasicMaterial();
  return FARM_PLOTS.map((p, i) => {
    const g = G(scene, [p.x, 0, p.z]);
    const soil = mk(g, B(2.1, 0.22, 1.7), i % 2 ? 0x7a4b2a : 0x8f5a33, [0, 0.11, 0]);
    soil.material = soil.material.clone();
    const lock = G(g, [0, 0, 0]);
    mk(lock, Cy(0.05, 0.06, 0.9, 6), 0x7a5233, [0, 0.45, 0.55]);
    mk(lock, B(0.8, 0.42, 0.06), 0xe8c27a, [0, 0.82, 0.55]);
    mk(lock, B(0.26, 0.22, 0.1), 0xffc93d, [0, 0.8, 0.6]); mk(lock, T(0.08, 0.025, Math.PI), 0xb8bec9, [0, 0.92, 0.6]);
    for (let k = 0; k < 7; k++) mk(lock, new THREE.ConeGeometry(0.06, 0.3, 4), 0x6fbf4f, [-0.8 + k * 0.27, 0.36, -0.3 + (k % 2) * 0.35]);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.0, 1.8), hitMat);
    hit.position.set(0, 0.5, 0); hit.visible = false; hit.userData.plot = i; g.add(hit);
    return { g, soil, lock, hit, crop: null, sig: '', p };
  });
}

export class Stage {
  // renderer: a THREE.WebGLRenderer the caller made. opts.low trims detail for weaker devices.
  constructor(renderer, opts = {}) {
    this.r = renderer;
    this.low = !!opts.low;
    const w = buildWorld(THREE, { low: this.low });
    this.scene = w.scene; this.camera = w.camera; this.ww = w.ww;
    this.sun = w.sun; this.scene.add(this.sun.target);
    this.block = w.block; this.bounds = w.bounds;
    this.park = w.park;
    this.south = w.park.south;
    this.drawGroups = mergeStatic(this.scene, [this.ww, w.fall, w.park.carousel, w.park.wheel, w.park.trampMat, ...w.park.south.cars, ...Object.values(w.flora)]);
    // built-in trees and mushrooms stay (merged) until their Meshy model is ready, and if it fails
    this.flora = w.flora; this.spots = w.spots;
    for (const k in w.flora) this.drawGroups += mergeStatic(w.flora[k], []);
    this.propsReady = Promise.all(Object.keys(PROP_MODELS).filter(k => PROP_MODELS[k].data && w.spots[k] && w.spots[k].length).map(k => this.loadProp(k, PROP_MODELS[k])));
    this.rideState = null;
    this.tex = makeTextures();
    this.props = buildProps();
    this.pen = new THREE.Group(); this.pen.position.copy(PET_POS); this.pen.scale.setScalar(PET_SCALE); this.scene.add(this.pen);
    for (const k of ['bowl', 'ball', 'tub', 'dumb']) { this.props[k].visible = false; this.pen.add(this.props[k]); }
    // the egg stays at home on the plaza
    this.props.egg.visible = false; this.scene.add(this.props.egg);
    this.props.egg.position.set(PET_POS.x + 2.7 * PET_SCALE, PET_POS.y, PET_POS.z + 1.0 * PET_SCALE); this.props.egg.scale.setScalar(PET_SCALE);
    // walking: a tap target or held arrow keys
    this.walk = { target: null, path: [], arrive: null, fail: null, arriveFace: 0, keys: new Set(), speed: 2.6, moving: false, face: 0, idle: 9, stuck: 0 };
    this.camPiv = PET_POS.clone();
    // free camera: tilt (radians above the ground), distance (times the normal distance) and the whole-map view
    this.pitch = null; this.pitchTarget = null; this.dist = 1; this.distTarget = 1; this.overview = false; this.shadowK = 1;
    this.marker = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.04, 8, 32), new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, depthWrite: false }));
    this.marker.rotation.x = -Math.PI / 2; this.marker.visible = false; this.scene.add(this.marker);
    this.ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.petRoot = new THREE.Group(); this.pen.add(this.petRoot);
    this.petRoot.add(this.props.aura);
    this.particles = [];
    this.fx = null; this.mood = 'ok'; this.sleeping = false;
    this.yaw = 0; this.yawTarget = 0; this.layout = 'wide';
    this.nextBlink = 2; this.blinkT = -1;
    this.mixer = null; this.loader = null;
    this.raycaster = new THREE.Raycaster();
    this.plots = buildPlots(this.scene);
    this.flyers = [];
    this.fishing = null;
    this.t = 0;
    this.occSkip = [this.pen, this.marker, this.props.egg];
    occPatch(this.scene, this.occSkip);
    this.buildPondFish();
    this.wakes = [];
    // other pets run by the computer, who play around the map like players do
    this.crowd = opts.crowd === false ? null : new Crowd(this, this.low ? 6 : 10);
  }

  // ---------- fish in the pond: flat shapes just under the surface, seen through the water ----------
  buildPondFish() {
    this.pondFish = [];
    const cols = [[0xff8a1c, 0xffd23f], [0xff4d2e, 0xffffff], [0xffb000, 0xfff1a0], [0x2b2b33, 0xff7a3d], [0xffffff, 0xff3b2e]];
    for (let i = 0; i < 11; i++) {
      const c = cols[i % cols.length], o = fishMesh(THREE, c[0], c[1], 0.22 + (i % 3) * 0.05), g = new THREE.Group();
      o.scale.y *= 0.3; o.traverse(m => { if (m.isMesh) { m.castShadow = false; m.receiveShadow = false; } }); g.add(o);
      this.scene.add(g);
      const F = { g, o, h: Math.random() * 6.28, v: 0.35 + Math.random() * 0.3, turn: 0, ph: Math.random() * 6, hide: 0 };
      this.placeFish(F); this.pondFish.push(F);
    }
  }
  placeFish(F) { const a = Math.random() * 6.28, d = 0.2 + Math.sqrt(Math.random()) * 0.55; F.g.position.set(POND.x - 0.6 + Math.cos(a) * POND.rx * d, 0.068, POND.z + Math.sin(a) * POND.rz * d); F.h = Math.random() * 6.28; }
  stepPondFish(dt) {
    const fs = this.fishing, boat = this.boatSpot();
    if (fs && !fs.fish && (fs.phase === 'wait' || fs.phase === 'bite')) {
      // the nearest fish comes to look at the float
      let bd = 1e9; for (const F of this.pondFish) { if (F.hide > 0) continue; const d = F.g.position.distanceTo(fs.spot); if (d < bd) { bd = d; fs.fish = F; } }
    }
    for (const F of this.pondFish) {
      if (F.hide > 0) { F.hide -= dt; F.g.visible = false; if (F.hide > 0) continue; this.placeFish(F); F.g.visible = true; }
      const p = F.g.position; let want = null, v = F.v;
      F.turn += (Math.random() - 0.5) * dt * 2.5; F.turn = THREE.MathUtils.clamp(F.turn, -0.9, 0.9);
      const toward = (x, z) => Math.atan2(x - p.x, z - p.z);
      const e = ((p.x - POND.x) / (POND.rx * 0.8)) ** 2 + ((p.z - POND.z) / (POND.rz * 0.8)) ** 2;
      const d = this.dockLocal(p.x, p.z), nearDock = d.lx > -DOCK.len - 0.7 && d.lx < 1.5 && Math.abs(d.lz) < DOCK.w / 2 + 0.5;
      if (fs && fs.fish === F && fs.phase !== 'cast') {
        const dd = Math.hypot(fs.spot.x - p.x, fs.spot.z - p.z);
        if (fs.phase === 'bite' || fs.phase === 'reel') { want = toward(fs.spot.x, fs.spot.z); v = dd > 0.25 ? 0.6 : 0.02; }
        else if (dd > 0.7) want = toward(fs.spot.x, fs.spot.z);
        else { want = toward(fs.spot.x, fs.spot.z) + 1.35; v = 0.22; }
      } else if (e > 1 || nearDock) want = toward(POND.x - 0.6, POND.z);
      else if (boat && Math.hypot(boat.x - p.x, boat.z - p.z) < 1.3) want = toward(boat.x, boat.z) + Math.PI;
      if (want != null) { const a = Math.atan2(Math.sin(want - F.h), Math.cos(want - F.h)); F.h += THREE.MathUtils.clamp(a, -dt * 2.4, dt * 2.4); }
      else F.h += F.turn * dt;
      p.x += Math.sin(F.h) * v * dt; p.z += Math.cos(F.h) * v * dt;
      F.ph += dt * (4 + v * 10);
      F.g.rotation.y = F.h - Math.PI / 2 + Math.sin(F.ph) * 0.18;
    }
  }

  // ---------- farm ----------
  // list[i] = { status: locked|empty|growing|ready, crop, progress }
  setFarm(list) {
    this.plots.forEach((pl, i) => {
      const st = list[i] || { status: 'locked' };
      const sig = st.status + ':' + (st.crop || '');
      if (sig !== pl.sig) {
        pl.sig = sig;
        if (pl.crop) { pl.g.remove(pl.crop); pl.crop = null; }
        pl.lock.visible = st.status === 'locked';
        pl.soil.material.color.set(st.status === 'locked' ? 0x9a7a52 : i % 2 ? 0x7a4b2a : 0x8f5a33);
        if (st.status === 'growing' || st.status === 'ready') { pl.crop = cropModel(st.crop); pl.g.add(pl.crop); }
        else if (st.status === 'empty') { pl.crop = cropModel('sprout'); pl.crop.visible = false; pl.g.add(pl.crop); }
      }
      pl.status = st.status; pl.cropKind = st.crop;
      if (pl.crop && st.status === 'growing') pl.crop.scale.setScalar(0.3 + 0.6 * (st.progress || 0));
      if (pl.crop && st.status === 'ready') pl.crop.scale.setScalar(1);
    });
  }
  // Which plot, or the pond, is under the screen point. null when neither.
  pickSpot(nx, ny) {
    this.raycaster.setFromCamera(new THREE.Vector2(nx, ny), this.camera);
    const hits = this.raycaster.intersectObjects(this.plots.map(p => p.hit), false);
    if (hits.length) return { type: 'plot', i: hits[0].object.userData.plot };
    if (this.raycaster.intersectObjects(this.south.cars, true).length) return { type: 'ride', id: 'coaster' };
    const rh = this.raycaster.intersectObjects([this.park.carousel, this.park.wheel], true);
    if (rh.length && rh[0].distance < 60) { for (let o = rh[0].object; o; o = o.parent) { if (o === this.park.carousel) return { type: 'ride', id: 'carousel' }; if (o === this.park.wheel) return { type: 'ride', id: 'wheel' }; } }
    const hit = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(this.ground, hit)) { const rid = this.rideAt(hit.x, hit.z); if (rid) return { type: 'ride', id: rid }; }
    if (this.raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.1), hit) && this.inPond(hit.x, hit.z, 0) && !this.onDock(hit.x, hit.z)) return { type: 'pond' };
    return null;
  }
  // Which ride a ground point is on, or null.
  rideAt(x, z) {
    for (const [id, r] of Object.entries(RIDES)) if (Math.hypot(x - r.x, z - r.z) < r.r + 0.2) return id;
    for (const [id, r] of Object.entries(SOUTH_RIDES)) if (r.r && Math.hypot(x - r.x, z - r.z) < r.r) return id;
    if (inPool(x, z, -0.6)) return 'pool';
    if (inBumper(x, z, 0.1)) return 'bumper';
    const b = this.boatSpot(); if (b && Math.hypot(b.x - x, b.z - z) < 1.15) return 'boat';
    const li = LOUNGERS.findIndex(l => Math.hypot(l.x - x, l.z - z) < 0.95);
    if (li >= 0) { this.loungerPick = li; return 'lounger'; }
    return null;
  }
  // Move one placed scenery piece (its Meshy copy and its built-in shape) to x, z, turned ry.
  moveSpot(kind, i, x, z, ry) {
    const sp = this.spots[kind] && this.spots[kind][i]; if (!sp) return;
    sp.x = x; sp.z = z; sp.ry = ry;
    if (sp.g) { sp.g.position.x = x; sp.g.position.z = z; sp.g.rotation.y = ry; }
    const out = this.propModels && this.propModels[kind]; if (!out) return;
    const m = this._mv || (this._mv = new THREE.Matrix4()), q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry);
    m.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(sp.k, sp.k, sp.k)).multiply(out.userData.norm);
    for (const inst of out.children) { const n = inst.userData.idx.indexOf(i); if (n < 0) continue; inst.setMatrixAt(n, m.clone().multiply(inst.userData.node)); inst.instanceMatrix.needsUpdate = true; inst.computeBoundingSphere(); }
  }
  // A walking route to (x, z) that goes through the park gate and along the southern paths
  // instead of straight through hedges and rides. Returns the waypoints, ending at (x, z).
  route(x, z, from) {
    const V = (a, b) => new THREE.Vector3(a, 0, b), p = from || this.pen.position;
    // the deck behind the pool (where the loungers are) is reached round the pool's east end
    const behind = (px, pz) => pz > 55.3 && px > 8.5 && px < 23.4;
    if (behind(p.x, p.z) !== behind(x, z)) {
      const ring = [V(23.0, 52), V(22.2, 58.7)];
      if (behind(p.x, p.z)) { const out = [V(p.x, 58.7), ring[1], ring[0]]; return out.concat(this.route(x, z, ring[0])); }
      const pts = this.route(23.0, 47.9, p); pts.push(...ring, V(x, 58.7), V(x, z)); return pts;
    }
    const zone = (px, pz) => pz >= 46 ? 'S' : (pz >= 29.5 && Math.abs(px) < 14.5) ? 'P' : 'N';
    const G1 = V(0, 28.5), G2 = V(0, 32), P1 = V(2.6, 34.6), P2 = V(2.5, 39.3);
    const SP = [V(-19.6, 46.5), V(-8, 46.4), V(2.5, 46.8), V(15, 46.6), V(22, 46.6), V(23.6, 47.6), V(24.9, 58), V(25, 65)];
    const near = (px, pz) => { let b = 0, bd = 1e9; SP.forEach((q, i) => { const d = Math.hypot(q.x - px, q.z - pz); if (d < bd) { bd = d; b = i; } }); return b; };
    const spine = (a, b) => { const o = []; if (a <= b) for (let i = a; i <= b; i++) o.push(SP[i]); else for (let i = a; i >= b; i--) o.push(SP[i]); return o; };
    const zs = zone(p.x, p.z), zd = zone(x, z), pts = [];
    if (zs === 'N' && zd !== 'N') pts.push(G1, G2);
    if (zs === 'P' && zd === 'N') pts.push(G2, G1);
    if (zs !== 'S' && zd === 'S') { if (zs === 'N' || p.z < 36) pts.push(P1); pts.push(P2); pts.push(...spine(2, near(x, z))); }
    if (zs === 'S' && zd === 'S') { const a = near(p.x, p.z), b = near(x, z); if (a !== b) pts.push(...spine(a, b)); }
    if (zs === 'S' && zd !== 'S') { pts.push(...spine(near(p.x, p.z), 2), P2); if (zd === 'N' || z < 36) pts.push(P1); if (zd === 'N') pts.push(G2, G1); }
    // skip a first waypoint the pet has already passed
    while (pts.length > 1 && pts[0].distanceTo(p) < 1.2) pts.shift();
    pts.push(V(x, z));
    return pts;
  }
  walkRoute(x, z, marker = true) {
    const pts = this.route(x, z);
    this.goTo(pts, 0, null, null);
    if (!marker) this.marker.visible = false;
  }
  get riding() { return !!this.rideState; }
  nearSouth() { return this.pen.position.z > 47; }
  nearPark() { const p = this.pen.position; return p.z > 29 && Math.abs(p.x) < 15; }
  // Walk to the ride's waiting spot. From the north the pet goes through the gate first.
  goRide(id, arrive, fail) {
    if (id === 'lounger') {
      // round the east end of the pool and along the back of the deck, then up beside the lounger
      const l = LOUNGERS[this.loungerPick || 0], V = (a, b) => new THREE.Vector3(a, 0, b), p = this.pen.position;
      const sx = l.x - 0.95, behind = p.z > 55.3 && p.x > 8.5 && p.x < 23.4;
      const pts = behind ? [V(p.x, 58.7), V(sx, 58.7), V(sx, l.z)] : this.route(sx, l.z);
      this.goTo(pts, Math.PI / 2, arrive, fail); return;
    }
    if (id === 'bumper') { const pts = this.route(BUMPER.stand.x, BUMPER.stand.z); this.goTo(pts, 0, arrive, fail); return; }
    if (id === 'boat') { const b = this.boatSpot(); if (!b) { fail && fail(); return; } const s = this.shoreOf(b.x, b.z); this.goTo(this.pondWalk(s.x, s.z), Math.atan2(b.x - s.x, b.z - s.z), arrive, fail); return; }
    const r = RIDES[id] || SOUTH_RIDES[id];
    const pts = this.route(r.stand.x, r.stand.z);
    this.goTo(pts, Math.atan2(r.x - r.stand.x, r.z - r.stand.z), arrive, fail);
  }
  goPark(arrive, fail) { this.goTo(this.route(0, 32.6), 0, arrive, fail); }
  // Get on a ride: hop on, ride for a while, hop off, then call done.
  startRide(id, done) {
    const P = this.park; if (!P || this.rideState) return false;
    if (SOUTH_RIDES[id]) return this.startSouth(id, done);
    if (id === 'trampoline' && this.crowd) this.crowd.yieldRide('trampoline');
    if (id === 'lounger') return this.startLounger(done);
    if (id === 'bumper') return this.startBumper(done);
    if (id === 'boat') return this.startBoat(done);
    this.cancelGo(); this.walk.keys.clear(); this.marker.visible = false;
    const st = { id, t: 0, phase: 'on', done, from: this.pen.position.clone(), turned: 0, bounces: 0 };
    if (id === 'carousel') {
      // the horse closest to the pet
      let best = 0, bd = 1e9; const v = new THREE.Vector3();
      P.horses.forEach((h, k) => { if (this.crowd && this.crowd.seatTaken(h)) return; h.getWorldPosition(v); const d = v.distanceTo(this.pen.position); if (d < bd) { bd = d; best = k; } });
      st.seat = P.horses[best]; st.dur = 8; st.k = 0.72;
    } else if (id === 'wheel') {
      let best = 0, by = 1e9; const v = new THREE.Vector3();
      P.cabins.forEach((c, k) => { if (this.crowd && this.crowd.seatTaken(c)) return; c.getWorldPosition(v); if (v.y < by) { by = v.y; best = k; } });
      st.seat = P.cabins[best]; st.k = 0.7;
    } else { st.k = 1; st.dur = 5.6; }
    // step the camera back so the whole ride shows, and put it back afterwards
    if (!this.overview) this.facePark();
    st.dist0 = this.distTarget; if (!this.overview) this.distTarget = Math.max(this.distTarget, id === 'wheel' ? 2.6 : 2.0);
    this.rideState = st;
    return true;
  }
  seatPos(st, out) {
    if (st.id === 'carousel') return st.seat.localToWorld(out.set(-0.05, 0.24, 0));
    if (st.id === 'wheel') return st.seat.localToWorld(out.set(0, -0.97, 0));
    const r = RIDES.trampoline; return out.set(r.x, 0.56, r.z);
  }
  stepRide(dt) {
    if (this.rideState.south) { this.stepSouth(dt); return; }
    if (this.rideState.id === 'lounger') { this.stepLounger(dt); return; }
    if (this.rideState.id === 'bumper') { this.stepBumper(dt); return; }
    if (this.rideState.id === 'boat') { this.stepBoat(dt); return; }
    const st = this.rideState, P = this.park, pen = this.pen.position, v = new THREE.Vector3();
    st.t += dt;
    const hop = 0.7, base = PET_SCALE;
    if (st.phase === 'on') {
      const k = Math.min(1, st.t / hop); this.seatPos(st, v);
      pen.lerpVectors(st.from, v, k); pen.y += Math.sin(k * Math.PI) * 1.2;
      this.pen.scale.setScalar(base * (1 + (st.k - 1) * k));
      this.petRoot.rotation.y = Math.atan2(v.x - st.from.x, v.z - st.from.z) - this.pen.rotation.y;
      if (k >= 1) { st.phase = 'ride'; st.t = 0; st.w0 = P.wheel.rotation.z; }
      return;
    }
    if (st.phase === 'ride') {
      let end = false;
      if (st.id === 'carousel') {
        this.seatPos(st, v); pen.copy(v);
        // face along the way the platform turns
        const c = RIDES.carousel; this.petRoot.rotation.y = Math.atan2(-(v.z - c.z), v.x - c.x) + Math.PI - this.pen.rotation.y;
        end = st.t > st.dur;
        if (Math.random() < dt * 1.5) this.spawn('note', v.clone().add(new THREE.Vector3(0, 1.2, 0)), new THREE.Vector3(0, 0.7, 0), 1.2, 0.26);
      } else if (st.id === 'wheel') {
        this.seatPos(st, v); pen.copy(v);
        this.petRoot.rotation.y = Math.PI - this.pen.rotation.y;
        end = Math.abs(P.wheel.rotation.z - st.w0) >= Math.PI * 2;
        if (Math.random() < dt * 0.8) this.spawn('heart', v.clone().add(new THREE.Vector3(0, 1.2, 0)), new THREE.Vector3(0, 0.6, 0), 1.3, 0.28);
      } else {
        // five bounces, each a little higher
        const per = st.dur / 5, i = Math.min(4, Math.floor(st.t / per)), f = (st.t % per) / per;
        this.seatPos(st, v); pen.copy(v); pen.y += Math.sin(f * Math.PI) * (1.4 + i * 0.25);
        P.trampMat.position.y = 0.52 - Math.max(0, 0.12 - Math.sin(f * Math.PI) * 0.6);
        this.petRoot.rotation.y = -this.pen.rotation.y + st.t * 1.1;
        if (i > st.bounces) { st.bounces = i; this.burst('star', 3, 2); }
        end = st.t >= st.dur;
      }
      if (end) { st.phase = 'off'; st.t = 0; st.at = pen.clone(); if (P.trampMat) P.trampMat.position.y = 0.52; }
      return;
    }
    const k = Math.min(1, st.t / hop);
    pen.lerpVectors(st.at, st.from, k); pen.y += Math.sin(k * Math.PI) * 1.2;
    this.pen.scale.setScalar(base * (st.k + (1 - st.k) * k));
    if (k >= 1) {
      pen.copy(st.from); this.pen.scale.setScalar(base); this.rideState = null;
      if (!this.overview && st.dist0 != null) this.distTarget = st.dist0;
      this.walk.face = Math.atan2(st.from.x - st.at.x, st.from.z - st.at.z); this.walk.idle = -3;
      this.burst('heart', 4, 3);
      if (st.done) st.done();
    }
  }
  // ---------- the south rides: roller coaster, water slide, pool ----------
  startSouth(id, done) {
    const S = this.south, pen = this.pen.position;
    this.cancelGo(); this.walk.keys.clear(); this.marker.visible = false;
    const st = { id, south: true, t: 0, phase: 'on', done, from: pen.clone(), q0: this.pen.quaternion.clone(), k: 1, fast: true };
    if (id === 'coaster') { S.placeTrain(S.parkD); st.d = S.parkD; st.v = 0; st.end = S.parkD + S.coaster.len; st.k = 0.62; }
    else if (id === 'slide') { st.phase = 'climb'; st.k = 0.75; this.yawTarget = this.yaw + Math.atan2(Math.sin(Math.PI - this.yaw), Math.cos(Math.PI - this.yaw)); }
    else { st.wp = [new THREE.Vector3(15, -0.22, 49.2)]; st.target = null; }
    // a close chase camera, a little above, so the pet shows among the rails
    st.dist0 = this.distTarget; st.pitch0 = this.pitchTarget;
    if (!this.overview) { this.distTarget = id === 'coaster' ? 1.05 : id === 'slide' ? 1.9 : 1.5; this.pitchTarget = id === 'pool' ? 0.6 : 0.55; }
    this.rideState = st;
    return true;
  }
  // Swimming freely in the pool (after hopping in), steered by the player.
  get swimming() { const s = this.rideState; return !!s && s.id === 'pool' && s.phase === 'free'; }
  get driving() { const s = this.rideState; return !!s && s.id === 'bumper' && s.phase === 'free'; }
  // swimming or driving a bumper car: the player steers, and a tap outside gets the pet out
  get rowing() { const s = this.rideState; return !!s && s.id === 'boat' && s.phase === 'free'; }
  get steering() { return this.swimming || this.driving || this.rowing; }
  steerTap(nx, ny) {
    if (this.swimming) return this.swimTap(nx, ny);
    if (!this.driving && !this.rowing) return null;
    this.raycaster.setFromCamera(new THREE.Vector2(nx, ny), this.camera);
    const hit = new THREE.Vector3(); if (!this.raycaster.ray.intersectPlane(this.ground, hit)) return null;
    return this.rowing ? this.rowToPoint(hit.x, hit.z) : this.driveToPoint(hit.x, hit.z);
  }
  steerToPoint(x, z) { return this.swimming ? this.swimToPoint(x, z) : this.driving ? this.driveToPoint(x, z) : this.rowing ? this.rowToPoint(x, z) : null; }

  // ---------- pool lounger: hop on, lie back in the sun for a while, hop off ----------
  startLounger(done) {
    this.cancelGo(); this.walk.keys.clear(); this.marker.visible = false;
    const l = LOUNGERS[this.loungerPick || 0], pen = this.pen.position;
    const st = { id: 'lounger', t: 0, phase: 'on', done, from: pen.clone(), dur: 9, l, seat: new THREE.Vector3(l.x, 0.3, l.z + Math.cos(l.ry) * 0.1), face0: this.pen.rotation.y + this.petRoot.rotation.y };
    st.dist0 = this.distTarget; st.pitch0 = this.pitchTarget;
    if (!this.overview) { this.distTarget = Math.max(this.distTarget, 1.3); this.pitchTarget = 0.7; }
    this.rideState = st;
    return true;
  }
  stepLounger(dt) {
    const st = this.rideState, pen = this.pen.position, hop = 0.7;
    st.t += dt;
    const turn = a => { const d = Math.atan2(Math.sin(a - this.pen.rotation.y), Math.cos(a - this.pen.rotation.y)); this.petRoot.rotation.y = d; };
    if (st.phase === 'on') {
      const k = Math.min(1, st.t / hop);
      pen.lerpVectors(st.from, st.seat, k); pen.y += Math.sin(k * Math.PI) * 0.8;
      turn(st.face0 + Math.atan2(Math.sin(st.l.ry - st.face0), Math.cos(st.l.ry - st.face0)) * k);
      if (k >= 1) { st.phase = 'ride'; st.t = 0; }
      return;
    }
    if (st.phase === 'ride') {
      pen.copy(st.seat); turn(st.l.ry);
      if (Math.random() < dt * 0.9) this.spawn(Math.random() < 0.5 ? 'note' : 'sparkle', pen.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.6, 0.7, (Math.random() - 0.5) * 0.6)), new THREE.Vector3(0, 0.5, 0), 1.3, 0.22);
      if (st.t >= st.dur) { st.phase = 'off'; st.t = 0; st.at = pen.clone(); }
      return;
    }
    const k = Math.min(1, st.t / hop);
    pen.lerpVectors(st.at, st.from, k); pen.y += Math.sin(k * Math.PI) * 0.8;
    if (k >= 1) {
      pen.copy(st.from); this.rideState = null;
      if (!this.overview && st.dist0 != null) { this.distTarget = st.dist0; this.pitchTarget = st.pitch0; }
      this.walk.face = this.pen.rotation.y + this.petRoot.rotation.y; this.walk.idle = -3;
      this.burst('heart', 4, 3);
      if (st.done) st.done();
    }
  }

  // ---------- bumper cars: the player drives one, the other two wander and bump ----------
  // CAR_FWD: the bumper car model's front, as a turn from +z
  startBumper(done) {
    this.cancelGo(); this.walk.keys.clear(); this.marker.visible = false;
    const pen = this.pen.position, list = this.spots.bumper || [];
    const cars = list.map((sp, i) => ({ i, x: sp.x, z: sp.z, h: sp.ry - Bumper.FWD, v: 0, turn: 0, bump: 0 }));
    if (!cars.length) return false;
    // the car nearest the gate is the pet's
    let mine = 0, bd = 1e9; cars.forEach((c, k) => { const d = Math.hypot(c.x - BUMPER.gate.x, c.z - BUMPER.gate.z); if (d < bd) { bd = d; mine = k; } });
    const st = { id: 'bumper', t: 0, phase: 'on', done, from: pen.clone(), cars, mine, k: 0.85, target: null, leave: null };
    st.dist0 = this.distTarget; st.pitch0 = this.pitchTarget;
    if (!this.overview) { this.distTarget = Math.max(this.distTarget, 1.7); this.pitchTarget = 0.75; }
    this.rideState = st;
    return true;
  }
  driveToPoint(x, z) {
    const st = this.rideState; if (!this.driving) return null;
    if (inBumper(x, z, 0.2)) { st.target = new THREE.Vector3(x, 0, z); st.leave = null; this.marker.position.set(x, 0.1, z); this.marker.visible = true; this.marker.userData.t = 0; return 'drive'; }
    st.leave = { x, z, walk: Math.hypot(x - BUMPER.stand.x, z - BUMPER.stand.z) > 0.8 };
    st.target = new THREE.Vector3(BUMPER.gate.x, 0, BUMPER.gate.z + 0.35);
    this.marker.position.set(x, 0.08, z); this.marker.visible = st.leave.walk; this.marker.userData.t = 0;
    return 'leave';
  }
  leaveBumper(x, z, walk) { if (!this.driving) return false; this.driveToPoint(x, z); this.rideState.leave.walk = walk; if (!walk) this.marker.visible = false; return true; }
  // the seats are at the back of the car, behind the wheel
  seatOf(c, out) { return out.set(c.x - Math.sin(c.h) * 0.32, 0.24, c.z - Math.cos(c.h) * 0.32); }
  stepBumper(dt) {
    const st = this.rideState, pen = this.pen.position, base = PET_SCALE, hop = 0.7, A = BUMPER, me = st.cars[st.mine], v = new THREE.Vector3();
    st.t += dt;
    const face = a => { this.petRoot.rotation.y = Math.atan2(Math.sin(a - this.pen.rotation.y), Math.cos(a - this.pen.rotation.y)); };
    const moveCars = () => {
      const R = 0.58, lx = A.hw - R, lz = A.hd - R;
      for (const c of st.cars) {
        if (c !== me) {
          // the other cars wander: a slow turn that changes now and then
          c.turn += (Math.random() - 0.5) * dt * 3; c.turn = THREE.MathUtils.clamp(c.turn, -1.2, 1.2);
          c.h += c.turn * dt; c.v += (1.5 - c.v) * Math.min(1, dt * 1.5);
        }
        c.x += Math.sin(c.h) * c.v * dt; c.z += Math.cos(c.h) * c.v * dt;
        // the rubber walls turn a car back in
        if (Math.abs(c.x - A.x) > lx) { c.x = A.x + Math.sign(c.x - A.x) * lx; c.h = -c.h; c.v *= 0.6; c.bump = 0.25; }
        if (Math.abs(c.z - A.z) > lz) { c.z = A.z + Math.sign(c.z - A.z) * lz; c.h = Math.PI - c.h; c.v *= 0.6; c.bump = 0.25; }
      }
      for (let a = 0; a < st.cars.length; a++) for (let b = a + 1; b < st.cars.length; b++) {
        const p = st.cars[a], q = st.cars[b], dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz);
        if (d > 2 * R || d < 1e-4) continue;
        const nx = dx / d, nz = dz / d, push = (2 * R - d) / 2;
        p.x -= nx * push; p.z -= nz * push; q.x += nx * push; q.z += nz * push;
        if (p.bump <= 0 && q.bump <= 0) {
          // bump: both bounce away and slow down, with stars where they touched
          for (const [c, s] of [[p, -1], [q, 1]]) { c.h = Math.atan2(nx * s, nz * s) + (Math.random() - 0.5) * 0.6; c.v = Math.max(1.2, c.v * 0.8); c.bump = 0.45; }
          if (p === me || q === me) { me.v = 1.4; this.burst('star', 3, 2); }
          this.spawn('star', new THREE.Vector3(p.x + nx * R, 0.6, p.z + nz * R), new THREE.Vector3(0, 1.0, 0), 0.7, 0.25);
        }
      }
      for (const c of st.cars) { c.bump = Math.max(0, c.bump - dt); this.moveSpot('bumper', c.i, c.x, c.z, c.h + Bumper.FWD); }
    };
    if (st.phase === 'on') {
      const k = Math.min(1, st.t / hop); this.seatOf(me, v);
      pen.lerpVectors(st.from, v, k); pen.y += Math.sin(k * Math.PI) * 1.0;
      this.pen.scale.setScalar(base * (1 + (st.k - 1) * k)); face(me.h);
      if (k >= 1) { st.phase = 'free'; st.t = 0; }
      return;
    }
    if (st.phase === 'free') {
      const w = this.walk; let dx = 0, dz = 0;
      if (w.keys.size) {
        const kk = w.keys, f = (kk.has('up') ? 1 : 0) - (kk.has('down') ? 1 : 0), r = (kk.has('right') ? 1 : 0) - (kk.has('left') ? 1 : 0);
        const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw); dx = -f * sy + r * cy; dz = -f * cy - r * sy; st.target = null; st.leave = null;
      } else if (st.target) { dx = st.target.x - me.x; dz = st.target.z - me.z; }
      const len = Math.hypot(dx, dz);
      if (len > 0.25 && me.bump <= 0.2) {
        const want = Math.atan2(dx, dz), d = Math.atan2(Math.sin(want - me.h), Math.cos(want - me.h));
        me.h += THREE.MathUtils.clamp(d, -dt * 3.5, dt * 3.5);
        me.v += ((Math.abs(d) > 1.6 ? 0.8 : 2.6) - me.v) * Math.min(1, dt * 2.5);
      } else {
        me.v *= Math.max(0, 1 - dt * 3);
        if (st.target && len <= 0.25) {
          st.target = null; this.marker.visible = false;
          if (st.leave) { const L = st.leave; st.after = L.walk ? { x: L.x, z: L.z } : null; st.phase = 'off'; st.t = 0; st.at = pen.clone(); return; }
        }
      }
      // close to the gate on the way out
      if (st.leave && st.target && len < 0.6) { const L = st.leave; st.after = L.walk ? { x: L.x, z: L.z } : null; st.phase = 'off'; st.t = 0; st.at = pen.clone(); me.v = 0; return; }
      w.moving = me.v > 0.3;
      moveCars();
      this.seatOf(me, pen); pen.y += me.bump > 0 ? Math.sin(me.bump * 20) * 0.04 : 0; face(me.h);
      if (me.v > 1 && Math.random() < dt * 2) this.spawn('sparkle', new THREE.Vector3(me.x, 1.6, me.z), new THREE.Vector3(0, 0.3, 0), 0.6, 0.16);
      return;
    }
    // off: hop out of the car to the gate
    const k = Math.min(1, st.t / hop), to = new THREE.Vector3(A.stand.x, 0.02, A.stand.z);
    pen.lerpVectors(st.at, to, k); pen.y += Math.sin(k * Math.PI) * 1.0;
    this.pen.scale.setScalar(base * (st.k + (1 - st.k) * k));
    if (k >= 1) {
      pen.copy(to); this.pen.scale.setScalar(base); this.rideState = null;
      if (!this.overview && st.dist0 != null) { this.distTarget = st.dist0; this.pitchTarget = st.pitch0; }
      this.walk.face = Math.PI; this.walk.idle = -3; this.walk.moving = false;
      this.burst('heart', 4, 3);
      if (st.done) st.done();
      if (st.after) this.walkRoute(st.after.x, st.after.z);
    }
  }
  // ---------- rowing boat on the pond ----------
  // A walk to a point on the pond's bank: off the dock first, then round the water rather than through it.
  pondWalk(x, z) {
    const p = this.pen.position, V = (a, b) => new THREE.Vector3(a, 0, b), pre = [];
    let from = p;
    if (this.onDock(p.x, p.z)) { const o = this.dockWorld(1.0); pre.push(o); from = o; }
    const angOf = q => Math.atan2((q.z - POND.z) / POND.rz, (q.x - POND.x) / POND.rx);
    const wet = (a, b) => { for (let i = 1; i < 12; i++) { const t = i / 12, qx = a.x + (b.x - a.x) * t, qz = a.z + (b.z - a.z) * t; if (((qx - POND.x) / (POND.rx + 0.4)) ** 2 + ((qz - POND.z) / (POND.rz + 0.4)) ** 2 < 1) return true; } return false; };
    const end = V(x, z);
    if (Math.hypot(from.x - POND.x, from.z - POND.z) < 14 && wet(from, end)) {
      const a0 = angOf(from), a1 = angOf(end), d = Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0)), n = Math.ceil(Math.abs(d) / 0.6);
      for (let i = 1; i < n; i++) { const a = a0 + d * i / n; pre.push(V(POND.x + Math.cos(a) * POND.rx * 1.3, POND.z + Math.sin(a) * POND.rz * 1.3)); }
      return pre.concat([end]);
    }
    return pre.length ? pre.concat(this.route(x, z, from)) : this.route(x, z);
  }
  boatSpot() { const l = this.spots.boat; return l && l[0] ? l[0] : null; }
  // the shore point beside a spot on the water, out along the line from the pond's middle
  shoreOf(x, z, k = 1.2) { const a = Math.atan2((z - POND.z) / POND.rz, (x - POND.x) / POND.rx); return { x: POND.x + Math.cos(a) * POND.rx * k, z: POND.z + Math.sin(a) * POND.rz * k, a }; }
  boatOk(x, z) {
    const e = ((x - POND.x) / (POND.rx - 1.0)) ** 2 + ((z - POND.z) / (POND.rz - 1.0)) ** 2, d = this.dockLocal(x, z);
    return e < 1 && !(d.lx > -DOCK.len - 1.0 && d.lx < 1.5 && Math.abs(d.lz) < DOCK.w / 2 + 0.9);
  }
  startBoat(done) {
    const b = this.boatSpot(); if (!b) return false;
    this.cancelGo(); this.walk.keys.clear(); this.marker.visible = false;
    if (this.fishing) this.fishStop();
    const st = { id: 'boat', t: 0, phase: 'on', done, from: this.pen.position.clone(), boat: { x: b.x, z: b.z, h: b.ry - 0, v: 0 }, rowPh: 0, target: null, leave: null, k: 0.85, wakeT: 0 };
    st.dist0 = this.distTarget; st.pitch0 = this.pitchTarget;
    if (!this.overview) { this.distTarget = Math.max(this.distTarget, 2.0); this.pitchTarget = 0.8; }
    this.rideState = st;
    return true;
  }
  seatOfBoat(c, out) { return out.set(c.x - Math.sin(c.h) * 0.12, 0.12, c.z - Math.cos(c.h) * 0.12); }
  rowToPoint(x, z) {
    const st = this.rideState; if (!this.rowing) return null;
    if (this.boatOk(x, z)) { st.target = new THREE.Vector3(x, 0, z); st.leave = null; this.marker.position.set(x, 0.14, z); this.marker.visible = true; this.marker.userData.t = 0; return 'row'; }
    // a tap on land: row to the bank on that side, then step ashore and walk on
    const B = st.boat; let a = Math.atan2((z - POND.z) / POND.rz, (x - POND.x) / POND.rx);
    // not into the dock: the bank beside it instead
    const dockA = Math.atan2((DOCK.z - POND.z) / POND.rz, (DOCK.x - POND.x) / POND.rx), da = Math.atan2(Math.sin(a - dockA), Math.cos(a - dockA));
    if (Math.abs(da) < 0.55) a += (da < 0 ? -1 : 1) * (0.55 - Math.abs(da));
    let stop = { x: POND.x + Math.cos(a) * (POND.rx - 1.05), z: POND.z + Math.sin(a) * (POND.rz - 1.05) };
    const shore = { x: POND.x + Math.cos(a) * POND.rx * 1.2, z: POND.z + Math.sin(a) * POND.rz * 1.2 };
    st.leave = { x, z, shore, walk: Math.hypot(x - shore.x, z - shore.z) > 0.8 };
    st.target = new THREE.Vector3(stop.x, 0, stop.z);
    this.marker.position.set(x, 0.08, z); this.marker.visible = st.leave.walk; this.marker.userData.t = 0;
    return 'leave';
  }
  stepBoat(dt) {
    const st = this.rideState, pen = this.pen.position, base = PET_SCALE, hop = 0.7, B = st.boat, v = new THREE.Vector3();
    st.t += dt;
    const face = a => { this.petRoot.rotation.y = Math.atan2(Math.sin(a - this.pen.rotation.y), Math.cos(a - this.pen.rotation.y)); };
    const bob = Math.sin(this.t * 1.8) * 0.015;
    const put = () => this.moveSpot('boat', 0, B.x, B.z, B.h);
    if (st.phase === 'on') {
      const k = Math.min(1, st.t / hop); this.seatOfBoat(B, v);
      pen.lerpVectors(st.from, v, k); pen.y += Math.sin(k * Math.PI) * 0.9;
      this.pen.scale.setScalar(base * (1 + (st.k - 1) * k)); face(B.h);
      if (k >= 1) { st.phase = 'free'; st.t = 0; }
      return;
    }
    if (st.phase === 'free') {
      const w = this.walk; let dx = 0, dz = 0;
      if (w.keys.size) {
        const kk = w.keys, f = (kk.has('up') ? 1 : 0) - (kk.has('down') ? 1 : 0), r = (kk.has('right') ? 1 : 0) - (kk.has('left') ? 1 : 0);
        const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw); dx = -f * sy + r * cy; dz = -f * cy - r * sy; st.target = null; st.leave = null; this.marker.visible = false;
      } else if (st.target) { dx = st.target.x - B.x; dz = st.target.z - B.z; }
      const len = Math.hypot(dx, dz);
      if (len > 0.3) {
        const want = Math.atan2(dx, dz), d = Math.atan2(Math.sin(want - B.h), Math.cos(want - B.h));
        B.h += THREE.MathUtils.clamp(d, -dt * 1.8, dt * 1.8);
        B.v += ((Math.abs(d) > 1.4 ? 0.4 : Math.min(1.5, 0.5 + len)) - B.v) * Math.min(1, dt * 1.5);
      } else {
        B.v *= Math.max(0, 1 - dt * 2);
        if (st.target) {
          st.target = null; this.marker.visible = false;
          if (st.leave) { st.phase = 'off'; st.t = 0; st.at = pen.clone(); B.v = 0; return; }
        }
      }
      const nx = B.x + Math.sin(B.h) * B.v * dt, nz = B.z + Math.cos(B.h) * B.v * dt;
      // the boat waits close to the bank, so from there it may always head back out onto open water
      const eOf = (x, z) => ((x - POND.x) / (POND.rx - 1.0)) ** 2 + ((z - POND.z) / (POND.rz - 1.0)) ** 2;
      if (this.boatOk(nx, nz) || st.leave || (!this.boatOk(B.x, B.z) && eOf(nx, nz) <= Math.max(1, eOf(B.x, B.z)) + 1e-4)) { B.x = nx; B.z = nz; } else B.v *= 0.5;
      st.rowPh += dt * (B.v > 0.15 ? 5.5 : 1.2);
      w.moving = B.v > 0.2;
      put();
      this.seatOfBoat(B, pen); pen.y += bob; face(B.h);
      st.wakeT -= dt;
      if (B.v > 0.3 && st.wakeT <= 0) { st.wakeT = 0.35; this.addWake(B.x - Math.sin(B.h) * 0.9, B.z - Math.cos(B.h) * 0.9); }
      return;
    }
    // off: step ashore, then walk on
    const L = st.leave, k = Math.min(1, st.t / hop), to = new THREE.Vector3(L.shore.x, 0.02, L.shore.z);
    pen.lerpVectors(st.at, to, k); pen.y += Math.sin(k * Math.PI) * 0.9;
    this.pen.scale.setScalar(base * (st.k + (1 - st.k) * k));
    if (k >= 1) {
      pen.copy(to); this.pen.scale.setScalar(base); this.rideState = null;
      if (!this.overview && st.dist0 != null) { this.distTarget = st.dist0; this.pitchTarget = st.pitch0; }
      this.walk.face = Math.atan2(to.x - B.x, to.z - B.z); this.walk.idle = -3; this.walk.moving = false;
      this.burst('heart', 3, 3);
      if (st.done) st.done();
      if (L.walk) this.walkRoute(L.x, L.z);
    }
  }
  addWake(x, z) {
    const m = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.02, 6, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.12, z); this.scene.add(m); this.wakes.push({ m, age: 0 });
  }
  stepWakes(dt) {
    for (let i = this.wakes.length - 1; i >= 0; i--) {
      const r = this.wakes[i]; r.age += dt; r.m.scale.setScalar(1 + r.age * 3); r.m.material.opacity = Math.max(0, 0.7 - r.age * 0.5);
      if (r.age > 1.4) { this.scene.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose(); this.wakes.splice(i, 1); }
    }
  }
  poolInner(m) { const hw = POOL.w / 2 - m, hd = POOL.d / 2 - m; return { x0: POOL.x - hw, x1: POOL.x + hw, z0: POOL.z - hd, z1: POOL.z + hd }; }
  // A tap on the screen while swimming: on the water the pet swims there, anywhere else it gets out.
  swimTap(nx, ny) {
    this.raycaster.setFromCamera(new THREE.Vector2(nx, ny), this.camera);
    const hit = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -POOL.water), hit)) return null;
    return this.swimToPoint(hit.x, hit.z);
  }
  swimToPoint(x, z) {
    const st = this.rideState; if (!this.swimming) return null;
    const lim = this.poolInner(0.45);
    if (x >= lim.x0 - 0.3 && x <= lim.x1 + 0.3 && z >= lim.z0 - 0.3 && z <= lim.z1 + 0.3) {
      st.target = new THREE.Vector3(THREE.MathUtils.clamp(x, lim.x0, lim.x1), 0, THREE.MathUtils.clamp(z, lim.z0, lim.z1)); st.leave = null;
      this.marker.position.set(st.target.x, POOL.water + 0.05, st.target.z); this.marker.visible = true; this.marker.userData.t = 0;
      return 'swim';
    }
    this.leavePool(x, z, true);
    return 'leave';
  }
  // Swim to the edge nearest to (x, z), climb out, and (if walk) carry on walking there.
  leavePool(x, z, walk = true) {
    const st = this.rideState; if (!this.swimming) return false;
    const lim = this.poolInner(0.45), b = this.bounds;
    const ex = THREE.MathUtils.clamp(x, lim.x0, lim.x1), ez = THREE.MathUtils.clamp(z, lim.z0, lim.z1);
    // the closest side to the target decides where the pet climbs out
    const dl = [ex - lim.x0, lim.x1 - ex, ez - lim.z0, lim.z1 - ez], inside = x > lim.x0 && x < lim.x1 && z > lim.z0 && z < lim.z1;
    let side = 0; if (!inside) side = Math.abs(x - ex) > Math.abs(z - ez) ? (x < lim.x0 ? 0 : 1) : (z < lim.z0 ? 2 : 3); else side = dl.indexOf(Math.min(...dl));
    const edge = new THREE.Vector3(side === 0 ? lim.x0 : side === 1 ? lim.x1 : ex, 0, side === 2 ? lim.z0 : side === 3 ? lim.z1 : ez);
    const out = edge.clone().add(new THREE.Vector3(side === 0 ? -1.9 : side === 1 ? 1.9 : 0, 0, side === 2 ? -1.9 : side === 3 ? 1.9 : 0));
    out.x = THREE.MathUtils.clamp(out.x, b.minX, b.maxX); out.z = THREE.MathUtils.clamp(out.z, b.minZ, b.maxZ); out.y = 0.02;
    st.target = edge; st.leave = { x, z, out, walk: walk && Math.hypot(x - out.x, z - out.z) > 0.6 };
    this.marker.position.set(x, 0.08, z); this.marker.visible = walk; this.marker.userData.t = 0;
    return true;
  }
  // Point the camera behind the pet when it moves along `t` (smoothly, the short way round).
  chase(t, rate = 1) {
    const h = Math.hypot(t.x, t.z); if (h < 0.3) return;
    const want = Math.atan2(-t.x, -t.z), d = Math.atan2(Math.sin(want - this.yawTarget), Math.cos(want - this.yawTarget));
    this.yawTarget += d * Math.min(1, rate);
  }
  stepSouth(dt) {
    const st = this.rideState, S = this.south, pen = this.pen.position, base = PET_SCALE, hop = 0.7;
    const v = new THREE.Vector3(), at = this._at || (this._at = {});
    st.t += dt;
    const orient = (t, u) => { const m = new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(u, t).normalize(), u, t); this.pen.quaternion.setFromRotationMatrix(m); this.petRoot.rotation.y = 0; };
    const hopTo = (to, k, h = 1.2) => { pen.lerpVectors(st.from, to, k); pen.y += Math.sin(k * Math.PI) * h; };
    const swimTo = (next, dt2) => {
      const tgt = st.wp[st.i]; v.subVectors(tgt, pen); v.y = 0; const d = v.length(), step = 1.8 * dt2;
      if (d <= step) { pen.x = tgt.x; pen.z = tgt.z; st.i++; } else { pen.addScaledVector(v.normalize(), step); }
      pen.y = -0.22 + Math.sin(this.t * 4) * 0.04;
      if (d > 0.01) { this.petRoot.rotation.y = Math.atan2(tgt.x - pen.x, tgt.z - pen.z) - this.pen.rotation.y; this.chase(new THREE.Vector3(tgt.x - pen.x, 0, tgt.z - pen.z), dt2 * 1.5); }
      if (Math.random() < dt2 * 6) this.spawn('bubble', pen.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.5, 0.4, (Math.random() - 0.5) * 0.5)), new THREE.Vector3(0, 0.5, 0), 1.0, 0.12);
      return st.i >= st.wp.length;
    };
    const finish = () => {
      this.marker.visible = false;
      st.phase = 'off'; st.t = 0; st.at = pen.clone(); st.qa = this.pen.quaternion.clone();
      const r = SOUTH_RIDES[st.id === 'slide' ? 'pool' : st.id]; st.from = new THREE.Vector3(r.stand.x, 0.02, r.stand.z);
    };
    if (st.phase === 'on') {
      const k = Math.min(1, st.t / hop);
      if (st.id === 'coaster') { S.cars[0].localToWorld(v.set(0, 0.5, -0.05)); this.pen.quaternion.slerpQuaternions(st.q0, S.cars[0].quaternion, k); this.petRoot.rotation.y *= 1 - k; }
      else { v.copy(st.wp[0]); this.petRoot.rotation.y = Math.atan2(v.x - st.from.x, v.z - st.from.z) - this.pen.rotation.y; }
      hopTo(v, k); this.pen.scale.setScalar(base * (1 + (st.k - 1) * k));
      if (k >= 1) { st.phase = st.id === 'pool' ? 'free' : 'ride'; st.t = 0; if (st.id === 'pool') this.burst('drop', 6, 2); }
      return;
    }
    if (st.phase === 'climb') {
      // through the arch, then step by step up the spiral stairs to the deck
      const r = STAIR.r, walkIn = 1.0, dur = 5.2, first = new THREE.Vector3(TOWER.x + Math.sin(STAIR.a0) * r, 0.1, TOWER.z + Math.cos(STAIR.a0) * r);
      if (st.t < walkIn) {
        const k = st.t / walkIn; pen.lerpVectors(st.from, first, k); pen.y = 0.02 + k * 0.08;
        this.petRoot.rotation.y = Math.atan2(first.x - st.from.x, first.z - st.from.z) - this.pen.rotation.y;
        this.pen.scale.setScalar(base * (1 + (st.k - 1) * k));
        return;
      }
      const k = Math.min(1, (st.t - walkIn) / dur), a = STAIR.a0 + k * STAIR.turn;
      // a little bob on each step
      const stepK = k * STAIR.steps, bob = Math.sin((stepK % 1) * Math.PI) * 0.12;
      pen.set(TOWER.x + Math.sin(a) * r, k * TOWER.top + 0.1 + bob, TOWER.z + Math.cos(a) * r);
      this.petRoot.rotation.y = Math.atan2(Math.cos(a), -Math.sin(a)) - this.pen.rotation.y;
      if (k >= 1) { st.phase = 'top'; st.t = 0; st.from = pen.clone(); }
      return;
    }
    if (st.phase === 'top') {
      const k = Math.min(1, st.t / 0.9); v.copy(SLIDE_START.p);
      pen.lerpVectors(st.from, v, k); pen.y += Math.sin(k * Math.PI) * 0.3;
      this.petRoot.rotation.y = -Math.PI / 2 - this.pen.rotation.y; this.chase(SLIDE_START.f, dt * 3);
      if (k >= 1) { st.phase = 'ride'; st.t = 0; st.d = 0; if (!this.overview) this.distTarget = 1.0; }
      return;
    }
    if (st.phase === 'ride') {
      if (st.id === 'coaster') {
        const C = S.coaster, m = C.marks, dd = ((st.d % C.len) + C.len) % C.len, lap = st.d - S.parkD;
        trackAt(C, st.d, at);
        let want;
        if (lap < 0.5) want = 2.4;
        else if (dd >= m.lift && dd < m.top && lap < C.len - 5) want = 2.6;
        else want = Math.max(3.5, Math.sqrt(2 * 6 * Math.max(0, 13.6 - at.p.y)));
        const left = st.end - st.d; if (left < 9) want = Math.min(want, Math.max(0.6, left * 0.9));
        st.v += (want - st.v) * Math.min(1, dt * (want > st.v ? 2.5 : 4));
        st.d = Math.min(st.end, st.d + st.v * dt);
        S.placeTrain(st.d);
        const car = S.cars[0]; car.localToWorld(v.set(0, 0.5, -0.05)); pen.copy(v);
        this.pen.quaternion.copy(car.quaternion); this.petRoot.rotation.y = 0;
        if (at.u.y > 0.5) this.chase(at.t, dt * 2.5);
        if (st.v > 6 && Math.random() < dt * 4) this.spawn('star', v.clone().addScaledVector(at.u, 1.1), at.t.clone().multiplyScalar(-1.5), 0.6, 0.22);
        if (st.d >= st.end - 0.02) finish();
      } else if (st.id === 'slide') {
        const L = S.slide; trackAt(L, st.d, at);
        const sp = THREE.MathUtils.clamp(Math.sqrt(2 * 7 * Math.max(0, 13.4 - at.p.y)), 2.5, 8.5);
        st.d += sp * dt;
        pen.copy(at.p).addScaledVector(at.u, -0.25); orient(at.t, at.u);
        this.chase(at.t, dt * 3);
        if (Math.random() < dt * 10) this.spawn('drop', pen.clone().addScaledVector(at.u, 0.3), at.t.clone().multiplyScalar(-1).add(new THREE.Vector3((Math.random() - 0.5), 1, (Math.random() - 0.5))), 0.5, 0.14);
        if (st.d >= L.len) {
          st.phase = 'splash'; st.t = 0; st.from = pen.clone(); st.dir = at.t.clone().setY(0).normalize();
          this.pen.quaternion.copy(st.q0); this.petRoot.rotation.y = Math.atan2(st.dir.x, st.dir.z) - this.pen.rotation.y;
          this.burst('drop', 10, 3);
        }
      } else if (swimTo(null, dt)) finish();
      return;
    }
    if (st.phase === 'splash') {
      // land in the water a little way ahead, then swim to the steps
      const k = Math.min(1, st.t / 0.6); v.copy(st.from).addScaledVector(st.dir, 1.6); v.y = -0.22;
      pen.lerpVectors(st.from, v, k); pen.y += Math.sin(k * Math.PI) * 0.4;
      if (k >= 1) { st.phase = 'swim'; st.t = 0; st.wp = [new THREE.Vector3(13, -0.22, 51.5), new THREE.Vector3(15, -0.22, 49.2)]; st.i = 0; }
      return;
    }
    if (st.phase === 'swim') { if (swimTo(null, dt)) finish(); return; }
    if (st.phase === 'free') {
      // the player steers: arrow keys / WASD, or a tap on the water to swim there
      const w = this.walk; let dx = 0, dz = 0;
      if (w.keys.size) {
        const k = w.keys, f = (k.has('up') ? 1 : 0) - (k.has('down') ? 1 : 0), r = (k.has('right') ? 1 : 0) - (k.has('left') ? 1 : 0);
        const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw); dx = -f * sy + r * cy; dz = -f * cy - r * sy; st.target = null; st.leave = null;
      } else if (st.target) { dx = st.target.x - pen.x; dz = st.target.z - pen.z; }
      const len = Math.hypot(dx, dz), step = 2.0 * dt;
      if (len > 0.04) {
        const mv = Math.min(step, st.target && !w.keys.size ? len : step);
        const lim = this.poolInner(0.45);
        pen.x = THREE.MathUtils.clamp(pen.x + dx / len * mv, lim.x0, lim.x1); pen.z = THREE.MathUtils.clamp(pen.z + dz / len * mv, lim.z0, lim.z1);
        this.petRoot.rotation.y += (Math.atan2(Math.sin(Math.atan2(dx, dz) - this.pen.rotation.y - this.petRoot.rotation.y), Math.cos(Math.atan2(dx, dz) - this.pen.rotation.y - this.petRoot.rotation.y))) * Math.min(1, dt * 8);
        w.moving = true;
        if (Math.random() < dt * 6) this.spawn('bubble', pen.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.5, 0.4, (Math.random() - 0.5) * 0.5)), new THREE.Vector3(0, 0.5, 0), 1.0, 0.12);
      } else if (st.target) {
        st.target = null;
        // reached the edge on the way out: climb out toward where the player tapped
        if (st.leave) { const L = st.leave; st.after = L.walk ? { x: L.x, z: L.z } : null; finish(); st.from = L.out; return; }
      } else w.moving = false;
      pen.y = -0.22 + Math.sin(this.t * 4) * 0.04;
      return;
    }
    // off: hop back to where the pet waited
    const k = Math.min(1, st.t / hop);
    pen.lerpVectors(st.at, st.from, k); pen.y += Math.sin(k * Math.PI) * 1.2;
    if (st.qa) this.pen.quaternion.slerpQuaternions(st.qa, st.q0, k);
    this.pen.scale.setScalar(base * (st.k + (1 - st.k) * k));
    if (k >= 1) {
      pen.copy(st.from); this.pen.quaternion.copy(st.q0); this.pen.scale.setScalar(base); this.rideState = null;
      if (st.id === 'coaster') S.placeTrain(S.parkD);
      if (!this.overview && st.dist0 != null) { this.distTarget = st.dist0; this.pitchTarget = st.pitch0; }
      this.walk.face = Math.atan2(st.from.x - st.at.x, st.from.z - st.at.z); this.walk.idle = -3;
      this.burst('heart', 4, 3);
      if (st.done) st.done();
      if (st.after) this.walkRoute(st.after.x, st.after.z);
    }
  }
  // The rides keep turning slowly; faster while the pet is on them.
  animateRides(dt, t) {
    const P = this.park; if (!P) return;
    const st = this.rideState, on = st && st.phase === 'ride';
    P.carousel.rotation.y += dt * (on && st.id === 'carousel' ? 0.9 : 0.25);
    P.horses.forEach((h, k) => { h.position.y = 1.0 + Math.sin(t * (on && st.id === 'carousel' ? 3 : 1.6) + k * 1.3) * 0.22; });
    P.wheel.rotation.z -= dt * (on && st.id === 'wheel' ? 0.72 : 0.12);
    P.cabins.forEach(c => { c.rotation.z = -P.wheel.rotation.z + Math.sin(t * 1.3 + c.id) * 0.04; });
    P.carousel.updateMatrixWorld(true); P.wheel.updateMatrixWorld(true);
  }
  inPond(x, z, m = 0.35) { return ((x - POND.x) / (POND.rx + m)) ** 2 + ((z - POND.z) / (POND.rz + m)) ** 2 < 1; }
  // Dock coordinates: lx runs from the shore (0) out over the water (-len); lz across.
  dockLocal(x, z) { const c = Math.cos(DOCK.ang), s = Math.sin(DOCK.ang), dx = x - DOCK.x, dz = z - DOCK.z; return { lx: dx * c - dz * s, lz: dx * s + dz * c }; }
  dockWorld(lx, lz = 0) { const c = Math.cos(DOCK.ang), s = Math.sin(DOCK.ang); return new THREE.Vector3(DOCK.x + lx * c + lz * s, 0, DOCK.z - lx * s + lz * c); }
  onDock(x, z) { const d = this.dockLocal(x, z); return d.lx <= 1.2 && d.lx >= -DOCK.len + 0.2 && Math.abs(d.lz) <= DOCK.w / 2 - 0.2; }
  inWater(x, z) { return (this.inPond(x, z) && !this.onDock(x, z)) || inPool(x, z); }

  // Walk through points, then call arrive (or fail if the pet gets stuck or is sent elsewhere).
  goTo(points, face, arrive, fail) {
    const w = this.walk;
    w.keys.clear(); w.path = points.slice(1); w.target = points[0].clone(); w.stuck = 0;
    w.arrive = arrive; w.fail = fail || null; w.arriveFace = face;
    this.marker.position.set(points[points.length - 1].x, 0.08, points[points.length - 1].z); this.marker.visible = true; this.marker.userData.t = 0;
  }
  // Drop a planned trip. Only a trip that got stuck tells the caller.
  cancelGo(notify = false) { const w = this.walk, f = w.fail; w.path = []; w.arrive = null; w.fail = null; if (notify && f) f(); }
  goPlot(i, arrive, fail) {
    const p = FARM_PLOTS[i], pen = this.pen.position, pts = [];
    const inside = pen.x > 13 && pen.x < 23.5 && pen.z > 1.6 && pen.z < 12.3;
    if (!inside) pts.push(new THREE.Vector3(12.0, 0, THREE.MathUtils.clamp(p.z, 2.6, 11)));
    pts.push(new THREE.Vector3(p.x - 1.35, 0, p.z));
    this.goTo(pts, Math.PI / 2, arrive, fail);
  }
  goFish(arrive, fail) {
    const pen = this.pen.position, pts = [];
    if (pen.x < DOCK.x - 0.5 && !this.onDock(pen.x, pen.z)) {
      const side = pen.z < POND.z ? -1 : 1;
      if (pen.x < POND.x + 1) pts.push(new THREE.Vector3(POND.x, 0, POND.z + side * (POND.rz + 1.4)));
      pts.push(new THREE.Vector3(POND.x + POND.rx * 0.75, 0, POND.z + side * (POND.rz * 0.75 + 1.3)));
    }
    if (!this.onDock(pen.x, pen.z)) pts.push(this.dockWorld(1.0));
    pts.push(this.dockWorld(-DOCK.len + 0.45));
    this.goTo(pts, Math.atan2(-Math.cos(DOCK.ang), Math.sin(DOCK.ang)), arrive, fail);
  }
  isFishSpot() { const d = this.dockLocal(this.pen.position.x, this.pen.position.z); return d.lx < -DOCK.len + 1.2 && Math.abs(d.lz) < 0.6; }
  nearFarm() { const p = this.pen.position; return p.x > 11 && p.x < 24 && p.z > 0 && p.z < 13; }
  nearPond() { const p = this.pen.position; return this.inPond(p.x, p.z, 3.5); }

  // Crops pop out of the plot and fly to the pet.
  harvestFx(i, kind) {
    const pl = this.plots[i]; if (!pl) return;
    const from = pl.g.position, to = this.pen.position;
    for (let k = 0; k < 5; k++) {
      const m = cropModel(kind).children[kind === 'berry' ? 1 : 0].clone();
      m.position.set(0, 0, 0); m.scale.multiplyScalar(kind === 'berry' ? 3 : 1.4);
      const o = new THREE.Group(); o.add(m); this.scene.add(o);
      this.flyers.push({ o, a: new THREE.Vector3(from.x + (Math.random() - 0.5) * 1.4, 0.4, from.z + (Math.random() - 0.5) * 1.1), t: -k * 0.09, dur: 0.75, h: 1.6 + Math.random() * 0.6, follow: true });
    }
    this.fx = { kind: 'dig', t: 0, dur: 0.9, emitted: 0 };
    for (let k = 0; k < 8; k++) this.spawn('sparkle', new THREE.Vector3(from.x + (Math.random() - 0.5) * 2, 0.5, from.z + (Math.random() - 0.5) * 1.5), new THREE.Vector3(0, 1.2, 0), 0.9, 0.22, true);
  }

  plantFx(i) {
    const pl = this.plots[i]; if (!pl) return;
    const c = pl.g.position;
    this.fx = { kind: 'dig', t: 0, dur: 0.9, emitted: 0 };
    for (let k = 0; k < 10; k++) { const a = Math.random() * Math.PI * 2; this.spawn('crumb', new THREE.Vector3(c.x + Math.cos(a) * 0.5, 0.3, c.z + Math.sin(a) * 0.4), new THREE.Vector3(Math.cos(a) * 0.8, 1.4 + Math.random(), Math.sin(a) * 0.6), 0.8, 0.18, true); }
    for (let k = 0; k < 6; k++) this.spawn('sparkle', new THREE.Vector3(c.x + (Math.random() - 0.5) * 1.4, 0.5, c.z + (Math.random() - 0.5) * 1.1), new THREE.Vector3(0, 1, 0), 0.8, 0.2, true);
  }
  // Screen position (pixels) of the spot above each plot, or null when it is behind the camera or far away.
  plotScreen(i, w, h) {
    const pl = this.plots[i]; if (!pl) return null;
    const v = new THREE.Vector3(pl.g.position.x, 1.25, pl.g.position.z);
    const d = v.distanceTo(this.camera.position);
    if (d > 20) return null;
    v.project(this.camera);
    if (v.z > 1 || v.x < -1.1 || v.x > 1.1 || v.y < -1.1 || v.y > 1.1) return null;
    return { x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * h, d };
  }
  // Turn the camera so it looks at the farm from the south-west.
  facePark() { const t = Math.PI; let d = ((t - this.yawTarget) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI; this.yawTarget += d; }
  faceFarm() { const t = -0.6; let d = ((t - this.yawTarget) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI; this.yawTarget += d; }

  // ---------- fishing ----------
  fishStart() {
    this.fishStop();
    const { mk, Cy, S, G } = kit(THREE);
    // the rod: cork grip at the bottom (held at y 0.5), a little reel, a thin pole with rings
    const rod = G(this.petRoot, [0.25, 1.2, 0.9], [0.85, 0, 0]);
    mk(rod, Cy(0.11, 0.1, 0.9, 10), 0xc99a62, [0, 0.45, 0]); mk(rod, Cy(0.05, 0.08, 3.4, 8), 0x3a3f55, [0, 2.6, 0]);
    mk(rod, Cy(0.15, 0.15, 0.12, 14), 0xe8403c, [0.16, 1.0, 0], [0, 0, Math.PI / 2]); mk(rod, Cy(0.03, 0.03, 0.2, 6), 0xdddddd, [0.27, 1.0, 0.08], [Math.PI / 2, 0, 0]);
    [1.6, 2.4, 3.2, 3.9].forEach(y => mk(rod, new THREE.TorusGeometry(0.06, 0.015, 5, 10), 0xdddddd, [0, y, 0.06]));
    const tip = new THREE.Object3D(); tip.position.set(0, 4.3, 0); rod.add(tip);
    const bob = G(this.scene); mk(bob, S(0.09, 12, 10), 0xffffff, [0, 0, 0]); mk(bob, new THREE.SphereGeometry(0.092, 12, 10, 0, Math.PI * 2, 0, Math.PI / 2), 0xe8403c, [0, 0, 0]);
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: 0xf4f4f4 }));
    line.frustumCulled = false; this.scene.add(line);
    const spot = this.dockWorld(-DOCK.len - 2.4, (Math.random() - 0.5) * 1.2); spot.y = 0.1;
    this.fishing = { phase: 'cast', t: 0, rod, tip, bob, line, spot, ripT: 0, rings: [] };
    this.walk.idle = -999;
  }
  fishPhase(ph) { if (this.fishing) { this.fishing.phase = ph; this.fishing.t = 0; } }
  fishCatch(id) {
    const f = this.fishing; if (!f) return;
    if (f.fish) { if (id && id !== 'chest') f.fish.hide = 8; else f.fish.h += Math.PI; f.fish = null; }
    const from = f.bob.position.clone();
    for (let k = 0; k < 10; k++) this.spawn('drop', from.clone(), new THREE.Vector3((Math.random() - 0.5) * 2, 2 + Math.random() * 1.5, (Math.random() - 0.5) * 2), 0.8, 0.16, true);
    if (id) {
      let o;
      if (id === 'chest') { const { mk, B, G } = kit(THREE); o = G(null); mk(o, B(0.5, 0.32, 0.36), 0x9a5a2a, [0, 0, 0]); mk(o, B(0.52, 0.12, 0.38), 0xffc93d, [0, 0.2, 0]); }
      else o = fishMesh(THREE, id === 'carp' ? 0xffa62b : 0x6fa8dc, id === 'carp' ? 0xffd23f : 0xbfe0f5, id === 'big' ? 0.42 : 0.28);
      const w = new THREE.Group(); w.add(o); o = w;
      this.scene.add(o);
      this.flyers.push({ o, a: from, t: 0, dur: 1.0, h: 1.3, follow: true, spin: true, sparkle: id === 'carp' || id === 'chest' });
    }
    f.phase = 'idle'; f.t = 0;
  }
  fishStop() {
    const f = this.fishing; if (!f) return;
    f.rod.parent && f.rod.parent.remove(f.rod); this.scene.remove(f.bob); this.scene.remove(f.line);
    f.rings.forEach(r => this.scene.remove(r.m));
    this.fishing = null; this.walk.idle = 0;
  }
  // The rod sits in the pet's paws: between the two paw tips of the rigged model, pointing forward and up.
  holdRod(f) {
    const tilt = 0.85 + (f.phase === 'reel' ? Math.sin(f.t * 18) * 0.1 + 0.3 : f.phase === 'bite' ? Math.sin(f.t * 16) * 0.08 : f.phase === 'cast' ? -0.9 * Math.sin(Math.min(1, f.t / 0.5) * Math.PI) : 0);
    f.rod.rotation.set(tilt, 0, 0);
    const dir = new THREE.Vector3(0, Math.cos(tilt), Math.sin(tilt));
    if (this.rig) {
      const c = this.rig.c.arms, B = this.rig.bones, a = new THREE.Vector3(), b = new THREE.Vector3();
      const off = sg => new THREE.Vector3((c.paw[0] - c.shoulder[0]) * sg, c.paw[1] - c.shoulder[1], c.paw[2] - c.shoulder[2]);
      B.armL.updateWorldMatrix(true, false); B.armR.updateWorldMatrix(true, false);
      B.armL.localToWorld(a.copy(off(-1))); B.armR.localToWorld(b.copy(off(1)));
      this.petRoot.updateWorldMatrix(true, false);
      const grip = this.petRoot.worldToLocal(a.add(b).multiplyScalar(0.5));
      f.rod.position.copy(grip).addScaledVector(dir, -0.5);
    } else f.rod.position.set(0.25, 1.2, 0.9).addScaledVector(dir, -0.5);
  }
  stepFishing(dt) {
    const f = this.fishing; if (!f) return;
    f.t += dt;
    // face the float
    if (!this.rideState) { const p = this.pen.position; this.walk.face = Math.atan2(f.spot.x - p.x, f.spot.z - p.z); }
    this.holdRod(f);
    const tip = f.tip.getWorldPosition(new THREE.Vector3()), b = f.bob.position, t = f.t;
    if (f.phase === 'cast') { const k = Math.min(1, t / 0.7); b.lerpVectors(tip, f.spot, k); b.y = THREE.MathUtils.lerp(tip.y, f.spot.y, k) + Math.sin(k * Math.PI) * 1.4; }
    else if (f.phase === 'wait') { b.copy(f.spot); b.y = 0.1 + Math.sin(this.t * 3) * 0.02; }
    else if (f.phase === 'bite') { b.copy(f.spot); b.y = 0.06 - Math.abs(Math.sin(t * 16)) * 0.08; b.x += Math.sin(t * 23) * 0.04; }
    else if (f.phase === 'reel') { b.lerp(new THREE.Vector3(tip.x, 0.08, tip.z), dt * 0.25); b.y = 0.06 - Math.abs(Math.sin(t * 20)) * 0.05; if (Math.random() < dt * 8) this.spawn('drop', b.clone(), new THREE.Vector3((Math.random() - 0.5) * 1.2, 1.2, (Math.random() - 0.5) * 1.2), 0.5, 0.1, true); }
    else { b.lerp(tip.clone().add(new THREE.Vector3(0, -0.5, 0)), Math.min(1, dt * 6)); }
    // ripples
    if (f.phase === 'wait' || f.phase === 'bite' || f.phase === 'reel') {
      f.ripT -= dt;
      if (f.ripT <= 0) {
        f.ripT = f.phase === 'wait' ? 1.4 : 0.3;
        const m = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.015, 6, 28), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false }));
        m.rotation.x = -Math.PI / 2; m.position.set(b.x, 0.11, b.z); this.scene.add(m); f.rings.push({ m, age: 0 });
      }
    }
    for (let i = f.rings.length - 1; i >= 0; i--) { const r = f.rings[i]; r.age += dt; r.m.scale.setScalar(1 + r.age * 4); r.m.material.opacity = Math.max(0, 0.8 - r.age * 0.8); if (r.age > 1) { this.scene.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose(); f.rings.splice(i, 1); } }
    const pos = f.line.geometry.attributes.position; pos.setXYZ(0, tip.x, tip.y, tip.z); pos.setXYZ(1, b.x, b.y + 0.08, b.z); pos.needsUpdate = true;
  }
  stepFlyers(dt) {
    const head = this.headAnchor(new THREE.Vector3());
    for (let i = this.flyers.length - 1; i >= 0; i--) {
      const f = this.flyers[i]; f.t += dt;
      if (f.t < 0) { f.o.visible = false; continue; }
      f.o.visible = true;
      const k = Math.min(1, f.t / f.dur), to = head.clone().add(new THREE.Vector3(-0.4, -0.3, 0));
      f.o.position.lerpVectors(f.a, to, k); f.o.position.y += Math.sin(k * Math.PI) * f.h;
      if (f.spin) f.o.rotation.set(0, k * 6, Math.sin(k * 12) * 0.5); else f.o.rotation.y += dt * 6;
      f.o.scale.setScalar(k > 0.85 ? Math.max(0.01, (1 - k) / 0.15) : 1);
      if (f.sparkle && Math.random() < dt * 20) this.spawn('sparkle', f.o.position.clone(), new THREE.Vector3(0, 0.3, 0), 0.6, 0.18, true);
      if (k >= 1) { this.scene.remove(f.o); this.flyers.splice(i, 1); this.spawn('star', to.clone(), new THREE.Vector3((Math.random() - 0.5), 1, 0), 0.7, 0.2, true); }
    }
  }

  setPet(id, pet) {
    const v = PETS.find(p => p.id === id);
    if (this.pet) this.petRoot.remove(this.pet);
    if (this.props.halo.parent) this.props.halo.parent.remove(this.props.halo);
    this.mixer = null; this.rig = null;
    this.petId = id;
    this.pet = buildPet(THREE, v);
    this.petRoot.add(this.pet);
    const ud = this.pet.userData;
    ud.wings.forEach(w => { w.userData.rz = w.rotation.z; });
    this.setStage(pet ? pet.stage : 1, v);
    const m = PET_MODELS[id], src = m && (typeof m === 'string' ? m : m.data || m.url);
    if (src) this.loadModel(id, src, m.rig, m.texture);
  }

  setStage(stage, v = PETS.find(p => p.id === this.petId)) {
    this.stage = stage;
    const k = stage === 3 ? 1.22 : stage === 2 ? 1.1 : 1;
    this.petRoot.scale.setScalar(k);
    this.props.aura.visible = stage >= 2;
    this.props.aura.userData.mat.color.set(stage === 3 ? 0xffd23f : v.acc);
    const head = this.pet.userData.head;
    if (stage >= 3 && head) { head.add(this.props.halo); this.props.halo.position.set(0, 1.45, -0.1); }
  }

  // Swap in a hand-made .glb model for this pet. The procedural pet stays if loading fails.
  // With a rig config, parts of a still model are tied to bones that animatePet moves.
  // src is the .glb as bytes (Uint8Array) or a URL; texUrl is an optional colour picture (data: URL) for it.
  async loadModel(id, src, rigCfg, texUrl) {
    try {
      if (!this.loader) this.loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
      const gltf = typeof src === 'string' ? await this.loader.loadAsync(src)
        : await new Promise((res, rej) => this.loader.parse(src.buffer.slice(src.byteOffset, src.byteOffset + src.byteLength), '', res, rej));
      if (this.petId !== id) return;
      const model = gltf.scene;
      if (texUrl) {
        const tex = await new THREE.TextureLoader().loadAsync(texUrl);
        tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
        model.traverse(o => { if (o.isMesh) { o.material.map = tex; o.material.needsUpdate = true; } });
        if (this.petId !== id) return;
      }
      const rig = rigCfg && !(gltf.animations && gltf.animations.length) ? rigModel(THREE, model, rigCfg) : null;
      const box = new THREE.Box3().setFromObject(model), size = box.getSize(new THREE.Vector3());
      model.scale.setScalar(3.2 / (size.y || 1));
      box.setFromObject(model); model.position.y -= box.min.y;
      model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      const holder = new THREE.Group(); holder.add(model);
      holder.userData = { body: holder, head: null, eyes: [], wings: [], tail: null, model: true };
      this.petRoot.remove(this.pet); this.pet = holder; this.petRoot.add(holder);
      this.rig = rig;
      if (gltf.animations && gltf.animations.length) {
        this.mixer = new THREE.AnimationMixer(model);
        const clip = gltf.animations.find(a => /idle/i.test(a.name)) || gltf.animations[0];
        this.mixer.clipAction(clip).play();
      }
    } catch (e) { console.warn('Không tải được mô hình', id, e); if (this.onModelError) this.onModelError(id, e); }
  }

  // Swap the built-in trees or mushrooms for a Meshy model, one instanced copy per spot.
  async loadProp(kind, cfg) {
    try {
      if (!this.loader) this.loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
      const src = cfg.data;
      const gltf = typeof src === 'string' ? await this.loader.loadAsync(src)
        : await new Promise((res, rej) => this.loader.parse(src.buffer.slice(src.byteOffset, src.byteOffset + src.byteLength), '', res, rej));
      let tex = null;
      if (cfg.texture) { tex = await new THREE.TextureLoader().loadAsync(cfg.texture); tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; }
      const root = gltf.scene; root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(root), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
      const s = cfg.height / (size.y || 1);
      // model space -> standing on the ground (or lift above it, for things on water), centred, cfg.height tall
      const norm = new THREE.Matrix4().makeTranslation(0, cfg.lift || 0, 0).multiply(new THREE.Matrix4().makeRotationY(cfg.yaw || 0)).multiply(new THREE.Matrix4().makeScale(s, s, s)).multiply(new THREE.Matrix4().makeTranslation(-c.x, -box.min.y - size.y * (cfg.sink || 0), -c.z));
      const list = this.spots[kind], out = new THREE.Group();
      const spot = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), m = new THREE.Matrix4(), col = new THREE.Color();
      // one instanced mesh per 16-unit patch of the map, so patches out of view (and out of the sun's shadow box) are skipped
      const cells = new Map();
      list.forEach((p, i) => { const key = Math.floor(p.x / 16) + ',' + Math.floor(p.z / 16); if (!cells.has(key)) cells.set(key, []); cells.get(key).push(i); });
      root.traverse(o => {
        if (!o.isMesh) return;
        const mat = o.material.clone(); if (tex) { mat.map = tex; mat.needsUpdate = true; }
        for (const idx of cells.values()) {
          const inst = new THREE.InstancedMesh(o.geometry, mat, idx.length);
          inst.userData.idx = idx; inst.userData.node = o.matrixWorld.clone();
          idx.forEach((i, n) => {
            const p = list[i];
            spot.compose(new THREE.Vector3(p.x, 0, p.z), q.setFromAxisAngle(up, p.ry), new THREE.Vector3(p.k, p.k, p.k));
            inst.setMatrixAt(n, m.copy(spot).multiply(norm).multiply(o.matrixWorld));
            const v = !cfg.tint ? 1 : p.dark ? 0.82 : 0.92 + ((i * 37) % 9) / 100; inst.setColorAt(n, col.setRGB(v, v, v));
          });
          inst.castShadow = true; inst.receiveShadow = true;
          inst.instanceMatrix.needsUpdate = true; if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
          inst.computeBoundingSphere();
          out.add(inst);
        }
      });
      out.userData.kind = kind; out.userData.norm = norm; out.userData.tint = cfg.tint;
      this.scene.add(out);
      occPatch(out, []);
      this.flora[kind].visible = false;
      this.propModels = this.propModels || {}; this.propModels[kind] = out;
    } catch (e) { console.warn('Không tải được mô hình cảnh vật', kind, e); }
  }

  setMood(m) { this.mood = m; this.sleeping = m === 'sleep'; }
  setEgg(egg, ready) { this.props.egg.visible = !!egg; this.eggReady = !!ready; }

  play(kind) {
    const dur = { eat: 2.4, play: 2.6, bath: 2.6, train: 2.3, sleep: 1.0, pat: 0.8, evolve: 3.2, hatch: 2.2, level: 1.6, win: 2, lose: 1.5, egg: 1.5 }[kind] || 1.5;
    this.fx = { kind, t: 0, dur, emitted: 0 };
    if (kind !== 'pat') { this.cancelGo(); this.walk.target = null; this.marker.visible = false; this.pen.rotation.y = this.yaw; this.petRoot.rotation.y = 0; this.walk.face = this.yaw; this.pen.updateMatrixWorld(); }
    const P = this.props, f = this.petRoot.position;
    P.bowl.visible = kind === 'eat'; P.ball.visible = kind === 'play'; P.tub.visible = kind === 'bath'; P.dumb.visible = kind === 'train';
    if (kind === 'eat') { P.bowl.position.set(f.x, 0, f.z + 1.35); P.bowl.userData.food.scale.setScalar(1); }
    if (kind === 'bath') P.tub.position.set(f.x, 0, f.z);
    if (kind === 'evolve' || kind === 'hatch' || kind === 'level') this.burst(kind === 'level' ? 'star' : 'sparkle', 26, 2.2);
    if (kind === 'pat') this.burst('heart', 3, 3.2);
  }

  // pos, vel and size are in pet units around the pet unless world is true.
  spawn(kind, pos, vel, life = 1.4, size = 0.45, world = false) {
    const t = this.tex[kind];
    const mat = new THREE.SpriteMaterial(t ? { map: t, transparent: true, depthWrite: false } : { color: FALLBACK[kind], transparent: true, depthWrite: false });
    if (!world) { pos = this.pen.localToWorld(pos.clone()); vel = vel.clone().applyQuaternion(this.pen.quaternion).multiplyScalar(PET_SCALE); size *= PET_SCALE; }
    const s = new THREE.Sprite(mat); s.position.copy(pos); s.scale.setScalar(size);
    this.scene.add(s);
    this.particles.push({ s, vel, life, age: 0, size, g: world ? 1 : PET_SCALE });
  }
  burst(kind, n, y = 1.8) {
    const c = this.petRoot.position;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = 0.8 + Math.random() * 1.8;
      this.spawn(kind, new THREE.Vector3(c.x, y * this.petRoot.scale.y, c.z), new THREE.Vector3(Math.cos(a) * sp, 1 + Math.random() * 2, Math.sin(a) * sp), 1.2 + Math.random() * 0.6, 0.3 + Math.random() * 0.25);
    }
  }

  // Pick a camera to suit the screen shape: wide like the design, or tall for phones.
  resize(w, h) {
    this.r.setSize(w, h, false);
    const a = w / h;
    const cam = this.camera;
    cam.aspect = a;
    if (a >= 1.15) {
      this.layout = 'wide';
      const vf = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(17)) * Math.max(1, (16 / 9) / a));
      cam.fov = Math.min(60, THREE.MathUtils.radToDeg(vf));
      this.base = { pos: new THREE.Vector3(0.2, 4.4, 13.2), look: new THREE.Vector3(1.6, 0.9, -1) };
    } else {
      this.layout = 'tall';
      cam.fov = 50;
      const hf = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(25)) * a);
      const d = Math.min(24, 7.2 / (2 * Math.tan(hf / 2)));
      this.base = { pos: new THREE.Vector3(0, 2.2 + d * 0.16, PET_POS.z + d), look: new THREE.Vector3(0, 1.0 + (1 - a) * 0.8, 0) };
    }
    cam.updateProjectionMatrix();
    this.placeCamera();
  }
  // How far out the camera can sit (0..1 of its normal distance) before a tree, house or prop gets in the way.
  camRoom(piv, off) {
    const ox = off.x, oz = off.z, len2 = ox * ox + oz * oz;
    if (len2 < 1e-6) return 1;
    let f = 1;
    for (const o of this.block) {
      const r = o.r * 1.15 + 0.2, px = o.x - piv.x, pz = o.z - piv.z;
      const t = (px * ox + pz * oz) / len2;
      if (t <= 0.08 || t > 1.15) continue;
      const cx = px - ox * t, cz = pz - oz * t;
      if (cx * cx + cz * cz < r * r) f = Math.min(f, Math.max(0.62, t - r / Math.sqrt(len2)));
    }
    return f;
  }
  placeCamera(dt = 0) {
    const { pos, look } = this.base, cam = this.camera, K = CAM_K[this.layout];
    const piv = this.camPiv, up = new THREE.Vector3(0, 1, 0);
    const base = pos.clone().sub(PET_POS).multiplyScalar(K);
    const r0 = base.length(), e0 = Math.atan2(base.y, Math.hypot(base.x, base.z));
    if (this.pitch == null) { this.pitch = this.pitchTarget = e0; }
    this.pitch += (this.pitchTarget - this.pitch) * Math.min(1, dt * 8 || 1);
    this.dist += (this.distTarget - this.dist) * Math.min(1, dt * 7 || 1);
    // direction from the pet to the camera: around by yaw, up by pitch
    const h = Math.cos(this.pitch), b0 = Math.atan2(base.x, base.z);
    const off = new THREE.Vector3(Math.sin(b0) * h, Math.sin(this.pitch), Math.cos(b0) * h).multiplyScalar(r0 * this.dist).applyAxisAngle(up, this.yaw);
    // trees and houses only get in the way when the camera is low
    const room = this.pitch > 0.75 || this.dist > 2.2 ? 1 : this.camRoom(piv, off);
    this.camZoom = this.camZoom == null || !dt ? room : this.camZoom + (room - this.camZoom) * Math.min(1, dt * (room < this.camZoom ? 6 : 2));
    off.multiplyScalar(this.camZoom);
    cam.position.copy(piv).add(off);
    if (cam.position.y < 0.35) cam.position.y = 0.35;
    // look a little ahead of the pet as designed; looking down from high up, look straight at it
    const high = THREE.MathUtils.clamp((this.pitch - e0) / (1.4 - e0), 0, 1), far = THREE.MathUtils.clamp((this.dist - 1) / 3, 0, 1);
    const lk = look.clone().sub(PET_POS).multiplyScalar(K * (1 - 0.85 * Math.max(high, far))).applyAxisAngle(up, this.yaw).add(piv);
    if (this.pitch > 1.35) cam.up.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); else cam.up.set(0, 1, 0);
    cam.lookAt(lk);
    // push the fog back and widen the sun's shadow when far away
    const d = off.length(), fog = this.scene.fog;
    if (fog) { const extra = Math.max(0, d - r0 * 1.2); fog.near = 28 + extra; fog.far = 80 + extra * 1.3; }
    const sk = THREE.MathUtils.clamp(d / (r0 * 1.6), 1, 2.8);
    if (this.sun && Math.abs(sk - this.shadowK) > 0.05) {
      this.shadowK = sk; const sc = this.sun.shadow.camera, e = 13 * sk;
      Object.assign(sc, { left: -e, right: e, top: e, bottom: -e, far: 50 + e }); sc.updateProjectionMatrix();
    }
  }
  // Tilt (dy) and zoom (factor) the camera; values are kept in a comfortable range.
  tilt(dy) { this.pitchTarget = THREE.MathUtils.clamp((this.pitchTarget ?? 0.4) + dy, 0.12, 1.5); }
  zoom(f) {
    this.distTarget = THREE.MathUtils.clamp(this.distTarget * f, 0.45, this.overview ? 24 : 4.5);
    if (this.overview && this.distTarget < 3) this.overview = false;
  }
  // Fly up to see the whole garden from above, or come back down to the pet.
  toggleOverview() {
    if (this.overview) { this.overview = false; this.distTarget = this.saved ? this.saved.d : 1; this.pitchTarget = this.saved ? this.saved.p : null; if (this.pitchTarget == null) this.pitch = null; return false; }
    this.saved = { d: this.distTarget, p: this.pitchTarget };
    this.overview = true;
    const span = Math.max((this.bounds.maxX - this.bounds.minX) / this.camera.aspect, this.bounds.maxZ - this.bounds.minZ);
    const r0 = this.base.pos.clone().sub(PET_POS).multiplyScalar(CAM_K[this.layout]).length();
    this.distTarget = THREE.MathUtils.clamp((span * 0.62) / Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) / r0, 3, 24);
    this.pitchTarget = 1.45;
    return true;
  }
  resetView() { this.overview = false; this.distTarget = 1; this.pitch = null; this.pitchTarget = null; }

  // Walk to the ground point under the screen point (nx, ny in -1..1). Returns false when off the map.
  walkTo(nx, ny) {
    this.raycaster.setFromCamera(new THREE.Vector2(nx, ny), this.camera);
    const hit = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(this.ground, hit)) return false;
    const b = this.bounds;
    if (hit.x < b.minX - 1 || hit.x > b.maxX + 1 || hit.z < b.minZ - 1 || hit.z > b.maxZ + 1) return false;
    hit.x = THREE.MathUtils.clamp(hit.x, b.minX, b.maxX); hit.z = THREE.MathUtils.clamp(hit.z, b.minZ, b.maxZ);
    this.cancelGo();
    this.walkRoute(hit.x, hit.z);
    return true;
  }
  walkHome() { if (this.rowing) { this.rowToPoint(PET_POS.x, PET_POS.z); this.marker.visible = false; return; } if (this.driving) { this.leaveBumper(PET_POS.x, PET_POS.z, true); this.marker.visible = false; return; } if (this.swimming) { this.leavePool(PET_POS.x, PET_POS.z, true); this.marker.visible = false; return; } this.cancelGo(); this.walkRoute(PET_POS.x, PET_POS.z, false); }
  setKey(k, down) { if (down) { if (!this.walk.keys.size) this.cancelGo(); this.walk.keys.add(k); this.walk.target = null; this.marker.visible = false; } else this.walk.keys.delete(k); }
  clearKeys() { this.walk.keys.clear(); }
  isHome() { return Math.hypot(this.pen.position.x - PET_POS.x, this.pen.position.z - PET_POS.z) < 3; }

  stepWalk(dt) {
    const w = this.walk, pen = this.pen.position;
    if (this.rideState) { this.stepRide(dt); this.pen.updateMatrixWorld(); this.followCam(dt); return; }
    let dx = 0, dz = 0;
    const busy = this.sleeping || (this.fx && this.fx.kind !== 'pat' && this.fx.kind !== 'dig');
    if (busy) { if (w.target) this.cancelGo(); w.target = null; }
    else if (w.keys.size) {
      const k = w.keys, f = (k.has('up') ? 1 : 0) - (k.has('down') ? 1 : 0), r = (k.has('right') ? 1 : 0) - (k.has('left') ? 1 : 0);
      const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
      dx = -f * sy + r * cy; dz = -f * cy - r * sy;
    } else if (w.target) {
      dx = w.target.x - pen.x; dz = w.target.z - pen.z;
      if (Math.hypot(dx, dz) < 0.1) {
        dx = dz = 0;
        if (w.path && w.path.length) w.target = w.path.shift();
        else {
          w.target = null; this.marker.visible = false;
          if (w.arrive) { const a = w.arrive; w.arrive = null; w.fail = null; w.face = w.arriveFace; w.idle = -4; a(); }
        }
      }
    }
    const len = Math.hypot(dx, dz);
    if (len > 0.001) {
      const step = Math.min(w.speed * dt, w.target ? len : Infinity);
      let nx = pen.x + dx / len * step, nz = pen.z + dz / len * step;
      for (let pass = 0; pass < 2; pass++) for (const o of this.block) {
        const ox = nx - o.x, oz = nz - o.z, rr = o.r + 0.3, d2 = ox * ox + oz * oz;
        if (d2 < rr * rr) { const d = Math.sqrt(d2) || 0.001; nx = o.x + ox / d * rr; nz = o.z + oz / d * rr; }
      }
      const b = this.bounds;
      nx = THREE.MathUtils.clamp(nx, b.minX, b.maxX); nz = THREE.MathUtils.clamp(nz, b.minZ, b.maxZ);
      // keep out of the pond, sliding along its edge
      if (this.inWater(nx, nz)) { if (!this.inWater(nx, pen.z)) nz = pen.z; else if (!this.inWater(pen.x, nz)) nx = pen.x; else { nx = pen.x; nz = pen.z; } }
      const moved = Math.hypot(nx - pen.x, nz - pen.z);
      if (w.target && moved < step * 0.2) { w.stuck += dt; if (w.stuck > 0.5) { w.target = null; this.marker.visible = false; this.cancelGo(true); } } else w.stuck = 0;
      pen.x = nx; pen.z = nz;
      w.moving = moved > step * 0.2; w.face = Math.atan2(dx, dz); w.idle = 0;
    } else {
      w.moving = false; w.idle += dt;
      if (w.idle > 1.5 && !busy && !this.fishing) w.face = this.yaw;
    }
    // stand on the plaza stones near home, on the grass elsewhere
    const onPlaza = Math.hypot(pen.x, pen.z) < 3.0, onBoards = this.inPond(pen.x, pen.z, 0.1) && this.onDock(pen.x, pen.z);
    pen.y += ((onPlaza ? PET_POS.y : onBoards ? DOCK.top : 0.02) - pen.y) * Math.min(1, dt * 10);
    // turn to face where it walks
    const want = w.face - this.pen.rotation.y;
    let diff = Math.atan2(Math.sin(want - this.petRoot.rotation.y), Math.cos(want - this.petRoot.rotation.y));
    this.petRoot.rotation.y += diff * Math.min(1, dt * (w.moving ? 10 : 4));
    this.pen.updateMatrixWorld();
    this.followCam(dt);
    if (this.marker.visible) { const m = this.marker; m.userData.t = (m.userData.t || 0) + dt; const k = 1 + Math.sin(m.userData.t * 6) * 0.12; m.scale.set(k, k, k); }
  }
  // The camera and the sun's shadow follow the pet.
  followCam(dt) {
    const pen = this.pen.position;
    const pivTo = this.overview ? new THREE.Vector3((this.bounds.minX + this.bounds.maxX) / 2, 0, (this.bounds.minZ + this.bounds.maxZ) / 2) : pen;
    const fast = this.rideState && this.rideState.fast && !this.overview;
    this.camPiv.lerp(pivTo, 1 - Math.pow(this.overview ? 0.15 : fast ? 0.00002 : 0.03, dt));
    this.sun.position.set(this.camPiv.x - 8, 14, this.camPiv.z + 9); this.sun.target.position.copy(this.camPiv); this.sun.target.updateMatrixWorld();
  }

  // World point just above the pet's head, for the mood bubble.
  headAnchor(v) {
    v.set(1.1, 3.9 * this.petRoot.scale.y, 0);
    return this.pen.localToWorld(v);
  }
  // Turn the camera around the pet, all the way round.
  drag(dx, dy = 0) { this.yawTarget -= dx * 0.008; if (dy) this.tilt(dy * 0.006); this.dragging = true; }
  turn(rad) { this.yawTarget += rad; }
  setTurnKey(dir, down) { this.turnKeys = this.turnKeys || new Set(); if (down) this.turnKeys.add(dir); else this.turnKeys.delete(dir); }

  // ---------- map ----------
  mapInfo() {
    const p = this.pen.position;
    return { bounds: this.bounds, npcs: this.crowd ? this.crowd.dots() : [], x: p.x, z: p.z, heading: this.pen.rotation.y + this.petRoot.rotation.y, yaw: this.yaw, target: this.marker.visible ? this.marker.position : null };
  }
  // A top-down picture of the map, w x h RGBA pixels, top row first (north up).
  renderMap(w, h) {
    const b = this.bounds, m = 1.5;
    const cam = new THREE.OrthographicCamera(b.minX - m, b.maxX + m, -(b.minZ - m), -(b.maxZ + m), 1, 200);
    cam.position.set(0, 80, 0); cam.up.set(0, 0, -1); cam.lookAt(0, 0, 0);
    const rt = new THREE.WebGLRenderTarget(w, h); rt.texture.colorSpace = THREE.SRGBColorSpace;
    const fog = this.scene.fog, hidden = [this.pen, this.marker, this.props.egg, ...(this.crowd ? this.crowd.list.flatMap(N => [N.g, N.tag].filter(Boolean)) : [])].filter(o => o.visible);
    this.scene.fog = null; hidden.forEach(o => { o.visible = false; });
    const sun = this.sun.position.clone(), tgt = this.sun.target.position.clone();
    this.r.setRenderTarget(rt); this.r.render(this.scene, cam); this.r.setRenderTarget(null);
    const px = new Uint8Array(w * h * 4); this.r.readRenderTargetPixels(rt, 0, 0, w, h, px);
    this.scene.fog = fog; hidden.forEach(o => { o.visible = true; });
    this.sun.position.copy(sun); this.sun.target.position.copy(tgt);
    rt.dispose();
    const out = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) out.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
    return { w, h, data: out, x0: b.minX - m, x1: b.maxX + m, z0: b.minZ - m, z1: b.maxZ + m };
  }
  // Send the pet to a map point (from the minimap).
  walkToPoint(x, z) {
    const b = this.bounds;
    x = THREE.MathUtils.clamp(x, b.minX, b.maxX); z = THREE.MathUtils.clamp(z, b.minZ, b.maxZ);
    this.cancelGo();
    this.walkRoute(x, z);
  }
  release() { this.dragging = false; }

  hitPet(nx, ny) {
    this.raycaster.setFromCamera(new THREE.Vector2(nx, ny), this.camera);
    return this.raycaster.intersectObject(this.petRoot, true).length > 0;
  }

  update(dt) {
    this.t += dt; const t = this.t;
    if (this.turnKeys && this.turnKeys.size) this.yawTarget += ((this.turnKeys.has('l') ? 1 : 0) - (this.turnKeys.has('r') ? 1 : 0)) * dt * 2.2;
    this.yaw += (this.yawTarget - this.yaw) * Math.min(1, dt * 8);
    this.animateRides(dt, t);
    this.stepWalk(dt);
    this.placeCamera(dt);
    this.updateOcc();
    this.stepFishing(dt);
    this.stepPondFish(dt);
    this.stepWakes(dt);
    if (this.crowd) this.crowd.update(dt);
    this.stepFlyers(dt);
    for (const pl of this.plots) if (pl.status === 'ready' && Math.random() < dt * 1.6) this.spawn('sparkle', new THREE.Vector3(pl.p.x + (Math.random() - 0.5) * 1.8, 0.7 + Math.random() * 0.4, pl.p.z + (Math.random() - 0.5) * 1.4), new THREE.Vector3(0, 0.5, 0), 1.0, 0.2, true);
    if (this.ww) this.ww.rotation.z -= dt * 0.5;
    if (this.mixer) this.mixer.update(dt);
    this.animatePet(dt, t);
    // aura and egg
    if (this.props.aura.visible) { this.props.aura.rotation.y += dt * 0.8; this.props.aura.userData.mat.opacity = 0.55 + Math.sin(t * 3) * 0.25; }
    if (this.props.egg.visible) {
      const e = this.props.egg;
      e.rotation.z = this.eggReady ? Math.sin(t * 14) * 0.12 * (Math.sin(t * 1.5) > 0.3 ? 1 : 0.15) : Math.sin(t * 1.2) * 0.03;
      const K = PET_SCALE;
      if (this.eggReady && Math.random() < dt * 2) this.spawn('sparkle', e.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * K, 1.2 * K, 0.3 * K)), new THREE.Vector3(0, 0.6 * K, 0), 1, 0.25 * K, true);
    }
    if (this.stage >= 3 && Math.random() < dt * 1.5) {
      const c = this.petRoot.position;
      this.spawn('sparkle', new THREE.Vector3(c.x + (Math.random() - 0.5) * 2.4, 0.5 + Math.random() * 2.5, c.z + (Math.random() - 0.5) * 1.5), new THREE.Vector3(0, 0.4, 0), 1.2, 0.18);
    }
    if (this.sleeping && Math.random() < dt * 0.9) {
      const c = this.petRoot.position;
      this.spawn('z', new THREE.Vector3(c.x + 0.6, 3.0 * this.petRoot.scale.y, c.z + 0.4), new THREE.Vector3(0.35, 0.55, 0), 2.2, 0.35);
    }
    // particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      p.s.position.addScaledVector(p.vel, dt);
      p.vel.y -= (p.s.material.map === this.tex.bubble || p.s.material.map === this.tex.z ? -0.2 : 1.4) * dt * p.g;
      const k = p.age / p.life;
      p.s.material.opacity = k < 0.8 ? 1 : (1 - k) / 0.2;
      p.s.scale.setScalar(p.size * (k < 0.15 ? k / 0.15 : 1));
      if (p.age >= p.life) { this.scene.remove(p.s); p.s.material.dispose(); this.particles.splice(i, 1); }
    }
  }

  animatePet(dt, t) {
    if (!this.pet) return;
    const ud = this.pet.userData, root = this.pet, body = ud.body;
    const fx = this.fx; let kind = null, p = 0;
    if (fx) { fx.t += dt; p = fx.t / fx.dur; kind = fx.kind; if (p >= 1) { this.endFx(fx); this.fx = null; kind = null; } }
    const sad = this.mood === 'sad', happy = this.mood === 'happy';
    // reset
    root.position.set(0, 0, 0); root.rotation.set(0, 0, 0); root.scale.set(1, 1, 1);
    const breath = this.sleeping ? Math.sin(t * 1.4) : Math.sin(t * 2.4);
    if (!ud.model) body.scale.set(1, 1 + breath * 0.018, 1); else body.position.y = Math.max(0, breath * 0.03);
    if (ud.head) {
      ud.head.rotation.set(sad ? 0.18 : 0, Math.sin(t * 0.5) * 0.12, Math.sin(t * 0.8) * 0.05);
      if (this.sleeping) ud.head.rotation.set(0.38, 0.25, 0.15);
    }
    if (ud.tail) ud.tail.rotation.set(0, Math.sin(t * (happy ? 7 : sad ? 1.6 : 4)) * (sad ? 0.08 : happy ? 0.4 : 0.25), Math.sin(t * 2) * 0.05);
    ud.wings.forEach((w, i) => { const s = i ? 1 : -1; w.rotation.z = w.userData.rz + s * (Math.sin(t * (this.sleeping ? 0.8 : 2.4)) * 0.08 + (happy ? 0.05 : 0)); });
    // blinking
    let eyeY = 1;
    if (this.sleeping) eyeY = 0.08;
    else {
      this.nextBlink -= dt;
      if (this.nextBlink <= 0) { this.blinkT = 0; this.nextBlink = 2 + Math.random() * 3.5; }
      if (this.blinkT >= 0) {
        this.blinkT += dt; const b = this.blinkT;
        eyeY = b < 0.07 ? 1 - (b / 0.07) * 0.9 : b < 0.14 ? 0.1 + ((b - 0.07) / 0.07) * 0.9 : 1;
        if (b >= 0.14) this.blinkT = -1;
      }
    }
    ud.eyes.forEach(e => e.scale.set(1, eyeY, 1));
    // effects
    const c = this.petRoot.position;
    const emit = (every, fn) => { if (fx && fx.t - fx.emitted >= every) { fx.emitted = fx.t; fn(); } };
    if (kind === 'eat') {
      if (ud.head) ud.head.rotation.x = 0.35 + Math.abs(Math.sin(fx.t * 9)) * 0.25;
      root.position.z = 0.15;
      this.props.bowl.userData.food.scale.setScalar(Math.max(0.01, 1 - p));
      emit(0.22, () => this.spawn('crumb', new THREE.Vector3(c.x + (Math.random() - 0.5) * 0.6, 0.6, c.z + 1.3), new THREE.Vector3((Math.random() - 0.5), 1.2, 0.3), 0.6, 0.12));
    } else if (kind === 'play') {
      const hop = Math.abs(Math.sin(fx.t * Math.PI * 1.6));
      root.position.y = hop * 0.9; root.rotation.y = p > 0.55 ? (p - 0.55) / 0.45 * Math.PI * 2 : 0;
      const bt = fx.t * 2.4;
      this.props.ball.position.set(c.x + Math.sin(bt) * 1.8, 0.32 + Math.abs(Math.sin(bt * 2.2)) * 1.4, c.z + 1.2 + Math.cos(bt) * 0.5);
      this.props.ball.rotation.x += dt * 8;
      emit(0.35, () => this.spawn('note', new THREE.Vector3(c.x + (Math.random() - 0.5) * 1.5, 2.8, c.z), new THREE.Vector3((Math.random() - 0.5) * 0.5, 0.8, 0), 1.2, 0.35));
    } else if (kind === 'bath') {
      root.rotation.y = Math.sin(fx.t * 12) * 0.18 * (1 - p);
      root.position.y = 0.12;
      emit(0.09, () => this.spawn('bubble', new THREE.Vector3(c.x + (Math.random() - 0.5) * 2.2, 0.6 + Math.random() * 2, c.z + (Math.random() - 0.3) * 1.2), new THREE.Vector3((Math.random() - 0.5) * 0.3, 0.5, 0), 1.6, 0.2 + Math.random() * 0.3));
      if (p > 0.8) emit(0.05, () => this.spawn('drop', new THREE.Vector3(c.x + (Math.random() - 0.5) * 2, 2, c.z), new THREE.Vector3((Math.random() - 0.5) * 3, 1.5, (Math.random() - 0.5) * 2), 0.8, 0.18));
    } else if (kind === 'train') {
      const hop = Math.abs(Math.sin(fx.t * Math.PI * 3));
      root.position.y = hop * 0.45; root.scale.set(1 + (1 - hop) * 0.06, 1 - (1 - hop) * 0.08, 1 + (1 - hop) * 0.06);
      this.props.dumb.position.set(c.x, 2.6 * this.petRoot.scale.y + Math.sin(fx.t * 9.4) * 0.35, c.z + 0.9);
      this.props.dumb.rotation.z = Math.sin(fx.t * 4) * 0.2;
      emit(0.3, () => this.spawn('star', new THREE.Vector3(c.x + (Math.random() - 0.5) * 2, 1.5, c.z + 0.5), new THREE.Vector3((Math.random() - 0.5) * 2, 2, 0), 0.9, 0.3));
    } else if (kind === 'dig') {
      root.position.y = Math.abs(Math.sin(p * Math.PI * 2)) * 0.5; if (ud.head) ud.head.rotation.x = 0.3;
    } else if (kind === 'pat') {
      root.position.y = Math.sin(p * Math.PI) * 0.35; root.scale.set(1 + Math.sin(p * Math.PI) * 0.05, 1 - Math.sin(p * Math.PI) * 0.03, 1);
    } else if (kind === 'evolve') {
      root.position.y = Math.sin(p * Math.PI) * 1.2; root.rotation.y = p * Math.PI * 4;
      emit(0.06, () => this.spawn('sparkle', new THREE.Vector3(c.x + (Math.random() - 0.5) * 3, Math.random() * 4, c.z + (Math.random() - 0.5) * 2), new THREE.Vector3(0, 1, 0), 1, 0.3));
    } else if (kind === 'hatch' || kind === 'level' || kind === 'win') {
      root.position.y = Math.abs(Math.sin(fx.t * Math.PI * 2)) * 0.6;
      if (kind === 'win') emit(0.15, () => this.spawn('star', new THREE.Vector3(c.x, 3, c.z), new THREE.Vector3((Math.random() - 0.5) * 3, 2, 0), 1, 0.35));
    } else if (kind === 'lose') {
      if (ud.head) ud.head.rotation.x = 0.4; root.rotation.y = Math.sin(fx.t * 3) * 0.2;
    }
    if (!kind && this.walk.moving && this.rig && this.rig.c.gait === 'hop') {
      // hops: up and forward, nose up on take-off and down on landing
      const ph = t * 7, q = (ph % Math.PI) / Math.PI;
      root.position.y += Math.sin(q * Math.PI) * 0.5; root.rotation.x = 0.1 - Math.cos(q * Math.PI) * 0.12; root.rotation.z = 0;
    } else if (!kind && this.walk.moving) {
      const ph = t * 11;
      root.position.y += Math.abs(Math.sin(ph)) * (this.rig ? 0.2 : 0.32); root.rotation.z = Math.sin(ph) * 0.07; root.rotation.x = 0.1;
      ud.wings.forEach((wg, i) => { wg.rotation.z = wg.userData.rz + Math.sin(ph * 1.6) * 0.35 * (i % 2 ? -1 : 1); });
    }
    this.bodyTilt(dt, root);
    if (this.rig) this.poseModel(dt, t, kind, fx);
    if (!kind && happy && Math.random() < dt * 0.25) this.spawn('heart', new THREE.Vector3(c.x + (Math.random() - 0.5), 3.4 * this.petRoot.scale.y, c.z), new THREE.Vector3(0, 0.6, 0), 1.4, 0.32);
  }

  // Lying down in the water or on a lounger: the whole body leans, turning about its middle in the water
  // (crawl: belly down, face forward; float: on its back) or about the hips on the lounger.
  bodyTilt(dt, root) {
    const st = this.rideState;
    let a = 0, pivot = 1.35;
    const inWater = st && (st.id === 'pool' ? st.phase !== 'on' && st.phase !== 'off' : st.phase === 'swim' || st.phase === 'splash');
    if (inWater) {
      // moving: swim belly down; still for a moment: float on the back
      const moving = st.phase !== 'free' || this.walk.moving;
      this.stillT = moving ? 0 : (this.stillT || 0) + dt;
      this.swimStyle = this.stillT > 1.2 ? 'float' : 'crawl';
      a = this.swimStyle === 'float' ? -1.35 : 1.15;
    } else this.swimStyle = null;
    if (st && st.id === 'lounger' && st.phase === 'ride') { a = -1.25; pivot = 0.55; }
    this.lean = (this.lean || 0) + (a - (this.lean || 0)) * Math.min(1, dt * 4);
    if (Math.abs(this.lean) < 0.005) return;
    const ta = this.lean, P = st && st.id === 'lounger' ? 0.55 : pivot;
    root.rotation.x += ta;
    root.position.y += P - P * Math.cos(ta); root.position.z -= P * Math.sin(ta);
    // in the water the crawl dips and rises with each stroke
    if (inWater) root.position.y += Math.sin(this.t * (this.swimStyle === 'crawl' ? 8 : 2)) * (this.swimStyle === 'crawl' ? 0.06 : 0.04);
  }

  // Moves the bones of a rigged model: steps, paws, head, ears and tail.
  poseModel(dt, t, kind, fx) {
    const st = this.rideState;
    let ride = null, swim = false, climb = false, walk = !kind && this.walk.moving;
    if (st) {
      walk = false;
      if (st.id === 'lounger') { if (st.phase === 'ride') ride = 'lie'; else walk = true; }
      else if (st.id === 'bumper') { if (st.phase === 'free') ride = 'drive'; else walk = true; }
      else if (st.id === 'boat') { if (st.phase === 'free') ride = 'row'; else walk = true; }
      else if (st.id === 'pool' || st.phase === 'swim' || st.phase === 'splash') swim = st.phase !== 'on' && st.phase !== 'off';
      else if (st.phase === 'climb') climb = true;
      else if (st.south && (st.phase === 'ride' || st.phase === 'top')) ride = 'fast';
      else if (st.phase === 'ride') ride = 'sit';
      else walk = true;
      if (st.id === 'pool' && (st.phase === 'on' || st.phase === 'off')) { swim = false; walk = true; }
    }
    if (swim) swim = this.swimStyle || 'crawl';
    poseRig(this.rig, { t, dt, walk, walkPh: t * (this.rig.c.gait === 'hop' ? 7 : 11), climb, ride, swim, rowPh: st && st.id === 'boat' ? st.rowPh : 0, fishing: !st && !kind && this.fishing ? this.fishing.phase : null, kind: st ? null : kind, ft: fx ? fx.t : 0, p: fx ? fx.t / fx.dur : 0, sleeping: this.sleeping, sad: this.mood === 'sad', happy: this.mood === 'happy' });
  }

  endFx(fx) {
    const P = this.props;
    P.bowl.visible = P.ball.visible = P.tub.visible = P.dumb.visible = false;
    if (['eat', 'play', 'bath', 'train', 'win', 'hatch'].includes(fx.kind)) this.burst('heart', 4, 3);
  }

  // keep the see-through tube on the line from the camera to the pet's middle
  updateOcc() {
    const pet = this.petRoot.getWorldPosition(OCC.uOccPet.value); pet.y += 0.5;
    const cam = OCC.uOccCam.value.copy(this.camera.position);
    const len = cam.distanceTo(pet);
    OCC.uOccTMax.value = len > 1.5 ? 1 - 0.85 / len : 0;
    OCC.uOccR.value = this.overview ? 0.9 : 1.25;
    OCC.uOccOn.value = this.occOff ? 0 : 1;
  }

  render() { this.r.render(this.scene, this.camera); }
}

export function makeRenderer(canvas, low) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: !low, powerPreference: 'high-performance' });
  r.setPixelRatio(Math.min(window.devicePixelRatio || 1, low ? 1.25 : 2));
  r.shadowMap.enabled = true;
  r.shadowMap.type = low ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.05;
  return r;
}
