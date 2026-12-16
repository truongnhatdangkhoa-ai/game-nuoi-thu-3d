// Pictures of the rocking horses by the plaza, and a ride tried out: get on, rock, get off.
// Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/horse-view.mjs [outPrefix] [pet] [girl|boy]
import fs from 'fs';
import * as THREE from 'three';
import { makeRenderer } from './glr.mjs';
globalThis.self ??= globalThis;
const [pre = '/tmp/hv/hv', pet = 'hamster', hero = 'girl'] = process.argv.slice(2), w = +(process.env.W || 1280), h = +(process.env.H || 720);
const { Stage } = await import('../src/stage.js');
const { HORSES } = await import('../src/island.js');
(await import('./props-node.mjs')).fillPropFiles();
const R = makeRenderer(THREE, w, h, 1);
R.r.toneMappingExposure = 1.08;
const st = new Stage(R.r, { hero });
await st.propsReady; await st.horses.ready;
st.setPet(pet, { stage: 1 }); st.resize(w, h);
await st.modelReady; await st.playerReady;
const run = n => { for (let i = 0; i < n; i++) st.update(1 / 30); };
const { bake } = await import('./rig-bake.mjs');
const bakeAll = () => { for (const r of [st.rig, st.prig, st.heroAnim, st.petAnim]) if (r) { (r.model || r.mesh).updateMatrixWorld(true); bake(THREE, r); } };
const cam2 = new THREE.PerspectiveCamera(40, w / h, 0.1, 900);
const H = HORSES[0];
const look = (name, pos, at) => { bakeAll(); cam2.position.set(...pos); cam2.lookAt(...at); st.sky.position.copy(cam2.position); fs.writeFileSync(`${pre}-${name}.png`, R.png(st.scene, cam2)); console.log(name); };
run(10);
look('idle', [H.x + 1.5, 2.6, H.z + 5.5], [H.x, 0.6, H.z - 0.6]);
const r = st.rides.list.find(r => r.id === 'horse');
st.player.position.set(r.entry[0], st.standAt(r.entry[0], r.entry[1]), r.entry[1]); st.pen.position.set(r.entry[0] - 0.8, 0, r.entry[1] + 0.4); run(2);
console.log('hint', st.rideHint()); st.ridePress();
for (let i = 0; i < 90; i++) st.update(1 / 30);
console.log('on', !!st.rides.on, 'player', st.player.position.toArray().map(v => v.toFixed(2)).join(','));
const side = [H.x + 0.3, 1.4, H.z + 4.2], front = [H.x - 3.6, 1.6, H.z + 1.6], at = [H.x, 0.75, H.z - 0.5];
for (let k = 0; k < 3; k++) { run(9); look('side' + k, side, at); }
look('front', front, at);
look('close', [H.x + 0.6, 1.35, H.z + 2.4], [H.x, 0.85, H.z]);
console.log('hint', st.rideHint()); st.ridePress(); run(60);
console.log('off', !st.rides.on, 'player', st.player.position.toArray().map(v => v.toFixed(2)).join(','));
look('after', [H.x + 1.5, 2.6, H.z + 5.5], [H.x, 0.6, H.z - 0.6]);
