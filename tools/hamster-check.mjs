// Offline check of a rigged pet model in the game: loads the .glb through Stage.loadModel with its rig,
// then takes pictures standing, walking, eating, waving and on the coaster.
// Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/hamster-check.mjs [outPrefix] [w] [h]
import fs from 'fs';
import * as THREE from 'three';
import { makeRenderer } from './glr.mjs';
import { Stage } from '../src/scene3d.js';
import { PET_MODELS } from '../src/models.js';
import { bake } from './rig-bake.mjs';
globalThis.self ??= globalThis;
globalThis.ProgressEvent ??= class extends Event { constructor(t, o = {}) { super(t); Object.assign(this, o); } };
const [pre = '/tmp/ham', w = 960, h = 640] = process.argv.slice(2);
const R = makeRenderer(THREE, +w, +h, 1);
const st = new Stage(R.r, {});
st.setPet('hamster', { stage: 1 }); st.resize(+w, +h);
const glb = fs.readFileSync(new URL('../assets/models/hamster.glb', import.meta.url));
const orig = console.warn; let warns = 0; console.warn = (...a) => { warns++; orig(...a); };
const oe = console.error; console.error = () => {};
await st.loadModel('hamster', 'data:model/gltf-binary;base64,' + glb.toString('base64'), PET_MODELS.hamster.rig);
console.error = oe;
console.log('rigged', !!st.rig, 'bones', st.rig && Object.keys(st.rig.bones).length);
// texture: headless has no image decoder, so give it the raw pixels
const raw = process.env.TEX || '/tmp/_tex_raw.rgba';
if (fs.existsSync(raw)) { const t = new THREE.DataTexture(new Uint8Array(fs.readFileSync(raw)), 1024, 1024); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true; st.rig.mesh.material.map = t; st.rig.mesh.material.needsUpdate = true; }
const run = (n, c) => { let i = 0; for (; i < n && !(c && c()); i++) st.update(1 / 30); return i; };
const shot = name => { bake(THREE, st.rig); fs.writeFileSync(`${pre}-${name}.png`, R.png(st.scene, st.camera)); };
run(40); st.zoom && st.zoom(0.55); run(20); shot('idle');
const head0 = st.rig.bones.head.rotation.clone();
const p0 = st.pen.position.clone(); st.walkTo ? st.walkToPoint(p0.x + 6, p0.z + 2) : null; run(9);
const legs = []; for (let i = 0; i < 12; i++) { run(1); legs.push(+st.rig.bones.legL.rotation.x.toFixed(2)); }
console.log('walking', st.walk.moving, 'left leg swing', legs.join(' ')); shot('walk');
st.walkHome(); run(900, () => st.isHome() && !st.walk.target);
st.play('eat'); run(20); console.log('eat: left paw', st.rig.bones.armL.rotation.x.toFixed(2)); shot('eat'); run(80);
st.play('pat'); run(8); console.log('pat: right paw', st.rig.bones.armR.rotation.x.toFixed(2)); shot('wave'); run(40);
let ok = false; st.goRide('coaster', () => { ok = true; }); run(4000, () => ok);
let done = false; st.startRide('coaster', () => { done = true; }); run(300);
console.log('coaster arms', st.rig.bones.armL.rotation.x.toFixed(2)); shot('coaster');
run(3000, () => done); console.log('coaster done', done, 'warnings', warns);
R.dispose();
