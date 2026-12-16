// Pictures of the fishing island and the snow island, with each thing to do there tried out.
// Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/isles-view.mjs [outPrefix] [pet]   (ONLY=ftop,fish,... picks shots)
import fs from 'fs';
import * as THREE from 'three';
import { makeRenderer } from './glr.mjs';
globalThis.self ??= globalThis;
const [pre = '/tmp/pk/iv', pet = 'pinkcat'] = process.argv.slice(2), w = +(process.env.W || 1280), h = +(process.env.H || 720);
const { Stage } = await import('../src/stage.js');
const F = await import('../src/fishisle.js');
const Sn = await import('../src/snowisle.js');
(await import('./props-node.mjs')).fillPropFiles();
const R = makeRenderer(THREE, w, h, 1);
R.r.toneMappingExposure = 1.08;
const t0 = Date.now();
const st = new Stage(R.r, {});
console.log('stage built in', Date.now() - t0, 'ms');
await st.propsReady;
st.setPet(pet, { stage: 1 }); st.resize(w, h);
await st.modelReady; await st.playerReady;
const toasts = []; st.onSay = m => toasts.push(m); st.onFish = (ev, g) => ev === 'cast' ? true : (toasts.push('land ' + g), { ok: true, catch: g >= 2 ? 'carp' : 'small' });
const run = n => { for (let i = 0; i < n; i++) st.update(1 / 30); };
const { bake } = await import('./rig-bake.mjs');
const bakeAll = () => { for (const r of [st.rig, st.prig, st.heroAnim, st.petAnim]) if (r) { (r.model || r.mesh).updateMatrixWorld(true); bake(THREE, r); } };
const info = () => { const i = R.r.info.render; return `calls ${i.calls} tris ${i.triangles}`; };
const shot = name => { bakeAll(); fs.writeFileSync(`${pre}-${name}.png`, R.png(st.scene, st.camera)); console.log(name, info()); };
const cam2 = new THREE.PerspectiveCamera(40, w / h, 0.1, 900);
const look = (name, pos, at) => { bakeAll(); cam2.position.set(...pos); cam2.lookAt(...at); st.sky.position.copy(cam2.position); fs.writeFileSync(`${pre}-${name}.png`, R.png(st.scene, cam2)); console.log(name, info()); };
const LF = (x, y, z) => [F.FX + x, y, F.FZ + z], LS = (x, y, z) => [Sn.SX + x, y, Sn.SZ + z];
const only = (process.env.ONLY || '').split(',').filter(Boolean), want = n => !only.length || only.includes(n);
const tp = (x, z) => { st.player.position.set(x, st.standAt(x, z), z); st.pen.position.set(x - 1, st.standAt(x - 1, z), z); st.camPiv.copy(st.player.position); run(2); };
const ride = (id, i = 0) => { const r = st.rides.list.filter(r => r.id === id)[i]; tp(r.entry[0], r.entry[1]); console.log(id, 'hint', st.rideHint()); st.ridePress(); return r; };
run(10);
if (want('ftop')) look('ftop', LF(30, 60, 30), LF(-3, 0, 0));
if (want('fgate')) look('fgate', LF(40, 5, 3), LF(20, 2, 0));
if (want('flake')) look('flake', LF(14, 6, 10), LF(-6, 0, -2));
if (want('fhut')) look('fhut', LF(4, 5, -6), LF(-1, 1.5, -18));
if (want('stop')) look('stop', LS(-60, 55, 30), LS(0, 3, 0));
if (want('sgate')) look('sgate', LS(-48, 5, 4), LS(-30, 3, 0));
if (want('srun')) look('srun', LS(-28, 9, 10), LS(5, 5, -2));
if (want('stopv')) look('stopv', LS(6, 16, 8), LS(16, 11, -3));
if (want('sbase')) look('sbase', LS(-10, 7, 14), LS(-24, 1, 2));
if (want('walk')) {
  for (const [nm, x, z] of [['fish', F.FX + 20, F.FZ], ['snow', Sn.SX - 22, Sn.SZ]]) {
    st.player.position.set(0, 0, 5); st.pen.position.set(-1, 0, 5); let n = 0;
    console.log('path', nm, !!st.walkPath(x, z));
    while ((st.walk.target || st.walk.path.length) && n < 3000) { st.update(1 / 30); n++; }
    console.log('walk steps', n, 'at', st.player.position.x.toFixed(1), st.player.position.z.toFixed(1)); shot('walk-' + nm);
  }
}
if (want('fish')) {
  const r = ride('fish', 0); run(20); console.log('hint', st.rideHint()); st.ridePress(); run(25); shot('fish0'); console.log('phase', st.rides.on.f.phase);
  for (let i = 0; i < 30 * 30 && st.rides.on.f.phase !== 'bite'; i++) st.update(1 / 30);
  console.log('phase', st.rides.on.f.phase, 'hint', st.rideHint()); st.yawT = st.yaw = r.face + Math.PI + 0.7; st.distT = st.dist = 6; run(8); shot('fish1');
  st.ridePress(); run(14); shot('fish2'); run(40); console.log('phase', st.rides.on.f.phase, toasts);
  st.walk.move.set(0, 1); run(3); st.walk.move.set(0, 0); console.log('left', !st.riding()); st.distT = st.dist = 9.5;
}
if (want('boat')) { ride('boat', 0); run(40); st.walk.move.set(0, 1); run(90); st.walk.move.set(0.7, 0.7); run(60); shot('boat'); const bs = st.rides.on.boat.userData.st; console.log('boat at', (bs.x - F.FX).toFixed(1), (bs.z - F.FZ).toFixed(1)); st.walk.move.set(0, 0); st.ridePress(); run(4); console.log('off', !st.riding(), st.player.position.toArray().map(v => v.toFixed(1))); }
if (want('lift')) {
  ride('lift'); run(10); console.log('hint', st.rideHint(), 'phase', st.rides.on.phase);
  for (let i = 0; i < 40 * 30 && st.rides.on.phase === 'wait'; i++) st.update(1 / 30);
  console.log('phase', st.rides.on.phase); run(30); shot('lift0'); run(6 * 30); st.yawT = st.yaw = -0.8; shot('lift1');
  for (let i = 0; i < 40 * 30 && st.riding(); i++) st.update(1 / 30); run(5);
  console.log('top', !st.riding(), st.player.position.toArray().map(v => v.toFixed(1)), toasts.at(-1));
}
if (want('ski')) {
  ride('ski'); run(30); shot('ski0'); let maxV = 0, air = 0;
  for (let i = 0; i < 60 * 30 && st.riding(); i++) { st.update(1 / 30); const k = st.rides.on && st.rides.on.k; if (!k) break; maxV = Math.max(maxV, k.v); if (k.air) air++; if (i === 90) shot('ski1'); if (i === 60) { const p = st.player.position; look('ski-side', [p.x + 1, p.y + 1.6, p.z + 4.5], [p.x, p.y + 0.8, p.z]); } if (k.air && air === 6) shot('ski-air'); }
  console.log('ski done', !st.riding(), 'maxV', maxV.toFixed(1), 'air frames', air, toasts.at(-1), st.player.position.toArray().map(v => v.toFixed(1)));
  shot('ski2');
}
