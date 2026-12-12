// Reference pictures of each pet for making real 3D models in Meshy (image to 3D):
// front, side and back views, 1024 px on a white background.
// Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/meshy-refs.mjs [outDir]
import fs from 'fs';
import * as THREE from 'three';
import { makeRenderer } from './glr.mjs';
import { portrait, PETS } from '../src/world.js';
const out = process.argv[2] || '/tmp/meshy-refs';
fs.mkdirSync(out, { recursive: true });
const R = makeRenderer(THREE, 1024, 1024, 1);
for (const v of PETS) {
  for (const [name, a] of [['truoc', 0], ['ben', Math.PI / 2], ['sau', Math.PI]]) {
    const s = portrait(THREE, v);
    s.scene.background = new THREE.Color(0xffffff);
    const pet = s.scene.children.find(o => o.isGroup || o.type === 'Group');
    pet.rotation.y = a;
    s.camera.fov = 34; s.camera.position.set(0, 2.0, 10); s.camera.lookAt(0, 1.5, 0); s.camera.updateProjectionMatrix();
    fs.writeFileSync(`${out}/${v.id}-${name}.png`, R.png(s.scene, s.camera));
  }
}
R.dispose();
console.log('refs ok', out);
