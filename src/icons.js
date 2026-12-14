// Inline SVG icons for the interface. Each is drawn around (0,0) in a 52x52 box.
const wrap = (body, vb = '-26 -26 52 52') => `<svg viewBox="${vb}" aria-hidden="true">${body}</svg>`;
const paw = (k = 1, c = '#fff') => `<g transform="scale(${k})" fill="${c}"><ellipse cx="0" cy="6" rx="10" ry="8"/><circle cx="-11" cy="-6" r="4.5"/><circle cx="-4" cy="-12" r="4.5"/><circle cx="4" cy="-12" r="4.5"/><circle cx="11" cy="-6" r="4.5"/></g>`;
const GOLD = `<defs><linearGradient id="ig" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe17a"/><stop offset="1" stop-color="#f0a020"/></linearGradient></defs>`;

export const ICON = {
  bag: wrap(`<path d="M-8 -12 q8 -14 16 0" fill="none" stroke="#8a4f24" stroke-width="4" stroke-linecap="round"/><path d="M-18 -10 h36 l3 26 q0 6 -6 6 h-30 q-6 0 -6 -6z" fill="#e8a24a" stroke="#8a4f24" stroke-width="3" stroke-linejoin="round"/><rect x="-10" y="-2" width="20" height="12" rx="3" fill="#ffd98a" stroke="#8a4f24" stroke-width="2.5"/><circle cy="4" r="2.5" fill="#8a4f24"/>`),
  snow: wrap(`<path d="M-22 16 -7 -10 0 0 6 -6 22 16z" fill="#fff"/><path d="M-7 -10 -12 -2 -7 -4 -3 -1 0 0z M6 -6 2 0 6 -1 10 1z" fill="#bcd8ff"/><g stroke="#bcd8ff" stroke-width="2.6" stroke-linecap="round"><path d="M14 -20v12M8 -17l12 6M8 -11l12 -6"/></g>`),
  home: wrap(`<path d="M-20 -1 0 -19 20 -1" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M-14 -4v20h28v-20" fill="#fff"/><rect x="-4" y="5" width="8" height="11" rx="2" fill="#4f6fb0"/>`),
  pet: wrap(paw(1.6, '#ff8fab')),
  farm: wrap(`<path d="M-18 14h36l-4-14h-28z" fill="#a8632e"/><path d="M0 2c-2-14-14-20-22-16 4 10 12 16 22 16z" fill="#5cc46b"/><path d="M0 2c2-16 14-22 22-18-4 12-12 18-22 18z" fill="#7ed957"/>`),
  quest: wrap(`<rect x="-16" y="-18" width="32" height="38" rx="5" fill="#f3e2c3" stroke="#b07c47" stroke-width="3"/><path d="M-9 -7h18M-9 1h18M-9 9h12" stroke="#b07c47" stroke-width="3" stroke-linecap="round"/>`),
  event: wrap(`<rect x="-18" y="-6" width="36" height="26" rx="4" fill="#4f8cff"/><rect x="-20" y="-14" width="40" height="10" rx="3" fill="#6fa8ff"/><rect x="-4" y="-14" width="8" height="34" fill="#ff5a6e"/><path d="M0 -14c-8-12-18-6-10 0M0 -14c8-12 18-6 10 0" stroke="#ff5a6e" stroke-width="4" fill="none"/>`),
  shop: wrap(`<rect x="-18" y="-2" width="36" height="22" rx="3" fill="#f3e2c3"/><path d="M-22 -2l4-14h36l4 14z" fill="#ff5a6e"/><path d="M-12 -16l-2 14M0 -16v14M12 -16l2 14" stroke="#fff" stroke-width="4"/><rect x="-6" y="6" width="12" height="14" fill="#8a5a36"/>`),
  act: wrap(`<path d="M0 -20l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1z" fill="#ffd23f" stroke="#c08a10" stroke-width="2.5" stroke-linejoin="round"/>`),
  coin: wrap(`${GOLD}<circle r="20" fill="url(#ig)" stroke="#c07a10" stroke-width="3"/><circle r="11" fill="none" stroke="#c07a10" stroke-width="3"/>`),
  gem: wrap(`<path d="M-20 -6 l10 -12 h20 l10 12 l-20 24z" fill="#5ec8ff" stroke="#2a7fd0" stroke-width="3" stroke-linejoin="round"/><path d="M-20 -6h40M0 18l-8-24 8-12 8 12z" stroke="#2a7fd0" stroke-width="2" fill="none"/>`),
  bolt: wrap(`<path d="M4 -22 l-18 30 h12 l-6 24 l20 -32 h-12 z" fill="#ffd23f" stroke="#c08a10" stroke-width="3" stroke-linejoin="round"/>`),
  mail: wrap(`<rect x="-20" y="-14" width="40" height="28" rx="4" fill="#fff"/><path d="M-20 -14 l20 16 l20 -16" stroke="#1b2540" stroke-width="3" fill="none"/>`),
  bell: wrap(`<path d="M-16 10 q2-6 2-14 a14 14 0 0 1 28 0 q0 8 2 14z" fill="#fff"/><circle cx="0" cy="14" r="5" fill="#fff"/>`),
  gear: wrap(`<g fill="#fff">${[0, 45, 90, 135, 180, 225, 270, 315].map(a => `<rect x="-5" y="-21" width="10" height="12" rx="2" transform="rotate(${a})"/>`).join('')}<circle r="14"/></g><circle r="6" fill="#1b2540"/>`),
  plus: wrap(`<circle r="22" fill="#43c463" stroke="#1f7a37" stroke-width="4"/><path d="M-10 0h20M0 -10v20" stroke="#fff" stroke-width="6" stroke-linecap="round"/>`),
  paw: wrap(paw(1.1)),
  heart: wrap(`<path d="M0 20 c-30 -18 -30 -44 -12 -46 c6 0 10 4 12 8 c2 -4 6 -8 12 -8 c18 2 18 28 -12 46z" transform="translate(0 6)" fill="#ff4f8a" stroke="#fff" stroke-width="3"/>`),
  star: wrap(`${GOLD}<path d="M0 -20l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1z" fill="url(#ig)" stroke="#b86e10" stroke-width="2" stroke-linejoin="round"/>`),
  crown: wrap(`${GOLD}<path d="M-24 10 L-20 -14 L-8 -2 L0 -18 L8 -2 L20 -14 L24 10z" fill="url(#ig)" stroke="#b86e10" stroke-width="3" stroke-linejoin="round"/>`),
  lock: wrap(`<rect x="-14" y="-4" width="28" height="22" rx="5" fill="#ffd23f" stroke="#8a5a10" stroke-width="3"/><path d="M-8 -4v-6a8 8 0 0 1 16 0v6" stroke="#8a5a10" stroke-width="4" fill="none"/>`),
  close: wrap(`<path d="M-11 -11L11 11M11 -11L-11 11" stroke="#fff" stroke-width="6" stroke-linecap="round"/>`),
  pencil: wrap(`<path d="M-12 12 l3 -11 l15 -15 l8 8 l-15 15z" fill="#fff"/>`),
  sound: wrap(`<path d="M-18 -8h8l12 -10v36l-12 -10h-8z" fill="#fff"/><path d="M8 -8a10 10 0 0 1 0 16M12 -14a18 18 0 0 1 0 28" stroke="#fff" stroke-width="3" fill="none"/>`),
  music: wrap(`<path d="M-6 10V-14l20 -5v22" stroke="#fff" stroke-width="4" fill="none" stroke-linejoin="round"/><ellipse cx="-11" cy="11" rx="7" ry="5.5" fill="#fff"/><ellipse cx="9" cy="6" rx="7" ry="5.5" fill="#fff"/>`),
  drop: wrap(`<path d="M0 -20 q18 22 0 38 q-18 -16 0 -38z" fill="#5ec8ff" stroke="#fff" stroke-width="3"/>`),
  smile: wrap(`<circle r="20" fill="#ffd23f" stroke="#c08a10" stroke-width="3"/><circle cx="-7" cy="-5" r="3" fill="#5a3a10"/><circle cx="7" cy="-5" r="3" fill="#5a3a10"/><path d="M-9 5q9 9 18 0" stroke="#5a3a10" stroke-width="3" fill="none" stroke-linecap="round"/>`),
  food: wrap(`<path d="M-14 -4 a14 14 0 0 1 28 0 v6 h-28z" fill="#e58a2e"/><circle cx="-6" cy="-10" r="4" fill="#8a4f24"/><circle cx="3" cy="-12" r="4" fill="#a8632e"/><circle cx="9" cy="-6" r="4" fill="#6f3e1c"/><rect x="-18" y="2" width="36" height="8" rx="4" fill="#f3a64a"/>`),
  zzz: wrap(`<text x="0" y="10" font-size="30" font-weight="800" text-anchor="middle" fill="#8f7bff" font-family="sans-serif">Zz</text>`),
  sword: wrap(`<path d="M-16 16l22-22" stroke="#dfe6f2" stroke-width="6" stroke-linecap="round"/><path d="M-20 8l12 12" stroke="#f2c14e" stroke-width="5" stroke-linecap="round"/>`),
};
export const svgIcon = k => ICON[k] || '';
