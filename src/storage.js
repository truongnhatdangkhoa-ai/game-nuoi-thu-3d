// Saving: this browser's local storage first, plus the player's own private
// copy in Claude's storage when the game runs as a Claude page.
const KEY = 'game-nuoi-thu-3d.save.v1';

export function loadLocal() {
  try { const t = localStorage.getItem(KEY); return t ? JSON.parse(t) : null; } catch { return null; }
}
export function saveLocal(state) {
  try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch { return false; }
}
export function clearLocal() { try { localStorage.removeItem(KEY); } catch { /* no storage */ } }

// Cloud save through the page capability, if present. Every call is optional.
export function cloudSave() {
  let db = null, ref = null, busy = false, pending = null, lastJson = '', loaded = false;
  const ready = (async () => {
    try {
      if (typeof window === 'undefined' || !window.claude || !window.claude.use) return false;
      const [d, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
      if (!d || !user) return false;
      const id = await user.id();
      if (!id) return false;
      db = d; ref = db.doc(`data/users/${id}/save`); // 4 parts: a document
      return true;
    } catch { return false; }
  })();
  async function flush() {
    if (busy || !pending || !ref) return;
    busy = true;
    const json = pending; pending = null;
    try { await ref.set({ json, savedAt: Date.now() }); lastJson = json; } catch { /* retry on next save */ pending = pending || json; }
    busy = false;
    if (pending) setTimeout(flush, 3000);
  }
  return {
    ready,
    async load() {
      if (!(await ready)) return null;
      try {
        const snap = await ref.get();
        if (snap.metadata && snap.metadata.fromCache) { const fresh = await ref.get(); if (fresh) return finish(fresh); }
        return finish(snap);
      } catch { ref = null; return null; }
      function finish(snap) { if (!snap.exists && snap.metadata && snap.metadata.fromCache) return null; loaded = true; if (!snap.exists) return null; try { const j = JSON.parse(snap.data().json); lastJson = snap.data().json; return j; } catch { return null; } }
    },
    save(state) {
      if (!ref || !loaded) return;
      const json = JSON.stringify(state);
      if (json === lastJson) return;
      pending = json; flush();
    },
    get on() { return !!ref; },
  };
}
