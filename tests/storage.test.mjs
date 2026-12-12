import test from 'node:test';
import assert from 'node:assert/strict';

function fakeClaude(stored, { cachedEmptyFirst = false } = {}) {
  const writes = [];
  let calls = 0;
  const doc = path => ({
    path,
    async get() {
      calls++;
      if (cachedEmptyFirst && calls === 1) return { exists: false, metadata: { fromCache: true }, data: () => undefined };
      return stored ? { exists: true, metadata: { fromCache: false }, data: () => stored } : { exists: false, metadata: { fromCache: false }, data: () => undefined };
    },
    async set(v) { writes.push({ path, v }); },
  });
  globalThis.window = { claude: { use: async n => n === 'db' ? { doc } : n === 'user' ? { id: async () => 'u1' } : null } };
  return writes;
}
const tick = () => new Promise(r => setTimeout(r, 10));

test('cloud save reads first, then writes to the player\'s private document', async () => {
  const writes = fakeClaude(null);
  const { cloudSave } = await import('../src/storage.js?a');
  const c = cloudSave();
  c.save({ a: 1 }); await tick();
  assert.equal(writes.length, 0, 'no write before the cloud copy was read');
  assert.equal(await c.load(), null);
  c.save({ a: 1 }); await tick();
  assert.equal(writes.length, 1);
  assert.equal(writes[0].path, 'data/users/u1/save');
  assert.deepEqual(JSON.parse(writes[0].v.json), { a: 1 });
  c.save({ a: 1 }); await tick();
  assert.equal(writes.length, 1, 'unchanged state is not written again');
});

test('cloud save returns the stored game', async () => {
  fakeClaude({ json: JSON.stringify({ lastTick: 5 }), savedAt: 1 }, { cachedEmptyFirst: true });
  const { cloudSave } = await import('../src/storage.js?b');
  const c = cloudSave();
  assert.deepEqual(await c.load(), { lastTick: 5 });
});

test('no Claude page: cloud save stays off', async () => {
  globalThis.window = {};
  const { cloudSave } = await import('../src/storage.js?c');
  const c = cloudSave();
  assert.equal(await c.load(), null);
  assert.equal(c.on, false);
});
