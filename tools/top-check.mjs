// Top-down picture of the whole map, with a 5-unit grid, for choosing where scenery goes.
// Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/top-check.mjs out.png [x0 x1 z0 z1] [px per unit] [--props]
import fs from 'fs';
import * as THREE from 'three';
import { PNG } from 'pngjs';
import { makeRenderer } from './glr.mjs';
import { PROP_MODELS } from '../src/models.js';
globalThis.self ??= globalThis;
globalThis.ProgressEvent ??= class extends Event { constructor(t, o = {}) { super(t); Object.assign(this, o); } };
globalThis.FileReader ??= class { readAsArrayBuffer(b) { b.arrayBuffer().then(r => { this.result = r; this.onloadend && this.onloadend(); }); } };
const args = process.argv.slice(2).filter(a => !a.startsWith('--'));
const [out = '/tmp/top.png', x0 = -30, x1 = 30, z0 = -15, z1 = 76, ppu = 20] = args.map((a, i) => i ? +a : a);
if (process.argv.includes('--props')) {
  const dir = new URL('../assets/models/', import.meta.url).pathname;
  for (const k in PROP_MODELS) { const f = dir + k + '.glb'; if (fs.existsSync(f)) PROP_MODELS[k].data = new Uint8Array(fs.readFileSync(f)); }
}
const { Stage } = await import('../src/scene3d.js');
const W = Math.round((x1 - x0) * ppu), H = Math.round((z1 - z0) * ppu);
const R = makeRenderer(THREE, W, H, 1);
const orig = console.error; console.error = () => {};
const st = new Stage(R.r, {}); await st.propsReady;
console.error = orig;
const raw = process.env.RAWDIR || '/tmp/props';
for (const k in st.propModels || {}) { const f = raw + '/' + k + '.rgba'; if (!fs.existsSync(f)) continue; const n = Math.sqrt(fs.statSync(f).size / 4); const t = new THREE.DataTexture(new Uint8Array(fs.readFileSync(f)), n, n); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.needsUpdate = true; st.propModels[k].traverse(o => { if (o.isMesh) { o.material.map = t; o.material.needsUpdate = true; } }); }
st.occOff = true; st.setPet('hamster', { stage: 1 }); st.resize(W, H); for (let i = 0; i < 5; i++) st.update(1 / 30);
const cam = new THREE.OrthographicCamera(x0, x1, -z0, -z1, 0.1, 200);
cam.position.set(0, 24, 0); cam.up.set(0, 0, -1); cam.lookAt(0, 0, 0);
// with up = -z and looking down, screen right = +x and screen down = +z
cam.left = x0; cam.right = x1; cam.top = -z0; cam.bottom = -z1; cam.updateProjectionMatrix();
const p = PNG.sync.read(R.png(st.scene, cam));
for (let x = Math.ceil(x0 / 5) * 5; x <= x1; x += 5) { const px = Math.round((x - x0) * ppu); for (let y = 0; y < H; y++) { const i = (y * W + px) * 4; if (px < W) { p.data[i] = 255; p.data[i + 1] = x === 0 ? 0 : 255; p.data[i + 2] = x === 0 ? 0 : 255; } } }
for (let z = Math.ceil(z0 / 5) * 5; z <= z1; z += 5) { const py = Math.round((z - z0) * ppu); for (let x = 0; x < W; x++) { const i = (py * W + x) * 4; if (py < H) { p.data[i] = 255; p.data[i + 1] = z === 0 ? 0 : 255; p.data[i + 2] = z === 0 ? 0 : 255; } } }
fs.writeFileSync(out, PNG.sync.write(p));
R.dispose();
