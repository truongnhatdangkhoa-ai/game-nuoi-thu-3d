// The computer-run pets: runs the world for a while and takes pictures of what they are doing.
// Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/crowd-view.mjs [outPrefix] [--props]
import fs from 'fs';
import * as THREE from 'three';
import { makeRenderer } from './glr.mjs';
import { PROP_MODELS, PET_MODELS } from '../src/models.js';
import { bake } from './rig-bake.mjs';
globalThis.self ??= globalThis;
globalThis.ProgressEvent ??= class extends Event { constructor(t, o = {}) { super(t); Object.assign(this, o); } };
const args = process.argv.slice(2).filter(a => !a.startsWith('--'));
const [pre = '/tmp/cv'] = args, w = 960, h = 540;
const props = process.argv.includes('--props');
const dir = new URL('../assets/models/', import.meta.url).pathname;
if (props) for (const k in PROP_MODELS) { const f = dir + k + '.glb'; if (fs.existsSync(f)) PROP_MODELS[k].data = new Uint8Array(fs.readFileSync(f)); }
for (const k of ['hamster', 'bunny']) { PET_MODELS[k].data = new Uint8Array(fs.readFileSync(dir + k + '.glb')); PET_MODELS[k].texture = null; }
const { Stage } = await import('../src/scene3d.js');
const R = makeRenderer(THREE, w, h, 1);
const orig = console.error; console.error = () => {};
const st = new Stage(R.r, {}); if (props) await st.propsReady;
await st.crowd.loading;
console.error = orig;
const raw = '/tmp/props';
for (const k in st.propModels || {}) { const f = raw + '/' + k + '.rgba'; if (!fs.existsSync(f)) continue; const n = Math.sqrt(fs.statSync(f).size / 4); const t = new THREE.DataTexture(new Uint8Array(fs.readFileSync(f)), n, n); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.needsUpdate = true; st.propModels[k].traverse(o => { if (o.isMesh) { o.material.map = t; o.material.needsUpdate = true; } }); }
const tex = {}; for (const [k, f] of [['hamster', '/tmp/_tex_raw.rgba'], ['bunny', '/tmp/_tex_bunny.rgba']]) { const t = new THREE.DataTexture(new Uint8Array(fs.readFileSync(f)), 1024, 1024); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; tex[k] = t; }
for (const N of st.crowd.list) { N.rig.mesh.material.map = tex[N.id]; N.rig.mesh.material.needsUpdate = true; }
st.setPet('hamster', { stage: 1 }); st.resize(w, h);
{ const oe = console.error; console.error = () => {}; await st.loadModel('hamster', PET_MODELS.hamster.data, PET_MODELS.hamster.rig); console.error = oe; st.rig.mesh.material.map = tex.hamster; }
console.log('npcs', st.crowd.list.length);
const run = (n) => { for (let i = 0; i < n; i++) st.update(1 / 30); };
const cam2 = new THREE.PerspectiveCamera(40, w / h, 0.05, 200);
const bakeAll = () => { if (st.rig) bake(THREE, st.rig); for (const N of st.crowd.list) if (N.g.visible) bake(THREE, N.rig); };
const close = (name, pos, look) => { bakeAll(); cam2.position.set(...pos); cam2.lookAt(...look); cam2.updateMatrixWorld(); fs.writeFileSync(`${pre}-${name}.png`, R.png(st.scene, cam2)); };
const f = v => v.toFixed(1);
const report = tag => console.log(tag, st.crowd.list.map(N => `${N.name}:${N.act}/${N.steps[0] ? N.steps[0].type : '-'}@${f(N.g.position.x)},${f(N.g.position.z)},${f(N.g.position.y)}`).join(' | '));
// the camera follows the pet: put the player's pet somewhere in the middle so far ones still show
const look = (name, pos, at) => { st.pen.position.set(at[0], 0.02, at[2] + 3); run(1); close(name, pos, at); };
run(30 * 25); report('t25');
look('pond', [-12, 7, 15], [-17, 0, 7]);
look('pool', [15, 8, 42], [15, 0, 51]);
look('park', [0, 10, 28], [0, 0, 38]);
look('farm', [17, 7, -2], [17, 0, 6]);
run(30 * 40); report('t65');
look('pond2', [-12, 7, 15], [-17, 0, 7]);
look('park2', [0, 10, 28], [0, 0, 38]);
look('pool2', [15, 8, 42], [15, 0, 51]);
run(30 * 60); report('t125');
look('park3', [0, 10, 28], [0, 0, 38]);
look('wide', [0, 40, 75], [0, 0, 30]);
// close to one fisher and one on foot, to see the name tags
const fisher = st.crowd.list.find(N => N.act === 'fish' && N.steps[0] && N.steps[0].type === 'fish') ;
if (fisher) { const p = fisher.g.position; st.pen.position.set(p.x + 3, 0.02, p.z + 3); run(60); close('fisher', [p.x + 2.2, 2.2, p.z + 3.2], [p.x, 0.6, p.z]); }
const foot = st.crowd.list.find(N => N.steps[0] && (N.steps[0].type === 'wait' || N.steps[0].type === 'walk'));
if (foot) { const p = foot.g.position; st.pen.position.set(p.x + 1.4, 0.02, p.z + 0.6); run(60); close('foot', [p.x + 0.8, 3.2, p.z + 3.8], [p.x + 0.5, 0.6, p.z]); }
R.dispose();
