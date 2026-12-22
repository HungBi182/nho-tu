import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as L from './logic.ts';

const mk = (n: number, h: L.Grade[][] = []): L.State => {
  let s = L.defaults();
  for (let i = 0; i < n; i++) s = L.put(s, { en: 'w' + i, vi: 'n' + i, ex: '', day: '2026-12-21' });
  s.words = s.words.map((w) => ({ ...w, h: h[w.id - 1] ?? [] }));
  s.opt.on = true;
  return s;
};
const lcg = (seed = 7) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

test('quên nhiều hơn thì nặng hơn; nhớ liên tiếp thì nhẹ dần nhưng không về 0', () => {
  const [a, b, c, d, e] = mk(5, [[0, 0, 0], [0], [], [0, 0, 0, 1], [1, 1, 1, 1, 1, 1]]).words.sort((x, y) => x.id - y.id).map(L.weight);
  assert.ok(a > b && b > c && c > d && d > e && e > 0, [a, b, c, d, e].join());
});

test('từ hay quên hiện nhiều hơn hẳn từ đã nhớ', () => {
  const s = mk(2, [[0, 0, 0, 0], [1, 1]]);
  const r = lcg();
  let hits = 0;
  for (let i = 0; i < 2000; i++) if (L.pick(s.words, [], r)!.id === 1) hits++;
  assert.ok(hits > 1800, String(hits));
});

test('lịch: đủ 56, tăng dần, ở tương lai, trong khung giờ, đúng số lần mỗi ngày', () => {
  const s = mk(8);
  const now = new Date(2026, 11, 21, 12, 0);
  const x = L.schedule(s, now, lcg());
  assert.equal(x.length, L.MAX_SLOTS);
  assert.ok(L.MAX_SLOTS <= 64);
  x.forEach((v, i) => {
    assert.ok(v.at > now && (!i || v.at > x[i - 1].at));
    const m = v.at.getHours() * 60 + v.at.getMinutes();
    assert.ok(m >= 8 * 60 && m <= 21 * 60);
  });
  assert.equal(x.filter((v) => L.iso(v.at) === '2026-12-22').length, 15);
});

test('lịch: không lặp ba từ vừa hiện, và vẫn chạy khi chỉ có một từ', () => {
  const x = L.schedule(mk(6, [[0, 0, 0, 0, 0]]), new Date(2026, 11, 21, 7), lcg()).map((v) => v.word.id);
  x.forEach((id, i) => assert.ok(!x.slice(Math.max(0, i - 3), i).includes(id)));
  assert.equal(L.schedule(mk(1), new Date(2026, 11, 21, 7), lcg()).length, 56);
});

test('lịch: trống khi tắt hoặc chưa có từ; mức 30 lần mỗi ngày vẫn hợp lệ', () => {
  const off = mk(3);
  off.opt.on = false;
  assert.equal(L.schedule(off).length, 0);
  assert.equal(L.schedule(mk(0)).length, 0);
  const s = mk(3);
  s.opt.per = 30;
  assert.equal(new Set(L.slotMinutes(s.opt)).size, 30);
  assert.equal(L.schedule(s).length, 56);
});

test('lượt ôn: từ quên quay lại, trả lời đúng lần sau không tính là nhớ', () => {
  let x: L.Session = { queue: [1, 2, 3, 4, 5], total: 5, first: {} };
  let r = L.answer(x, 0);
  assert.deepEqual(r.next.queue, [2, 3, 4, 1, 5]);
  assert.equal(r.record, 0);
  assert.equal(L.doneCount(r.next), 0);
  x = r.next;
  for (let i = 0; i < 3; i++) x = L.answer(x, 1).next;
  r = L.answer(x, 1);
  assert.equal(r.id, 1);
  assert.equal(r.record, null);
  assert.equal(r.next.first[1], 0);
  r = L.answer(r.next, 1);
  assert.equal(r.next.queue.length, 0);
  assert.equal(L.doneCount(r.next), 5);
  // thẻ cuối cùng bị quên vẫn phải quay lại
  assert.deepEqual(L.answer({ queue: [9], total: 1, first: {} }, 0).next.queue, [9]);
});

test('thêm, sửa, trùng, thiếu', () => {
  const s = mk(1);
  const d = { en: ' W0 ', vi: 'x', ex: '', day: '2026-12-21' };
  assert.equal(L.check(s, d)?.field, 'en');
  assert.equal(L.check(s, d, 1), null);
  assert.equal(L.check(s, { ...d, en: 'new', vi: ' ' })?.field, 'vi');
  assert.equal(L.check(s, { ...d, en: '' })?.field, 'en');
  const t = L.put(s, d, 1);
  assert.equal(t.words[0].en, 'W0');
  assert.equal(t.words.length, 1);
});

test('chuỗi ngày', () => {
  const now = new Date(2026, 0, 2);
  assert.equal(L.streak(['2025-12-31', '2026-01-01'], now), 2);
  assert.equal(L.streak(['2025-12-31', '2026-01-01', '2026-01-02'], now), 3);
  assert.equal(L.streak(['2025-12-31'], now), 0);
});

test('đọc dữ liệu cũ thiếu trường, không trùng id', () => {
  const s = L.revive(JSON.stringify({ words: [{ id: 9, en: 'a', vi: 'b', ex: '', day: '2026-01-01', h: [] }], opt: { per: 6 } }));
  assert.equal(s.n, 10);
  assert.equal(s.opt.per, 6);
  assert.equal(s.opt.to, 21);
  assert.equal(L.withSamples(s).words.length, 6);
});

test('lượt ôn: 3 trong 10 thẻ cho từ mới nhất chưa ôn, thiếu thì bù theo mức hay quên', () => {
  const w = (id: number, day: string, h: number[]) => ({ id, en: `w${id}`, vi: 'x', ex: '', day, h }) as any;
  const hard = Array.from({ length: 40 }, (_, i) => w(i + 1, '2026-12-22', [0, 0, 0, 0, 0]));
  const fresh = [w(50, '2026-12-01', []), w(51, '2026-12-20', []), w(52, '2026-12-22', []), w(53, '2026-12-22', []), w(54, '2026-11-01', [])];
  for (let i = 0; i < 200; i++) {
    const { queue, total } = L.begin([...hard, ...fresh], 10);
    assert.equal(total, 10); assert.equal(new Set(queue).size, 10);
    for (const id of [53, 52, 51]) assert.ok(queue.includes(id));
  }
  assert.equal(L.begin(hard, 10).total, 10); // không có từ mới
  assert.equal(L.begin(fresh, 10).total, 5); // toàn từ mới, ít hơn một lượt
  assert.equal(L.begin([fresh[0]], 1).total, 1);
});
