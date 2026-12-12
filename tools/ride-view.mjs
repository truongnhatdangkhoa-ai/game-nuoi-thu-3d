// Close pictures of the pet on each ride, from its side and from the front, to check that it faces the way the ride goes.
// Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/ride-view.mjs [outPrefix] [pet] [--props]
import fs from 'fs';
import * as THREE from 'three';
import { makeRenderer } from './glr.mjs';
import { PROP_MODELS, PET_MODELS } from '../src/models.js';
import { bake } from './rig-bake.mjs';
globalThis.self ??= globalThis;
globalThis.ProgressEvent ??= class extends Event { constructor(t, o = {}) { super(t); Object.assign(this, o); } };
const args = process.argv.slice(2).filter(a => !a.startsWith('--'));
const [pre = '/tmp/rv', pet = 'hamster'] = args, w = 960, h = 540;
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
const ids = (process.env.RIDES || 'carousel,wheel,coaster,slide,lounger,bumper').split(',');
const frames = { carousel: 110, wheel: 200, coaster: 240, slide: 330, lounger: 60, bumper: 40 };
for (const id of ids) {
  let ok = false, bad = false;
  st.goRide(id, () => { ok = true; }, () => { bad = true; });
  run(3000, () => ok || bad);
  if (!ok) { console.log(id, 'could not walk there'); continue; }
  let done = false; st.startRide(id, () => { done = true; });
  if (id === 'bumper') { run(30); st.driveToPoint(4.0, 53.5); }
  run(frames[id] || 120);
  const p0 = st.pen.position.clone(); run(2); const mv = st.pen.position.clone().sub(p0); mv.y = 0; mv.normalize();
  const p = st.pen.position.clone(), hd = st.pen.rotation.y + st.petRoot.rotation.y;
  const q = new THREE.Quaternion(); st.petRoot.getWorldQuaternion(q);
  const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(q); fwd.y = 0; fwd.normalize();
  console.log(`${id}: pet ${f(p.x)},${f(p.y)},${f(p.z)} facing ${f(fwd.x)},${f(fwd.z)} moving ${f(mv.x)},${f(mv.z)} dot ${f(mv.dot(fwd))}`);
  const side = new THREE.Vector3(fwd.z, 0, -fwd.x);
  close(id + '-side', [p.x + side.x * 2.6, p.y + 1.2, p.z + side.z * 2.6], [p.x, p.y + 0.4, p.z]);
  close(id + '-front', [p.x + fwd.x * 2.6, p.y + 1.2, p.z + fwd.z * 2.6], [p.x, p.y + 0.4, p.z]);
  run(4000, () => done);
  if (st.rideState) { st.rideState = null; }
}
R.dispose();
