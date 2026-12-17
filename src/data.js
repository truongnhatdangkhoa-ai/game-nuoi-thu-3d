// Game content: foods, items, crops, shop, quests, rewards, opponents.
export const FOODS = {
  kibble: { name: 'Hạt dinh dưỡng', hunger: 20, happy: 2, price: { gold: 20 } },
  // vegetables grown on the farm island
  carrot: { name: 'Cà rốt', hunger: 15, happy: 4 },
  radish: { name: 'Củ cải', hunger: 14, happy: 5 },
  cabbage: { name: 'Bắp cải', hunger: 20, happy: 4 },
  tomato: { name: 'Cà chua', hunger: 12, happy: 8 },
  berry: { name: 'Dâu tây', hunger: 12, happy: 10 },
  corn: { name: 'Bắp ngô', hunger: 22, happy: 6 },
  watermelon: { name: 'Dưa hấu', hunger: 30, happy: 16 },
  pumpkin: { name: 'Bí ngô', hunger: 32, happy: 12 },
  cake: { name: 'Bánh kem', hunger: 35, happy: 22, price: { gold: 80 } },
  fish: { name: 'Cá tươi', hunger: 22, happy: 10 },
  goldfish: { name: 'Cá chép vàng', hunger: 30, happy: 25 },
  // fruit picked in the orchard on the farm island
  apple: { name: 'Táo', hunger: 14, happy: 8 },
  orange: { name: 'Cam', hunger: 14, happy: 9 },
  peach: { name: 'Đào', hunger: 12, happy: 12 },
  mango: { name: 'Xoài', hunger: 18, happy: 10 },
  pear: { name: 'Lê', hunger: 14, happy: 8 },
  banana: { name: 'Chuối', hunger: 20, happy: 7 },
};

// The orchard on the farm island and the flower garden. Each orchard row grows one kind of fruit (ORCHARD.rows,
// from the north row to the south); each flower bed one kind of flower.
// A tree holds up to max fruit and a bed up to max flowers; one grows back every regrow seconds.
export const FRUITS = ['apple', 'orange', 'peach', 'mango', 'pear', 'banana'];
export const ORCHARD = { rows: FRUITS, perRow: 4, max: 6, regrow: 45, energy: 1, xp: 2 };
export const FLOWERS = {
  rose: { name: 'Hoa hồng đỏ' },
  pinkrose: { name: 'Hoa hồng phấn' },
  tulip: { name: 'Hoa tulip' },
  lavender: { name: 'Hoa oải hương' },
  daisy: { name: 'Hoa cúc trắng' },
  hydrangea: { name: 'Hoa cẩm tú cầu' },
  marigold: { name: 'Hoa vạn thọ' },
  cosmos: { name: 'Hoa sao nhái' },
};
export const GARDEN = { beds: ['rose', 'tulip', 'lavender', 'pinkrose', 'daisy', 'hydrangea', 'marigold', 'cosmos', 'tulip', 'rose', 'lavender', 'daisy'], max: 8, regrow: 30, energy: 1, happy: 6, xp: 1 };

// Fishing at the pond. Each cast costs player energy; w = chance weights for an ok, good or perfect pull.
export const FISHING = { energy: 4, xp: 5 };
// Rides in the amusement park. energy = the player's energy; tired = the pet's energy it uses.
export const RIDE_INFO = {
  carousel: { name: 'Ngựa gỗ xoay', energy: 3, tired: 4, happy: 18, xp: 4 },
  wheel: { name: 'Đu quay', energy: 5, tired: 3, happy: 25, xp: 6 },
  trampoline: { name: 'Bạt nhún', energy: 3, tired: 6, happy: 15, xp: 4 },
  coaster: { name: 'Tàu lượn siêu tốc', energy: 6, tired: 6, happy: 30, xp: 8 },
  slide: { name: 'Trượt nước', energy: 5, tired: 6, happy: 28, xp: 7, clean: 15 },
  pool: { name: 'Hồ bơi', energy: 4, tired: 5, happy: 20, xp: 5, clean: 25 },
  bumper: { name: 'Xe điện đụng', energy: 4, tired: 5, happy: 22, xp: 5 },
  boat: { name: 'Chèo thuyền', energy: 3, tired: 4, happy: 16, xp: 4 },
  archery: { name: 'Bắn cung', energy: 3, tired: 4, happy: 20, xp: 6 },
  board: { name: 'Trượt ván tuyết', energy: 4, tired: 5, happy: 24, xp: 6 },
  // resting on a pool lounger gives the pet energy back
  lounger: { name: 'Ghế nằm hồ bơi', energy: 1, tired: -10, happy: 10, xp: 2, msg: 'Bé nằm thư giãn trên ghế hồ bơi, khỏe hẳn ra (+10 sức lực, +10 vui vẻ)' },
  // the little playground slide in the garden, and sitting on a bench (which also rests the pet)
  minislide: { name: 'Cầu trượt nhỏ', energy: 2, tired: 2, happy: 12, xp: 3 },
  bench: { name: 'Ghế đá', energy: 0, tired: -6, happy: 5, xp: 1, msg: 'Bé ngồi nghỉ trên ghế, ngắm cảnh xung quanh (+6 sức lực, +5 vui vẻ)' },
};
export const CATCHES = [
  { id: 'small', name: 'Cá nhỏ', w: [70, 45, 25], reward: { food: { fish: 1 } } },
  { id: 'big', name: 'Cá to', w: [20, 32, 35], reward: { food: { fish: 3 } } },
  { id: 'carp', name: 'Cá chép vàng', w: [9, 20, 30], reward: { food: { goldfish: 1 } } },
  { id: 'chest', name: 'Rương kho báu', w: [1, 3, 10], reward: { gold: 150, gems: 3 } },
];

export const ITEMS = {
  soap: { name: 'Xà phòng', desc: 'Dùng để tắm cho bé', price: { gold: 30 } },
  potion: { name: 'Nước tăng lực', desc: '+60 năng lượng cho bạn', price: { gems: 10 } },
};

// What grows in the farm plots: the seed's price, how long it takes to grow (seconds) and how many come up.
// Watering a growing plot once (WATER.cut) takes off part of the time left.
export const CROPS = {
  carrot: { name: 'Cà rốt', seed: { gold: 20 }, time: 60, yield: 3, food: 'carrot' },
  radish: { name: 'Củ cải', seed: { gold: 25 }, time: 90, yield: 3, food: 'radish' },
  tomato: { name: 'Cà chua', seed: { gold: 35 }, time: 120, yield: 4, food: 'tomato' },
  cabbage: { name: 'Bắp cải', seed: { gold: 40 }, time: 150, yield: 2, food: 'cabbage' },
  berry: { name: 'Dâu tây', seed: { gold: 45 }, time: 180, yield: 4, food: 'berry' },
  corn: { name: 'Bắp ngô', seed: { gold: 55 }, time: 240, yield: 3, food: 'corn' },
  watermelon: { name: 'Dưa hấu', seed: { gold: 80 }, time: 420, yield: 2, food: 'watermelon' },
  pumpkin: { name: 'Bí ngô', seed: { gold: 90 }, time: 600, yield: 3, food: 'pumpkin' },
};
export const WATER = { cut: 0.3, xp: 1 };

// Price to open farm plots 0..5 (first two are free).
export const PLOT_PRICES = [null, null, { gold: 500 }, { gold: 1500 }, { gems: 20 }, { gems: 50 }, { gold: 3000 }, { gold: 5000 }, { gems: 80 }, { gold: 8000 }, { gems: 120 }, { gems: 160 }];
export const PLOT_COUNT = PLOT_PRICES.length;

export const PET_PRICES = {
  fire: { gold: 3000 }, leaf: { gold: 3000 }, panda: { gold: 6000 }, bunny: { gold: 6000 },
  sky: { gems: 80 }, dragon: { gems: 150 }, gold: { gems: 300 }, hamster: { gold: 2500 }, corgi: { gold: 3000 },
  pinkcat: { gold: 4000 }, blackcat: { gold: 4500 }, fox: { gems: 120 },
};

export const EXCHANGE = { gold: 1000, gems: 10 };

export const QUESTS = [
  { id: 'feed', name: 'Cho thú ăn 3 lần', goal: 3, reward: { gold: 100 } },
  { id: 'play', name: 'Chơi đùa với thú 2 lần', goal: 2, reward: { gold: 80 } },
  { id: 'bath', name: 'Tắm cho thú 1 lần', goal: 1, reward: { gold: 60 } },
  { id: 'train', name: 'Huấn luyện 2 lần', goal: 2, reward: { gems: 5 } },
  { id: 'harvest', name: 'Thu hoạch ở Đảo Nông Trại 2 lần', goal: 2, reward: { gold: 120 } },
  { id: 'fish', name: 'Câu được 2 con cá ở ao', goal: 2, reward: { gold: 100 } },
  { id: 'park', name: 'Chơi 2 trò ở khu vui chơi', goal: 2, reward: { gold: 120 } },
  { id: 'battle', name: 'Thắng 1 trận thi đấu', goal: 1, reward: { gems: 10 } },
];

export const LOGIN_REWARDS = [
  { gold: 200 }, { gold: 300 }, { gems: 5 }, { food: { cake: 2 } }, { gold: 600 }, { gems: 10 }, { gems: 30 },
];

export const WELCOME_GIFT = { gold: 500, gems: 20, food: { kibble: 5, cake: 1 }, items: { soap: 3 } };

export const OPPONENTS = [
  { id: 'easy', name: 'Thỏ Bông Hoang', pet: 'bunny', mult: 0.72, reward: { gold: 120 }, xp: 20, label: 'Dễ' },
  { id: 'normal', name: 'Hồ Lửa Lang Thang', pet: 'fire', mult: 0.98, reward: { gold: 260, gems: 2 }, xp: 35, label: 'Vừa' },
  { id: 'hard', name: 'Rồng Tím Núi Đá', pet: 'dragon', mult: 1.3, reward: { gold: 520, gems: 6 }, xp: 60, label: 'Khó' },
];

export const EVOLVE = [
  null,
  { level: 10, price: { gold: 1000, gems: 10 } }, // stage 1 -> 2
  { level: 20, price: { gold: 5000, gems: 50 } }, // stage 2 -> 3
];

export const BREED = { level: 5, price: { gold: 500 }, hatchTime: 180 };
