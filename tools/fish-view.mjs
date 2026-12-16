// Pictures of the girl or the boy fishing from a spot on the fishing island, both hands on the rod's handle:
// from the side, from in front and from behind, while waiting and while reeling in.
// Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/fish-view.mjs [out.png] [girl|boy] [spot number]
import fs from 'fs';
import * as THREE from 'three';
import { PNG } from 'pngjs';
import { makeRenderer } from './glr.mjs';
globalThis.self ??= globalThis;
const [out = '/tmp/fish-view.png', hero = 'girl', spotA = '0'] = process.argv.slice(2);
const { Stage } = await import('../src/stage.js');
(await import('./props-node.mjs')).fillPropFiles();
const W = 420, H = 460, R = makeRenderer(THREE, W, H, 1);
const st = new Stage(R.r, { hero });
await st.propsReady; st.setPet('pinkcat', { stage: 1 }); st.resize(W, H);
await st.modelReady; await st.playerReady;
const { bake } = await import('./rig-bake.mjs');
const G = st.heroAnim; G.look.next = 1e9; G.look.tx = G.look.ty = G.look.x = G.look.y = 0;
const P = st.player, cam = new THREE.PerspectiveCamera(32, W / H, 0.05, 400), shots = [];
const run = n => { for (let i = 0; i < n; i++) st.update(1 / 30); };
const r = st.rides.list.filter(r => r.id === 'fish')[+spotA];
P.position.set(r.entry[0], st.standAt(r.entry[0], r.entry[1]), r.entry[1]); run(5);
st.rides.board(r); run(60);
// the way she faces: along the rod, flat
const fwd = () => { const r = st.rides.mods[0].rod; return new THREE.Vector3(0, 0, 1).applyQuaternion(r.getWorldQuaternion(new THREE.Quaternion())).setY(0).normalize(); };
const handsAt = () => { const a = G.b.lHand.getWorldPosition(new THREE.Vector3()), b = G.b.rHand.getWorldPosition(new THREE.Vector3()); return a.add(b).multiplyScalar(0.5); };
const snap = (name, side, dist = 2.6, zoom = false, up = 0.25) => {
  G.model.updateMatrixWorld(true); bake(THREE, G);
  const f = fwd(), a = Math.atan2(f.x, f.z) + side;
  const c = zoom ? handsAt() : P.position.clone().add(new THREE.Vector3(0, 0.75, 0)).addScaledVector(f, 0.3);
  cam.position.set(c.x + Math.sin(a) * dist, c.y + up, c.z + Math.cos(a) * dist); cam.lookAt(c); st.sky.position.copy(cam.position);
  shots.push([name, PNG.sync.read(R.png(st.scene, cam))]); console.log(name, st.rides.on && st.rides.on.f && st.rides.on.f.phase);
};
// the game's own camera, and the same way of looking from nearer
const snapGame = (name, k) => {
  G.model.updateMatrixWorld(true); bake(THREE, G);
  const c = handsAt(); cam.position.copy(st.camera.position).lerp(c, k); cam.lookAt(c); cam.fov = 32; cam.updateProjectionMatrix(); st.sky.position.copy(cam.position);
  shots.push([name, PNG.sync.read(R.png(st.scene, cam))]); console.log(name);
};
snapGame('game', 0.55); snapGame('game-near', 0.85);
snap('right', -1.4); snap('front', 0.35); snap('left', 1.4); snap('z-front', 0.3, 0.75, true, 0.1); snap('z-right', -1.1, 0.75, true, 0.15); snap('z-left', 1.1, 0.75, true, 0.15); snap('z-top', 0.2, 0.6, true, 0.45);
{ const rod = st.rides.mods[0].rod; rod.children.forEach(c => c.visible = false); snap('n-front', 0.3, 0.5, true, 0.1); snap('n-right', -1.1, 0.5, true, 0.15); snap('n-left', 1.1, 0.5, true, 0.15); snap('n-top', 0.2, 0.45, true, 0.3); rod.children.forEach(c => c.visible = true); }
const f = st.rides.on.f; f.phase = 'reel'; f.t = 0.6; run(2); f.phase = 'reel'; f.t = 0.6; snap('reel', -1.57);
const cols = 4, rows = Math.ceil(shots.length / cols), sheet = new PNG({ width: W * cols, height: H * rows });
shots.forEach(([, p], i) => PNG.bitblt(p, sheet, 0, 0, W, H, (i % cols) * W, Math.floor(i / cols) * H));
fs.writeFileSync(out, PNG.sync.write(sheet)); console.log('sheet', out);
