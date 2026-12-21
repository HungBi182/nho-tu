import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { defaults, revive, type State } from './logic';

const KEY = 'nho-tu-v1';
let state = defaults();
const subs = new Set<() => void>();
let writing: Promise<void> = Promise.resolve();

export const get = () => state;
export const subscribe = (f: () => void) => {
  subs.add(f);
  return () => void subs.delete(f);
};
export const useStore = () => useSyncExternalStore(subscribe, get, get);

/** Đổi dữ liệu rồi ghi xuống máy. Trả về promise xong khi đã ghi. */
export const update = (f: (s: State) => State) => {
  state = f(state);
  subs.forEach((s) => s());
  const text = JSON.stringify(state);
  writing = writing.catch(() => {}).then(() => AsyncStorage.setItem(KEY, text));
  return writing;
};

export const load = async () => {
  const raw = await AsyncStorage.getItem(KEY);
  try {
    state = revive(raw);
  } catch {
    // Dữ liệu hỏng: giữ một bản để cứu, không ghi đè mất.
    if (raw) await AsyncStorage.setItem(KEY + '-hong', raw);
  }
  subs.forEach((s) => s());
};
