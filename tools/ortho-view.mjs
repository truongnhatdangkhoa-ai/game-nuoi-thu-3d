// Front (looking down -z), side (down -x) and top views of a .glb, orthographic, with a grid every 0.1 units.
// Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/ortho-view.mjs model.glb tex.rgba texSize out.png [half]
import fs from 'fs';
import * as THREE from 'three';
import { makeRenderer } from './glr.mjs';
import { loadGlb, lightScene } from './glb-view.mjs';
import { PNG } from 'pngjs';
const [,, file, raw, size, out, halfS] = process.argv, half = +halfS || 1.05;
const gltf = await loadGlb(file, raw, +size);
const S = 600, R = makeRenderer(THREE, S, S, 2), scene = lightScene(); scene.add(gltf.scene);
const grid = new THREE.Group(); scene.add(grid);
const lm = new THREE.LineBasicMaterial({ color: 0x00ff66, transparent: true, opacity: 0.35, depthTest: false });
const lm2 = new THREE.LineBasicMaterial({ color: 0xff3333, depthTest: false });
const sheet = new PNG({ width: S * 3, height: S });
const views = [['front', [0, 0, 5], [0, 1, 0]], ['side', [5, 0, 0], [0, 1, 0]], ['top', [0, 5, 0], [0, 0, -1]]];
views.forEach(([name, p, up], vi) => {
  grid.clear();
  for (let i = -10; i <= 10; i++) {
    const v = i / 10 * half / 1.0 * 1.0, m = i === 0 ? lm2 : lm, a = [], b = [];
    const k = i * 0.1;
    if (name === 'front') { a.push(new THREE.Vector3(k, -2, 2), new THREE.Vector3(k, 2, 2)); b.push(new THREE.Vector3(-2, k, 2), new THREE.Vector3(2, k, 2)); }
    if (name === 'side') { a.push(new THREE.Vector3(2, -2, k), new THREE.Vector3(2, 2, k)); b.push(new THREE.Vector3(2, k, -2), new THREE.Vector3(2, k, 2)); }
    if (name === 'top') { a.push(new THREE.Vector3(k, 2, -2), new THREE.Vector3(k, 2, 2)); b.push(new THREE.Vector3(-2, 2, k), new THREE.Vector3(2, 2, k)); }
    grid.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(a), m), new THREE.Line(new THREE.BufferGeometry().setFromPoints(b), m));
  }
  const cam = new THREE.OrthographicCamera(-half, half, half, -half, 0.01, 20); cam.position.set(...p); cam.up.set(...up); cam.lookAt(0, 0, 0);
  const img = PNG.sync.read(R.png(scene, cam));
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) for (let c = 0; c < 4; c++) sheet.data[(y * S * 3 + vi * S + x) * 4 + c] = img.data[(y * S + x) * 4 + c];
});
fs.writeFileSync(out, PNG.sync.write(sheet));
