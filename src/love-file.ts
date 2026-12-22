import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { parseLove } from './love';

/** Hai file riêng nằm cạnh app trong gói cài. Không có thì trả về null. */
export const readLove = async () => {
  if (Platform.OS === 'web') {
    const r = await fetch('/rieng.json');
    return r.ok ? parseLove(await r.text(), '/rieng.jpg') : null;
  }
  const file = new File(Paths.bundle, 'rieng.json');
  return file.exists ? parseLove(await file.text(), new File(Paths.bundle, 'rieng.jpg').uri) : null;
};
