// Pictures of the bumper car arena and a drive round it: the gate, the floor, the pet's car, bumps.
// Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/arena-view.mjs [outPrefix] [pet]
import fs from 'fs';
import * as THREE from 'three';
import { makeRenderer } from './glr.mjs';
import { PET_MODELS, PROP_MODELS } from '../src/models.js';
import { ARENA } from '../src/arena.js';
import { bake } from './rig-bake.mjs';
globalThis.self ??= globalThis;
globalThis.ProgressEvent ??= class extends Event { constructor(t, o = {}) { super(t); Object.assign(this, o); } };
globalThis.FileReader ??= class { readAsArrayBuffer(b) { b.arrayBuffer().then(r => { this.result = r; this.onloadend && this.onloadend(); }); } };
const [pre = '/tmp/bv', pet = 'hamster'] = process.argv.slice(2), w = 960, h = 540;
const dir = new URL('../assets/models/', import.meta.url).pathname;
for (const k in PROP_MODELS) { const f = dir + k + '.glb'; if (fs.existsSync(f)) PROP_MODELS[k].data = new Uint8Array(fs.readFileSync(f)); }
const { Stage } = await import('../src/scene3d.js');
const R = makeRenderer(THREE, w, h, 1);
const orig = console.error; console.error = () => {};
const st = new Stage(R.r, { crowd: false }); await st.propsReady; await new Promise(r => setTimeout(r, 50));
console.error = orig;
const raw = process.env.RAWDIR || '/tmp/props';
for (const k in st.propModels || {}) { const f = raw + '/' + k + '.rgba'; if (!fs.existsSync(f)) continue; const n = Math.sqrt(fs.statSync(f).size / 4); const t = new THREE.DataTexture(new Uint8Array(fs.readFileSync(f)), n, n); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.needsUpdate = true; st.propModels[k].traverse(o => { if (o.isMesh) { o.material.map = t; o.material.needsUpdate = true; } }); }
console.log('arena model', !!st.arena.cars[0].model);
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
const f = v => v.toFixed(2), P = () => st.pen.position, A = ARENA.A;
console.log('setZone', st.setZone('arena'), f(P().x), f(P().z));
run(30); shot('arrive');
close('gate', [0, 5, 296], [0, 2.5, 318]);
close('side', [-34, 9, 312], [0, 0, 330]);
close('inside', [-13, 3.2, 321], [4, 0.5, 334]);
// tap the floor: the pet walks to the gate and gets in the car nearest it
let arrived = false, failed = false;
st.goRide('bumper', () => { arrived = true; }, () => { failed = true; });
const steps = run(900, () => arrived || failed);
console.log('walk to gate', arrived, failed, steps, f(P().x), f(P().z));
let done = null, bumps = 0; st.onBump = n => { bumps = n; };
console.log('start', st.startRide('bumper', s => { done = s || {}; }));
run(40); console.log('driving', st.driving);
shot('drive0');
// drive to a few spots on the floor
for (const [x, z] of [[8, 336], [-10, 338], [-12, 322], [10, 324], [0, 330]]) { st.steerToPoint(x, z); run(200, () => !st.marker.visible); const me = st.rideState.cars[st.rideState.mine]; console.log('to', x, z, 'car at', f(me.x), f(me.z), 'pet', f(P().x), f(P().y), f(P().z)); }
shot('drive1');
// keys: forward for a while
st.setKey('up', true); run(90); st.setKey('up', false); shot('keys');
run(600);
const cs = st.rideState.cars; let inside = cs.every(c => Math.abs(c.x - A.x) <= A.hw && Math.abs(c.z - A.z) <= A.hd), clear = cs.every(c => ARENA.pillars.every(p => Math.hypot(c.x - p.x, c.z - p.z) >= p.r + 0.5));
console.log('cars inside', inside, 'clear of pillars', clear, 'bumps', bumps);
close('top', [0, 30, 312], [0, 0, 331]);
// leave: tap outside the floor
st.steerToPoint(0, 306); run(600, () => !st.rideState);
console.log('done', JSON.stringify(done), 'riding', !!st.rideState, 'pet', f(P().x), f(P().z));
run(200); shot('end');
const m = st.renderMap(176, 278);
console.log('map', m.zone, f(m.x0), f(m.x1), f(m.z0), f(m.z1));
try { const { PNG } = await import('pngjs'); const png = new PNG({ width: m.w, height: m.h }); png.data = Buffer.from(m.data); fs.writeFileSync(pre + '-map.png', PNG.sync.write(png)); } catch (e) {}
console.log('home', st.setZone('home'), f(P().x), f(P().z));
