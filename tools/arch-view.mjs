// Pictures of the archery field: the gate, the range, the pet drawing the bow and arrows in the targets.
// Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/arch-view.mjs [outPrefix] [pet]
import fs from 'fs';
import * as THREE from 'three';
import { makeRenderer } from './glr.mjs';
import { PET_MODELS } from '../src/models.js';
import { ARCH } from "../src/archery.js";
import { bake } from './rig-bake.mjs';
globalThis.self ??= globalThis;
globalThis.ProgressEvent ??= class extends Event { constructor(t, o = {}) { super(t); Object.assign(this, o); } };
const [pre = '/tmp/av', pet = 'hamster'] = process.argv.slice(2), w = 960, h = 540;
const dir = new URL('../assets/models/', import.meta.url).pathname;
const { Stage } = await import('../src/scene3d.js');
const R = makeRenderer(THREE, w, h, 1);
const orig = console.error; console.error = () => {};
const st = new Stage(R.r, { crowd: false });
console.error = orig;
st.setPet(pet, { stage: 1 }); st.resize(w, h);
if (PET_MODELS[pet] && fs.existsSync(dir + pet + '.glb')) {
  const oe = console.error; console.error = () => {};
  await st.loadModel(pet, new Uint8Array(fs.readFileSync(dir + pet + '.glb')), PET_MODELS[pet].rig); console.error = oe;
  const tr = process.env.TEX || '/tmp/_tex_raw.rgba';
  if (st.rig && fs.existsSync(tr)) { const t = new THREE.DataTexture(new Uint8Array(fs.readFileSync(tr)), 1024, 1024); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; st.rig.mesh.material.map = t; st.rig.mesh.material.needsUpdate = true; }
}
const run = (n, c) => { let i = 0; for (; i < n && !(c && c()); i++) st.update(1 / 30); return i; };
const shot = name => { if (st.rig) bake(THREE, st.rig); fs.writeFileSync(`${pre}-${name}.png`, R.png(st.scene, st.camera)); };
const cam2 = new THREE.PerspectiveCamera(40, w / h, 0.05, 400);
const close = (name, pos, look) => { if (st.rig) bake(THREE, st.rig); cam2.position.set(...pos); cam2.lookAt(...look); fs.writeFileSync(`${pre}-${name}.png`, R.png(st.scene, cam2)); };
const f = v => v.toFixed(2), P = () => st.pen.position;
console.log('setZone', st.setZone('archery'), f(P().x), f(P().z));
run(30); shot('arrive');
close('gate', [0, 6, 140], [0, 2, 175]);
close('range', [0, 16, 160], [0, 0, 205]);
close('side', [-48, 14, 200], [0, 0, 200]);
// tap a target: the pet walks to the lane mark
st.archLane = 2;
let arrived = false, failed = false;
st.goRide('archery', () => { arrived = true; }, () => { failed = true; });
const steps = run(900, () => arrived || failed);
console.log('walk to line', arrived, failed, steps, f(P().x), f(P().z));
const hits = []; st.onArrow = i => hits.push(i);
let done = null; st.startRide('archery', s => { done = s; });
run(20); shot('aim');
// aim at each lane's target, then a balloon and the moving one
const T = st.arch.targets;
const fire = (pt, name) => { st.archTo({ kind: 'target', point: pt }); run(14); if (name) { shot(name + '-draw'); close(name + '-pet', [P().x + 2.2, 1.0, P().z + 1.2], [P().x, 0.45, P().z]); close(name + '-petl', [P().x - 2.0, 0.9, P().z + 1.0], [P().x, 0.45, P().z]); close(name + '-petb', [P().x - 0.6, 1.1, P().z - 2.0], [P().x, 0.5, P().z]); console.log('bow', JSON.stringify(st.props.bow.position), st.props.bow.visible, JSON.stringify(st.props.bow.getWorldPosition(new THREE.Vector3()))); } run(10); if (name) shot(name + '-fly'); run(60); };
fire(T[2].face.getWorldPosition(new THREE.Vector3()), 'lane2');
for (const i of [0, 1, 3, 4]) fire(T[i].face.getWorldPosition(new THREE.Vector3()));
const b = st.arch.balloons[3]; st.archTo({ kind: 'balloon', b, point: b.g.getWorldPosition(new THREE.Vector3()) }); run(84);
fire(T[5].face.getWorldPosition(new THREE.Vector3()));
// keys: turn right a little and shoot with fire
st.setKey('right', true); run(20); st.setKey('right', false); st.archFire(); run(40); shot('keys');
fire(T[2].face.getWorldPosition(new THREE.Vector3())); fire(T[2].face.getWorldPosition(new THREE.Vector3()));
console.log('left', st.rideState && st.rideState.left, 'hits', JSON.stringify(hits));
close('targets', [-6, 3, 180], [0, 1.4, 200]);
close('lane2close', [1.5, 1.8, 195], [0, 1.4, 200]);
run(200, () => done);
console.log('done', JSON.stringify(done), 'riding', !!st.rideState, 'aiming', st.aiming);
shot('end');
const m = st.renderMap(176, 278);
console.log('map', m.zone, f(m.x0), f(m.x1), f(m.z0), f(m.z1));
try { const { PNG } = await import('pngjs'); const png = new PNG({ width: m.w, height: m.h }); png.data = Buffer.from(m.data); fs.writeFileSync(pre + '-map.png', PNG.sync.write(png)); } catch (e) {}
console.log('home', st.setZone('home'), f(P().x), f(P().z));
