// Pictures of the snow mountain: the bottom with the lodge, the lift, the slope and the pet snowboarding.
// Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/snow-view.mjs [outPrefix] [pet]
import fs from 'fs';
import * as THREE from 'three';
import { makeRenderer } from './glr.mjs';
import { PET_MODELS } from '../src/models.js';
import { SNOW, snowH } from '../src/snow.js';
import { bake } from './rig-bake.mjs';
globalThis.self ??= globalThis;
globalThis.ProgressEvent ??= class extends Event { constructor(t, o = {}) { super(t); Object.assign(this, o); } };
const [pre = '/tmp/sv', pet = 'hamster'] = process.argv.slice(2), w = 960, h = 540;
const dir = new URL('../assets/models/', import.meta.url).pathname;
const { Stage } = await import('../src/scene3d.js');
const R = makeRenderer(THREE, w, h, 1);
const orig = console.error; console.error = () => {};
const st = new Stage(R.r, { crowd: false });
console.error = orig;
st.setPet(pet, { stage: 1 }); st.resize(w, h);
if (PET_MODELS[pet] && fs.existsSync(dir + pet + '.glb')) {
  const oe = console.error; console.error = () => {};
  await st.loadModel(pet, new Uint8Array(fs.readFileSync(dir + pet + '.glb')), PET_MODELS[pet].rig); console.error = oe;
  const tr = process.env.TEX || '/tmp/_tex_raw.rgba';
  if (st.rig && fs.existsSync(tr)) { const t = new THREE.DataTexture(new Uint8Array(fs.readFileSync(tr)), 1024, 1024); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; st.rig.mesh.material.map = t; st.rig.mesh.material.needsUpdate = true; }
}
const run = (n, c) => { let i = 0; for (; i < n && !(c && c()); i++) st.update(1 / 30); return i; };
const shot = name => { if (st.rig) bake(THREE, st.rig); fs.writeFileSync(`${pre}-${name}.png`, R.png(st.scene, st.camera)); };
const cam2 = new THREE.PerspectiveCamera(40, w / h, 0.05, 400);
const close = (name, pos, look) => { if (st.rig) bake(THREE, st.rig); cam2.position.set(...pos); cam2.lookAt(...look); fs.writeFileSync(`${pre}-${name}.png`, R.png(st.scene, cam2)); };
const f = v => v.toFixed(2), P = () => st.pen.position;
const side = (name, d = 2.6, up = 1.0) => {
  const p = P().clone(), s = st.rideState; const hd = s && s.id === 'board' && s.phase === 'free' ? s.h : 0;
  const fwd = new THREE.Vector3(Math.sin(hd), 0, Math.cos(hd)), sd = new THREE.Vector3(fwd.z, 0, -fwd.x);
  close(name + '-side', [p.x + sd.x * d, p.y + up, p.z + sd.z * d], [p.x, p.y + 0.5, p.z]);
  close(name + '-front', [p.x + fwd.x * d + sd.x * 0.6, p.y + up, p.z + fwd.z * d + sd.z * 0.6], [p.x, p.y + 0.5, p.z]);
};
console.log('setZone', st.setZone('snow'), f(P().x), f(P().y), f(P().z));
run(30); shot('arrive');
{ // the lift's tag shows from the arrival spot, and a tap on the station or a chair starts the lift
  const L = SNOW.lift, tag = st.liftScreen(w, h); console.log('lift tag', tag && `${tag.x.toFixed(0)},${tag.y.toFixed(0)} d${tag.d.toFixed(0)}`);
  const tap = (x, y, z) => { const v = new THREE.Vector3(x, y, z).project(st.camera); return st.pickSpot(v.x, v.y); };
  console.log('tap station', JSON.stringify(tap(L.x, snowH(L.x, L.zb) + 2, L.zb)));
  const c = new THREE.Vector3(); st.snow.lift.seat(3, st.t, c); console.log('tap chair', JSON.stringify(tap(c.x, c.y + 0.1, c.z)));
}
close('base', [10, 14, -118], [-4, 2, -160]);
close('slope', [0, 60, -120], [0, 20, -250]);
close('fromtop', [-10, 52, -330], [0, 10, -200]);
close('lodge', [26, 4, -136], [17, 2, -148]);
close('lift', [-18, 6, -150], [-28, 3, -170]);
// walk to the lift and ride
let ok = false; st.goRide('board', () => { ok = true; }, () => console.log('fail')); run(2000, () => ok);
console.log('at lift', ok, f(P().x), f(P().z));
st.liftColor = 2; let went = 0; st.onBoardGo = () => went++;
let stats = null; st.onJump = (a, sp) => console.log('jump', a.toFixed(2), sp, f(P().x), f(P().z)); st.startRide('board', s => { stats = s; });
const w0 = run(400, () => st.rideState.phase === 'lift'); run(60); console.log('lift', st.rideState.phase, 'chair', st.rideState.chair, 'colour', st.rideState.chair % 6, 'waited', (w0 / 30).toFixed(1) + 's', f(P().x), f(P().y), f(P().z));
shot('lift-ride'); side('chair', 2.4, 0.6);
run(2000, () => st.rideState.phase === 'free'); console.log('free at', f(P().x), f(P().y), f(P().z), 'h', f(st.rideState.h));
run(20); console.log('board go toast', went); shot('board-start'); side('board0', 2.4, 0.8);
// steer to the first jump
const K = SNOW.kickers;
st.boardToPoint(K[2].x, K[2].z + 8);
let air = false, n = 0;
for (; n < 900; n++) { st.update(1 / 30); const s = st.rideState; if (!s) break; if (s.air && s.airT > 0.25 && !air) { air = true; shot('air1'); side('air1', 3, 0.5); console.log('air at', f(P().x), f(P().y), f(P().z), 'sp', f(Math.hypot(s.vx, s.vz))); }
  if (n % 30 === 0) console.log('t', n, f(P().x), f(P().z), 'sp', f(Math.hypot(s.vx, s.vz)), s.air ? 'AIR' : '', s.target ? 'tgt' : '');
  const plan = [[K[1].x, K[1].z + 8, K[2].z + 6], [K[0].x, K[0].z + 10, K[1].z + 7], [2, -165, K[0].z + 9]];
  for (const [tx, tz, after] of plan) if (P().z > after && (!s.target || s.target.z < tz - 0.5) && !s['done' + tz]) { s['done' + tz] = 1; st.boardToPoint(tx, tz); }
  if (n === 200) { shot('mid'); side('mid', 2.6, 0.8); }
}
console.log('end', n, stats && JSON.stringify(stats), st.rideState && st.rideState.phase, f(P().x), f(P().z));
shot('end');
const m = st.renderMap(176, 278); console.log('map', m.zone, f(m.x0), f(m.x1), f(m.z0), f(m.z1));
{ // write the minimap picture
  const { PNG } = await import('pngjs').catch(() => ({}));
  if (PNG) { const png = new PNG({ width: m.w, height: m.h }); png.data = Buffer.from(m.data); fs.writeFileSync(pre + '-map.png', PNG.sync.write(png)); }
}
console.log('home', st.setZone('home'), f(P().x), f(P().z)); run(10); shot('home');
R.dispose();
