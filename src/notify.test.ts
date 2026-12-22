import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import { registerHooks } from 'node:module';
registerHooks({ resolve: (s, c, n) => n(s.startsWith('./') && !s.endsWith('.ts') ? s + '.ts' : s, c) });
const sched = new Map<string, any>(), disk = new Map<string, string>();
let log: any[] = [], respond: any, appChange: any, last: any = null;
// Giống CategoriesModule.swift: đọc danh sách, chờ, rồi ghi đè cả danh sách. Gọi song song thì mất bớt.
let categories: string[] = [];
const setCategory = async (id: string) => {
  const current = categories;
  await new Promise((r) => setTimeout(r, 5));
  categories = [...current.filter((x) => x !== id), id];
};
mock.module('react-native', { namedExports: { Platform: { OS: 'ios' }, AppState: { addEventListener: (_: any, f: any) => ((appChange = f), { remove() {} }) } } });
mock.module('@react-native-async-storage/async-storage', { defaultExport: { getItem: async (k: string) => disk.get(k) ?? null, setItem: async (k: string, v: string) => void disk.set(k, v) } });
mock.module('react', { namedExports: { useSyncExternalStore() {} } });
mock.module('expo', { namedExports: { requireOptionalNativeModule: () => ({ read: () => log, drop: (n: number) => (log = log.slice(n)) }) } });
mock.module('expo-notifications', { namedExports: {
  DEFAULT_ACTION_IDENTIFIER: 'def', SchedulableTriggerInputTypes: { DATE: 'date', TIME_INTERVAL: 'ti' },
  getPermissionsAsync: async () => ({ granted: true }), requestPermissionsAsync: async () => ({ granted: true }),
  cancelAllScheduledNotificationsAsync: async () => sched.clear(), cancelScheduledNotificationAsync: async (i: string) => void sched.delete(i),
  scheduleNotificationAsync: async (r: any) => void sched.set(r.identifier, r),
  setNotificationHandler() {}, setNotificationCategoryAsync: setCategory, addNotificationResponseReceivedListener: (f: any) => ((respond = f), { remove() {} }),
  getLastNotificationResponse: () => last, clearLastNotificationResponse: () => (last = null) } });
const wait = (ms = 50) => new Promise((r) => setTimeout(r, ms));
test('thông báo', async () => {
  const L: any = await import('./logic.ts'), S: any = await import('./store.ts'), N: any = await import('./notify.ts');
  await S.load();
  await S.update((s: any) => ({ ...L.withSamples(s), opt: { ...s.opt, on: true } }));
  // app bị tắt, người dùng đã chấm 3 lần trên màn hình khóa; rồi chạm một thông báo để mở app
  log = [{ id: 1, g: 0 }, { id: 1, g: 0 }, { id: 2, g: 1 }];
  last = { actionIdentifier: 'def', notification: { date: 1, request: { identifier: 'slot-0', content: { data: { wordId: 3 } } } } };
  sched.set('again-1', {});
  const opened: number[] = [];
  N.startNotifications((id: number) => opened.push(id));
  await wait();
  assert.deepEqual([...categories].sort(), ['graded', 'word']);
  const w = (id: number) => S.get().words.find((x: any) => x.id === id);
  assert.deepEqual(w(1).h, [0, 0]); assert.deepEqual(w(2).h, [1]); assert.equal(log.length, 0); assert.deepEqual(opened, [3]);
  assert.deepEqual(L.revive(disk.get('nho-tu-v1')!).words.find((x: any) => x.id === 1).h, [0, 0]);
  assert.equal(sched.size, 57); assert.ok(sched.has('again-1'));
  assert.equal(typeof sched.get('slot-0').content.data.wordId, 'number');
  // câu ví dụ là gợi ý trên thông báo, kèm vị trí từ để khung nhấn giữ đóng khung
  for (const { content: c } of [...sched.values()].filter((x) => x.content?.data.ex)) {
    assert.equal(c.body, c.data.ex);
    assert.ok(c.data.len > 0 && c.data.at + c.data.len <= c.data.ex.length, c.title);
  }
  assert.ok([...sched.values()].some((x) => x.content?.data.ex));
  // chấm khi app đang mở: phần native đã ghi, JS chỉ đọc, không cộng hai lần
  log = [{ id: 2, g: 1 }];
  respond({ actionIdentifier: 'remember', notification: { date: 2, request: { identifier: 'slot-1', content: { data: { wordId: 2 } } } } });
  await wait();
  assert.deepEqual(w(2).h, [1, 1]);
  // đổi rồi rời app ngay: lịch được cập nhật liền
  await S.update((s: any) => ({ ...s, opt: { ...s.opt, on: false } }));
  appChange('background'); await wait();
  assert.equal(sched.size, 0);
});
