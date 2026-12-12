// Pictures of the fishing spot: the pet holding the rod, the fish in the pond and the rowing boat.
// Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/fish-view.mjs [outPrefix] [pet] [--props]
import fs from 'fs';
import * as THREE from 'three';
import { makeRenderer } from './glr.mjs';
import { PROP_MODELS, PET_MODELS } from '../src/models.js';
import { bake } from './rig-bake.mjs';
globalThis.self ??= globalThis;
globalThis.ProgressEvent ??= class extends Event { constructor(t, o = {}) { super(t); Object.assign(this, o); } };
const args = process.argv.slice(2).filter(a => !a.startsWith('--'));
const [pre = '/tmp/fv', pet = 'hamster'] = args, w = 960, h = 540;
const props = process.argv.includes('--props');
const dir = new URL('../assets/models/', import.meta.url).pathname;
if (props) for (const k in PROP_MODELS) { const f = dir + k + '.glb'; if (fs.existsSync(f)) PROP_MODELS[k].data = new Uint8Array(fs.readFileSync(f)); }
const { Stage } = await import('../src/scene3d.js');
const R = makeRenderer(THREE, w, h, 1);
const orig = console.error; console.error = () => {};
const st = new Stage(R.r, {}); if (props) await st.propsReady;
console.error = orig;
const raw = process.env.RAWDIR || '/tmp/props';
for (const k in st.propModels || {}) { const f = raw + '/' + k + '.rgba'; if (!fs.existsSync(f)) continue; const n = Math.sqrt(fs.statSync(f).size / 4); const t = new THREE.DataTexture(new Uint8Array(fs.readFileSync(f)), n, n); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.needsUpdate = true; st.propModels[k].traverse(o => { if (o.isMesh) { o.material.map = t; o.material.needsUpdate = true; } }); }
st.setPet(pet, { stage: 1 }); st.resize(w, h);
if (PET_MODELS[pet] && fs.existsSync(dir + pet + '.glb')) {
  const oe = console.error; console.error = () => {};
  await st.loadModel(pet, new Uint8Array(fs.readFileSync(dir + pet + '.glb')), PET_MODELS[pet].rig); console.error = oe;
  const tr = process.env.TEX || '/tmp/_tex_raw.rgba';
  if (st.rig && fs.existsSync(tr)) { const t = new THREE.DataTexture(new Uint8Array(fs.readFileSync(tr)), 1024, 1024); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; st.rig.mesh.material.map = t; st.rig.mesh.material.needsUpdate = true; }
}
const run = (n, c) => { let i = 0; for (; i < n && !(c && c()); i++) st.update(1 / 30); return i; };
const shot = name => { if (st.rig) bake(THREE, st.rig); fs.writeFileSync(`${pre}-${name}.png`, R.png(st.scene, st.camera)); };
const cam2 = new THREE.PerspectiveCamera(40, w / h, 0.05, 200);
const close = (name, pos, look) => { if (st.rig) bake(THREE, st.rig); cam2.position.set(...pos); cam2.lookAt(...look); fs.writeFileSync(`${pre}-${name}.png`, R.png(st.scene, cam2)); };
const f = v => v.toFixed(2);
const side = (name, d = 2.6, up = 1.2) => {
  const p = st.pen.position.clone(), q = new THREE.Quaternion(); st.petRoot.getWorldQuaternion(q);
  const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(q); fwd.y = 0; fwd.normalize(); const sd = new THREE.Vector3(fwd.z, 0, -fwd.x);
  close(name + '-side', [p.x + sd.x * d, p.y + up, p.z + sd.z * d], [p.x + fwd.x * 0.6, p.y + 0.5, p.z + fwd.z * 0.6]);
  close(name + '-front', [p.x + fwd.x * d + sd.x * 0.8, p.y + up, p.z + fwd.z * d + sd.z * 0.8], [p.x, p.y + 0.5, p.z]);
};
let ok = false; st.goFish(() => { ok = true; }, () => {}); run(3000, () => ok);
console.log('at dock', ok, f(st.pen.position.x), f(st.pen.position.z));
st.fishStart(); run(25); st.fishPhase('wait'); run(40); side('wait');
const P = { x: -17, z: 7 };
close('pond', [P.x + 1, 7, P.z + 9], [P.x, 0, P.z]);
st.fishPhase('bite'); run(10); st.fishPhase('reel'); run(20); st.fishCatch('carp'); run(10); side('catch');
run(40); st.fishStop();
{
  let b = false; st.goRide('boat', () => { b = true; }, () => { console.log('goRide fail'); }); run(3000, () => b);
  console.log('at boat', b, f(st.pen.position.x), f(st.pen.position.z), JSON.stringify(st.shoreOf(-15.5, 10.1))); st.startRide('boat', () => {}); run(40); console.log('rowing', st.rowing);
  st.steerToPoint && st.steerToPoint(-18, 8); console.log('tap', st.steerToPoint(-18, 8), st.boatOk(-18, 8)); run(240); console.log('B', JSON.stringify(st.rideState.boat), st.rideState.target); const p = st.pen.position; console.log('rowing at', f(p.x), f(p.z), st.rideState && st.rideState.phase);
  side('boat', 3.2, 1.6); close('boat-wide', [p.x + 4, 5, p.z + 6], [p.x, 0, p.z]);
  st.steerToPoint && st.steerToPoint(-22.5, 12.5); run(400, () => !st.rideState); const q = st.pen.position; console.log('left boat', !st.rideState, f(q.x), f(q.z));
}
R.dispose();
