// A* on a 0.5 grid. wallAt(x, z) says whether a point is closed (buildings, water, fences).
export function makeNav(bounds, wallAt) {
  const C = 0.5, x0 = bounds.minX, z0 = bounds.minZ, W = Math.ceil((bounds.maxX - x0) / C) + 1, H = Math.ceil((bounds.maxZ - z0) / C) + 1;
  const wall = new Uint8Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (wallAt(x0 + i * C, z0 + j * C)) wall[j * W + i] = 1;
  const cell = (x, z) => [Math.max(0, Math.min(W - 1, Math.round((x - x0) / C))), Math.max(0, Math.min(H - 1, Math.round((z - z0) / C)))];
  const free = (x, z) => { const [i, j] = cell(x, z); return !wall[j * W + i]; };
  const nearestFree = (i, j) => { if (!wall[j * W + i]) return [i, j]; for (let r = 1; r < 40; r++) { let best = null, bd = 1e9; for (let a = -r; a <= r; a++) for (const [ii, jj] of [[i + a, j - r], [i + a, j + r], [i - r, j + a], [i + r, j + a]]) { if (ii < 0 || jj < 0 || ii >= W || jj >= H || wall[jj * W + ii]) continue; const d = (ii - i) ** 2 + (jj - j) ** 2; if (d < bd) { bd = d; best = [ii, jj]; } } if (best) return best; } return [i, j]; };
  const clear = (ax, az, bx, bz) => { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.2); for (let k = 1; k < n; k++) { const t = k / n; if (!free(ax + (bx - ax) * t, az + (bz - az) * t)) return false; } return true; };
  const g = new Float32Array(W * H), from = new Int32Array(W * H), seen = new Uint32Array(W * H), done = new Uint32Array(W * H); let stamp = 0;
  const path = (sx, sz, tx, tz) => {
    stamp++;
    let [si, sj] = cell(sx, sz); [si, sj] = nearestFree(si, sj);
    let [ti, tj] = cell(tx, tz); const tBlocked = !!wall[tj * W + ti]; [ti, tj] = nearestFree(ti, tj);
    const goal = tj * W + ti, start = sj * W + si;
    const hf = [], hi = [];
    const push = (f, i) => { hf.push(f); hi.push(i); let k = hf.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (hf[p] <= hf[k]) break; [hf[p], hf[k]] = [hf[k], hf[p]]; [hi[p], hi[k]] = [hi[k], hi[p]]; k = p; } };
    const pop = () => { const top = hi[0], lf = hf.pop(), li = hi.pop(); if (hf.length) { hf[0] = lf; hi[0] = li; let k = 0; for (;;) { const l = k * 2 + 1, r = l + 1; let m = k; if (l < hf.length && hf[l] < hf[m]) m = l; if (r < hf.length && hf[r] < hf[m]) m = r; if (m === k) break; [hf[m], hf[k]] = [hf[k], hf[m]]; [hi[m], hi[k]] = [hi[k], hi[m]]; k = m; } } return top; };
    const hh = i => { const dx = Math.abs(i % W - ti), dz = Math.abs(((i / W) | 0) - tj); return Math.max(dx, dz) + 0.414 * Math.min(dx, dz); };
    g[start] = 0; from[start] = -1; seen[start] = stamp; push(hh(start), start);
    let found = start === goal;
    while (hf.length && !found) {
      const cur = pop(); if (done[cur] === stamp) continue; done[cur] = stamp;
      if (cur === goal) { found = true; break; }
      const ci = cur % W, cj = (cur / W) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue; const ni = ci + di, nj = cj + dj; if (ni < 0 || nj < 0 || ni >= W || nj >= H) continue;
        const n = nj * W + ni; if (wall[n] || done[n] === stamp) continue;
        if (di && dj && (wall[cj * W + ni] || wall[nj * W + ci])) continue;
        const ng = g[cur] + (di && dj ? 1.414 : 1);
        if (seen[n] !== stamp || ng < g[n]) { seen[n] = stamp; g[n] = ng; from[n] = cur; push(ng + hh(n), n); }
      }
    }
    if (!found) return null;
    const cells = []; for (let k = goal; k !== -1; k = from[k]) { cells.push([x0 + (k % W) * C, z0 + ((k / W) | 0) * C]); if (k === start) break; }
    cells.reverse();
    const end = tBlocked ? cells[cells.length - 1] : [tx, tz];
    cells[cells.length - 1] = end;
    const out = []; let a = [sx, sz], k = 0;
    while (k < cells.length - 1) { let far = k + 1; for (let m = cells.length - 1; m > k + 1; m--) if (clear(a[0], a[1], cells[m][0], cells[m][1])) { far = m; break; } out.push(cells[far]); a = cells[far]; k = far; }
    if (!out.length) out.push(end);
    return out;
  };
  return { path, free };
}
