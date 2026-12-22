// Tra từ điển Anh-Việt nằm sẵn trong app. Phần này thuần tính toán; đọc file ở dict-file.ts.
// Dữ liệu: Wiktionary tiếng Việt, CC BY-SA 4.0, tạo bằng tools/build-dict.mjs.
import { flat } from './dict-key';

export type DictSense = { pos: string; vi: string; ex: string; tr: string };
export type DictEntry = { word: string; ipa: string; from: string; senses: DictSense[] }; // from: dạng người dùng gõ, khi khác từ gốc
type Raw = { w?: string; i?: string; b?: [string, string][]; g?: [string, [string, string?, string?][]][] };

const SLANG: Record<string, string> = { gonna: 'go', wanna: 'want', gotta: 'get', gimme: 'give', lemme: 'let', dunno: 'know', "won't": 'will', "can't": 'can', "shan't": 'shall', "ain't": 'be', "i'm": 'be' };
/** Dạng gốc có thể có của một từ mà từ điển không ghi, ví dụ boxes, stopped, they're. */
const stems = (k: string): string[] => {
  if (SLANG[k]) return [SLANG[k]];
  const cut = (re: RegExp, to = '') => (re.test(k) ? [k.replace(re, to)] : []);
  return [
    ...cut(/n't$/), ...cut(/'(s|re|ll|ve|d|m)$/), ...cut(/in'$/, 'ing'),
    ...cut(/ies$/, 'y'), ...cut(/ied$/, 'y'), ...cut(/s$/), ...cut(/es$/),
    ...cut(/ed$/), ...cut(/d$/), ...cut(/ing$/), ...cut(/ing$/, 'e'),
    ...cut(/([a-z])\1ed$/, '$1'), ...cut(/([a-z])\1ing$/, '$1'),
  ].filter((s) => s.length > 1);
};
/** Số lần sửa để a thành b, tính đảo hai chữ cạnh nhau là một lần. Dừng sớm khi vượt max. */
const distance = (a: string, b: string, max: number) => {
  let two: number[] = [], one = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(one[j] + 1, row[j - 1] + 1, one[j - 1] + Number(a[i - 1] !== b[j - 1]));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], two[j - 2] + 1);
    }
    if (Math.min(...row) > max) return max + 1;
    two = one;
    one = row;
  }
  return one[b.length];
};

/** `list`: mỗi dòng là từ, vị trí, độ dài. `read` đọc một đoạn của file nghĩa. */
export const makeDict = (list: string, read: (at: number, length: number) => string) => {
  const raw = (key: string): Raw | null => {
    if (!key) return null;
    const i = list.indexOf(`\n${key}\t`);
    if (i < 0) return null;
    const [, at, length] = list.slice(i + 1, list.indexOf('\n', i + 1)).split('\t');
    return JSON.parse(read(parseInt(at, 36), parseInt(length, 36))) as Raw;
  };
  /** `pos`: từ loại của dạng chia, để broke hiện nghĩa động từ của break trước nghĩa danh từ. */
  const entry = (key: string, from: string, pos = ''): DictEntry | null => {
    const r = raw(key);
    if (!r?.g) return null;
    const g = pos ? [...r.g].sort((a, b) => Number(b[0].endsWith(pos)) - Number(a[0].endsWith(pos))) : r.g;
    return { word: r.w ?? key, ipa: r.i ?? '', from, senses: g.flatMap(([p, s]) => s.map(([vi, ex = '', tr = '']) => ({ pos: p, vi, ex, tr }))) };
  };
  const all = (keys: [string, string][], from: string) => keys.map(([k, pos]) => entry(flat(k), from, pos)).filter((e): e is DictEntry => !!e);
  const find = (q: string): DictEntry[] => {
    const key = flat(q).replace(/^to (?=\S)/, '');
    const own = entry(key, '');
    const base = all(raw(key)?.b ?? [], key);
    if (own) return own.senses.length > 2 ? [own, ...base] : [...base, own]; // buying: buy đứng trước "sự mua"
    if (base.length) return base;
    for (const s of stems(key)) {
      const hit = all([[s, /(ed|ing|in')$/.test(key) ? 'động từ' : ''], ...(raw(s)?.g ? [] : raw(s)?.b ?? [])], key);
      if (hit.length) return hit;
    }
    return [];
  };
  /** Từ viết gần giống, dùng khi gõ sai. Chỉ so các từ cùng chữ cái đầu. */
  const near = (q: string): string[] => {
    const key = flat(q);
    if (!/^[a-z]{4,}$/.test(key) || find(key).length) return [];
    const max = key.length > 6 ? 2 : 1;
    const start = list.indexOf(`\n${key[0]}`);
    const stop = key[0] === 'z' ? -1 : list.indexOf(`\n${String.fromCharCode(key.charCodeAt(0) + 1)}`);
    return list
      .slice(start + 1, stop < 0 ? undefined : stop)
      .split('\n')
      .flatMap((line) => {
        const tab = line.indexOf('\t');
        if (Math.abs(tab - key.length) > max) return [];
        const word = line.slice(0, tab);
        const d = distance(key, word, max);
        // Từ thông dụng thường có mục dài hơn, nên xếp trước khi số lỗi bằng nhau.
        return d > max || /[^a-z]/.test(word) ? [] : [{ word, d, size: parseInt(line.slice(line.lastIndexOf('\t') + 1), 36) }];
      })
      .sort((a, b) => a.d - b.d || b.size - a.size)
      .slice(0, 3)
      .map((x) => x.word);
  };
  return { find, near };
};
export type Dict = ReturnType<typeof makeDict>;
