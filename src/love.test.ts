import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
const disk = new Map<string, string>();
mock.module('react', { namedExports: { useSyncExternalStore() {} } });
mock.module('@react-native-async-storage/async-storage', { defaultExport: { getItem: async (k: string) => disk.get(k) ?? null, setItem: async (k: string, v: string) => void disk.set(k, v) } });
const V: any = await import('./love.ts');

test('câu hỏi mỗi ngày: bản thường không hỏi, bản riêng hỏi tới khi bấm Có, sang ngày thì hỏi lại', async () => {
  const mine = async () => V.parseLove('{"her":" A ","me":"B","ratio":0.75}', 'p.jpg');
  await V.loadLove(async () => null);
  assert.equal(V.due(V.getLove(), '2026-12-22'), false); // bản thường
  V.answered('2026-12-22'); assert.equal(disk.size, 0);
  await V.loadLove(async () => { throw new Error('không đọc được'); });
  assert.equal(V.getLove(), null);
  await V.loadLove(mine);
  assert.deepEqual(V.getLove(), { her: 'A', me: 'B', photo: 'p.jpg', ratio: 0.75, last: '' });
  assert.equal(V.due(V.getLove(), '2026-12-22'), true);
  V.answered('2026-12-22');
  assert.equal(V.due(V.getLove(), '2026-12-22'), false);
  await V.loadLove(mine); // tắt app mở lại
  assert.equal(V.due(V.getLove(), '2026-12-22'), false); assert.equal(V.due(V.getLove(), '2026-12-23'), true);
  disk.set('nho-tu-rieng', '{hỏng'); await V.loadLove(mine);
  assert.equal(V.due(V.getLove(), '2026-12-22'), true);
  for (const bad of ['', 'null', '{}', '<html>', '{"her":"A"}']) assert.equal(V.parseLove(bad, 'p'), null);
});
