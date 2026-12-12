// Offline check of farming on the map: camera turns to the farm, the pet walks to an empty plot and sows it.
// Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/farm-check.mjs [outPrefix] [w] [h]
import fs from 'fs';
import * as THREE from 'three';
import { makeRenderer } from './glr.mjs';
import { Stage } from '../src/scene3d.js';
const [pre = '/tmp/farm', w = 1280, h = 720] = process.argv.slice(2);
const R = makeRenderer(THREE, +w, +h, 1);
const st = new Stage(R.r, {});
st.setPet('fire', { stage: 1 }); st.resize(+w, +h);
const farm = [{ status: 'ready', crop: 'pumpkin' }, { status: 'growing', crop: 'carrot', progress: 0.6 }, { status: 'empty' }, { status: 'growing', crop: 'berry', progress: 0.2 }, { status: 'locked' }, { status: 'locked' }];
st.setFarm(farm);
const run = (n, c) => { let i = 0; for (; i < n && !(c && c()); i++) st.update(1 / 30); return i; };
st.faceFarm();
let ok = false, bad = false;
st.goPlot(2, () => { ok = true; }, () => { bad = true; });
const n = run(1500, () => ok || bad);
console.log('to plot 2: arrived', ok, 'failed', bad, 'steps', n, 'yaw', st.yaw.toFixed(2));
farm[2] = { status: 'growing', crop: 'carrot', progress: 0 }; st.setFarm(farm); st.plantFx(2); run(10);
R.r.setSize(+w, +h, false); fs.writeFileSync(`${pre}-plant.png`, R.png(st.scene, st.camera));
for (let i = 0; i < 6; i++) { const p = st.plotScreen(i, +w, +h); console.log('plot', i, p ? `${p.x.toFixed(0)},${p.y.toFixed(0)} d=${p.d.toFixed(1)}` : 'hidden'); }
R.dispose();
