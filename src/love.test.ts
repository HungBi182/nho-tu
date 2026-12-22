import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
const disk = new Map<string, string>();
mock.module('react', { namedExports: { useSyncExternalStore() {} } });
mock.module('@react-native-async-storage/async-storage', { defaultExport: { getItem: async (k: string) => disk.get(k) ?? null, setItem: async (k: string, v: string) => void disk.set(k, v) } });
const V: any = await import('./love.ts');

test('câu hỏi mỗi ngày: chỉ hỏi máy đã bật, hỏi tới khi bấm Có, sang ngày thì hỏi lại', async () => {
  await V.loadLove();
  assert.equal(V.due(V.getLove(), '2026-12-22'), false); // máy khác không thấy gì
  V.setLove({ on: true });
  assert.equal(V.due(V.getLove(), '2026-12-22'), false); // chưa có tên
  V.setLove({ her: 'A', me: 'B' });
  assert.equal(V.due(V.getLove(), '2026-12-22'), true);
  V.setLove({ last: '2026-12-22' });
  assert.equal(V.due(V.getLove(), '2026-12-22'), false);
  assert.equal(V.due(V.getLove(), '2026-12-23'), true);
  V.setLove({ on: false });
  assert.equal(V.due(V.getLove(), '2026-12-23'), false);
  await V.loadLove();
  assert.equal(V.getLove().her, 'A');
  disk.set('nho-tu-rieng', '{hỏng'); await V.loadLove();
  assert.equal(typeof V.getLove().on, 'boolean');
});
