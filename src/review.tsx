import * as Haptics from 'expo-haptics';
import * as Speech from 'expo-speech';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Platform, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { answer, begin, doneCount, grade, iso, last, misses, type Grade, type Word } from './logic';
import { get, update, useStore } from './store';
import { Btn, C, Disc, IconBtn, st, T, WordRow } from './ui';

export const speak = (en: string) => {
  void Speech.stop();
  Speech.speak(en, { language: 'en-US', rate: 0.9 });
};
const tap = (g: Grade) => {
  if (Platform.OS === 'ios') void Haptics.notificationAsync(g ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning);
};
const native = Platform.OS !== 'web';
const pool = (ids?: number[]) => (ids ? get().words.filter((w) => ids.includes(w.id)) : get().words);

/** Một lượt ôn. `only` là danh sách mã từ cần ôn, dùng khi mở từ một thông báo. */
export function Review({ only, close }: { only?: number[]; close: () => void }) {
  const s = useStore();
  const [x, setX] = useState(() => begin(pool(only), only?.length ?? get().opt.size));
  const inset = useSafeAreaInsets();
  const w = s.words.find((v) => v.id === x.queue[0]);

  const onGrade = (g: Grade) => {
    const r = answer(x, g);
    tap(g);
    const finished = !r.next.queue.length;
    const today = iso(new Date());
    void update((v) => {
      const n = r.record === null ? v : grade(v, r.id, r.record);
      // Mở một từ lẻ từ màn hình khóa thì chưa tính là đã ôn cả ngày.
      return finished && !only && !n.days.includes(today) ? { ...n, days: [...n.days, today] } : n;
    });
    setX(r.next);
  };

  if (!w) {
    const ids = Object.keys(x.first).map(Number);
    const bad = s.words.filter((v) => x.first[v.id] === 0);
    const ok = ids.length - bad.length;
    return (
      <View style={{ flex: 1, backgroundColor: C.primary, paddingTop: inset.top }}>
        <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 24 }}>
          <T b c={C.white} style={st.h1}>{bad.length ? `Nhớ ngay ${ok} trên ${ids.length} từ` : `Nhớ hết cả ${ids.length} từ`}</T>
          <T c={C.white} style={{ marginTop: 8 }}>{bad.length ? 'Các từ quên sẽ hiện nhiều hơn trên màn hình khóa.' : 'Các từ này sẽ hiện thưa dần để nhường chỗ cho từ khác.'}</T>
          <View style={{ flexDirection: 'row', gap: 4, height: 22, marginTop: 24, marginBottom: 10 }}>
            {ok > 0 && <View style={{ flex: ok, borderRadius: 8, backgroundColor: '#8ff0a8' }} />}
            {bad.length > 0 && <View style={{ flex: bad.length, borderRadius: 8, backgroundColor: '#ffb3bf' }} />}
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <T b c={C.white}>{ok} đã nhớ</T>
            <T b c={C.white}>{bad.length} chưa nhớ</T>
          </View>
          {bad.length > 0 && (
            <View style={{ marginTop: 24, backgroundColor: C.white, borderRadius: 20, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 6 }}>
              <T b s={17}>Cần gặp lại</T>
              {bad.map((v, i) => <WordRow key={v.id} w={v} end={i === bad.length - 1} />)}
            </View>
          )}
        </ScrollView>
        <View style={{ padding: 16, paddingBottom: inset.bottom + 16, gap: 12 }}>
          {bad.length > 0 ? (
            <>
              <Btn kind="white" title={`Ôn lại ${bad.length} từ chưa nhớ`} onPress={() => setX(begin(pool(bad.map((v) => v.id)), bad.length))} />
              <Pressable accessibilityRole="button" onPress={close} style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
                <T b c={C.white}>Về Hôm nay</T>
              </Pressable>
            </>
          ) : (
            <Btn kind="white" title="Về Hôm nay" onPress={close} />
          )}
        </View>
      </View>
    );
  }

  const ok = doneCount(x);
  return (
    <View style={{ flex: 1, backgroundColor: C.primary, paddingTop: inset.top }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingRight: 16, paddingLeft: 6, paddingVertical: 6 }}>
        <IconBtn n="x" label="Thoát" c={C.white} onPress={close} />
        <View accessibilityRole="progressbar" style={{ flex: 1, height: 12, borderRadius: 9, backgroundColor: 'rgba(255,255,255,0.25)', overflow: 'hidden' }}>
          <View style={{ width: `${(ok / x.total) * 100}%`, height: 12, borderRadius: 9, backgroundColor: C.white }} />
        </View>
        <T b c={C.white}>{ok}/{x.total}</T>
      </View>
      {/* key đổi sau mỗi lần chấm để thẻ luôn bắt đầu từ mặt trước, kể cả khi vẫn là từ cũ */}
      <Card key={`${w.id}-${w.h.length}-${x.queue.length}`} w={w} again={w.id in x.first} onGrade={onGrade} bottom={inset.bottom} />
    </View>
  );
}

function Card({ w, again, onGrade, bottom }: { w: Word; again: boolean; onGrade: (g: Grade) => void; bottom: number }) {
  const width = useWindowDimensions().width;
  const [open, setOpen] = useState(false);
  const spin = useRef(new Animated.Value(0)).current;
  const dx = useRef(new Animated.Value(0)).current;
  const busy = useRef(false);

  useEffect(() => {
    Animated.timing(spin, { toValue: open ? 1 : 0, duration: 380, easing: Easing.bezier(0.2, 0.8, 0.2, 1), useNativeDriver: native }).start();
  }, [open, spin]);

  const leave = (g: Grade) => {
    if (busy.current) return;
    busy.current = true;
    Animated.timing(dx, { toValue: g ? width * 1.2 : -width * 1.2, duration: 200, useNativeDriver: native }).start(() => onGrade(g));
  };
  const leaveRef = useRef(leave);
  leaveRef.current = leave;
  const pan = useMemo(() => {
    const back = () => Animated.spring(dx, { toValue: 0, useNativeDriver: native }).start();
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => open && !busy.current && Math.abs(g.dx) > 10 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderMove: (_, g) => dx.setValue(g.dx),
      onPanResponderRelease: (_, g) => (Math.abs(g.dx) > 90 ? leaveRef.current(g.dx > 0 ? 1 : 0) : back()),
      onPanResponderTerminate: back,
    });
  }, [open, dx]);

  const face = (from: string, to: string, bg: string) => ({
    position: 'absolute' as const, top: 0, bottom: 0, left: 0, right: 0, borderRadius: 28, backgroundColor: bg,
    alignItems: 'center' as const, justifyContent: 'center' as const, paddingHorizontal: 22, paddingVertical: 56, gap: 12,
    backfaceVisibility: 'hidden' as const,
    transform: [{ perspective: 1400 }, { rotateY: spin.interpolate({ inputRange: [0, 1], outputRange: [from, to] }) }],
  });
  const corner = { position: 'absolute' as const, top: 18, left: 20, right: 64 };
  const hint = { position: 'absolute' as const, bottom: 18 };
  const size = (t: string) => (t.length > 40 ? 26 : t.length > 16 ? 30 : 40);

  return (
    <>
      <Animated.View {...pan.panHandlers} style={{ flex: 1, marginHorizontal: 20, marginTop: 14, marginBottom: 18, transform: [{ translateX: dx }, { rotate: dx.interpolate({ inputRange: [-width, width], outputRange: ['-14deg', '14deg'] }) }] }}>
        <Pressable accessibilityRole="button" accessibilityLabel={open ? w.vi : w.en} accessibilityHint="Lật thẻ" onPress={() => !busy.current && setOpen(!open)} style={{ flex: 1 }}>
          <Animated.View style={face('0deg', '180deg', C.white)}>
            <T b s={14} c={again || last(w) === 0 ? C.bad : C.muted} style={corner}>{again ? 'Gặp lại' : !w.h.length ? 'Từ mới' : last(w) === 0 ? `Quên ${misses(w)} lần` : 'Ôn lại'}</T>
            <T b s={size(w.en)} style={{ textAlign: 'center' }}>{w.en}</T>
            <T s={14} c={C.muted} style={hint}>Chạm để lật</T>
          </Animated.View>
          <Animated.View style={face('-180deg', '0deg', '#eaf0ff')}>
            <T b s={14} c={C.muted} style={corner} numberOfLines={1}>{w.en}</T>
            <T b s={size(w.vi)} style={{ textAlign: 'center' }}>{w.vi}</T>
            {!!w.ex && <T c="#4b5168" style={{ textAlign: 'center' }}>{w.ex}</T>}
            <T s={14} c={C.muted} style={hint}>Vuốt trái: chưa nhớ, phải: đã nhớ</T>
          </Animated.View>
        </Pressable>
        <IconBtn n="sound" label="Nghe phát âm" c={C.primary} onPress={() => speak(w.en)} style={{ position: 'absolute', right: 10, top: 8 }} />
      </Animated.View>
      <View style={{ flexDirection: 'row', gap: 12, paddingHorizontal: 20, paddingBottom: bottom + 16 }}>
        {open ? (
          ([0, 1] as const).map((g) => (
            <Pressable key={g} accessibilityRole="button" onPress={() => leave(g)} style={({ pressed }) => ({ flex: 1, minHeight: 64, borderRadius: 20, backgroundColor: C.white, flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.85 : 1 })}>
              <Disc g={g} s={32} />
              <T b s={17} c={g ? C.ok : C.bad}>{g ? 'Đã nhớ' : 'Chưa nhớ'}</T>
            </Pressable>
          ))
        ) : (
          <Btn kind="white" title="Xem nghĩa" onPress={() => setOpen(true)} style={{ flex: 1, minHeight: 64 }} />
        )}
      </View>
    </>
  );
}
