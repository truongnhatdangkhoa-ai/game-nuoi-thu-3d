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

// Name tags over the gates in the garden; a tap on one walks the pet there.
export class GateLabels {
  constructor(root, gates, onPick) {
    this.el = document.createElement('div'); this.el.className = 'plabels';
    root.appendChild(this.el);
    this.tags = gates.map(g => { const t = document.createElement('button'); t.className = 'plabel gate g-' + g.zone; t.textContent = g.name; t.style.display = 'none'; t.addEventListener('click', e => { e.stopPropagation(); onPick(g.zone); }); this.el.appendChild(t); return t; });
  }
  place(stage, hidden) {
    const w = this.el.clientWidth, h = this.el.clientHeight;
    this.tags.forEach((t, i) => {
      const p = !hidden && stage ? stage.gateScreen(i, w, h) : null;
      if (!p) { if (t.style.display !== 'none') t.style.display = 'none'; return; }
      t.style.display = '';
      t.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -100%)`;
      t.style.opacity = p.d > 35 ? Math.max(0, (45 - p.d) / 10).toFixed(2) : '1';
    });
  }
}

// One button tag that follows a spot in the world (the chair lift's bottom station).
export class SpotLabel {
  constructor(root, text, cls, where, onPick) {
    this.where = where;
    this.el = document.createElement('div'); this.el.className = 'plabels';
    root.appendChild(this.el);
    const t = this.tag = document.createElement('button'); t.className = 'plabel gate ' + cls; t.textContent = text; t.style.display = 'none';
    t.addEventListener('click', e => { e.stopPropagation(); onPick(); }); this.el.appendChild(t);
  }
  place(stage, hidden) {
    const t = this.tag, p = !hidden && stage ? this.where(stage, this.el.clientWidth, this.el.clientHeight) : null;
    if (!p) { if (t.style.display !== 'none') t.style.display = 'none'; return; }
    t.style.display = '';
    t.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -100%)`;
    t.style.opacity = p.d > 65 ? Math.max(0, (80 - p.d) / 15).toFixed(2) : '1';
  }
}

// Name tags over the orchard rows and the flower beds, with what is left to pick; a tap goes picking there.
export class GardenLabels {
  // rows: [{ kind }], beds: [{ kind }]; text(k) gives a tag's words; onPick(k) when tapped (k < rows.length: a row)
  constructor(root, n, text, onPick) {
    this.text = text;
    this.el = document.createElement('div'); this.el.className = 'plabels';
    root.appendChild(this.el);
    this.tags = Array.from({ length: n }, (_, k) => { const t = document.createElement('button'); t.className = 'plabel garden'; t.style.display = 'none'; t.addEventListener('click', e => { e.stopPropagation(); onPick(k); }); this.el.appendChild(t); return { el: t, key: '' }; });
  }
  refresh() { this.tags.forEach((tag, k) => { const s = this.text(k); if (s !== tag.key) { tag.el.textContent = s; tag.key = s; } }); }
  place(stage, hidden) {
    const w = this.el.clientWidth, h = this.el.clientHeight;
    this.tags.forEach((tag, k) => {
      const p = !hidden && stage ? stage.gardenScreen(k, w, h) : null;
      if (!p) { if (tag.el.style.display !== 'none') tag.el.style.display = 'none'; return; }
      tag.el.style.display = '';
      tag.el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -100%)`;
      tag.el.style.opacity = p.d > 20 ? Math.max(0, (26 - p.d) / 6).toFixed(2) : '1';
    });
  }
}
