import DateTimePicker from '@react-native-community/datetimepicker';
import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Modal, Platform, ScrollView, View, type TextInput } from 'react-native';
import { check, dayName, iso, parseDay, put, type Draft, type Word } from './logic';
import { useKeys } from './ai';
import { speak } from './review';
import { get, update } from './store';
import { Alert, Btn, C, Card, Disc, Example, Field, IconBtn, st, T, Tag } from './ui';

/** Cả app dùng chung một Modal: iOS không mở được Modal mới khi Modal cũ còn đang đóng. */
export const Sheet = ({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: ReactNode }) => (
  <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
    <View style={{ flex: 1, backgroundColor: C.cream }}>{children}</View>
  </Modal>
);
const label = (t: string) => <T b s={14} style={{ marginBottom: 6 }}>{t}</T>;

export function AddSheet({ word, onClose, onSaved }: { word?: Word; onClose: () => void; onSaved: (en: string) => void }) {
  const blank = (): Draft => ({ en: '', vi: '', ex: '', day: iso(new Date()) });
  const [d, setD] = useState<Draft>(word ? { en: word.en, vi: word.vi, ex: word.ex, day: word.day } : blank);
  const keys = useKeys();
  const ai = !!(keys.groq || keys.gemini);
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
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 16, paddingRight: 20, paddingTop: 16, paddingBottom: 8 }}>
        <T b accessibilityRole="header" style={{ fontSize: 26, lineHeight: 34 }}>{word ? 'Sửa từ' : 'Từ mới'}</T>
        <IconBtn n="x" label="Đóng" onPress={onClose} />
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets contentContainerStyle={{ padding: 16, paddingRight: 20, paddingBottom: 40, gap: 16 }}>
        <View>
          {label('Tiếng Anh')}
          <Field ref={en} autoFocus value={d.en} onChangeText={(t) => set({ en: t })} accessibilityLabel="Tiếng Anh" autoCapitalize="none" autoCorrect={false} spellCheck={false} returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => vi.current?.focus()} bad={err?.field === 'en'} />
        </View>
        <View>
          {label('Nghĩa tiếng Việt')}
          <Field ref={vi} value={d.vi} onChangeText={(t) => set({ vi: t })} accessibilityLabel="Nghĩa tiếng Việt" autoCapitalize="none" returnKeyType="done" onSubmitEditing={() => save(false)} bad={err?.field === 'vi'} />
        </View>
        {!!err && <Alert>{err.text}</Alert>}
        {!!note && <View accessibilityLiveRegion="polite" style={{ alignSelf: 'flex-start' }}><Tag bg={C.mint} s={14} deg={-1}>{note}</Tag></View>}
        <View>
          {label(ai ? 'Câu ví dụ (để trống thì AI tự viết)' : 'Câu ví dụ (không bắt buộc)')}
          <Field value={d.ex} onChangeText={(t) => set({ ex: t })} accessibilityLabel="Câu ví dụ" multiline style={{ minHeight: 84, textAlignVertical: 'top' }} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 }}>
          <T b s={14}>Ngày học</T>
          {Platform.OS === 'ios' ? (
            <DateTimePicker value={parseDay(d.day)} mode="date" display="compact" locale="vi-VN" themeVariant="light" maximumDate={new Date()} onChange={(_, v) => v && set({ day: iso(v) })} />
          ) : (
            <T>{dayName(d.day)}</T>
          )}
        </View>
        <Btn bg={C.yellow} title={word ? 'Lưu thay đổi' : 'Lưu từ'} onPress={() => save(false)} />
        {!word && <Btn title="Lưu và thêm từ nữa" onPress={() => save(true)} />}
      </ScrollView>
    </>
  );
}

export function WordSheet({ word: w, onClose, onEdit, onDelete }: { word: Word; onClose: () => void; onEdit: () => void; onDelete: () => void }) {
  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 16, paddingRight: 20, paddingTop: 16, paddingBottom: 4 }}>
        <Tag bg={C.purple}>Thêm {dayName(w.day).toLowerCase()}</Tag>
        <IconBtn n="x" label="Đóng" onPress={onClose} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingRight: 20, paddingBottom: 40, gap: 16 }}>
        <View style={{ flexDirection: 'row', gap: 12, justifyContent: 'space-between' }}>
          <T b style={[st.h1, { flex: 1 }]}>{w.en}</T>
          <IconBtn n="sound" label="Nghe phát âm" bg={C.mint} onPress={() => speak(w.en)} />
        </View>
        <T s={20}>{w.vi}</T>
        {!!w.ex && <Card><Example w={w} /></Card>}
        {!!w.ex && w.auto && <T s={14} c={C.muted}>Câu do AI viết. Muốn câu khác thì bấm Sửa từ rồi xoá câu này.</T>}
        <T b s={14}>Các lần ôn gần đây</T>
        {w.h.length ? (
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>{w.h.slice(-8).map((g, i) => <Disc key={i} g={g} />)}</View>
        ) : (
          <T c={C.muted}>Chưa ôn lần nào.</T>
        )}
        <Btn title="Sửa từ" onPress={onEdit} />
        <Btn bg={C.pink} title="Xoá từ" onPress={onDelete} />
      </ScrollView>
    </>
  );
}
