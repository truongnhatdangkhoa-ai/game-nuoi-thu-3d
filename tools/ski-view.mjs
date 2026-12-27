// Pictures of the ski mode: walk through the gate on the snow island, then a run down the long course, steered by a
// simple driver toward each gate. Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/ski-view.mjs [outPrefix] [girl|boy]
import fs from 'fs';
import * as THREE from 'three';
import { makeRenderer } from './glr.mjs';
globalThis.self ??= globalThis;
const [pre = '/tmp/ski/ski', hero = 'girl'] = process.argv.slice(2), w = +(process.env.W || 1280), h = +(process.env.H || 720);
fs.mkdirSync(pre.replace(/\/[^/]*$/, ''), { recursive: true });
const { Stage } = await import('../src/stage.js');
const { GATES, ROCKS, JUMPS } = await import('../src/skicourse.js');
(await import('./props-node.mjs')).fillPropFiles();
const R = makeRenderer(THREE, w, h, 1);
R.r.toneMappingExposure = 1.08;
const st = new Stage(R.r, { hero, low: process.env.LOW === '1' });
await st.propsReady;
st.setPet('hamster', { stage: 1 }); st.resize(w, h);
await st.modelReady; await st.playerReady;
const { bake } = await import('./rig-bake.mjs');
const bakeAll = () => { for (const r of [st.rig, st.prig, st.heroAnim, st.petAnim]) if (r) { (r.model || r.mesh).updateMatrixWorld(true); bake(THREE, r); } };
const shot = name => { bakeAll(); const sc = st.skiWorld ? st.skiWorld.scene : st.scene; if (!st.skiWorld) st.sky.position.copy(st.camera.position); fs.writeFileSync(`${pre}-${name}.png`, R.png(sc, st.camera)); const r = st.skiMode.run; console.log(name, 's', r.s.toFixed(1), 'u', r.u.toFixed(2), 'v', (r.v * 3.6).toFixed(0), 'air', r.air, 'score', r.score); };
// the gate on the snow island
const r = st.rides.list.find(r => r.id === 'skimode');
st.player.position.set(r.entry[0], st.standAt(r.entry[0], r.entry[1]), r.entry[1]); st.pen.position.set(r.entry[0] - 0.8, 0, r.entry[1] + 0.4);
for (let i = 0; i < 20; i++) st.update(1 / 30);
st.placeCamera(0); shot('gate');
console.log('hint', st.rideHint()); st.ridePress();
console.log('in ski mode', !!st.skiWorld);
const M = st.skiMode, run = M.run;
const drive = () => {
  const g = GATES[run.gateI]; let tu = g ? g.u : 0;
  for (const o of ROCKS) if (o.s > run.s && o.s - run.s < 12 && Math.abs(o.u - run.u) < 2) tu = o.u + (o.u > 0 ? -3 : 3);
  const look = Math.max(6, g ? g.s - run.s : 20), want = Math.atan2(tu - run.u, look);
  st.walk.move.x = run.air ? 0 : Math.max(-1, Math.min(1, (want - run.a) * 3)); st.walk.move.y = 0;
};
const step = n => { for (let i = 0; i < n; i++) { drive(); st.update(1 / 30); } };
step(30); shot('countdown');
step(100); shot('start');
const until = (f, max = 30 * 300) => { for (let i = 0; i < max && !f(); i++) step(1); };
until(() => run.s > GATES[3].s - 8); shot('gate4');
until(() => run.s > JUMPS[0].s0 + JUMPS[0].len + 1 && run.air); step(6); shot('air');
until(() => run.s > 700); shot('mid');
until(() => run.s > 1085); shot('moguls');
until(() => run.done); step(20); shot('finish');
until(() => M.shown, 30 * 20);
console.log('result', JSON.stringify(run.result), 'reward', JSON.stringify(M.reward));
M.quit(); for (let i = 0; i < 10; i++) st.update(1 / 30);
console.log('back', !st.skiWorld, 'player at', st.player.position.toArray().map(v => v.toFixed(1)).join(','), 'parent ok', st.player.parent === st.scene);
st.placeCamera(0); shot('back');
// close looks at the jump and at the gate on the island
if (process.env.CLOSE) {
  const M2 = st.skiMode, r2 = M2.run; r2.started = true; M2.count = 0; r2.s = JUMPS[1].s0 - 30; r2.u = 0; r2.v = 13; r2.y = (await import('../src/skicourse.js')).groundAt(r2.s, 0);
  until(() => r2.air && r2.airT > 0.25);
  const P = st.player.position, cam = new THREE.PerspectiveCamera(40, w / h, 0.1, 900);
  bakeAll(); cam.position.set(P.x + 6, P.y + 1.5, P.z + 1); cam.lookAt(P); fs.writeFileSync(`${pre}-airside.png`, R.png(M2.scene, cam));
  cam.position.set(P.x + 2.5, P.y + 1.2, P.z + 2.5); cam.lookAt(P.x, P.y + 0.6, P.z); fs.writeFileSync(`${pre}-airclose.png`, R.png(M2.scene, cam));
  M2.quit(); for (let i = 0; i < 3; i++) st.update(1 / 30);
  const g = st.skiMode.gate.position; cam.position.set(g.x + Math.sin(st.skiMode.gate.rotation.y) * 9, g.y + 3, g.z + Math.cos(st.skiMode.gate.rotation.y) * 9); cam.lookAt(g.x, g.y + 2, g.z);
  st.sky.position.copy(cam.position); bakeAll(); fs.writeFileSync(`${pre}-portal.png`, R.png(st.scene, cam));
  console.log('standAt', st.standAt(g.x, g.z).toFixed(2), 'gate y', g.y.toFixed(2));
}
