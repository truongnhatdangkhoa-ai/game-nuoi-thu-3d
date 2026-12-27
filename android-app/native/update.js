/* Tự cập nhật trong app Android: hỏi update.json trên GitHub Pages, tải bản game mới về máy (IndexedDB) khi bạn bấm,
   lần mở sau (hoặc bấm "Mở lại") trang mở đầu sẽ mở bản đó. Chỉ khi phần app Android đổi mới cần cài file APK mới. */
(function () {
  const B = window.__NT_BUILD || {}, W = window.__NT_WEB || {};
  if (!B.source) return;
  const newer = (a, b) => { a = String(a).split('.').map(Number); b = String(b).split('.').map(Number); for (let i = 0; i < Math.max(a.length, b.length); i++) { const d = (a[i] || 0) - (b[i] || 0); if (d) return d > 0; } return false; };
  const db = () => new Promise((ok, no) => { const r = indexedDB.open('nt-update', 1); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const tx = async (mode, f) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('files', mode), q = f(t.objectStore('files')); t.oncomplete = () => ok(q && q.result); t.onerror = () => no(t.error); }); };
  const mb = n => (n / 1048576).toFixed(0) + ' MB';
  window.__NT_UPDATE = { newer };

  // the bar at the bottom of the screen
  let bar = null;
  function show(text, buttons) {
    if (!bar) {
      bar = document.createElement('div');
      bar.style.cssText = 'position:fixed;left:50%;bottom:calc(12px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:2147483000;max-width:92vw;' +
        'background:rgba(20,40,70,.93);color:#fff;font:600 15px/1.35 system-ui,sans-serif;padding:10px 12px;border-radius:14px;display:flex;gap:10px;align-items:center;flex-wrap:wrap;justify-content:center;box-shadow:0 4px 18px rgba(0,0,0,.3)';
      document.body.appendChild(bar);
    }
    bar.textContent = '';
    const t = document.createElement('span'); t.textContent = text; bar.appendChild(t);
    for (const [label, fn, main] of buttons || []) {
      const b = document.createElement('button'); b.textContent = label;
      b.style.cssText = 'border:0;border-radius:10px;padding:7px 12px;font:700 14px system-ui,sans-serif;' + (main ? 'background:#ffcc33;color:#3a2a00' : 'background:rgba(255,255,255,.18);color:#fff');
      b.onclick = e => { e.stopPropagation(); fn(); }; bar.appendChild(b);
    }
  }
  const hide = () => { if (bar) { bar.remove(); bar = null; } };
  const restart = () => { try { dispatchEvent(new Event('pagehide')); } catch (e) {} setTimeout(() => location.replace('index.html'), 300); };

  async function download(u) {
    show('Đang tải bản mới… 0%');
    try {
      const res = await fetch(new URL(u.html, B.source).href + '?v=' + u.sha256.slice(0, 12), { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const total = u.size || Number(res.headers.get('content-length')) || 0, rd = res.body.getReader(), parts = [];
      let got = 0, last = 0;
      for (;;) {
        const { done, value } = await rd.read(); if (done) break;
        parts.push(value); got += value.length;
        const pc = total ? Math.min(99, Math.floor(got / total * 100)) : 0;
        if (pc !== last) { last = pc; show('Đang tải bản mới… ' + pc + '%'); }
      }
      const blob = new Blob(parts, { type: 'text/html' });
      const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer()))].map(b => b.toString(16).padStart(2, '0')).join('');
      if (hash !== u.sha256) throw new Error('sai dấu vân tay');
      await tx('readwrite', s => s.put({ web: u.web, sha256: u.sha256, native: u.native, blob }, 'game'));
      show('Đã tải xong bản mới. Mở lại game để chơi bản mới.', [['Mở lại ngay', restart, true], ['Để sau', hide]]);
    } catch (e) {
      show('Chưa tải được bản mới, bạn thử lại sau nhé.', [['Thử lại', () => download(u), true], ['Đóng', hide]]);
    }
  }

  async function check() {
    let u;
    try { const r = await fetch(new URL('update.json', B.source).href + '?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) return; u = await r.json(); } catch (e) { return; }
    if (!u || !u.web || !u.sha256) return;
    if ((Number(u.native) || 0) > (Number(B.native) || 0)) {
      show('Có bản app mới, cần cài lại file APK một lần.', [['Tải APK', () => { location.href = u.apk; }, true], ['Để sau', hide]]);
      return;
    }
    if (!newer(u.web, W.web) || u.sha256 === W.sha256) return;
    let have = null; try { have = await tx('readonly', s => s.get('game')); } catch (e) {}
    if (have && have.sha256 === u.sha256) { show('Bản game mới đã tải sẵn.', [['Mở lại ngay', restart, true], ['Để sau', hide]]); return; }
    show('Có bản game mới (' + mb(u.size || 0) + '). Tải về?', [['Tải về', () => download(u), true], ['Để sau', hide]]);
  }

  // the game opened fine: clear the counter the start page keeps, then look for a newer game
  addEventListener('load', () => {
    setTimeout(() => { try { localStorage.removeItem('nt_boot'); } catch (e) {} }, 5000);
    setTimeout(check, 8000);
  });
})();
