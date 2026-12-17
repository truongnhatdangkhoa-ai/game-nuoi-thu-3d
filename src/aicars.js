// The other children's cars: copies of the red car (car.js) in other colours, each driven round an island's ring
// road (roads.js) by one of the children (crowd.js), keeping to the right. A car slows and waits for whatever is
// ahead of it on the road: the girl, her pet, her own car, another car, a child, the train at a level crossing.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { BLOCK, ZONES, standY } from './island.js';
import { RING_PATHS, pathAt } from './roads.js';
import { SCENE_MODELS } from './models.js';
import { CAR_FILE } from './car.js';

const PI = Math.PI;
// which ring, which way round (+1: as the ring's points go), the hue turn of the car's colours, where it starts
export const AI_CARS = [
  { ring: 'home', dir: 1, hue: 3.6, at: 0.1 },
  { ring: 'home', dir: -1, hue: 2.1, at: 0.6 },
  { ring: 'park', dir: 1, hue: 4.6, at: 0.3 },
  { ring: 'fish', dir: -1, hue: 1.1, at: 0.5 },
  { ring: 'snow', dir: 1, hue: 0.6, at: 0.8 },
  { ring: 'farm', dir: -1, hue: 5.4, at: 0.2 },
];
export const AI_LOW = 3;            // how many on 'low' quality
export const LANE = 1.15;           // to the right of the road's middle
const TOP = 5.2, ACC = 2.2, BRAKE = 7, GAP = 2.4;
const SHOW = 80;                    // drawn within this far of the camera

// turn a material's colours round the colour wheel (the red car becomes blue, green, yellow ...)
export function hueTurn(m, a) {
  m.onBeforeCompile = sh => {
    sh.uniforms.uHue = { value: a };
    sh.fragmentShader = 'uniform float uHue;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      { const vec3 k = vec3(0.57735); float ca = cos(uHue); diffuseColor.rgb = diffuseColor.rgb * ca + cross(k, diffuseColor.rgb) * sin(uHue) + k * dot(k, diffuseColor.rgb) * (1.0 - ca); diffuseColor.rgb = max(diffuseColor.rgb, 0.0); }`);
  };
  m.customProgramCacheKey = () => 'hueTurn';
}

const _a = {};
export class AICars {
  constructor(stage, low) {
    this.st = stage;
    this.group = new THREE.Group(); this.group.name = 'aiCars';
    this.cars = (low ? AI_CARS.slice(0, AI_LOW) : AI_CARS).map((c, i) => {
      const P = RING_PATHS.find(R => R.id === c.ring).path;
      const root = new THREE.Group(); root.name = 'aiCar' + i; this.group.add(root);
      const body = new THREE.Group(); body.rotation.y = PI / 2; root.add(body);
      const seat = new THREE.Object3D(); seat.position.set(...CAR_FILE.driver); seat.rotation.y = -PI / 2; body.add(seat);
      // the steering wheel (her hands go on it), as on the red car
      const W = CAR_FILE.wheel, wheelG = new THREE.Group(); wheelG.position.set(...W.at); wheelG.rotation.set(-W.tilt, PI / 2, 0, 'YXZ'); body.add(wheelG);
      const spin = new THREE.Group(); spin.userData.r = W.r; wheelG.add(spin);
      spin.add(new THREE.Mesh(new THREE.TorusGeometry(W.r, 0.024, 8, 24), new THREE.MeshStandardMaterial({ color: 0x2b2b30, roughness: 0.55 })));
      const blocks = [{ x: 1e6, z: 1e6, r: 1.15, aicar: true }, { x: 1e6, z: 1e6, r: 1.15, aicar: true }];
      return { ...c, P, s: c.at * P.len, v: 0, root, body, seat, spin, blocks, wheels: [], rollA: 0, driver: null };
    });
    this.blocks = this.cars.flatMap(c => c.blocks);
    this.blocksIn = false;
    for (const c of this.cars) this.place(c, 0);
    this.ready = this.load().catch(e => console.warn('Không tải được xe của các bạn', e));
  }
  async load() {
    const M = SCENE_MODELS.car; if (!M || !M.data) return;
    const loader = this.st.loader || (this.st.loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder));
    const src = M.data;
    const gltf = await new Promise((res, rej) => loader.parse(src.buffer.slice(src.byteOffset, src.byteOffset + src.byteLength), '', res, rej));
    let tex = null;
    if (typeof M.texture === 'string') { tex = await new THREE.TextureLoader().loadAsync(M.texture); tex.flipY = false; }
    else if (M.texture) { tex = new THREE.DataTexture(M.texture.rgba, M.texture.size, M.texture.size, THREE.RGBAFormat); tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true; }
    if (tex) tex.colorSpace = THREE.SRGBColorSpace;
    for (const c of this.cars) {
      const m = gltf.scene.clone(true), mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5, metalness: 0.05 });
      hueTurn(mat, c.hue);
      m.traverse(o => { if (o.isMesh) { o.material = mat; o.castShadow = !this.st.low; o.receiveShadow = true; } });
      c.body.add(m); c.body.updateMatrixWorld(true);
      for (const [name, at] of Object.entries(CAR_FILE.axles)) {
        const w = m.getObjectByName(name); if (!w) continue;
        const roll = new THREE.Group(); roll.position.set(...at); c.body.add(roll); roll.updateMatrixWorld(true);
        roll.attach(w); c.wheels.push(roll);
      }
    }
  }
  // a child at the wheel of each car (the crowd's models, once they have loaded)
  seatDrivers(crowd) {
    if (!crowd || !crowd.addDriver) return;
    this.cars.forEach((c, i) => { c.driver = crowd.addDriver(c.seat, c.spin, i); });
  }
  update(dt) {
    if (!this.blocksIn) {
      // join the lists of things in the way (after the walkers' maps were made)
      this.blocksIn = true; BLOCK.push(...this.blocks); for (const zn of ZONES) zn.hook.block.push(...this.blocks);
    }
    dt = Math.min(dt, 0.05);
    const S = this.st, cam = S.leadObj ? S.leadObj().position : null;
    // what is about: the girl and her pet, her car, the train, the children, the other cars
    const pts = [];
    const on = S.rides && S.rides.on;
    if (S.player && !(on && on.r.id === 'car')) pts.push(S.player.position);
    if (S.pen) pts.push(S.pen.position);
    if (S.car && S.car.blocks) pts.push(...S.car.blocks);
    if (S.trainMod && S.trainMod.blocks) pts.push(...S.trainMod.blocks);
    if (S.crowd && S.crowd.kids) for (const k of S.crowd.kids) if (k.state !== 'drive') pts.push(k);
    if (S.kids && S.kids.kids) pts.push(...S.kids.kids);
    for (const c of this.cars) {
      const look = 3 + c.v * 1.2 + GAP;
      pathAt(c.P, c.s, _a);
      const h = c.dir > 0 ? _a.h : _a.h + PI, fx = Math.sin(h), fz = Math.cos(h), rx = -Math.cos(h), rz = Math.sin(h);
      const x = _a.x + rx * LANE, z = _a.z + rz * LANE;
      let stop = false;
      const ahead = p => { const dx = p.x - x, dz = p.z - z, f = dx * fx + dz * fz, l = dx * rx + dz * rz; return f > 0 && f < look && Math.abs(l) < 1.9; };
      for (const p of pts) if (p && ahead(p)) { stop = true; break; }
      if (!stop) for (const o of this.cars) if (o !== c && o.blocks.some(ahead)) { stop = true; break; }
      const goal = stop ? 0 : TOP;
      c.v = goal > c.v ? Math.min(goal, c.v + ACC * dt) : Math.max(goal, c.v - BRAKE * dt);
      c.s = ((c.s + c.dir * c.v * dt) % c.P.len + c.P.len) % c.P.len;
      this.place(c, dt);
      if (cam) c.root.visible = Math.hypot(c.root.position.x - cam.x, c.root.position.z - cam.z) < SHOW;
    }
  }
  place(c, dt) {
    pathAt(c.P, c.s, _a);
    const h = c.dir > 0 ? _a.h : _a.h + PI, x = _a.x - Math.cos(h) * LANE, z = _a.z + Math.sin(h) * LANE;
    // heading smoothed a little so the car turns gently round the ring
    c.h = c.h == null ? h : c.h + Math.atan2(Math.sin(h - c.h), Math.cos(h - c.h)) * Math.min(1, dt * 6 || 1);
    c.root.position.set(x, standY(x, z) + 0.02, z); c.root.rotation.set(0, c.h, 0);
    c.rollA += c.v * dt / CAR_FILE.R;
    for (const w of c.wheels) w.rotation.z = c.rollA;
    c.root.updateMatrixWorld(true);
    const sn = Math.sin(c.h), cs = Math.cos(c.h);
    c.blocks[0].x = x + sn * 0.95; c.blocks[0].z = z + cs * 0.95; c.blocks[1].x = x - sn * 0.95; c.blocks[1].z = z - cs * 0.95;
  }
}
