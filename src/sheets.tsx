import DateTimePicker from '@react-native-community/datetimepicker';
import { useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Modal, Platform, Pressable, ScrollView, View, type TextInput } from 'react-native';
import { check, dayName, iso, parseDay, put, type Draft, type Word } from './logic';
import { useDict } from './dict-file';
import { aiError, askJson, useKeys } from './ai';
import { checkPrompt, readCheck, type Check, type Sense } from './lookup';
import { speak } from './review';
import { get, update } from './store';
import { Alert, Btn, C, Card, Disc, ExampleBoth, Field, IconBtn, Link, press, st, T, Tag } from './ui';

/** Cả app dùng chung một Modal: iOS không mở được Modal mới khi Modal cũ còn đang đóng. */
export const Sheet = ({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: ReactNode }) => (
  <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
    <View style={{ flex: 1, backgroundColor: C.cream }}>{children}</View>
  </Modal>
);
const label = (t: string) => <T b s={14} style={{ marginBottom: 6 }}>{t}</T>;

export function AddSheet({ word, onClose, onSaved }: { word?: Word; onClose: () => void; onSaved: (en: string) => void }) {
  const blank = (): Draft => ({ en: '', vi: '', ex: '', tr: '', day: iso(new Date()) });
  const [d, setD] = useState<Draft>(word ? { en: word.en, vi: word.vi, ex: word.ex, tr: word.tr, day: word.day } : blank);
  const keys = useKeys();
  const ai = !!(keys.groq || keys.gemini);
  const [err, setErr] = useState<ReturnType<typeof check>>(null);
  const [note, setNote] = useState('');
  const [hint, setHint] = useState<{ busy?: boolean; err?: string; got?: Check } | null>(null);
  const typed = useRef(false); // mở để sửa mà chưa đụng ô tiếng Anh thì không gợi ý
  const mine = useRef(false); // bản dịch do người dùng gõ
  const given = useRef(''); // câu lấy từ gợi ý, đổi nghĩa thì được thay
  const run = useRef(0);
  useEffect(() => () => void run.current++, []);
  const en = useRef<ComponentRef<typeof TextInput>>(null);
  const vi = useRef<ComponentRef<typeof TextInput>>(null);
  const set = (p: Partial<Draft>) => {
    // Câu AI đi theo nghĩa đã chọn: tự sửa từ hay nghĩa thì bỏ câu đó.
    const stale = d.auto && !('ex' in p) && ('en' in p || 'vi' in p);
    // Đổi câu thì bản dịch cũ không còn đúng, trừ khi người dùng tự gõ.
    setD((o) => ({ ...o, ...(stale && { ex: '', tr: '', auto: false }), ...('ex' in p && { auto: false, ...(!mine.current && { tr: '' }) }), ...p }));
    if ('en' in p) {
      typed.current = true;
      run.current++;
      setHint(null);
    }
    setErr(null);
    setNote('');
  };
  // Từ điển gợi ý trong lúc gõ, không tốn lượt. AI chỉ được hỏi khi bấm nút.
  const dict = useDict();
  const [slow, setSlow] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setSlow(typed.current ? d.en.trim() : ''), 250);
    return () => clearTimeout(t);
  }, [d.en]);
  const book = useMemo(() => {
    if (!dict || slow.length < 2) return { senses: [], near: [] };
    const hits = dict.find(slow);
    // Mỗi từ loại lấy nghĩa đầu trước, rồi mới tới các nghĩa còn lại.
    const all = hits.flatMap((e) => e.senses.map((x, k) => ({ x, turn: e.senses.slice(0, k).filter((o) => o.pos === x.pos).length })));
    return { senses: all.sort((a, b) => a.turn - b.turn).slice(0, 5).map((a) => a.x), near: hits.length ? [] : dict.near(slow) };
  }, [dict, slow]);
  const look = async () => {
    const q = d.en.trim();
    if (hint?.busy) return;
    const id = ++run.current;
    setHint({ busy: true });
    try {
      const got = readCheck(await askJson(checkPrompt(q)), q);
      if (id === run.current) setHint({ got });
    } catch (e) {
      if (id === run.current) setHint({ err: `${aiError(e)} Bạn vẫn lưu từ được bình thường.` });
    }
  };
  const fix = (to: string) => {
    typed.current = true;
    setD((o) => ({ ...o, en: to }));
    setErr(null);
    setHint((h) => h && { ...h, got: h.got && { ...h.got, fix: '' } });
  };
  // Câu ví dụ người dùng tự gõ thì giữ nguyên.
  const choose = (x: Sense, fromAI: boolean) => {
    if (d.ex.trim() && !d.auto && d.ex !== given.current) return set({ vi: x.vi });
    // Ví dụ trong từ điển thường là cụm ngắn: có khoá AI thì để trống cho AI viết câu dễ nhớ hơn.
    const use = fromAI || !ai;
    given.current = use ? x.ex : '';
    set({ vi: x.vi, ex: use ? x.ex : '', tr: use ? x.tr : '', auto: fromAI && !!x.ex });
  };
  const save = (more: boolean) => {
    const e = check(get(), d, word?.id);
    setErr(e);
    if (e) return (e.field === 'en' ? en : vi).current?.focus();
    void update((s) => put(s, d, word?.id));
    if (!more) return onSaved(d.en.trim());
    setNote(`Đã thêm ${d.en.trim()}`);
    run.current++;
    typed.current = mine.current = false;
    given.current = '';
    setHint(null);
    setD({ ...blank(), day: d.day });
    en.current?.focus();
  };

  const fromAI = !!hint?.got?.senses.length;
  const senses: Sense[] = hint?.got?.senses.length ? hint.got.senses : book.senses;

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
        {!hint?.got && book.near.length > 0 && (
          <Card style={{ backgroundColor: C.yellow, gap: 10 }}>
            <T>Từ điển không có “{slow}”. Có phải bạn muốn viết:</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>{book.near.map((w) => <Btn key={w} title={w} onPress={() => fix(w)} />)}</View>
          </Card>
        )}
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
          {senses.length > 0 && (
            <View style={{ marginTop: 12, gap: 10 }}>
              <T s={14} c={C.muted}>{fromAI ? 'AI gợi ý, chạm để dùng' : 'Từ điển, chạm để dùng'}</T>
              {senses.map((x, i) => (
                <Pressable key={i} accessibilityRole="button" accessibilityState={{ selected: d.vi === x.vi }} onPress={() => choose(x, fromAI)} style={({ pressed }) => [{ borderWidth: 2.5, borderColor: C.ink, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, gap: 2, backgroundColor: d.vi === x.vi ? C.mint : C.white }, press(pressed, 3)]}>
                  <T b>{x.vi}</T>
                  {!!x.ex && <T s={14} c={C.muted}>{x.ex}</T>}
                </Pressable>
              ))}
            </View>
          )}
          {ai && slow.length > 1 && !hint?.busy && !hint?.got && <Link title="Hỏi AI nghĩa hay dùng, tốn 1 lượt" onPress={() => void look()} />}
        </View>
        {!!err && <Alert>{err.text}</Alert>}
        {!!note && <View accessibilityLiveRegion="polite" style={{ alignSelf: 'flex-start' }}><Tag bg={C.mint} s={14} deg={-1}>{note}</Tag></View>}
        <View>
          {label(ai ? 'Câu ví dụ (để trống thì AI tự viết)' : 'Câu ví dụ (không bắt buộc)')}
          <Field value={d.ex} onChangeText={(t) => set({ ex: t })} accessibilityLabel="Câu ví dụ" multiline style={{ minHeight: 84, textAlignVertical: 'top' }} />
        </View>
        {!!d.ex.trim() && (
          <View>
            {label(ai ? 'Dịch câu ví dụ (để trống thì AI tự dịch)' : 'Dịch câu ví dụ (không bắt buộc)')}
            <Field value={d.tr ?? ''} onChangeText={(t) => { mine.current = !!t.trim(); set({ tr: t }); }} accessibilityLabel="Dịch câu ví dụ" multiline style={{ minHeight: 60, textAlignVertical: 'top' }} />
          </View>
        )}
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
        {!!w.ex && <Card><ExampleBoth w={w} /></Card>}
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
