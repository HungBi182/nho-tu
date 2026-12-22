// Câu hỏi mỗi ngày: tính năng ẩn, bật riêng trên từng máy. Tên và ảnh chỉ nằm trên máy, không có trong mã nguồn hay file sao lưu.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

export type Love = { on: boolean; her: string; me: string; photo: string; ratio: number; last: string }; // last: ngày bấm Có gần nhất
const KEY = 'nho-tu-rieng';
const none: Love = { on: false, her: '', me: '', photo: '', ratio: 1, last: '' };
let love = none;
const subs = new Set<() => void>();
const subscribe = (f: () => void) => {
  subs.add(f);
  return () => void subs.delete(f);
};
export const getLove = () => love;
export const useLove = () => useSyncExternalStore(subscribe, getLove, getLove);
export const setLove = (p: Partial<Love>) => {
  love = { ...love, ...p };
  subs.forEach((f) => f());
  AsyncStorage.setItem(KEY, JSON.stringify(love)).catch(() => {});
};
export const loadLove = async () => {
  try {
    const old = JSON.parse((await AsyncStorage.getItem(KEY)) ?? '{}');
    love = { ...none, ...old };
  } catch {
    // Hỏng thì coi như chưa bật.
  }
  subs.forEach((f) => f());
};
export const named = (l: Love) => !!l.her.trim() && !!l.me.trim();
/** Mỗi ngày hỏi tới khi bấm Có. Tính theo ngày trên lịch. */
export const due = (l: Love, today: string) => l.on && named(l) && l.last !== today;
