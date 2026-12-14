// Checks the code rig on a pet model: weights coloured by bone, then a sheet of poses.
// Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/rig-check.mjs id tex.rgba texSize outDir
import fs from 'fs';
import * as THREE from 'three';
import { PNG } from 'pngjs';
import { loadGlb, lightScene } from './glb-view.mjs';
import { makeRenderer } from './glr.mjs';
import { rigModel, poseRig } from '../src/rig.js';
import { bake as bake0 } from './rig-bake.mjs';
const bake = r => bake0(THREE, r);
const [,, id = 'hamster', raw = '/tmp/_tex_raw.rgba', size = '1024', out = '/tmp/rig'] = process.argv;
fs.mkdirSync(out, { recursive: true });
const cfg = JSON.parse(JSON.stringify((await import('./model-cfg.mjs')).cfg[id]));
const file = new URL(`../assets/models/${id}.glb`, import.meta.url).pathname;
const R = makeRenderer(THREE, 360, 360, 2);
const cam = new THREE.PerspectiveCamera(30, 1, 0.01, 100);
function shot(scene, a, el = 0.15) { cam.position.set(Math.sin(a) * 4.6, el * 4.6, Math.cos(a) * 4.6); cam.lookAt(0, -0.05, 0); return PNG.sync.read(R.png(scene, cam)); }
function sheet(imgs, file) { const s = new PNG({ width: 360 * imgs.length, height: 360 }); imgs.forEach((p, i) => PNG.bitblt(p, s, 0, 0, 360, 360, i * 360, 0)); fs.writeFileSync(file, PNG.sync.write(s)); }
// 1) weights
{
  const g = await loadGlb(file, raw, +size); const rig = rigModel(THREE, g.scene, cfg);
  const cols = [[.6,.6,.6],[.5,.5,.5],[1,1,0],[1,0,1],[1,0,1],[0,.4,1],[0,.9,1],[1,.2,.2],[1,.6,0],[0,1,0],[.6,.3,1],[.3,.1,.8]];
  const geo = rig.mesh.geometry, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight, c = [];
  for (let i = 0; i < si.count; i++) { let r = 0, gg = 0, b = 0; for (let k = 0; k < 4; k++) { const w = sw.array[i * 4 + k], col = cols[si.array[i * 4 + k]]; r += col[0] * w; gg += col[1] * w; b += col[2] * w; } c.push(r, gg, b); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  rig.mesh.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
  const sc = lightScene(); sc.add(g.scene); bake(rig);
  sheet([shot(sc, 0), shot(sc, Math.PI / 2), shot(sc, Math.PI), shot(sc, 0.6, 0.9)], `${out}/weights.png`);
}
// 2) poses
const g = await loadGlb(file, raw, +size); const rig = rigModel(THREE, g.scene, cfg);
const sc = lightScene(); sc.add(g.scene);
const poses = [
  ['idle', { t: 0.3 }], ['walk', { walk: true, walkPh: Math.PI / 2 }], ['walk2', { walk: true, walkPh: -Math.PI / 2 }],
  ['eat', { kind: 'eat', ft: 0.1 }], ['wave', { kind: 'pat', ft: 0.1 }], ['coaster', { ride: 'fast' }], ['swim', { swim: true, t: 0.2 }], ['sleep', { sleeping: true }], ['sad', { kind: 'lose' }],
];
const imgs = [];
for (const [n, s] of poses) { poseRig(rig, Object.assign({ t: 0, dt: 0.016, ft: 0 }, s)); rig.look.y = rig.look.ty = 0; rig.twitch.t = 9; poseRig(rig, Object.assign({ t: 0, dt: 0, ft: 0 }, s)); g.scene.updateMatrixWorld(true); bake(rig); imgs.push(shot(sc, process.env.ANG !== undefined ? +process.env.ANG : n.startsWith('walk') ? Math.PI / 2 : 0.5)); }
sheet(imgs.slice(0, 5), `${out}/poses1.png`); sheet(imgs.slice(5), `${out}/poses2.png`);
R.dispose(); console.log('rig ok', out);
