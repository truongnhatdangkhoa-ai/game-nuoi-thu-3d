// Offline look at the south: the coaster, the pool and the water slide.
// Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/south-check.mjs [outPrefix] [w] [h]
import fs from 'fs';
import * as THREE from 'three';
import { makeRenderer } from './glr.mjs';
import { Stage } from '../src/scene3d.js';
const [pre = '/tmp/south', w = 1280, h = 720] = process.argv.slice(2);
const R = makeRenderer(THREE, +w, +h, 1);
const st = new Stage(R.r, {});
st.setPet('fire', { stage: 1 }); st.resize(+w, +h);
const run = (n, c) => { let i = 0; for (; i < n && !(c && c()); i++) st.update(1 / 30); return i; };
const shot = name => { R.r.setSize(+w, +h, false); fs.writeFileSync(`${pre}-${name}.png`, R.png(st.scene, st.camera)); };
const view = (x, y, z, lx, ly, lz) => { st.camera.position.set(x, y, z); st.camera.lookAt(lx, ly, lz); st.camera.updateMatrixWorld(); };
run(5);
st.scene.fog = null;
view(-2, 18, 40, -12, 4, 60); shot('coaster');
view(4, 14, 42, 16, 3, 60); shot('slide');
view(0, 70, 58, 0, 0, 58.1); shot('top');
view(31, 9, 54, 24.5, 6.5, 70); shot('tower');
view(23.5, 5.5, 60.5, 24.8, 4, 70); shot('tower2');
R.dispose();
