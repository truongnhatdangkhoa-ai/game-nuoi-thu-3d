// Offline check of the farm and pond activities: walks the pet to a plot and to the dock and renders each.
// Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/activity-check.mjs [outPrefix] [w] [h]
import fs from 'fs';
import * as THREE from 'three';
import { makeRenderer } from './glr.mjs';
import { Stage } from '../src/scene3d.js';
const [pre = '/tmp/act', w = 1280, h = 720] = process.argv.slice(2);
const R = makeRenderer(THREE, +w, +h, 1);
const st = new Stage(R.r, {});
st.setPet('fire', { stage: 1 });
st.resize(+w, +h);
st.setFarm([
  { status: 'ready', crop: 'pumpkin' }, { status: 'growing', crop: 'carrot', progress: 0.4 }, { status: 'empty' },
  { status: 'ready', crop: 'berry' }, { status: 'locked' }, { status: 'locked' },
]);
const run = (n, cond) => { let i = 0; for (; i < n && (!cond || !cond()); i++) st.update(1 / 30); return i; };
const shot = name => { R.r.setSize(+w, +h, false); fs.writeFileSync(`${pre}-${name}.png`, R.png(st.scene, st.camera)); };

let arrived = false, failed = false;
st.setZone('farm');
st.goPlot(0, () => { arrived = true; }, () => { failed = true; });
const steps = run(1200, () => arrived || failed);
console.log('plot: arrived', arrived, 'failed', failed, 'steps', steps, 'at', st.pen.position.x.toFixed(2), st.pen.position.z.toFixed(2));
st.harvestFx(0, 'pumpkin'); st.setFarm([{ status: 'empty' }, { status: 'growing', crop: 'carrot', progress: 0.4 }, { status: 'empty' }, { status: 'ready', crop: 'berry' }, { status: 'locked' }, { status: 'locked' }]);
run(12); shot('harvest'); run(40);

st.setZone('home');
arrived = false; failed = false;
st.goFish(() => { arrived = true; }, () => { failed = true; });
const s2 = run(2400, () => arrived || failed);
console.log('pond: arrived', arrived, 'failed', failed, 'steps', s2, 'at', st.pen.position.x.toFixed(2), st.pen.position.z.toFixed(2), 'y', st.pen.position.y.toFixed(2), 'spot', st.isFishSpot());
st.fishStart(); run(25); st.fishPhase('wait'); run(20); st.fishPhase('bite'); run(10); shot('bite');
st.fishPhase('reel'); run(20); st.fishCatch('carp'); run(14); shot('catch'); run(40);
st.fishStop();
// a trip from the far south-west side of the pond to the dock
st.pen.position.set(-21, 0.02, 13.5); st.camPiv.copy(st.pen.position);
arrived = false; failed = false;
st.goFish(() => { arrived = true; }, () => { failed = true; });
const s3 = run(2400, () => arrived || failed);
console.log('pond from far side: arrived', arrived, 'failed', failed, 'steps', s3);
const info = R.r.info.render;
console.log('draw calls', info.calls, 'triangles', info.triangles);
R.dispose();
