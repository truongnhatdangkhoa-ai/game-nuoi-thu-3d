// The girl or the boy swimming across the pool on the fun island, with the swimming clip from the file:
// a strip of frames from the side, from the front and from above, to check the loop and where she lies in the water.
// Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/swim-view.mjs [out.png] [girl|boy] [pool|lake|sea]
import fs from 'fs';
import * as THREE from 'three';
import { PNG } from 'pngjs';
import { makeRenderer } from './glr.mjs';
globalThis.self ??= globalThis;
const [out = '/tmp/swim.png', hero = 'girl', place = 'pool'] = process.argv.slice(2);
const { Stage } = await import('../src/stage.js');
const { PX, PZ } = await import('../src/park.js');
const { FX, FZ } = await import('../src/fishisle.js');
(await import('./props-node.mjs')).fillPropFiles();
const W = 300, H = 300, R = makeRenderer(THREE, W, H, 1);
const st = new Stage(R.r, { hero, noCrowd: true });
await st.propsReady; st.setPet('pinkcat', { stage: 1 }); st.resize(W, H);
await st.modelReady; await st.playerReady;
const { bake } = await import('./rig-bake.mjs');
const run = n => { for (let i = 0; i < n; i++) st.update(1 / 30); };
const P = st.player, cam = new THREE.PerspectiveCamera(35, 1, 0.05, 400);
const tp = (x, z) => { P.position.set(x, st.standAt(x, z), z); st.pen.position.set(x - 1, st.standAt(x - 1, z), z); st.camPiv.copy(P.position); run(2); };
// where she starts, and where she swims to
const [x0, z0, x1, z1] = { pool: [PX - 7, PZ + 17.5, PX + 1, PZ + 17.5], lake: [FX + 3, FZ + 6, FX - 8, FZ + 5], sea: [3, -24, 3, -40] }[place];
tp(x0, z0); console.log('swimming', st.swimming(P), 'anim', Object.keys(st.heroAnim.act));
st.walkPath(x1, z1); run(place === 'pool' ? 20 : 120);
// the game's own camera; from behind and above; from the side, square to the way she swims
const views = ['game', 'top', 'side'], N = 8, shots = [];
for (let i = 0; i < N; i++) {
  if (i) run(5);
  st.heroAnim.model.updateMatrixWorld(true); bake(THREE, st.heroAnim);
  const c = P.position.clone().add(new THREE.Vector3(0, 0.3, 0)), f = P.rotation.y;
  for (const v of views) {
    if (v === 'game') { cam.position.copy(st.camera.position); cam.quaternion.copy(st.camera.quaternion); cam.fov = st.camera.fov; }
    else if (v === 'top') { cam.fov = 35; cam.position.set(c.x - Math.sin(f) * 2.2 + Math.cos(f) * 1.2, c.y + 2.6, c.z - Math.cos(f) * 2.2 - Math.sin(f) * 1.2); cam.lookAt(c); }
    else { cam.fov = 35; cam.position.set(c.x + Math.cos(f) * 4, c.y + 0.9, c.z - Math.sin(f) * 4); cam.lookAt(c); }
    cam.updateProjectionMatrix(); st.sky.position.copy(cam.position);
    shots.push(PNG.sync.read(R.png(st.scene, cam)));
  }
}
console.log('swimming', st.swimming(P), 'swimW', st.heroAnim.swimW.toFixed(2), 'pos', P.position.toArray().map(v => v.toFixed(2)).join(' '));
const sheet = new PNG({ width: W * N, height: H * views.length });
shots.forEach((p, k) => PNG.bitblt(p, sheet, 0, 0, W, H, Math.floor(k / views.length) * W, (k % views.length) * H));
fs.writeFileSync(out, PNG.sync.write(sheet)); console.log('sheet', out);
