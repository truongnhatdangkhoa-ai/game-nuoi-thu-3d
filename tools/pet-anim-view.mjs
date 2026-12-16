// Pictures of the hamster on its Meshy skeleton in the game: standing, walking and running after the child,
// and the care actions made with its paws (eating, playing, bathing, a wave, sleeping), on a ride, swimming.
// Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/pet-anim-view.mjs [out.png]
import fs from 'fs';
import * as THREE from 'three';
import { PNG } from 'pngjs';
import { makeRenderer } from './glr.mjs';
globalThis.self ??= globalThis;
const [out = '/tmp/pet-sheet.png', PET = 'hamster'] = process.argv.slice(2);
const { Stage } = await import('../src/stage.js');
(await import('./props-node.mjs')).fillPropFiles();
const W = 360, H = 400;
const R = makeRenderer(THREE, W, H, 1);
const st = new Stage(R.r, {});
await st.propsReady; st.setPet(PET, { stage: 1 }); st.resize(W, H);
await st.modelReady; await st.playerReady;
const { bake } = await import('./rig-bake.mjs');
const A = st.petAnim; console.log('pet anim', !!A, A && Object.keys(A.act || {}));
const P = st.pen, cam = new THREE.PerspectiveCamera(30, W / H, 0.05, 400);
const shots = [];
const snap = (name, side = 0.5) => {
  A.model.updateMatrixWorld(true); bake(THREE, A);
  const a = P.rotation.y + st.petRoot.rotation.y + side, c = P.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.55, 0));
  cam.position.set(c.x + Math.sin(a) * 2.6, c.y + 0.45, c.z + Math.cos(a) * 2.6); cam.lookAt(c); st.sky.position.copy(cam.position);
  shots.push([name, PNG.sync.read(R.png(st.scene, cam))]); console.log(name);
};
const run = n => { for (let i = 0; i < n; i++) st.update(1 / 30); };
st.player.position.set(0, 0, 6); run(60);
snap('idle', 0.4); snap('idle-front', 0);
st.walkPath(0, 10); run(14); snap('follow-1', 1.57); st.walkPath(-8, 22); run(30); snap('follow-run', 1.57); run(4); snap('follow-run2', 1.57);
st.stopWalk(); st.walk.v = 0; run(90);
for (const k of ['eat', 'play', 'bath', 'pat', 'train', 'lose']) { st.play(k); run(18); snap(k, 0.5); st.fx = null; run(10); }
st.sleeping = true; run(40); snap('sleep', 0.5); st.sleeping = false; run(20);
const rides = st.rides, poses0 = rides.poses.bind(rides);
rides.poses = () => ({ girl: 'chair', pet: 'sit', board: null, fishing: null }); run(30); snap('ride-sit', 0.8);
rides.poses = () => ({ girl: 'fast', pet: 'fast', board: null, fishing: null }); run(30); snap('ride-slide', 0.8);
rides.poses = poses0; run(30);
const sw = st.swimming.bind(st); st.swimming = () => true; run(30); snap('swim', 1.4); st.swimming = sw;
const cols = 6, rows = Math.ceil(shots.length / cols), sheet = new PNG({ width: W * cols, height: H * rows });
shots.forEach(([, p], i) => PNG.bitblt(p, sheet, 0, 0, W, H, (i % cols) * W, Math.floor(i / cols) * H));
fs.writeFileSync(out, PNG.sync.write(sheet)); console.log('sheet', out);
