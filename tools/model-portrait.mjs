// Renders the 220 px collection picture of a pet from its .glb model (same framing as world.js portrait()).
// Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/model-portrait.mjs hamster /tmp/_tex_raw.rgba 1024
import fs from 'fs';
import * as THREE from 'three';
import { makeRenderer } from './glr.mjs';
import { loadGlb } from './glb-view.mjs';
import { rigModel } from '../src/rig.js';
import { bake } from './rig-bake.mjs';
import { cfg } from './model-cfg.mjs';
const [,, id = 'hamster', raw, size = '1024', out] = process.argv;
const g = await loadGlb(new URL(`../assets/models/${id}.glb`, import.meta.url).pathname, raw, +size);
const model = g.scene, rig = cfg[id] ? rigModel(THREE, model, cfg[id]) : null;
model.updateMatrixWorld(true); model.traverse(o => { if (o.isSkinnedMesh) { o.skeleton.update(); o.boundingBox = null; } });
const box = new THREE.Box3().setFromObject(model), sz = box.getSize(new THREE.Vector3());
model.scale.setScalar(3.2 / sz.y); box.setFromObject(model); model.position.y -= box.min.y;
if (rig) bake(THREE, rig);
// a skinned model (Meshy rig): posed on the CPU in its rest pose
let skin = null; model.traverse(o => { if (o.isSkinnedMesh) skin = o; }); if (!rig && skin) { model.updateMatrixWorld(true); bake(THREE, { mesh: skin }); }
const scene = new THREE.Scene();
scene.add(new THREE.HemisphereLight(0xffffff, 0x8899aa, 1.5));
const d = new THREE.DirectionalLight(0xfff2dd, 2.4); d.position.set(-3, 5, 6); scene.add(d);
scene.add(new THREE.AmbientLight(0xffffff, 0.3));
const holder = new THREE.Group(); holder.add(model); holder.rotation.y = -0.35; scene.add(holder);
const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50); cam.position.set(0, 2.2, 9.2); cam.lookAt(0, 1.55, 0);
const R = makeRenderer(THREE, 220, 220, 2);
fs.writeFileSync(out || new URL(`../assets/pets/${id}.png`, import.meta.url), R.png(scene, cam, true));
R.dispose(); console.log('portrait ok');
