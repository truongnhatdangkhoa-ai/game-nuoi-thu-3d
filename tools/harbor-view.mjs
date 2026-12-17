// Pictures of the docks, the tied boats, the ships and the fish (lake and sea), for checking offline.
// Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/harbor-view.mjs [outPrefix]
import fs from 'fs';
import * as THREE from 'three';
import { makeRenderer } from './glr.mjs';
globalThis.self ??= globalThis;
const [pre = '/tmp/hv'] = process.argv.slice(2), w = 1280, h = 720;
const { Stage } = await import('../src/stage.js');
const H = await import('../src/harbor.js');
(await import('./props-node.mjs')).fillPropFiles();
const R = makeRenderer(THREE, w, h, 1);
const st = new Stage(R.r, {});
await st.propsReady; st.setPet('hamster', { stage: 1 }); st.resize(w, h); await st.playerReady;
for (let i = 0; i < 30; i++) st.update(1 / 30);
const cam = new THREE.PerspectiveCamera(45, w / h, 0.1, 900);
const look = (name, pos, at, frames = 6) => {
  st.player.position.set(at[0], st.standAt(at[0], at[2]), at[2]); st.camPiv.copy(st.player.position);
  for (let i = 0; i < frames; i++) st.update(1 / 30);
  cam.position.set(...pos); cam.lookAt(...at); st.sky.position.copy(cam.position);
  st.camera.position.copy(cam.position);
  fs.writeFileSync(`${pre}-${name}.png`, R.png(st.scene, cam)); console.log(name);
};
const only = (process.env.ONLY || '').split(',').filter(Boolean), want = n => !only.length || only.includes(n);
for (const D of H.DOCKS) {
  if (!want(D.id)) continue;
  const ex = D.x0 + D.dx * (D.len + 2), ez = D.z0 + D.dz * (D.len + 2), sx = -D.dz, sz = D.dx;
  look('dock-' + D.id, [ex + sx * 12 + D.dx * 6, 6, ez + sz * 12 + D.dz * 6], [D.x0 + D.dx * D.len * 0.55, 0, D.z0 + D.dz * D.len * 0.55]);
}
if (want('lake')) { const F = await import('../src/fishisle.js'); const f = st.fishIsle.userData.fishes[0].position; look('lake', [f.x + 3, 3.5, f.z + 3], [f.x, -0.6, f.z]); }
if (want('sea')) { const S = (await import('../src/fish3d.js')).SCHOOLS[0]; look('sea', [S.x + 4, 3, S.z + 4], [S.x, -0.8, S.z]); }
if (want('ship')) for (const [i, s] of st.harbor.ships.entries()) { if (i > 3) break; const p = s.b.position; look('ship' + i, [p.x + 18, 7, p.z + 14], [p.x, 1, p.z], 1); }
