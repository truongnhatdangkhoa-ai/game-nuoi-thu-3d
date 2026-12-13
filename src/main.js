// Starts the game: loads the save, builds the 3D garden and the interface, and runs the loop.
import * as THREE from 'three';
import * as G from './game.js';
import { FOODS, CROPS, RIDE_INFO, FLOWERS } from './data.js';
import { Fishing } from './fishing.js';
import { Minimap } from './minimap.js';
import { Music } from './music.js';
import { FarmLabels, GateLabels, SpotLabel, GardenLabels } from './farmlabels.js';
import { ORCH_ROWS, ORCH_TREES, FLOWER_BEDS, treeAt, bedAt } from './orchard.js';
import { LIFT_COLORS } from './snow.js';
import { GATES } from './gates.js';
import { devRun } from './devtools.js'; // TEST:
import { FARM_BEDS } from './farm.js';
import { UI } from './ui.js';
import { Stage, makeRenderer } from './scene3d.js';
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
  liftColor: () => stage && stage.liftColor != null ? stage.liftColor : -1,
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
let stage = null, renderer = null, canvas = null;
const fishing = new Fishing({
  state: () => state, now, stage: () => stage, ui, sfx,
  spent: () => afterChange(),
  done: res => { handleEvents(res.events); afterChange(); },
});
let camWasOverview = false;
const labels = new FarmLabels(app); app.prepend(labels.el);
const gateTags = new GateLabels(app, GATES, zone => { sfx('click'); goGate(zone); }); app.prepend(gateTags.el);
let gateLock = false;
// the chair lift's tag at the snow mountain: a tap opens the chair colour picker
// tags over the orchard rows and the flower beds at the far end of the big farm
const gardenTags = new GardenLabels(app, ORCH_ROWS.length + FLOWER_BEDS.length, k => {
  const t = now();
  if (k < ORCH_ROWS.length) { const kind = ORCH_ROWS[k].kind, n = ORCH_TREES.filter(x => x.kind === kind).reduce((a, x) => a + G.fruitLeft(state, x.i, t), 0); return `${FOODS[kind].name} · ${n ? `${n} quả` : 'chờ chín'}`; }
  const b = k - ORCH_ROWS.length, n = G.flowerLeft(state, b, t); return `${FLOWERS[FLOWER_BEDS[b].kind].name}${n ? '' : ' · chờ nở'}`;
}, k => {
  sfx('click');
  if (k < ORCH_ROWS.length) { const i = stage && stage.nearestTree(k, x => G.fruitLeft(state, x, now())); if (i == null || i < 0) { ui.toast(`Các cây ${FOODS[ORCH_ROWS[k].kind].name.toLowerCase()} đang chờ trái mới chín`); return; } goFruit(i); }
  else goFlower(k - ORCH_ROWS.length);
}); app.prepend(gardenTags.el);
const liftTag = new SpotLabel(app, 'Cáp treo · Trượt tuyết', 'g-lift', (st, w, h) => st.liftScreen(w, h), () => { sfx('click'); openLift(); }); app.prepend(liftTag.el);
function openLift() {
  if (!stage) { ui.toast('Trò chơi chỉ có ở chế độ 3D', 'bad'); return; }
  if (G.isSleeping(state, now())) { ui.toast('Bé đang ngủ, chờ bé dậy rồi đi chơi nhé'); return; }
  if (stage.riding) { ui.toast('Bé đang chơi, chờ chút nhé'); return; }
  ui.open('lift');
}
const minimap = new Minimap(app, {
  stage: () => stage,
  onPick(x, z) {
    if (!stage) return;
    if (G.isSleeping(state, now())) { ui.toast('Bé đang ngủ, chờ bé dậy rồi đi dạo nhé'); return; }
    if (fishing.on) fishing.stop();
    sfx('click');
    const plot = stage.zone === 'farm' ? FARM_BEDS.findIndex(p => Math.abs(p.x - x) < 1.5 && Math.abs(p.z - z) < 1.2) : -1;
    if (stage.steering) { const msg = leaveMsg(); if (stage.steerToPoint(x, z) === 'leave') ui.toast(msg, 'good'); return; }
    if (stage.riding) { ui.toast('Bé đang chơi, chờ chút nhé'); return; }
    if (plot >= 0) { goPlot(plot); return; }
    if (stage.zone === 'farm') { const ti = treeAt(x, z); if (ti >= 0) { goFruit(ti); return; } const bi = bedAt(x, z); if (bi >= 0) { goFlower(bi); return; } }
    if (stage.inPond(x, z, 0) && !stage.onDock(x, z)) { goFish(x, z); return; }
    const rid = stage.rideAt(x, z); if (rid) { goRide(rid); return; }
    stage.walkToPoint(x, z);
  },
});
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
    stage = new Stage(renderer, { low });
    stage.onModelError = (id, e) => ui.toast(`Chưa tải được mô hình 3D của bé, đang dùng hình dự phòng (${String(e && e.message || e).slice(0, 80)})`);
    stage.setPet(state.active, G.activePet(state));
    bindCanvas();
    hookStage();
    onResize();
    minimap.build();
    document.body.classList.remove('no3d');
  } catch (e) {
    console.warn('3D không chạy được', e);
    stage = null; canvas.remove();
    document.body.classList.add('no3d');
    minimap.build();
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
function onResize() {
  if (!stage) return;
  stage.resize(innerWidth, innerHeight);
}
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
  // Some phones report the new size a little after turning.
  addEventListener('orientationchange', () => setTimeout(onResize, 300));
})();

// Arrow keys or W A S D walk the pet on a computer.
const KEYS = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
addEventListener('keydown', e => {
  if (fishing.on && !ui.modal && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); if (!e.repeat) fishing.pull(); return; }
  if (stage && stage.aiming && !ui.modal && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); if (!e.repeat) stage.archFire(); return; }
  const CAMK = { Equal: () => stage.zoom(0.85), NumpadAdd: () => stage.zoom(0.85), Minus: () => stage.zoom(1.18), NumpadSubtract: () => stage.zoom(1.18), KeyR: () => stage.tilt(0.12), KeyF: () => stage.tilt(-0.12), KeyM: () => H.overview() };
  if (CAMK[e.code] && stage && !ui.modal) { const t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return; e.preventDefault(); CAMK[e.code](); return; }
  if ((e.code === 'KeyQ' || e.code === 'KeyE') && stage && !ui.modal) { const t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return; stage.setTurnKey(e.code === 'KeyQ' ? 'l' : 'r', true); return; }
  const k = KEYS[e.code]; if (!k || !stage || ui.modal) return;
  const t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
  e.preventDefault();
  if (G.isSleeping(state, now())) return;
  if (fishing.on) fishing.stop();
  stage.setKey(k, true);
});
addEventListener('keyup', e => {
  if (stage && (e.code === 'KeyQ' || e.code === 'KeyE')) stage.setTurnKey(e.code === 'KeyQ' ? 'l' : 'r', false);
  const k = KEYS[e.code]; if (k && stage) stage.setKey(k, false);
});
addEventListener('blur', () => { if (!stage) return; stage.clearKeys(); stage.setTurnKey('l', false); stage.setTurnKey('r', false); });

// Tap the pet to pat it, tap the ground to walk there, drag to look around.
let down = null, lastPat = 0;
function bindCanvas() {
  // two fingers pinch to zoom; one finger drags to turn (sideways) and tilt (up and down)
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
    if (!down) return;
    if (down.pinch != null) { if (touches.size === 2) { const s = spread(); if (s > 0 && down.pinch > 0) stage.zoom(down.pinch / s); down.pinch = s; } return; }
    const dx = e.clientX - down.x, dy = e.clientY - down.y; down.moved += Math.abs(dx) + Math.abs(dy); down.x = e.clientX; down.y = e.clientY;
    if (down.moved > 6) stage.drag(dx, dy);
  });
  canvas.addEventListener('wheel', e => { e.preventDefault(); if (stage) stage.zoom(Math.exp(e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0015))); }, { passive: false });
  const up = e => {
    touches.delete(e.pointerId);
    if (!down) return;
    if (down.pinch != null) { if (!touches.size) { down = null; stage.release(); } return; }
    const tap = down.moved <= 6; down = null; stage.release();
    if (!tap) return;
    const r = canvas.getBoundingClientRect();
    const nx = ((e.clientX - r.left) / r.width) * 2 - 1, ny = -((e.clientY - r.top) / r.height) * 2 + 1;
    if (fishing.on) { if (fishing.phase !== 'done') { fishing.pull(); return; } fishing.stop(); }
    if (stage.hitPet(nx, ny)) {
      if (now() - lastPat < 700) return;
      lastPat = now();
      if (G.isSleeping(state, now())) { ui.toast('Suỵt, bé đang ngủ'); return; }
      run(G.act(state, 'pat', now()), { quiet: true });
      return;
    }
    if (G.isSleeping(state, now())) { ui.toast('Bé đang ngủ, chờ bé dậy rồi đi dạo nhé'); return; }
    if (stage.steering) { const msg = leaveMsg(); if (stage.steerTap(nx, ny) === 'leave') ui.toast(msg, 'good'); sfx('click'); return; }
    if (stage.riding) return;
    const spot = stage.pickSpot(nx, ny);
    if (spot && spot.type === 'plot') { sfx('click'); goPlot(spot.i); return; }
    if (spot && spot.type === 'farm') { sfx('click'); goFarm(); return; }
    if (spot && spot.type === 'fruit') { sfx('click'); goFruit(spot.i); return; }
    if (spot && spot.type === 'flower') { sfx('click'); goFlower(spot.b); return; }
    if (spot && spot.type === 'gate') { sfx('click'); goGate(spot.zone); return; }
    if (spot && spot.type === 'pond') { sfx('click'); goFish(spot.x, spot.z); return; }
    if (spot && spot.type === 'ride') { sfx('click'); if (spot.id === 'board') openLift(); else goRide(spot.id); return; }
    if (stage.walkTo(nx, ny)) sfx('click');
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', e => { touches.delete(e.pointerId); down = null; stage && stage.release(); });
}

// ---------- orchard and flower garden ----------
function goPick(type, i) {
  if (!stage || stage.riding) return;
  if (G.isSleeping(state, now())) { ui.toast('Bé đang ngủ, chờ bé dậy rồi đi hái nhé'); return; }
  if (stage.zone !== 'farm') { travel('farm', () => goPick(type, i)); return; }
  if (fishing.on) fishing.stop();
  const left = () => type === 'fruit' ? G.fruitLeft(state, i, now()) : G.flowerLeft(state, i, now());
  if (left() <= 0) { const r = type === 'fruit' ? G.pickFruit(state, i, now()) : G.pickFlower(state, i, now()); ui.toast(r.msg); return; }
  const go = type === 'fruit' ? stage.goFruit.bind(stage) : stage.goFlower.bind(stage);
  go(i, () => {
    const n = left(), res = type === 'fruit' ? G.pickFruit(state, i, now()) : G.pickFlower(state, i, now());
    if (!res.ok) { run(res); return; }
    sfx(type === 'fruit' ? 'coin' : 'pat');
    stage.startPick(type, i, n, () => { ui.toast(res.msg, 'good'); handleEvents(res.events); afterChange(); });
    afterChange();
  }, () => ui.toast('Bé chưa tới được chỗ đó, thử chạm lại nhé'));
}
const goFruit = i => goPick('fruit', i), goFlower = b => goPick('flower', b);

// ---------- farm and pond ----------
function goPlot(i) {
  const st = G.plotState(state, i, now());
  if (st.status === 'growing') { const sec = Math.ceil(st.left / 1000); ui.toast(`${CROPS[st.crop].name} còn ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')} nữa mới chín`); }
  stage.goPlot(i, () => doPlot(i), () => ui.toast('Bé chưa tới được ô đất đó, thử chạm lại nhé'));
}
function doPlot(i) {
  const st = G.plotState(state, i, now());
  if (st.status === 'ready') {
    const res = G.harvest(state, i, now());
    if (res.ok && stage) stage.harvestFx(i, st.crop);
    run(res);
  } else if (st.status === 'empty' || st.status === 'locked') { ui.showPlotSheet(i); sfx('click'); }
  else if (st.status === 'growing') { const sec = Math.ceil(st.left / 1000); ui.toast(`Cây đang lớn, còn ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`); }
}
function syncCamBtn() { const b = document.getElementById('camOverview'); if (b && stage) b.classList.toggle('on', stage.overview); }
// The farm menu button takes the pet to the farm on the map, to the plot that needs it most.
function goFarm() {
  if (!stage) { ui.open('farm:list'); return; }
  if (stage.zone !== 'farm') { travel('farm', goFarm); return; }
  if (G.isSleeping(state, now())) { ui.toast('Bé đang ngủ, chờ bé dậy rồi ra trang trại nhé'); return; }
  if (fishing.on) fishing.stop();
  const sts = state.farm.plots.map((_, i) => G.plotState(state, i, now()));
  let i = sts.findIndex(s => s.status === 'ready');
  if (i < 0) i = sts.findIndex(s => s.status === 'empty');
  if (i < 0) i = sts.findIndex((s, k) => s.status === 'locked' && k === state.farm.open);
  if (i < 0) i = 0;
  stage.faceFarm();
  ui.toast('Bé ra trang trại', 'good');
  goPlot(i);
}
// Walk through a gate in the garden to the map behind it.
function goGate(zone) {
  if (!stage) return;
  if (G.isSleeping(state, now())) { ui.toast('Bé đang ngủ, chờ bé dậy rồi đi nhé'); return; }
  if (stage.zone !== 'home') { travel(zone); return; }
  if (stage.riding) { ui.toast('Bé đang chơi, chờ chút nhé'); return; }
  if (fishing.on) fishing.stop();
  stage.goGate(zone, () => travel(zone));
}
function goFish(x, z) {
  if (stage.isFishSpot()) { fishing.start(); return; }
  ui.toast('Bé ra chỗ câu cá gần nhất', 'good');
  stage.goFish(() => fishing.start(), () => ui.toast('Bé chưa ra được chỗ câu, thử chạm lại nhé'), x, z);
}

// ---------- snow mountain ----------
// The snow mountain is its own big map: a short fade, then the pet stands at the foot of the slope.
const fade = document.createElement('div'); fade.className = 'zone-fade'; app.appendChild(fade);
let travelling = false;
const ZONE_HELLO = {
  home: 'Bé đã về khu vườn',
  snow: 'Tới núi tuyết rồi! Chạm vào trạm cáp treo bên trái để chọn màu ghế, bé lên đỉnh dốc rồi trượt tuyết xuống. Bấm nút ngôi nhà để về',
  archery: 'Tới trường bắn cung rồi! Chạm vào một tấm bia để bé ra vạch bắn, bấm nút ngôi nhà để về',
  arena: 'Tới sân xe điện đụng rồi! Chạm vào sàn xe để bé lên xe, bấm nút ngôi nhà để về',
  farm: 'Tới nông trại lớn rồi! 12 luống của bé ở bên trái cổng, chạm vào luống để gieo hoặc thu hoạch',
};
function travel(zone, then) {
  if (!stage || travelling) return;
  if (stage.zone === zone) { then && then(); return; }
  if (G.isSleeping(state, now())) { ui.toast('Bé đang ngủ, chờ bé dậy rồi đi nhé'); return; }
  if (stage.riding) { const rid = stage.rideState && stage.rideState.id; if (rid === 'board') stage.endBoard(); else if (rid === 'bumper') stage.endBumper(); else if (rid === 'archery') stage.quitArchery(); else { ui.toast('Bé đang chơi, chờ chút nhé'); return; } }
  if (fishing.on) fishing.stop();
  travelling = true; fade.classList.add('on');
  setTimeout(() => {
    const ok = stage && stage.setZone(zone);
    if (ok) { minimap.build(); ui.setZone(zone); }
    fade.classList.remove('on'); travelling = false;
    if (!ok) { ui.toast('Chưa đi được, thử lại nhé'); return; }
    if (!then) ui.toast(ZONE_HELLO[zone], 'good');
    then && then();
  }, 380);
}
const JUMP_TXT = ['Bé bay qua dốc nhảy!', 'Bay xa quá!', 'Đáp đẹp lắm!'];
let jumpN = 0;
function hookStage() {
  if (!stage) return;
  stage.onBoardGo = () => { ui.toast('Bắt đầu trượt tuyết! Phím trái phải để rẽ, phím lên lấy đà, phím xuống phanh, hoặc chạm vào tuyết để bé trượt tới đó', 'good'); sfx('level'); };
  stage.onJump = (air, spun) => { ui.toast(spun ? 'Bé bay và xoay một vòng!' : JUMP_TXT[jumpN++ % JUMP_TXT.length], 'good'); sfx('coin'); };
  stage.onBump = n => { if (n % 5 === 0) { ui.toast(`Bé đã đụng ${n} lần!`, 'good'); sfx('coin'); } };
  stage.onArrow = a => {
    const left = a.left > 0 ? ` Còn ${a.left} mũi.` : '';
    const txt = a.kind === 'balloon' ? 'Nổ bóng bay! +5 điểm.' : a.kind !== 'target' ? 'Trượt mất rồi.' : a.score === 10 ? 'Trúng hồng tâm! +10 điểm.' : a.score > 0 ? `+${a.score} điểm${a.moving ? ' ở bia chạy' : ''}.` : 'Trúng mép bia.';
    ui.toast(txt + left, a.score >= 9 || a.kind === 'balloon' ? 'good' : undefined);
    if (a.score >= 9 || a.kind === 'balloon') sfx('coin');
  };
}

// ---------- amusement park ----------
function goPark() {
  if (!stage) { ui.toast('Khu vui chơi chỉ có ở chế độ 3D', 'bad'); return; }
  if (stage.zone !== 'home') { travel('home', goPark); return; }
  if (G.isSleeping(state, now())) { ui.toast('Bé đang ngủ, chờ bé dậy rồi đi chơi nhé'); return; }
  if (stage.riding) return;
  if (fishing.on) fishing.stop();
  ui.close();
  if (stage.nearPark()) { ui.toast('Bé đang ở khu vui chơi rồi, chạm vào trò chơi để bé chơi'); return; }
  ui.toast('Bé đi tới khu vui chơi', 'good');
  stage.facePark();
  stage.goPark(() => ui.toast('Chạm vào ngựa gỗ, đu quay hoặc bạt nhún để bé chơi', 'good'), () => ui.toast('Bé chưa tới được khu vui chơi, thử lại nhé'));
}
// What to say when a tap gets the pet out of the water, the bumper car or the boat.
function leaveMsg() { return stage.aiming ? 'Bé cất cung, thôi bắn' : stage.driving ? 'Bé lái xe ra cổng rồi xuống' : stage.rowing ? 'Bé chèo vào bờ rồi xuống thuyền' : 'Bé bơi vào bờ rồi lên'; }
// Walk to a ride, get on, and when the ride ends show what the pet got.
// Which map each ride is on; the rest are in the garden. The bumper cars are in the big arena
// (the little floor in the garden takes the pet there).
const RIDE_ZONE = { board: 'snow', archery: 'archery', bumper: 'arena' };
function goRide(id) {
  if (!stage || stage.riding) return;
  // the snowboard is on the snow mountain, the bow at the archery range, the bumper cars in the arena
  const where = id === 'bench' ? stage.zone : RIDE_ZONE[id] || 'home';
  if (where !== stage.zone) { const c = G.canRide(state, id, now()); if (c.ok) travel(where, () => goRide(id)); else { ui.toast(c.msg, 'bad'); sfx('error'); } return; }
  const can = G.canRide(state, id, now());
  if (!can.ok) { ui.toast(can.msg, 'bad'); sfx('error'); return; }
  if (fishing.on) fishing.stop();
  stage.goRide(id, () => {
    const res = G.ride(state, id, now());
    if (!res.ok) { run(res); return; }
    sfx('play'); afterChange();
    stage.startRide(id, stats => {
      const extra = id === 'board' && stats ? ` Bé bay ${stats.jumps} lần${stats.spins ? `, xoay ${stats.spins} vòng` : ''}.`
        : id === 'bumper' && stats && stats.bumps != null ? ` Bé đụng ${stats.bumps} lần.`
        : id === 'archery' && stats ? ` Bé bắn ${stats.shots} mũi, được ${stats.score} điểm${stats.bulls ? `, ${stats.bulls} lần trúng hồng tâm` : ''}${stats.balloons ? `, nổ ${stats.balloons} quả bóng bay` : ''}.` : '';
      ui.toast(res.msg + extra, 'good'); handleEvents(res.events); afterChange();
    });
    if (id === 'archery') ui.toast('Bé cầm cung ở vạch bắn, có 10 mũi tên. Chạm vào bia hoặc bóng bay để bắn, hoặc dùng phím mũi tên để ngắm rồi phím cách để bắn. Chạm ra sau vạch để thôi', 'good');
    if (id === 'board') { const c = stage.liftColor; ui.toast(`Bé ${c != null ? `chờ ghế màu ${LIFT_COLORS[c].name} rồi ` : ''}ngồi cáp treo lên đỉnh dốc. Tới đỉnh bé đeo ván và bắt đầu trượt tuyết`, 'good'); }
    if (id === 'pool') ui.toast('Bé đang bơi tự do: chạm vào mặt nước hoặc dùng phím mũi tên để bé bơi, đứng yên thì bé nằm ngửa nổi, chạm ra ngoài hồ để bé lên bờ', 'good');
    if (id === 'boat') ui.toast('Bé chèo thuyền: chạm vào mặt ao hoặc dùng phím mũi tên để chèo, chạm lên bờ để bé cập bờ rồi xuống', 'good');
    if (id === 'bumper') ui.toast('Bé lái xe điện đụng: chạm vào sàn xe hoặc dùng phím mũi tên để lái, chạm ra ngoài sàn để bé xuống xe', 'good');
  }, () => ui.toast('Bé chưa tới được trò chơi đó, thử chạm lại nhé'));
}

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
  stage.setFarm(state.farm.plots.map((_, i) => G.plotState(state, i, now())));
  if (stage.zone === 'farm') { const t = now(); stage.syncGarden(i => G.fruitLeft(state, i, t), b => G.flowerLeft(state, b, t)); }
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
  'go-park': () => goPark(),
  'lift-pick': a => {
    if (!stage) return; const i = +a; stage.liftColor = i >= 0 ? i : null; ui.close(); sfx('click');
    ui.toast(i >= 0 ? `Bé ra trạm cáp treo chờ ghế màu ${LIFT_COLORS[i].name}` : 'Bé ra trạm cáp treo, ngồi ghế tới trước', 'good'); goRide('board');
  },
  'go-ride': a => { if (a === 'board') { sfx('click'); openLift(); return; } if (!stage) { ui.toast('Trò chơi chỉ có ở chế độ 3D', 'bad'); return; } if (G.isSleeping(state, now())) { ui.toast('Bé đang ngủ, chờ bé dậy rồi đi chơi nhé'); return; } ui.close(); sfx('click'); ui.toast(`Bé đi tới ${RIDE_INFO[a].name}`, 'good'); goRide(a); },
  'fish-pull': () => fishing.pull(),
  'fish-stop': () => fishing.stop(),
  zoom: a => { if (stage) { stage.zoom(a === 'in' ? 0.75 : 1.33); sfx('click'); } },
  overview: () => { if (!stage) return; const on = stage.toggleOverview(); ui.toast(on ? 'Đang xem toàn cảnh, bấm lại để về gần bé' : 'Về gần bé'); sfx('click'); syncCamBtn(); },
  turn: a => { if (stage) { stage.turn(a === 'l' ? Math.PI / 4 : -Math.PI / 4); sfx('click'); } },
  open: a => { if (a === 'farm' && stage) { sfx('click'); ui.close(); goFarm(); return; } ui.open(a); sfx('click'); },
  'close-picker': () => ui.hidePicker(),
  dev: a => { const msg = devRun(state, a, now()); G.tick(state, now()); afterChange(); labels.refresh(state, now()); ui.toast(msg, 'good'); sfx('coin'); ui.renderModal(true); }, // TEST:
  close: () => ui.close(),
  'go-snow': () => { if (!stage) { ui.toast('Núi tuyết chỉ có ở chế độ 3D', 'bad'); return; } ui.close(); sfx('click'); travel(stage.zone === 'snow' ? 'home' : 'snow'); },
  'go-zone': a => { if (!stage) { ui.toast('Khu này chỉ có ở chế độ 3D', 'bad'); return; } ui.close(); sfx('click'); if (stage.zone === a) { ui.toast('Bé đang ở đây rồi'); return; } travel(a); },
  home: () => { if (!stage) return; if (stage.zone !== 'home') { sfx('click'); travel('home'); return; } if (stage.steering) { const drv = stage.driving; stage.walkHome(); ui.toast(drv ? 'Bé xuống xe rồi về nhà' : stage.rowing ? 'Bé chèo vào bờ rồi về nhà' : 'Bé lên bờ rồi về nhà', 'good'); sfx('click'); return; } if (stage.riding) { ui.toast('Bé đang chơi, chờ chút nhé'); return; } if (stage.isHome()) { ui.toast('Bé đang ở nhà rồi'); return; } stage.walkHome(); ui.toast('Bé đang đi về nhà', 'good'); sfx('click'); },
  tab: a => { const [m, t] = a.split(':'); ui.tab[m] = t; ui.renderModal(true); sfx('click'); },
  action: a => {
    if (stage && stage.riding) { ui.toast('Bé đang chơi, chờ chút nhé'); return; }
    if (a === 'feed') {
      const kinds = Object.keys(FOODS).filter(k => state.food[k] > 0);
      if (kinds.length > 1) { if (ui.pickerOpen()) ui.hidePicker(); else ui.showPicker(); return; }
      const r = run(G.act(state, 'feed', now(), kinds[0]));
      if (!kinds.length && r && !r.ok) ui.open('shop:food');
      return;
    }
    ui.hidePicker();
    const r = run(G.act(state, a, now()));
    if (a === 'bath' && r && !r.ok && !state.items.soap) ui.open('shop:items');
  },
  feed: a => { ui.hidePicker(); run(G.act(state, 'feed', now(), a)); },
  'select-pet': a => { if (a === state.active) return; run(G.setActive(state, a, now())); },
  'buy-pet': a => { const r = run(G.buyPet(state, a, now())); if (r.ok) { G.setActive(state, a, now()); afterChange(); ui.close(); } },
  buy: a => { const [k, id, q] = a.split(':'); run(G.buy(state, k, id, +q, now())); },
  exchange: () => run(G.exchange(state, now())),
  potion: () => { const r = run(G.usePotion(state, now())); if (!r.ok && !state.items.potion) ui.open('shop:items'); },
  plant: a => {
    const [i, k] = a.split(':'), res = run(G.plant(state, +i, k, now()));
    if (res && res.ok) { if (stage) stage.plantFx(+i); syncStage(); if (ui.pickerOpen() && ui.$('picker').dataset.plot === i) ui.hidePicker(); labels.refresh(state, now()); }
  },
  harvest: a => run(G.harvest(state, +a, now())),
  'open-plot': a => {
    const res = run(G.openPlot(state, now()));
    if (res && res.ok) { syncStage(); labels.refresh(state, now()); if (a !== '' && ui.pickerOpen()) ui.showPlotSheet(+a); }
  },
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
  if (fishing.on && !el.dataset.act.startsWith('fish-') && !['turn', 'zoom', 'overview'].includes(el.dataset.act)) fishing.stop();
  if (f) f(el.dataset.arg || '');
});

// One-time tips when the pet first reaches the farm or the pond.
function hints() {
  if (!stage || ui.modal) return;
  const set = state.settings;
  if (!set.farmHint && stage.nearFarm()) { set.farmHint = true; ui.toast('Chạm vào ô đất để bé thu hoạch hoặc gieo hạt', 'good'); persist(); }
  else if (!set.pondHint && stage.nearPond()) { set.pondHint = true; ui.toast('Chạm vào mặt ao để bé ra bến gỗ câu cá', 'good'); persist(); }
  else if (!set.southHint && stage.nearSouth()) { set.southHint = true; ui.toast('Chạm vào tàu lượn, tháp trượt nước hoặc hồ bơi để bé chơi', 'good'); persist(); }
  else if (!set.parkHint && stage.nearPark()) { set.parkHint = true; ui.toast('Chạm vào ngựa gỗ, đu quay hoặc bạt nhún để bé chơi', 'good'); persist(); }
}

// ---------- loop ----------
const head = new THREE.Vector3();
let last = performance.now(), slow = 0;
function frame(t) {
  requestAnimationFrame(frame);
  if (document.hidden) { last = t; return; }
  const dt = Math.min(0.05, (t - last) / 1000); last = t;
  slow += dt;
  if (slow > 0.5) { slow = 0; G.tick(state, now()); syncStage(); ui.refresh(); hints(); labels.refresh(state, now()); gardenTags.refresh(); music.setSleepy(G.isSleeping(state, now())); }
  if (!stage) return;
  fishing.update(dt);
  minimap.draw(dt);
  labels.place(stage, !!ui.modal);
  gateTags.place(stage, !!ui.modal);
  liftTag.place(stage, !!ui.modal);
  gardenTags.place(stage, !!ui.modal);
  { const gz = stage.gateAt(); if (gz && !gateLock && !travelling) { gateLock = true; travel(gz); } else if (!gz) gateLock = false; }
  if (stage.overview !== camWasOverview) { camWasOverview = stage.overview; syncCamBtn(); }
  stage.update(dt);
  stage.render();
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
if (state.newPetGift) { delete state.newPetGift; persist(); setTimeout(() => ui.toast('Bé Hamster Má Phính đã về nhà, bé có tay chân cử động được!', 'good'), 1800); }
if (stage && !state.settings.walkHint) setTimeout(() => {
  ui.toast(window.matchMedia && matchMedia('(pointer: coarse)').matches ? 'Chạm mặt đất để bé đi, kéo ngang để xoay góc nhìn' : 'Bấm mặt đất hoặc dùng phím mũi tên để bé đi, kéo chuột hoặc phím Q, E để xoay', 'good');
  state.settings.walkHint = true; persist();
}, 2500);

// A newer save in the player's Claude storage wins over this browser's copy.
cloud.load().then(c => {
  if (!c || !c.lastTick || c.lastTick <= state.lastTick) { cloud.save(state); return; }
  state = G.migrate(c, now()); G.tick(state, now()); setSound(state.settings.sound); music.set(state.settings.music, state.settings.musicVol);
  afterChange(); ui.toast('Đã tải tiến trình đã lưu', 'good');
});
