// Pictures of the train: a station, the train coming in with smoke, the viaduct over the sea, a level crossing,
// and a trip: walk to the platform, get on, change seats, ride to the next station and get off.
// Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/train-view.mjs [outPrefix] [pet] [girl|boy]
import fs from 'fs';
import * as THREE from 'three';
import { makeRenderer } from './glr.mjs';
globalThis.self ??= globalThis;
const [pre = '/tmp/tv/tv', pet = 'hamster', hero = 'girl'] = process.argv.slice(2), w = +(process.env.W || 1280), h = +(process.env.H || 720);
fs.mkdirSync(pre.replace(/\/[^/]*$/, ''), { recursive: true });
const { Stage } = await import('../src/stage.js');
const T = await import('../src/train.js');
(await import('./props-node.mjs')).fillPropFiles();
const R = makeRenderer(THREE, w, h, 1);
R.r.toneMappingExposure = 1.08;
const st = new Stage(R.r, { hero });
await st.propsReady; await st.trainMod.ready;
st.setPet(pet, { stage: 1 }); st.resize(w, h);
await st.modelReady; await st.playerReady;
const run = n => { for (let i = 0; i < n; i++) st.update(1 / 30); };
const { bake } = await import('./rig-bake.mjs');
const bakeAll = () => { for (const r of [st.rig, st.prig, st.heroAnim, st.petAnim]) if (r) { (r.model || r.mesh).updateMatrixWorld(true); bake(THREE, r); } };
const cam2 = new THREE.PerspectiveCamera(45, w / h, 0.1, 900);
const look = (name, pos, at) => { bakeAll(); cam2.position.set(...pos); cam2.lookAt(...at); st.sky.position.copy(cam2.position); fs.writeFileSync(`${pre}-${name}.png`, R.png(st.scene, cam2)); console.log(name); };
const M = st.trainMod, S0 = T.STOPS[0];
// a point by a station: t along the track, n out to sea, y up
const sp = (s, t, n, y) => [s.x + s.tx * t + s.nx * n, s.bed + y, s.z + s.tz * t + s.nz * n];
const only = process.env.ONLY;
run(20);
look('station', sp(S0, -16, 12, 7), sp(S0, 0, 0, 1));
look('station-land', sp(S0, 10, -14, 6), sp(S0, -2, 2, 1));
// the train out on the line: wait till it is on the viaduct
if (only !== 'trip') {
  const sp0 = T.SPANS[0], d0 = ((sp0.i0 + sp0.i1) / 2) * T.LINE.ds; let n = 0;
  while (n++ < 30 * 120 && Math.abs(((M.d - d0 - 6) % T.LINE.len + T.LINE.len) % T.LINE.len) > 3) run(1);
  const a = T.lineAt(d0); console.log('at viaduct', M.d.toFixed(1), 'v', M.v.toFixed(2));
  look('viaduct', [a.x + a.tz * 26, 2, a.z - a.tx * 26], [a.x, a.y - 1.5, a.z]);
  look('viaduct-close', [a.x + a.tz * 8 + a.tx * 10, a.y + 2, a.z - a.tx * 8 + a.tz * 10], [a.x, a.y + 1, a.z]);
  const c = T.CROSSINGS[0], b = T.lineAt(c.d);
  look('crossing', [b.x - b.tz * 10 + b.tx * 9, b.y + 5, b.z + b.tx * 10 + b.tz * 9], [b.x, b.y, b.z]);
  // the second train, wherever it is now
  const t1 = M.trains[1].parts[1].grp.position;
  look('second', [t1.x + 9, t1.y + 5, t1.z + 9], [t1.x, t1.y + 1, t1.z]);
  console.log('trains at', M.trains.map(t => t.d.toFixed(0) + (t.dwell > 0 ? '@' + T.STOPS[t.at].id : '')).join(' '));
}
// the trip from the home station
while (!(M.dwell > 2 && M.at === 0)) run(1);
const r = st.rides.list.find(r => r.id === 'train' && r.i === 0);
st.player.position.set(r.entry[0], st.standAt(r.entry[0], r.entry[1]), r.entry[1]); run(2);
console.log('hint', st.rideHint()); st.ridePress(); run(330);
console.log('phase', st.rides.on && st.rides.on.phase, 'seated', st.rides.on && st.rides.on.seated);
look('seated', sp(S0, 6, 7, 4.5), sp(S0, -2, 0, 2));
const p = st.player.position;
look('seated-close', [p.x + S0.nx * 3.5 + S0.tx * 2, p.y + 2.2, p.z + S0.nz * 3.5 + S0.tz * 2], [p.x, p.y + 0.6, p.z]);
console.log('hint', st.rideHint());
run(300); console.log('moving', M.v.toFixed(2), 'hint', st.rideHint());
const sm = M.parts[1].grp.position;
look('ride', [sm.x + 10, sm.y + 6, sm.z + 10], [sm.x, sm.y + 1, sm.z]);
st.ridePress(); run(40); console.log('seat', M.seatI);
const pp = st.player.position;
look('seat2', [pp.x + 5, pp.y + 4, pp.z + 5], [pp.x, pp.y, pp.z]);
// on to the next station, and off
let k = 0; while (!(M.dwell > 1 && M.at === 1) && k++ < 30 * 90) run(1);
console.log('at', T.STOPS[M.at].id, 'hint', st.rideHint());
st.ridePress(); run(30 * 8);
console.log('off', !st.rides.on, st.player.position.toArray().map(v => v.toFixed(1)).join(','));
const S1 = T.STOPS[1];
look('after', sp(S1, -18, -8, 7), sp(S1, -8, 0, 1));
