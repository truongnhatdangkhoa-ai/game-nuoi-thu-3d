// Pictures of the motorboat at its jetty and a trip tried out: get in, drive out to sea with spray and a wake, turn,
// come back and get off. Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/boat-view.mjs [outPrefix] [pet] [girl|boy]
import fs from 'fs';
import * as THREE from 'three';
import { makeRenderer } from './glr.mjs';
globalThis.self ??= globalThis;
const [pre = '/tmp/bv/bv', pet = 'hamster', hero = 'girl'] = process.argv.slice(2), w = +(process.env.W || 1280), h = +(process.env.H || 720);
fs.mkdirSync(pre.replace(/\/[^/]*$/, ''), { recursive: true });
const { Stage } = await import('../src/stage.js');
(await import('./props-node.mjs')).fillPropFiles();
const R = makeRenderer(THREE, w, h, 1);
R.r.toneMappingExposure = 1.08;
const st = new Stage(R.r, { hero });
await st.propsReady; await st.boat.ready;
st.setPet(pet, { stage: 1 }); st.resize(w, h);
await st.modelReady; await st.playerReady;
// no canvas here: the spray puff drawn by hand
{ const N = 64, d = new Uint8Array(N * N * 4); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const r = Math.hypot(x - 31.5, y - 31.5) / 30, a = r > 1 ? 0 : r < 0.5 ? 1 - r * 0.4 : 0.8 * (1 - r) / 0.5, i = (y * N + x) * 4; d.set([240, 250, 255, Math.round(a * 255)], i); }
  const t = new THREE.DataTexture(d, N, N); t.needsUpdate = true; t.colorSpace = THREE.SRGBColorSpace; st.tex.spray = t; }
const run = n => { for (let i = 0; i < n; i++) st.update(1 / 30); };
const { bake } = await import('./rig-bake.mjs');
const bakeAll = () => { for (const r of [st.rig, st.prig, st.heroAnim, st.petAnim]) if (r) { (r.model || r.mesh).updateMatrixWorld(true); bake(THREE, r); } };
const cam2 = new THREE.PerspectiveCamera(40, w / h, 0.1, 900);
const B = st.boat, s = B.s;
const rel = (f, l, y) => [s.x + Math.sin(s.h) * f + Math.cos(s.h) * l, y, s.z + Math.cos(s.h) * f - Math.sin(s.h) * l];
const look = (name, pos, at) => { bakeAll(); cam2.position.set(...pos); cam2.lookAt(...at); st.sky.position.copy(cam2.position); fs.writeFileSync(`${pre}-${name}.png`, R.png(st.scene, cam2)); console.log(name, 'boat', s.x.toFixed(2), s.z.toFixed(2), s.h.toFixed(2), 'v', s.v.toFixed(2)); };
const only = process.env.ONLY;
run(10);
look('docked', rel(-6, 7, 4), rel(0, 0, 0));
const r = st.rides.list.find(r => r.id === 'boat-motor');
st.player.position.set(r.entry[0], st.standAt(r.entry[0], r.entry[1]), r.entry[1]); st.pen.position.set(r.entry[0] - 0.8, 0, r.entry[1] + 0.4); run(2);
console.log('hint', st.rideHint()); st.ridePress(); run(40);
console.log('on', !!st.rides.on);
look('seated-side', rel(0.3, 4.2, 1.2), rel(0, 0, 0.4));
look('seated-close', rel(1.2, 1.5, 1.3), rel(-0.1, 0.3, 0.5));
look('seated-top', rel(0.0, 0.01, 4.2), rel(0.0, 0, 0.0));
if (only === 'seat') process.exit(0);
// out to sea: forward along the jetty, then a turn
const key = (k, on) => on ? st.walk.keys.add(k) : st.walk.keys.delete(k);
// steer in the boat's own terms: point the camera behind it so 'up' is ahead
st.yaw = st.yawT = s.h + Math.PI;
key('up', true); run(90);
look('drive', rel(-2, 7, 3), rel(0, 0, 0));
look('drive-back', rel(-9, 2, 4.5), rel(2, 0, 0));
look('drive-high', rel(-14, 0.5, 9), rel(0, 0, -0.5));
key('left', true); run(45); look('turn', rel(3, 8, 4), rel(-2, 0, 0));
look('turn-high', rel(-6, -6, 12), rel(-4, 0, -0.5));
key('left', false); key('up', false); run(60);
look('slow', rel(3.5, 6.5, 3), rel(0, 0, 0));
console.log('hint', st.rideHint()); st.ridePress(); run(30);
console.log('off', !st.rides.on, 'player', st.player.position.toArray().map(v => v.toFixed(2)).join(','), 'docked', s.docked);
look('after', rel(-6, 7, 4), rel(0, 0, 0));
