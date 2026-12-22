import { File, Paths } from 'expo-file-system';
import { Share } from 'react-native';

/** Ghi file tạm rồi mở bảng chia sẻ của iOS. Trả về false nếu người dùng đóng bảng. */
export const shareText = async (name: string, text: string) => {
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  file.write(text);
  const r = await Share.share({ url: file.uri });
  return r.action === Share.sharedAction;
};
/** Mở trình chọn file. Trả về null nếu người dùng bấm Huỷ. */
export const pickText = async () => {
  const r = await File.pickFileAsync({ mimeTypes: '*/*' });
  return r.canceled ? null : r.result.text();
};
