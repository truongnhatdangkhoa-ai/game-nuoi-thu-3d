// The children on the snow island: about thirty of them, on open snow, walking about, in snowball fights,
// and some riding the lift up and skiing down. The girl's snowballs hit them, and theirs hit her.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { walkable, blocked, islandU, SNOW } from '../src/island.js';
import { SX, SZ, snowY, buildSnowIsle, FINISH_X, RUN } from '../src/snowisle.js';
import { FX } from '../src/fishisle.js';
import { makeNav } from '../src/nav.js';
import { SnowKids, SPOTS, KIDS_N, SKIERS } from '../src/snowkids.js';

const nav = makeNav({ minX: FX - 36, maxX: SX + 48, minZ: -48, maxZ: 48 }, (x, z) => !walkable(x, z) || blocked(x, z, 0.3));
const isle = buildSnowIsle(THREE, { low: true });
const lift = isle.userData.lift; lift.place();
function stage(withGirl) {
  const said = [];
  const st = { onSay: m => said.push(m), said, throwT: 0, walk: { face: 0, v: 0 }, stopWalk() {}, riding: () => false, swimming: () => false,
    rides: { on: null, mods: [{ chairs: isle.userData.chairs }] } };
  if (withGirl) { st.player = new THREE.Object3D(); st.player.position.set(SX - 28, 0, SZ + 6); st.pen = new THREE.Object3D(); st.pen.position.set(SX - 29, 0, SZ + 6); }
  return st;
}
const run = (kids, secs, dt = 1 / 30) => { for (let t = 0; t < secs; t += dt) { lift.step(dt); kids.update(dt); } };

test('about thirty children, all on open snow on the snow island', () => {
  assert.ok(SPOTS.length > 60, 'too few places to play: ' + SPOTS.length);
  const kids = new SnowKids(stage(false), nav);
  assert.equal(kids.kids.length, KIDS_N); assert.ok(KIDS_N >= 28 && KIDS_N <= 32);
  for (const k of kids.kids) {
    assert.ok(islandU(SNOW, k.x, k.z) < 1, k.name + ' is not on the snow island');
    if (k.state !== 'ski') assert.ok(walkable(k.x, k.z), k.name + ' stands where one cannot walk');
  }
});
test('they move about, throw snowballs at each other and get hit', () => {
  const kids = new SnowKids(stage(false), nav);
  const start = kids.kids.map(k => [k.x, k.z]);
  let thrown = 0, hit = 0;
  const launch = kids.launch.bind(kids), hk = kids.hitKid.bind(kids);
  kids.launch = (...a) => { thrown++; return launch(...a); };
  kids.hitKid = (...a) => { hit++; return hk(...a); };
  run(kids, 60);
  const moved = kids.kids.filter((k, i) => Math.hypot(k.x - start[i][0], k.z - start[i][1]) > 2).length;
  assert.ok(moved > 20, 'only ' + moved + ' moved');
  assert.ok(thrown > 20, 'only ' + thrown + ' snowballs thrown');
  assert.ok(hit > 3, 'only ' + hit + ' hits');
  for (const k of kids.kids) {
    assert.ok(Number.isFinite(k.x) && Number.isFinite(k.y) && Number.isFinite(k.z), k.name + ' is lost');
    if (k.state === 'idle' || k.state === 'walk' || k.state === 'fight') assert.ok(islandU(SNOW, k.x, k.z) < 1, k.name + ' wandered off the island');
  }
});
test('the skiers ride the lift up and ski down the run, again and again', () => {
  const kids = new SnowKids(stage(false), nav);
  const seen = new Map(kids.kids.filter(k => k.ski).map(k => [k, new Set()]));
  assert.equal(seen.size, SKIERS);
  const dt = 1 / 30, v = new THREE.Vector3();
  for (let t = 0; t < 150; t += dt) {
    lift.step(dt); kids.update(dt);
    for (const [k, s] of seen) {
      s.add(k.state);
      if (k.state === 'lift' && k.t > 0.6) { k.chair.userData[k.seat].getWorldPosition(v); assert.ok(Math.hypot(k.x - v.x, k.z - v.z) < 0.05 && Math.abs(k.y + 0.42 * k.sc - v.y) < 0.05, 'a skier on the lift is not sitting on the chair'); }
      if (k.state === 'ski') assert.ok(k.x - SX <= RUN.x0 + 0.5 && k.x - SX > FINISH_X - 6, 'a skier is off the run');
    }
  }
  const full = [...seen.values()].filter(s => ['wait', 'lift', 'top', 'ski'].every(x => s.has(x))).length;
  assert.ok(full >= 3, 'only ' + full + ' skiers went up and down');
  // no chair ever carries more than two
  for (const c of isle.userData.chairs) assert.ok(kids.kids.filter(k => k.chair === c).length <= 2);
});
test("the girl's snowball hits the child she throws at, and the child throws back", () => {
  const st = stage(true), kids = new SnowKids(st, nav);
  const P = st.player.position, k = kids.kids[SKIERS + 2];
  // the child stands still in front of her
  k.x = P.x; k.z = P.z + 7; k.state = 'idle'; k.t = -99; k.path = [];
  assert.ok(kids.canThrow());
  assert.ok(kids.girlThrow(k));
  let back = 0; const launch = kids.launch.bind(kids);
  kids.launch = (from, to, by, tgt, e) => { if (by === k && tgt === 'girl') back++; return launch(from, to, by, tgt, e); };
  for (let t = 0; t < 1.5; t += 1 / 30) { k.x = P.x; k.z = P.z + 7; kids.update(1 / 30); }
  assert.equal(kids.hits, 1, 'her snowball missed');
  assert.ok(k.grudge > 0 || back > 0);
  for (let t = 0; t < 12; t += 1 / 30) kids.update(1 / 30);
  assert.ok(back >= 1, 'the child never threw back');
  assert.ok(st.said.some(m => /ném/i.test(m)));
});
