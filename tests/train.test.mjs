// The shuttle train: its track runs on the ground round the islands and over the sea on high bridges, with a
// station on every island. Each station's way in is on dry ground, the boats pass under every sea crossing, the
// roads cross the track only at the level crossings, and the train stops at every station in turn.
import test from 'node:test';
import assert from 'node:assert/strict';
import { walkable, swimAt, standY, blocked, WATER_Y } from '../src/island.js';
import { STOPS, LINE, SPANS, CLEAR, CROSSINGS, GAUGE, lineAt, nearestOnLine, inCrossing, buildTrainLine, TrainMod, SEATS, TRAINS, TRAIN, GAP_MIN } from '../src/train.js';
import { RING_PATHS, pathAt, ROAD_W } from '../src/roads.js';

test('every island has a station, and its way in is on dry ground', () => {
  assert.deepEqual(STOPS.map(s => s.id), ['home', 'farm', 'snow', 'park', 'fish']);
  for (const s of STOPS) {
    assert.ok(walkable(s.entry.x, s.entry.z) && !swimAt(s.entry.x, s.entry.z), s.id + ': way in not on dry ground');
    assert.ok(standY(s.entry.x, s.entry.z) > WATER_Y + 0.2, s.id + ': way in under water');
    assert.ok(s.walk.length >= 3, s.id + ': no walk up to the platform');
  }
});

test('one walks up each station\'s stairs step by step onto the platform, and not into its sides', () => {
  const ok = (x, z) => walkable(x, z) && !blocked(x, z, 0.28);
  for (const s of STOPS) {
    const st = s.stair; assert.ok(st.steps >= 3 && st.rise <= 0.2, s.id + ': steps ' + st.steps + ' rise ' + st.rise.toFixed(2));
    // straight up the middle of the stairs, from the beach to the wait spot's end of the platform
    let last = -1e9, ups = 0;
    for (let t = st.t0 - 1.0; t <= 0; t += 0.05) {
      const [x, z] = s.W(t, 3.0); assert.ok(ok(x, z), s.id + ': blocked on the stairs at ' + t.toFixed(2));
      const y = standY(x, z); assert.ok(y >= last - 1e-6, s.id + ': the stairs go down at ' + t.toFixed(2));
      if (y > last + 0.05) ups++; last = y;
    }
    assert.ok(ups >= st.steps - 1, s.id + ': only ' + ups + ' steps up');
    assert.ok(Math.abs(last - s.top) < 1e-6, s.id + ': not up on the platform');
    assert.ok(Math.abs(standY(s.wait.x, s.wait.z) - s.top) < 1e-6, s.id + ': the wait spot not on the platform');
    // the platform's sides and the stairs' sides are solid from the ground: one can't stand just outside them
    const ms = (st.t0 - 7) / 2;
    for (const [t, n] of [[0, 4.5], [-3, 4.5], [0, 1.3], [5, 1.3], [7.1, 3], [-7.1, 1.7], [-7.1, 4.2], [ms, 1.9], [ms, 4.1]]) {
      const [x, z] = s.W(t, n); assert.ok(!ok(x, z), s.id + ': open side at ' + t.toFixed(1) + ', ' + n);
    }
    for (const w of s.walk) assert.ok(w.g, s.id + ': walk point off the floor');
  }
});

test('the track is long, on the ground on land, and high over every sea crossing', () => {
  assert.ok(LINE.len > 400, 'track length ' + LINE.len);
  assert.ok(GAUGE >= 1.8);
  assert.ok(SPANS.length >= 3, 'sea crossings: ' + SPANS.length);
  for (const sp of SPANS) assert.ok(sp.top >= CLEAR, 'a sea crossing only ' + sp.top.toFixed(2) + ' over the water');
  // at each station the rails are at the ground, not raised
  for (const s of STOPS) { const a = lineAt(nearestOnLine(s.x, s.z).d); assert.ok(a.y - standY(a.x, a.z) < 0.8, s.id + ' station raised'); }
});

test('the ring roads meet the track only at the level crossings', () => {
  assert.ok(CROSSINGS.length >= 3);
  const a = {};
  for (const R of RING_PATHS) for (let s = 0; s < R.path.len; s += 1) {
    pathAt(R.path, s, a);
    const n = nearestOnLine(a.x, a.z);
    if (n.off < ROAD_W / 2 + GAUGE / 2) assert.ok(inCrossing(a.x, a.z), `${R.id} road meets the track away from a crossing at ${a.x.toFixed(1)},${a.z.toFixed(1)}`);
  }
});

test('the train goes round and stops at each station in turn, with seats to choose', () => {
  assert.ok(SEATS.length >= 4);
  const st = { onSay() {}, spawn() {} }, mod = new TrainMod(st, buildTrainLine({ low: true }));
  const seen = [];
  let last = mod.at;
  for (let t = 0; t < 1500 && seen.length < 6; t += 1 / 30) {
    mod.update(1 / 30, null);
    if (mod.dwell > 0 && mod.at !== last) { last = mod.at; seen.push(STOPS[mod.at].id); }
  }
  assert.deepEqual(seen, ['farm', 'snow', 'park', 'fish', 'home', 'farm']);
});

test('two trains run one after the other, each stopping at every station, never closer than the gap', () => {
  assert.equal(TRAINS.length, 2);
  const mod = new TrainMod({ onSay() {}, spawn() {} }, buildTrainLine({ low: true }));
  const seen = mod.trains.map(() => new Set()), wrap = d => ((d % LINE.len) + LINE.len) % LINE.len;
  let least = Infinity;
  for (let t = 0; t < 1500; t += 1 / 30) {
    mod.update(1 / 30, null);
    mod.trains.forEach((tr, k) => { if (tr.dwell > 0) seen[k].add(tr.at); });
    const [a, b] = mod.trains;
    least = Math.min(least, wrap(b.d - TRAIN.len - a.d), wrap(a.d - TRAIN.len - b.d));
  }
  seen.forEach((s, k) => assert.equal(s.size, STOPS.length, 'train ' + k + ' missed a station'));
  assert.ok(least >= GAP_MIN - 1, 'trains came within ' + least.toFixed(1) + ' m');
  assert.equal(mod.blocks.length, 8);
});
