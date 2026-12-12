// Renders the live game scene offline to check it builds and looks right.
// Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/render-check.mjs out.png [w] [h] [pet] [fx] [stage] [walkX,walkZ]
import fs from 'fs';
import * as THREE from 'three';
import { makeRenderer } from './glr.mjs';
import { Stage } from '../src/scene3d.js';
const [out = '/tmp/check.png', w = 1280, h = 720, pet = 'spirit', fx = '', stage = 1, walk = ''] = process.argv.slice(2);
const R = makeRenderer(THREE, +w, +h, 1);
const st = new Stage(R.r, {});
st.setPet(pet, { stage: +stage });
st.resize(+w, +h);
st.setEgg(true, true);
st.setMood('happy');
if (walk) { const [x, z] = walk.split(',').map(Number); st.walk.target = new THREE.Vector3(x, 0, z); for (let i = 0; i < 600 && st.walk.target; i++) st.update(1 / 30); const p = st.pen.position; console.log('walked to', p.x.toFixed(2), p.z.toFixed(2)); }
if (fx) st.play(fx);
for (let i = 0; i < 30; i++) st.update(1 / 30);
R.r.setSize(+w, +h, false);
fs.writeFileSync(out, R.png(st.scene, st.camera));
const info = R.r.info.render;
console.log('draw calls', info.calls, 'triangles', info.triangles, 'groups', st.drawGroups);
R.dispose();
