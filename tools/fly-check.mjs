// Butterflies: a sheet of each kind at three wing angles (top row seen from above, bottom from the side), then a game view.
// Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/fly-check.mjs [outPrefix]
import fs from 'fs';
import * as THREE from 'three';
import { makeRenderer } from './glr.mjs';
globalThis.self ??= globalThis;
const pre = process.argv[2] || '/tmp/fly';
const { Stage } = await import('../src/stage.js');
(await import('./props-node.mjs')).fillPropFiles();
const R = makeRenderer(THREE, 1280, 720, 1);
const st = new Stage(R.r, {}); st.setPet('panda', { stage: 1 }); st.resize(1280, 720);
await st.propsReady;
console.log('butterflies', st.bflies.length);
// sheet
const sc = new THREE.Scene(); sc.background = new THREE.Color(0xdfe8f0);
sc.add(new THREE.HemisphereLight(0xffffff, 0x888888, 2.2)); const dl = new THREE.DirectionalLight(0xffffff, 1.5); dl.position.set(1, 3, 2); sc.add(dl);
const kinds = st.bflies.slice(+(process.env.FROM || 0), +(process.env.FROM || 0) + 8);
kinds.forEach((b, i) => [-0.4, 0.4, 1.1].forEach((f, j) => {
  for (const side of [0, 1]) {
    const m = new THREE.Mesh(b.geometry, b.material.clone()); m.material.onBeforeCompile = b.material.onBeforeCompile; m.material.customProgramCacheKey = b.material.customProgramCacheKey;
    m.material.userData.flap = { value: f };
    const ob = b.material.onBeforeCompile; m.material.onBeforeCompile = sh => { ob(sh); sh.uniforms.uFlap = m.material.userData.flap; };
    m.position.set(i * 0.55 - 1.9, side ? -0.9 : 0.6 - j * 0.0, (j - 1) * 0.5 + (side ? 0 : 0));
    if (side) { m.position.set(i * 0.55 - 1.9, -0.5 - j * 0.33, 0); m.rotation.y = Math.PI / 2; }
    else m.position.set(i * 0.55 - 1.9, 0.9 - j * 0.4, 0), m.rotation.x = Math.PI / 2;
    sc.add(m);
  }
}));
const cam = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 50); cam.position.set(0, 0, 5); cam.lookAt(0, 0, 0);
fs.writeFileSync(pre + '-sheet.png', R.png(sc, cam));
for (let i = 0; i < 90; i++) st.update(1 / 30);
const b = st.bflies[0].position, c2 = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 900);
c2.position.set(b.x + 1.6, b.y + 0.9, b.z + 1.6); c2.lookAt(b);
fs.writeFileSync(pre + '-near.png', R.png(st.scene, c2));
fs.writeFileSync(pre + '-game.png', R.png(st.scene, st.camera));
for (let i = 0; i < 300; i++) st.update(1 / 30);
console.log('modes', st.bflies.map(m => m.userData.fly.mode[0]).join(''), 'heights', st.bflies.map(m => m.position.y.toFixed(1)).join(' '));
