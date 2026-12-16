// How far a Meshy walk or run clip carries the body in one cycle, from the planted foot sliding back.
// The clips run on the spot, so the game needs this number to play them at the pace the body moves.
// Run: node tools/clip-stride.mjs assets/models/girl-anim.glb
import fs from 'fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
globalThis.self ??= globalThis;
const buf = fs.readFileSync(process.argv[2]);
const gltf = await new Promise((res, rej) => new GLTFLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '', res, rej));
const m = gltf.scene, mixer = new THREE.AnimationMixer(m);
const bone = n => m.getObjectByName('mixamorig' + n);
const feet = [bone('LeftFoot'), bone('RightFoot')], toes = [bone('LeftToeBase'), bone('RightToeBase')];
for (const c of gltf.animations) {
  mixer.stopAllAction(); const a = mixer.clipAction(c); a.play();
  const N = 240, D = c.duration, pts = [];
  for (let i = 0; i <= N; i++) { a.time = (i / N) * D; mixer.update(0); m.updateMatrixWorld(true); pts.push(feet.map((f, k) => (toes[k] || f).getWorldPosition(new THREE.Vector3()))); }
  const minY = Math.min(...pts.flat().map(p => p.y));
  let sum = 0, n = 0;
  for (let i = 1; i <= N; i++) for (let k = 0; k < 2; k++) { const p = pts[i][k], q = pts[i - 1][k]; if (p.y < minY + 0.03 && q.y < minY + 0.03) { sum += (q.z - p.z) / (D / N); n++; } }
  const v = sum / n; let lf = 0, best = -1e9; pts.forEach((p, i) => { if (p[0].z > best) { best = p[0].z; lf = i / N; } });
  console.log(c.name, 'duration', D.toFixed(4), 'speed', v.toFixed(3), 'm/s', 'cycle', (v * D).toFixed(3), 'left foot ahead at', lf.toFixed(2), 'hips', bone('Hips').getWorldPosition(new THREE.Vector3()).y.toFixed(3));
}
