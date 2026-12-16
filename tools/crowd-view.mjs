// Pictures of the crowd of children and pets (src/crowd.js) on the home, fun and fishing islands after a while.
// Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/crowd-view.mjs [outPrefix] [seconds]
import fs from 'fs';
import * as THREE from 'three';
import { makeRenderer } from './glr.mjs';
globalThis.self ??= globalThis;
const [pre = '/tmp/cv/cv', secs = '40'] = process.argv.slice(2), w = +(process.env.W || 1280), h = +(process.env.H || 720);
const { Stage } = await import('../src/stage.js');
const I = await import('../src/island.js');
(await import('./props-node.mjs')).fillPropFiles();
const R = makeRenderer(THREE, w, h, 1);
R.r.toneMappingExposure = 1.08;
const st = new Stage(R.r, { low: !!process.env.LOW });
await st.propsReady; st.setPet('corgi', { stage: 1 }); st.resize(w, h);
await st.modelReady; await st.playerReady; await st.crowdReady;
const C = st.crowd; console.log('kids', C.kids.length, 'pets', C.pets.length);
const { bake } = await import('./rig-bake.mjs');
const anims = () => [st.heroAnim, st.petAnim, ...C.kids.map(k => k.anim), ...C.pets.map(p => p.anim)].filter(Boolean);
const bakeAll = () => { for (const r of anims()) if (r.mesh && r.mesh.parent && r.mesh.parent.visible !== false) { r.model.updateMatrixWorld(true); bake(THREE, r); } };
const cam2 = new THREE.PerspectiveCamera(42, w / h, 0.1, 900);
const look = (name, pos, at) => { bakeAll(); cam2.position.set(...pos); cam2.lookAt(...at); st.sky.position.copy(cam2.position); fs.writeFileSync(`${pre}-${name}.png`, R.png(st.scene, cam2)); console.log(name, 'calls', R.r.info.render.calls, 'tris', R.r.info.render.triangles); };
// the camera centre follows the player: put the player where we look so those children are drawn
const at = (x, z, n) => { st.player.position.set(x, st.standAt(x, z), z); st.pen.position.set(x + 1, 0, z); for (let i = 0; i < n; i++) st.update(1 / 30); };
const t0 = Date.now(); at(2, 6, 30 * +secs); console.log('sim', ((Date.now() - t0) / (30 * +secs)).toFixed(2), 'ms a frame');
const states = {}; for (const k of C.kids) states[k.isl + ':' + k.state] = (states[k.isl + ':' + k.state] || 0) + 1; console.log(states);
look('home', [10, 9, 20], [-1, 0.5, 4]);
look('plaza', [-2, 3.2, 14], [-4, 0.6, 6]);
const P = I.PARK; at(P.x, P.z, 30 * 10); look('park', [P.x + 12, 10, P.z + 16], [P.x, 0.5, P.z]);
const F = I.FISH; at(F.x, F.z, 30 * 25); look('fish', [F.x + 14, 10, F.z + 14], [F.x, 0.5, F.z]);
const s2 = {}; for (const k of C.kids) s2[k.isl + ':' + k.state] = (s2[k.isl + ':' + k.state] || 0) + 1; console.log(s2);
