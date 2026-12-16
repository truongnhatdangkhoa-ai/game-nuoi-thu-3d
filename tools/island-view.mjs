// Pictures of the home island from the game camera and a few other spots.
// Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/island-view.mjs [outPrefix] [pet]
import fs from 'fs';
import * as THREE from 'three';
import { makeRenderer } from './glr.mjs';
globalThis.self ??= globalThis;
const [pre = '/tmp/iv', pet = 'panda'] = process.argv.slice(2), w = +(process.env.W || 1280), h = +(process.env.H || 720);
const { Stage } = await import('../src/stage.js');
if (!process.env.NOPROPS) (await import('./props-node.mjs')).fillPropFiles();
const R = makeRenderer(THREE, w, h, 1);
R.r.toneMappingExposure = 1.08;
const t0 = Date.now();
const st = new Stage(R.r, { low: !!process.env.LOW });
await st.propsReady;
console.log('built', Date.now() - t0, 'ms, draw groups', st.drawGroups);
st.setPet(pet, { stage: 1 }); st.resize(w, h);
await st.modelReady; await st.playerReady;
const run = n => { for (let i = 0; i < n; i++) st.update(1 / 30); };
run(30);
const info = () => { const i = R.r.info.render; return `calls ${i.calls} tris ${i.triangles}`; };
const { bake } = await import('./rig-bake.mjs');
const bakeAll = () => { for (const r of [st.rig, st.prig, st.heroAnim, st.petAnim]) if (r) { (r.model || r.mesh).updateMatrixWorld(true); bake(THREE, r); } };
const shot = name => { bakeAll(); fs.writeFileSync(`${pre}-${name}.png`, R.png(st.scene, st.camera)); console.log(name, info()); };
const cam2 = new THREE.PerspectiveCamera(40, w / h, 0.1, 900);
const look = (name, pos, at) => { cam2.position.set(...pos); cam2.lookAt(...at); st.sky.position.copy(cam2.position); fs.writeFileSync(`${pre}-${name}.png`, R.png(st.scene, cam2)); console.log(name, info()); };
const only = (process.env.ONLY || '').split(',').filter(Boolean), want = n => !only.length || only.includes(n);
if (want('game')) shot('game');
if (want('far')) { st.distT = st.dist = 26; st.pitchT = st.pitch = 0.75; run(2); shot('far'); st.distT = st.dist = 9.5; st.pitchT = st.pitch = 0.64; run(2); }
if (want('top')) look('top', [0, 75, 38], [0, 0, 0]);
if (want('house')) look('house', [5, 4, -1], [0, 2, -12]);
if (want('mill')) look('mill', [4, 4, -1], [13.5, 3, -9.5]);
if (want('gazebo')) look('gazebo', [-4, 4, 15], [-12.5, 1.5, 7.5]);
if (want('bridge')) look('bridge', [14, 5, 8], [30, 0, 0]);
if (want('bridgeE')) look('bridgeE', [26, 3.5, -6], [28, 0, 1]);
if (want('pond')) look('pond', [5, 5, 4], [11.5, 0, 10.5]);
if (want('path')) look('path', [4, 3, -1], [0, 0.6, -6]);
if (want('beach')) look('beach', [6, 3, 26], [-4, 0, 18]);
if (want('fountain')) { look('fountain', [3.2, 2.6, 6.2], [0, 1.0, 1.5]); run(6); look('fountain2', [3.2, 2.6, 6.2], [0, 1.0, 1.5]); }
if (want('back')) { st.yawT = st.yaw = Math.PI; run(3); shot('back'); }
if (want('walk')) {
  st.yawT = st.yaw = 0; st.walkPath(12, 4); let n = 0; while ((st.walk.target || st.walk.path.length) && n < 600) { st.update(1 / 30); n++; }
  console.log('walk to 12,4 steps', n, 'at', st.pen.position.x.toFixed(2), st.pen.position.z.toFixed(2));
  st.walkPath(34.5, 0.1); n = 0; let told = 0; st.onGate = b => { told++; }; while ((st.walk.target || st.walk.path.length) && n < 900) { st.update(1 / 30); n++; }
  console.log('walk to east gate steps', n, 'at', st.pen.position.x.toFixed(2), st.pen.position.z.toFixed(2), 'y', st.pen.position.y.toFixed(2), 'gate told', told);
  shot('ongate');
  if (st.player) console.log('girl', st.player.position.x.toFixed(2), st.player.position.z.toFixed(2), 'pet', st.pen.position.x.toFixed(2), st.pen.position.z.toFixed(2));
}
