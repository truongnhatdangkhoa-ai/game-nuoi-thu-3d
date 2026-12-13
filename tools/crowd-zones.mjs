// The computer-run pets on every map: 30 of them in the garden, a group following the pet to each other map.
// Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/crowd-zones.mjs [outPrefix]
import fs from 'fs';
import * as THREE from 'three';
import { makeRenderer } from './glr.mjs';
import { PET_MODELS } from '../src/models.js';
import { bake } from './rig-bake.mjs';
globalThis.self ??= globalThis;
globalThis.ProgressEvent ??= class extends Event { constructor(t, o = {}) { super(t); Object.assign(this, o); } };
const [pre = '/tmp/cz'] = process.argv.slice(2), w = 960, h = 540;
const dir = new URL('../assets/models/', import.meta.url).pathname;
for (const k of ['hamster', 'bunny']) { PET_MODELS[k].data = new Uint8Array(fs.readFileSync(dir + k + '.glb')); PET_MODELS[k].texture = null; }
const { Stage } = await import('../src/scene3d.js');
const R = makeRenderer(THREE, w, h, 1);
const orig = console.error; console.error = () => {};
const st = new Stage(R.r, {}); await st.crowd.loading;
console.error = orig;
const tex = {}; for (const [k, f] of [['hamster', '/tmp/_tex_raw.rgba'], ['bunny', '/tmp/_tex_bunny.rgba']]) { if (!fs.existsSync(f)) continue; const t = new THREE.DataTexture(new Uint8Array(fs.readFileSync(f)), 1024, 1024); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; tex[k] = t; }
for (const N of st.crowd.list) if (tex[N.id]) { N.rig.mesh.material.map = tex[N.id]; N.rig.mesh.material.needsUpdate = true; }
st.setPet('hamster', { stage: 1 }); st.resize(w, h);
{ const oe = console.error; console.error = () => {}; await st.loadModel('hamster', PET_MODELS.hamster.data, PET_MODELS.hamster.rig); console.error = oe; if (tex.hamster) st.rig.mesh.material.map = tex.hamster; }
const C = st.crowd;
console.log('npcs', C.list.length, 'visit', C.visit);
const run = n => { const t0 = performance.now(); for (let i = 0; i < n; i++) st.update(1 / 30); return (performance.now() - t0) / n; };
const bakeAll = () => { if (st.rig) bake(THREE, st.rig); for (const N of C.list) if (N.g.visible) bake(THREE, N.rig); };
const shot = name => { bakeAll(); fs.writeFileSync(`${pre}-${name}.png`, R.png(st.scene, st.camera)); const i = R.r.info.render; console.log('  draw', name, i.calls, 'tris', i.triangles); };
const cam2 = new THREE.PerspectiveCamera(45, w / h, 0.05, 400);
const high = (name, d = 26) => { bakeAll(); const p = st.pen.position; cam2.position.set(p.x + d * 0.5, p.y + d * 0.9, p.z + d * 0.6); cam2.lookAt(p.x, p.y, p.z); cam2.updateMatrixWorld(); fs.writeFileSync(`${pre}-${name}.png`, R.png(st.scene, cam2)); };
const report = tag => {
  const p = st.pen.position, here = C.list.filter(N => N.zone === st.zone), acts = {};
  for (const N of here) acts[N.act + '/' + (N.steps[0] ? N.steps[0].type : '-')] = (acts[N.act + '/' + (N.steps[0] ? N.steps[0].type : '-')] || 0) + 1;
  const ds = here.map(N => Math.hypot(N.g.position.x - p.x, N.g.position.z - p.z)), vis = here.filter(N => N.g.visible).length;
  const hidden = C.list.filter(N => N.zone !== st.zone && N.g.visible).length;
  const bad = here.filter(N => { const b = st.bounds, q = N.g.position; return q.x < b.minX || q.x > b.maxX || q.z < b.minZ || q.z > b.maxZ || !isFinite(q.y); }).length;
  console.log(tag, st.zone, 'here', here.length, 'visible', vis, 'within15', ds.filter(d => d < 15).length, 'within30', ds.filter(d => d < 30).length, 'outOfBounds', bad, 'otherZoneVisible', hidden, JSON.stringify(acts));
};
let ms = run(30 * 20); report('home'); console.log('ms/frame home', ms.toFixed(2)); shot('home');
for (const z of ['snow', 'archery', 'arena', 'farm']) {
  st.setZone(z); report(z + '-arrive');
  ms = run(30 * 12); report(z + '-12s'); shot(z + '-a'); high(z + '-high');
  ms = run(30 * 25); report(z + '-37s'); console.log('ms/frame', z, ms.toFixed(2));
  if (z === 'snow') { const sk = C.list.find(N => N.act === 'ski' && N.steps[0] && N.steps[0].type === 'ski' && N.steps[0].started); console.log('skier', sk ? `${sk.name} ${sk.g.position.x.toFixed(1)},${sk.g.position.z.toFixed(1)} board ${sk.board && sk.board.visible}` : 'none');
    if (sk) { bakeAll(); const q = sk.g.position; cam2.position.set(q.x + 4, q.y + 2.2, q.z + 3); cam2.lookAt(q.x, q.y + 0.4, q.z); cam2.updateMatrixWorld(); fs.writeFileSync(`${pre}-skier.png`, R.png(st.scene, cam2)); } }
  shot(z + '-b');
  st.setZone('home'); run(30 * 3); report('back-home');
}
R.dispose();
