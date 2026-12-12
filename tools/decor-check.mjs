// Checks each extra scenery spot (src/decor.js) against paths, blocks, the pond, rides and each other.
// Run: node tools/decor-check.mjs   (a 7th value of 1 on a row means it may sit over blocked ground, like a bridge over the stream)
import * as THREE from 'three';
import fs from 'fs';
import { buildWorld, PATH_PTS, POND, WORLD_BOUNDS, RIDES, SOUTH_RIDES } from '../src/world.js';
import { DECOR } from '../src/decor.js';
import { PROP_MODELS } from '../src/models.js';
import { coasterTrack, slideTrack } from '../src/layouts.js';
const dims = Object.fromEntries(fs.readFileSync(process.env.DIMS || '/home/claude/dot3/dims.txt', 'utf8').trim().split('\n').map(l => l.split(/\s+/)).map(([f, x, y, z]) => [f.replace('.glb', ''), [+x, +y, +z]]));
const w = buildWorld(THREE, {});
const base = w.block.filter(b => !DECOR.some(d => d[5] && d[1] === b.x && d[2] === b.z));
const water = new Set(['lily', 'duck', 'boat']);
const ct = coasterTrack(), sl = slideTrack();
const fp = d => { const [kind, , , , k] = d, m = PROP_MODELS[kind], s = dims[kind]; return s ? m.height * k * Math.max(s[0], s[2]) / s[1] / 2 : 0.5; };
let bad = 0;
DECOR.forEach((d, i) => {
  const [kind, x, z, , k, r] = d, f = fp(d), issues = [];
  // the bumper cars drive about on their own walled floor
  if (kind === 'bumper') return;
  const pathD = Math.min(...PATH_PTS.map(p => Math.hypot(p[0] - x, p[1] - z)));
  if (pathD < 1.0 + Math.min(f, r || f) * 0.8) issues.push('path ' + pathD.toFixed(2));
  const inPond = ((x - POND.x) / (POND.rx + 0.6)) ** 2 + ((z - POND.z) / (POND.rz + 0.6)) ** 2 < 1;
  if (water.has(kind) !== inPond && kind !== 'pier') issues.push(inPond ? 'in pond' : 'not in pond');
  if (x < WORLD_BOUNDS.minX || x > WORLD_BOUNDS.maxX || z < WORLD_BOUNDS.minZ || z > WORLD_BOUNDS.maxZ) issues.push('out of bounds');
  const want = (r ? r * k : f * 0.7);
  if (!d[6]) base.forEach(b => { const dd = Math.hypot(b.x - x, b.z - z); if (dd < want + b.r - 0.1) issues.push(`block(${b.x.toFixed(1)},${b.z.toFixed(1)},r${b.r.toFixed(2)}) d${dd.toFixed(2)}`); });
  DECOR.forEach((e, j) => { if (j <= i) return; const dd = Math.hypot(e[1] - x, e[2] - z), lim = (f + fp(e)) * 0.75; if (dd < lim) issues.push(`decor ${e[0]}@${e[1]},${e[2]} d${dd.toFixed(2)} lim${lim.toFixed(2)}`); });
  const tall = PROP_MODELS[kind].height * k;
  let tr = 99; for (const P of [ct.P, sl.P]) for (let q = 0; q < P.length; q += 2) { const dd = Math.hypot(P[q].x - x, P[q].z - z) - f; if (dd < tr && P[q].y < tall + 0.5) tr = dd; }
  if (tr < 0.6) issues.push('near track ' + tr.toFixed(2));
  for (const R of [...Object.values(RIDES), ...Object.values(SOUTH_RIDES)]) { const dd = Math.hypot(R.x - x, R.z - z); if (R.r && dd < R.r + f * 0.8) issues.push('ride ' + dd.toFixed(2)); }
  if (issues.length) { bad++; console.log(`${i} ${kind} (${x},${z}) fp${f.toFixed(2)}: ` + [...new Set(issues)].slice(0, 6).join('; ')); }
});
console.log(bad ? bad + ' spots to fix' : 'all decor spots clear', DECOR.length);
