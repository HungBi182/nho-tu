// Câu hỏi vui mỗi ngày. Chỉ chạy ở bản cài có kèm rieng.json và rieng.jpg (tạo bằng tools/private-ipa.mjs).
// Bản build từ repo này không có hai file đó nên không hiện gì.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

export type Love = { her: string; me: string; photo: string; ratio: number; last: string }; // last: ngày bấm Có gần nhất
const KEY = 'nho-tu-rieng';
let love: Love | null = null;
const subs = new Set<() => void>();
const subscribe = (f: () => void) => {
  subs.add(f);
  return () => void subs.delete(f);
};
const set = (l: Love | null) => {
  love = l;
  subs.forEach((f) => f());
};
export const getLove = () => love;
export const useLove = () => useSyncExternalStore(subscribe, getLove, getLove);

/** Đọc nội dung rieng.json. Thiếu tên hay hỏng thì coi như không có. */
export const parseLove = (raw: string, photo: string): Love | null => {
  try {
    const o = JSON.parse(raw);
    const name = (x: unknown) => (typeof x === 'string' ? x.trim() : '');
    if (!name(o?.her) || !name(o?.me)) return null;
    return { her: name(o.her), me: name(o.me), photo, ratio: o.ratio > 0 ? Number(o.ratio) : 1, last: '' };
  } catch {
    return null;
  }
};
export const loadLove = async (read: () => Promise<Love | null>) => {
  try {
    const l = await read();
    if (!l) return set(null);
    let last = '';
    try {
      last = JSON.parse((await AsyncStorage.getItem(KEY)) ?? '{}')?.last ?? '';
    } catch {
      // Hỏng thì hỏi lại.
    }
    set({ ...l, last });
  } catch {
    set(null);
  }
};
export const answered = (today: string) => {
  if (!love) return;
  set({ ...love, last: today });
  AsyncStorage.setItem(KEY, JSON.stringify({ last: today })).catch(() => {});
};
/** Mỗi ngày hỏi tới khi bấm Có. Tính theo ngày trên lịch. */
export const due = (l: Love | null, today: string) => !!l && l.last !== today;
