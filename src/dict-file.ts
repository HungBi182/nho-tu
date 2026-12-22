import { Asset } from 'expo-asset';
import { File, FileMode } from 'expo-file-system';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { makeDict, type Dict } from './dict';

const open = async (): Promise<Dict> => {
  const [words, senses] = await Asset.loadAsync([require('../assets/dict/words.db'), require('../assets/dict/senses.db')]);
  const text = new TextDecoder();
  if (Platform.OS === 'web') {
    const [list, body] = await Promise.all([fetch(words.uri).then((r) => r.text()), fetch(senses.uri).then((r) => r.arrayBuffer())]);
    return makeDict(list, (at, length) => text.decode(new Uint8Array(body, at, length)));
  }
  // Danh sách từ nằm trong bộ nhớ, còn nghĩa thì đọc đúng đoạn cần từ file.
  const list = await new File(words.localUri!).text();
  const file = new File(senses.localUri!).open(FileMode.ReadOnly);
  return makeDict(list, (at, length) => {
    file.offset = at;
    return text.decode(file.readBytesSync(length));
  });
};

let opening: Promise<Dict> | undefined;
/** null khi đang mở, false khi không mở được. Chỉ đọc file ở lần dùng đầu tiên. */
export const useDict = () => {
  const [dict, setDict] = useState<Dict | null | false>(null);
  useEffect(() => {
    let live = true;
    opening ??= open();
    opening.then(
      (d) => live && setDict(d),
      (e) => {
        console.warn('Không mở được từ điển', e);
        opening = undefined;
        if (live) setDict(false);
      },
    );
    return () => void (live = false);
  }, []);
  return dict;
};
