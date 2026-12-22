// Nội dung file sao lưu. Không bao giờ chứa khoá AI: khoá nằm riêng trong Keychain, không có trong State.
import { iso, type Grade, type State, type Word } from './logic';

export const toBackup = (s: State, now = new Date()) => JSON.stringify({ app: 'nho-tu', version: 1, saved: now.toISOString(), data: s }, null, 1);
export const backupName = (now = new Date()) => `nho-tu-${iso(now)}.json`;

const isDay = (x: unknown): x is string => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x);
const text = (x: unknown) => (typeof x === 'string' ? x.trim() : '');
/** Đọc file sao lưu, bỏ mục hỏng. Trả về null nếu không phải file của app. */
export const fromBackup = (raw: string, now = new Date()): { words: Word[]; days: string[] } | null => {
  let file: { app?: unknown; data?: { words?: unknown; days?: unknown } } | null;
  try {
    file = JSON.parse(raw);
  } catch {
    return null;
  }
  if (file?.app !== 'nho-tu' || !Array.isArray(file.data?.words)) return null;
  const words = file.data.words.flatMap((w): Word[] => {
    if (!text(w?.en) || !text(w?.vi)) return [];
    const h = (Array.isArray(w.h) ? w.h : []).filter((g: unknown): g is Grade => g === 0 || g === 1).slice(-50);
    return [{ id: 0, en: text(w.en), vi: text(w.vi), ex: text(w.ex), ...(text(w.ex) && text(w.tr) && { tr: text(w.tr) }), day: isDay(w.day) ? w.day : iso(now), h, ...(w.auto === true && { auto: true }) }];
  });
  return { words, days: (Array.isArray(file.data.days) ? file.data.days : []).filter(isDay) };
};

/** Ghép vào kho đang có, không xoá gì. Từ có ở cả hai nơi thì giữ bản trong app, lấy lịch sử ôn dài hơn. */
export const merge = (s: State, b: { words: Word[]; days: string[] }): { next: State; added: number } => {
  const key = (w: Word) => w.en.toLowerCase();
  const old = new Map(b.words.map((w) => [key(w), w]));
  const mine = s.words.map((w) => {
    const h = old.get(key(w))?.h ?? [];
    return h.length > w.h.length ? { ...w, h } : w;
  });
  const have = new Set(s.words.map(key));
  const extra = [...old.values()].filter((w) => !have.has(key(w)));
  let n = s.n + extra.length;
  const added = extra.map((w) => ({ ...w, id: --n })); // từ mới hơn đứng trước và có mã lớn hơn
  return { next: { ...s, n: s.n + extra.length, words: [...mine, ...added], days: [...new Set([...s.days, ...b.days])].sort() }, added: extra.length };
};

export const sizeOf = (s: State) => {
  // Chữ có dấu chiếm 2-3 byte; encodeURIComponent cho đúng số byte UTF-8.
  const bytes = encodeURIComponent(JSON.stringify(s)).replace(/%../g, 'x').length;
  return bytes < 1_000_000 ? `${Math.max(1, Math.round(bytes / 1000))} KB` : `${(bytes / 1e6).toFixed(1).replace('.', ',')} MB`;
};
