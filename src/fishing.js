// Fishing at the pond: wait for a bite, pull in time, then stop the needle in the green.
import * as G from './game.js';
import { FISHING } from './data.js';

const ZONES = [0.045, 0.11, 0.2]; // half widths: perfect, good, ok

export class Fishing {
  // ctl: { state(), now(), stage(), ui, sfx, done(res), spent() }
  constructor(ctl) {
    this.c = ctl; this.phase = null;
    const el = document.createElement('div');
    el.className = 'fishui hidden'; el.id = 'fishui';
    el.innerHTML = `<p id="fishMsg"></p>
<div class="meter hidden" id="fishMeter"><i class="z ok"></i><i class="z good"></i><i class="z best"></i><b id="fishNeedle"></b></div>
<div class="row"><button class="btn big buy" data-act="fish-pull" id="fishBtn">Kéo cần</button><button class="btn" data-act="fish-stop" id="fishStop">Thôi</button></div>`;
    document.getElementById('app').appendChild(el);
    this.el = el; this.$ = id => document.getElementById(id);
  }
  get on() { return !!this.phase; }

  start() {
    const s = this.c.state(), now = this.c.now(), st = this.c.stage();
    if (!st) return;
    const r = G.castLine(s, now);
    if (!r.ok) { this.c.ui.toast(r.msg, 'bad'); this.c.sfx('error'); if (!this.phase) this.stop(); return; }
    this.c.spent();
    st.fishStart();
    this.phase = 'cast'; this.t = 0; this.wait = 1.6 + Math.random() * 3.4;
    this.el.classList.remove('hidden'); this.$('fishMeter').classList.add('hidden');
    this.msg(`Bé thả câu… (−${FISHING.energy} năng lượng)`); this.btn('Kéo cần', false); this.$('fishStop').textContent = 'Thôi';
    this.c.sfx('click');
  }
  msg(t) { this.$('fishMsg').textContent = t; }
  btn(t, hot) { const b = this.$('fishBtn'); b.textContent = t; b.classList.toggle('hot', !!hot); }

  update(dt) {
    if (!this.phase) return;
    this.t += dt;
    const st = this.c.stage();
    if (this.phase === 'cast' && this.t > 0.7) { this.phase = 'wait'; this.t = 0; st && st.fishPhase('wait'); this.msg('Chờ cá cắn câu…'); }
    else if (this.phase === 'wait' && this.t > this.wait) { this.phase = 'bite'; this.t = 0; st && st.fishPhase('bite'); this.msg('Cá cắn câu! Kéo ngay!'); this.btn('Kéo cần!', true); this.c.sfx('pat'); }
    else if (this.phase === 'bite' && this.t > 1.15) this.finish(-1, 'Chậm mất rồi, cá chạy mất');
    else if (this.phase === 'reel') {
      this.pos = 0.5 + 0.5 * Math.sin(this.t * this.speed - Math.PI / 2);
      this.$('fishNeedle').style.left = (this.pos * 100).toFixed(1) + '%';
      if (this.t > 7) this.finish(-1, 'Cá vùng mạnh quá, thoát mất rồi');
    }
  }
  pull() {
    if (!this.phase) return;
    if (this.phase === 'cast' || this.phase === 'wait') { this.finish(-1, 'Kéo sớm quá, cá sợ chạy mất'); return; }
    if (this.phase === 'bite') {
      this.phase = 'reel'; this.t = 0; this.speed = 3.6 + Math.random() * 1.2;
      this.center = 0.25 + Math.random() * 0.5;
      const m = this.$('fishMeter'); m.classList.remove('hidden');
      m.querySelectorAll('.z').forEach((z, i) => { const w = ZONES[2 - i]; z.style.left = ((this.center - w) * 100) + '%'; z.style.width = (w * 200) + '%'; });
      this.c.stage() && this.c.stage().fishPhase('reel');
      this.msg('Chạm khi kim vào vùng xanh, vàng là tuyệt nhất'); this.btn('Dừng kim', true); this.c.sfx('click');
      return;
    }
    if (this.phase === 'reel') {
      const d = Math.abs(this.pos - this.center);
      const grade = d <= ZONES[0] ? 2 : d <= ZONES[1] ? 1 : d <= ZONES[2] ? 0 : -1;
      this.finish(grade, 'Lệch vùng xanh, cá thoát mất rồi');
      return;
    }
    if (this.phase === 'done') this.start();
  }
  finish(grade, missMsg) {
    const res = G.landFish(this.c.state(), grade, this.c.now());
    this.phase = 'done';
    this.$('fishMeter').classList.toggle('hidden', grade < 0);
    const st = this.c.stage(); st && st.fishCatch(res.catch);
    const tag = ['', 'Tốt! ', 'Tuyệt vời! '][grade] || '';
    this.msg(res.catch ? tag + res.msg : missMsg);
    this.btn('Câu tiếp', false); this.$('fishStop').textContent = 'Xong';
    this.c.sfx(res.catch ? (res.catch === 'chest' || res.catch === 'carp' ? 'level' : 'coin') : 'error');
    this.c.done(res);
  }
  stop() {
    this.phase = null; this.el.classList.add('hidden');
    const st = this.c.stage(); st && st.fishStop();
  }
}
