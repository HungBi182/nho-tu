import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
registerHooks({ resolve: (s, c, n) => n(s.startsWith('./') && !s.endsWith('.ts') ? s + '.ts' : s, c) });
const U: any = await import('./usage.ts');
const now = new Date(2026, 11, 22, 14, 0).getTime(), MIN = 60_000;
const head = (h: Record<string, string>) => (k: string) => h[k] ?? null;

test('Groq: đọc số lượt còn lại từ header, hết lượt, rồi đầy lại', () => {
  assert.equal(U.duration('2m59.56s'), 179_560); assert.equal(U.duration('7.66ms'), 7.66); assert.equal(U.duration(null), 0);
  const h = { 'x-ratelimit-limit-requests': '100', 'x-ratelimit-remaining-requests': '87', 'x-ratelimit-reset-requests': '1h20m0s' };
  const g = U.readGroq(U.noUsage.groq, 200, head(h), now), see = (groq: any, t = now) => U.describe('groq', { ...U.noUsage, groq }, t);
  assert.deepEqual(see(g), { bar: 0.87, out: false, text: 'Còn 87/100 lượt', note: 'Đầy lại lúc 15:20.' });
  assert.deepEqual(see(g, now + 81 * MIN), { bar: 1, out: false, text: 'Còn 100/100 lượt', note: '' });
  const no = U.readGroq(g, 429, head({ 'retry-after': '1800' }), now);
  assert.equal(see(no).text, 'Còn 87/100 lượt'); assert.equal(see(no).out, true); assert.match(see(no).note, /hết lượt.*14:30/);
  assert.equal(U.readGroq(no, 200, head({}), now).wait, 0);
  assert.equal(see(U.noUsage.groq).bar, null);
});

test('Gemini: tự đếm, sang ngày mới ở Mỹ thì về 0, phân biệt hết lượt ngày và phút', () => {
  let g = U.noUsage.gemini;
  g = U.readGemini(g, 200, '', now); g = U.readGemini(g, 200, '', now);
  const see = (gemini: any, t = now) => U.describe('gemini', { ...U.noUsage, gemini }, t);
  assert.equal(see(g).text, 'Đã dùng 2 lượt hôm nay');
  const reset = U.pacificMidnight(now);
  assert.notEqual(U.pacificDay(reset), U.pacificDay(now)); assert.equal(U.pacificDay(reset - 1000), U.pacificDay(now));
  assert.equal(see(g, reset).text, 'Đã dùng 0 lượt hôm nay');
  assert.equal(U.readGemini(g, 429, '{"quotaId":"GenerateRequestsPerDayPerProject"}', now).wait, reset);
  assert.equal(U.readGemini(g, 429, '{"retryDelay": "34s"}', now).wait, now + 34_000);
});
