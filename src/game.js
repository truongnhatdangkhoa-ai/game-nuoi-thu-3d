// Pure game logic: no DOM, no three.js. Every function takes the state and a time in ms.
import { FOODS, ITEMS, CROPS, PLOT_PRICES, PLOT_COUNT, PET_PRICES, EXCHANGE, QUESTS, LOGIN_REWARDS, WELCOME_GIFT, OPPONENTS, EVOLVE, BREED, FISHING, CATCHES, RIDE_INFO, ORCHARD, GARDEN, FLOWERS, WATER } from './data.js';
import { PETS } from './pets.js';

export const SAVE_VERSION = 1;
export const PET_IDS = PETS.map(p => p.id);
export const petInfo = id => PETS.find(p => p.id === id);

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const dayKey = now => {
  const d = new Date(now + 7 * 3600 * 1000); // Vietnam time, so the day turns over at local midnight
  return d.toISOString().slice(0, 10);
};

export function newPet() {
  return { level: 1, xp: 0, stage: 1, hunger: 80, happy: 80, clean: 80, energy: 90, affection: 500, power: 10 };
}

export function newState(now) {
  return {
    v: SAVE_VERSION,
    player: { name: 'Người chơi', level: 1, xp: 0, gold: 300, gems: 5, energy: 120, energyMax: 120 },
    pets: { spirit: newPet() },
    active: 'spirit',
    food: { kibble: 4, carrot: 0, radish: 0, cabbage: 0, tomato: 0, berry: 0, corn: 0, watermelon: 0, pumpkin: 0, cake: 0, fish: 0, goldfish: 0, apple: 0, orange: 0, peach: 0, mango: 0, pear: 0, banana: 0 },
    items: { soap: 2, potion: 0 },
    farm: { open: 2, plots: Array(PLOT_COUNT).fill(null) },
    garden: { trees: {}, beds: {} },
    quests: { day: dayKey(now), progress: {}, claimed: {} },
    login: { lastDay: '', streak: 0 },
    mail: { welcome: false },
    gifts: { hamster: true },
    egg: null,
    sleepUntil: 0,
    stats: { wins: 0, battles: 0 },
    ski: { best: 0, bestTime: 0, runs: 0 },
    settings: { sound: true, music: true, musicVol: 0.65, quality: 'auto', hero: 'girl' },
    lastTick: now,
    created: now,
  };
}

// Fill in anything a saved game is missing (older saves, hand edits).
export function migrate(saved, now) {
  const base = newState(now);
  if (!saved || typeof saved !== 'object') return base;
  const s = Object.assign({}, base, saved);
  for (const k of ['player', 'food', 'items', 'farm', 'garden', 'quests', 'login', 'mail', 'stats', 'ski', 'settings']) s[k] = Object.assign({}, base[k], saved[k] || {});
  s.pets = {};
  for (const [id, p] of Object.entries(saved.pets || base.pets)) if (PET_IDS.includes(id)) s.pets[id] = Object.assign(newPet(), p);
  if (!Object.keys(s.pets).length) s.pets.spirit = newPet();
  // A one-time gift for saves from before the hamster: the player's own Meshy model joins the family.
  if (saved.pets && !(saved.gifts || {}).hamster && !s.pets.hamster) { s.pets.hamster = newPet(); s.active = 'hamster'; s.newPetGift = 'hamster'; }
  s.gifts = Object.assign({}, saved.gifts, { hamster: true });
  if (!s.pets[s.active]) s.active = Object.keys(s.pets)[0];
  // older saves had six beds: keep what grows there and add the new ones
  if (!Array.isArray(s.farm.plots)) s.farm.plots = base.farm.plots;
  else s.farm.plots = Array.from({ length: PLOT_COUNT }, (_, i) => s.farm.plots[i] || null);
  s.farm.open = Math.max(0, Math.min(PLOT_COUNT, s.farm.open | 0));
  s.v = SAVE_VERSION;
  return s;
}

export const petXpNeed = lv => 60 + lv * 40;
export const playerXpNeed = lv => 100 + lv * 60;
export const activePet = s => s.pets[s.active];

export function canAfford(s, price) {
  if (!price) return true;
  return (s.player.gold >= (price.gold || 0)) && (s.player.gems >= (price.gems || 0));
}
function spend(s, price) {
  s.player.gold -= price.gold || 0;
  s.player.gems -= price.gems || 0;
}
export function give(s, r) {
  if (!r) return;
  if (r.gold) s.player.gold += r.gold;
  if (r.gems) s.player.gems += r.gems;
  for (const [k, n] of Object.entries(r.food || {})) s.food[k] = (s.food[k] || 0) + n;
  for (const [k, n] of Object.entries(r.items || {})) s.items[k] = (s.items[k] || 0) + n;
}
export const priceText = p => [p.gold ? `${fmt(p.gold)} vàng` : '', p.gems ? `${fmt(p.gems)} đá quý` : ''].filter(Boolean).join(' + ');
export const rewardText = r => {
  const parts = [];
  if (r.gold) parts.push(`${fmt(r.gold)} vàng`);
  if (r.gems) parts.push(`${fmt(r.gems)} đá quý`);
  for (const [k, n] of Object.entries(r.food || {})) parts.push(`${n} ${FOODS[k].name}`);
  for (const [k, n] of Object.entries(r.items || {})) parts.push(`${n} ${ITEMS[k].name}`);
  return parts.join(', ');
};
export const fmt = n => Math.floor(n).toLocaleString('en-US');

function addPetXp(s, id, n, ev) {
  const p = s.pets[id];
  p.xp += n;
  while (p.xp >= petXpNeed(p.level)) {
    p.xp -= petXpNeed(p.level);
    p.level++;
    p.power += 3;
    ev.push({ type: 'petLevel', pet: id, level: p.level });
  }
}
function addPlayerXp(s, n, ev) {
  const pl = s.player;
  pl.xp += n;
  while (pl.xp >= playerXpNeed(pl.level)) {
    pl.xp -= playerXpNeed(pl.level);
    pl.level++;
    pl.energyMax = 120 + Math.floor(pl.level / 5) * 10;
    pl.energy = pl.energyMax;
    pl.gems += 3;
    ev.push({ type: 'playerLevel', level: pl.level });
  }
}
function quest(s, id, n = 1) { s.quests.progress[id] = (s.quests.progress[id] || 0) + n; }

// Advance time: needs drop, energy refills, a new day resets quests.
export function tick(s, now) {
  const dt = clamp((now - s.lastTick) / 1000, 0, 7 * 86400);
  s.lastTick = now;
  if (s.quests.day !== dayKey(now)) s.quests = { day: dayKey(now), progress: {}, claimed: {} };
  if (dt <= 0) return;
  const pl = s.player;
  pl.energy = Math.min(pl.energyMax, pl.energy + dt / 60);
  const p = activePet(s);
  const offline = dt > 300;
  const floor = offline ? 15 : 0;
  const sleepSec = Math.max(0, Math.min(dt, (s.sleepUntil - (now - dt * 1000)) / 1000));
  p.hunger = Math.max(Math.min(p.hunger, floor), p.hunger - dt / 100);
  p.happy = Math.max(Math.min(p.happy, floor), p.happy - dt / 150);
  p.clean = Math.max(Math.min(p.clean, floor), p.clean - dt / 220);
  p.energy = clamp(p.energy + (dt - sleepSec) / 90 + sleepSec * 1.2, 0, 100);
  const low = Math.min(p.hunger, p.happy, p.clean);
  if (low < 20) p.affection = Math.max(0, p.affection - dt / 30);
  else if (low > 60) p.affection = Math.min(1000, p.affection + dt / 120);
  // other pets rest in the stable: they slowly fill back up
  for (const [id, q] of Object.entries(s.pets)) if (id !== s.active) {
    q.hunger = Math.min(100, q.hunger + dt / 300); q.happy = Math.min(100, q.happy + dt / 300);
    q.clean = Math.min(100, q.clean + dt / 300); q.energy = Math.min(100, q.energy + dt / 60);
  }
}

const fail = msg => ({ ok: false, msg });
export const isSleeping = (s, now) => s.sleepUntil > now;

// Care actions on the active pet. Returns { ok, msg, fx, events }.
export function act(s, kind, now, arg) {
  tick(s, now);
  const p = activePet(s), pl = s.player, ev = [];
  if (isSleeping(s, now) && kind !== 'rest') return fail(`Bé đang ngủ, còn ${Math.ceil((s.sleepUntil - now) / 1000)} giây nữa sẽ dậy`);
  if (kind === 'feed') {
    const id = arg || Object.keys(FOODS).find(k => s.food[k] > 0);
    if (!id || !s.food[id]) return fail('Hết thức ăn rồi. Mua ở Cửa hàng hoặc trồng ở Trang trại nhé');
    if (p.hunger >= 98) return fail('Bé no căng bụng rồi');
    const f = FOODS[id];
    s.food[id]--;
    if (p.hunger < 30) p.affection += 10;
    p.hunger = Math.min(100, p.hunger + f.hunger);
    p.happy = Math.min(100, p.happy + f.happy);
    p.affection = Math.min(1000, p.affection + 6);
    addPetXp(s, s.active, 6, ev); addPlayerXp(s, 4, ev); quest(s, 'feed');
    return { ok: true, msg: `Bé ăn ${f.name} ngon lành`, fx: 'eat', food: id, events: ev };
  }
  if (kind === 'play') {
    if (pl.energy < 8) return fail('Bạn cần 8 năng lượng để chơi');
    if (p.energy < 10) return fail('Bé mệt rồi, cho bé nghỉ ngơi nhé');
    if (p.hunger < 10) return fail('Bé đói quá, cho bé ăn trước nhé');
    pl.energy -= 8;
    p.happy = Math.min(100, p.happy + 22); p.energy -= 10; p.hunger = Math.max(0, p.hunger - 6); p.clean = Math.max(0, p.clean - 6);
    p.affection = Math.min(1000, p.affection + 8);
    pl.gold += 5;
    addPetXp(s, s.active, 10, ev); addPlayerXp(s, 6, ev); quest(s, 'play');
    return { ok: true, msg: 'Bé chơi bóng rất vui (+5 vàng)', fx: 'play', events: ev };
  }
  if (kind === 'bath') {
    if (!s.items.soap) return fail('Hết xà phòng rồi. Mua ở Cửa hàng nhé');
    if (pl.energy < 4) return fail('Bạn cần 4 năng lượng để tắm cho bé');
    if (p.clean >= 98) return fail('Bé đang sạch thơm rồi');
    s.items.soap--; pl.energy -= 4;
    p.clean = Math.min(100, p.clean + 50); p.happy = Math.min(100, p.happy + 4);
    p.affection = Math.min(1000, p.affection + 6);
    addPetXp(s, s.active, 6, ev); addPlayerXp(s, 4, ev); quest(s, 'bath');
    return { ok: true, msg: 'Bé sạch thơm tho', fx: 'bath', events: ev };
  }
  if (kind === 'train') {
    if (pl.energy < 12) return fail('Bạn cần 12 năng lượng để huấn luyện');
    if (p.energy < 20) return fail('Bé cần ít nhất 20 năng lượng để tập');
    if (p.hunger < 20) return fail('Bé đói quá, cho bé ăn trước nhé');
    pl.energy -= 12;
    p.power += 2 + p.stage; p.energy -= 20; p.hunger = Math.max(0, p.hunger - 10); p.clean = Math.max(0, p.clean - 8);
    pl.gold += 10;
    addPetXp(s, s.active, 16, ev); addPlayerXp(s, 8, ev); quest(s, 'train');
    return { ok: true, msg: `Bé mạnh hơn: sức mạnh ${p.power} (+10 vàng)`, fx: 'train', events: ev };
  }
  if (kind === 'rest') {
    if (isSleeping(s, now)) return fail(`Bé đang ngủ, còn ${Math.ceil((s.sleepUntil - now) / 1000)} giây`);
    if (p.energy >= 95) return fail('Bé đang tràn năng lượng, chưa buồn ngủ');
    s.sleepUntil = now + 30000;
    addPetXp(s, s.active, 2, ev);
    return { ok: true, msg: 'Bé ngủ một giấc 30 giây', fx: 'sleep', events: ev };
  }
  if (kind === 'pat') {
    p.affection = Math.min(1000, p.affection + 2); p.happy = Math.min(100, p.happy + 1);
    return { ok: true, fx: 'pat', events: ev };
  }
  return fail('Không rõ hành động');
}

export function setActive(s, id, now) {
  tick(s, now);
  if (!s.pets[id]) return fail('Bạn chưa có thú này');
  if (isSleeping(s, now)) s.sleepUntil = 0;
  s.active = id;
  return { ok: true, msg: `Đã chọn ${petInfo(id).name}` };
}

export function buyPet(s, id, now) {
  tick(s, now);
  if (s.pets[id]) return fail('Bạn đã có thú này');
  const price = PET_PRICES[id];
  if (!price || !canAfford(s, price)) return fail(`Cần ${priceText(price)}`);
  spend(s, price); s.pets[id] = newPet();
  return { ok: true, msg: `Chào mừng ${petInfo(id).name} về nhà!`, fx: 'hatch' };
}

export function buy(s, kind, id, qty, now) {
  tick(s, now);
  const def = kind === 'food' ? FOODS[id] : ITEMS[id];
  if (!def || !def.price) return fail('Món này không bán');
  const price = { gold: (def.price.gold || 0) * qty, gems: (def.price.gems || 0) * qty };
  if (!canAfford(s, price)) return fail(`Cần ${priceText(price)}`);
  spend(s, price);
  (kind === 'food' ? s.food : s.items)[id] = ((kind === 'food' ? s.food : s.items)[id] || 0) + qty;
  return { ok: true, msg: `Đã mua ${qty} ${def.name}` };
}

export function exchange(s, now) {
  tick(s, now);
  if (s.player.gold < EXCHANGE.gold) return fail(`Cần ${fmt(EXCHANGE.gold)} vàng`);
  s.player.gold -= EXCHANGE.gold; s.player.gems += EXCHANGE.gems;
  return { ok: true, msg: `Đổi được ${EXCHANGE.gems} đá quý` };
}

export function usePotion(s, now) {
  tick(s, now);
  if (!s.items.potion) return fail('Bạn chưa có Nước tăng lực. Mua ở Cửa hàng nhé');
  if (s.player.energy >= s.player.energyMax) return fail('Năng lượng đang đầy');
  s.items.potion--; s.player.energy = Math.min(s.player.energyMax, s.player.energy + 60);
  return { ok: true, msg: '+60 năng lượng' };
}

// ---------- farm ----------
export function plotState(s, i, now) {
  if (i >= s.farm.open) return { status: 'locked', price: PLOT_PRICES[i] };
  const pl = s.farm.plots[i];
  if (!pl) return { status: 'empty' };
  const c = CROPS[pl.crop]; if (!c) return { status: 'empty' };
  const left = Math.max(0, pl.at + c.time * 1000 - now);
  return { status: left > 0 ? 'growing' : 'ready', crop: pl.crop, left, progress: 1 - left / (c.time * 1000), watered: !!pl.w };
}
// Water a growing plot (once per sowing): it grows faster.
export function waterPlot(s, i, now) {
  tick(s, now);
  const st = plotState(s, i, now);
  if (st.status !== 'growing') return fail(st.status === 'ready' ? 'Cây đã chín, thu hoạch thôi' : 'Ô đất này chưa có cây');
  if (st.watered) return fail('Ô đất này đã tưới rồi');
  const pl = s.farm.plots[i]; pl.at -= Math.round(st.left * WATER.cut); pl.w = 1;
  const ev = []; addPlayerXp(s, WATER.xp, ev);
  return { ok: true, msg: `Đã tưới nước, ${CROPS[pl.crop].name.toLowerCase()} lớn nhanh hơn`, events: ev };
}
// What the farm island shows: each plot's state and how much fruit each orchard tree has.
export function farmView(s, now) {
  return { open: s.farm.open, plots: s.farm.plots.map((_, i) => plotState(s, i, now)), fruit: Array.from({ length: ORCHARD.rows.length * ORCHARD.perRow }, (_, i) => fruitLeft(s, i, now)) };
}
export function plant(s, i, crop, now) {
  tick(s, now);
  if (plotState(s, i, now).status !== 'empty') return fail('Ô đất này chưa trống');
  const c = CROPS[crop];
  if (!canAfford(s, c.seed)) return fail(`Cần ${priceText(c.seed)} để mua hạt`);
  spend(s, c.seed); s.farm.plots[i] = { crop, at: now };
  return { ok: true, msg: `Đã gieo ${c.name}` };
}
export function harvest(s, i, now) {
  tick(s, now);
  const st = plotState(s, i, now), ev = [];
  if (st.status !== 'ready') return fail('Chưa đến lúc thu hoạch');
  const c = CROPS[st.crop];
  s.food[c.food] = (s.food[c.food] || 0) + c.yield;
  s.farm.plots[i] = null;
  addPlayerXp(s, 6, ev); quest(s, 'harvest');
  return { ok: true, msg: `Thu được ${c.yield} ${c.name}`, events: ev };
}
export function openPlot(s, now) {
  tick(s, now);
  const i = s.farm.open;
  if (i >= PLOT_COUNT) return fail('Đã mở hết ô đất');
  const price = PLOT_PRICES[i];
  if (!canAfford(s, price)) return fail(`Cần ${priceText(price)}`);
  spend(s, price); s.farm.open++;
  return { ok: true, msg: 'Đã mở thêm một ô đất' };
}

// ---------- amusement park ----------
// Can the pet go on this ride now? Returns fail(...) or { ok: true }.
export function canRide(s, id, now) {
  tick(s, now);
  const r = RIDE_INFO[id]; if (!r) return fail('Không có trò này');
  if (isSleeping(s, now)) return fail('Bé đang ngủ, chờ bé dậy rồi đi chơi nhé');
  if (s.player.energy < r.energy) return fail(`Cần ${r.energy} năng lượng để chơi ${r.name}`);
  if (activePet(s).energy < r.tired + 2) return fail('Bé mệt rồi, cho bé nghỉ ngơi nhé');
  return { ok: true };
}
// The pet gets on the ride: spends energy, gets happier, earns xp.
export function ride(s, id, now) {
  const c = canRide(s, id, now); if (!c.ok) return c;
  const r = RIDE_INFO[id], p = activePet(s), ev = [];
  s.player.energy -= r.energy;
  p.energy = clamp(p.energy - r.tired, 0, 100); p.happy = Math.min(100, p.happy + r.happy); p.affection = Math.min(1000, p.affection + 3);
  if (r.clean) p.clean = Math.min(100, p.clean + r.clean);
  addPetXp(s, s.active, r.xp, ev); addPlayerXp(s, Math.ceil(r.xp / 2), ev); quest(s, 'park');
  return { ok: true, msg: r.msg || `Bé chơi ${r.name} vui quá! (+${r.happy} vui vẻ)`, events: ev };
}

// ---------- orchard and flower garden ----------
// A tree or bed remembers how many were picked (n) and when the regrowing started (t, ms).
function grown(rec, max, regrow, now) {
  if (!rec || !rec.n) return { n: 0, t: now };
  const back = Math.floor((now - rec.t) / (regrow * 1000)), n = Math.max(0, rec.n - back);
  return { n, t: n ? rec.t + back * regrow * 1000 : now };
}
export const fruitKind = i => ORCHARD.rows[Math.floor(i / ORCHARD.perRow)] || null;
export const fruitLeft = (s, i, now) => ORCHARD.max - grown(s.garden.trees[i], ORCHARD.max, ORCHARD.regrow, now).n;
export const flowerLeft = (s, b, now) => GARDEN.max - grown(s.garden.beds[b], GARDEN.max, GARDEN.regrow, now).n;
// Seconds until the next fruit or flower grows back (0 when full).
export function regrowIn(rec, regrow, now) { const g = grown(rec, 0, regrow, now); return g.n ? Math.ceil((g.t + regrow * 1000 - now) / 1000) : 0; }
function take(map, key, regrow, now) { const g = grown(map[key], 0, regrow, now); map[key] = { n: g.n + 1, t: g.n ? g.t : now }; }
export function pickFruit(s, i, now) {
  tick(s, now);
  const kind = fruitKind(i); if (!kind) return fail('Không có cây này');
  if (isSleeping(s, now)) return fail('Bé đang ngủ, chờ bé dậy rồi đi hái nhé');
  if (fruitLeft(s, i, now) <= 0) return fail(`Cây ${FOODS[kind].name.toLowerCase()} này hết trái rồi, chờ ${regrowIn(s.garden.trees[i], ORCHARD.regrow, now)} giây trái mới chín nhé`);
  if (s.player.energy < ORCHARD.energy) return fail(`Cần ${ORCHARD.energy} năng lượng để hái trái`);
  s.player.energy -= ORCHARD.energy;
  take(s.garden.trees, i, ORCHARD.regrow, now);
  s.food[kind] = (s.food[kind] || 0) + 1;
  const ev = [], p = activePet(s); p.happy = Math.min(100, p.happy + 2);
  addPlayerXp(s, ORCHARD.xp, ev); addPetXp(s, s.active, 1, ev); quest(s, 'harvest');
  return { ok: true, kind, msg: `Bé hái được 1 quả ${FOODS[kind].name.toLowerCase()}! (đã cất vào túi đồ ăn)`, events: ev };
}
export function pickFlower(s, b, now) {
  tick(s, now);
  const kind = GARDEN.beds[b]; if (!kind) return fail('Không có luống hoa này');
  if (isSleeping(s, now)) return fail('Bé đang ngủ, chờ bé dậy rồi đi hái hoa nhé');
  if (flowerLeft(s, b, now) <= 0) return fail(`Luống ${FLOWERS[kind].name.toLowerCase()} đang chờ nở lại, khoảng ${regrowIn(s.garden.beds[b], GARDEN.regrow, now)} giây nữa`);
  if (s.player.energy < GARDEN.energy) return fail(`Cần ${GARDEN.energy} năng lượng để hái hoa`);
  s.player.energy -= GARDEN.energy;
  take(s.garden.beds, b, GARDEN.regrow, now);
  const ev = [], p = activePet(s); p.happy = Math.min(100, p.happy + GARDEN.happy); p.affection = Math.min(1000, p.affection + 4);
  addPlayerXp(s, GARDEN.xp, ev);
  return { ok: true, kind, msg: `Bé hái một bông ${FLOWERS[kind].name.toLowerCase()}, ngửi thơm quá! (+${GARDEN.happy} vui vẻ)`, events: ev };
}

// ---------- fishing ----------
// Casting the line costs energy. grade: -1 missed, 0 ok, 1 good, 2 perfect.
export function castLine(s, now) {
  tick(s, now);
  if (isSleeping(s, now)) return fail('Bé đang ngủ, chờ bé dậy rồi đi câu nhé');
  if (s.player.energy < FISHING.energy) return fail(`Cần ${FISHING.energy} năng lượng để thả câu`);
  s.player.energy -= FISHING.energy;
  return { ok: true };
}
export function landFish(s, grade, now, rand = Math.random) {
  tick(s, now);
  if (grade < 0) return { ok: true, catch: null, msg: 'Cá thoát mất rồi, thử lại nhé' };
  const g = clamp(Math.round(grade), 0, 2), total = CATCHES.reduce((a, c) => a + c.w[g], 0);
  let r = rand() * total, c = CATCHES[0];
  for (const x of CATCHES) { if (r < x.w[g]) { c = x; break; } r -= x.w[g]; }
  give(s, c.reward);
  const ev = [];
  addPlayerXp(s, FISHING.xp, ev); addPetXp(s, s.active, 3, ev); quest(s, 'fish');
  const p = activePet(s); p.happy = Math.min(100, p.happy + 4);
  return { ok: true, catch: c.id, msg: `Câu được ${c.name}! Nhận ${rewardText(c.reward)}`, events: ev };
}

// ---------- the ski mode ----------
// a finished run (skicourse.js result): a little gold for it, the best score kept
export const SKI_GOLD = total => Math.max(3, Math.min(60, Math.round(total / 150)));
export function skiDone(s, r, now) {
  tick(s, now);
  const sk = s.ski || (s.ski = { best: 0, bestTime: 0, runs: 0 }), total = Math.max(0, Math.round(+r.total || 0));
  const best = total > sk.best; sk.runs++;
  if (best) { sk.best = total; sk.bestTime = Math.round((+r.time || 0) * 10) / 10; }
  const gold = SKI_GOLD(total); give(s, { gold });
  const ev = []; addPlayerXp(s, 12, ev);
  return { ok: true, best, record: sk.best, gold, msg: `${best ? 'Kỷ lục trượt tuyết mới! ' : ''}Nhận ${rewardText({ gold })}`, events: ev };
}

// ---------- quests, login, mail ----------
export function questList(s) {
  return QUESTS.map(q => ({ ...q, have: Math.min(q.goal, s.quests.progress[q.id] || 0), claimed: !!s.quests.claimed[q.id] }));
}
export function claimQuest(s, id, now) {
  tick(s, now);
  const q = questList(s).find(x => x.id === id);
  if (!q || q.claimed || q.have < q.goal) return fail('Nhiệm vụ chưa xong');
  s.quests.claimed[id] = true; give(s, q.reward);
  return { ok: true, msg: `Nhận ${rewardText(q.reward)}` };
}
export function loginState(s, now) {
  const today = dayKey(now);
  const yesterday = dayKey(now - 86400000);
  const canClaim = s.login.lastDay !== today;
  const streak = canClaim ? (s.login.lastDay === yesterday ? s.login.streak : 0) : s.login.streak - 1;
  return { canClaim, index: ((streak % 7) + 7) % 7 };
}
export function claimLogin(s, now) {
  tick(s, now);
  const st = loginState(s, now);
  if (!st.canClaim) return fail('Hôm nay bạn nhận quà rồi, mai quay lại nhé');
  const r = LOGIN_REWARDS[st.index];
  s.login.streak = (s.login.lastDay === dayKey(now - 86400000) ? s.login.streak : 0) + 1;
  s.login.lastDay = dayKey(now);
  give(s, r);
  return { ok: true, msg: `Quà ngày ${st.index + 1}: ${rewardText(r)}` };
}
export function claimWelcome(s, now) {
  tick(s, now);
  if (s.mail.welcome) return fail('Bạn nhận quà này rồi');
  s.mail.welcome = true; give(s, WELCOME_GIFT);
  return { ok: true, msg: `Nhận ${rewardText(WELCOME_GIFT)}` };
}

// ---------- evolve, breed, battle ----------
export function evolveInfo(s) {
  const p = activePet(s);
  if (p.stage >= 3) return { max: true };
  const e = EVOLVE[p.stage];
  return { max: false, need: e.level, price: e.price, ready: p.level >= e.level && canAfford(s, e.price), levelOk: p.level >= e.level };
}
export function evolve(s, now) {
  tick(s, now);
  const p = activePet(s), info = evolveInfo(s);
  if (info.max) return fail('Bé đã tiến hóa tối đa');
  if (!info.levelOk) return fail(`Bé cần đạt cấp ${info.need}`);
  if (!canAfford(s, info.price)) return fail(`Cần ${priceText(info.price)}`);
  spend(s, info.price);
  p.stage++; p.power += 20; p.affection = Math.min(1000, p.affection + 50);
  return { ok: true, msg: `${petInfo(s.active).name} tiến hóa lên bậc ${p.stage}!`, fx: 'evolve' };
}

export function breedPartners(s) {
  return Object.entries(s.pets).filter(([id, p]) => id !== s.active && p.level >= BREED.level).map(([id]) => id);
}
export function breed(s, partner, now, rand = Math.random) {
  tick(s, now);
  if (s.egg) return fail('Đang có một quả trứng chờ nở');
  if (activePet(s).level < BREED.level) return fail(`Thú đang chọn cần đạt cấp ${BREED.level}`);
  if (!breedPartners(s).includes(partner)) return fail(`Bạn cần thêm một thú khác đạt cấp ${BREED.level}`);
  if (!canAfford(s, BREED.price)) return fail(`Cần ${priceText(BREED.price)}`);
  spend(s, BREED.price);
  const missing = PET_IDS.filter(id => !s.pets[id]);
  const pet = missing.length ? missing[Math.floor(rand() * missing.length)] : null;
  s.egg = { pet, readyAt: now + BREED.hatchTime * 1000 };
  return { ok: true, msg: 'Có một quả trứng mới! Chờ 3 phút để nở', fx: 'egg' };
}
export function hatch(s, now) {
  tick(s, now);
  if (!s.egg) return fail('Chưa có trứng');
  if (s.egg.readyAt > now) return fail(`Trứng còn ${Math.ceil((s.egg.readyAt - now) / 1000)} giây nữa mới nở`);
  const id = s.egg.pet; s.egg = null;
  if (id && !s.pets[id]) { s.pets[id] = newPet(); return { ok: true, msg: `Trứng nở ra ${petInfo(id).name}!`, fx: 'hatch', pet: id }; }
  s.player.gems += 30;
  return { ok: true, msg: 'Trứng nở ra 30 đá quý vì bạn đã có đủ thú', fx: 'hatch' };
}

export function petPower(p) { return Math.round(p.power + p.level * 6 + (p.stage - 1) * 25 + p.affection / 50); }
export function battle(s, oppId, now, rand = Math.random) {
  tick(s, now);
  const opp = OPPONENTS.find(o => o.id === oppId), p = activePet(s), pl = s.player, ev = [];
  if (!opp) return fail('Không có đối thủ này');
  if (isSleeping(s, now)) return fail('Bé đang ngủ');
  if (pl.energy < 15) return fail('Bạn cần 15 năng lượng để thi đấu');
  if (p.energy < 15) return fail('Bé cần ít nhất 15 năng lượng');
  if (p.hunger < 15) return fail('Bé đói quá, cho bé ăn trước nhé');
  pl.energy -= 15; p.energy -= 15; p.hunger = Math.max(0, p.hunger - 8);
  const mine = petPower(p), theirs = Math.max(5, Math.round(mine * opp.mult * (0.92 + rand() * 0.16)));
  let hpA = 100, hpB = 100; const rounds = [];
  const dmg = (a, b) => Math.round(14 * Math.pow(a / b, 0.85) * (0.75 + rand() * 0.5));
  for (let i = 0; i < 40 && hpA > 0 && hpB > 0; i++) {
    const d1 = dmg(mine, theirs); hpB = Math.max(0, hpB - d1); rounds.push({ who: 'me', dmg: d1, hpA, hpB });
    if (hpB <= 0) break;
    const d2 = dmg(theirs, mine); hpA = Math.max(0, hpA - d2); rounds.push({ who: 'opp', dmg: d2, hpA, hpB });
  }
  const win = hpB <= 0;
  s.stats.battles++;
  let reward;
  if (win) {
    s.stats.wins++; reward = opp.reward; give(s, reward);
    addPetXp(s, s.active, opp.xp, ev); addPlayerXp(s, Math.round(opp.xp / 2), ev); quest(s, 'battle');
  } else {
    reward = { gold: 20 }; give(s, reward); addPetXp(s, s.active, 5, ev);
  }
  return { ok: true, win, mine, theirs, rounds, reward, opp, events: ev, msg: win ? `Thắng! Nhận ${rewardText(reward)}` : `Thua mất rồi. Nhận ${rewardText(reward)} an ủi` };
}

// Things that want the player's attention, for the bell and the "!" badges.
export function alerts(s, now) {
  const p = activePet(s), out = [];
  const name = petInfo(s.active).name;
  if (p.hunger < 30) out.push({ kind: 'pet', text: `${name} đang đói` });
  if (p.clean < 30) out.push({ kind: 'pet', text: `${name} cần được tắm` });
  if (p.happy < 30) out.push({ kind: 'pet', text: `${name} đang buồn, chơi với bé nhé` });
  if (p.energy < 15) out.push({ kind: 'pet', text: `${name} mệt, cho bé nghỉ ngơi` });
  for (let i = 0; i < s.farm.open; i++) if (plotState(s, i, now).status === 'ready') { out.push({ kind: 'farm', text: 'Có rau chín ở Đảo Nông Trại' }); break; }
  if (s.egg && s.egg.readyAt <= now) out.push({ kind: 'egg', text: 'Trứng đã sẵn sàng để nở' });
  if (questList(s).some(q => q.have >= q.goal && !q.claimed)) out.push({ kind: 'quest', text: 'Có nhiệm vụ chờ nhận thưởng' });
  if (loginState(s, now).canClaim) out.push({ kind: 'event', text: 'Quà đăng nhập hôm nay chưa nhận' });
  if (!s.mail.welcome) out.push({ kind: 'mail', text: 'Bạn có thư quà chào mừng' });
  return out;
}

export function mood(s, now) {
  const p = activePet(s);
  if (isSleeping(s, now)) return 'sleep';
  const low = Math.min(p.hunger, p.happy, p.clean);
  if (low < 25 || p.energy < 12) return 'sad';
  if (p.happy > 70 && low > 50) return 'happy';
  return 'ok';
}
