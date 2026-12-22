import * as Haptics from 'expo-haptics';
import * as Speech from 'expo-speech';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Platform, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { answer, begin, doneCount, grade, iso, last, misses, type Grade, type Word } from './logic';
import { get, update, useStore } from './store';
import { Btn, C, Card, Dots, Example, hard, Head, Icon, IconBtn, T, Tag, Title, WordCard } from './ui';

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
      <View style={{ flex: 1 }}>
        <Dots />
        <Head bg={bad.length ? C.yellow : C.mint} top={inset.top + 8}>
          <T b accessibilityRole="header" style={{ fontSize: 34, lineHeight: 42, letterSpacing: -0.8 }}>{bad.length ? `Nhớ ngay ${ok} trên ${ids.length} từ` : `Nhớ hết cả ${ids.length} từ`}</T>
        </Head>
        <ScrollView contentContainerStyle={{ padding: 16, paddingRight: 20, gap: 22, paddingBottom: 24 }} showsVerticalScrollIndicator={false}>
          <Card style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', height: 34, borderWidth: 3, borderColor: C.ink, borderRadius: 12, overflow: 'hidden' }}>
              {ok > 0 && <View style={{ flex: ok, backgroundColor: C.mint }} />}
              {bad.length > 0 && <View style={{ flex: bad.length, backgroundColor: C.pink, borderLeftWidth: ok ? 3 : 0, borderColor: C.ink }} />}
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <T b>{ok} đã nhớ</T>
              <T b>{bad.length} chưa nhớ</T>
            </View>
            <T c={C.muted}>{bad.length ? 'Các từ quên sẽ hiện nhiều hơn trên màn hình khóa.' : 'Các từ này sẽ hiện thưa dần để nhường chỗ cho từ khác.'}</T>
          </Card>
          {bad.length > 0 && (
            <View>
              <Title>Cần gặp lại</Title>
              <WordCard words={bad} />
            </View>
          )}
        </ScrollView>
        <View style={{ paddingLeft: 16, paddingRight: 20, paddingTop: 8, paddingBottom: inset.bottom + 16, gap: 14 }}>
          {bad.length > 0 && <Btn bg={C.pink} title={`Ôn lại ${bad.length} từ chưa nhớ`} onPress={() => setX(begin(pool(bad.map((v) => v.id)), bad.length))} />}
          <Btn bg={bad.length ? C.white : C.yellow} title="Về Hôm nay" onPress={close} />
        </View>
      </View>
    );
  }

  const ok = doneCount(x);
  return (
    <View style={{ flex: 1, paddingTop: inset.top }}>
      <Dots />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingRight: 16, paddingLeft: 14, paddingVertical: 8 }}>
        <IconBtn n="x" label="Thoát" onPress={close} />
        <View accessibilityRole="progressbar" style={{ flex: 1, height: 22, borderRadius: 11, borderWidth: 2.5, borderColor: C.ink, backgroundColor: C.white, overflow: 'hidden' }}>
          <View style={{ width: `${(ok / x.total) * 100}%`, height: '100%', backgroundColor: C.mint, borderRightWidth: ok ? 2.5 : 0, borderColor: C.ink }} />
        </View>
        <Tag bg={C.yellow} s={15}>{ok}/{x.total}</Tag>
      </View>
      {/* key đổi sau mỗi lần chấm để thẻ luôn bắt đầu từ mặt trước, kể cả khi vẫn là từ cũ */}
      <Flash key={`${w.id}-${w.h.length}-${x.queue.length}`} w={w} again={w.id in x.first} more={x.queue.length > 1} onGrade={onGrade} bottom={inset.bottom} />
    </View>
  );
}

function Flash({ w, again, more, onGrade, bottom }: { w: Word; again: boolean; more: boolean; onGrade: (g: Grade) => void; bottom: number }) {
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
      onMoveShouldSetPanResponder: (_, g) => !busy.current && Math.abs(g.dx) > 10 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderMove: (_, g) => dx.setValue(g.dx),
      onPanResponderRelease: (_, g) => (Math.abs(g.dx) > 90 ? leaveRef.current(g.dx > 0 ? 1 : 0) : back()),
      onPanResponderTerminate: back,
    });
  }, [dx]);

  const face = (from: string, to: string, bg: string) => ({
    position: 'absolute' as const, top: 0, bottom: 0, left: 0, right: 0, borderRadius: 26, borderWidth: 3, borderColor: C.ink, backgroundColor: bg, boxShadow: hard(7),
    alignItems: 'center' as const, justifyContent: 'center' as const, paddingHorizontal: 20, paddingVertical: 64, gap: 18,
    backfaceVisibility: 'hidden' as const,
    transform: [{ perspective: 1400 }, { rotateY: spin.interpolate({ inputRange: [0, 1], outputRange: [from, to] }) }],
  });
  const corner = { position: 'absolute' as const, top: 18, left: 18, maxWidth: '68%' as const };
  const hint = { position: 'absolute' as const, bottom: 16, left: 12, right: 12, textAlign: 'center' as const };
  const stamp = (g: Grade) => (
    <Animated.View style={{ position: 'absolute', top: 84, [g ? 'left' : 'right']: 20, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: g ? C.mint : C.pink, borderWidth: 3, borderColor: C.ink, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 14, boxShadow: hard(3), pointerEvents: 'none', transform: [{ rotate: g ? '-12deg' : '12deg' }], opacity: dx.interpolate({ inputRange: g ? [15, 85] : [-85, -15], outputRange: g ? [0, 1] : [1, 0], extrapolate: 'clamp' }) }}>
      <Icon n={g ? 'check' : 'x'} w={3.4} />
      <T b s={20}>{g ? 'Đã nhớ' : 'Chưa nhớ'}</T>
    </Animated.View>
  );
  const big = (t: string) => {
    const s = t.length > 40 ? 25 : t.length > 16 ? 29 : 36;
    return { fontSize: s, lineHeight: s * 1.24, letterSpacing: -0.6, textAlign: 'center' as const };
  };
  const forgot = again || last(w) === 0;

  return (
    <>
      <View style={{ flex: 1, marginLeft: 18, marginRight: 24, marginTop: 10, marginBottom: 24 }}>
        {more && <View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, borderWidth: 3, borderColor: C.ink, borderRadius: 26, backgroundColor: C.purple, transform: [{ rotate: '3deg' }] }} />}
        <Animated.View {...pan.panHandlers} style={{ flex: 1, transform: [{ translateX: dx }, { rotate: dx.interpolate({ inputRange: [-width, width], outputRange: ['-16deg', '16deg'] }) }] }}>
          <Pressable accessibilityRole="button" accessibilityLabel={open ? w.vi : w.en} accessibilityHint="Lật thẻ" accessibilityActions={[{ name: 'yes', label: 'Đã nhớ' }, { name: 'no', label: 'Chưa nhớ' }]} onAccessibilityAction={(e) => leave(e.nativeEvent.actionName === 'yes' ? 1 : 0)} onPress={() => !busy.current && setOpen(!open)} style={{ flex: 1 }}>
            <Animated.View style={face('0deg', '180deg', C.white)}>
              <Tag bg={forgot ? C.pink : C.purple} style={corner}>{again ? 'Gặp lại' : !w.h.length ? 'Từ mới' : forgot ? `Quên ${misses(w)} lần` : 'Ôn lại'}</Tag>
              <T b style={big(w.en)}>{w.en}</T>
              {!!w.ex && <Example w={w} style={{ textAlign: 'center' }} />}
              <T s={13} style={hint}>Chạm để lật, hoặc vuốt luôn</T>
            </Animated.View>
            <Animated.View style={face('-180deg', '0deg', C.yellow)}>
              <Tag style={corner}>{w.en}</Tag>
              <T b style={big(w.vi)}>{w.vi}</T>
              {!!w.ex && <Example w={w} bg={C.white} style={{ textAlign: 'center' }} />}
              <T s={13} style={hint}>Vuốt trái: chưa nhớ, phải: đã nhớ</T>
            </Animated.View>
          </Pressable>
          <IconBtn n="sound" label="Nghe phát âm" bg={C.mint} onPress={() => speak(w.en)} style={{ position: 'absolute', right: 14, top: 12 }} />
          {stamp(1)}
          {stamp(0)}
        </Animated.View>
      </View>
      <View style={{ flexDirection: 'row', gap: 14, paddingLeft: 18, paddingRight: 22, paddingBottom: bottom + 16 }}>
        <Btn big bg={C.pink} icon="x" title="Chưa nhớ" onPress={() => leave(0)} style={{ flex: 1, paddingHorizontal: 8 }} />
        <Btn big bg={C.mint} icon="check" title="Đã nhớ" onPress={() => leave(1)} style={{ flex: 1, paddingHorizontal: 8 }} />
      </View>
    </>
  );
}
