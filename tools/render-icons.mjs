// Renders 3D item icons to assets/icons/*.png. Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/render-icons.mjs
import fs from 'fs';
import * as THREE from 'three';
import { makeRenderer } from './glr.mjs';
import { itemScene } from '../src/world.js';
const R = makeRenderer(THREE, 160, 160, 2);
for (const k of ['carrot', 'berry', 'pumpkin', 'kibble', 'cake', 'soap', 'potion', 'egg', 'gift', 'coins', 'gems', 'plot', 'fish', 'goldfish']) {
  const s = itemScene(THREE, k);
  fs.writeFileSync(new URL(`../assets/icons/${k}.png`, import.meta.url), R.png(s.scene, s.camera, true));
}
R.dispose();
console.log('icons ok');
