// The corgi's made poses (src/dog.js), offline: each one from the side and from three-quarters in front.
// Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/dog-poses.mjs tex.rgba 1024 out.png [stand,sit,...]
import fs from 'fs';
import * as THREE from 'three';
import { loadGlb, lightScene } from './glb-view.mjs';
import { makeRenderer } from './glr.mjs';
import { bake } from './rig-bake.mjs';
import { DogAnim } from '../src/dog.js';
import { PNG } from 'pngjs';
const [,, raw, size, out = '/tmp/dogp.png', list = 'stand,sit,lie,sleep,eat,play,bath,pat,sad,swim,walk,run'] = process.argv;
const gltf = await loadGlb(new URL('../assets/models/corgi-anim.glb', import.meta.url).pathname, raw, +size);
gltf.scene.traverse(o => { if (o.isMesh) { o.material.metalness = 0; o.material.roughness = 0.85; } });
const scene = lightScene(); const holder = new THREE.Group(); holder.add(gltf.scene); scene.add(holder);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshLambertMaterial({ color: 0x77bb66 })); ground.rotation.x = -Math.PI / 2; scene.add(ground);
const A = new DogAnim(gltf.scene, gltf.animations);
let mesh; gltf.scene.traverse(o => { if (o.isSkinnedMesh) mesh = o; }); const rig = { mesh };
const R = makeRenderer(THREE, 300, 300, 2), cam = new THREE.PerspectiveCamera(30, 1, 0.01, 100);
const poses = list.split(','), views = [Math.PI / 2, Math.PI / 5];
const sheet = new PNG({ width: 300 * poses.length, height: 300 * views.length });
poses.forEach((p, i) => {
  const s = { t: 3, dt: 1 / 30, kind: null, ft: 0.15, pose: null, swim: false, sleeping: false, sad: false, happy: false, walk: 0, moved: 0, speed: 0 };
  if (p === 'sit') s.pose = 'chair'; else if (p === 'sleep') s.sleeping = true; else if (p === 'sad') s.sad = true; else if (p === 'swim') s.swim = true;
  else if (p === 'walk' || p === 'run') { s.walk = 1; s.speed = p === 'run' ? 3.5 : 1; } else if (p === 'lie') s.kind = 'sleep'; else if (p !== 'stand') s.kind = p;
  A.move = 0; A.drop = 0;
  for (let f = 0; f < 40; f++) { s.t += 1 / 30; s.ft += 1 / 30; s.moved = s.walk ? s.speed / 30 : 0; A.update(s); }
  gltf.scene.updateMatrixWorld(true); bake(THREE, rig);
  views.forEach((a, j) => {
    cam.position.set(Math.sin(a) * 1.7, 0.6, Math.cos(a) * 1.7); cam.lookAt(0, 0.3, 0);
    PNG.bitblt(PNG.sync.read(R.png(scene, cam)), sheet, 0, 0, 300, 300, i * 300, j * 300);
  });
  console.log(p, 'drop', A.drop.toFixed(3));
});
fs.writeFileSync(out, PNG.sync.write(sheet));
