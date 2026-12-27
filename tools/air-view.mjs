// Pictures of the airport and its three aircraft, and a flight tried out in each: get in, take off, fly, turn,
// come back and land. Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/air-view.mjs [outPrefix] [pet] [girl|boy]
// ONLY=park|seat|jet|plane|heli to stop after that part.
import fs from 'fs';
import * as THREE from 'three';
import { makeRenderer } from './glr.mjs';
globalThis.self ??= globalThis;
const [pre = '/tmp/av/av', pet = 'hamster', hero = 'girl'] = process.argv.slice(2), w = +(process.env.W || 1280), h = +(process.env.H || 720);
fs.mkdirSync(pre.replace(/\/[^/]*$/, ''), { recursive: true });
const { Stage } = await import('../src/stage.js');
const { AIRPORT, toWorld } = await import('../src/airport.js');
(await import('./props-node.mjs')).fillPropFiles();
const R = makeRenderer(THREE, w, h, 1);
R.r.toneMappingExposure = 1.08;
const st = new Stage(R.r, { hero });
await st.propsReady; await st.air.ready;
st.setPet(pet, { stage: 1 }); st.resize(w, h);
await st.modelReady; await st.playerReady;
{ const N = 64, d = new Uint8Array(N * N * 4); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const r = Math.hypot(x - 31.5, y - 31.5) / 30, a = r > 1 ? 0 : r < 0.5 ? 1 - r * 0.4 : 0.8 * (1 - r) / 0.5, i = (y * N + x) * 4; d.set([235, 235, 240, Math.round(a * 255)], i); }
  const t = new THREE.DataTexture(d, N, N); t.needsUpdate = true; t.colorSpace = THREE.SRGBColorSpace; for (const k of ['spray', 'smoke', 'puff', 'dust', 'sparkle']) st.tex[k] = t; }
const run = n => { for (let i = 0; i < n; i++) st.update(1 / 30); };
const { bake } = await import('./rig-bake.mjs');
const bakeAll = () => { for (const r of [st.rig, st.prig, st.heroAnim, st.petAnim]) if (r) { (r.model || r.mesh).updateMatrixWorld(true); bake(THREE, r); } };
const cam2 = new THREE.PerspectiveCamera(40, w / h, 0.1, 1200);
const only = process.env.ONLY;
const look = (name, pos, at) => { bakeAll(); cam2.position.set(...pos); cam2.lookAt(...at); st.sky.position.copy(cam2.position); fs.writeFileSync(`${pre}-${name}.png`, R.png(st.scene, cam2)); };
const key = (k, on) => on ? st.walk.keys.add(k) : st.walk.keys.delete(k);
const W = (u, v, y) => { const [x, z] = toWorld(u, v); return [x, y, z]; };
run(10);
look('airport', W(-10, 120, 70), W(0, 10, 0));
look('airport-low', W(-70, 40, 14), W(0, 15, 0));
look('apron', W(-2, 48, 9), W(4, 22, 1));
look('walkway', W(14, 75, 6), W(0, 50, 0));
if (only === 'park') process.exit(0);
const rel = (k, f, l, y) => { const s = k.s; return [s.x + Math.sin(s.h) * f + Math.cos(s.h) * l, s.y + y, s.z + Math.cos(s.h) * f - Math.sin(s.h) * l]; };
const log = (k, tag) => { const s = k.s; console.log(tag, k.c.id, s.mode, s.auto?.phase || s.land?.phase || '', 'x', s.x.toFixed(1), 'z', s.z.toFixed(1), 'y', s.y.toFixed(2), 'h', s.h.toFixed(2), 'v', s.v.toFixed(1), 'hint', st.rideHint(), 'pad', st.flyPad()); };
const board = id => {
  const r = st.rides.list.find(r => r.id === id), k = r.craft;
  st.player.position.set(r.entry[0], st.standAt(r.entry[0], r.entry[1]), r.entry[1]); st.pen.position.set(r.entry[0] - 0.8, st.standAt(r.entry[0], r.entry[1]), r.entry[1] + 0.4); run(2);
  console.log('near', id, st.rideHint()); st.ridePress(); run(40); log(k, 'board'); return k;
};
const leave = k => { console.log('leave hint', st.rideHint()); st.ridePress(); run(20); console.log('off', !st.rides.on, st.player.position.toArray().map(v => v.toFixed(1)).join(',')); };
for (const id of (process.env.CRAFT || 'jet,plane,heli').split(',')) {
  const k = st.air.craft(id), s = k.s;
  look(id + '-parked', rel(k, 6, 9, 3), rel(k, 0, 0, 0));
  look(id + '-parked-side', rel(k, 0, 12, 1), rel(k, 0, 0, 0));
  board(id);
  look(id + '-seat', rel(k, 2.5, 3.2, 2.2), rel(k, 0.4, 0, 0.2));
  look(id + '-seat-top', rel(k, 0.6, 0.01, 5), rel(k, 0.6, 0, 0));
  look(id + '-seat-side', rel(k, 1, 5, 0.6), rel(k, 1, 0, 0.3));
  if (only === 'seat') { leave(k); continue; }
  st.yaw = st.yawT = s.h + Math.PI;
  if (k.c.kind !== 'heli') {
    key('climb', true); run(2); key('climb', false);
    let n = 0; while (s.mode !== 'fly' && n++ < 1500) { run(10); if (n % 6 === 0) log(k, 'auto'); if (n === 20) look(id + '-taxi', rel(k, -10, 6, 4), rel(k, 0, 0, 0)); if (s.auto?.phase === 'roll' && !k.shotRoll && s.v > 12) { k.shotRoll = 1; look(id + '-roll', rel(k, -12, 5, 3), rel(k, 0, 0, 0)); } }
    log(k, 'flying'); look(id + '-climb', rel(k, -14, 6, 3), rel(k, 0, 0, 0));
    key('up', true); run(60); look(id + '-fast', rel(k, -9, 3, 2), rel(k, 0, 0, 0)); look(id + '-cam', st.camera.position.toArray(), rel(k, 0, 0, 0.7)); key('up', false);
    key('left', true); run(50); look(id + '-bank', rel(k, -10, -3, 2), rel(k, 0, 0, 0)); key('left', false);
    key('climb', true); run(60); key('climb', false); log(k, 'climbed');
    run(150); log(k, 'cruise'); look(id + '-cruise-view', st.camera.position.toArray(), rel(k, 0, 0, 0.7));
    st.ridePress(); log(k, 'home');
    n = 0; while (s.mode !== 'ground' && n++ < 2500) { run(10); if (n % 15 === 0) log(k, 'land'); if (s.land?.phase === 'final' && s.y < 8 && !k.shotFinal) { k.shotFinal = 1; look(id + '-final', rel(k, -16, 6, 3), rel(k, 0, 0, 0)); } }
    log(k, 'landed'); look(id + '-landed', rel(k, 5, 9, 3), rel(k, 0, 0, 0));
    leave(k);
  } else {
    key('climb', true); run(150); log(k, 'lift'); look(id + '-lift', rel(k, 8, 9, 0), rel(k, 0, 0, 0)); run(60); key('climb', false);
    key('up', true); run(120); log(k, 'fwd'); look(id + '-fwd', rel(k, -9, 4, 2), rel(k, 0, 0, 0)); key('up', false);
    key('left', true); run(60); key('left', false); run(30); log(k, 'turned');
    st.ridePress(); let n = 0; while (s.mode !== 'ground' && n++ < 2500) { run(10); if (n % 15 === 0) log(k, 'home'); }
    log(k, 'landed'); look(id + '-landed', rel(k, 5, 9, 3), rel(k, 0, 0, 0));
    leave(k);
  }
}
