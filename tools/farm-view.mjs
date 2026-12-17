// Pictures of the farm island: from above, the field with crops at every stage, the orchard, the barn and the yard,
// and a walk to a plot to sow, water and harvest.
// Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/farm-view.mjs [outPrefix]
import fs from 'fs';
import * as THREE from 'three';
import { makeRenderer } from './glr.mjs';
globalThis.self ??= globalThis;
const [pre = '/tmp/fv/fv'] = process.argv.slice(2), w = +(process.env.W || 1280), h = +(process.env.H || 720);
fs.mkdirSync(pre.replace(/\/[^/]*$/, ''), { recursive: true });
const { Stage } = await import('../src/stage.js');
const F = await import('../src/farmisle.js');
const { CROPS } = await import('../src/data.js');
(await import('./props-node.mjs')).fillPropFiles();
const R = makeRenderer(THREE, w, h, 1);
R.r.toneMappingExposure = 1.08;
const st = new Stage(R.r, { hero: 'girl' });
await st.propsReady; await st.trainMod.ready;
st.setPet('hamster', { stage: 1 }); st.resize(w, h);
await st.modelReady; await st.playerReady;
const run = n => { for (let i = 0; i < n; i++) st.update(1 / 30); };
const { bake } = await import('./rig-bake.mjs');
const bakeAll = () => { for (const r of [st.rig, st.prig, st.heroAnim, st.petAnim]) if (r) { (r.model || r.mesh).updateMatrixWorld(true); bake(THREE, r); } };
const cam2 = new THREE.PerspectiveCamera(45, w / h, 0.1, 1200);
const look = (name, pos, at) => { bakeAll(); cam2.position.set(...pos); cam2.lookAt(...at); st.sky.position.copy(cam2.position); fs.writeFileSync(`${pre}-${name}.png`, R.png(st.scene, cam2)); console.log(name); };
const X = F.FMX, Z = F.FMZ, P = (x, y, z) => [X + x, y, Z + z];
// a farm with something at every stage
const crops = Object.keys(CROPS), plots = [];
for (let i = 0; i < 12; i++) {
  if (i >= 9) { plots.push({ status: 'locked' }); continue; }
  const c = crops[i % crops.length];
  plots.push(i === 8 ? { status: 'empty' } : i < 2 ? { status: 'ready', crop: c, progress: 1 } : { status: 'growing', crop: c, progress: [0.05, 0.25, 0.5, 0.8, 0.9, 0.3][i - 2], watered: i % 2 === 0, left: 30000 });
}
const view = { open: 9, plots, fruit: Array.from({ length: 24 }, (_, i) => [6, 4, 2, 0][i % 4]) };
st.setFarm(view);
run(20);
look('above', P(0, 75, 62), P(0, 0, -2));
look('field', P(-4, 9, 12), P(-16, 0, -6));
look('field-close', P(-10, 4, 5.5), P(-14, 0.3, -2));
look('orchard', P(4, 8, 12), P(16, 1.5, -6));
look('barn', P(-6, 7, -3), P(1, 2, -20));
look('yard', P(-8, 5, 22), P(2, 1, 10));
look('gate', P(5, 4, 44), P(0, 2, 26));
// walk to a plot and work it
st.player.position.set(...P(-8.4, 0, 6)); run(5);
const goTo = (e) => { st.player.position.set(e[0], st.standAt(e[0], e[1]), e[1]); run(3); };
goTo(F.PLOTS[8].entry); console.log('hint at empty plot:', st.rideHint());
goTo(F.PLOTS[2].entry); console.log('hint at growing plot:', st.rideHint());
goTo(F.PLOTS[0].entry); console.log('hint at ready plot:', st.rideHint());
goTo(F.PLOTS[9].entry); console.log('hint at next locked plot:', st.rideHint());
goTo(F.PLOTS[10].entry); console.log('hint at locked plot:', st.rideHint());
goTo(F.TREES[0].entry); console.log('hint at tree:', st.rideHint());
goTo(F.TREES[3].entry); console.log('hint at empty tree:', st.rideHint());
goTo(F.STAND_ENTRY); console.log('hint at stall:', st.rideHint());
// tap a plot: she walks there
st.player.position.set(...P(0, 0, 9)); run(3);
console.log('tap walk', st.farm.tapGround(...[F.PLOTS[1].x, F.PLOTS[1].z]));
for (let k = 0; k < 10; k++) { run(30); const q = st.player.position; console.log('walk', k, (q.x - X).toFixed(1), (q.z - Z).toFixed(1)); }
const p = st.player.position; console.log('after walk', (p.x - X).toFixed(1), (p.z - Z).toFixed(1), 'hint', st.rideHint());
look('girl', [p.x + 3, p.y + 2.5, p.z + 4], [p.x, p.y + 0.8, p.z - 1]);
