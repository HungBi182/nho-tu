// Phần tính toán thuần, không đụng tới React Native, để chạy test được bằng Node.

export type Grade = 0 | 1; // 1 = đã nhớ, 0 = chưa nhớ
export type Word = {
  id: number;
  en: string;
  vi: string;
  ex: string;
  tr?: string; // bản dịch của câu ví dụ
  day: string; // yyyy-mm-dd theo giờ trên máy
  auto?: boolean; // câu ví dụ do AI viết
  h: Grade[]; // lịch sử chấm, cũ trước mới sau
};
export type Options = {
  on: boolean;
  per: number; // số lần nhắc mỗi ngày
  from: number; // giờ bắt đầu
  to: number; // giờ kết thúc
  vi: boolean; // hiện luôn nghĩa trên thông báo
  size: number; // số thẻ mỗi lượt ôn
};
export type State = { n: number; words: Word[]; days: string[]; opt: Options };

export const defaults = (): State => ({
  n: 1,
  words: [],
  days: [],
  opt: { on: false, per: 15, from: 8, to: 21, vi: false, size: 10 },
});

// ---------- Ngày ----------
export const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const parseDay = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const shift = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const DOW = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];
export const dayName = (s: string, now = new Date()) => {
  if (s === iso(now)) return 'Hôm nay';
  if (s === iso(shift(now, -1))) return 'Hôm qua';
  const d = parseDay(s);
  const year = d.getFullYear() === now.getFullYear() ? '' : `/${d.getFullYear()}`;
  return `${DOW[d.getDay()]}, ${d.getDate()}/${d.getMonth() + 1}${year}`;
};
// Chuỗi ngày liền: hôm nay chưa ôn thì vẫn giữ chuỗi tính tới hôm qua.
export const streak = (days: string[], now = new Date()) => {
  const set = new Set(days);
  let n = 0;
  let i = set.has(iso(now)) ? 0 : 1;
  while (set.has(iso(shift(now, -i)))) {
    n++;
    i++;
  }
  return n;
};

// ---------- Luật ưu tiên, dùng chung cho thông báo và ôn trong app ----------
export const last = (w: Word) => w.h.at(-1);
export const misses = (w: Word) => w.h.filter((x) => x === 0).length;
const run = (w: Word) => {
  let n = 0;
  for (let i = w.h.length - 1; i >= 0 && w.h[i] === 1; i--) n++;
  return n;
};
/**
 * Chưa nhớ: 4, cộng 2 cho mỗi lần quên (tính tối đa 5 lần). Từ mới: 4.
 * Đã nhớ: giảm một nửa sau mỗi lần nhớ liên tiếp; từ từng quên nhiều xuất phát cao hơn; không về 0.
 */
export const weight = (w: Word) => {
  const m = Math.min(misses(w), 5);
  if (!w.h.length) return 4;
  return last(w) === 0 ? 4 + 2 * m : Math.max(0.3, (1.8 + 0.8 * m) * 0.5 ** run(w));
};
export const byWeight = (a: Word, b: Word) => weight(b) - weight(a);

export const pick = (words: Word[], avoid: number[] = [], rnd = Math.random): Word | undefined => {
  const rest = words.filter((w) => !avoid.includes(w.id));
  const pool = rest.length ? rest : words;
  let r = rnd() * pool.reduce((s, w) => s + weight(w), 0);
  return pool.find((w) => (r -= weight(w)) < 0) ?? pool.at(-1);
};
export const sample = (words: Word[], n: number, rnd = Math.random) => {
  const left = [...words];
  const out: Word[] = [];
  while (left.length && out.length < n) {
    const w = pick(left, [], rnd)!;
    out.push(w);
    left.splice(left.indexOf(w), 1);
  }
  return out;
};

// ---------- Lịch nhắc ----------
/** iOS giữ tối đa 64 thông báo hẹn trước. Dùng 56, chừa 8 chỗ cho các lần "nhắc lại sau 30 phút". */
export const MAX_SLOTS = 56;

export const slotMinutes = ({ from, to, per }: Options) =>
  Array.from({ length: per }, (_, i) => Math.round(from * 60 + ((to - from) * 60 * i) / Math.max(1, per - 1)));
export const hhmm = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;

export const schedule = (s: State, now = new Date(), rnd = Math.random) => {
  const out: { at: Date; word: Word }[] = [];
  if (!s.opt.on || !s.words.length || s.opt.per < 1) return out;
  // Không lặp lại ba từ vừa hiện, trừ khi kho có quá ít từ.
  const gap = Math.min(3, s.words.length - 1);
  const recent: number[] = [];
  for (let d = 0; out.length < MAX_SLOTS; d++) {
    const day = shift(now, d);
    for (const m of slotMinutes(s.opt)) {
      const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.floor(m / 60), m % 60);
      if (at.getTime() <= now.getTime() + 30_000) continue;
      if (out.length >= MAX_SLOTS) break;
      const word = pick(s.words, gap ? recent.slice(-gap) : [], rnd)!;
      recent.push(word.id);
      out.push({ at, word });
    }
  }
  return out;
};

// ---------- Thay đổi dữ liệu ----------
export const grade = (s: State, id: number, g: Grade): State => ({
  ...s,
  words: s.words.map((w) => (w.id === id ? { ...w, h: [...w.h, g].slice(-50) } : w)),
});

export type Draft = { en: string; vi: string; ex: string; tr?: string; day: string; auto?: boolean }; // auto: câu ví dụ do AI viết
/** Trả về câu báo lỗi, hoặc null nếu lưu được. */
export const check = (s: State, d: Draft, editing?: number): { field: 'en' | 'vi'; text: string } | null => {
  const en = d.en.trim().toLowerCase();
  if (!en) return { field: 'en', text: 'Nhập từ tiếng Anh trước nhé.' };
  if (!d.vi.trim()) return { field: 'vi', text: 'Nhập nghĩa tiếng Việt để hiện ở mặt sau thẻ.' };
  const dup = s.words.find((w) => w.id !== editing && w.en.toLowerCase() === en);
  return dup ? { field: 'en', text: `Từ này đã có trong kho, nghĩa là "${dup.vi}".` } : null;
};
export const put = (s: State, d: Draft, editing?: number): State => {
  const v = { en: d.en.trim(), vi: d.vi.trim(), ex: d.ex.trim(), day: d.day };
  // Bản dịch đi theo câu: đổi câu mà không kèm bản dịch mới thì bỏ bản cũ.
  const tr = (old?: Word) => (v.ex && (d.tr ?? (v.ex === old?.ex ? old.tr : ''))?.trim()) || undefined;
  // Câu AI viết theo từ và nghĩa cũ: đổi từ hay nghĩa thì bỏ câu đó để AI viết lại. Câu người dùng tự gõ thì giữ.
  const edited = (w: Word): Word => {
    if (d.auto && v.ex !== w.ex) return { ...w, ...v, tr: tr(w), auto: true };
    if (!w.auto || v.ex !== w.ex) return { ...w, ...v, tr: tr(w), auto: false };
    return v.en === w.en && v.vi === w.vi ? { ...w, ...v, tr: tr(w) } : { ...w, ...v, ex: '', tr: undefined, auto: false };
  };
  return editing
    ? { ...s, words: s.words.map((w) => (w.id === editing ? edited(w) : w)) }
    : { ...s, n: s.n + 1, words: [{ id: s.n, h: [], ...v, ...(tr() && { tr: tr() }), ...(d.auto && v.ex && { auto: true }) }, ...s.words] };
};

// ---------- Câu ví dụ ----------
export const needExample = (words: Word[]) => words.filter((w) => !w.ex.trim());
/** Từ cần AI: chưa có câu, hoặc có câu mà chưa có bản dịch. */
export const needAI = (words: Word[]) => words.filter((w) => !w.ex.trim() || !w.tr);
/** Ghép câu và bản dịch AI trả về vào kho. Từ đã bị sửa, xoá hay đổi câu trong lúc chờ thì bỏ qua. */
export const fillExamples = (s: State, asked: Word[], reply: unknown): State => {
  const items = (reply as { items?: unknown } | null)?.items;
  const text = (x: unknown, max: number) => (typeof x === 'string' && x.trim().length <= max ? x.trim() : '');
  const got = new Map<number, { ex: string; tr: string }>();
  for (const x of Array.isArray(items) ? items : [])
    if (x) got.set(Number(x.id), { ex: text(x.ex, 200), tr: text(x.dich, 300) });
  const same = (w: Word) => asked.some((a) => a.id === w.id && a.en === w.en && a.vi === w.vi && a.ex === w.ex);
  const filled = (w: Word): Word => {
    const g = got.get(w.id);
    if (!g || !same(w)) return w;
    if (w.ex.trim()) return g.tr && !w.tr ? { ...w, tr: g.tr } : w; // câu có sẵn thì chỉ thêm bản dịch
    return g.ex ? { ...w, ex: g.ex, ...(g.tr && { tr: g.tr }), auto: true } : w;
  };
  return { ...s, words: s.words.map(filled) };
};
/** Cắt câu thành [trước, từ đang học, sau] để tô đậm. Nhận cả dạng chia thường gặp; không thấy thì trả về cả câu ở phần đầu. */
export const splitExample = (ex: string, en: string): [string, string, string] => {
  const words = en.trim().replace(/^to\s+/i, '').replace(/’/g, "'").split(/\s+/).map((t) => {
    if (/^(something|someone|somebody|sth|sb|one's|someone's)$/i.test(t)) return "\\S+(?:\\s+\\S+){0,2}?";
    const safe = (t.length > 4 ? t.replace(/[ey]$/i, '') : t).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const twice = /[a-z]$/i.test(safe) ? safe.slice(-1) + '?' : ''; // stop, stopped
    return `${safe}(?:${twice}(?:e|y|e?s|e?d|ies|ied|ing|'s))?(?!\\w)`;
  });
  const m = new RegExp(`(?<![\\w])${words.join('\\s+')}`, 'i').exec(ex.replace(/’/g, "'"));
  return m ? [ex.slice(0, m.index), ex.slice(m.index, m.index + m[0].length), ex.slice(m.index + m[0].length)] : [ex, '', ''];
};

// ---------- Một lượt ôn ----------
export type Session = { queue: number[]; total: number; first: Record<number, Grade> };
/** Khoảng 3 trong 10 thẻ dành cho từ chưa ôn, thêm gần nhất trước. Còn lại lấy theo mức hay quên. */
export const begin = (words: Word[], n: number, rnd = Math.random): Session => {
  const fresh = words.filter((w) => !w.h.length).sort((a, b) => b.day.localeCompare(a.day) || b.id - a.id).slice(0, Math.round(n * 0.3));
  const queue = sample(words.filter((w) => !fresh.includes(w)), n - fresh.length, rnd).map((w) => w.id);
  for (const w of fresh) queue.splice(Math.floor(rnd() * (queue.length + 1)), 0, w.id); // xen kẽ, không dồn một chỗ
  return { queue, total: queue.length, first: {} };
};
/**
 * Chấm thẻ đầu hàng. Quên thì thẻ quay lại sau 3 thẻ khác. Từ đã quên trong lượt này mà lần gặp lại trả lời đúng
 * thì chưa tính là nhớ (record = null), vì vừa mới xem nghĩa xong.
 */
export const answer = (x: Session, g: Grade): { next: Session; id: number; record: Grade | null } => {
  const [id, ...queue] = x.queue;
  const again = id in x.first;
  if (g === 0) queue.splice(Math.min(3, queue.length), 0, id);
  return {
    id,
    next: { ...x, queue, first: again ? x.first : { ...x.first, [id]: g } },
    record: again && g === 1 ? null : g,
  };
};
export const doneCount = (x: Session) => x.total - new Set(x.queue).size;

/** Đọc dữ liệu đã lưu. Thiếu hay hỏng trường nào thì lấy mặc định cho trường đó. */
export const revive = (raw: string | null): State => {
  const d = defaults();
  if (!raw) return d;
  const s = JSON.parse(raw) as Partial<State>;
  const words = Array.isArray(s.words) ? s.words : [];
  return {
    n: Math.max(s.n ?? 1, ...words.map((w) => w.id + 1)),
    words,
    days: Array.isArray(s.days) ? s.days : [],
    opt: { ...d.opt, ...s.opt },
  };
};

const SAMPLES: [string, string, string, string][] = [
  ['reluctant', 'miễn cưỡng, ngần ngại', 'She was reluctant to leave.', 'Cô ấy ngần ngại không muốn về.'],
  ['commute', 'đi lại từ nhà tới chỗ làm', 'I commute by bus every day.', 'Ngày nào tôi cũng đi làm bằng xe buýt.'],
  ['take something for granted', 'coi điều gì là hiển nhiên, không biết trân trọng', 'Don’t take your health for granted.', 'Đừng nghĩ sức khoẻ là thứ lúc nào cũng có sẵn.'],
  ['thorough', 'kỹ lưỡng, thấu đáo', 'They did a thorough check.', 'Họ đã kiểm tra rất kỹ.'],
  ['stubborn', 'bướng bỉnh, cứng đầu', 'He is as stubborn as a mule.', 'Anh ấy cứng đầu như lừa.'],
];
export const withSamples = (s: State, now = new Date()): State =>
  SAMPLES.reduceRight((acc, [en, vi, ex, tr]) => put(acc, { en, vi, ex, tr, day: iso(now) }), s);
