import { Nunito_600SemiBold } from '@expo-google-fonts/nunito/600SemiBold';
import { Nunito_800ExtraBold } from '@expo-google-fonts/nunito/800ExtraBold';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { forgetWord, startNotifications } from './src/notify';
import { Review } from './src/review';
import { Home, Settings, Words, type Filter, type Nav } from './src/screens';
import { AddSheet, Sheet, WordSheet } from './src/sheets';
import { get, load, update, useStore } from './src/store';
import { C, Icon, T } from './src/ui';

const TABS = [['home', 'Hôm nay', 'home'], ['words', 'Kho từ', 'cards'], ['settings', 'Cài đặt', 'gear']] as const;
type Tab = (typeof TABS)[number][0];
type Page = { kind: 'add' | 'word'; id?: number; key: number };

export default function App() {
  const [fonts, fontError] = useFonts({ Nunito_600SemiBold, Nunito_800ExtraBold });
  const [ready, setReady] = useState(false);
  useEffect(() => {
    void load().finally(() => setReady(true));
  }, []);
  if (!ready || !(fonts || fontError)) return <View style={{ flex: 1, backgroundColor: C.primary }} />;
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
  useEffect(
    () =>
      startNotifications((id) => {
        if (!get().words.some((w) => w.id === id)) return;
        setSheet(null);
        setReview({ key: Date.now(), only: [id] });
      }),
    [],
  );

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
        <StatusBar style="light" />
        <Review key={review.key} only={review.only} close={leaveReview} />
      </>
    );

  const page = sheet ?? lastSheet.current;
  const word = s.words.find((w) => w.id === page?.id);
  return (
    <View style={{ flex: 1 }}>
      <StatusBar style={tab === 'home' ? 'light' : 'dark'} />
      {tab === 'home' ? <Home nav={nav} /> : tab === 'words' ? <Words nav={nav} filter={filter} setFilter={setFilter} /> : <Settings nav={nav} />}

      <View style={{ position: 'absolute', left: 16, right: 92, bottom, height: 64, borderRadius: 32, backgroundColor: C.white, flexDirection: 'row', paddingHorizontal: 8, boxShadow: '0 6px 20px rgba(20,30,80,0.22)', borderWidth: 1, borderColor: C.line }}>
        {TABS.map(([k, t, icon]) => (
          <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: k === tab }} onPress={() => setTab(k)} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <Icon n={icon} c={k === tab ? C.primary : C.muted} />
            <T s={12} b={k === tab} c={k === tab ? C.primary : C.muted} maxFontSizeMultiplier={1.2}>{t}</T>
          </Pressable>
        ))}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Thêm từ mới" onPress={nav.add} style={({ pressed }) => ({ position: 'absolute', right: 16, bottom, width: 64, height: 64, borderRadius: 32, backgroundColor: pressed ? C.primaryDark : C.primary, alignItems: 'center', justifyContent: 'center' })}>
        <Icon n="plus" c={C.white} s={28} />
      </Pressable>

      {toast && (
        <View accessibilityLiveRegion="polite" style={{ position: 'absolute', left: 16, right: 16, bottom: bottom + 76, minHeight: 52, borderRadius: 16, backgroundColor: C.ink, flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 8 }}>
          <T s={15} c={C.white} style={{ flex: 1, paddingVertical: 8 }}>{toast.text}</T>
          {toast.undo && (
            <Pressable accessibilityRole="button" onPress={() => { toast.undo?.(); setToast(null); }} style={{ minHeight: 44, paddingHorizontal: 10, justifyContent: 'center' }}>
              <T b c="#b9c6fa">Hoàn tác</T>
            </Pressable>
          )}
        </View>
      )}

      <Sheet visible={!!sheet} onClose={close}>
        {page?.kind === 'add' && <AddSheet key={page.key} word={word} onClose={close} onSaved={(en) => { close(); say(word ? 'Đã lưu thay đổi' : `Đã thêm ${en}`); }} />}
        {page?.kind === 'word' && word && <WordSheet word={word} onClose={close} onEdit={() => open('add', word.id)} onDelete={() => remove(word.id)} />}
      </Sheet>
    </View>
  );
}
