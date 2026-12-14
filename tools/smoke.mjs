// Opens dist/index.html in jsdom (no WebGL there, so the game uses its 2D fallback),
// clicks through every window and care action, and fails on any script error.
import { JSDOM, VirtualConsole } from 'jsdom';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8');
const errors = [];
const vc = new VirtualConsole();
vc.on('jsdomError', e => /getContext/.test(e.message) || errors.push('jsdom: ' + (e.detail?.stack || e.message)));
vc.on('error', (...a) => /WebGL context/.test(a.join(' ')) || errors.push('console.error: ' + a.join(' ')));
const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc, url: 'https://example.test/' });
const { window } = dom; const d = window.document;
window.addEventListener('error', e => errors.push('window: ' + e.message));
const wait = ms => new Promise(r => setTimeout(r, ms));
await wait(1500);
const click = (act, arg) => {
  const sel = `[data-act="${act}"]` + (arg != null ? `[data-arg="${arg}"]` : '');
  const el = d.querySelector(sel);
  if (!el) { errors.push('missing button ' + sel); return false; }
  el.click(); return true;
};
const log = [];
log.push('ready=' + d.body.classList.contains('ready') + ' no3d=' + d.body.classList.contains('no3d'));
log.push('gold=' + d.getElementById('gold')?.textContent + ' pet=' + d.getElementById('petName')?.textContent);
// the welcome mail opens for a new player
log.push('first modal=' + d.getElementById('mTitle').textContent);
for (const b of d.querySelectorAll('#mBody [data-act]')) { if (/claim/i.test(b.dataset.act)) { b.click(); log.push('clicked ' + b.dataset.act); break; } }
await wait(50);
click('close');
for (const k of ['feed', 'play', 'bath', 'train']) {
  click('action', k); await wait(30);
  const pick = d.querySelector('#picker:not(.hidden) .fchip:not([disabled])');
  if (pick) { pick.click(); log.push(k + ': picked ' + pick.dataset.arg); }
  log.push(k + ' toast: ' + [...d.querySelectorAll('.toast')].map(t => t.textContent).pop());
}
const windows = ['profile', 'pets', 'care', 'activities', 'evolve', 'breed', 'battle', 'quests', 'events', 'shop', 'shop:pets', 'shop:exchange', 'bag', 'mail', 'alerts', 'settings'];
const VIA = { breed: 'activities', battle: 'activities', evolve: 'activities', care: 'activities', 'shop:pets': 'shop:exchange' };
const openW = w => { if (VIA[w] && !d.querySelector(`#hud [data-act="open"][data-arg="${w}"]`)) { click('open', VIA[w]); if (w.startsWith('shop:')) { d.querySelector(`[data-act="tab"][data-arg="${w}"]`)?.click(); return true; } } return click('open', w); };
for (const w of windows) {
  if (!openW(w)) continue;
  await wait(20);
  const t = d.getElementById('mTitle').textContent;
  const n = d.querySelectorAll('#mBody [data-act]').length;
  log.push(`window ${w}: "${t}" ${n} buttons`);
  click('close'); await wait(10);
}
click('open', 'shop'); await wait(20); d.querySelector('[data-act="tab"][data-arg="shop:items"]').click(); await wait(20);
log.push('shop items tab: ' + d.querySelectorAll('#mBody [data-act="buy"]').length + ' buy buttons'); click('close');
// the bag: use a food from it
click('open', 'bag'); await wait(20); { const f = d.querySelector('#mBody [data-act="feed"]'); if (f) { f.click(); await wait(20); log.push('bag feed: ' + [...d.querySelectorAll('.toast')].map(t => t.textContent).pop()); } } click('close');
// home island controls exist
log.push('joystick=' + !!d.getElementById('joy') + ' side buttons=' + d.querySelectorAll('.side .sb').length + ' cam buttons=' + d.querySelectorAll('.cam button').length);
// test panel: every shortcut runs
click('open', 'test'); await wait(20);
const devs = [...d.querySelectorAll('#mBody [data-act="dev"]')].map(b => b.dataset.arg);
for (const k of devs) { click('dev', k); await wait(5); }
log.push('test panel: ' + devs.length + ' buttons, gold=' + d.getElementById('gold')?.textContent + ' last toast: ' + [...d.querySelectorAll('.toast')].map(t => t.textContent).pop());
click('close');
// music on/off and volume
click('music'); await wait(10); log.push('music toggle: ' + [...d.querySelectorAll('.toast')].map(t => t.textContent).pop() + ' muted=' + d.getElementById('musicbtn').classList.contains('muted-btn'));
click('open', 'settings'); await wait(10); click('music-vol', '1'); await wait(10); log.push('music vol: ' + d.querySelector('#mBody [data-act="music-vol"].on')?.textContent); click('close');
// battle: fight
openW('battle'); await wait(20);
const fight = d.querySelector('#mBody [data-act="battle"]');
if (fight) { fight.click(); await wait(100); log.push('fight toast: ' + ([...d.querySelectorAll('.toast')].map(t => t.textContent).pop() || '')); await wait(9000); log.push('fight end: ' + (d.getElementById('fightEnd')?.textContent || '(none)')); }
click('close');
click('action', 'rest'); await wait(30); log.push('rest toast: ' + [...d.querySelectorAll('.toast')].map(t => t.textContent).pop());
await wait(5200);
log.push('saved=' + !!window.localStorage.getItem('game-nuoi-thu-3d.save.v1'));
console.log(log.join('\n'));
if (errors.length) { console.log('\nERRORS:\n' + errors.join('\n')); process.exit(1); }
console.log('\nOK, no script errors');
window.close();
process.exit(0);
