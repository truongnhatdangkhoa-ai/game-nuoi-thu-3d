// Floating tags above the farm plots on the map: what grows there, how long is left, or that it is ready.
import * as G from './game.js';
import { CROPS } from './data.js';
import { ICON } from './icons.js';

export class FarmLabels {
  constructor(root) {
    this.el = document.createElement('div'); this.el.className = 'plabels';
    root.appendChild(this.el);
    this.tags = [];
  }
  // Text of each tag; called a couple of times a second.
  refresh(s, now) {
    const n = s.farm.plots.length;
    while (this.tags.length < n) { const t = document.createElement('div'); t.className = 'plabel'; t.style.display = 'none'; this.el.appendChild(t); this.tags.push({ el: t, key: '' }); }
    for (let i = 0; i < n; i++) {
      const st = G.plotState(s, i, now), tag = this.tags[i];
      let cls = st.status, html;
      if (st.status === 'locked') html = i === s.farm.open ? `${ICON.lock}Mở được` : ICON.lock;
      else if (st.status === 'empty') html = 'Trống, chạm để gieo';
      else if (st.status === 'ready') html = `${CROPS[st.crop].name} chín rồi`;
      else { const sec = Math.ceil(st.left / 1000); html = `${CROPS[st.crop].name} ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}<i><b style="width:${(st.progress * 100).toFixed(0)}%"></b></i>`; }
      const key = cls + html;
      if (key !== tag.key) { tag.el.className = 'plabel ' + cls; tag.el.innerHTML = html; tag.key = key; }
    }
  }
  // Positions; called every frame.
  place(stage, hidden) {
    const w = this.el.clientWidth, h = this.el.clientHeight;
    this.tags.forEach((tag, i) => {
      const p = !hidden && stage ? stage.plotScreen(i, w, h) : null;
      if (!p) { if (tag.el.style.display !== 'none') tag.el.style.display = 'none'; return; }
      tag.el.style.display = '';
      tag.el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -100%)`;
      tag.el.style.opacity = p.d > 15 ? Math.max(0, (20 - p.d) / 5).toFixed(2) : '1';
    });
  }
}
