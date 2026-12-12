// Puts the pet behind a farmhouse, a tree and the ferris wheel and renders the view with and without the see-through hole.
// Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/occ-check.mjs outPrefix
import fs from 'fs';
import * as THREE from 'three';
import { makeRenderer } from './glr.mjs';
import { PROP_MODELS } from '../src/models.js';
globalThis.self ??= globalThis;
globalThis.ProgressEvent ??= class extends Event { constructor(t, o = {}) { super(t); Object.assign(this, o); } };
const pre = process.argv[2] || '/tmp/occ', w = 960, h = 540;
const dir = new URL('../assets/models/', import.meta.url).pathname;
for (const k in PROP_MODELS) { const f = dir + k + '.glb'; if (fs.existsSync(f)) PROP_MODELS[k].data = new Uint8Array(fs.readFileSync(f)); }
const { Stage } = await import('../src/scene3d.js');
const R = makeRenderer(THREE, w, h, 1);
const orig = console.error; console.error = () => {};
const st = new Stage(R.r, {}); await st.propsReady;
console.error = orig;
const raw = process.env.RAWDIR || '/tmp/props';
for (const k in st.propModels || {}) { const f = raw + '/' + k + '.rgba'; if (!fs.existsSync(f)) continue; const n = Math.sqrt(fs.statSync(f).size / 4); const t = new THREE.DataTexture(new Uint8Array(fs.readFileSync(f)), n, n); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true; st.propModels[k].traverse(o => { if (o.isMesh) { o.material.map = t; o.material.needsUpdate = true; } }); }
st.setPet('hamster', { stage: 1 }); st.resize(w, h);
for (let i = 0; i < 5; i++) st.update(1 / 30);
const tr = (st.spots.tree || [])[3] || { x: -6, z: -6 };
const views = {
  house: [[19.6, 0.14, 22.4], [19.6, 5.5, 13]],
  tree: [[tr.x, 0.14, tr.z + 1.2], [tr.x, 4.5, tr.z - 6]],
  wheel: [[3.6, 0.14, 29], [3.6, 5, 20]],
};
const cam = st.camera;
for (const [name, [p, c]] of Object.entries(views)) {
  st.pen.position.set(...p); st.pen.updateMatrixWorld(true);
  cam.position.set(...c); cam.up.set(0, 1, 0); cam.lookAt(p[0], 0.8, p[2]); cam.updateMatrixWorld();
  if (st.sun) { st.sun.target.position.set(p[0], 0, p[2]); st.sun.position.set(p[0] + 12, 22, p[2] + 8); st.sun.target.updateMatrixWorld(); }
  for (const off of [true, false]) { st.occOff = off; st.updateOcc(); fs.writeFileSync(`${pre}-${name}-${off ? 'before' : 'after'}.png`, R.png(st.scene, cam)); }
}
R.dispose();
