// Lọc dữ liệu Wiktionary tiếng Việt thành từ điển Anh-Việt cho app.
// Nguồn: https://kaikki.org/viwiktionary/ (mục Tiếng Anh, file .jsonl). Giấy phép CC BY-SA 4.0.
// Chạy: node tools/build-dict.mjs duong-dan/file.jsonl
import { createReadStream, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { flat } from '../src/dict-key.ts';

const POS = { 'Ngoại động từ': 'động từ', 'Nội động từ': 'động từ', 'Động từ phản thân': 'động từ', 'Phó từ': 'trạng từ', 'Danh từ riêng': 'tên riêng', 'Địa danh': 'tên riêng', 'Tính từ riêng': 'tính từ', 'Từ viết tắt': 'viết tắt', 'Từ rút gọn': 'viết tắt', Nghĩa: '' };
const FORM = /(số nhiều|quá khứ|phân từ|ngôi (thứ )?(ba|hai|nhất|\d)|so sánh (hơn|nhất)|cấp (hơn|nhất)|dạng (thay thế|viết|chia|nhấn)|cách viết khác|dạng chính tả)[^.]* của ["“]?([a-zA-Z][a-zA-Z' -]*?)["”]?\.?$/i;
const SEE = /^Xem ([a-zA-Z][a-zA-Z' -]*?)\.?$/;
const KEEP = /^(Anh|Mỹ|Pháp|Đức|Nga|Ý|Việt|Trung|Hoa|Chúa|Thiên Chúa|Kinh|Hy Lạp|La Mã|Do Thái|Ấn|Nhật|Úc|Châu)(?![\p{L}])/u;
const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').replace(/^[\s,.;:]+/, '').replace(/\s+([,.;:)])/g, '$1').trim();
const gloss = (s, name) => {
  const g = clean(s).replace(/([^.])\.$/, '$1');
  const low = !name && !KEEP.test(g) && /^\p{Lu}(?!\p{Lu})/u.test(g);
  return low ? g[0].toLowerCase() + g.slice(1) : g;
};
const sentence = (t) => t.split(' ').length > 3 && /[.?!]$|^(I|he|she|it|we|you|they|the|this|that|there|don't)('|\s)/i.test(t);

const all = new Map();
for await (const line of createInterface({ input: createReadStream(process.argv[2]) })) {
  const o = JSON.parse(line);
  const word = clean(o.word), key = flat(word);
  if (!/^[a-z0-9][a-z0-9' .\/&-]*$/.test(key) || key.length > 60) continue;
  const e = all.get(key) ?? { w: word, i: '', b: [], g: [] };
  all.set(key, e);
  if (word === key) e.w = word; // Polish và polish chung một mục, lấy dạng chữ thường
  const ipas = (o.sounds ?? []).filter((s) => s.ipa);
  const ipa = clean((ipas.find((s) => /US|Mỹ|America/.test([...(s.tags ?? []), ...(s.raw_tags ?? [])].join())) ?? ipas[0])?.ipa).replace(/^[\/[\s]+|[\/\]\s]+$/g, '');
  if (!e.i && ipa) e.i = `/${ipa}/`;
  const title = o.pos_title ?? '';
  const pos = POS[title] ?? title.toLowerCase();
  let g = e.g.find((x) => x[0] === pos);
  if (!g) e.g.push((g = [pos, []]));
  for (const s of o.senses ?? []) {
    const raw = clean((s.glosses ?? []).at(-1));
    if (!raw) continue;
    const base = clean(s.form_of?.[0]?.word || (raw.length < 110 && (FORM.exec(raw)?.at(-1) || SEE.exec(raw)?.[1])) || '');
    if (base) {
      if (flat(base) !== key && !e.b.some((x) => x[0] === base)) e.b.push([base, pos]); // nhớ từ loại: broke là động từ break
      continue;
    }
    const vi = gloss(raw, pos === 'tên riêng');
    if (vi.length > 260 || g[1].some((x) => x[0] === vi)) continue;
    const ex = (s.examples ?? []).map((x) => [clean(x.text), clean(x.translation)]).filter(([a, b]) => a && b && a.length <= 160 && b.length <= 200);
    g[1].push([vi, ...(ex.find(([a]) => sentence(a)) ?? ex[0] ?? [])]);
  }
}
// Dạng chia phải trỏ tới một từ có nghĩa thật. Tên riêng xếp sau nghĩa thường.
const real = (k) => all.get(flat(k))?.g.some((x) => x[1].length);
const out = [];
for (const [key, e] of all) {
  const g = e.g.filter((x) => x[1].length).sort((a, b) => (a[0] === 'tên riêng') - (b[0] === 'tên riêng'));
  const b = e.b.filter((x) => real(x[0])).slice(0, 2);
  if (g.length || b.length) out.push([key, { ...(e.w !== key && { w: e.w }), ...(e.i && { i: e.i }), ...(b.length && { b }), ...(g.length && { g }) }]);
}
out.sort((a, b) => (a[0] < b[0] ? -1 : 1));
let at = 0;
const index = [], body = [];
for (const [key, e] of out) {
  const text = Buffer.from(JSON.stringify(e));
  index.push(`${key}\t${at.toString(36)}\t${text.length.toString(36)}`);
  body.push(text);
  at += text.length;
}
writeFileSync('assets/dict/words.db', `\n${index.join('\n')}\n`);
writeFileSync('assets/dict/senses.db', Buffer.concat(body));
console.log(`${out.length} từ, danh sách ${(index.join('\n').length / 1e6).toFixed(1)} MB, nghĩa ${(at / 1e6).toFixed(1)} MB`);
