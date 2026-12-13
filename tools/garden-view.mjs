// Pictures of the orchard and the flower garden, picking fruit and flowers, the benches and the little playground slide.
// Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/garden-view.mjs [outPrefix] [pet]
import fs from 'fs';
import * as THREE from 'three';
import { makeRenderer } from './glr.mjs';
import { PET_MODELS, PROP_MODELS } from '../src/models.js';
import { FARM, FARM_BEDS, LANE } from '../src/farm.js';
import { bake } from './rig-bake.mjs';
globalThis.self ??= globalThis;
globalThis.ProgressEvent ??= class extends Event { constructor(t, o = {}) { super(t); Object.assign(this, o); } };
globalThis.FileReader ??= class { readAsArrayBuffer(b) { b.arrayBuffer().then(r => { this.result = r; this.onloadend && this.onloadend(); }); } };
const [pre = '/tmp/gv', pet = 'hamster'] = process.argv.slice(2), w = 960, h = 540;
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
const { ORCH_TREES, FLOWER_BEDS, GARDEN_BENCHES } = await import('../src/orchard.js');
const { MINI_SLIDE, HOME_BENCHES } = await import('../src/world.js');
const cam2 = new THREE.PerspectiveCamera(42, w / h, 0.05, 500);
const close = (name, pos, look) => { if (st.rig) bake(THREE, st.rig); cam2.position.set(...pos); cam2.lookAt(...look); fs.writeFileSync(`${pre}-${name}.png`, R.png(st.scene, cam2)); console.log(name, info()); };
const f = v => v.toFixed(2), P = () => st.pen.position;
const until = (c, n = 900) => run(n, c);
console.log('setZone', st.setZone('farm'));
run(20);
close('garden-air', [0, 26, 500], [0, 0, 532]);
close('orchard', [-4, 5, 512], [-26, 1, 528]);
close('flowers', [6, 5, 512], [26, 0.5, 530]);
close('fountain', [24, 3.2, 521], [24, 1, 530.5]);
// walk to a tree and pick
const tr = ORCH_TREES[7];
let arrived = false; st.goFruit(7, () => { arrived = true; }, () => console.log('fruit FAIL'));
console.log('walk to tree frames', until(() => arrived, 3000), f(P().x), f(P().z));
let picked = false; console.log('startPick', st.startPick('fruit', 7, 6, () => { picked = true; }));
run(24); close('pick-mid', [tr.stand.x + 2.2, 1.9, tr.stand.z - 2.2], [tr.x, 1.2, tr.z]);
console.log('pick frames', until(() => picked, 300));
close('pick-after', [tr.stand.x + 2.2, 1.9, tr.stand.z - 2.2], [tr.x, 1.2, tr.z]);
// every tree kind with 3 left
ORCH_TREES.forEach(t => st.farm.orchard.setFruit(t.i, t.i % 6 === 0 ? 0 : 3));
close('rows-close', [-12, 2.6, 513], [-22, 1.2, 524]);
// a flower bed
arrived = false; st.goFlower(0, () => { arrived = true; }, () => console.log('flower FAIL'));
console.log('walk to bed frames', until(() => arrived, 3000), f(P().x), f(P().z));
picked = false; st.startPick('flower', 0, 8, () => { picked = true; }); run(20);
close('flower-pick', [FLOWER_BEDS[0].stand.x + 2, 1.6, FLOWER_BEDS[0].stand.z + 2], [FLOWER_BEDS[0].x, 0.4, FLOWER_BEDS[0].z]);
console.log('flower pick frames', until(() => picked, 300));
// a bench by the fountain
st.benchPick = GARDEN_BENCHES[0]; arrived = false; st.goRide('bench', () => { arrived = true; }, () => console.log('bench FAIL'));
console.log('walk to bench', until(() => arrived, 3000)); let sat = false; st.startRide('bench', () => { sat = true; }); run(40);
close('bench', [24, 1.8, 528], [24, 0.6, 525.2]);
console.log('bench frames', until(() => sat, 600));
// home: the little slide and a bench
st.setZone('home'); run(10);
arrived = false; st.goRide('minislide', () => { arrived = true; }, () => console.log('slide FAIL'));
console.log('walk to slide', until(() => arrived, 3000), f(P().x), f(P().z));
let slid = false; st.startRide('minislide', () => { slid = true; });
const M = MINI_SLIDE; let k = 0;
for (const n of [14, 30, 20, 30]) { run(n); close('slide-' + (k++), [M.x + 3.5, 2.8, M.z + 3.5], [M.x, 0.9, M.z]); console.log('  y', f(P().y), st.rideState && st.rideState.phase); }
console.log('slide frames', until(() => slid, 300), f(P().x), f(P().z));
st.benchPick = HOME_BENCHES[0]; arrived = false; st.goRide('bench', () => { arrived = true; }, () => console.log('home bench FAIL'));
console.log('walk to home bench', until(() => arrived, 3000)); st.startRide('bench', () => {}); run(40);
const HB = HOME_BENCHES[0]; close('homebench', [HB.x + Math.sin(HB.ry) * 3, 1.7, HB.z + Math.cos(HB.ry) * 3], [HB.x, 0.6, HB.z]);
console.log('rideAt slide', st.rideAt(M.x, M.z), 'bench', st.rideAt(HB.x, HB.z));
R.dispose();
