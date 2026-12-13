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
const cam2 = new THREE.PerspectiveCamera(42, w / h, 0.05, 500);
const close = (name, pos, look) => { if (st.rig) bake(THREE, st.rig); cam2.position.set(...pos); cam2.lookAt(...look); fs.writeFileSync(`${pre}-${name}.png`, R.png(st.scene, cam2)); console.log(name, info()); };
const f = v => v.toFixed(2), P = () => st.pen.position;
const { GATES, gateFront } = await import('../src/gates.js');
run(20);
for (const g of GATES) {
  const fr = gateFront(g, 7.5), side = gateFront(g, 5);
  close('front-' + g.zone, [fr.x, 2.4, fr.z], [g.x, 2.2, g.z]);
  close('side-' + g.zone, [side.x + Math.cos(g.ry) * 4, 3, side.z - Math.sin(g.ry) * 4], [g.x, 1.6, g.z]);
}
for (const g of GATES) {
  st.setZone('home'); st.pen.position.set(0, 0.14, 0.2);
  let ok = false, bad = false, at = null;
  st.goGate(g.zone, () => { ok = true; }, () => { bad = true; });
  const n = run(3000, () => { at = st.gateAt(); return at || ok || bad; });
  console.log('to gate', g.zone, 'gateAt', at, 'arrived', ok, 'failed', bad, 'steps', n, 'at', f(P().x), f(P().z));
  st.setZone(g.zone); st.setZone('home'); run(5);
  console.log('back from', g.zone, f(P().x), f(P().z), 'gateAt', st.gateAt());
  if (g.zone === 'snow') { run(30); shot('back-snow'); }
}
st.setZone('snow'); st.setZone('arena'); st.setZone('home'); st.pen.position.set(0, 0.14, 0.2); st.cancelGo(); st.yaw = st.yawTarget = 0; run(40); shot('start');
{ const v = new THREE.Vector3(0, 4.9, -9.3); console.log('dbg', st.zone, st.overview, v.distanceTo(st.camera.position).toFixed(1), v.clone().project(st.camera).toArray().map(f).join(' ')); }
for (let i = 0; i < GATES.length; i++) { const p = st.gateScreen(i, w, h); console.log('tag', GATES[i].zone, p ? f(p.x) + ' ' + f(p.y) + ' d ' + f(p.d) : null); }
process.exit(0);
