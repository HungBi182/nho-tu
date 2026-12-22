import { useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, Path, Pattern, Rect } from 'react-native-svg';
import { dayName, last, misses, splitExample, type Grade, type Word } from './logic';

// ===== Neo-Brutalism Pop: đổi màu, font ở đây =====
export const C = {
  ink: '#111111', cream: '#fff8e7', white: '#ffffff', muted: '#4a4740',
  yellow: '#ffe600', // hành động chính, mục đang chọn, mặt sau thẻ
  mint: '#00f5d4', // đã nhớ
  pink: '#ff5d8f', // chưa nhớ, xoá, lỗi
  purple: '#9b5de5', // nhãn phụ, chữ trắng
};
export const F = { m: 'SpaceGrotesk_600SemiBold', b: 'SpaceGrotesk_700Bold' };
/** Bóng cứng, không mờ. */
export const hard = (n: number) => `${n}px ${n}px 0px ${C.ink}`;
/** Nhấn thì lún theo hướng bóng. */
export const press = (pressed: boolean, n = 3.5): ViewStyle => (pressed ? { transform: [{ translateX: 3 }, { translateY: 3 }], boxShadow: hard(0.5) } : { boxShadow: hard(n) });

export const T = ({ b, s = 16, c = C.ink, style, ...p }: TextProps & { b?: boolean; s?: number; c?: string }) => (
  <Text {...p} style={[{ fontFamily: b ? F.b : F.m, fontSize: s, color: c }, style]} />
);

const paths: Record<string, ReactNode> = {
  check: <Path d="M20 6 9 17l-5-5" />,
  x: <Path d="M18 6 6 18M6 6l12 12" />,
  plus: <Path d="M12 5v14M5 12h14" />,
  minus: <Path d="M5 12h14" />,
  home: <Path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM9 21v-7h6v7" />,
  cards: <><Rect x={3} y={7} width={13} height={14} rx={2} /><Path d="M8 3h11a2 2 0 0 1 2 2v12" /></>,
  gear: <><Path d="M4 7h9M18.5 7H20M4 17h1.5M10.5 17H20" /><Circle cx={16} cy={7} r={2.5} /><Circle cx={8} cy={17} r={2.5} /></>,
  sound: <><Path d="M11 5 6 9H3v6h3l5 4z" /><Path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" /></>,
  search: <><Circle cx={11} cy={11} r={7} /><Path d="m20 20-4-4" /></>,
  crown: <><Path d="M4 17 2.5 7.5 8 11l4-7 4 7 5.5-3.5L20 17z" fill="#ffe600" /><Path d="M4 20.5h16" /></>,
  broken: <><Path d="M12 20.5 4 12.5a5 5 0 0 1 8-6 5 5 0 0 1 8 6z" /><Path d="m12 6.5-2 4 4 2-2 4" /></>,
  card: <><Rect x={3} y={5} width={18} height={14} rx={2} /><Path d="M3 10h18M7 15h3" /></>,
  clock: <><Circle cx={12} cy={12} r={9} /><Path d="M12 7v5l3 2" /></>,
  note: <Path d="M4 4h16v12H10l-5 4v-4H4zM8 8.5h8M8 12h5" />,
  warn: <Path d="M12 3.5 2.5 20h19zM12 10v4M12 17v.1" />,
  bell: <Path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7M10 20h4" />,
};
export const Icon = ({ n, c = C.ink, s = 24, w = 2.6 }: { n: string; c?: string; s?: number; w?: number }) => (
  <Svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round">
    {paths[n]}
  </Svg>
);

/** Nền kem chấm bi, nằm yên phía sau nội dung cuộn. */
export const Dots = () => (
  <View style={[StyleSheet.absoluteFill, { backgroundColor: C.cream, pointerEvents: 'none' }]}>
    <Svg width="100%" height="100%">
      <Defs>
        <Pattern id="dots" patternUnits="userSpaceOnUse" width={18} height={18}>
          <Circle cx={9} cy={9} r={1.1} fill={C.ink} />
        </Pattern>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#dots)" />
    </Svg>
  </View>
);
export const Head = ({ bg, top, children }: { bg: string; top: number; children: ReactNode }) => (
  <View style={{ backgroundColor: bg, paddingTop: top + 10, paddingHorizontal: 16, paddingBottom: 16, borderBottomWidth: 3, borderColor: C.ink }}>{children}</View>
);
export const Card = ({ style, children }: { style?: StyleProp<ViewStyle>; children: ReactNode }) => <View style={[st.card, style]}>{children}</View>;
export const Title = ({ children, right }: { children: string; right?: ReactNode }) => (
  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 34, marginBottom: 8 }}>
    <T b s={18} accessibilityRole="header" style={st.onDots}>{children}</T>
    {right}
  </View>
);
/** Nhãn nghiêng nhẹ như sticker. */
export const Tag = ({ children, bg = C.white, s = 13, deg = -2, style }: { children: ReactNode; bg?: string; s?: number; deg?: number; style?: StyleProp<ViewStyle> }) => (
  <View style={[{ backgroundColor: bg, borderWidth: 2, borderColor: C.ink, borderRadius: 8, paddingHorizontal: 9, paddingVertical: 3, transform: [{ rotate: `${deg}deg` }] }, style]}>
    <T b s={s} c={bg === C.purple ? C.white : C.ink} numberOfLines={1}>{children}</T>
  </View>
);

export const Btn = ({ title, onPress, bg = C.white, icon, big, style }: { title: string; onPress: () => void; bg?: string; icon?: string; big?: boolean; style?: StyleProp<ViewStyle> }) => (
  <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [st.btn, { backgroundColor: bg, minHeight: big ? 60 : 52 }, press(pressed), style]}>
    {!!icon && <Icon n={icon} w={3.2} />}
    <T b s={big ? 18 : 16} style={{ textAlign: 'center', flexShrink: 1 }}>{title}</T>
  </Pressable>
);
export const IconBtn = ({ n, label, onPress, bg = C.white, disabled, style }: { n: string; label: string; disabled?: boolean; onPress: () => void; bg?: string; style?: StyleProp<ViewStyle> }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} style={({ pressed }) => [st.btn, { width: 46, minHeight: 46, paddingHorizontal: 0, backgroundColor: bg }, press(pressed || !!disabled), disabled && { opacity: 0.4 }, style]}>
    <Icon n={n} />
  </Pressable>
);
export const Link = ({ title, onPress, style }: { title: string; onPress: () => void; style?: StyleProp<TextStyle> }) => (
  <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ minHeight: 44, justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
    <T b style={[{ textDecorationLine: 'underline' }, style]}>{title}</T>
  </Pressable>
);
export const Field = ({ bad, style, onFocus, onBlur, ref, ...p }: TextInputProps & { bad?: boolean; ref?: Ref<ComponentRef<typeof TextInput>> }) => {
  const [on, setOn] = useState(false);
  return (
    <TextInput
      {...p}
      ref={ref}
      placeholderTextColor="#6d685c"
      selectionColor={C.purple}
      onFocus={(e) => { setOn(true); onFocus?.(e); }}
      onBlur={(e) => { setOn(false); onBlur?.(e); }}
      style={[st.field, on && { backgroundColor: '#fffbd1' }, bad && { backgroundColor: '#ffdbe6' }, style]}
    />
  );
};
export const Toggle = ({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) => (
  <Pressable accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: value }} hitSlop={8} onPress={() => onChange(!value)} style={{ width: 62, height: 36, borderRadius: 18, borderWidth: 2.5, borderColor: C.ink, backgroundColor: value ? C.mint : C.white, justifyContent: 'center', paddingHorizontal: 4, alignItems: value ? 'flex-end' : 'flex-start' }}>
    <View style={{ width: 23, height: 23, borderRadius: 12, borderWidth: 2.5, borderColor: C.ink, backgroundColor: C.white }} />
  </Pressable>
);

export const Disc = ({ g, s = 30 }: { g?: Grade; s?: number }) => (
  <View
    accessible
    accessibilityLabel={g === 1 ? 'Đã nhớ' : g === 0 ? 'Chưa nhớ' : 'Chưa ôn'}
    style={{ width: s, height: s, borderRadius: 9, borderWidth: 2.5, borderColor: C.ink, alignItems: 'center', justifyContent: 'center', backgroundColor: g === 1 ? C.mint : g === 0 ? C.pink : C.white }}>
    <Icon n={g === 1 ? 'check' : g === 0 ? 'x' : 'minus'} s={s * 0.58} w={3.6} />
  </View>
);

export const Example = ({ w, bg = C.yellow, style }: { w: Word; bg?: string; style?: StyleProp<TextStyle> }) => {
  const [a, b, c] = splitExample(w.ex, w.en);
  return (
    <T s={18} style={[{ lineHeight: 27 }, style]}>
      {a}
      <T b s={18} style={{ backgroundColor: bg }}>{b}</T>
      {c}
    </T>
  );
};
/** Câu ví dụ kèm bản dịch, chỉ dùng ở chỗ đã được xem nghĩa. */
export const ExampleBoth = ({ w, bg, center }: { w: Word; bg?: string; center?: boolean }) => (
  <View style={{ gap: 6 }}>
    <Example w={w} bg={bg} style={center && { textAlign: 'center' }} />
    {!!w.tr && <T s={16} style={center && { textAlign: 'center' }}>{w.tr}</T>}
  </View>
);

export const WordRow = ({ w, onPress, end }: { w: Word; onPress?: () => void; end?: boolean }) => (
  <Pressable disabled={!onPress} onPress={onPress} style={({ pressed }) => [st.row, end && { borderBottomWidth: 0 }, pressed && { opacity: 0.55 }]}>
    <Disc g={last(w)} />
    <View style={{ flex: 1 }}>
      <T b s={17}>{w.en}</T>
      <T s={14} c={C.muted}>{w.vi}</T>
    </View>
    {last(w) === 0 && misses(w) > 1 && <Tag bg={C.pink} s={12}>Quên {misses(w)} lần</Tag>}
  </Pressable>
);
export const WordCard = ({ words, onPress }: { words: Word[]; onPress?: (id: number) => void }) => (
  <Card style={{ paddingVertical: 2, paddingHorizontal: 14 }}>
    {words.map((w, i) => <WordRow key={w.id} w={w} end={i === words.length - 1} onPress={onPress && (() => onPress(w.id))} />)}
  </Card>
);

export function Seg<V extends string | number | boolean>({ items, value, onChange }: { items: [V, string][]; value: V; onChange: (v: V) => void }) {
  return (
    <View style={{ borderRadius: 14, boxShadow: hard(3) }}>
      <View style={{ flexDirection: 'row', borderWidth: 2.5, borderColor: C.ink, borderRadius: 14, overflow: 'hidden', backgroundColor: C.white }}>
        {items.map(([v, t], i) => (
          <Pressable key={String(v)} accessibilityRole="button" accessibilityState={{ selected: v === value }} onPress={() => onChange(v)} style={{ flex: 1, minHeight: 46, paddingHorizontal: 2, alignItems: 'center', justifyContent: 'center', borderLeftWidth: i ? 2.5 : 0, borderColor: C.ink, backgroundColor: v === value ? C.yellow : C.white }}>
            <T b s={14} numberOfLines={1} adjustsFontSizeToFit>{t}</T>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export const DayHead = ({ day, n }: { day: string; n: number }) => <Title right={<Tag s={12} deg={2}>{n} từ</Tag>}>{dayName(day)}</Title>;
export const Alert = ({ children }: { children: string }) => (
  <View accessibilityLiveRegion="polite" style={{ backgroundColor: C.pink, borderWidth: 2.5, borderColor: C.ink, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 }}>
    <T b s={14}>{children}</T>
  </View>
);

export const st = StyleSheet.create({
  card: { backgroundColor: C.white, borderWidth: 3, borderColor: C.ink, borderRadius: 22, boxShadow: hard(6), padding: 16 },
  btn: { flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 8, borderWidth: 2.5, borderColor: C.ink, borderRadius: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 66, paddingVertical: 10, borderBottomWidth: 2.5, borderColor: C.ink },
  field: { minHeight: 52, borderWidth: 2.5, borderColor: C.ink, borderRadius: 14, backgroundColor: C.white, boxShadow: hard(3), paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, fontFamily: F.m, color: C.ink },
  onDots: { backgroundColor: C.cream, paddingHorizontal: 6, marginLeft: -6 },
  h1: { fontSize: 30, lineHeight: 38, letterSpacing: -0.6 },
});
