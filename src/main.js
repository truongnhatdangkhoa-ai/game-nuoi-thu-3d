// Starts the game: loads the save, builds the home island and the interface, and runs the loop.
import * as THREE from 'three';
import * as G from './game.js';
import { FOODS } from './data.js';
import { Music } from './music.js';
import { devRun } from './devtools.js'; // TEST:
import { UI } from './ui.js';
import { Stage, makeRenderer } from './stage.js';
import { AutoRes } from './autores.js';
import { IMG } from './assets.js';
import { loadLocal, saveLocal, clearLocal, cloudSave } from './storage.js';
import { sfx, setSound } from './audio.js';

const now = () => Date.now();
const app = document.getElementById('app');
const saved = loadLocal();
let state = G.migrate(saved, now());
G.tick(state, now());
let localOk = saveLocal(state);
const cloud = cloudSave();
setSound(state.settings.sound);
const music = new Music();
music.set(state.settings.music, state.settings.musicVol);
const unlockMusic = () => { music.unlock(); removeEventListener('pointerdown', unlockMusic, true); removeEventListener('keydown', unlockMusic, true); };
addEventListener('pointerdown', unlockMusic, true); addEventListener('keydown', unlockMusic, true);

const ui = new UI(app, {
  state: () => state, now, sound: sfx,
  fightDone(res) {
    stage && stage.play(res.win ? 'win' : 'lose');
    sfx(res.win ? 'win' : 'lose');
    handleEvents(res.events); afterChange();
  },
  saveInfo() {
    if (cloud.on) return 'Đang lưu vào tài khoản Claude của bạn và trên trình duyệt này';
    if (localOk) return 'Đang lưu trên trình duyệt này';
    return 'Trình duyệt này không cho lưu, tiến trình sẽ mất khi đóng trang';
  },
});

// ---------- 3D ----------
let stage = null, renderer = null, canvas = null, autoRes = null;
function isLow() {
  const q = state.settings.quality;
  if (q === 'low') return true;
  if (q === 'high') return false;
  const coarse = window.matchMedia && matchMedia('(pointer: coarse)').matches;
  return coarse || Math.min(innerWidth, innerHeight) < 500 || (navigator.deviceMemory && navigator.deviceMemory < 4);
}
function init3D() {
  canvas = document.createElement('canvas'); canvas.id = 'view';
  app.prepend(canvas);
  try {
    const low = isLow();
    renderer = makeRenderer(canvas, low);
    autoRes = new AutoRes(renderer.getPixelRatio());
    stage = new Stage(renderer, { low, hero: state.settings.hero });
    stage.onModelError = (id, e) => ui.toast(`Chưa tải được mô hình 3D của bé, đang dùng hình dự phòng (${String(e && e.message || e).slice(0, 80)})`);
    const RIDE_TIPS = {
      bumper: 'Kéo cần điều khiển để lái xe, đụng xe khác cho vui nhé', coaster: 'Giữ chặt nhé, tàu chạy đây!',
      fish: 'Bấm "Thả câu", chờ cá đớp phao rồi bấm "Kéo cá!" thật nhanh. Đi đi chỗ khác là cất cần',
      boat: 'Kéo cần điều khiển để chèo thuyền quanh hồ, bấm "Xuống" để về cầu tàu',
      lift: 'Ghế tới là bé ngồi lên. Muốn ghế màu nào thì chạm vào ghế màu đó nhé',
      ski: 'Kéo cần điều khiển để rẽ, đi qua giữa các cổng cờ và bay qua dốc nhảy nhé!',
      skimode: 'Đường trượt dài 1,4 km: qua cổng cờ, nhặt sao, bay qua dốc nhảy để ghi điểm!',
      jet: 'Bấm ▲ là máy bay tự chạy ra đường băng và cất cánh. Trên trời: kéo cần sang trái, phải để rẽ, đẩy lên để bay nhanh, giữ ▲ ▼ để lên cao, xuống thấp. Bấm "Về sân bay" để tự hạ cánh',
      plane: 'Bấm ▲ là máy bay tự chạy ra đường băng và cất cánh. Trên trời: kéo cần sang trái, phải để rẽ, giữ ▲ ▼ để lên cao, xuống thấp. Bấm "Về sân bay" để tự hạ cánh',
      heli: 'Giữ ▲ để trực thăng bay lên, kéo cần điều khiển để bay đi, giữ ▼ để đáp xuống chỗ đất bằng. Bấm "Về sân bay" để tự về bãi đáp',
      train: 'Bé lên cầu thang tới sân ga rồi chờ tàu. Trên tàu, bấm "Xuống ga sau" để xuống ở đảo kế tiếp',
    };
    stage.onRide = (r, on) => { if (on && RIDE_TIPS[r.id]) ui.toast(RIDE_TIPS[r.id], 'good'); };
    stage.onSay = m => ui.toast(m, 'good');
    stage.sfx = sfx;
    // the ski mode's run ended: gold for it and the best score kept (game.js skiDone)
    stage.onSki = r => run(G.skiDone(state, r, now()), { quiet: true });
    stage.onFish = (ev, g) => {
      if (ev === 'cast') { const res = run(G.castLine(state, now()), { quiet: true }); return !!(res && res.ok); }
      return run(G.landFish(state, g, now()));
    };
    // the farm island: sow, water, harvest, open a plot, pick fruit (farmisle.js FarmCtl)
    stage.onFarm = (act, i, o = {}) => {
      if (act === 'say') { ui.toast(o.msg, o.bad ? 'bad' : 'good'); sfx(o.bad ? 'error' : 'click'); return null; }
      const t = now();
      const res = act === 'plant' ? G.plant(state, i, o.crop, t) : act === 'water' ? G.waterPlot(state, i, t) : act === 'harvest' ? G.harvest(state, i, t)
        : act === 'open' ? G.openPlot(state, t) : act === 'pick' ? G.pickFruit(state, i, t) : null;
      return run(res);
    };
    stage.onGate = b => { ui.toast(`${b.name} sắp mở, bạn chờ nhé`); sfx('click'); };
    stage.setPet(state.active, G.activePet(state));
    bindCanvas();
    onResize();
    document.body.classList.remove('no3d');
  } catch (e) {
    console.warn('3D không chạy được', e);
    stage = null; canvas.remove();
    document.body.classList.add('no3d');
    showFallbackPet();
  }
}
function rebuild3D() {
  if (renderer) { renderer.dispose(); renderer.forceContextLoss && renderer.forceContextLoss(); }
  if (canvas) canvas.remove();
  stage = null; renderer = null;
  init3D(); afterChange(false);
}
function showFallbackPet() {
  let f = document.getElementById('fallbackPet');
  if (!f) { f = document.createElement('div'); f.id = 'fallbackPet'; f.innerHTML = '<img alt=""><p>Trình duyệt này chưa bật 3D, bạn vẫn chơi được bình thường.</p>'; app.prepend(f); }
  f.querySelector('img').src = IMG.pets[state.active];
}
function onResize() { if (stage) stage.resize(innerWidth, innerHeight); }
addEventListener('resize', onResize);

// Phones held upright see a prompt to turn sideways; the choice to stay upright is remembered.
(function rotatePrompt() {
  const KEY = 'petgame.portraitOk';
  try { if (localStorage.getItem(KEY) === '1') document.body.classList.add('portrait-ok'); } catch (e) {}
  const go = document.getElementById('rotateGo'), stay = document.getElementById('rotateStay');
  if (stay) stay.onclick = () => { document.body.classList.add('portrait-ok'); try { localStorage.setItem(KEY, '1'); } catch (e) {} };
  if (go) go.onclick = async () => {
    try {
      const el = document.documentElement;
      if (!document.fullscreenElement && el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' });
      if (screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape');
    } catch (e) {
      ui.toast('Bạn xoay ngang điện thoại giúp mình nhé (nhớ tắt khoá xoay màn hình)');
    }
  };
  addEventListener('orientationchange', () => setTimeout(onResize, 300));
})();

// ---------- keys: arrows or W A S D walk, Q E turn the view, + - zoom ----------
const KEYS = { KeyR: 'climb', PageUp: 'climb', KeyF: 'dive', PageDown: 'dive', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', KeyQ: 'turnL', KeyE: 'turnR' };
const typing = e => { const t = e.target; return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA'); };
addEventListener('keydown', e => {
  if (!stage || ui.modal || typing(e)) return;
  const Z = { Equal: 0.85, NumpadAdd: 0.85, Minus: 1.18, NumpadSubtract: 1.18 }[e.code];
  if (Z) { e.preventDefault(); stage.zoom(Z); return; }
  if ((e.code === 'Space' || e.code === 'Enter') && stage.rideHint()) { e.preventDefault(); if (!e.repeat) H.ride(); return; }
  const k = KEYS[e.code]; if (!k) return;
  e.preventDefault();
  if (!k.startsWith('turn') && G.isSleeping(state, now())) return;
  stage.setKey(k, true);
});
addEventListener('keyup', e => { const k = KEYS[e.code]; if (k && stage) stage.setKey(k, false); });
addEventListener('blur', () => { if (stage) stage.clearKeys(); });

// ---------- touch and mouse on the 3D view ----------
// Tap the pet to pat it, tap the ground to walk there, drag to look around, pinch or wheel to zoom.
let down = null, lastPat = 0;
function bindCanvas() {
  const touches = new Map();
  const spread = () => { const [a, b] = [...touches.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  canvas.addEventListener('pointerdown', e => {
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId); ui.hidePicker();
    if (touches.size === 2) { down = { pinch: spread(), moved: 99 }; return; }
    if (touches.size === 1) down = { x: e.clientX, y: e.clientY, moved: 0 };
  });
  canvas.addEventListener('pointermove', e => {
    const t = touches.get(e.pointerId); if (t) { t.x = e.clientX; t.y = e.clientY; }
    if (!down || !stage) return;
    if (down.pinch != null) { if (touches.size === 2) { const s = spread(); if (s > 0 && down.pinch > 0) stage.zoom(down.pinch / s); down.pinch = s; } return; }
    const dx = e.clientX - down.x, dy = e.clientY - down.y; down.moved += Math.abs(dx) + Math.abs(dy); down.x = e.clientX; down.y = e.clientY;
    if (down.moved > 6) stage.drag(dx, dy);
  });
  canvas.addEventListener('wheel', e => { e.preventDefault(); if (stage) stage.zoom(Math.exp(e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0015))); }, { passive: false });
  const up = e => {
    touches.delete(e.pointerId);
    if (!down) return;
    if (down.pinch != null) { if (!touches.size) down = null; return; }
    const tap = down.moved <= 6; down = null;
    if (!tap || !stage) return;
    const r = canvas.getBoundingClientRect();
    const nx = ((e.clientX - r.left) / r.width) * 2 - 1, ny = -((e.clientY - r.top) / r.height) * 2 + 1;
    if (stage.hitPet(nx, ny)) {
      if (now() - lastPat < 700) return;
      lastPat = now();
      if (G.isSleeping(state, now())) { ui.toast('Suỵt, bé đang ngủ'); return; }
      run(G.act(state, 'pat', now()), { quiet: true });
      return;
    }
    if (G.isSleeping(state, now())) { ui.toast('Bé đang ngủ, chờ bé dậy rồi đi dạo nhé'); return; }
    if (stage.tapAt(nx, ny) === 'walk') sfx('click');
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', e => { touches.delete(e.pointerId); down = null; });
  canvas.addEventListener('lostpointercapture', e => { if (touches.has(e.pointerId)) { touches.delete(e.pointerId); if (!touches.size) down = null; } });
  addEventListener('touchend', e => { if (!e.touches.length && touches.size) { touches.clear(); down = null; } }, { capture: true, passive: true });
}

// ---------- the up and down buttons while flying: held down, let go however the finger leaves ----------
let flyRelease = () => {};
(function flyButtons() {
  const held = new Map();
  const hold = (el, key) => {
    if (!el) return;
    const up = () => { if (!held.has(el)) return; held.delete(el); el.classList.remove('on'); if (stage) stage.setKey(key, false); };
    el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); held.set(el, e.pointerId); el.setPointerCapture && el.setPointerCapture(e.pointerId); el.classList.add('on'); if (stage) stage.setKey(key, true); });
    const gone = e => { if (held.get(el) === e.pointerId) up(); };
    addEventListener('pointerup', gone, true); addEventListener('pointercancel', gone, true); el.addEventListener('lostpointercapture', gone);
    el.addEventListener('contextmenu', e => e.preventDefault());
    return up;
  };
  const ups = [hold(document.getElementById('flyUp'), 'climb'), hold(document.getElementById('flyDn'), 'dive')].filter(Boolean);
  addEventListener('touchend', e => { if (!e.touches.length) ups.forEach(f => f()); }, { capture: true, passive: true });
  flyRelease = () => ups.forEach(f => f());
})();

// ---------- joystick at the bottom left ----------
let joyReset = () => {};
(function joystick() {
  const base = document.getElementById('joy'), knob = document.getElementById('joyKnob');
  if (!base) return;
  let id = null, cx = 0, cy = 0, R = 1;
  const move = e => {
    let dx = e.clientX - cx, dy = e.clientY - cy;
    const d = Math.hypot(dx, dy); if (d > R) { dx *= R / d; dy *= R / d; }
    knob.style.transform = `translate(${dx.toFixed(0)}px, ${dy.toFixed(0)}px)`;
    if (!stage) return;
    if (G.isSleeping(state, now())) { stage.setMove(0, 0); return; }
    const k = d < R * 0.15 ? 0 : 1;
    stage.setMove((dx / R) * k, (-dy / R) * k);
  };
  const end = () => { id = null; knob.style.transform = ''; base.classList.remove('on'); if (stage) stage.setMove(0, 0); };
  base.addEventListener('pointerdown', e => {
    e.preventDefault(); id = e.pointerId; base.setPointerCapture && base.setPointerCapture(id);
    const r = base.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; R = r.width * 0.36;
    base.classList.add('on'); move(e);
    if (G.isSleeping(state, now())) ui.toast('Bé đang ngủ, chờ bé dậy rồi đi dạo nhé');
  });
  base.addEventListener('pointermove', e => { if (e.pointerId === id) move(e); });
  // The stick lets go whenever its finger is gone, however the phone reports it: the finger lifted somewhere else,
  // the capture was lost, the system took the touch (a swipe at the screen's edge), or the app went to the background.
  // Before, a lost "finger up" left the car driving or turning by itself until one got out and back in.
  const gone = e => { if (id != null && e.pointerId === id) end(); };
  addEventListener('pointerup', gone, true); addEventListener('pointercancel', gone, true);
  base.addEventListener('lostpointercapture', gone);
  let tid = null;
  base.addEventListener('touchstart', e => { tid = e.changedTouches[0].identifier; }, { passive: true });
  const check = e => { if (tid == null) return; if (![...e.touches].some(t => t.identifier === tid)) { tid = null; if (id != null) end(); } };
  for (const t of ['touchstart', 'touchend', 'touchcancel']) addEventListener(t, check, { capture: true, passive: true });
  const reset = () => { if (id != null) end(); tid = null; if (stage) stage.clearKeys(); flyRelease(); };
  addEventListener('blur', reset); document.addEventListener('visibilitychange', () => { if (document.hidden) reset(); });
  joyReset = reset;
})();

// ---------- actions ----------
const FX_SOUND = { eat: 'eat', play: 'play', bath: 'bath', train: 'train', sleep: 'sleep', pat: 'pat', evolve: 'evolve', hatch: 'level', egg: 'coin' };
function run(res, opt = {}) {
  if (!res) return res;
  if (!res.ok) { ui.toast(res.msg, 'bad'); sfx('error'); return res; }
  if (res.msg && !opt.quiet) ui.toast(res.msg, 'good');
  if (res.fx && stage) stage.play(res.fx);
  sfx(FX_SOUND[res.fx] || 'coin');
  handleEvents(res.events);
  afterChange();
  return res;
}
function handleEvents(ev = []) {
  for (const e of ev) {
    if (e.type === 'petLevel') { ui.banner(`${G.petInfo(e.pet).name} lên cấp ${e.level}!`); stage && stage.play('level'); sfx('level'); }
    if (e.type === 'playerLevel') { ui.banner(`Bạn lên cấp ${e.level}! +3 đá quý`); sfx('level'); }
  }
}
function syncStage() {
  if (!stage) { showFallbackPet(); return; }
  if (stage.petId !== state.active) stage.setPet(state.active, G.activePet(state));
  if (stage.stage !== G.activePet(state).stage) stage.setStage(G.activePet(state).stage);
  stage.setMood(G.mood(state, now()));
  stage.setEgg(state.egg, state.egg && state.egg.readyAt <= now());
  stage.setFarm(G.farmView(state, now()));
}
function afterChange(save = true) {
  syncStage();
  ui.refresh();
  if (save) persist();
}
function persist() {
  localOk = saveLocal(state);
  cloud.save(state);
}

const H = {
  zoom: a => { if (stage) { stage.zoom(a === 'in' ? 0.75 : 1.33); sfx('click'); } },
  turn: a => { if (stage) { stage.turn(a === 'l' ? Math.PI / 4 : -Math.PI / 4); sfx('click'); } },
  ride: () => { if (!stage) return; if (G.isSleeping(state, now())) { ui.toast('Bé đang ngủ, chờ bé dậy rồi đi chơi nhé'); return; } stage.ridePress(); sfx('click'); },
  home: () => { if (!stage) return; if (G.isSleeping(state, now())) { ui.toast('Bé đang ngủ ở đây rồi'); return; } stage.walkHome(); ui.toast('Bé đang về sân trước nhà', 'good'); sfx('click'); },
  open: a => { ui.open(a); sfx('click'); },
  dev: a => { const msg = devRun(state, a, now()); G.tick(state, now()); afterChange(); ui.toast(msg, 'good'); sfx('coin'); ui.renderModal(true); }, // TEST:
  close: () => ui.close(),
  tab: a => { const [m, t] = a.split(':'); ui.tab[m] = t; ui.renderModal(true); sfx('click'); },
  action: a => {
    if (a === 'feed') {
      const kinds = Object.keys(FOODS).filter(k => state.food[k] > 0);
      if (kinds.length > 1) { if (ui.pickerOpen()) ui.hidePicker(); else ui.showPicker(); return; }
      const r = run(G.act(state, 'feed', now(), kinds[0]));
      if (!kinds.length && r && !r.ok) ui.open('shop:food');
      return;
    }
    ui.hidePicker();
    if (ui.modal === 'bag') ui.close();
    const r = run(G.act(state, a, now()));
    if (a === 'bath' && r && !r.ok && !state.items.soap) ui.open('shop:items');
  },
  feed: a => { ui.hidePicker(); if (ui.modal === 'bag') ui.close(); run(G.act(state, 'feed', now(), a)); },
  'select-pet': a => { if (a === state.active) return; run(G.setActive(state, a, now())); },
  'buy-pet': a => { const r = run(G.buyPet(state, a, now())); if (r.ok) { G.setActive(state, a, now()); afterChange(); ui.close(); } },
  buy: a => { const [k, id, q] = a.split(':'); run(G.buy(state, k, id, +q, now())); },
  exchange: () => run(G.exchange(state, now())),
  potion: () => { const r = run(G.usePotion(state, now())); if (!r.ok && !state.items.potion) ui.open('shop:items'); },
  'claim-quest': a => run(G.claimQuest(state, a, now())),
  'claim-login': () => run(G.claimLogin(state, now())),
  'claim-welcome': () => run(G.claimWelcome(state, now())),
  evolve: () => { const r = run(G.evolve(state, now())); if (r.ok) { ui.banner(r.msg); ui.close(); } },
  breed: a => { const r = run(G.breed(state, a, now())); if (r.ok) ui.renderModal(true); },
  hatch: () => {
    const r = run(G.hatch(state, now()));
    if (r.ok && r.pet) { ui.banner(`Chào mừng ${G.petInfo(r.pet).name}!`); G.setActive(state, r.pet, now()); afterChange(); ui.close(); }
  },
  battle: a => {
    const r = G.battle(state, a, now());
    if (!r.ok) { ui.toast(r.msg, 'bad'); sfx('error'); return; }
    persist(); ui.refresh(); ui.startFight(r);
  },
  rename: () => {
    const v = (document.getElementById('nameInput').value || '').trim().slice(0, 16);
    if (!v) { ui.toast('Tên không được để trống', 'bad'); return; }
    state.player.name = v; afterChange(); ui.toast('Đã lưu tên', 'good');
  },
  sound: () => { state.settings.sound = !state.settings.sound; setSound(state.settings.sound); afterChange(); ui.renderModal(true); },
  music: () => { const on = state.settings.music = !state.settings.music; music.set(on, state.settings.musicVol); ui.toast(on ? 'Đã bật nhạc nền' : 'Đã tắt nhạc nền'); afterChange(); ui.renderModal(true); },
  'music-vol': a => { state.settings.musicVol = +a; if (!state.settings.music) state.settings.music = true; music.set(true, +a); afterChange(); ui.renderModal(true); },
  hero: a => { if (state.settings.hero === a) return; state.settings.hero = a; if (stage) stage.setHero(a); ui.toast(a === 'boy' ? 'Cậu bé sẽ cùng thú cưng đi chơi' : 'Cô bé sẽ cùng thú cưng đi chơi'); afterChange(); ui.renderModal(true); },
  quality: a => { if (state.settings.quality === a) return; state.settings.quality = a; persist(); rebuild3D(); ui.renderModal(true); },
  reset: () => { ui.confirmReset = true; ui.renderModal(true); },
  'reset-no': () => { ui.confirmReset = false; ui.renderModal(true); },
  'reset-yes': () => {
    ui.confirmReset = false;
    const settings = state.settings;
    state = G.newState(now()); state.settings = settings;
    clearLocal(); afterChange(); ui.close(); ui.toast('Đã bắt đầu lại từ đầu', 'good');
  },
};
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) {
    if (ui.pickerOpen() && !e.target.closest('#picker')) ui.hidePicker();
    return;
  }
  const f = H[el.dataset.act];
  if (f) f(el.dataset.arg || '');
});

// ---------- loop ----------
const head = new THREE.Vector3();
let last = performance.now(), slow = 0;
function frame(t) {
  requestAnimationFrame(frame);
  if (document.hidden) { last = t; return; }
  const raw = (t - last) / 1000, dt = Math.min(0.05, raw); last = t;
  slow += dt;
  if (slow > 0.5) { slow = 0; G.tick(state, now()); syncStage(); ui.refresh(); music.setSleepy(G.isSleeping(state, now())); }
  if (!stage) return;
  // a slow computer draws with fewer pixels rather than stutter (autores.js)
  const pr = autoRes && autoRes.frame(raw);
  if (pr) { renderer.setPixelRatio(pr); onResize(); }
  stage.update(dt);
  stage.render();
  ui.setRide(ui.modal ? null : stage.rideHint());
  ui.setFly(ui.modal ? null : stage.flyPad());
  // keep the mood bubble above the pet's head
  stage.headAnchor(head);
  head.project(stage.camera);
  const show = !ui.modal && head.z < 1;
  ui.placeBubble((head.x * 0.5 + 0.5) * innerWidth, (-head.y * 0.5 + 0.5) * innerHeight, show);
}

init3D();
afterChange();
requestAnimationFrame(t => { last = t; frame(t); document.body.classList.add('ready'); });
setInterval(persist, 5000);
addEventListener('pagehide', persist);
document.addEventListener('visibilitychange', () => { if (document.hidden) { persist(); music.pause(); } else music.resume(); });
if (!saved) setTimeout(() => { if (!ui.modal) ui.open('mail'); }, 900);
if (stage && !state.settings.islandHint) setTimeout(() => {
  ui.toast(window.matchMedia && matchMedia('(pointer: coarse)').matches ? 'Kéo cần điều khiển hoặc chạm mặt đất để bé đi, kéo màn hình để xoay góc nhìn' : 'Dùng phím mũi tên, cần điều khiển hoặc bấm mặt đất để bé đi; kéo chuột hoặc phím Q, E để xoay', 'good');
  state.settings.islandHint = true; persist();
}, 2500);

// A newer save in the player's Claude storage wins over this browser's copy.
cloud.load().then(c => {
  if (!c || !c.lastTick || c.lastTick <= state.lastTick) { cloud.save(state); return; }
  state = G.migrate(c, now()); G.tick(state, now()); setSound(state.settings.sound); music.set(state.settings.music, state.settings.musicVol);
  afterChange(); ui.toast('Đã tải tiến trình đã lưu', 'good');
});
