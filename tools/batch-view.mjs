// Renders every prepared prop (name.glb + name.rgba 512px) in a folder from two sides.
// Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/batch-view.mjs dir outdir [texSize]
import fs from 'fs';
import path from 'path';
import * as THREE from 'three';
import { loadGlb, lightScene } from './glb-view.mjs';
import { makeRenderer } from './glr.mjs';
import { PNG } from 'pngjs';
const [,, dir, outDir, tsz = '512'] = process.argv;
fs.mkdirSync(outDir, { recursive: true });
const R = makeRenderer(THREE, 260, 260, 2);
const cam = new THREE.PerspectiveCamera(30, 1, 0.01, 100);
for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.glb')).sort()) {
  const base = path.join(dir, f.slice(0, -4));
  const gltf = await loadGlb(base + '.glb', base + '.rgba', +tsz);
  const scene = lightScene(); scene.background = new THREE.Color(0xeeece4); scene.add(gltf.scene);
  const box = new THREE.Box3().setFromObject(gltf.scene), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
  const r = Math.max(s.x, s.y, s.z);
  const sheet = new PNG({ width: 520, height: 260 });
  [0.5, Math.PI + 0.5].forEach((a, i) => {
    cam.position.set(c.x + Math.sin(a) * r * 2.3, c.y + r * 0.7, c.z + Math.cos(a) * r * 2.3); cam.lookAt(c);
    PNG.bitblt(PNG.sync.read(R.png(scene, cam)), sheet, 0, 0, 260, 260, i * 260, 0);
  });
  fs.writeFileSync(path.join(outDir, f.slice(0, -4) + '.png'), PNG.sync.write(sheet));
}
R.dispose();
