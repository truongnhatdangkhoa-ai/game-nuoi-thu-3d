// Pictures of the big farm and a walk round it: the gate, the beds with crops at every stage, the fields, the farmyard.
// Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/farm-view.mjs [outPrefix] [pet]
import fs from 'fs';
import * as THREE from 'three';
import { makeRenderer } from './glr.mjs';
import { PET_MODELS, PROP_MODELS } from '../src/models.js';
import { FARM, FARM_BEDS, LANE } from '../src/farm.js';
import { bake } from './rig-bake.mjs';
globalThis.self ??= globalThis;
globalThis.ProgressEvent ??= class extends Event { constructor(t, o = {}) { super(t); Object.assign(this, o); } };
globalThis.FileReader ??= class { readAsArrayBuffer(b) { b.arrayBuffer().then(r => { this.result = r; this.onloadend && this.onloadend(); }); } };
const [pre = '/tmp/fv', pet = 'hamster'] = process.argv.slice(2), w = 960, h = 540;
const dir = new URL('../assets/models/', import.meta.url).pathname;
for (const k in PROP_MODELS) { const f = dir + k + '.glb'; if (fs.existsSync(f)) PROP_MODELS[k].data = new Uint8Array(fs.readFileSync(f)); }
const { Stage } = await import('../src/scene3d.js');
const R = makeRenderer(THREE, w, h, 1);
const orig = console.error; console.error = () => {};
const st = new Stage(R.r, { crowd: false }); await st.propsReady; await new Promise(r => setTimeout(r, 50));
console.error = orig;
const raw = process.env.RAWDIR || '/tmp/props';
for (const k in st.propModels || {}) { const f = raw + '/' + k + '.rgba'; if (!fs.existsSync(f)) continue; const n = Math.sqrt(fs.statSync(f).size / 4); const t = new THREE.DataTexture(new Uint8Array(fs.readFileSync(f)), n, n); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.needsUpdate = true; st.propModels[k].traverse(o => { if (o.isMesh) { o.material.map = t; o.material.needsUpdate = true; } }); }
console.log('farm kinds loaded', st.farm.kinds.filter(k => st.propModels && st.propModels[k]).length, '/', st.farm.kinds.length);
st.setPet(pet, { stage: 1 }); st.resize(w, h);
if (PET_MODELS[pet] && fs.existsSync(dir + pet + '.glb')) {
  const oe = console.error; console.error = () => {};
  await st.loadModel(pet, new Uint8Array(fs.readFileSync(dir + pet + '.glb')), PET_MODELS[pet].rig); console.error = oe;
  const tr = process.env.TEX || '/tmp/_tex_raw.rgba';
  if (st.rig && fs.existsSync(tr)) { const t = new THREE.DataTexture(new Uint8Array(fs.readFileSync(tr)), 1024, 1024); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; st.rig.mesh.material.map = t; st.rig.mesh.material.needsUpdate = true; }
}
const run = (n, c) => { let i = 0; for (; i < n && !(c && c()); i++) st.update(1 / 30); return i; };
const info = () => { const i = R.r.info.render; return `calls ${i.calls} tris ${i.triangles}`; };
const shot = name => { if (st.rig) bake(THREE, st.rig); fs.writeFileSync(`${pre}-${name}.png`, R.png(st.scene, st.camera)); console.log(name, info()); };
const cam2 = new THREE.PerspectiveCamera(42, w / h, 0.05, 500);
const close = (name, pos, look) => { if (st.rig) bake(THREE, st.rig); cam2.position.set(...pos); cam2.lookAt(...look); fs.writeFileSync(`${pre}-${name}.png`, R.png(st.scene, cam2)); console.log(name, info()); };
const f = v => v.toFixed(2), P = () => st.pen.position;
// beds at every stage
const farm = [{ status: 'ready', crop: 'carrot' }, { status: 'ready', crop: 'berry' }, { status: 'ready', crop: 'pumpkin' }, { status: 'empty' },
  { status: 'growing', crop: 'carrot', progress: 0.1 }, { status: 'growing', crop: 'berry', progress: 0.45 }, { status: 'growing', crop: 'pumpkin', progress: 0.65 }, { status: 'growing', crop: 'carrot', progress: 0.85 },
  { status: 'locked' }, { status: 'locked' }, { status: 'locked' }, { status: 'locked' }];
st.setFarm(farm);
console.log('setZone', st.setZone('farm'), f(P().x), f(P().z), 'blockers', st.block.length);
run(40); shot('arrive');
close('gate', [0, 6, 412], [0, 1.5, 432]);
close('beds', [-4, 4.2, 424.5], [-11, 0.3, 435]);
close('bedsclose', [-6.5, 2.2, 427.2], [-8, 0.3, 431.5]);
close('wheat', [2.5, 3.0, 432], [22, 0.6, 446]);
close('veg', [-21, 3.5, 425], [-34, 0.2, 440]);
close('paddy', [-1, 5, 462], [-24, 0, 482]);
close('yard', [-1, 6, 458], [20, 2, 478]);
close('animals', [24, 5, 462], [36, 0.5, 480]);
close('corn', [1, 3.5, 486], [14, 1, 498]);
close('high', [0, 70, 385], [0, 0, 462]);
// walk from the gate to bed 7 (third column, second row), to the barn, and back
for (const i of [0, 7, 11, 3]) { let ok = false, bad = false; st.goPlot(i, () => { ok = true; }, () => { bad = true; }); const n = run(2000, () => ok || bad); const b = FARM_BEDS[i]; console.log('to bed', i, 'arrived', ok, 'failed', bad, 'steps', n, 'at', f(P().x), f(P().z), 'want', f(b.x), f(b.z - LANE)); }
shot('atbed');
for (const [x, z] of [[20, 470], [35, 474], [-30, 432], [30, 440], [0, 505], [-24, 490]]) { st.walkToPoint(x, z); const n = run(2500, () => !st.walk.target && !st.walk.path.length); console.log('walk to', x, z, 'got', f(P().x), f(P().z), 'steps', n); }
st.walkHome(); run(2500, () => !st.walk.target && !st.walk.path.length); console.log('home walk', f(P().x), f(P().z));
for (let i = 0; i < 12; i++) { const p = st.plotScreen(i, w, h); if (p) console.log('label', i, f(p.x), f(p.y)); }
const m = st.renderMap(176, 278); const png = R.png ? null : null; console.log('map', m.w, m.h);
console.log('back home', st.setZone('home'), f(P().x), f(P().z));
R.dispose();
