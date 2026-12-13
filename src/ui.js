// The game's interface: top bar, menus, care buttons, side panels and pop-up windows.
import * as G from './game.js';
import { FOODS, ITEMS, CROPS, PET_PRICES, OPPONENTS, LOGIN_REWARDS, EVOLVE, BREED, EXCHANGE, WELCOME_GIFT } from './data.js';
import { PETS } from './world.js';
import { LIFT_COLORS } from './snow.js';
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

const MENU = [['pets', 'pet', 'Thú cưng'], ['farm', 'farm', 'Trang trại'], ['quests', 'quest', 'Nhiệm vụ'], ['events', 'event', 'Sự kiện'], ['shop', 'shop', 'Cửa hàng'], ['activities', 'act', 'Hoạt động']];
const ACTIONS = [['feed', 'feed', 'Cho ăn'], ['play', 'play', 'Chơi đùa'], ['bath', 'bath', 'Tắm rửa'], ['train', 'train', 'Huấn luyện'], ['rest', 'sleep', 'Nghỉ ngơi']];
const NEEDS = [['hunger', 'food', 'No bụng'], ['happy', 'smile', 'Vui vẻ'], ['clean', 'drop', 'Sạch sẽ'], ['energy', 'bolt', 'Năng lượng']];
const MODAL_TITLES = { pets: 'Bộ sưu tập thú cưng', farm: 'Trang trại & Chuồng nuôi', quests: 'Nhiệm vụ hằng ngày', events: 'Quà đăng nhập 7 ngày', shop: 'Cửa hàng', activities: 'Hoạt động chính', care: 'Nuôi dưỡng', evolve: 'Tiến hóa', breed: 'Sinh sản', battle: 'Thi đấu', fight: 'Thi đấu', mail: 'Hộp thư', alerts: 'Thông báo', settings: 'Cài đặt', profile: 'Hồ sơ người chơi', pet: 'Thông tin thú', test: 'Thử nghiệm (sẽ xóa sau)', travel: 'Đi tới khu khác', lift: 'Cáp treo: chọn màu ghế' };

export class UI {
  constructor(root, ctl) {
    this.root = root; this.ctl = ctl; this.modal = null; this.arg = null; this.tab = {};
    this.build();
  }
  get s() { return this.ctl.state(); }

  build() {
    const hud = document.createElement('div'); hud.id = 'hud';
    hud.innerHTML = `
<button class="panel player" data-act="open" data-arg="profile" aria-label="Hồ sơ">
  <span class="avatar"><img id="avatarImg" alt=""></span>
  <span class="pinfo"><b id="pname"></b><span class="plv"><span id="plevel"></span><span class="xpbar"><i id="pxp"></i><em id="pxpt"></em></span></span></span>
</button>
<div class="vip">${ICON.crown}<span id="vip">VIP 0</span></div>
<div class="currencies">
  <div class="cur panel">${ICON.coin}<b id="gold"></b><button class="plus" data-act="open" data-arg="shop:exchange" aria-label="Thêm vàng">${ICON.plus}</button></div>
  <div class="cur panel">${ICON.gem}<b id="gems"></b><button class="plus" data-act="open" data-arg="shop:exchange" aria-label="Thêm đá quý">${ICON.plus}</button></div>
  <div class="cur panel">${ICON.bolt}<b id="energy"></b><button class="plus" data-act="potion" aria-label="Uống nước tăng lực">${ICON.plus}</button></div>
</div>
<button class="devbtn" data-act="open" data-arg="test" aria-label="Bảng thử nghiệm">TEST</button><!-- TEST: -->
<button class="zone-exit panel" id="zoneExit" data-act="go-zone" data-arg="home" aria-label="Rời khu này, về khu vườn">${ICON.home}<span><b id="zoneName"></b><em>Về khu vườn</em></span></button>
<div class="sys panel">
  <button data-act="home" aria-label="Gọi bé về nhà" title="Gọi bé về nhà">${ICON.home}</button>
  <button data-act="open" data-arg="travel" id="travelbtn" aria-label="Đi tới khu khác: khu vườn, núi tuyết, trường bắn cung, sân xe điện đụng" title="Đi tới khu khác">${ICON.snow}</button>
  <button data-act="open" data-arg="mail" aria-label="Hộp thư">${ICON.mail}<i class="dot" id="dot-mail"></i></button>
  <button data-act="open" data-arg="alerts" aria-label="Thông báo">${ICON.bell}<i class="dot" id="dot-bell"></i></button>
  <button data-act="music" id="musicbtn" aria-label="Bật hoặc tắt nhạc nền" title="Nhạc nền">${ICON.music}<i class="off-x"></i></button>
  <button data-act="open" data-arg="settings" aria-label="Cài đặt">${ICON.gear}</button>
</div>
<nav class="menu">${MENU.map(([k, ic, n]) => `<button class="panel mi mi-${k}" data-act="open" data-arg="${k}"><span class="mic">${ICON[ic]}</span><span class="ml">${n}</span><i class="badge" id="badge-${k}">!</i></button>`).join('')}</nav>
<div class="bubble" id="bubble"></div>
<div class="panel nameplate">
  <button class="np-top" data-act="open" data-arg="care">${ICON.star}<b id="petName"></b><span class="stage" id="petStage"></span><span class="edit">${ICON.pencil}</span></button>
  <div class="np-aff"><span id="petLv"></span><span class="hbar">${ICON.heart}<span class="bar pink"><i id="affBar"></i><em id="affTxt"></em></span></span></div>
  <div class="needs">${NEEDS.map(([k, ic, n]) => `<div class="need" title="${n}">${ICON[ic]}<span class="bar"><i id="need-${k}"></i></span></div>`).join('')}</div>
</div>
<div class="actions">${ACTIONS.map(([k, ic, n]) => `<button class="abtn" data-act="action" data-arg="${k}" id="act-${k}">${img(IMG.icons[ic])}<span class="al">${n}</span><span class="tag" id="tag-${k}"></span></button>`).join('')}</div>
<div class="picker hidden" id="picker"></div>
<aside class="right">
  <section class="panel rp coll"><h3>${ICON.paw}Bộ sưu tập thú cưng</h3><div class="grid4" id="collGrid"></div></section>
  <section class="panel rp acts"><h3>${ICON.paw}Hoạt động chính</h3><div class="grid4" id="actGrid"></div></section>
  <button class="panel rp farmp" data-act="open" data-arg="farm">${img(IMG.farm, 'farmimg')}<h3 class="panel">${ICON.paw}Trang trại &amp; Chuồng nuôi</h3><span class="farmst" id="farmSt"></span></button>
</aside>`;
    this.root.appendChild(hud);
    const extra = document.createElement('div');
    extra.innerHTML = `<div id="toasts" aria-live="polite"></div><div class="banner" id="banner"></div>
<div class="modal hidden" id="modal" role="dialog" aria-modal="true"><div class="sheet"><header><h2 id="mTitle"></h2><button class="x" data-act="close" aria-label="Đóng">${ICON.close}</button></header><div class="mbody" id="mBody"></div></div></div>`;
    while (extra.firstChild) this.root.appendChild(extra.firstChild);
    this.$ = id => document.getElementById(id);
    this.$('actGrid').innerHTML = [['care', 'feed', 'Nuôi dưỡng'], ['evolve', 'evolve', 'Tiến hóa'], ['breed', 'breed', 'Sinh sản'], ['battle', 'battle', 'Thi đấu']]
      .map(([k, ic, n]) => `<button class="tile" data-act="open" data-arg="${k}">${img(IMG.icons[ic])}<span>${n}</span><i class="badge" id="badge-${k}">!</i></button>`).join('');
    this.$('modal').addEventListener('click', e => { if (e.target.id === 'modal') this.close(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') { this.hidePicker(); this.close(); } });
  }

  // ---------- live numbers ----------
  refresh() {
    const s = this.s, now = this.ctl.now(), pl = s.player, p = G.activePet(s), info = G.petInfo(s.active);
    const set = (id, v) => { const e = this.$(id); if (e && e.textContent !== v) e.textContent = v; };
    const mb = this.$('musicbtn'); if (mb) mb.classList.toggle('muted-btn', !s.settings.music);
    const bar = (id, v) => { const e = this.$(id); if (e) e.style.width = v.toFixed(1) + '%'; };
    set('pname', pl.name); set('plevel', `Lv. ${pl.level}`);
    const xp = pct(pl.xp, G.playerXpNeed(pl.level)); bar('pxp', xp); set('pxpt', `${Math.floor(xp)}%`);
    set('vip', `VIP ${Math.min(10, Math.floor(pl.level / 5))}`);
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
    const al = G.alerts(s, now), has = k => al.some(a => a.kind === k);
    this.$('badge-quests').classList.toggle('on', has('quest'));
    this.$('badge-events').classList.toggle('on', has('event'));
    this.$('badge-farm').classList.toggle('on', has('farm'));
    this.$('badge-breed').classList.toggle('on', has('egg'));
    this.$('badge-activities').classList.toggle('on', has('egg'));
    this.$('dot-mail').classList.toggle('on', has('mail'));
    this.$('dot-bell').classList.toggle('on', al.length > 0);
    // collection panel
    const coll = PETS.map(v => {
      const own = s.pets[v.id];
      return `<button class="pcard${own ? '' : ' locked'}${v.id === s.active ? ' sel' : ''}" style="--a:${v.bg[0]};--b:${v.bg[1]}" data-act="${own ? 'select-pet' : 'open'}" data-arg="${own ? v.id : 'shop:pets'}">${img(IMG.pets[v.id])}<span class="pn">${v.name}</span>${own ? `<span class="plv2">Lv.${own.level}</span>` : `<span class="lk">${ICON.lock}</span>`}</button>`;
    }).join('');
    if (this._coll !== coll) { this.$('collGrid').innerHTML = coll; this._coll = coll; }
    // farm status
    let ready = 0, grow = 0;
    for (let i = 0; i < s.farm.open; i++) { const st = G.plotState(s, i, now).status; if (st === 'ready') ready++; if (st === 'growing') grow++; }
    set('farmSt', ready ? `${ready} ô đã chín, thu hoạch ngay` : grow ? `${grow} ô đang lớn` : 'Đất trống, gieo hạt nhé');
    if (this.modal && this.live) this.renderModal();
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
    delete el.dataset.plot;
    el.innerHTML = `<b>Chọn món cho bé</b><div class="prow">${list.map(k => `<button class="fchip" data-act="feed" data-arg="${k}">${img(IMG.icons[k])}<span>${FOODS[k].name}</span><em>x${s.food[k]}</em></button>`).join('')}</div>`;
    el.classList.remove('hidden');
  }
  // A small sheet for one farm plot on the map: seeds to sow, or the price to open it.
  showPlotSheet(i) {
    const s = this.s, st = G.plotState(s, i, this.ctl.now()), el = this.$('picker');
    let body;
    if (st.status === 'empty') {
      body = `<b>Ô đất ${i + 1} · Chọn hạt để gieo</b><div class="prow">${Object.entries(CROPS).map(([k, c]) => `<button class="fchip" data-act="plant" data-arg="${i}:${k}"${G.canAfford(s, c.seed) ? '' : ' disabled'}>${img(IMG.icons[k])}<span>${c.name}<small>${time(c.time * 1000)}</small></span>${priceHtml(c.seed)}</button>`).join('')}</div>`;
    } else if (st.status === 'locked') {
      body = i === s.farm.open
        ? `<b>Ô đất ${i + 1} chưa mở</b><div class="prow">${btn('open-plot', String(i), `Mở ô này ${priceHtml(st.price)}`, 'buy', !G.canAfford(s, st.price))}</div>`
        : `<b>Ô đất ${i + 1} chưa mở</b><p class="muted">Bạn mở ô đất ${s.farm.open + 1} trước rồi mới tới ô này nhé.</p>`;
    } else return this.hidePicker();
    el.innerHTML = `${body}<div class="psub"><button class="linkbtn" data-act="open" data-arg="farm:list">Xem cả trang trại</button><button class="linkbtn" data-act="close-picker">Đóng</button></div>`;
    el.dataset.plot = i;
    el.classList.remove('hidden');
  }
  hidePicker() { const el = this.$('picker'); el.classList.add('hidden'); delete el.dataset.plot; }
  pickerOpen() { return !this.$('picker').classList.contains('hidden'); }

  // ---------- windows ----------
  // Away from the garden: show the big way-back button with the place's name.
  setZone(z) {
    const names = { snow: 'Núi tuyết', archery: 'Trường bắn cung', arena: 'Sân xe điện đụng', farm: 'Nông trại lớn' };
    document.body.classList.toggle('away', z !== 'home');
    const n = this.$('zoneName'); if (n) n.textContent = names[z] || '';
  }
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
    this.live = ['farm', 'breed', 'events', 'quests', 'care', 'alerts', 'pets', 'evolve'].includes(m);
    if (!first && m === 'fight') return;
    if (!first && document.activeElement && document.activeElement.tagName === 'INPUT' && this.$('mBody').contains(document.activeElement)) return;
    this.$('mTitle').textContent = MODAL_TITLES[m] || '';
    const html = r.call(this);
    const body = this.$('mBody');
    if (body.dataset.h !== html) { const st = body.scrollTop; body.innerHTML = html; body.dataset.h = html; body.scrollTop = st; }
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

  m_activities() {
    return `<div class="tiles">${[['care', 'feed', 'Nuôi dưỡng', 'Xem chỉ số và cho bé ăn'], ['evolve', 'evolve', 'Tiến hóa', 'Bé to và mạnh hơn'], ['breed', 'breed', 'Sinh sản', 'Ấp trứng ra thú mới'], ['battle', 'battle', 'Thi đấu', 'Đấu để nhận thưởng']]
      .map(([k, ic, n, d]) => `<button class="tile big" data-act="open" data-arg="${k}">${img(IMG.icons[ic])}<b>${n}</b><span class="muted">${d}</span></button>`).join('')}</div>
      <div class="center park-go"><p class="muted">Khu vui chơi ở phía nam bản đồ: ngựa gỗ xoay, đu quay và bạt nhún.</p>${btn('go-park', '', 'Đưa bé tới khu vui chơi', 'big')}
      <p class="muted">Xa hơn về phía nam có tàu lượn siêu tốc, cầu trượt nước và hồ bơi.</p>
      <div class="row-btns">${btn('go-ride', 'coaster', 'Tàu lượn')}${btn('go-ride', 'slide', 'Trượt nước')}${btn('go-ride', 'pool', 'Hồ bơi')}${btn('go-ride', 'bumper', 'Xe điện đụng')}${btn('go-ride', 'lounger', 'Ghế nằm')}${btn('go-ride', 'boat', 'Chèo thuyền')}</div>
      <p class="muted">Núi tuyết là một bản đồ riêng rất rộng: đi cáp treo lên đỉnh rồi bé tự lái ván trượt xuống, bay qua các dốc nhảy.</p>
      <div class="row-btns">${btn('go-snow', '', 'Đi tới núi tuyết')}${btn('go-ride', 'board', 'Trượt ván tuyết')}</div>
      <p class="muted">Trường bắn cung là một bãi cỏ rộng riêng: 5 tấm bia từ 12 đến 52 mét, bia chạy trên ray và bóng bay.</p>
      <div class="row-btns">${btn('go-zone', 'archery', 'Đi tới trường bắn cung')}${btn('go-ride', 'archery', 'Bắn cung')}</div>
      <p class="muted">Sân xe điện đụng lớn rộng 30 x 22 mét, có mái che và khán đài. 9 xe khác tự chạy, có xe đuổi theo đụng bé.</p>
      <div class="row-btns">${btn('go-zone', 'arena', 'Đi tới sân xe điện đụng')}${btn('go-ride', 'bumper', 'Lái xe điện đụng')}</div></div>`;
  }

  // The chair lift: pick a chair colour, the pet waits for the next chair of that colour.
  m_lift() {
    const cur = this.ctl.liftColor ? this.ctl.liftColor() : -1;
    return `<div class="center"><p>Bé ngồi ghế cáp treo lên đỉnh dốc, tới nơi bé tự trượt ván xuống. Chọn màu ghế bé thích:</p>
      <div class="swatches">${LIFT_COLORS.map((c, i) => `<button class="swatch${cur === i ? ' on' : ''}" data-act="lift-pick" data-arg="${i}" style="--c:${c.css}"><i></i><b>${c.name[0].toUpperCase() + c.name.slice(1)}</b></button>`).join('')}</div>
      ${btn('lift-pick', '-1', 'Ghế nào tới trước cũng được', 'big')}</div>`;
  }

  m_travel() {
    const Z = [['home', 'Khu vườn', 'Nhà, ao, khu vui chơi, hồ bơi'], ['farm', 'Nông trại lớn', '12 luống rau của bé, ruộng lúa, đồng lúa mì, chuồng cừu và gà'], ['snow', 'Núi tuyết', 'Cáp treo lên đỉnh, bé tự trượt ván xuống dốc'], ['archery', 'Trường bắn cung', 'Bé cầm cung bắn bia và bóng bay, tính điểm'], ['arena', 'Sân xe điện đụng', 'Sân lớn có mái che, 10 xe chạy và đụng nhau']];
    return `<div class="list">${Z.map(([k, n, d]) => `<button class="li" data-act="go-zone" data-arg="${k}"><b class="grow1">${n}</b><span class="muted">${d}</span><span class="chip">Đi</span></button>`).join('')}</div>`;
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
        ${left > 0 ? `<p>Còn ${time(left)} nữa. Trứng nằm cạnh bé ở sân nhà.</p>` : '<p>Bấm để xem bé nào chui ra.</p>'}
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

  m_farm() {
    const s = this.s, now = this.ctl.now();
    const cells = s.farm.plots.map((_, i) => {
      const st = G.plotState(s, i, now);
      if (st.status === 'locked') {
        const next = i === s.farm.open;
        return `<div class="plot locked">${ICON.lock}<b>Ô đất ${i + 1}</b>${next ? btn('open-plot', '', `Mở ${priceHtml(st.price)}`, 'buy', !G.canAfford(s, st.price)) : '<span class="muted">Mở ô trước</span>'}</div>`;
      }
      if (st.status === 'empty') return `<div class="plot">${img(IMG.icons.plot)}<b>Ô đất ${i + 1}</b><div class="seeds">${Object.entries(CROPS).map(([k, c]) => btn('plant', `${i}:${k}`, `${img(IMG.icons[k], 'mini')}${c.name} ${priceHtml(c.seed)}`, 'seed', !G.canAfford(s, c.seed))).join('')}</div></div>`;
      const c = CROPS[st.crop];
      if (st.status === 'growing') return `<div class="plot grow">${img(IMG.icons[st.crop])}<b>${c.name}</b><span class="bar teal"><i style="width:${(st.progress * 100).toFixed(1)}%"></i></span><span class="muted">Còn ${time(st.left)}</span></div>`;
      return `<div class="plot ready">${img(IMG.icons[st.crop])}<b>${c.name} đã chín!</b>${btn('harvest', i, `Thu hoạch ${c.yield}`, 'buy')}</div>`;
    }).join('');
    return `<div class="farmtop">${img(IMG.farm)}<p>Gieo hạt ở 12 luống trong nông trại lớn, chờ cây lớn rồi thu hoạch để có thức ăn cho thú. Cà rốt 1 phút, dâu rừng 3 phút, bí ngô 10 phút.</p></div><div class="plots">${cells}</div>`;
  }

  m_quests() {
    const s = this.s;
    return `<div class="list">${G.questList(s).map(q => `<div class="li">${img(IMG.icons[q.reward.gems ? 'gems' : 'coins'])}<div class="grow1"><b>${q.name}</b><span class="bar teal"><i style="width:${pct(q.have, q.goal)}%"></i></span><span class="muted">${q.have}/${q.goal} · Thưởng ${priceHtml(q.reward)}</span></div>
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
        ${tab === 'food' ? '<p class="muted">Cà rốt, dâu rừng và bí ngô không bán, bạn tự trồng ở Trang trại. Cá thì cho bé ra ao câu.</p>' : ''}`;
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
    return `<div class="letter">${img(IMG.icons.gift, 'big')}<div><h4>Chào mừng bạn đến khu vườn!</h4>
      <p>Bé Tinh Linh Hồ đã chờ bạn. Hãy cho bé ăn, chơi đùa, tắm rửa và cho bé nghỉ khi mệt. Đây là quà làm quen: ${G.rewardText(WELCOME_GIFT)}.</p>
      ${s.mail.welcome ? '<span class="chip on">Đã nhận quà</span>' : btn('claim-welcome', '', 'Nhận quà', 'big buy')}</div></div>`;
  }

  m_alerts() {
    const al = G.alerts(this.s, this.ctl.now());
    const go = { pet: 'care', farm: 'farm', egg: 'breed', quest: 'quests', event: 'events', mail: 'mail' };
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
      <div class="li"><b class="grow1">Đồ họa</b><div class="row">${[['auto', 'Tự động'], ['high', 'Đẹp'], ['low', 'Nhẹ']].map(([k, n]) => btn('quality', k, n, q === k ? 'on' : '')).join('')}</div></div>
      <p class="muted">Chọn "Nhẹ" nếu máy bị nóng hoặc giật. Đổi đồ họa sẽ tải lại khung cảnh.</p>
      <div class="li"><b class="grow1">Lưu tiến trình</b><span class="muted">${info}</span></div>
      <div class="li"><b class="grow1">Chơi lại từ đầu</b>${this.confirmReset ? btn('reset-yes', '', 'Xóa hết và chơi lại', 'danger') + btn('reset-no', '', 'Thôi') : btn('reset', '', 'Chơi lại')}</div>
      <p class="muted">Phiên bản 1.0 · Thú và cảnh vật dựng bằng 3D trong trình duyệt.</p>
      ${MODEL_CREDITS.map(c => `<p class="muted">${esc(c)}</p>`).join('')}</div>`;
  }
}
