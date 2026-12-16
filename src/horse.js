// The rocking horses in the play corner of the home island (HORSES in island.js): the child climbs on the big
// one, the pet on the small one beside it, and both rock on their curved feet. A "mod" for Rides (rides.js),
// like the ones in islerides.js.
// The model (made in Meshy, one piece) is 1.9 tall with its head toward -x. Its rocker is close to a circle of
// radius 1.32 with its centre at (0.01, 0.36), so rocking it rolls the whole horse along the ground on that circle.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { HORSES, standY } from './island.js';
import { SCENE_MODELS } from './models.js';

const PI = Math.PI;
const FILE = { bottom: -0.953, cx: 0.009, cy: 0.36, R: 1.321, saddle: [0.3, 0.1] };
const AMP = 0.24, SPEED = 2.7;   // how far it rocks (radians) and how fast while ridden

export class HorseMod {
  constructor(stage, parent) {
    this.st = stage;
    this.horses = HORSES.map((h, i) => {
      const s = h.s, base = new THREE.Group(), rock = new THREE.Group(), body = new THREE.Group();
      base.position.set(h.x, standY(h.x, h.z), h.z); base.rotation.y = h.h + PI / 2; // the model's -x turned to h
      base.add(rock); rock.add(body); body.scale.setScalar(s); body.position.y = -FILE.bottom * s;
      // where the rider sits: the top of the saddle, facing the head
      const seat = new THREE.Object3D(); seat.position.set(FILE.saddle[0] * s, (FILE.saddle[1] - FILE.bottom) * s, 0); seat.rotation.y = -PI / 2; rock.add(seat);
      parent.add(base);
      return { h, i, s, base, rock, body, seat, ang: 0, amp: 0, ph: i * 1.3 };
    });
    this.ready = this.load(); this.npc = null; this._up = new THREE.Vector3();
  }
  async load() {
    const M = SCENE_MODELS.horse; if (!M.data) return;
    try {
      const loader = this.st.loader || (this.st.loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder));
      const src = M.data;
      const gltf = await new Promise((res, rej) => loader.parse(src.buffer.slice(src.byteOffset, src.byteOffset + src.byteLength), '', res, rej));
      let tex = null;
      if (typeof M.texture === 'string') { tex = await new THREE.TextureLoader().loadAsync(M.texture); tex.flipY = false; }
      else if (M.texture) { tex = new THREE.DataTexture(M.texture.rgba, M.texture.size, M.texture.size, THREE.RGBAFormat); tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true; }
      if (tex) { tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; }
      for (const H of this.horses) {
        const m = gltf.scene.clone(true);
        m.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); if (tex) o.material.map = tex; o.material.needsUpdate = true; o.castShadow = true; o.receiveShadow = true; } });
        H.body.add(m); H.model = m;
      }
    } catch (e) { console.warn('Không tải được ngựa bập bênh', e); }
  }
  rides() {
    const H = this.horses.find(h => !h.h.pet), h = H.h;
    // get on from the side nearer the camera's usual view (south of the horse)
    const sx = Math.cos(h.h), sz = -Math.sin(h.h);
    return [{ id: 'horse', name: 'ngựa bập bênh', label: 'Cưỡi ngựa bập bênh', entry: [h.x - sx * 1.0, h.z - sz * 1.0], r: 1.3, face: h.h, hit: this.horses.map(x => x.base) }];
  }
  board(on) {
    const G = this.horses.find(h => !h.h.pet), P = this.horses.find(h => h.h.pet);
    on.girl = G.seat; on.pet = P ? P.seat : null; on.pose = 'horse'; on.petPose = 'horse'; on.lerp = 0.7; on.petDrop = 0.12;
  }
  step() { return false; }
  exit(on, r) { return { x: r.entry[0], z: r.entry[1], face: r.face }; }
  // every frame: the horses rock while ridden and settle when left
  update(dt, on) {
    // a child of the crowd (crowd.js) on the big horse rocks it the same way
    const kid = this.npc && this.npc.state === 'horse';
    for (const H of this.horses) {
      const ridden = on || (kid && !H.h.pet);
      const want = ridden ? AMP * (H.h.pet ? 0.85 : 1) : 0;
      H.amp += (want - H.amp) * Math.min(1, dt * (ridden ? 1.5 : 0.8));
      H.ph += dt * SPEED * (H.h.pet ? 1.08 : 1);
      const a = H.amp * Math.sin(H.ph);
      if (Math.abs(a - H.ang) < 1e-5 && !ridden) continue;
      H.ang = a; this.roll(H, a);
    }
    if (on) on.rock = this.tip(false);
  }
  // roll the horse on its rocker by angle a (about the model's own z): the circle's centre moves along the ground
  roll(H, a) {
    const s = H.s, cx = FILE.cx * s, cy = (FILE.cy - FILE.bottom) * s, R = FILE.R * s;
    const c = Math.cos(a), sn = Math.sin(a);
    // p' = Rz(a)(p - C) + C + (-R a, 0, 0)
    H.rock.rotation.z = a;
    H.rock.position.set(cx - (c * cx - sn * cy) - R * a, cy - (sn * cx + c * cy), 0);
  }
  // for the children of the crowd: whether the big horse is free, where to get on, and the rider placed on the saddle
  npcFree() { return !this.npc && !(this.st.rides && this.st.rides.on && this.st.rides.on.r.id === 'horse'); }
  npcEntry() { return this.rides()[0].entry; }
  npcSeat(obj) {
    const H = this.horses.find(h => !h.h.pet); H.base.updateMatrixWorld(true);
    H.seat.getWorldPosition(obj.position); H.seat.getWorldQuaternion(obj.quaternion);
    obj.position.add(this._up.set(0, 1, 0).applyQuaternion(obj.quaternion).multiplyScalar(-0.5));
  }
  // how far the horse is tipped now, for the rider's pose (the head end going down is positive)
  tip(pet) { const H = this.horses.find(h => !!h.h.pet === !!pet); return H ? H.ang : 0; }
}
