// Câu AI đã trả lời, cất trên máy để hỏi lại không tốn lượt.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { sameText } from './lookup';

export type Asked = { mode: string; q: string; ctx: string; reply: unknown };
const KEY = 'nho-tu-hoi';
const MAX = 100;
let items: Asked[] = [];
const subs = new Set<() => void>();
const subscribe = (f: () => void) => {
  subs.add(f);
  return () => void subs.delete(f);
};
const set = (next: Asked[]) => {
  items = next;
  subs.forEach((f) => f());
};
export const useAsked = () => useSyncExternalStore(subscribe, () => items, () => items);

/** Bỏ trống ngữ cảnh thì lấy câu trả lời gần nhất của từ đó. */
export const recall = (list: Asked[], mode: string, q: string, ctx: string) =>
  q.trim() ? list.find((x) => x.mode === mode && sameText(x.q, q) && (!ctx.trim() || sameText(x.ctx, ctx))) : undefined;
export const remember = (x: Asked) => {
  set([x, ...items.filter((o) => !(o.mode === x.mode && sameText(o.q, x.q) && sameText(o.ctx, x.ctx)))].slice(0, MAX));
  AsyncStorage.setItem(KEY, JSON.stringify(items)).catch(() => {});
};
export const loadAsked = async () => {
  try {
    const old = JSON.parse((await AsyncStorage.getItem(KEY)) ?? '[]');
    if (Array.isArray(old)) set([...items, ...old.filter((x) => typeof x?.mode === 'string' && typeof x.q === 'string' && typeof x.ctx === 'string')].slice(0, MAX));
  } catch {
    // Hỏng thì bỏ, hỏi lại được.
  }
};
