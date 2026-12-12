// Prints the size of the ride tracks and how close separate parts come to each other.
import * as L from '../src/layouts.js';
for (const [name, fn] of [['coaster', L.coasterTrack], ['slide', L.slideTrack]]) {
  if (!fn) continue;
  const tr = fn(), P = tr.P, b = { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9, y0: 1e9, y1: -1e9 };
  for (const p of P) { b.x0 = Math.min(b.x0, p.x); b.x1 = Math.max(b.x1, p.x); b.z0 = Math.min(b.z0, p.z); b.z1 = Math.max(b.z1, p.z); b.y0 = Math.min(b.y0, p.y); b.y1 = Math.max(b.y1, p.y); }
  console.log(name, 'length', tr.len.toFixed(0), JSON.stringify(Object.fromEntries(Object.entries(b).map(([k, v]) => [k, +v.toFixed(1)]))));
  const bad = [];
  for (let i = 0; i < P.length; i += 2) for (let j = i + 30; j < P.length; j += 2) {
    if (tr.closed && P.length - j + i < 30) continue;
    const d = P[i].distanceTo(P[j]); if (d < 1.6) bad.push([d, i, j]);
  }
  bad.sort((a, b) => a[0] - b[0]);
  const seen = new Set();
  for (const [d, i, j] of bad) { const k = Math.round(i / 20) + ':' + Math.round(j / 20); if (seen.has(k)) continue; seen.add(k); if (seen.size > 8) break; console.log('  close', d.toFixed(2), i, j, P[i].toArray().map(v => v.toFixed(1)).join(','), '|', P[j].toArray().map(v => v.toFixed(1)).join(',')); }
  if (tr.marks) console.log('  marks', JSON.stringify(Object.fromEntries(Object.entries(tr.marks).map(([k, v]) => [k, Math.round(v)]))));
}
