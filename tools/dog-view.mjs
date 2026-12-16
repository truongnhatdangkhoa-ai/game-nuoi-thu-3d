// The corgi on its Meshy dog skeleton, offline: its bones in the rest pose, and its run clip from the side and front.
// Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/dog-view.mjs model.glb tex.rgba 1024 out.png
import fs from 'fs';
import * as THREE from 'three';
import { loadGlb, lightScene } from './glb-view.mjs';
import { makeRenderer } from './glr.mjs';
import { bake } from './rig-bake.mjs';
import { PNG } from 'pngjs';
const [,, file, raw, size, out = '/tmp/dog.png'] = process.argv;
const gltf = await loadGlb(file, raw, +size);
const scene = lightScene(); scene.add(gltf.scene);
let mesh; gltf.scene.traverse(o => { if (o.isSkinnedMesh) mesh = o; });
gltf.scene.updateMatrixWorld(true);
if (process.env.BONES) for (const b of mesh.skeleton.bones) { const p = b.getWorldPosition(new THREE.Vector3()); console.log(b.name.padEnd(16), p.toArray().map(v => v.toFixed(3)).join(' '), '<-', b.parent && b.parent.name); }
const mixer = new THREE.AnimationMixer(gltf.scene), clip = gltf.animations.find(a => new RegExp(process.env.CLIP || '.').test(a.name)) || gltf.animations[0];
console.log('clip', clip && clip.name, clip && clip.duration.toFixed(3));
const act = clip && !process.env.REST && mixer.clipAction(clip); if (act) act.play();
const R = makeRenderer(THREE, 300, 300, 2), cam = new THREE.PerspectiveCamera(30, 1, 0.01, 100);
const rig = { mesh }; const box = new THREE.Box3().setFromObject(gltf.scene), c = box.getCenter(new THREE.Vector3()), h = box.getSize(new THREE.Vector3()).y;
const times = (process.env.T || '0,0.1,0.2,0.3').split(',').map(Number), views = [Math.PI / 2, 0, -Math.PI / 4];
const sheet = new PNG({ width: 300 * times.length, height: 300 * views.length });
views.forEach((a, j) => times.forEach((t, i) => {
  if (act) { mixer.setTime(t); }
  gltf.scene.updateMatrixWorld(true); bake(THREE, rig);
  cam.position.set(c.x + Math.sin(a) * h * 3, c.y + h * 0.3, c.z + Math.cos(a) * h * 3); cam.lookAt(c);
  PNG.bitblt(PNG.sync.read(R.png(scene, cam)), sheet, 0, 0, 300, 300, i * 300, j * 300);
}));
fs.writeFileSync(out, PNG.sync.write(sheet));
