import { File, Paths } from 'expo-file-system';
import { launchImageLibraryAsync } from 'expo-image-picker';
import { Platform } from 'react-native';
import { getLove, setLove } from './love';

// Thư mục của app đổi chỗ sau mỗi lần cài đè, nên chỉ lưu tên file.
export const photoUri = (name: string) => (Platform.OS === 'web' ? name : new File(Paths.document, name).uri);

const drop = (name: string) => {
  if (!name || Platform.OS === 'web') return;
  try {
    new File(Paths.document, name).delete();
  } catch {
    // Không còn file thì thôi.
  }
};
/** Chép ảnh vào thư mục của app. Trả về false nếu người dùng bấm Huỷ. */
export const choosePhoto = async () => {
  const r = await launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
  const a = r.canceled ? null : r.assets[0];
  if (!a) return false;
  const old = getLove().photo;
  let photo = a.uri;
  if (Platform.OS !== 'web') {
    photo = `rieng-${Date.now()}.jpg`;
    await new File(a.uri).copy(new File(Paths.document, photo));
  }
  setLove({ photo, ratio: a.width / a.height || 1 });
  drop(old);
  return true;
};
export const removePhoto = () => {
  drop(getLove().photo);
  setLove({ photo: '' });
};
