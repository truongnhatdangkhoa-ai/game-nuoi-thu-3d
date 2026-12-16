// Pictures of the amusement island, and each ride tried out: walk there, get on, ride, take a picture.
// Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/park-view.mjs [outPrefix] [pet]   (ONLY=top,coaster,... picks shots)
import fs from 'fs';
import * as THREE from 'three';
import { makeRenderer } from './glr.mjs';
globalThis.self ??= globalThis;
const [pre = '/tmp/pk/pv', pet = 'pinkcat'] = process.argv.slice(2), w = +(process.env.W || 1280), h = +(process.env.H || 720);
const { Stage } = await import('../src/stage.js');
const { PX, PZ, PK } = await import('../src/park.js');
(await import('./props-node.mjs')).fillPropFiles();
const R = makeRenderer(THREE, w, h, 1);
R.r.toneMappingExposure = 1.08;
const st = new Stage(R.r, {});
await st.propsReady;
st.setPet(pet, { stage: 1 }); st.resize(w, h);
await st.modelReady; await st.playerReady;
const run = n => { for (let i = 0; i < n; i++) st.update(1 / 30); };
const { bake } = await import('./rig-bake.mjs');
const bakeAll = () => { for (const r of [st.rig, st.prig, st.heroAnim, st.petAnim]) if (r) { (r.model || r.mesh).updateMatrixWorld(true); bake(THREE, r); } };
const info = () => { const i = R.r.info.render; return `calls ${i.calls} tris ${i.triangles}`; };
const shot = name => { bakeAll(); fs.writeFileSync(`${pre}-${name}.png`, R.png(st.scene, st.camera)); console.log(name, info()); };
const cam2 = new THREE.PerspectiveCamera(40, w / h, 0.1, 900);
const look = (name, pos, at) => { bakeAll(); cam2.position.set(...pos); cam2.lookAt(...at); st.sky.position.copy(cam2.position); fs.writeFileSync(`${pre}-${name}.png`, R.png(st.scene, cam2)); console.log(name, info()); };
const L = (x, y, z) => [PX + x, y, PZ + z];
const only = (process.env.ONLY || '').split(',').filter(Boolean), want = n => !only.length || only.includes(n);
const tp = (x, z) => { st.player.position.set(x, st.standAt(x, z), z); st.pen.position.set(x - 1, st.standAt(x - 1, z), z); st.camPiv.copy(st.player.position); run(2); };
const ride = (id, i = 0) => { const r = st.rides.list.filter(r => r.id === id)[i]; tp(r.entry[0], r.entry[1]); console.log(id, 'hint', st.rideHint()); st.ridePress(); return r; };
run(10);
if (want('top')) look('top', L(0, 85, 30), L(0, 0, -2));
if (want('gate')) look('gate', L(0, 4, -40), L(0, 3, -26));
if (want('plaza')) look('plaza', L(-6, 7, -16), L(5, 1, -2));
if (want('pool')) look('pool', L(4, 8, 28), L(-5, 1, 17));
if (want('slide')) look('slide', L(-8, 10, 2), L(-18, 5, 17));
if (want('arena')) look('arena', L(11, 10, 3), L(11, 0, 17));
if (want('ferris')) look('ferris', L(4, 7, -20), L(17, 6, -10));
if (want('coastL')) look('coastL', L(10, 12, -6), L(-14, 5, -3));
if (want('walk')) {
  // walk from home over the bridge to the plaza
  st.player.position.set(0, 0, 5); st.pen.position.set(-1, 0, 5); let n = 0;
  console.log('path', st.walkPath(PX + 3, PZ - 6));
  while ((st.walk.target || st.walk.path.length) && n < 2000) { st.update(1 / 30); n++; }
  console.log('walk steps', n, 'at', st.player.position.x.toFixed(1), st.player.position.z.toFixed(1)); shot('walk');
}
if (want('coaster')) { ride('coaster'); run(30); shot('coaster0'); st.distT = st.dist = 7; run(40); console.log('d', st.rides.coast.d.toFixed(1)); shot('coaster1'); for (let i = 0; i < 14 * 30 && st.riding(); i++) st.update(1 / 30); console.log('d', st.rides.coast.d.toFixed(1)); shot('coaster2'); for (let i = 0; i < 90 * 30 && st.riding(); i++) st.update(1 / 30); console.log('after coaster riding', st.riding(), st.player.position.toArray().map(v => v.toFixed(1))); st.distT = st.dist = 9.5; }
if (want('ferris')) { ride('ferris'); run(30); shot('ferris0'); run(15 * 30); shot('ferris1'); }
if (want('carousel')) { if (st.riding()) st.rides.leave(); ride('carousel'); run(40); shot('carousel'); st.yawT = st.yaw = 1.5; run(30); shot('carousel2'); st.ridePress(); run(5); console.log('off', st.riding()); }
if (want('cups')) { ride('cups'); run(40); shot('cups'); st.ridePress(); }
if (want('bumper')) { ride('bumper'); run(40); st.walk.move.set(0, 1); run(60); st.walk.move.set(0.6, 0.8); run(60); shot('bumper'); st.walk.move.set(0, 0); st.ridePress(); run(4); }
if (want('lounger')) { st.yawT = st.yaw = 2.6; ride('lounger', 1); run(40); shot('lounger'); st.ridePress(); run(4); }
if (want('slidego')) { st.yawT = st.yaw = 0.8; ride('slide'); run(4 * 30); shot('slide0'); for (let i = 0; i < 300 && st.rides.on && st.rides.on.phase !== 'slide'; i++) st.update(1 / 30); run(45); shot('slide1'); for (let i = 0; i < 600 && st.riding(); i++) st.update(1 / 30); run(10); shot('swim'); console.log('swimming', st.swimming(st.player), st.player.position.toArray().map(v => v.toFixed(2))); }
