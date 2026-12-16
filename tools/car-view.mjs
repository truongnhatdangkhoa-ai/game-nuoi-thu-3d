// Pictures of the car east of the plaza, and a drive tried out: get in, drive off with dust, turn, get out.
// Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/car-view.mjs [outPrefix] [pet] [girl|boy]
import fs from 'fs';
import * as THREE from 'three';
import { makeRenderer } from './glr.mjs';
globalThis.self ??= globalThis;
const [pre = '/tmp/cv/cv', pet = 'hamster', hero = 'girl'] = process.argv.slice(2), w = +(process.env.W || 1280), h = +(process.env.H || 720);
fs.mkdirSync(pre.replace(/\/[^/]*$/, ''), { recursive: true });
const { Stage } = await import('../src/stage.js');
(await import('./props-node.mjs')).fillPropFiles();
const R = makeRenderer(THREE, w, h, 1);
R.r.toneMappingExposure = 1.08;
const st = new Stage(R.r, { hero });
await st.propsReady; await st.car.ready;
st.setPet(pet, { stage: 1 }); st.resize(w, h);
await st.modelReady; await st.playerReady;
// no canvas here: draw the dust puff the game draws (util3d.js) into a texture by hand, to see it
{ const N = 64, d = new Uint8Array(N * N * 4); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const r = Math.hypot(x - 31.5, y - 31.5) / 30, a = r > 1 ? 0 : r < 0.45 ? 0.95 - r * 0.78 : 0.6 * (1 - r) / 0.55, i = (y * N + x) * 4; d.set([200, 170, 125, Math.round(a * 255)], i); }
  const t = new THREE.DataTexture(d, N, N); t.needsUpdate = true; t.colorSpace = THREE.SRGBColorSpace; st.tex.dust = t; }
const run = n => { for (let i = 0; i < n; i++) st.update(1 / 30); };
const { bake } = await import('./rig-bake.mjs');
const bakeAll = () => { for (const r of [st.rig, st.prig, st.heroAnim, st.petAnim]) if (r) { (r.model || r.mesh).updateMatrixWorld(true); bake(THREE, r); } };
const cam2 = new THREE.PerspectiveCamera(40, w / h, 0.1, 900);
const C = st.car, s = C.s;
// a view from the car's own frame: f forward, l to its left, y up, looking at (af, al, ay)
const rel = (f, l, y) => [s.x + Math.sin(s.h) * f + Math.cos(s.h) * l, y, s.z + Math.cos(s.h) * f - Math.sin(s.h) * l];
const look = (name, pos, at) => { bakeAll(); cam2.position.set(...pos); cam2.lookAt(...at); st.sky.position.copy(cam2.position); fs.writeFileSync(`${pre}-${name}.png`, R.png(st.scene, cam2)); console.log(name, 'car', s.x.toFixed(2), s.z.toFixed(2), s.h.toFixed(2), 'v', s.v.toFixed(2)); };
run(10);
look('parked', rel(3.5, 5.5, 2.6), rel(0, 0, 0.7));
const r = st.rides.list.find(r => r.id === 'car');
st.player.position.set(r.entry[0], st.standAt(r.entry[0], r.entry[1]), r.entry[1]); st.pen.position.set(r.entry[0] - 0.8, 0, r.entry[1] + 0.4); run(2);
console.log('hint', st.rideHint()); st.ridePress(); run(40);
console.log('on', !!st.rides.on);
look('seated-side', rel(0.6, 4.2, 1.5), rel(0, 0, 0.95));
look('seated-front', rel(4.2, 1.0, 1.8), rel(0, 0, 0.95));
look('seated-close', rel(1.3, 1.3, 1.65), rel(-0.1, 0.4, 1.05));
look('seated-top', rel(0.2, 0.01, 4.2), rel(0.2, 0, 0.6));
// the near side of the car cut away down the driver's middle, to see how she sits and holds the wheel
const cut = on => { R.r.localClippingEnabled = on; const dL = new THREE.Vector3(Math.cos(s.h), 0, -Math.sin(s.h)), c0 = new THREE.Vector3(s.x, 0, s.z);
  const pl = new THREE.Plane(dL.clone().negate(), 0.32 + dL.dot(c0)); C.root.traverse(o => { if (o.isMesh) { o.material.clippingPlanes = on ? [pl] : []; o.material.side = THREE.DoubleSide; o.material.needsUpdate = true; } }); };
cut(true); look('cut', rel(0.3, 3.2, 1.2), rel(0.3, 0, 1.0)); look('cut-near', rel(0.2, 1.9, 1.25), rel(0.1, 0, 1.05)); cut(false);
// drive: forward, then a left turn
st.walk.keys.add('up'); run(45);
look('drive', rel(-3, 6, 2.4), rel(0, 0, 0.6));
look('drive-back', rel(-7, 1.5, 3), rel(0, 0, 0.8));
st.walk.keys.add('left'); run(25); look('turn', rel(2, 6, 2.6), rel(0, 0, 0.7));
look('turn-close', rel(1.3, 1.3, 1.65), rel(-0.1, 0.4, 1.05));
st.walk.keys.delete('left'); st.walk.keys.delete('up'); run(60);
look('stopped', rel(3.5, 5.5, 2.6), rel(0, 0, 0.7));
console.log('hint', st.rideHint()); st.ridePress(); run(30);
console.log('off', !st.rides.on, 'player', st.player.position.toArray().map(v => v.toFixed(2)).join(','));
look('after', rel(3.5, 5.5, 2.6), rel(0, 0, 0.7));
