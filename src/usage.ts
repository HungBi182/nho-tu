// Số lượt AI còn lại. Groq báo số thật trong header của mỗi câu trả lời; Gemini không báo nên app tự đếm.
import { hhmm } from './logic';

export type Groq = { left: number; limit: number; full: number; wait: number }; // full: lúc đầy lại, wait: hết lượt đến lúc nào
export type Gemini = { day: string; used: number; wait: number };
export type Usage = { groq: Groq; gemini: Gemini };
export const noUsage: Usage = { groq: { left: 0, limit: 0, full: 0, wait: 0 }, gemini: { day: '', used: 0, wait: 0 } };

/** "2m59.56s", "7.66ms", "1h2m" sang mili giây. */
export const duration = (s: string | null | undefined) => {
  const unit: Record<string, number> = { ms: 1, s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 };
  return [...(s ?? '').matchAll(/([\d.]+)(ms|[smhd])/g)].reduce((sum, [, n, u]) => sum + Number(n) * unit[u], 0);
};

type Head = (name: string) => string | null | undefined;
export const readGroq = (old: Groq, status: number, head: Head, now: number): Groq => {
  const num = (k: string) => Number(head(k) || NaN);
  const left = num('x-ratelimit-remaining-requests'), limit = num('x-ratelimit-limit-requests'), retry = num('retry-after');
  const next = limit > 0 && left >= 0 ? { left: Math.min(left, limit), limit, full: now + duration(head('x-ratelimit-reset-requests')) } : old;
  return { ...next, wait: status === 429 && retry > 0 ? now + retry * 1000 : status === 429 ? old.wait : 0 };
};

// Google tính lượt theo ngày ở giờ Thái Bình Dương.
const PT = { timeZone: 'America/Los_Angeles' };
export const pacificDay = (now: number) => new Date(now).toLocaleDateString('en-CA', PT);
export const pacificMidnight = (now: number) => {
  const [h, m, s] = new Date(now).toLocaleTimeString('en-GB', PT).split(':').map(Number);
  return now + (86_400 - ((h % 24) * 3600 + m * 60 + s)) * 1000;
};
export const readGemini = (old: Gemini, status: number, error: string, now: number): Gemini => {
  const day = pacificDay(now);
  const used = (old.day === day ? old.used : 0) + (status === 200 ? 1 : 0);
  if (status !== 429) return { day, used, wait: 0 };
  const retry = duration(/"retryDelay"\s*:\s*"([^"]+)"/.exec(error)?.[1]);
  return { day, used, wait: /PerDay/i.test(error) ? pacificMidnight(now) : retry ? now + retry : old.wait };
};

const clock = (at: number, now: number) => {
  const d = new Date(at);
  const today = d.toDateString() === new Date(now).toDateString();
  return `${hhmm(d.getHours() * 60 + d.getMinutes())}${today ? '' : ` ngày ${d.getDate()}/${d.getMonth() + 1}`}`;
};

/** Câu ngắn dưới nút hỏi AI. */
export const costText = (u: Usage, groq: boolean, now: number) => {
  const g = u.groq;
  return groq && g.limit && g.wait <= now ? `Tốn 1 lượt, còn ${g.full <= now ? g.limit : g.left}/${g.limit} lượt` : 'Tốn 1 lượt AI';
};

/** Nội dung hiện trong Cài đặt. `bar` từ 0 đến 1, null thì không vẽ thanh. */
export const describe = (p: keyof Usage, u: Usage, now: number): { bar: number | null; out: boolean; text: string; note: string } => {
  const g = u.groq;
  const refilled = g.full <= now;
  const left = refilled ? g.limit : g.left;
  const out = u[p].wait > now;
  const note = out ? `Tạm hết lượt. Dùng lại được lúc ${clock(u[p].wait, now)}.` : '';
  if (p === 'gemini') {
    const used = u.gemini.day === pacificDay(now) ? u.gemini.used : 0;
    return { bar: null, out, text: `Đã dùng ${used} lượt hôm nay`, note: note || 'Google không báo còn bao nhiêu lượt, đây là số app tự đếm.' };
  }
  if (!g.limit) return { bar: null, out, text: 'Chưa có số lượt', note: note || 'Số lượt còn lại sẽ hiện sau lần hỏi AI tiếp theo.' };
  return { bar: left / g.limit, out: out || !left, text: `Còn ${left}/${g.limit} lượt`, note: note || (refilled || left === g.limit ? '' : `Đầy lại lúc ${clock(g.full, now)}.`) };
};
