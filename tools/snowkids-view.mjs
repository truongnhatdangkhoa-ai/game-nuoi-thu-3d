// Pictures of the children on the snow island, and the girl throwing snowballs with them.
// Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/snowkids-view.mjs [outPrefix] [pet]   (ONLY=wide,fight,... picks shots)
import fs from 'fs';
import * as THREE from 'three';
import { makeRenderer } from './glr.mjs';
globalThis.self ??= globalThis;
const [pre = '/tmp/kv/kv', pet = 'pinkcat'] = process.argv.slice(2), w = +(process.env.W || 1280), h = +(process.env.H || 720);
const { Stage } = await import('../src/stage.js');
const { SX, SZ, snowY, LIFT_BOARD } = await import('../src/snowisle.js');
(await import('./props-node.mjs')).fillPropFiles();
const R = makeRenderer(THREE, w, h, 1);
R.r.toneMappingExposure = 1.08;
const st = new Stage(R.r, {});
await st.propsReady;
st.setPet(pet, { stage: 1 }); st.resize(w, h);
await st.modelReady; await st.playerReady;
const toasts = []; st.onSay = m => toasts.push(m);
const run = n => { for (let i = 0; i < n; i++) st.update(1 / 30); };
const { bake } = await import('./rig-bake.mjs');
const bakeAll = () => { for (const r of [st.rig, st.prig, st.heroAnim, st.petAnim]) if (r) { (r.model || r.mesh).updateMatrixWorld(true); bake(THREE, r); } };
const info = () => { const i = R.r.info.render; return `calls ${i.calls} tris ${i.triangles}`; };
const shot = name => { bakeAll(); fs.writeFileSync(`${pre}-${name}.png`, R.png(st.scene, st.camera)); console.log(name, info()); };
const cam2 = new THREE.PerspectiveCamera(40, w / h, 0.1, 900);
const look = (name, pos, at) => { bakeAll(); cam2.position.set(...pos); cam2.lookAt(...at); st.sky.position.copy(cam2.position); fs.writeFileSync(`${pre}-${name}.png`, R.png(st.scene, cam2)); console.log(name, info()); };
const only = (process.env.ONLY || '').split(',').filter(Boolean), want = n => !only.length || only.includes(n);
// the girl at the bottom of the snow island
const gx = SX - 24, gz = SZ + 6;
st.player.position.set(gx, st.standAt(gx, gz), gz); st.pen.position.set(gx - 1, st.standAt(gx - 1, gz), gz);
st.camPiv && st.camPiv.copy(st.player.position);
run(30 * 20);
const K = st.kids, states = {}; for (const k of K.kids) states[k.state] = (states[k.state] || 0) + 1;
console.log('kids', K.kids.length, states, 'balls', K.balls.length);
if (want('wide')) look('wide', [SX - 52, 26, SZ + 34], [SX - 18, 0, SZ]);
if (want('lift')) look('lift', [LIFT_BOARD.x - 10, 9, LIFT_BOARD.z + 14], [LIFT_BOARD.x + 6, 3, LIFT_BOARD.z - 2]);
// a close look at a fight in the middle of a throw
let f = null;
for (let i = 0; i < 30 * 20 && !f; i++) { run(1); f = K.kids.find(k => k.act === 'throw' && k.actT > 0.8 && k.actT < 0.95 && k.tgt && k.tgt !== 'girl'); }
if (f && want('fight')) { const o = f.tgt; const mx = (f.x + o.x) / 2, mz = (f.z + o.z) / 2, dx = o.x - f.x, dz = o.z - f.z, d = Math.hypot(dx, dz); look('fight', [mx - dz / d * 7, snowY(mx, mz) + 2.4, mz + dx / d * 7], [mx, snowY(mx, mz) + 0.8, mz]); }
for (let i = 0; i < 6; i++) { run(1); }
if (f && want('fight2')) { const o = f.tgt; const mx = (f.x + o.x) / 2, mz = (f.z + o.z) / 2, dx = o.x - f.x, dz = o.z - f.z, d = Math.hypot(dx, dz); look('fight2', [mx - dz / d * 7, snowY(mx, mz) + 2.4, mz + dx / d * 7], [mx, snowY(mx, mz) + 0.8, mz]); }
// the girl throws
console.log('hint', st.rideHint());
const near = K.kids.filter(k => !k.ski).sort((a, b) => Math.hypot(a.x - gx, a.z - gz) - Math.hypot(b.x - gx, b.z - gz))[0];
console.log('throw at', near.name, Math.hypot(near.x - gx, near.z - gz).toFixed(1), K.girlThrow(near));
run(6); if (want('girl')) shot('girl');
{ const P = st.player.position, a = st.player.rotation.y; if (want('girlside')) look('girlside', [P.x + Math.cos(a) * 4.5 + Math.sin(a) * 2, P.y + 1.6, P.z - Math.sin(a) * 4.5 + Math.cos(a) * 2], [P.x + Math.sin(a) * 1.5, P.y + 1.0, P.z + Math.cos(a) * 1.5]); }
{ const k = near; if (want('face')) look('face', [k.x + Math.sin(k.h) * 2.6, k.y + 1.3, k.z + Math.cos(k.h) * 2.6], [k.x, k.y + 0.9, k.z]); }
run(20);
console.log('hits', K.hits, 'got hit', K.gotHit, 'toasts', toasts);
