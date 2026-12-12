// Offline check of the Meshy scenery models (PROP_MODELS) on the map: loads each .glb, swaps it in and renders a few views.
// Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/prop-check.mjs [outPrefix] [w] [h]
// Raw RGBA textures for the check go next to each model as <kind>.rgba (512x512); without one the model shows untextured.
import fs from 'fs';
import * as THREE from 'three';
import { makeRenderer } from './glr.mjs';
import { PROP_MODELS } from '../src/models.js';
globalThis.self ??= globalThis;
globalThis.ProgressEvent ??= class extends Event { constructor(t, o = {}) { super(t); Object.assign(this, o); } };
globalThis.FileReader ??= class { readAsArrayBuffer(b) { b.arrayBuffer().then(r => { this.result = r; this.onloadend && this.onloadend(); }); } };
const [pre = '/tmp/props', w = 1280, h = 720] = process.argv.slice(2);
const dir = new URL('../assets/models/', import.meta.url).pathname;
for (const k in PROP_MODELS) { const f = dir + k + '.glb'; if (fs.existsSync(f)) PROP_MODELS[k].data = new Uint8Array(fs.readFileSync(f)); }
const { Stage } = await import('../src/scene3d.js');
const R = makeRenderer(THREE, +w, +h, 1);
const orig = console.error; console.error = () => {};
const st = new Stage(R.r, {});
await st.propsReady;
console.error = orig;
for (const k in st.propModels || {}) {
  const raw = (process.env.RAWDIR || '/tmp/props') + '/' + k + '.rgba';
  if (fs.existsSync(raw)) { const n = Math.sqrt(fs.statSync(raw).size / 4); const t = new THREE.DataTexture(new Uint8Array(fs.readFileSync(raw)), n, n); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true; st.propModels[k].traverse(o => { if (o.isMesh) { o.material.map = t; o.material.needsUpdate = true; } }); }
  console.log(k, 'spots', st.spots[k].length, 'built-in hidden', !st.flora[k].visible, 'tris per copy', st.propModels[k].children[0].geometry.index.count / 3, 'patches', st.propModels[k].children.length);
}
st.setPet('hamster', { stage: 1 });
st.resize(+w, +h);
const run = n => { for (let i = 0; i < n; i++) st.update(1 / 30); };
const snap = name => { R.r.setSize(+w, +h, false); fs.writeFileSync(`${pre}-${name}.png`, R.png(st.scene, st.camera)); const i = R.r.info.render; console.log(name, 'draw calls', i.calls, 'triangles', i.triangles); };
run(20); snap('home');
st.yaw = st.yawTarget = Math.PI; run(30); snap('home-back');
st.resetView(); st.zoom(4); st.tilt(0.4); run(40); snap('far');
if (process.argv.includes('--south')) { st.walk.target = new THREE.Vector3(0, 0, 20); for (let i = 0; i < 900 && st.walk.target; i++) st.update(1 / 30); st.resetView(); run(30); snap('south'); }
R.dispose();
