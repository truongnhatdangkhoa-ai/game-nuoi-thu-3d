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
st.setPet('hamster', { stage: 1 }); st.resize(w, h);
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
};
for (const [name, [p, l]] of Object.entries(views)) {
  cam.position.set(...p); cam.lookAt(...l);
  // keep the sun's shadow box on the place being looked at
  if (st.sun) { st.sun.target.position.set(l[0], 0, l[2]); st.sun.position.set(l[0] + 12, 22, l[2] + 8); st.sun.target.updateMatrixWorld(); }
  fs.writeFileSync(`${pre}-${name}.png`, R.png(st.scene, cam));
}
R.dispose();
