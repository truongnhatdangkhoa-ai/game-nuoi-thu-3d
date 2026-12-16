// The girl, the boy and the hamster on their Meshy skeletons: the bones are found, walking moves the feet
// in step with the ground covered, running takes over at speed, and the made poses (sitting) bring the body down.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
globalThis.self ??= globalThis;
const { CharAnim } = await import('../src/char.js');

async function load(id) {
  const buf = fs.readFileSync(new URL(`../assets/models/${id}-anim.glb`, import.meta.url));
  const g = await new Promise((res, rej) => new GLTFLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '', res, rej));
  g.scene.scale.setScalar(1.75 / 1.9);
  const root = new THREE.Group(); root.add(g.scene); root.updateMatrixWorld(true);
  return { g, root };
}
const feetGap = (a, root) => { a.model.updateMatrixWorld(true); const p = k => root.worldToLocal(a.b[k].getWorldPosition(new THREE.Vector3())); return p('lFoot').z - p('rFoot').z; };

for (const id of ['girl', 'boy', 'hamster']) {
  test(`${id}: bones and both clips are found`, async () => {
    const { g } = await load(id);
    const a = new CharAnim(g.scene, g.animations, { pet: id === 'hamster' });
    assert.ok(a.ok, 'skeleton found');
    assert.ok(a.has('walk') && a.has('run'), 'walk and run clips');
    for (const k of ['hips', 'spine', 'head', 'lArm', 'rArm', 'lFore', 'rFore', 'lUp', 'rUp', 'lLeg', 'rLeg', 'lFoot', 'rFoot']) assert.ok(a.b[k], k);
  });
  test(`${id}: the steps follow the ground covered, walking slow and running fast`, async () => {
    const { g, root } = await load(id);
    const a = new CharAnim(g.scene, g.animations, { pet: id === 'hamster' });
    let t = 0; const gaps = [];
    for (let i = 0; i < 60; i++) { t += 1 / 30; a.update({ t, dt: 1 / 30, moved: 1.1 / 30, speed: 1.1, walk: 1 }); gaps.push(feetGap(a, root)); }
    assert.ok(a.run < 0.2, 'walks at a walking pace ' + a.run);
    assert.ok(Math.max(...gaps) > 0.15 && Math.min(...gaps) < -0.15, 'the feet pass each other');
    // standing still: the phase stops
    const ph = a.phase; for (let i = 0; i < 10; i++) { t += 1 / 30; a.update({ t, dt: 1 / 30, moved: 0, speed: 0, walk: 0 }); }
    assert.equal(a.phase, ph);
    for (let i = 0; i < 40; i++) { t += 1 / 30; a.update({ t, dt: 1 / 30, moved: 2.6 / 30, speed: 2.6, walk: 1 }); }
    assert.ok(a.run > 0.9, 'runs at full speed ' + a.run);
  });
  test(`${id}: sitting on a ride brings the body down`, async () => {
    const { g } = await load(id);
    const a = new CharAnim(g.scene, g.animations, { pet: id === 'hamster' });
    const y0 = a.model.position.y; let t = 0;
    for (let i = 0; i < 40; i++) { t += 1 / 30; a.update({ t, dt: 1 / 30, moved: 0, speed: 0, walk: 0, pose: id === 'hamster' ? 'sit' : 'chair' }); }
    assert.ok(a.model.position.y < y0 - 0.03, 'sits lower ' + (y0 - a.model.position.y));
    for (let i = 0; i < 40; i++) { t += 1 / 30; a.update({ t, dt: 1 / 30, moved: 0, speed: 0, walk: 0 }); }
    assert.ok(Math.abs(a.model.position.y - y0) < 0.01, 'stands up again');
  });
}
