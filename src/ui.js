// The game's interface on the home island: top bar, side buttons, joystick, care buttons and pop-up windows.
import * as G from './game.js';
import { FOODS, ITEMS, PET_PRICES, OPPONENTS, LOGIN_REWARDS, EVOLVE, BREED, EXCHANGE, WELCOME_GIFT } from './data.js';
import { PETS } from './pets.js';
import { MODEL_CREDITS } from './models.js';
import { IMG } from './assets.js';
import { ICON } from './icons.js';
import { DEV_ACTIONS } from './devtools.js'; // TEST:

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = G.fmt;
const pct = (a, b) => Math.max(0, Math.min(100, (a / b) * 100));
const img = (src, cls = '') => `<img src="${src}" alt="" class="${cls}" draggable="false">`;
const btn = (act, arg, label, cls = '', dis = false) => `<button class="btn ${cls}" data-act="${act}" data-arg="${esc(arg)}"${dis ? ' disabled' : ''}>${label}</button>`;
const priceHtml = p => [p.gold ? `<span class="pr">${ICON.coin}${fmt(p.gold)}</span>` : '', p.gems ? `<span class="pr">${ICON.gem}${fmt(p.gems)}</span>` : ''].join('');
const time = ms => { const s = Math.ceil(ms / 1000); return s >= 60 ? `${Math.floor(s / 60)} phút ${s % 60 ? (s % 60) + ' giây' : ''}` : `${s} giây`; };

// Quests that can be done on the home island; the rest come back with their islands.
const HOME_QUESTS = ['feed', 'play', 'bath', 'train', 'battle', 'harvest'];
const SIDE = [['quests', 'quest', 'Nhiệm vụ'], ['shop', 'shop', 'Cửa hàng'], ['bag', 'bag', 'Túi đồ'], ['pets', 'pet', 'Thú cưng'], ['events', 'event', 'Sự kiện'], ['activities', 'act', 'Hoạt động']];
const ACTIONS = [['feed', 'feed', 'Cho ăn'], ['play', 'play', 'Chơi'], ['bath', 'bath', 'Tắm'], ['train', 'train', 'Luyện tập'], ['rest', 'sleep', 'Ngủ']];
const NEEDS = [['hunger', 'food', 'No bụng'], ['happy', 'smile', 'Vui vẻ'], ['clean', 'drop', 'Sạch sẽ'], ['energy', 'bolt', 'Năng lượng']];
const MODAL_TITLES = { pets: 'Thú cưng của bạn', quests: 'Nhiệm vụ hằng ngày', events: 'Quà đăng nhập 7 ngày', shop: 'Cửa hàng', bag: 'Túi đồ', activities: 'Hoạt động', care: 'Nuôi dưỡng', evolve: 'Tiến hóa', breed: 'Sinh sản', battle: 'Thi đấu', fight: 'Thi đấu', mail: 'Hộp thư', alerts: 'Thông báo', settings: 'Cài đặt', profile: 'Hồ sơ người chơi', test: 'Thử nghiệm (sẽ xóa sau)' };

export class UI {
  constructor(root, ctl) {
    this.root = root; this.ctl = ctl; this.modal = null; this.arg = null; this.tab = {};
    this.build();
  }
  get s() { return this.ctl.state(); }

  build() {
    const hud = document.createElement('div'); hud.id = 'hud';
    hud.innerHTML = `
<button class="player" data-act="open" data-arg="profile" aria-label="Hồ sơ">
  <span class="avatar"><img id="avatarImg" alt=""><em id="plevel"></em></span>
  <span class="pinfo"><b id="pname"></b><span class="xpbar"><i id="pxp"></i><em id="pxpt"></em></span></span>
</button>
<div class="currencies">
  <div class="cur">${ICON.coin}<b id="gold"></b><button class="plus" data-act="open" data-arg="shop:exchange" aria-label="Thêm vàng">${ICON.plus}</button></div>
  <div class="cur">${ICON.gem}<b id="gems"></b><button class="plus" data-act="open" data-arg="shop:exchange" aria-label="Thêm đá quý">${ICON.plus}</button></div>
  <div class="cur">${ICON.bolt}<b id="energy"></b><button class="plus" data-act="potion" aria-label="Uống nước tăng lực">${ICON.plus}</button></div>
</div>
<button class="devbtn" data-act="open" data-arg="test" aria-label="Bảng thử nghiệm">TEST</button><!-- TEST: -->
<div class="sys">
  <button class="c-blue" data-act="open" data-arg="mail" aria-label="Hộp thư">${ICON.mail}<i class="dot" id="dot-mail"></i></button>
  <button class="c-orange" data-act="open" data-arg="alerts" aria-label="Thông báo">${ICON.bell}<i class="dot" id="dot-bell"></i></button>
  <button class="c-pink" data-act="music" id="musicbtn" aria-label="Bật hoặc tắt nhạc nền">${ICON.music}<i class="off-x"></i></button>
  <button class="c-gray" data-act="open" data-arg="settings" aria-label="Cài đặt">${ICON.gear}</button>
</div>
<div class="cam">
  <button data-act="turn" data-arg="l" aria-label="Xoay góc nhìn sang trái">&#x27F2;</button>
  <button data-act="turn" data-arg="r" aria-label="Xoay góc nhìn sang phải">&#x27F3;</button>
  <button data-act="zoom" data-arg="in" aria-label="Phóng to">+</button>
  <button data-act="zoom" data-arg="out" aria-label="Thu nhỏ">&minus;</button>
  <button class="home" data-act="home" aria-label="Gọi bé về sân nhà">${ICON.home}</button>
</div>
<nav class="side">${SIDE.map(([k, ic, n]) => `<button class="sb sb-${k}" data-act="open" data-arg="${k}"><span class="sbc">${ICON[ic]}</span><span class="sbl">${n}</span><i class="badge" id="badge-${k}">!</i></button>`).join('')}</nav>
<button class="ridebtn hidden" id="rideBtn" data-act="ride"></button>
<div class="fly hidden" id="fly"><button class="fly-up" id="flyUp" aria-label="Bay lên">&#9650;</button><button class="fly-dn" id="flyDn" aria-label="Hạ xuống">&#9660;</button></div>
<div class="joy" id="joy" aria-label="Cần điều khiển: kéo để bé đi"><i id="joyKnob"></i></div>
<div class="bubble" id="bubble"></div>
<div class="nameplate">
  <button class="np-top" data-act="open" data-arg="care">${ICON.star}<b id="petName"></b><span class="stage" id="petStage"></span><span class="np-lv" id="petLv"></span></button>
  <div class="np-aff"><span class="hbar">${ICON.heart}<span class="bar pink"><i id="affBar"></i><em id="affTxt"></em></span></span></div>
  <div class="needs">${NEEDS.map(([k, ic, n]) => `<div class="need" title="${n}">${ICON[ic]}<span class="bar"><i id="need-${k}"></i></span></div>`).join('')}</div>
</div>
<div class="actions">${ACTIONS.map(([k, ic, n]) => `<button class="abtn ab-${k}" data-act="action" data-arg="${k}" id="act-${k}"><span class="abc">${img(IMG.icons[ic])}</span><span class="al">${n}</span><span class="tag" id="tag-${k}"></span></button>`).join('')}</div>
<div class="picker hidden" id="picker"></div>`;
    this.root.appendChild(hud);
    const extra = document.createElement('div');
    extra.innerHTML = `<div id="toasts" aria-live="polite"></div><div class="banner" id="banner"></div>
<div class="modal hidden" id="modal" role="dialog" aria-modal="true"><div class="sheet"><header><h2 id="mTitle"></h2><button class="x" data-act="close" aria-label="Đóng">${ICON.close}</button></header><div class="mbody" id="mBody"></div></div></div>`;
    while (extra.firstChild) this.root.appendChild(extra.firstChild);
    this.$ = id => document.getElementById(id);
    this.$('modal').addEventListener('click', e => { if (e.target.id === 'modal') this.close(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') { this.hidePicker(); this.close(); } });
  }

  // ---------- live numbers ----------
  refresh() {
    const s = this.s, now = this.ctl.now(), pl = s.player, p = G.activePet(s), info = G.petInfo(s.active);
    const set = (id, v) => { const e = this.$(id); if (e && e.textContent !== v) e.textContent = v; };
    const mb = this.$('musicbtn'); if (mb) mb.classList.toggle('muted-btn', !s.settings.music);
    const bar = (id, v) => { const e = this.$(id); if (e) e.style.width = v.toFixed(1) + '%'; };
    set('pname', pl.name); set('plevel', `Lv.${pl.level}`);
    const xp = pct(pl.xp, G.playerXpNeed(pl.level)); bar('pxp', xp); set('pxpt', `${Math.floor(xp)}%`);
    set('gold', fmt(pl.gold)); set('gems', fmt(pl.gems)); set('energy', `${Math.floor(pl.energy)}/${pl.energyMax}`);
    const av = this.$('avatarImg'); if (av.dataset.pet !== s.active) { av.src = IMG.pets[s.active]; av.dataset.pet = s.active; }
    set('petName', info.name); set('petStage', '★'.repeat(p.stage)); set('petLv', `Lv.${p.level}`);
    bar('affBar', p.affection / 10); set('affTxt', `${fmt(p.affection)}/1,000`);
    for (const [k] of NEEDS) { bar('need-' + k, p[k]); this.$('need-' + k).className = p[k] < 25 ? 'low' : ''; }
    // action tags and states
    const sleeping = G.isSleeping(s, now);
    const foodCount = Object.values(s.food).reduce((a, b) => a + b, 0);
    const tags = { feed: `x${foodCount}`, play: '8', bath: `x${s.items.soap}`, train: '12', rest: sleeping ? `${Math.ceil((s.sleepUntil - now) / 1000)}s` : '30s' };
    const bolt = { play: 1, train: 1 };
    for (const [k] of ACTIONS) {
      const t = this.$('tag-' + k), html = (bolt[k] ? ICON.bolt : '') + tags[k];
      if (t.dataset.h !== html) { t.innerHTML = html; t.dataset.h = html; }
      const off = (sleeping && k !== 'rest') || (k === 'play' && pl.energy < 8) || (k === 'train' && pl.energy < 12) || (k === 'feed' && !foodCount) || (k === 'bath' && !s.items.soap);
      this.$('act-' + k).classList.toggle('dim', !!off);
    }
    // badges
    const al = this.alerts(), has = k => al.some(a => a.kind === k);
    const questReady = G.questList(s).some(q => HOME_QUESTS.includes(q.id) && !q.claimed && q.have >= q.goal);
    this.$('badge-quests').classList.toggle('on', questReady);
    this.$('badge-events').classList.toggle('on', has('event'));
    this.$('badge-activities').classList.toggle('on', has('egg'));
    this.$('dot-mail').classList.toggle('on', has('mail'));
    this.$('dot-bell').classList.toggle('on', al.length > 0);
    if (this.modal && this.live) this.renderModal();
  }
  // Alerts that make sense here (quests only when one shown here is done).
  alerts() {
    const s = this.s;
    return G.alerts(s, this.ctl.now()).filter(a => (a.kind !== 'quest' || G.questList(s).some(q => HOME_QUESTS.includes(q.id) && !q.claimed && q.have >= q.goal)));
  }

  // Emotion bubble over the pet: shows the most urgent need.
  bubbleContent() {
    const s = this.s, now = this.ctl.now(), p = G.activePet(s);
    if (G.isSleeping(s, now)) return ICON.zzz;
    const needs = [['hunger', IMG.icons.feed], ['clean', IMG.icons.bath], ['happy', IMG.icons.play], ['energy', IMG.icons.sleep]];
    let worst = null;
    for (const [k, src] of needs) if (p[k] < 35 && (!worst || p[k] < p[worst[0]])) worst = [k, src];
    return worst ? img(worst[1]) : ICON.heart;
  }
  // the big button by a ride: "Chơi tàu lượn", "Xuống"
  setRide(text) {
    if (this._ride === text) return; this._ride = text;
    const b = this.$('rideBtn'); if (!b) return;
    b.classList.toggle('hidden', !text); b.classList.toggle('off', text === 'Xuống');
    if (text) b.textContent = text;
  }
  // the up and down buttons while she flies: 'up' (on the ground, to take off), 'both', or null
  setFly(m) {
    if (this._fly === m) return; this._fly = m;
    const f = this.$('fly'); if (!f) return;
    f.classList.toggle('hidden', !m); f.classList.toggle('one', m === 'up');
  }
  placeBubble(x, y, show) {
    const b = this.$('bubble');
    if (!show) { b.style.display = 'none'; return; }
    const c = this.bubbleContent();
    if (b.dataset.c !== c) { b.innerHTML = c; b.dataset.c = c; }
    b.style.display = '';
    b.style.transform = `translate(${x.toFixed(0)}px, ${y.toFixed(0)}px)`;
  }

  // ---------- messages ----------
  toast(msg, kind = '') {
    if (!msg) return;
    const t = document.createElement('div'); t.className = 'toast ' + kind; t.textContent = msg;
    const box = this.$('toasts'); box.appendChild(t);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => t.classList.add('out'), 2300); setTimeout(() => t.remove(), 2700);
  }
  banner(text) {
    const b = this.$('banner'); b.textContent = text; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  }

  // ---------- food picker ----------
  showPicker() {
    const s = this.s, list = Object.keys(FOODS).filter(k => s.food[k] > 0);
    const el = this.$('picker');
    el.innerHTML = `<b>Chọn món cho bé</b><div class="prow">${list.map(k => `<button class="fchip" data-act="feed" data-arg="${k}">${img(IMG.icons[k])}<span>${FOODS[k].name}</span><em>x${s.food[k]}</em></button>`).join('')}</div>`;
    el.classList.remove('hidden');
  }
  hidePicker() { this.$('picker').classList.add('hidden'); }
  pickerOpen() { return !this.$('picker').classList.contains('hidden'); }

  // ---------- windows ----------
  open(name, arg) {
    const [n, a] = String(name).split(':');
    this.modal = n; this.arg = a ?? arg ?? null;
    if (n === 'shop' && a) this.tab.shop = a;
    this.hidePicker();
    this.$('modal').classList.remove('hidden');
    this.$('modal').dataset.m = n;
    this.renderModal(true);
  }
  close() {
    if (this.fightTimer) { clearInterval(this.fightTimer); this.fightTimer = null; }
    this.modal = null; this.$('modal').classList.add('hidden');
  }
  renderModal(first) {
    const m = this.modal; if (!m) return;
    const r = this['m_' + m];
    if (!r) return;
    this.live = ['breed', 'events', 'quests', 'care', 'alerts', 'pets', 'evolve', 'bag'].includes(m);
    if (!first && m === 'fight') return;
    if (!first && document.activeElement && document.activeElement.tagName === 'INPUT' && this.$('mBody').contains(document.activeElement)) return;
    this.$('mTitle').textContent = MODAL_TITLES[m] || '';
    const html = r.call(this);
    const body = this.$('mBody');
    if (body.dataset.h !== html) { const st = body.scrollTop; body.innerHTML = html; body.dataset.h = html; body.scrollTop = st; }
  }

  m_activities() {
    return `<div class="tiles">${[['care', 'feed', 'Nuôi dưỡng', 'Xem chỉ số và cho bé ăn'], ['evolve', 'evolve', 'Tiến hóa', 'Bé to và mạnh hơn'], ['breed', 'breed', 'Sinh sản', 'Ấp trứng ra thú mới'], ['battle', 'battle', 'Thi đấu', 'Đấu để nhận thưởng']]
      .map(([k, ic, n, d]) => `<button class="tile big" data-act="open" data-arg="${k}">${img(IMG.icons[ic])}<b>${n}</b><span class="muted">${d}</span></button>`).join('')}</div>
      <p class="muted center">Các đảo Nông Trại, Bãi Biển, Rừng Mộng Mơ, Núi Tuyết và Đảo Dung Nham đang được xây, sẽ mở qua những cây cầu quanh đảo nhà.</p>`;
  }

  // Everything the player carries: food to feed and items to use.
  m_bag() {
    const s = this.s;
    const food = Object.keys(FOODS).filter(k => s.food[k] > 0);
    const items = Object.keys(ITEMS).filter(k => s.items[k] > 0);
    return `<h4>Thức ăn</h4>${food.length ? `<div class="prow">${food.map(k => `<button class="fchip" data-act="feed" data-arg="${k}">${img(IMG.icons[k])}<span>${FOODS[k].name}<small>+${FOODS[k].hunger} no bụng</small></span><em>x${s.food[k]}</em></button>`).join('')}</div>` : '<p class="muted">Túi chưa có thức ăn. Bạn mua ở Cửa hàng nhé.</p>'}
      <h4>Vật dụng</h4>${items.length ? `<div class="prow">${items.map(k => `<button class="fchip" data-act="${k === 'potion' ? 'potion' : 'action'}" data-arg="${k === 'soap' ? 'bath' : ''}">${img(IMG.icons[k])}<span>${ITEMS[k].name}<small>${ITEMS[k].desc}</small></span><em>x${s.items[k]}</em></button>`).join('')}</div>` : '<p class="muted">Chưa có vật dụng nào.</p>'}
      <p class="muted">Chạm vào món để dùng ngay. ${btn('open', 'shop:food', 'Mua thêm')}</p>`;
  }

  m_profile() {
    const s = this.s, pl = s.player;
    return `<div class="prof">${img(IMG.pets[s.active], 'big')}<div>
      <label class="lbl" for="nameInput">Tên của bạn</label>
      <div class="row"><input id="nameInput" maxlength="16" value="${esc(pl.name)}"><button class="btn" data-act="rename">Lưu tên</button></div>
      <div class="kv"><span>Cấp</span><b>${pl.level}</b><span>Kinh nghiệm</span><b>${fmt(pl.xp)}/${fmt(G.playerXpNeed(pl.level))}</b>
      <span>Số thú</span><b>${Object.keys(s.pets).length}/${PETS.length}</b><span>Thi đấu thắng</span><b>${s.stats.wins}/${s.stats.battles}</b>
      <span>Năng lượng tối đa</span><b>${pl.energyMax}</b></div>
      <p class="muted">Lên cấp người chơi bằng cách chăm thú, thu hoạch và thi đấu. Mỗi cấp tặng 3 đá quý và nạp đầy năng lượng.</p></div></div>`;
  }

  m_pets() {
    const s = this.s;
    return `<div class="cards">${PETS.map(v => {
      const own = s.pets[v.id], price = PET_PRICES[v.id];
      return `<div class="card pc${own ? '' : ' locked'}${v.id === s.active ? ' sel' : ''}" style="--a:${v.bg[0]};--b:${v.bg[1]}">
        <div class="pic">${img(IMG.pets[v.id])}</div><b>${v.name}</b>
        ${own ? `<span class="muted">Lv.${own.level} · ${'★'.repeat(own.stage)} · Sức mạnh ${G.petPower(own)}</span>
          ${v.id === s.active ? '<span class="chip on">Đang chăm</span>' : btn('select-pet', v.id, 'Chọn bé này')}`
        : `<span class="muted">Chưa có</span>${btn('buy-pet', v.id, `Mua ${priceHtml(price)}`, 'buy', !G.canAfford(s, price))}`}
      </div>`;
    }).join('')}</div><p class="muted">Thú chưa có cũng có thể nở ra từ trứng ở mục Sinh sản.</p>`;
  }

  m_care() {
    const s = this.s, p = G.activePet(s), v = G.petInfo(s.active);
    const row = (n, val, max = 100, cls = '') => `<div class="srow"><span>${n}</span><span class="bar ${cls}"><i style="width:${pct(val, max)}%"></i></span><b>${Math.floor(val)}</b></div>`;
    return `<div class="care"><div class="pic big" style="--a:${v.bg[0]};--b:${v.bg[1]}">${img(IMG.pets[s.active])}</div><div>
      <h4>${v.name} <span class="muted">Lv.${p.level} · bậc ${p.stage} · sức mạnh ${G.petPower(p)}</span></h4>
      ${row('Kinh nghiệm', p.xp, G.petXpNeed(p.level), 'teal')}
      ${row('No bụng', p.hunger)}${row('Vui vẻ', p.happy)}${row('Sạch sẽ', p.clean)}${row('Năng lượng', p.energy)}
      ${row('Thân thiết', p.affection, 1000, 'pink')}
      <h4>Thức ăn trong túi</h4>
      <div class="prow">${Object.keys(FOODS).map(k => `<button class="fchip" data-act="feed" data-arg="${k}"${s.food[k] ? '' : ' disabled'}>${img(IMG.icons[k])}<span>${FOODS[k].name}</span><em>x${s.food[k] || 0}</em></button>`).join('')}</div>
      <p class="muted">Mẹo: chạm vào bé để vuốt ve. Bé đói, bẩn hoặc buồn lâu sẽ giảm thân thiết.</p></div></div>`;
  }

  m_evolve() {
    const s = this.s, p = G.activePet(s), v = G.petInfo(s.active), e = G.evolveInfo(s);
    const stars = n => `<span class="stars">${'★'.repeat(n)}${'☆'.repeat(3 - n)}</span>`;
    if (e.max) return `<div class="center">${img(IMG.pets[s.active], 'big')}<h4>${v.name} ${stars(3)}</h4><p>Bé đã tiến hóa tối đa, có vầng hào quang và lấp lánh sao.</p></div>`;
    return `<div class="center">${img(IMG.pets[s.active], 'big')}<h4>${v.name}: bậc ${p.stage} → ${p.stage + 1}</h4>${stars(p.stage)}
      <ul class="req"><li class="${e.levelOk ? 'ok' : ''}">Bé đạt cấp ${e.need} (hiện tại cấp ${p.level})</li><li class="${G.canAfford(s, e.price) ? 'ok' : ''}">Chi phí ${priceHtml(e.price)}</li></ul>
      <p class="muted">Sau tiến hóa bé to hơn, sức mạnh +20 và có vòng sáng dưới chân.</p>
      ${btn('evolve', '', 'Tiến hóa ngay', 'big', !e.ready)}</div>`;
  }

  m_breed() {
    const s = this.s, now = this.ctl.now(), p = G.activePet(s);
    if (s.egg) {
      const left = s.egg.readyAt - now;
      return `<div class="center">${img(IMG.icons.egg, 'big')}<h4>${left > 0 ? 'Trứng đang ấp' : 'Trứng sắp nở!'}</h4>
        ${left > 0 ? `<p>Còn ${time(left)} nữa. Trứng nằm cạnh bé trên đảo nhà.</p>` : '<p>Bấm để xem bé nào chui ra.</p>'}
        ${btn('hatch', '', 'Cho trứng nở', 'big', left > 0)}</div>`;
    }
    const partners = G.breedPartners(s);
    return `<div class="center">${img(IMG.icons.breed, 'big')}
      <ul class="req"><li class="${p.level >= BREED.level ? 'ok' : ''}">${G.petInfo(s.active).name} đạt cấp ${BREED.level} (hiện tại cấp ${p.level})</li>
      <li class="${partners.length ? 'ok' : ''}">Có thêm một thú khác đạt cấp ${BREED.level}</li><li class="${G.canAfford(s, BREED.price) ? 'ok' : ''}">Chi phí ${priceHtml(BREED.price)}</li></ul>
      <p class="muted">Trứng nở sau 3 phút, ra một bé bạn chưa có. Nếu đã đủ ${PETS.length} bé, trứng nở ra 30 đá quý.</p>
      ${partners.length ? `<div class="prow">${partners.map(id => btn('breed', id, `${img(IMG.pets[id], 'mini')} Ghép đôi với ${G.petInfo(id).name}`, '', p.level < BREED.level || !G.canAfford(s, BREED.price))).join('')}</div>` : ''}</div>`;
  }

  m_battle() {
    const s = this.s, p = G.activePet(s), mine = G.petPower(p);
    return `<p class="center">Sức mạnh của ${G.petInfo(s.active).name}: <b>${mine}</b>. Mỗi trận tốn 15 năng lượng của bạn và 15 năng lượng của bé.</p>
      <div class="cards">${OPPONENTS.map(o => `<div class="card opp"><div class="pic" style="--a:#ffd0d0;--b:#e07070">${img(IMG.pets[o.pet])}</div>
        <b>${o.name}</b><span class="chip">${o.label}</span><span class="muted">Sức mạnh khoảng ${Math.round(mine * o.mult)}</span>
        <span class="muted">Thắng: ${priceHtml(o.reward)}</span>${btn('battle', o.id, 'Thi đấu', 'buy')}</div>`).join('')}</div>`;
  }
  startFight(res) {
    const s = this.s, me = s.active;
    this.modal = 'fight'; this.live = false;
    this.$('modal').classList.remove('hidden'); this.$('modal').dataset.m = 'fight';
    this.$('mTitle').textContent = 'Thi đấu';
    const side = (id, name, power, k) => `<div class="fs"><div class="pic" style="--a:${k ? '#ffd0d0' : '#bfe6ff'};--b:${k ? '#e07070' : '#3f8fe0'}">${img(IMG.pets[id])}<span class="dmg" id="dmg-${k}"></span></div><b>${name}</b><span class="muted">Sức mạnh ${power}</span><span class="bar hp"><i id="hp-${k}" style="width:100%"></i></span></div>`;
    const body = this.$('mBody');
    body.innerHTML = `<div class="fight">${side(me, G.petInfo(me).name, res.mine, 0)}<div class="vs">VS</div>${side(res.opp.pet, res.opp.name, res.theirs, 1)}</div><div class="center" id="fightEnd"></div>`;
    body.dataset.h = '';
    let i = 0;
    const step = () => {
      const r = res.rounds[i++];
      if (!r) {
        clearInterval(this.fightTimer); this.fightTimer = null;
        this.$('fightEnd').innerHTML = `<h4 class="${res.win ? 'win' : 'lose'}">${res.win ? 'Chiến thắng!' : 'Thua rồi'}</h4><p>${esc(res.msg)}</p>${btn('open', 'battle', 'Đấu tiếp')}${btn('close', '', 'Về sân nhà')}`;
        this.ctl.fightDone(res);
        return;
      }
      const target = r.who === 'me' ? 1 : 0;
      this.$('hp-0').style.width = r.hpA + '%'; this.$('hp-1').style.width = r.hpB + '%';
      const d = this.$('dmg-' + target); d.textContent = '-' + r.dmg; d.classList.remove('pop'); void d.offsetWidth; d.classList.add('pop');
      this.ctl.sound('hit');
    };
    this.fightTimer = setInterval(step, 520);
  }

  m_quests() {
    const s = this.s;
    return `<div class="list">${G.questList(s).filter(q => HOME_QUESTS.includes(q.id)).map(q => `<div class="li">${img(IMG.icons[q.reward.gems ? 'gems' : 'coins'])}<div class="grow1"><b>${q.name}</b><span class="bar teal"><i style="width:${pct(q.have, q.goal)}%"></i></span><span class="muted">${q.have}/${q.goal} · Thưởng ${priceHtml(q.reward)}</span></div>
      ${q.claimed ? '<span class="chip on">Đã nhận</span>' : btn('claim-quest', q.id, 'Nhận', 'buy', q.have < q.goal)}</div>`).join('')}</div><p class="muted">Nhiệm vụ làm mới lúc 0 giờ mỗi ngày.</p>`;
  }

  m_events() {
    const s = this.s, st = G.loginState(s, this.ctl.now());
    const icon = r => IMG.icons[r.gems ? 'gems' : r.food ? 'cake' : 'coins'];
    return `<div class="days">${LOGIN_REWARDS.map((r, i) => {
      const done = st.canClaim ? i < st.index : i <= st.index, today = st.canClaim && i === st.index;
      return `<div class="day${done ? ' done' : ''}${today ? ' today' : ''}"><span>Ngày ${i + 1}</span>${img(icon(r))}<em>${G.rewardText(r)}</em></div>`;
    }).join('')}</div>
    <div class="center">${st.canClaim ? btn('claim-login', '', 'Nhận quà hôm nay', 'big buy') : '<p>Bạn đã nhận quà hôm nay. Mai quay lại nhé!</p>'}
    <p class="muted">Đăng nhập liên tục để nhận quà to hơn. Bỏ một ngày thì quay lại ngày 1.</p></div>`;
  }

  m_shop() {
    const s = this.s, tab = this.tab.shop || 'food';
    const tabs = [['food', 'Thức ăn'], ['items', 'Vật dụng'], ['pets', 'Thú cưng'], ['exchange', 'Đổi đá quý']];
    let body = '';
    if (tab === 'food' || tab === 'items') {
      const src = tab === 'food' ? FOODS : ITEMS;
      body = `<div class="cards">${Object.entries(src).filter(([, d]) => d.price).map(([k, d]) => `<div class="card shop">${img(IMG.icons[k === 'potion' ? 'potion' : k])}<b>${d.name}</b>
        <span class="muted">${tab === 'food' ? `+${d.hunger} no bụng, +${d.happy} vui vẻ` : d.desc} · Đang có ${(tab === 'food' ? s.food : s.items)[k] || 0}</span>
        <div class="row">${btn('buy', `${tab}:${k}:1`, `Mua 1 ${priceHtml(d.price)}`, 'buy', !G.canAfford(s, d.price))}${btn('buy', `${tab}:${k}:5`, 'Mua 5', '', !G.canAfford(s, { gold: (d.price.gold || 0) * 5, gems: (d.price.gems || 0) * 5 }))}</div></div>`).join('')}
        ${tab === 'items' ? `<div class="card shop">${img(IMG.icons.potion)}<b>Uống nước tăng lực</b><span class="muted">Bạn đang có ${s.items.potion || 0} chai</span>${btn('potion', '', 'Uống ngay', '', !s.items.potion)}</div>` : ''}</div>
        ${tab === 'food' ? '<p class="muted">Cà rốt, dâu rừng, bí ngô, trái cây và cá sẽ có ở các đảo khác khi những cây cầu mở.</p>' : ''}`;
    } else if (tab === 'pets') {
      body = this.m_pets();
    } else {
      body = `<div class="center">${img(IMG.icons.gems, 'big')}<p>Đổi ${fmt(EXCHANGE.gold)} vàng lấy ${EXCHANGE.gems} đá quý.</p>${btn('exchange', '', `Đổi ${priceHtml({ gold: EXCHANGE.gold })}`, 'big buy', s.player.gold < EXCHANGE.gold)}
        <p class="muted">Game không bán gì bằng tiền thật. Vàng và đá quý kiếm được khi chơi: làm nhiệm vụ, quà đăng nhập, thi đấu và lên cấp.</p></div>`;
    }
    return `<div class="tabs">${tabs.map(([k, n]) => `<button class="tab${k === tab ? ' on' : ''}" data-act="tab" data-arg="shop:${k}">${n}</button>`).join('')}</div>${body}`;
  }

  m_mail() {
    const s = this.s;
    return `<div class="letter">${img(IMG.icons.gift, 'big')}<div><h4>Chào mừng bạn đến đảo nhà!</h4>
      <p>Bé Tinh Linh Hồ đã chờ bạn. Hãy cho bé ăn, chơi đùa, tắm rửa và cho bé nghỉ khi mệt. Đây là quà làm quen: ${G.rewardText(WELCOME_GIFT)}.</p>
      ${s.mail.welcome ? '<span class="chip on">Đã nhận quà</span>' : btn('claim-welcome', '', 'Nhận quà', 'big buy')}</div></div>`;
  }

  m_alerts() {
    const al = this.alerts();
    const go = { pet: 'care', egg: 'breed', quest: 'quests', event: 'events', mail: 'mail' };
    if (!al.length) return '<p class="center">Mọi thứ đều ổn, bé đang vui.</p>';
    return `<div class="list">${al.map(a => `<button class="li" data-act="open" data-arg="${go[a.kind]}">${ICON.bell}<b class="grow1">${esc(a.text)}</b><span class="chip">Xem</span></button>`).join('')}</div>`;
  }

  // TEST: shortcuts panel, remove with devtools.js
  m_test() {
    return `<p class="muted">Các nút này chỉ để thử game, sau này sẽ xóa.</p><div class="list">${DEV_ACTIONS.map(([k, n]) => `<button class="li" data-act="dev" data-arg="${k}"><b class="grow1">${n}</b><span class="chip">Làm</span></button>`).join('')}</div>`;
  }

  m_settings() {
    const s = this.s, q = s.settings.quality, info = this.ctl.saveInfo();
    return `<div class="set">
      <div class="li"><b class="grow1">Âm thanh</b>${btn('sound', '', s.settings.sound ? 'Đang bật' : 'Đang tắt', s.settings.sound ? 'on' : '')}</div>
      <div class="li"><b class="grow1">Nhạc nền</b>${btn('music', '', s.settings.music ? 'Đang bật' : 'Đang tắt', s.settings.music ? 'on' : '')}</div>
      <div class="li"><b class="grow1">Âm lượng nhạc</b><div class="row">${[[0.35, 'Nhỏ'], [0.65, 'Vừa'], [1, 'To']].map(([k, n]) => btn('music-vol', String(k), n, Math.abs((s.settings.musicVol ?? 0.65) - k) < 0.01 ? 'on' : '')).join('')}</div></div>
      <div class="li"><b class="grow1">Nhân vật</b><div class="row">${[['girl', 'Cô bé'], ['boy', 'Cậu bé']].map(([k, n]) => btn('hero', k, n, (s.settings.hero || 'girl') === k ? 'on' : '')).join('')}</div></div>
      <div class="li"><b class="grow1">Đồ họa</b><div class="row">${[['auto', 'Tự động'], ['high', 'Đẹp'], ['low', 'Nhẹ']].map(([k, n]) => btn('quality', k, n, q === k ? 'on' : '')).join('')}</div></div>
      <p class="muted">Chọn "Nhẹ" nếu máy bị nóng hoặc giật. Đổi đồ họa sẽ tải lại khung cảnh.</p>
      <div class="li"><b class="grow1">Lưu tiến trình</b><span class="muted">${info}</span></div>
      <div class="li"><b class="grow1">Chơi lại từ đầu</b>${this.confirmReset ? btn('reset-yes', '', 'Xóa hết và chơi lại', 'danger') + btn('reset-no', '', 'Thôi') : btn('reset', '', 'Chơi lại')}</div>
      <p class="muted">Phiên bản 2.0 · Đảo nhà · Thú và cảnh vật dựng bằng 3D trong trình duyệt.</p>
      ${MODEL_CREDITS.map(c => `<p class="muted">${esc(c)}</p>`).join('')}</div>`;
  }
}
