// A strip of game frames of the girl (and pet) walking, seen from the side, to judge the gait.
// Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/walk-strip.mjs out.png [pet] [frames] [every]
import fs from 'fs';
import * as THREE from 'three';
import { makeRenderer } from './glr.mjs';
import { execFileSync } from 'child_process';
globalThis.self ??= globalThis;
const [out = '/tmp/ws/strip.png', pet = 'pinkcat', nF = '10', every = '3'] = process.argv.slice(2);
const w = 420, h = 520;
const { Stage } = await import('../src/stage.js');
(await import('./props-node.mjs')).fillPropFiles(64);
const { bake } = await import('./rig-bake.mjs');
const R = makeRenderer(THREE, w, h, 1); R.r.toneMappingExposure = 1.08;
const st = new Stage(R.r, { low: true });
await st.propsReady; st.setPet(pet, { stage: 1 }); st.resize(w, h); await st.modelReady; await st.playerReady;
for (let i = 0; i < 20; i++) st.update(1 / 30);
// walk west along the front path
const sp = +(process.env.SPEED || 1);
st.walk.keys.clear(); st.yawT = st.yaw = 0;
st.walk.move.set(-sp, 0);
for (let i = 0; i < 40; i++) st.update(1 / 30);
const cam = new THREE.PerspectiveCamera(30, w / h, 0.1, 200);
const files = [];
for (let f = 0; f < +nF; f++) {
  for (let i = 0; i < +every; i++) st.update(1 / 60);
  const P = st.player.position;
  cam.position.set(P.x + 0.5, P.y + 1.0, P.z + 7); cam.lookAt(P.x + 0.5, P.y + 0.8, P.z);
  for (const r of [st.rig, st.prig, st.heroAnim, st.petAnim]) if (r) { (r.model || r.mesh).updateMatrixWorld(true); bake(THREE, r); }
  const fn = `/tmp/ws/f${f}.png`; fs.writeFileSync(fn, R.png(st.scene, cam)); files.push(fn);
}
console.log('v', st.walk.v.toFixed(2), 'dist', st.walk.dist.toFixed(2), 'pos', st.player.position.x.toFixed(2));
execFileSync('python3', ['-I', '-c', `import sys\nfrom PIL import Image\nfs=sys.argv[2:]\nims=[Image.open(f) for f in fs]\nc=Image.new('RGB',(sum(i.width for i in ims),ims[0].height))\nx=0\nfor i in ims: c.paste(i,(x,0)); x+=i.width\nc.save(sys.argv[1])`, out, ...files]);
