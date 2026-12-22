import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { mock, test } from 'node:test';
registerHooks({ resolve: (s, c, n) => n(s.startsWith('./') && !s.endsWith('.ts') ? s + '.ts' : s, c) });
mock.module('react', { namedExports: { useSyncExternalStore() {} } });
mock.module('@react-native-async-storage/async-storage', { defaultExport: { getItem: async () => null, setItem: async () => {} } });
const { makeDict }: any = await import('./dict.ts'), A: any = await import('./asked.ts');
const body = readFileSync('assets/dict/senses.db'), list = readFileSync('assets/dict/words.db', 'utf8');
const d = makeDict(list, (at: number, n: number) => body.subarray(at, at + n).toString());
const names = (q: string) => d.find(q).map((e: any) => e.word);

test('từ điển: nghĩa, dạng chia, viết tắt, tiếng lóng', () => {
  const [a] = d.find(' Awkward ');
  assert.equal(a.word, 'awkward'); assert.match(a.ipa, /^\/.+\/$/); assert.equal(a.senses.length, 4);
  assert.deepEqual(a.senses[1], { pos: 'tính từ', vi: 'lúng túng, ngượng nghịu', ex: 'to feel awkward', tr: 'cảm thấy lúng túng ngượng nghịu' });
  assert.deepEqual(names('went'), ['go']); assert.equal(d.find('went')[0].from, 'went');
  assert.deepEqual(names('buying'), ['buy', 'buying']);
  assert.equal(names('children')[0], 'child'); assert.equal(names('to commute')[0], 'commute');
  for (const [q, w] of [['gonna', 'go'], ["they're", 'they'], ['I’m', 'be'], ["don't", "don't"], ['boxes', 'box'], ['stopped', 'stop']]) assert.ok(names(q).includes(w), q + ': ' + names(q));
  for (const q of ['broke', 'left', 'kidding']) assert.match(d.find(q)[0].senses[0].pos, /động từ/, q);
  for (const q of ['', ' ', 'zzqx', '\t', 'a\tb', '.*', 'read the room']) assert.deepEqual(d.find(q), [], q);
});

test('gõ sai thì gợi ý đúng từ, gõ đúng thì không gợi ý', () => {
  for (const [q, w] of [['akward', 'awkward'], ['recieve', 'receive'], ['definately', 'definitely'], ['stuborn', 'stubborn'], ['tommorow', 'tomorrow']]) assert.ok(d.near(q).includes(w), q + ': ' + d.near(q));
  assert.deepEqual(d.near('awkward'), []); assert.deepEqual(d.near('abc'), []); assert.deepEqual(d.near('zzzzqqqq'), []);
});

test('mọi mục trong từ điển đọc được, dạng chia nào cũng trỏ tới từ có thật', () => {
  const rows = list.trim().split('\n').map((l) => l.split('\t'));
  assert.ok(rows.length > 100_000);
  const has = new Map(rows.map(([w, at, n]) => [w, JSON.parse(body.subarray(parseInt(at, 36), parseInt(at, 36) + parseInt(n, 36)).toString())]));
  for (const [w, e] of has) assert.ok(e.g?.length || e.b?.length, w);
});

test('câu AI đã trả lời: nhớ theo từ và ngữ cảnh', () => {
  const l = [{ mode: 'word', q: 'line', ctx: 'phim', reply: 1 }, { mode: 'word', q: 'line', ctx: '', reply: 2 }, { mode: 'line', q: 'line', ctx: '', reply: 3 }];
  assert.equal(A.recall(l, 'word', ' Line ', '').reply, 1); // bỏ trống ngữ cảnh thì lấy câu gần nhất
  assert.equal(A.recall(l, 'word', 'line', 'khác'), undefined); assert.equal(A.recall(l, 'line', 'line', '').reply, 3); assert.equal(A.recall(l, 'word', '', ''), undefined);
});
