// Pictures of the shuttle train, and one whole trip tried out: up the home station's stair, on the train,
// off at the next island and down its stair.
// Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/train-view.mjs [outPrefix] [pet]   (ONLY=top,home,... picks shots)
import fs from 'fs';
import * as THREE from 'three';
import { makeRenderer } from './glr.mjs';
globalThis.self ??= globalThis;
const [pre = '/tmp/tv/tv', pet = 'pinkcat'] = process.argv.slice(2), w = +(process.env.W || 1280), h = +(process.env.H || 720);
const { Stage } = await import('../src/stage.js');
const T = await import('../src/train.js');
(await import('./props-node.mjs')).fillPropFiles();
const R = makeRenderer(THREE, w, h, 1);
R.r.toneMappingExposure = 1.08;
const st = new Stage(R.r, {});
await st.propsReady;
st.setPet(pet, { stage: 1 }); st.resize(w, h);
await st.modelReady; await st.playerReady;
const toasts = []; st.onSay = m => toasts.push(m);
const run = n => { for (let i = 0; i < n; i++) st.update(1 / 30); };
const { bake } = await import('./rig-bake.mjs');
const bakeAll = () => { for (const r of [st.rig, st.prig, st.heroAnim, st.petAnim]) if (r) { (r.model || r.mesh).updateMatrixWorld(true); bake(THREE, r); } };
const info = () => { const i = R.r.info.render; return `calls ${i.calls} tris ${i.triangles}`; };
const shot = name => { bakeAll(); fs.writeFileSync(`${pre}-${name}.png`, R.png(st.scene, st.camera)); console.log(name, info()); };
const cam2 = new THREE.PerspectiveCamera(40, w / h, 0.1, 900);
const look = (name, pos, at) => { bakeAll(); cam2.position.set(...pos); cam2.lookAt(...at); st.sky.position.copy(cam2.position); fs.writeFileSync(`${pre}-${name}.png`, R.png(st.scene, cam2)); console.log(name, info()); };
const only = (process.env.ONLY || '').split(',').filter(Boolean), want = n => !only.length || only.includes(n);
const S = T.STOPS, home = S[0], fish = S[1];
console.log('draw groups', st.drawGroups);
run(10);
if (want('top')) look('top', [10, 150, 110], [5, 0, 5]);
for (const s of S) if (want('st-' + s.id)) look('st-' + s.id, [s.plat.x - s.sx * 15 + s.tx * 9, T.DECK + 5, s.plat.z - s.sz * 15 + s.tz * 9], [s.plat.x - s.tx * 2, T.DECK - 1.5, s.plat.z - s.tz * 2]);
// a whole trip
const mod = st.trainMod, phase = () => st.rides.on ? st.rides.on.phase : '-';
const r = st.rides.list.find(r => r.id === 'train' && r.i === 0);
st.player.position.set(r.entry[0], st.standAt(r.entry[0], r.entry[1]), r.entry[1]); st.pen.position.set(r.entry[0] - 1, 0, r.entry[1]); run(2);
console.log('near hint', st.rideHint()); st.ridePress();
let last = '', tt = 0, shots = new Set();
const snap = (k, fn) => { if (!shots.has(k)) { shots.add(k); fn(); } };
for (let i = 0; i < 30 * 180; i++) {
  st.update(1 / 30); tt += 1 / 30;
  const p = phase();
  if (p !== last) { console.log(tt.toFixed(1), 'phase', p, 'hint', st.rideHint(), 'train at', S[mod.at].id, 'dwell', mod.dwell.toFixed(1), 'player', st.player.position.toArray().map(v => v.toFixed(1)).join(',')); last = p; }
  if (p === 'climb' && st.rides.on.f > 0.5 && want('climb')) snap('climb', () => shot('climb'));
  if (p === 'wait' && st.rides.on.t > 0.5 && want('wait')) snap('wait', () => shot('wait'));
  if (p === 'ride' && st.rides.on.seated && mod.dwell <= 0 && mod.v > 6) {
    if (want('ride')) snap('ride', () => shot('ride'));
    if (!st.rides.on.alight) { console.log('press', st.rideHint()); st.ridePress(); }
  }
  if (p === '-' && tt > 5) { console.log('left at', st.player.position.toArray().map(v => v.toFixed(1)).join(','), 'fish foot', fish.foot.x.toFixed(1), fish.foot.z.toFixed(1)); if (want('off')) shot('off'); break; }
}
console.log('toasts', toasts);
