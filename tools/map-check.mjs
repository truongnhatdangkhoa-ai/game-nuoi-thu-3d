// Offline check of the minimap picture and the 360 degree camera.
// Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/map-check.mjs [outPrefix] [w] [h]
import fs from 'fs';
import * as THREE from 'three';
import { PNG } from 'pngjs';
import { makeRenderer } from './glr.mjs';
import { Stage } from '../src/scene3d.js';
const [pre = '/tmp/map', w = 1280, h = 720] = process.argv.slice(2);
const R = makeRenderer(THREE, +w, +h, 1);
const st = new Stage(R.r, {});
st.setPet('fire', { stage: 1 });
st.resize(+w, +h);
const run = n => { for (let i = 0; i < n; i++) st.update(1 / 30); };
run(10);
const m = st.renderMap(512, 380);
const png = new PNG({ width: m.w, height: m.h });
png.data = Buffer.from(m.data);
// mark the pet with a red dot so the orientation of the picture can be checked
const info = st.mapInfo();
const px = Math.round((info.x - m.x0) / (m.x1 - m.x0) * m.w), py = Math.round((info.z - m.z0) / (m.z1 - m.z0) * m.h);
for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const i = ((py + y) * m.w + px + x) * 4; if (i >= 0 && i < png.data.length) { png.data[i] = 255; png.data[i + 1] = 40; png.data[i + 2] = 60; png.data[i + 3] = 255; } }
fs.writeFileSync(`${pre}-mini.png`, PNG.sync.write(png));
console.log('map', m.w, m.h, 'x', m.x0.toFixed(1), m.x1.toFixed(1), 'z', m.z0.toFixed(1), m.z1.toFixed(1), 'pet at', px, py);
let nonBlank = 0; for (let i = 0; i < m.data.length; i += 4) if (m.data[i] + m.data[i + 1] + m.data[i + 2] > 30) nonBlank++;
console.log('non-blank pixels', (nonBlank / (m.w * m.h) * 100).toFixed(1) + '%');
for (const [name, yaw] of [['yaw90', Math.PI / 2], ['yaw180', Math.PI], ['yaw270', Math.PI * 1.5]]) {
  st.yaw = st.yawTarget = yaw; run(4);
  R.r.setSize(+w, +h, false); fs.writeFileSync(`${pre}-${name}.png`, R.png(st.scene, st.camera));
}
// free camera: tilt, zoom and the whole-map view
const snap = name => { R.r.setSize(+w, +h, false); fs.writeFileSync(`${pre}-${name}.png`, R.png(st.scene, st.camera)); console.log(name, 'cam', st.camera.position.toArray().map(v => v.toFixed(1)).join(',')); };
st.yaw = st.yawTarget = 0; st.resetView(); run(40); snap('cam-default');
st.tilt(0.6); run(40); snap('cam-high');
st.tilt(-2); run(40); snap('cam-low');
st.resetView(); st.zoom(0.45); run(40); snap('cam-near');
st.resetView(); st.zoom(4); st.tilt(0.4); run(40); snap('cam-far');
st.toggleOverview(); run(90); snap('cam-overview');
st.toggleOverview(); run(60); snap('cam-back');
st.resetView(); run(30);
// turning keys keep spinning past a full circle
st.yaw = st.yawTarget = 0; st.setTurnKey('l', true); run(90); st.setTurnKey('l', false); run(30);
console.log('yaw after 3 s of Q', st.yaw.toFixed(2));
st.walkToPoint(10, 10); run(200);
console.log('walkToPoint ->', st.pen.position.x.toFixed(2), st.pen.position.z.toFixed(2));
R.dispose();
