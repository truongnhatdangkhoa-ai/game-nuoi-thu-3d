// Checks the model swap: exports a small test pet to .glb, loads it through Stage.loadModel, renders it.
// Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/model-check.mjs out.png
import fs from 'fs';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { makeRenderer } from './glr.mjs';
import { Stage } from '../src/scene3d.js';

globalThis.ProgressEvent ??= class extends Event { constructor(t, o = {}) { super(t); Object.assign(this, o); } };
globalThis.FileReader ??= class { readAsArrayBuffer(b) { b.arrayBuffer().then(r => { this.result = r; this.onloadend && this.onloadend(); }); } readAsDataURL(b) { b.arrayBuffer().then(r => { this.result = 'data:application/octet-stream;base64,' + Buffer.from(r).toString('base64'); this.onloadend && this.onloadend(); }); } };
const out = process.argv[2] || '/tmp/model.png';
const test = new THREE.Group(); test.name = 'pet';
const m = c => new THREE.MeshStandardMaterial({ color: c });
const body = new THREE.Mesh(new THREE.BoxGeometry(20, 24, 16), m(0xff66aa)); body.position.y = 12; test.add(body);
const head = new THREE.Mesh(new THREE.SphereGeometry(12, 24, 16), m(0xffaa33)); head.position.y = 34; test.add(head);
test.position.y = -50; // far off the ground and 50x too big: the loader should fix both
const clip = new THREE.AnimationClip('idle', 1, [new THREE.QuaternionKeyframeTrack('pet.quaternion', [0, 1], [0, 0, 0, 1, 0, 0.479, 0, 0.878])]);
const glb = await new GLTFExporter().parseAsync(test, { binary: true, animations: [clip] });
const url = 'data:model/gltf-binary;base64,' + Buffer.from(glb).toString('base64');

const R = makeRenderer(THREE, 960, 540, 1);
const st = new Stage(R.r, {});
st.setPet('fire', { stage: 1 });
st.resize(960, 540);
await st.loadModel('fire', url);
const box = new THREE.Box3().setFromObject(st.pet);
for (let i = 0; i < 20; i++) st.update(1 / 30);
fs.writeFileSync(out, R.png(st.scene, st.camera));
console.log('model loaded:', !!st.pet.userData.model, 'height', box.max.y.toFixed(2), 'min y', box.min.y.toFixed(2), 'animated', !!st.mixer);
st.play('eat'); for (let i = 0; i < 30; i++) st.update(1 / 30);
console.log('eat effect ran without error');
R.dispose();
