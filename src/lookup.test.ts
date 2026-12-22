import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
registerHooks({ resolve: (s, c, n) => n(s.startsWith('./') && !s.endsWith('.ts') ? s + '.ts' : s, c) });
const K: any = await import('./lookup.ts'), B: any = await import('./backup.ts'), L: any = await import('./logic.ts');
const day = '2026-12-22';

test('đọc câu trả lời của AI: lọc trường sai dạng, không văng lỗi', () => {
  assert.deepEqual(K.readCheck({ fix: 'Suppose  to be', senses: [{ vi: 'phải', ex: 5 }, { vi: '' }, null] }, 'suppose to be'), { fix: '', senses: [{ vi: 'phải', ex: '', tr: '', pos: '' }] });
  assert.equal(K.readCheck({ fix: 'supposed to be' }, 'suppose to be').fix, 'supposed to be');
  for (const bad of [null, 5, 'x', [], { senses: 'x', alt: 3, learn: {} }]) {
    assert.deepEqual(K.readCheck(bad, 'a'), { fix: '', senses: [] });
    assert.equal(K.readLine(bad), null); assert.equal(K.readSay(bad), null); assert.equal(K.readExplain(bad), null);
  }
  const say = K.readSay({ pick: 'lạ', daily: { en: 'Hi', learn: [{ en: 'a', vi: 'b' }, { en: 'c' }] }, formal: { en: 'Hello' } });
  assert.equal(say.pick, 'daily'); assert.equal(say.daily.learn.length, 1); assert.deepEqual(say.formal.learn, []); assert.equal(say.avoid.en, '');
});

test('câu ví dụ AI đưa lúc thêm từ được đánh dấu là của AI', () => {
  const s = L.put(L.defaults(), { en: 'a', vi: 'b', ex: 'A one.', day, auto: true });
  assert.equal(s.words[0].auto, true);
  assert.equal(L.put(s, { en: 'a', vi: 'khác', ex: 'A one.', day }, 1).words[0].ex, '');
  const swap = L.put(s, { en: 'a', vi: 'khác', ex: 'A two.', day, auto: true }, 1).words[0];
  assert.deepEqual([swap.ex, swap.auto], ['A two.', true]);
  assert.equal('auto' in L.put(L.defaults(), { en: 'a', vi: 'b', ex: '', day, auto: true }).words[0], false);
});

test('sao lưu rồi khôi phục: đủ từ, không trùng, không mất từ đang có', () => {
  let s = L.withSamples(L.defaults(), new Date(2026, 11, 22));
  s = { ...L.grade(s, 1, 0), days: [day] };
  const file = B.fromBackup(B.toBackup(s));
  const { next, added } = B.merge(L.defaults(), file);
  assert.equal(added, 5); assert.equal(next.n, 6); assert.deepEqual(next.words, s.words); assert.deepEqual(next.days, [day]);
  const mine = L.put(L.put(L.defaults(), { en: 'Reluctant', vi: 'của tôi', ex: '', day }), { en: 'new', vi: 'mới', ex: '', day });
  const both = B.merge(mine, file);
  assert.equal(both.added, 4); assert.equal(both.next.words.length, 6);
  assert.equal(new Set(both.next.words.map((w: any) => w.id)).size, 6); assert.ok(both.next.words.every((w: any) => w.id < both.next.n));
  assert.equal(both.next.words.find((w: any) => w.en === 'Reluctant').vi, 'của tôi');
  assert.equal(B.merge(next, file).added, 0);
  for (const bad of ['', '{}', 'null', '[1]', '{"app":"khac","data":{"words":[]}}']) assert.equal(B.fromBackup(bad), null);
  const odd = B.fromBackup('{"app":"nho-tu","data":{"words":[null,{"en":"a"},{"en":"b","vi":"c","h":[1,9],"day":"x"}],"days":["x"]}}');
  assert.equal(odd.words.length, 1); assert.deepEqual(odd.words[0].h, [1]); assert.deepEqual(odd.days, []);
  assert.equal(B.sizeOf(L.defaults()), '1 KB');
});
