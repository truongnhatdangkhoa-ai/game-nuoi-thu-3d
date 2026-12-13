// TEST ONLY: a panel of shortcuts to try every feature quickly. To remove it later, delete this file and
// every line marked "TEST:" in ui.js, main.js and style.css.
import * as G from './game.js';
import { FOODS, ITEMS, CROPS, QUESTS } from './data.js';

export const DEV_ACTIONS = [
  ['rich', 'Thêm 100.000 vàng và 1.000 đá quý'],
  ['energy', 'Đầy năng lượng người chơi'],
  ['needs', 'Bé no, vui, sạch, khỏe và thức dậy'],
  ['level5', 'Bé lên 5 cấp'],
  ['level20', 'Bé lên cấp 20 (đủ tiến hóa)'],
  ['evolve', 'Bé tiến hóa ngay một bậc'],
  ['player5', 'Người chơi lên 5 cấp'],
  ['pets', 'Mở khóa tất cả thú'],
  ['plots', 'Mở hết 12 ô đất'],
  ['plant', 'Gieo kín ruộng và cho chín ngay'],
  ['ripen', 'Cây đang trồng chín ngay'],
  ['food', 'Thêm 10 mỗi món ăn và vật phẩm'],
  ['egg', 'Có trứng sẵn sàng nở ngay'],
  ['quests', 'Hoàn thành mọi nhiệm vụ hôm nay'],
  ['login', 'Nhận lại quà đăng nhập hôm nay'],
];

export function devRun(s, key, now) {
  const p = G.activePet(s), pl = s.player;
  switch (key) {
    case 'rich': pl.gold += 100000; pl.gems += 1000; return 'Đã thêm 100.000 vàng và 1.000 đá quý';
    case 'energy': pl.energy = pl.energyMax; return 'Năng lượng đã đầy';
    case 'needs': Object.assign(p, { hunger: 100, happy: 100, clean: 100, energy: 100 }); s.sleepUntil = 0; return 'Bé khỏe re và đã thức';
    case 'level5': p.level += 5; p.xp = 0; p.power += 15; return `Bé lên cấp ${p.level}`;
    case 'level20': if (p.level < 20) { p.power += (20 - p.level) * 3; p.level = 20; p.xp = 0; } return 'Bé đã ở cấp 20';
    case 'evolve': if (p.stage >= 3) return 'Bé đã tiến hóa tối đa'; p.stage++; p.power += 20; return `Bé tiến hóa lên bậc ${p.stage}`;
    case 'player5': pl.level += 5; pl.xp = 0; pl.energyMax = 120 + Math.floor(pl.level / 5) * 10; return `Người chơi lên cấp ${pl.level}`;
    case 'pets': for (const id of G.PET_IDS) if (!s.pets[id]) s.pets[id] = G.newPet(); return 'Đã có đủ tất cả thú';
    case 'plots': s.farm.open = s.farm.plots.length; return 'Đã mở hết ô đất';
    case 'plant': {
      const kinds = Object.keys(CROPS);
      for (let i = 0; i < s.farm.open; i++) { const k = s.farm.plots[i]?.crop || kinds[i % kinds.length]; s.farm.plots[i] = { crop: k, at: now - CROPS[k].time * 1000 - 1000 }; }
      return 'Ruộng đã kín cây chín';
    }
    case 'ripen': { let n = 0; for (const pt of s.farm.plots) if (pt) { pt.at = now - CROPS[pt.crop].time * 1000 - 1000; n++; } return n ? `${n} ô cây đã chín` : 'Chưa có ô nào đang trồng'; }
    case 'food': for (const k of Object.keys(FOODS)) s.food[k] = (s.food[k] || 0) + 10; for (const k of Object.keys(ITEMS)) s.items[k] = (s.items[k] || 0) + 10; return 'Đã thêm đồ ăn và vật phẩm';
    case 'egg': {
      const missing = G.PET_IDS.filter(id => !s.pets[id]);
      s.egg = s.egg ? { ...s.egg, readyAt: now - 1000 } : { pet: missing[0] || null, readyAt: now - 1000 };
      return 'Trứng sẵn sàng nở ở sân nhà';
    }
    case 'quests': for (const q of QUESTS) s.quests.progress[q.id] = q.goal; s.quests.claimed = {}; return 'Mọi nhiệm vụ đã xong, vào Nhiệm vụ để nhận thưởng';
    case 'login': s.login.lastDay = ''; return 'Vào Sự kiện để nhận quà hôm nay';
    default: return '';
  }
}
