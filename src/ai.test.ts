import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { mock, test } from 'node:test';
registerHooks({ resolve: (s, c, n) => n(s.startsWith('./') && !s.endsWith('.ts') ? s + '.ts' : s, c) });
const vault = new Map<string, string>();
mock.module('react', { namedExports: { useSyncExternalStore() {} } });
mock.module('react-native', { namedExports: { Platform: { OS: 'ios' }, AppState: { addEventListener: () => ({ remove() {} }) } } });
mock.module('@react-native-async-storage/async-storage', { defaultExport: { getItem: async () => null, setItem: async () => {} } });
mock.module('expo-secure-store', { namedExports: {
  getItemAsync: async (k: string) => vault.get(k) ?? null, setItemAsync: async (k: string, v: string) => void vault.set(k, v), deleteItemAsync: async (k: string) => void vault.delete(k) } });
const L: any = await import('./logic.ts'), S: any = await import('./store.ts'), A: any = await import('./ai.ts');
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const day = '2026-12-22';

test('tô đúng từ trong câu, kể cả dạng chia và cụm có something', () => {
  const m = (ex: string, en: string) => L.splitExample(ex, en)[1];
  assert.equal(m('She commuted by bus.', 'commute'), 'commuted');
  assert.equal(m('He studies hard.', 'study'), 'studies');
  assert.equal(m('Don’t take your health for granted.', 'take something for granted'), 'take your health for granted');
  assert.equal(m('I went out.', 'go out'), '');
  assert.equal(m('It costs $5 (C++).', 'c++'), 'C++');
  assert.equal(m('The article is art.', 'art'), 'art'); // không ăn nhầm "article"
  assert.equal(L.splitExample('Don’t sweat it!', 'don\'t sweat it').join(''), 'Don’t sweat it!');
});

test('sửa nghĩa thì bỏ câu AI cũ, giữ câu tự gõ', () => {
  const s = { ...L.defaults(), words: [{ id: 1, en: 'bank', vi: 'ngân hàng', ex: 'a', auto: true, day, h: [] }, { id: 2, en: 'b', vi: 'c', ex: 'tự gõ', day, h: [] }] };
  assert.equal(L.put(s, { en: 'bank', vi: 'bờ sông', ex: 'a', day }, 1).words[0].ex, '');
  const own = L.put(s, { en: 'bank', vi: 'bờ sông', ex: 'mine', day }, 1).words[0];
  assert.deepEqual([own.ex, own.auto], ['mine', false]);
  assert.equal(L.put(s, { en: 'b', vi: 'd', ex: 'tự gõ', day }, 2).words[1].ex, 'tự gõ');
});

test('tự viết câu: Groq hết lượt thì sang Gemini, không đè thay đổi trong lúc chờ', async () => {
  const calls: string[] = [];
  const add = (en: string, ex = '') => S.update((s: any) => L.put(s, { en, vi: 'n', ex, day }));
  await add('one'); await add('two'); await add('mine', 'câu của tôi'); await add('three');
  let midway = async () => {};
  globalThis.fetch = (async (url: string, o: any) => {
    calls.push(url.includes('groq') ? 'groq' : 'gemini');
    if (url.includes('groq')) return { ok: false, status: 429 };
    assert.equal(o.headers['x-goog-api-key'], 'g2');
    await midway();
    const text = JSON.stringify({ items: [{ id: 1, ex: 'One is enough.', dich: 'Một là đủ.' }, { id: '2', ex: 'Two is AI.' }, { id: 3, ex: 'đè', dich: 'dịch' }, { id: 4, ex: '' }] });
    return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text }] } }] }) };
  }) as any;
  midway = async () => void (await S.update((s: any) => ({ ...s, words: s.words.map((w: any) => (w.id === 2 ? { ...w, ex: 'vừa gõ' } : w)) })));
  vault.set('key-groq', 'g1'); vault.set('key-gemini', 'g2');
  const stop = A.startAI();
  await wait(1200);
  const ex = (id: number) => S.get().words.find((w: any) => w.id === id).ex;
  assert.deepEqual([ex(1), ex(2), ex(3), ex(4)], ['One is enough.', 'vừa gõ', 'câu của tôi', '']);
  const tr = (id: number) => S.get().words.find((w: any) => w.id === id).tr;
  assert.deepEqual([tr(1), tr(2), tr(3), tr(4)], ['Một là đủ.', undefined, 'dịch', undefined]); // câu tự gõ được dịch, không bị đổi
  assert.ok(calls.length <= 4, calls.join()); // từ AI không viết được thì không hỏi lại mãi
  midway = async () => {};
  await add('five');
  globalThis.fetch = (async () => ({ ok: true, json: async () => ({ choices: [{ message: { content: '{"items":[{"id":5,"ex":"High five!"}]}' } }] }) })) as any;
  await wait(1200);
  assert.equal(ex(5), 'High five!');
  await S.update((s: any) => L.put(s, { en: 'one', vi: 'n', ex: 'Câu khác.', day }, 1));
  assert.equal(tr(1), undefined); // đổi câu thì bỏ bản dịch cũ
  stop();
});

test('thử khoá: sai, mất mạng, hết lượt', async () => {
  const f = (status: number) => (async () => ({ ok: false, status })) as any;
  globalThis.fetch = f(401); assert.match(await A.testKey('groq', 'x'), /không dùng được/);
  globalThis.fetch = f(429); assert.equal(await A.testKey('groq', 'x'), null);
  globalThis.fetch = (async () => { throw new TypeError('x'); }) as any; assert.match(await A.testKey('groq', 'x'), /mạng/);
});
