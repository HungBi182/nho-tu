import DateTimePicker from '@react-native-community/datetimepicker';
import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Modal, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { check, dayName, iso, parseDay, put, type Draft, type Word } from './logic';
import { speak } from './review';
import { get, update } from './store';
import { Btn, C, Disc, IconBtn, st, T } from './ui';

/** Cả app dùng chung một Modal: iOS không mở được Modal mới khi Modal cũ còn đang đóng. */
export const Sheet = ({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: ReactNode }) => (
  <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
    <View style={{ flex: 1, backgroundColor: C.white }}>{children}</View>
  </Modal>
);
const Link = ({ title, onPress, right }: { title: string; onPress: () => void; right?: boolean }) => (
  <Pressable accessibilityRole="button" onPress={onPress} style={{ minHeight: 44, minWidth: 72, paddingHorizontal: 16, justifyContent: 'center', alignItems: right ? 'flex-end' : 'flex-start' }}>
    <T b c={C.primary}>{title}</T>
  </Pressable>
);
const label = (t: string) => <T b s={14} style={{ marginBottom: 6 }}>{t}</T>;

export function AddSheet({ word, onClose, onSaved }: { word?: Word; onClose: () => void; onSaved: (en: string) => void }) {
  const blank = (): Draft => ({ en: '', vi: '', ex: '', day: iso(new Date()) });
  const [d, setD] = useState<Draft>(word ? { en: word.en, vi: word.vi, ex: word.ex, day: word.day } : blank);
  const [err, setErr] = useState<ReturnType<typeof check>>(null);
  const [note, setNote] = useState('');
  const en = useRef<ComponentRef<typeof TextInput>>(null);
  const vi = useRef<ComponentRef<typeof TextInput>>(null);
  const set = (p: Partial<Draft>) => {
    setD({ ...d, ...p });
    setErr(null);
    setNote('');
  };
  const save = (more: boolean) => {
    const e = check(get(), d, word?.id);
    setErr(e);
    if (e) return (e.field === 'en' ? en : vi).current?.focus();
    void update((s) => put(s, d, word?.id));
    if (!more) return onSaved(d.en.trim());
    setNote(`Đã thêm ${d.en.trim()}`);
    setD({ ...blank(), day: d.day });
    en.current?.focus();
  };

  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8 }}>
        <Link title="Huỷ" onPress={onClose} />
        <T b s={17}>{word ? 'Sửa từ' : 'Từ mới'}</T>
        <Link right title="Lưu" onPress={() => save(false)} />
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets contentContainerStyle={{ padding: 16, paddingBottom: 40, gap: 14 }}>
        <View>
          {label('Tiếng Anh')}
          <TextInput ref={en} autoFocus value={d.en} onChangeText={(t) => set({ en: t })} accessibilityLabel="Tiếng Anh" autoCapitalize="none" autoCorrect={false} spellCheck={false} returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => vi.current?.focus()} style={[st.field, err?.field === 'en' && { borderColor: C.bad }]} />
        </View>
        <View>
          {label('Nghĩa tiếng Việt')}
          <TextInput ref={vi} value={d.vi} onChangeText={(t) => set({ vi: t })} accessibilityLabel="Nghĩa tiếng Việt" autoCapitalize="none" returnKeyType="done" onSubmitEditing={() => save(false)} style={[st.field, err?.field === 'vi' && { borderColor: C.bad }]} />
        </View>
        {!!err && <T b s={14} c={C.bad} accessibilityLiveRegion="polite">{err.text}</T>}
        {!!note && <T b s={14} c={C.ok} accessibilityLiveRegion="polite">{note}</T>}
        <View>
          {label('Câu ví dụ (không bắt buộc)')}
          <TextInput value={d.ex} onChangeText={(t) => set({ ex: t })} accessibilityLabel="Câu ví dụ" multiline style={[st.field, { minHeight: 80, textAlignVertical: 'top' }]} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 }}>
          <T b s={14}>Ngày học</T>
          {Platform.OS === 'ios' ? (
            <DateTimePicker value={parseDay(d.day)} mode="date" display="compact" locale="vi-VN" themeVariant="light" maximumDate={new Date()} onChange={(_, v) => v && set({ day: iso(v) })} />
          ) : (
            <T>{dayName(d.day)}</T>
          )}
        </View>
        {!word && <Btn kind="plain" title="Lưu và thêm từ nữa" onPress={() => save(true)} />}
      </ScrollView>
    </>
  );
}

export function WordSheet({ word: w, onClose, onEdit, onDelete }: { word: Word; onClose: () => void; onEdit: () => void; onDelete: () => void }) {
  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 8, paddingLeft: 16 }}>
        <T c={C.muted}>Thêm {dayName(w.day).toLowerCase()}</T>
        <IconBtn n="x" label="Đóng" onPress={onClose} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40, gap: 14 }}>
        <View style={{ flexDirection: 'row', gap: 12, justifyContent: 'space-between' }}>
          <T b style={[st.h1, { flex: 1 }]}>{w.en}</T>
          <IconBtn n="sound" label="Nghe phát âm" c={C.primary} bg={C.primaryLight} onPress={() => speak(w.en)} />
        </View>
        <T s={20}>{w.vi}</T>
        {!!w.ex && <T c={C.muted}>{w.ex}</T>}
        <T b s={14}>Các lần ôn gần đây</T>
        {w.h.length ? (
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>{w.h.slice(-8).map((g, i) => <Disc key={i} g={g} />)}</View>
        ) : (
          <T c={C.muted}>Chưa ôn lần nào.</T>
        )}
        <Btn kind="plain" title="Sửa từ" onPress={onEdit} />
        <Btn kind="danger" title="Xoá từ" onPress={onDelete} />
      </ScrollView>
    </>
  );
}
