import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../src/game.js';

const T0 = Date.UTC(2026, 11, 12, 3, 0, 0);
const seq = (...xs) => { let i = 0; return () => xs[i++ % xs.length]; };

test('new game starts with one pet and some food', () => {
  const s = G.newState(T0);
  assert.deepEqual(Object.keys(s.pets), ['spirit']);
  assert.equal(s.food.kibble, 4);
});

test('needs drop over time, but not below 15 while away', () => {
  const s = G.newState(T0);
  G.tick(s, T0 + 100 * 1000);
  assert.ok(Math.abs(s.pets.spirit.hunger - 79) < 0.01);
  G.tick(s, T0 + 3 * 86400 * 1000);
  assert.equal(s.pets.spirit.hunger, 15);
  assert.equal(s.player.energy, s.player.energyMax);
});

test('feeding uses food, fills hunger and counts for the quest', () => {
  const s = G.newState(T0); s.pets.spirit.hunger = 40;
  const r = G.act(s, 'feed', T0, 'kibble');
  assert.ok(r.ok); assert.equal(s.food.kibble, 3); assert.equal(s.pets.spirit.hunger, 60);
  assert.equal(s.quests.progress.feed, 1);
  s.food = { kibble: 0 };
  assert.equal(G.act(s, 'feed', T0).ok, false);
});

test('play costs energy and is refused when tired', () => {
  const s = G.newState(T0);
  assert.ok(G.act(s, 'play', T0).ok);
  assert.equal(s.player.energy, 112);
  s.pets.spirit.energy = 5;
  assert.equal(G.act(s, 'play', T0).ok, false);
});

test('sleeping blocks actions and restores energy', () => {
  const s = G.newState(T0); s.pets.spirit.energy = 10;
  assert.ok(G.act(s, 'rest', T0).ok);
  assert.equal(G.act(s, 'play', T0 + 1000).ok, false);
  G.tick(s, T0 + 30000);
  assert.ok(s.pets.spirit.energy > 40, 'energy ' + s.pets.spirit.energy);
  assert.ok(G.act(s, 'play', T0 + 31000).ok);
});

test('pet levels up from xp', () => {
  const s = G.newState(T0); s.player.energy = 1000; s.player.energyMax = 1000;
  for (let i = 0; i < 12; i++) { s.pets.spirit.energy = 100; s.pets.spirit.hunger = 100; G.act(s, 'train', T0); }
  assert.ok(s.pets.spirit.level >= 2);
});

test('farm: plant, wait, harvest', () => {
  const s = G.newState(T0);
  assert.ok(G.plant(s, 0, 'carrot', T0).ok);
  assert.equal(s.player.gold, 280);
  assert.equal(G.harvest(s, 0, T0 + 30000).ok, false);
  assert.ok(G.harvest(s, 0, T0 + 61000).ok);
  assert.equal(s.food.carrot, 3);
  assert.equal(G.plotState(s, 2, T0).status, 'locked');
  s.player.gold = 600; assert.ok(G.openPlot(s, T0).ok); assert.equal(s.farm.open, 3);
});
test('farm: watering cuts the time left once, and the farm view shows every plot and tree', () => {
  const s = G.newState(T0);
  assert.equal(G.waterPlot(s, 0, T0).ok, false);
  assert.ok(G.plant(s, 0, 'watermelon', T0).ok);
  const left0 = G.plotState(s, 0, T0).left;
  assert.ok(G.waterPlot(s, 0, T0).ok);
  const st = G.plotState(s, 0, T0);
  assert.ok(st.watered && st.left < left0 * 0.75, 'watering did not speed it up');
  assert.equal(G.waterPlot(s, 0, T0).ok, false);
  const v = G.farmView(s, T0);
  assert.equal(v.plots.length, 12); assert.equal(v.fruit.length, 24); assert.equal(v.open, 2);
  assert.equal(v.plots[0].status, 'growing'); assert.equal(v.plots[1].status, 'empty'); assert.equal(v.plots[5].status, 'locked');
  assert.ok(G.harvest(s, 0, T0 + st.left + 10).ok); assert.equal(s.food.watermelon, 2);
});

test('quests reset each day and pay out once', () => {
  const s = G.newState(T0); s.pets.spirit.hunger = 0; s.food.kibble = 9;
  for (let i = 0; i < 3; i++) G.act(s, 'feed', T0, 'kibble');
  const g = s.player.gold;
  assert.ok(G.claimQuest(s, 'feed', T0).ok); assert.equal(s.player.gold, g + 100);
  assert.equal(G.claimQuest(s, 'feed', T0).ok, false);
  G.tick(s, T0 + 86400000);
  assert.equal(G.questList(s).find(q => q.id === 'feed').have, 0);
});

test('login rewards follow a streak', () => {
  const s = G.newState(T0);
  assert.ok(G.claimLogin(s, T0).ok); assert.equal(s.player.gold, 500);
  assert.equal(G.claimLogin(s, T0 + 1000).ok, false);
  assert.ok(G.claimLogin(s, T0 + 86400000).ok); assert.equal(s.player.gold, 800);
  assert.equal(G.loginState(s, T0 + 2 * 86400000).index, 2);
  assert.equal(G.loginState(s, T0 + 5 * 86400000).index, 0);
});

test('evolve needs level and price', () => {
  const s = G.newState(T0);
  assert.equal(G.evolve(s, T0).ok, false);
  s.pets.spirit.level = 10; s.player.gold = 2000; s.player.gems = 20;
  assert.ok(G.evolve(s, T0).ok); assert.equal(s.pets.spirit.stage, 2);
});

test('breeding makes an egg that hatches into a missing pet', () => {
  const s = G.newState(T0); s.player.gold = 9000; s.player.gems = 0;
  G.buyPet(s, 'fire', T0);
  s.pets.spirit.level = 5; s.pets.fire.level = 5;
  assert.ok(G.breed(s, 'fire', T0, () => 0).ok);
  assert.equal(G.hatch(s, T0 + 1000).ok, false);
  const r = G.hatch(s, T0 + 181000);
  assert.ok(r.ok); assert.ok(s.pets[r.pet]); assert.equal(Object.keys(s.pets).length, 3);
});

test('battle is decided by power and pays on a win', () => {
  const s = G.newState(T0); s.pets.spirit.power = 200;
  const r = G.battle(s, 'easy', T0, seq(0.5));
  assert.ok(r.ok && r.win); assert.equal(s.stats.wins, 1); assert.equal(s.player.gold, 420);
  const s2 = G.newState(T0);
  const r2 = G.battle(s2, 'hard', T0, seq(0.5));
  assert.equal(r2.win, false);
});

test('old or broken saves are repaired', () => {
  const s = G.migrate({ player: { gold: 5 }, pets: { fire: { level: 3 }, bogus: {} }, active: 'spirit', gifts: { hamster: true } }, T0);
  assert.equal(s.player.gold, 5); assert.equal(s.player.energyMax, 120);
  assert.deepEqual(Object.keys(s.pets), ['fire']); assert.equal(s.active, 'fire');
  assert.equal(s.pets.fire.hunger, 80);
});

test('older saves get the hamster once, new games buy it', () => {
  const s = G.migrate({ pets: { spirit: { level: 4 } }, active: 'spirit' }, T0);
  assert.deepEqual(Object.keys(s.pets).sort(), ['hamster', 'spirit']); assert.equal(s.active, 'hamster'); assert.equal(s.newPetGift, 'hamster');
  delete s.newPetGift; s.pets = { spirit: s.pets.spirit }; s.active = 'spirit';
  const again = G.migrate(JSON.parse(JSON.stringify(s)), T0);
  assert.deepEqual(Object.keys(again.pets), ['spirit']);
  const fresh = G.migrate(JSON.parse(JSON.stringify(G.newState(T0))), T0);
  assert.deepEqual(Object.keys(fresh.pets), ['spirit']);
  assert.ok(G.PET_IDS.includes('hamster'));
});

test('fishing costs energy and lands a catch', async () => {
  const G = await import('../src/game.js');
  const t0 = Date.UTC(2026, 11, 12, 3);
  const s = G.newState(t0);
  const e0 = s.player.energy;
  assert.equal(G.castLine(s, t0).ok, true);
  assert.equal(Math.round(s.player.energy), e0 - 4);
  const miss = G.landFish(s, -1, t0);
  assert.equal(miss.catch, null);
  assert.equal(s.quests.progress.fish || 0, 0);
  const r = G.landFish(s, 2, t0, () => 0);
  assert.equal(r.catch, 'small');
  assert.equal(s.food.fish, 1);
  assert.equal(s.quests.progress.fish, 1);
  const chest = G.landFish(s, 2, t0, () => 0.9999);
  assert.equal(chest.catch, 'chest');
  s.player.energy = 1;
  assert.equal(G.castLine(s, t0).ok, false);
  s.player.energy = 50; s.sleepUntil = t0 + 10000;
  assert.equal(G.castLine(s, t0).ok, false);
});

test('fish can be fed to the pet', async () => {
  const G = await import('../src/game.js');
  const t0 = Date.UTC(2026, 11, 12, 3);
  const s = G.newState(t0);
  s.food.goldfish = 1; s.pets.spirit.hunger = 40;
  const r = G.act(s, 'feed', t0, 'goldfish');
  assert.equal(r.ok, true);
  assert.equal(s.food.goldfish, 0);
  assert.ok(s.pets.spirit.hunger > 60);
});

test('rides in the park spend energy, cheer the pet up and count for the quest', () => {
  const s = G.newState(T0), p = G.activePet(s);
  p.happy = 50; const e0 = s.player.energy, pe0 = p.energy;
  const r = G.ride(s, 'wheel', T0);
  assert.ok(r.ok, r.msg);
  assert.equal(s.player.energy, e0 - 5);
  assert.equal(p.happy, 75);
  assert.ok(p.energy < pe0);
  assert.equal(s.quests.progress.park, 1);
  s.player.energy = 1;
  assert.equal(G.canRide(s, 'carousel', T0).ok, false);
  assert.equal(G.ride(s, 'nope', T0).ok, false);
  s.player.energy = 50; s.sleepUntil = T0 + 60000;
  assert.match(G.canRide(s, 'trampoline', T0).msg, /ngủ/);
});

test('the roller coaster, water slide and pool are rides; the water ones wash the pet', () => {
  const s = G.newState(T0), p = G.activePet(s);
  s.player.energy = 50; p.energy = 100; p.clean = 40; p.happy = 20;
  assert.ok(G.ride(s, 'coaster', T0).ok);
  assert.equal(p.clean, 40);
  assert.equal(p.happy, 50);
  assert.ok(G.ride(s, 'pool', T0).ok);
  assert.equal(p.clean, 65);
  assert.ok(G.ride(s, 'slide', T0).ok);
  assert.equal(p.clean, 80);
  assert.equal(s.quests.progress.park, 3);
});

test('a fruit tree gives six fruit, then grows one back every 45 seconds', () => {
  const s = G.newState(T0); s.player.energy = 50;
  const kind = G.fruitKind(0);
  for (let k = 0; k < 6; k++) assert.equal(G.pickFruit(s, 0, T0 + k).ok, true);
  assert.equal(s.food[kind], 6);
  assert.equal(G.pickFruit(s, 0, T0 + 10).ok, false);
  assert.equal(G.fruitLeft(s, 0, T0 + 46000), 1);
  assert.equal(G.fruitLeft(s, 0, T0 + 6 * 45000 + 10), 6);
  assert.equal(G.fruitKind(6), 'orange');
});

test('picking a flower cheers the pet up and the bed blooms again', () => {
  const s = G.newState(T0); s.player.energy = 50;
  const p = G.activePet(s); p.happy = 50;
  const r = G.pickFlower(s, 0, T0);
  assert.equal(r.ok, true);
  assert.ok(p.happy > 50);
  assert.equal(G.flowerLeft(s, 0, T0), 7);
  assert.equal(G.flowerLeft(s, 0, T0 + 31000), 8);
});

test('an old save gets the orchard and the flower garden', () => {
  const s = G.newState(T0); delete s.garden;
  const m = G.migrate(JSON.parse(JSON.stringify(s)), T0);
  assert.deepEqual(m.garden, { trees: {}, beds: {} });
});

test('every pet but the starter has a shop price', async () => {
  const { PETS } = await import('../src/pets.js');
  const { PET_PRICES } = await import('../src/data.js');
  const s = G.newState(0);
  for (const p of PETS) if (!s.pets[p.id]) assert.ok(PET_PRICES[p.id], `${p.id} has no price`);
});
