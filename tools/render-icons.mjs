// Renders 3D item icons to assets/icons/*.png. Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/render-icons.mjs
import fs from 'fs';
import * as THREE from 'three';
import { makeRenderer } from './glr.mjs';
import { itemScene } from '../src/world.js';
import { fruitGeo } from '../src/orchard.js';
const R = makeRenderer(THREE, 160, 160, 2);
for (const k of ['carrot', 'berry', 'pumpkin', 'kibble', 'cake', 'soap', 'potion', 'egg', 'gift', 'coins', 'gems', 'plot', 'fish', 'goldfish']) {
  const s = itemScene(THREE, k);
  fs.writeFileSync(new URL(`../assets/icons/${k}.png`, import.meta.url), R.png(s.scene, s.camera, true));
}
// the orchard's fruit, drawn from the same shapes that hang on the trees
const big = { apple: 7.5, orange: 7, peach: 7.5, mango: 6.5, pear: 6.5, banana: 7 };
for (const k of Object.keys(big)) {
  const s = itemScene(THREE, 'none');
  const m = new THREE.Mesh(fruitGeo(THREE, k), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 }));
  m.scale.setScalar(big[k]); m.position.set(0, k === 'banana' ? 1.15 : 0.9, 0); m.rotation.set(0.15, -0.5, k === 'banana' ? 0.2 : 0);
  s.scene.add(m);
  fs.writeFileSync(new URL(`../assets/icons/${k}.png`, import.meta.url), R.png(s.scene, s.camera, true));
}
R.dispose();
console.log('icons ok');
