// The ski mode: a long run that goes downhill all the way, with gates, stars, jumps and obstacles on it; a skier
// steered toward each gate gets to the finish in about two minutes with points; tricks score and bad landings fall.
import test from 'node:test';
import assert from 'node:assert/strict';
import { L, FINISH, HALF, WALL, GATES, STARS, ROCKS, JUMPS, PY, groundAt, placeAt, SkiRun, timeBonus, medal } from '../src/skicourse.js';
import { SKI_GATE } from '../src/skimode.js';
import { walkable, blocked } from '../src/island.js';
import * as G from '../src/game.js';

test('the run is long and goes downhill, with plenty on it', () => {
  assert.ok(FINISH >= 1300, 'the run is only ' + FINISH + ' m');
  assert.ok(PY[0] - PY[FINISH] > 180, 'the run drops only ' + (PY[0] - PY[FINISH]).toFixed(0) + ' m');
  for (let s = 40; s < FINISH - 40; s += 50) assert.ok(PY[s + 50] < PY[s], 'the run climbs at ' + s + ' m');
  assert.ok(GATES.length >= 20, 'only ' + GATES.length + ' gates');
  assert.ok(STARS.length >= 100, 'only ' + STARS.length + ' stars');
  assert.ok(JUMPS.length >= 4 && ROCKS.length >= 8);
  for (const g of GATES) assert.ok(Math.abs(g.u) + g.w / 2 < WALL, 'a gate reaches into the nets');
  for (const o of ROCKS) assert.ok(Math.abs(o.u) < HALF, 'an obstacle off the groomed snow');
});
test('the snow has no steps except at the lips of the jumps', () => {
  const lip = s => JUMPS.some(j => Math.abs(s - (j.s0 + j.len)) < 0.6);
  for (let s = -20; s < L; s += 0.5) for (const u of [-20, -WALL, -5, 0, 5, WALL, 20]) {
    if (lip(s)) continue;
    const d = Math.abs(groundAt(s + 0.5, u) - groundAt(s, u));
    assert.ok(d < 0.6, `a step of ${d.toFixed(2)} m at s ${s}, u ${u}`);
  }
  // the course point moves smoothly too, before the start and past the end included
  const a = {}, b = {};
  for (let s = -20; s < L + 20; s += 1) { placeAt(s, 3, a); placeAt(s + 1, 3, b); const d = Math.hypot(b.x - a.x, b.z - a.z); assert.ok(d > 0.85 && d < 1.15, 'a jump in the course at ' + s); }
});

// a driver that aims at the next gate and steps around obstacles
function drive(run, opt = {}) {
  const g = GATES[run.gateI]; let tu = g ? g.u : 0;
  for (const o of ROCKS) if (o.s > run.s && o.s - run.s < 12 && Math.abs(o.u - run.u) < 2) tu = o.u + (o.u > 0 ? -3 : 3);
  const look = Math.max(6, g ? g.s - run.s : 20), want = Math.atan2(tu - run.u, look);
  return { x: run.air ? (opt.spin || 0) : Math.max(-1, Math.min(1, (want - run.a) * 3)), y: opt.y || 0, jump: false };
}
test('steered toward the gates, she reaches the finish in about two minutes with points', () => {
  const run = new SkiRun(); run.started = true;
  const seen = {}; let t = 0, top = 0;
  while (!run.stopped && t < 400) { for (const e of run.step(1 / 60, drive(run))) seen[e.type] = (seen[e.type] || 0) + 1; t += 1 / 60; top = Math.max(top, run.v); }
  assert.ok(run.stopped, 'she never came to a stop after the finish');
  const r = run.result;
  assert.ok(r.time > 80 && r.time < 240, 'the run took ' + r.time.toFixed(0) + ' s');
  assert.ok(r.gates >= GATES.length * 0.9, 'through only ' + r.gates + ' gates');
  assert.ok(r.stars >= 20, 'only ' + r.stars + ' stars');
  assert.ok(seen.air >= 3, 'flew off only ' + (seen.air || 0) + ' jumps');
  assert.equal(r.total, r.score + r.bonus); assert.equal(r.bonus, timeBonus(r.time));
  assert.ok(top * 3.6 > 35 && top * 3.6 < 90, 'top speed ' + (top * 3.6).toFixed(0) + ' km/h');
  assert.equal(run.gateI, GATES.length);
});
test('crouching is faster and braking is slower', () => {
  const time = y => { const run = new SkiRun(); run.started = true; let t = 0; while (run.s < 600 && t < 300) { run.step(1 / 60, drive(run, { y })); t += 1 / 60; } return t; };
  const tuck = time(1), plain = time(0), brake = time(-0.6);
  assert.ok(tuck < plain - 3, `crouching ${tuck.toFixed(0)} s, plain ${plain.toFixed(0)} s`);
  assert.ok(brake > plain + 3, `braking ${brake.toFixed(0)} s, plain ${plain.toFixed(0)} s`);
});
test('a whole turn in the air landed straight scores; a landing sideways is a fall', () => {
  const run = new SkiRun(); run.started = true; run.s = 300; run.u = 0; run.v = 12;
  run.air = true; run.y = groundAt(300, 0) + 0.01; run.vy = -5; run.airT = 1.1; run.spin = Math.PI * 2 + 0.3;
  let ev = run.step(1 / 60, { x: 0 });
  assert.ok(ev.some(e => e.type === 'spin' && e.n === 1 && e.pts > 0), 'no points for the turn');
  assert.ok(ev.some(e => e.type === 'air'));
  run.air = true; run.y = groundAt(run.s, run.u) + 0.01; run.vy = -5; run.airT = 0.9; run.spin = Math.PI; const v = run.v;
  ev = run.step(1 / 60, { x: 0 });
  assert.ok(ev.some(e => e.type === 'fall')); assert.ok(run.v < v * 0.5); assert.equal(run.combo, 0);
});
test('the jump button lifts her off the snow; an obstacle slows her down', () => {
  const run = new SkiRun(); run.started = true; run.s = 100; run.v = 10; run.y = groundAt(100, 0);
  const ev = run.step(1 / 60, { x: 0, jump: true }); assert.ok(run.air && ev.some(e => e.type === 'jump'));
  const o = ROCKS[2], r2 = new SkiRun(); r2.started = true; r2.s = o.s - 1.2; r2.u = o.u; r2.v = 12; r2.y = groundAt(r2.s, r2.u);
  let hit = false; for (let i = 0; i < 30 && !hit; i++) hit = r2.step(1 / 60, { x: 0 }).some(e => e.type === 'hit');
  assert.ok(hit, 'went through the ' + o.kind); assert.ok(r2.v < 6);
});
test('medals by points', () => { assert.equal(medal(100), null); assert.equal(medal(4000), 'bronze'); assert.equal(medal(7000), 'silver'); assert.equal(medal(9500), 'gold'); });

test('the gate to the ski mode stands on open snow on the snow island', () => {
  assert.ok(walkable(SKI_GATE.x, SKI_GATE.z), 'one cannot walk to the gate');
  assert.ok(!blocked(SKI_GATE.x, SKI_GATE.z, 0.4), 'something stands where she gets in');
});
test('a finished run pays a little gold and keeps the best score', () => {
  const now = 1_800_000_000_000, s = G.newState(now), gold = s.player.gold;
  const a = G.skiDone(s, { total: 6000, time: 120 }, now);
  assert.ok(a.ok && a.best && a.gold > 0); assert.equal(s.player.gold, gold + a.gold); assert.equal(s.ski.best, 6000); assert.equal(s.ski.bestTime, 120);
  const b = G.skiDone(s, { total: 3000, time: 150 }, now);
  assert.ok(!b.best); assert.equal(b.record, 6000); assert.equal(s.ski.runs, 2);
  // an old save without the ski record gets one
  const old = JSON.parse(JSON.stringify(s)); delete old.ski;
  assert.deepEqual(G.migrate(old, now).ski, { best: 0, bestTime: 0, runs: 0 });
});

test('in the mode: the score display counts, the results show, and the buttons start again or go back', async () => {
  const { JSDOM } = await import('jsdom');
  const dom = new JSDOM('<!doctype html><body><div id="app"></div></body>', { pretendToBeVisual: true });
  const keep = { document: globalThis.document, addEventListener: globalThis.addEventListener };
  globalThis.document = dom.window.document; globalThis.addEventListener = dom.window.addEventListener.bind(dom.window);
  try {
    const THREE = await import('three');
    const { SkiMode } = await import('../src/skimode.js');
    const left = [];
    const st = { scene: new THREE.Scene(), low: true, walk: { move: { x: 0, y: 0 }, keys: new Set() }, player: new THREE.Group(), pen: new THREE.Group(), playerBody: new THREE.Group(),
      petRoot: new THREE.Group(), camera: new THREE.PerspectiveCamera(), particles: [], spawn() {}, onSki: r => ({ ok: true, best: true, record: r.total, gold: 9 }) };
    st.scene.add(st.player, st.pen);
    const M = new SkiMode(st), r = M.rides()[0];
    const on = { r, t: 0 }; st.rides = { on, leave() { M.left(on); st.rides.on = null; left.push(1); } }; r.mod = M;
    M.board(on, r);
    assert.equal(st.skiWorld, M); assert.equal(st.player.parent, M.scene); assert.ok(dom.window.document.body.classList.contains('skiing'));
    const $ = id => dom.window.document.getElementById(id);
    assert.ok(!$('skiHud').classList.contains('hidden'));
    for (let i = 0; i < 30 * 8; i++) M.frame(1 / 30);
    assert.ok(M.run.started && M.run.s > 14, 'she did not set off: ' + JSON.stringify({ st: M.run.started, s: M.run.s, v: M.run.v, c: M.count, t: M.time }));
    assert.equal($('skTime').textContent.slice(0, 2), '0:'); assert.ok(+$('skSpeed').textContent > 0);
    // jump to the finish
    M.run.s = FINISH - 2; M.run.y = groundAt(M.run.s, M.run.u);
    for (let i = 0; i < 30 * 12 && !M.shown; i++) M.frame(1 / 30);
    assert.ok(M.shown, 'no results'); assert.ok(!$('skRes').classList.contains('hidden'));
    assert.match($('skRes').textContent, /Kỷ lục mới!/); assert.match($('skRes').textContent, /Nhận 9 vàng/);
    const press = sel => $('skRes').querySelector(sel).dispatchEvent(new dom.window.Event('pointerdown', { bubbles: true }));
    press('[data-ski="again"]');
    assert.ok($('skRes').classList.contains('hidden')); assert.equal(M.run.s, 4); assert.ok(!M.run.started);
    for (let i = 0; i < 10; i++) M.frame(1 / 30);
    $('skiHud').querySelector('[data-ski="exit"]').dispatchEvent(new dom.window.Event('pointerdown', { bubbles: true }));
    assert.equal(left.length, 1); assert.equal(st.skiWorld, null); assert.equal(st.player.parent, st.scene);
    assert.ok($('skiHud').classList.contains('hidden')); assert.ok(!dom.window.document.body.classList.contains('skiing'));
    await new Promise(res => setTimeout(res, 800));
  } finally { globalThis.document = keep.document; globalThis.addEventListener = keep.addEventListener;  dom.window.close(); }
});
