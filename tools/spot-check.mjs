// Renders the map from fixed camera spots, with the Meshy scenery swapped in, to check how each piece sits.
// Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/spot-check.mjs outPrefix
import fs from 'fs';
import * as THREE from 'three';
import { makeRenderer } from './glr.mjs';
import { PROP_MODELS } from '../src/models.js';
globalThis.self ??= globalThis;
globalThis.ProgressEvent ??= class extends Event { constructor(t, o = {}) { super(t); Object.assign(this, o); } };
globalThis.FileReader ??= class { readAsArrayBuffer(b) { b.arrayBuffer().then(r => { this.result = r; this.onloadend && this.onloadend(); }); } };
const pre = process.argv[2] || '/tmp/spot', w = 1280, h = 720;
const dir = new URL('../assets/models/', import.meta.url).pathname;
for (const k in PROP_MODELS) { const f = dir + k + '.glb'; if (fs.existsSync(f)) PROP_MODELS[k].data = new Uint8Array(fs.readFileSync(f)); }
const { Stage } = await import('../src/scene3d.js');
const R = makeRenderer(THREE, w, h, 1);
const orig = console.error; console.error = () => {};
const st = new Stage(R.r, {}); await st.propsReady;
console.error = orig;
const raw = process.env.RAWDIR || '/tmp/props';
for (const k in st.propModels || {}) { const f = raw + '/' + k + '.rgba'; if (!fs.existsSync(f)) continue; const n = Math.sqrt(fs.statSync(f).size / 4); const t = new THREE.DataTexture(new Uint8Array(fs.readFileSync(f)), n, n); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true; st.propModels[k].traverse(o => { if (o.isMesh) { o.material.map = t; o.material.needsUpdate = true; } }); }
st.occOff = true; st.setPet('hamster', { stage: 1 }); st.resize(w, h);
for (let i = 0; i < 5; i++) st.update(1 / 30);
const cam = new THREE.PerspectiveCamera(45, w / h, 0.1, 300);
const views = {
  farm: [[14, 7, 6], [20, 1, -2]],
  crow: [[8, 3.5, 15], [13, 1.2, 10]],
  shed: [[14, 3.5, -1], [17, 1.5, -6.5]],
  farm2: [[10, 5, 16], [17, 1, 8]],
  west: [[-8, 6, 24], [-18, 1, 16]],
  west2: [[-12, 5, 6], [-19, 1, 16]],
  park: [[0, 4, 26], [0, 1, 36]],
  benches: [[0, 5, 36], [-4, 0.5, 42]],
  garden: [[2, 5, 8], [-5, 0.5, -1]],
  garden2: [[-2, 4, 4], [5, 0.5, -3]],
  farmS: [[13, 5, 9], [18, 1, 16]],
  windmill: [[7, 4, -1], [11, 2, -9]],
  pond2: [[-10, 4, 13], [-17, 0, 6]],
  gate: [[0, 3, 20], [0, 1.5, 28]],
  carts: [[0, 5, 38], [0, 1, 31]],
  pool2: [[4, 6, 44], [12, 1, 54]],
  slide2: [[14, 6, 50], [10, 2, 60]],
  meadow: [[-2, 4, 12], [-8, 1, 18]],
  pool3: [[15, 8, 41], [15, 0.5, 50]],
  bumper: [[0, 4, 46], [4.5, 0.5, 51]],
  pathS: [[1.5, 2.6, 5], [0, 0.4, 16]],
  pathE: [[3, 2.6, 0.5], [12, 0.4, 5]],
  pathSouth: [[-2, 3, 44], [-14, 0.4, 46.6]],
  pathMeadow: [[0.5, 3, 20], [0, 0.6, 30]],
};
const only = process.argv[3] ? process.argv[3].split(',') : null;
for (const k of Object.keys(views)) if (only && !only.includes(k)) delete views[k];
for (const [name, [p, l]] of Object.entries(views)) {
  cam.position.set(...p); cam.lookAt(...l);
  // keep the sun's shadow box on the place being looked at
  if (st.sun) { st.sun.target.position.set(l[0], 0, l[2]); st.sun.position.set(l[0] + 12, 22, l[2] + 8); st.sun.target.updateMatrixWorld(); }
  fs.writeFileSync(`${pre}-${name}.png`, R.png(st.scene, cam));
}
R.dispose();
