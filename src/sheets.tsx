import DateTimePicker from '@react-native-community/datetimepicker';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Modal, Platform, Pressable, ScrollView, View, type TextInput } from 'react-native';
import { check, dayName, iso, parseDay, put, type Draft, type Word } from './logic';
import { aiError, askJson, useKeys } from './ai';
import { checkPrompt, readCheck, sameText, type Check, type Sense } from './lookup';
import { speak } from './review';
import { get, update } from './store';
import { Alert, Btn, C, Card, Disc, Example, Field, IconBtn, press, st, T, Tag } from './ui';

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
  const [hint, setHint] = useState<{ busy?: boolean; err?: string; got?: Check } | null>(null);
  const asked = useRef(''); // từ đã hỏi AI, để không tốn thêm lượt cho cùng một từ
  const run = useRef(0);
  useEffect(() => () => void run.current++, []);
  const en = useRef<ComponentRef<typeof TextInput>>(null);
  const vi = useRef<ComponentRef<typeof TextInput>>(null);
  const set = (p: Partial<Draft>) => {
    // Câu AI đi theo nghĩa đã chọn: tự sửa từ hay nghĩa thì bỏ câu đó.
    const stale = d.auto && !('ex' in p) && ('en' in p || 'vi' in p);
    setD((o) => ({ ...o, ...(stale && { ex: '', auto: false }), ...('ex' in p && { auto: false }), ...p }));
    if ('en' in p) {
      run.current++;
      setHint(null);
    }
    setErr(null);
    setNote('');
  };
  /** Hỏi AI một lần khi gõ xong từ: có sai chính tả không và nghĩa nào hay dùng. */
  const look = async () => {
    const q = d.en.trim();
    if (!ai || q.length < 2 || sameText(q, asked.current) || check(get(), { ...d, vi: 'x' }, word?.id)) return;
    asked.current = q;
    const id = ++run.current;
    setHint({ busy: true });
    try {
      const got = readCheck(await askJson(checkPrompt(q)), q);
      if (id === run.current) setHint({ got });
    } catch (e) {
      if (id !== run.current) return;
      asked.current = '';
      setHint({ err: `${aiError(e)} Bạn vẫn lưu từ được bình thường.` });
    }
  };
  const fix = (to: string) => {
    asked.current = to;
    setD((o) => ({ ...o, en: to }));
    setErr(null);
    setHint((h) => h && { ...h, got: h.got && { ...h.got, fix: '' } });
  };
  // Câu ví dụ người dùng tự gõ thì giữ nguyên.
  const choose = (x: Sense) => set(d.ex.trim() && !d.auto ? { vi: x.vi } : { vi: x.vi, ex: x.ex, auto: !!x.ex });
  const save = (more: boolean) => {
    const e = check(get(), d, word?.id);
    setErr(e);
    if (e) return (e.field === 'en' ? en : vi).current?.focus();
    void update((s) => put(s, d, word?.id));
    if (!more) return onSaved(d.en.trim());
    setNote(`Đã thêm ${d.en.trim()}`);
    run.current++;
    asked.current = '';
    setHint(null);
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
          <Field ref={en} autoFocus value={d.en} onChangeText={(t) => set({ en: t })} accessibilityLabel="Tiếng Anh" autoCapitalize="none" autoCorrect={false} spellCheck={false} returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => vi.current?.focus()} onBlur={() => void look()} bad={err?.field === 'en'} />
        </View>
        {!!hint?.got?.fix && (
          <Card style={{ backgroundColor: C.yellow, gap: 10 }}>
            <T>Có phải bạn muốn viết <T b>{hint.got.fix}</T>?</T>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <Btn title="Sửa lại" icon="check" onPress={() => fix(hint.got!.fix)} style={{ flex: 1 }} />
              <Btn title="Giữ nguyên" onPress={() => setHint({ got: { ...hint.got!, fix: '' } })} style={{ flex: 1 }} />
            </View>
          </Card>
        )}
        <View>
          {label('Nghĩa tiếng Việt')}
          <Field ref={vi} value={d.vi} onChangeText={(t) => set({ vi: t })} accessibilityLabel="Nghĩa tiếng Việt" autoCapitalize="none" returnKeyType="done" onSubmitEditing={() => save(false)} bad={err?.field === 'vi'} />
          {hint?.busy && <T s={14} c={C.muted} style={{ marginTop: 10 }}>AI đang tìm nghĩa…</T>}
          {!!hint?.err && <T s={14} c={C.muted} style={{ marginTop: 10 }}>{hint.err}</T>}
          {!!hint?.got && !hint.got.senses.length && <T s={14} c={C.muted} style={{ marginTop: 10 }}>AI không nhận ra từ này. Kiểm tra lại chính tả nhé.</T>}
          {!!hint?.got?.senses.length && (
            <View style={{ marginTop: 12, gap: 10 }}>
              <T s={14} c={C.muted}>AI gợi ý, chạm để dùng</T>
              {hint.got.senses.map((x, i) => (
                <Pressable key={i} accessibilityRole="button" accessibilityState={{ selected: d.vi === x.vi }} onPress={() => choose(x)} style={({ pressed }) => [{ borderWidth: 2.5, borderColor: C.ink, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, gap: 2, backgroundColor: d.vi === x.vi ? C.mint : C.white }, press(pressed, 3)]}>
                  <T b>{x.vi}</T>
                  {!!x.ex && <T s={14} c={C.muted}>{x.ex}</T>}
                </Pressable>
              ))}
            </View>
          )}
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
