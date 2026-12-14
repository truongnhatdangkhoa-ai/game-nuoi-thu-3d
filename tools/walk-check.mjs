// Checks how the pet walks: speeding up and slowing down, turning round, whether the feet keep
// pace with the ground, and a strip of frames from the side over one stride.
// Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/walk-check.mjs [pet] [out.png]
// For a Meshy pet (hamster, bunny) the model is loaded from assets/models with its colour picture
// unpacked to /tmp/_tex_raw.rgba (hamster) or /tmp/_tex_bunny.rgba (bunny), 1024 square.
import fs from 'fs';
import * as THREE from 'three';
import { PNG } from 'pngjs';
import { makeRenderer } from './glr.mjs';
import { bake } from './rig-bake.mjs';
globalThis.self ??= globalThis;
const [pet = 'spirit', out = '/tmp/walk-strip.png'] = process.argv.slice(2);
const { Stage } = await import('../src/stage.js');
const { PET_MODELS } = await import('../src/models.js');
const W = 300, H = 300;
const R = makeRenderer(THREE, W, H, 1);
const st = new Stage(R.r, { low: true });
st.setPet('panda', { stage: 1 }); st.resize(W, H);
if (PET_MODELS[pet]) {
  // load the model the same way the game does, minus the browser-only texture loader
  const { loadGlb } = await import('./glb-view.mjs');
  const { rigModel } = await import('../src/rig.js');
  const raw = pet === 'bunny' ? '/tmp/_tex_bunny.rgba' : '/tmp/_tex_raw.rgba';
  const g = await loadGlb(new URL(`../assets/models/${pet}.glb`, import.meta.url).pathname, raw, 1024);
  const model = g.scene, rig = rigModel(THREE, model, PET_MODELS[pet].rig);
  const box = new THREE.Box3().setFromObject(model), size = box.getSize(new THREE.Vector3());
  model.scale.setScalar(3.2 / size.y); box.setFromObject(model); model.position.y -= box.min.y;
  const holder = new THREE.Group(); holder.add(model);
  holder.userData = { body: holder, head: null, eyes: [], wings: [], tail: null, legs: [], model: true };
  st.petRoot.remove(st.pet); st.pet = holder; st.petRoot.add(holder); st.rig = rig;
  st.petId = pet;
} else st.setPet(pet, { stage: 1 });
const dt = 1 / 60, w = st.walk, run = n => { for (let i = 0; i < n; i++) st.update(dt); };
const home = () => { st.setMove(0, 0); st.pen.position.set(5, st.pen.position.y, 2.4); w.v = 0; w.face = Math.PI / 2; st.yawT = st.yaw = -Math.PI / 2; run(5); };
run(30);
const log = [];
const row = (t, note = '') => log.push(`${t.toFixed(2)}s v=${w.v.toFixed(2)} face=${(w.face * 180 / Math.PI).toFixed(0)}° turn=${w.turn.toFixed(2)} dist=${w.dist.toFixed(2)} ${note}`);
// 1) push the stick forward for 1.2 s, then let go
home();
st.setMove(0, 1);
for (let i = 0; i < 72; i++) { st.update(dt); if (i % 12 === 0) row(i * dt, 'stick'); }
st.setMove(0, 0);
for (let i = 0; i < 48; i++) { st.update(dt); if (i % 8 === 0) row(1.2 + i * dt, 'let go'); }
// 2) turn right round: stick backwards
st.setMove(0, -1);
for (let i = 0; i < 60; i++) { st.update(dt); if (i % 6 === 0) row(2 + i * dt, 'turn back'); }
st.setMove(0, 0); run(60);
console.log(log.join('\n'));
// 3) feet versus ground: one stride per 1.45 units covered, whatever the speed
home(); const d0 = w.dist; st.setMove(0, 0.5); run(120); const half = w.dist - d0;
home(); const d1 = w.dist; st.setMove(0, 1); run(120); const full = w.dist - d1; st.setMove(0, 0); run(60);
console.log(`half stick: ${(half / 2).toFixed(2)} u/s, ${(half / 1.45 / 2).toFixed(2)} steps/s; full stick: ${(full / 2).toFixed(2)} u/s, ${(full / 1.45 / 2).toFixed(2)} steps/s`);
// 4) a strip from the side over one stride at full speed
home(); st.setMove(0, 1); run(40);
// only the pet and the lights, on a plain background, so nothing stands in front of it
st.scene.children.forEach(o => { if (o !== st.pen && !o.isLight) o.visible = false; });
st.scene.background = new THREE.Color(0xdff0e6); st.scene.fog = null;
const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 200), imgs = [];
const span = st.rig && st.rig.c.gait === 'hop' ? 1.75 : 1.45, frames = 8;
let next = w.dist;
let guard = 0;
while (imgs.length < frames && guard++ < 4000) {
  st.update(1 / 240);
  if (w.dist >= next) {
    next += span / frames;
    const p = st.pen.position, f = w.face, sx = Math.cos(f), sz = -Math.sin(f);
    cam.position.set(p.x - sx * 2.6, p.y + 0.7, p.z - sz * 2.6); cam.lookAt(p.x, p.y + 0.55, p.z);
    st.sky.position.copy(cam.position);
    if (st.rig) { st.scene.updateMatrixWorld(true); bake(THREE, st.rig); }
    imgs.push(PNG.sync.read(R.png(st.scene, cam)));
  }
}
const sheet = new PNG({ width: W * frames, height: H });
imgs.forEach((im, i) => PNG.bitblt(im, sheet, 0, 0, W, H, i * W, 0));
fs.writeFileSync(out, PNG.sync.write(sheet));
console.log('strip', out);
