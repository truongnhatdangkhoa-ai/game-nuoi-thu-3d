// Pictures of the girl or the boy on the Meshy skeleton in the game: standing, walking, running, on the rides, swimming, throwing.
// Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/hero-view.mjs [out.png] [girl|boy] [distance] [close]
// (close: nearer, at chest height, the head held straight, to check the hands and the face)
import fs from 'fs';
import * as THREE from 'three';
import { PNG } from 'pngjs';
import { makeRenderer } from './glr.mjs';
globalThis.self ??= globalThis;
const [out = '/tmp/girl-sheet.png', hero = 'girl', distA = '3.6', closeA = ''] = process.argv.slice(2);
const DIST = +distA, CLOSE = !!closeA;
const { Stage } = await import('../src/stage.js');
(await import('./props-node.mjs')).fillPropFiles();
const W = 360, H = 460;
const R = makeRenderer(THREE, W, H, 1);
const st = new Stage(R.r, { hero });
await st.propsReady; st.setPet('pinkcat', { stage: 1 }); st.resize(W, H);
await st.modelReady; await st.playerReady;
const { bake } = await import('./rig-bake.mjs');
const G = st.heroAnim; if (CLOSE) { G.look.next = 1e9; G.look.tx = G.look.ty = G.look.x = G.look.y = 0; } console.log('girl anim', !!G, G && Object.keys(G.act));
const P = st.player, cam = new THREE.PerspectiveCamera(32, W / H, 0.05, 400);
const shots = [];
const snap = (name, side = 0.5) => { if (process.env.FRONT) side = 0.3;
  G.model.updateMatrixWorld(true); bake(THREE, G);
  const a = P.rotation.y + side, c = P.position.clone().add(new THREE.Vector3(0, CLOSE ? 0.72 : 0.85, 0));
  cam.position.set(c.x + Math.sin(a) * DIST, c.y + (CLOSE ? 0.15 : 0.5), c.z + Math.cos(a) * DIST); cam.lookAt(c); st.sky.position.copy(cam.position);
  shots.push([name, PNG.sync.read(R.png(st.scene, cam))]); console.log(name);
};
// a fake pose source, so each ride pose can be pictured standing where she is
const rides = st.rides, poses0 = rides.poses.bind(rides);
const pose = (girl, extra = {}) => { rides.poses = () => ({ girl, pet: 'sit', lie: girl === 'lounge', rowPh: 1.2, board: null, fishing: null, walkAway: false, ...extra }); };
const run = n => { for (let i = 0; i < n; i++) st.update(1 / 30); };
const stand = () => { rides.poses = poses0; st.stopWalk(); st.walk.v = 0; };
P.position.set(0, 0, 6); run(40);
snap('idle', 0.4); snap('idle-front', 0);
st.walkPath(0, 11); run(18); snap('walk', 1.57); run(6); snap('walk2', 1.57);
stand(); st.walk.speed = 2.6; st.walkPath(-6, 18); run(30); snap('run', -1.57); run(4); snap('run2', -1.57);
st.walkPath(-6, 6); run(60); stand(); run(30);
for (const p of ['chair', 'drive', 'row', 'coaster', 'fast', 'lounge']) { pose(p); run(20); snap(p, 1.2); }
pose(null, { fishing: 'wait' }); run(20); snap('fishing', 1.2);
pose('board', { board: { lean: 0.3, air: false } }); run(20); snap('board', 0.6);
stand(); run(20); for (const [k, n] of [[0.18, 'throw-up'], [0.3, 'throw-over']]) { st.throwT = k; run(1); st.throwT = k; snap(n, 1.3); } st.throwT = 0; run(20);
rides.poses = () => null; const sw = st.swimming.bind(st); st.swimming = () => true; run(30); snap('swim', 1.4); st.swimming = sw; stand(); run(20);
const cols = 6, rows = Math.ceil(shots.length / cols), sheet = new PNG({ width: W * cols, height: H * rows });
shots.forEach(([, p], i) => PNG.bitblt(p, sheet, 0, 0, W, H, (i % cols) * W, Math.floor(i / cols) * H));
fs.writeFileSync(out, PNG.sync.write(sheet)); console.log('sheet', out, shots.map(s => s[0]).join(' '));
