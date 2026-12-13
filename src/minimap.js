// Small map in the corner: a top-down picture of the garden, an arrow for the pet and the camera's view.
const SNOW_LABELS = [['Nhà gỗ', 17, -153], ['Cáp treo', -28, -166], ['Đỉnh dốc', -12, -324], ['Dốc nhảy', 1, -213], ['Rừng thông', 30, -260]];
const ARENA_LABELS = [['Cổng', 0, 309], ['Sàn xe', 0, 336], ['Khán đài', -21, 330], ['Khán đài', 21, 330]];
const ARCH_LABELS = [['Cổng', 0, 155], ['Lều bắn', 0, 164.5], ['Bia 12m', -20, 185], ['Bia 52m', 20, 225], ['Bia chạy', 0, 233], ['Bóng bay', -14, 205]];
const FARM_LABELS = [['Cổng', 0, 421], ['Luống của bé', -11.5, 434.5], ['Nhà kính', -34, 449], ['Lúa mì', 26, 437], ['Ruộng lúa', -24, 483], ['Chuồng trại', 15, 474], ['Cừu', 35.5, 474], ['Gà', 35.5, 494], ['Ngô', 15.5, 498], ['Vườn trái cây', -27, 530], ['Vườn hoa', 24, 528]];
const LABELS = [['Nhà', -5.6, -4.2], ['Nông trại', 18, 7], ['Ao câu cá', -17, 4.5], ['Sân chơi', 0, 19], ['Khu vui chơi', 0, 33.5], ['Tàu lượn', -12, 58], ['Hồ bơi', 15, 51.5], ['Trượt nước', 18, 63], ['Cổng núi tuyết', 0, -8], ['Cổng nông trại', 20.5, 26], ['Cổng bắn cung', -19.5, 28.5], ['Cổng xe đụng', -19.5, 36.5]];

export class Minimap {
  // ctl: { stage(), onPick(x, z), turn(rad) }
  constructor(root, ctl) {
    this.c = ctl;
    const el = document.createElement('div');
    el.className = 'minimap panel'; el.id = 'minimap';
    el.innerHTML = `<canvas aria-label="Bản đồ, chạm để bé đi tới đó"></canvas><b class="mm-n">B</b>
<button class="mm-turn l" data-act="turn" data-arg="l" aria-label="Xoay góc nhìn sang trái" title="Xoay trái (phím Q)">⟲</button>
<button class="mm-turn r" data-act="turn" data-arg="r" aria-label="Xoay góc nhìn sang phải" title="Xoay phải (phím E)">⟳</button>
<button class="mm-cam zin" data-act="zoom" data-arg="in" aria-label="Lại gần bé" title="Lại gần (phím +, con lăn chuột)">+</button>
<button class="mm-cam zout" data-act="zoom" data-arg="out" aria-label="Ra xa" title="Ra xa (phím -, con lăn chuột)">−</button>
<button class="mm-cam ov" id="camOverview" data-act="overview" aria-label="Xem toàn cảnh từ trên cao" title="Toàn cảnh (phím M)"><svg viewBox="-12 -12 24 24"><path d="M-9 6 L-3 -4 L1 2 L4 -2 L9 6 Z" fill="#fff"/><circle cx="5" cy="-7" r="2.6" fill="#ffd23f"/></svg></button>`;
    root.appendChild(el);
    this.el = el; this.cv = el.querySelector('canvas');
    this.ctx = this.cv.getContext && this.cv.getContext('2d');
    this.img = null; this.t = 0;
    this.cv.addEventListener('click', e => this.pick(e));
  }
  // Build the map picture once from the 3D scene.
  build() {
    const st = this.c.stage();
    if (!st || !this.ctx) { this.el.classList.add('hidden'); return; }
    try {
      const m = st.renderMap(176, 278);
      const off = document.createElement('canvas'); off.width = m.w; off.height = m.h;
      const ox = off.getContext('2d'); if (!ox) throw new Error('no 2d');
      ox.putImageData(new ImageData(m.data, m.w, m.h), 0, 0);
      this.img = off; this.m = m; this.zone = m.zone || 'home';
      this.el.classList.remove('hidden');
    } catch (e) { console.warn('Không vẽ được bản đồ', e); this.el.classList.add('hidden'); }
  }
  toMap(x, z, W, H) { const m = this.m; return [(x - m.x0) / (m.x1 - m.x0) * W, (z - m.z0) / (m.z1 - m.z0) * H]; }
  pick(e) {
    if (!this.m) return;
    const r = this.cv.getBoundingClientRect(), m = this.m;
    const x = m.x0 + (e.clientX - r.left) / r.width * (m.x1 - m.x0), z = m.z0 + (e.clientY - r.top) / r.height * (m.z1 - m.z0);
    this.c.onPick(x, z);
  }
  draw(dt) {
    const st = this.c.stage();
    if (!this.img || !st) return;
    this.t += dt; if (this.t < 1 / 30) return; this.t = 0;
    const cv = this.cv, dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.round(cv.clientWidth * dpr), H = Math.round(cv.clientHeight * dpr);
    if (!W || !H) return;
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const g = this.ctx, info = st.mapInfo(), k = W / 176;
    if ((info.zone || 'home') !== this.zone) { this.build(); if (!this.img) return; }
    g.drawImage(this.img, 0, 0, W, H);
    // labels
    g.font = `800 ${Math.round(11 * k)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 3 * k; g.strokeStyle = 'rgba(30,40,60,.85)'; g.fillStyle = '#fff';
    for (const [t, x, z] of (this.zone === 'snow' ? SNOW_LABELS : this.zone === 'archery' ? ARCH_LABELS : this.zone === 'arena' ? ARENA_LABELS : this.zone === 'farm' ? FARM_LABELS : LABELS)) { const [px, py] = this.toMap(x, z, W, H); g.strokeText(t, px, py); g.fillText(t, px, py); }
    // the spot the pet is walking to
    if (info.target) { const [tx, ty] = this.toMap(info.target.x, info.target.z, W, H); g.beginPath(); g.arc(tx, ty, 4 * k, 0, 7); g.strokeStyle = '#ffe066'; g.lineWidth = 2 * k; g.stroke(); }
    // the other pets: small coloured dots
    const DOT = ['#ff8a3d', '#4f8df0', '#ff5f99', '#44b05a', '#e0a400', '#8a5cf0', '#5a6a80', '#9a6a40', '#1fa6a0', '#ff5a4a', '#b05ce0', '#6aa030'];
    for (const n of info.npcs || []) { const [nx, ny] = this.toMap(n.x, n.z, W, H); g.beginPath(); g.arc(nx, ny, 3.2 * k, 0, 7); g.fillStyle = DOT[n.i % DOT.length]; g.fill(); g.lineWidth = 1.2 * k; g.strokeStyle = '#fff'; g.stroke(); }
    const [px, py] = this.toMap(info.x, info.z, W, H);
    // camera view: a soft wedge in the direction the camera looks
    const look = Math.atan2(-Math.cos(info.yaw), -Math.sin(info.yaw)); // canvas angle (x right, z down)
    g.beginPath(); g.moveTo(px, py); g.arc(px, py, 34 * k, look - 0.55, look + 0.55); g.closePath();
    const grd = g.createRadialGradient(px, py, 0, px, py, 34 * k); grd.addColorStop(0, 'rgba(255,255,255,.55)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fill();
    // the pet: an arrow pointing where it faces
    const h = Math.atan2(Math.cos(info.heading), Math.sin(info.heading));
    g.save(); g.translate(px, py); g.rotate(h);
    const s = 7 * k;
    g.beginPath(); g.moveTo(s * 1.5, 0); g.lineTo(-s, s * 0.95); g.lineTo(-s * 0.45, 0); g.lineTo(-s, -s * 0.95); g.closePath();
    g.fillStyle = '#ff4f5e'; g.fill(); g.lineWidth = 2 * k; g.strokeStyle = '#fff'; g.stroke();
    g.restore();
  }
}
