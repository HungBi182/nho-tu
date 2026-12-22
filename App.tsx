import { SpaceGrotesk_600SemiBold } from '@expo-google-fonts/space-grotesk/600SemiBold';
import { SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk/700Bold';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Pressable, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { startAI } from './src/ai';
import { Ask, askStart } from './src/ask';
import { loadAsked } from './src/asked';
import { CheckIn, type Gate } from './src/checkin';
import { iso } from './src/logic';
import { due, getLove, loadLove } from './src/love';
import { readLove } from './src/love-file';
import { forgetWord, startNotifications } from './src/notify';
import { Review } from './src/review';
import { Home, Settings, Words, type Filter, type Nav } from './src/screens';
import { AddSheet, Sheet, WordSheet } from './src/sheets';
import { get, load, update, useStore } from './src/store';
import { C, hard, Icon, Link, press, T } from './src/ui';

const TABS = [['home', 'Hôm nay', 'home'], ['ask', 'Tra cứu', 'search'], ['words', 'Kho từ', 'cards'], ['settings', 'Cài đặt', 'gear']] as const;
type Tab = (typeof TABS)[number][0];
type Page = { kind: 'add' | 'word'; id?: number; key: number };

export default function App() {
  const [fonts, fontError] = useFonts({ SpaceGrotesk_600SemiBold, SpaceGrotesk_700Bold });
  const [ready, setReady] = useState(false);
  useEffect(() => {
    void Promise.all([load(), loadLove(readLove)]).finally(() => setReady(true));
  }, []);
  if (!ready || !(fonts || fontError)) return <View style={{ flex: 1, backgroundColor: C.yellow }} />;
  return (
    <SafeAreaProvider>
      <Main />
    </SafeAreaProvider>
  );
}

function Main() {
  const s = useStore();
  const bottom = Math.max(useSafeAreaInsets().bottom, 12);
  const [tab, setTab] = useState<Tab>('home');
  const [ask, setAsk] = useState(askStart);
  const [filter, setFilter] = useState<Filter>('all');
  const [sheet, setSheet] = useState<Page | null>(null);
  const lastSheet = useRef<Page>(null); // giữ nội dung trong lúc sheet trượt xuống
  if (sheet) lastSheet.current = sheet;
  const [review, setReview] = useState<{ key: number; only?: number[] } | null>(null);
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const say = useCallback((text: string, undo?: () => void) => {
    clearTimeout(timer.current);
    setToast({ text, undo });
    timer.current = setTimeout(() => setToast(null), undo ? 5000 : 2500);
  }, []);
  const [gate, setGate] = useState<Gate | null>(null);
  const fromNote = useRef(0); // lúc vừa mở app từ một thông báo
  useEffect(
    () =>
      startNotifications((id) => {
        fromNote.current = Date.now();
        if (!get().words.some((w) => w.id === id)) return;
        setSheet(null);
        setReview({ key: Date.now(), only: [id] });
      }),
    [],
  );

  // Câu hỏi mỗi ngày. Chờ một nhịp để biết có phải mở từ thông báo không; nếu phải thì để dành cho lần mở sau.
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const wake = () => {
      clearTimeout(t);
      t = setTimeout(() => {
        if (Date.now() - fromNote.current > 5000 && due(getLove(), iso(new Date()))) setGate((g) => g ?? 'ask');
      }, 700);
    };
    wake();
    const app = AppState.addEventListener('change', (a) => (a === 'active' ? wake() : clearTimeout(t)));
    return () => {
      clearTimeout(t);
      app.remove();
    };
  }, []);

  useEffect(startAI, []);
  useEffect(() => void loadAsked(), []);

  const open = (kind: Page['kind'], id?: number) => setSheet({ kind, id, key: Date.now() });
  const close = () => setSheet(null);
  const nav: Nav = {
    add: () => open('add'),
    word: (id) => open('word', id),
    start: () => setReview({ key: Date.now() }),
    hard: () => {
      setFilter('no');
      setTab('words');
    },
    toast: say,
    gate: setGate,
  };
  const remove = (id: number) => {
    const at = s.words.findIndex((w) => w.id === id);
    const gone = s.words[at];
    setSheet(null);
    void update((x) => ({ ...x, words: x.words.filter((w) => w.id !== id) }));
    forgetWord(id);
    say(`Đã xoá ${gone.en}`, () => void update((x) => ({ ...x, words: [...x.words.slice(0, at), gone, ...x.words.slice(at)] })));
  };
  const leaveReview = () => {
    setReview(null);
    setTab('home');
  };

  if (review)
    return (
      <>
        <StatusBar style="dark" />
        <Review key={review.key} only={review.only} close={leaveReview} />
      </>
    );

  const page = sheet ?? lastSheet.current;
  const word = s.words.find((w) => w.id === page?.id);
  return (
    <View style={{ flex: 1 }}>
      <StatusBar style="dark" />
      <View style={{ flex: 1 }}>
        {tab === 'home' ? <Home nav={nav} /> : tab === 'ask' ? <Ask state={ask} setState={setAsk} toast={say} settings={() => setTab('settings')} /> : tab === 'words' ? <Words nav={nav} filter={filter} setFilter={setFilter} /> : <Settings nav={nav} />}
        {toast && (
          <View accessibilityLiveRegion="polite" style={{ position: 'absolute', left: 16, right: 19, bottom: 12, minHeight: 52, borderRadius: 12, borderWidth: 2.5, borderColor: C.ink, backgroundColor: C.mint, boxShadow: hard(3), flexDirection: 'row', alignItems: 'center', paddingLeft: 14, paddingRight: 12, gap: 10 }}>
            <T b s={15} style={{ flex: 1, paddingVertical: 8 }}>{toast.text}</T>
            {toast.undo && <Link title="Hoàn tác" onPress={() => { toast.undo?.(); setToast(null); }} />}
          </View>
        )}
      </View>
      <View style={{ flexDirection: 'row', gap: 8, paddingTop: 11, paddingLeft: 14, paddingRight: 17, paddingBottom: bottom, backgroundColor: C.cream, borderTopWidth: 3, borderColor: C.ink }}>
        {TABS.map(([k, t, icon]) => (
          <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: k === tab }} onPress={() => setTab(k)} style={({ pressed }) => [{ flex: 1, height: 60, alignItems: 'center', justifyContent: 'center', borderWidth: 2.5, borderColor: C.ink, borderRadius: 14, backgroundColor: k === tab ? C.yellow : C.white }, press(pressed, 3)]}>
            <Icon n={icon} />
            <T b s={12} maxFontSizeMultiplier={1.2}>{t}</T>
          </Pressable>
        ))}
      </View>

      <Sheet visible={!!sheet} onClose={close}>
        {page?.kind === 'add' && <AddSheet key={page.key} word={word} onClose={close} onSaved={(en) => { close(); say(word ? 'Đã lưu thay đổi' : `Đã thêm ${en}`); }} />}
        {page?.kind === 'word' && word && <WordSheet word={word} onClose={close} onEdit={() => open('add', word.id)} onDelete={() => remove(word.id)} />}
      </Sheet>
      {gate && <CheckIn gate={gate} setGate={setGate} toast={say} />}
    </View>
  );
}
