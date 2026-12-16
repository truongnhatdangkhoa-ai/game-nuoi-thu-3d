// A picture of the whole world from straight above (no fog), with a grid every 10 m: to check the layout.
// Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/map-view.mjs [out.png] [half] [cx] [cz] [size]
import fs from 'fs';
import * as THREE from 'three';
import { makeRenderer } from './glr.mjs';
globalThis.self ??= globalThis;
const [out = '/tmp/map.png', half = '170', cx = '0', cz = '0', size = '1600'] = process.argv.slice(2);
const S = +size, H = +half;
const { Stage } = await import('../src/stage.js');
(await import('./props-node.mjs')).fillPropFiles(128);
const R = makeRenderer(THREE, S, S, 1);
const st = new Stage(R.r, { hero: 'girl' });
await st.propsReady; st.setPet('hamster', { stage: 1 }); st.resize(S, S);
for (let i = 0; i < 5; i++) st.update(1 / 30);
st.scene.fog = null;
if (process.env.GRID) {
  const g = new THREE.Group(), m = new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25, depthTest: false }), m2 = new THREE.LineBasicMaterial({ color: 0xff0000, depthTest: false });
  for (let k = -300; k <= 300; k += 10) for (const l of [[[k, 30, -300], [k, 30, 300]], [[-300, 30, k], [300, 30, k]]]) g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(l.map(p => new THREE.Vector3(...p))), k === 0 ? m2 : m));
  st.scene.add(g);
}
const cam = new THREE.OrthographicCamera(-H, H, H, -H, 1, 900);
cam.position.set(+cx, 400, +cz); cam.up.set(0, 0, -1); cam.lookAt(+cx, 0, +cz);
st.sky.position.copy(cam.position);
fs.writeFileSync(out, R.png(st.scene, cam));
console.log('ok', out);
