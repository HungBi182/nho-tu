import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type TextProps, type ViewStyle } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { dayName, last, misses, type Grade, type Word } from './logic';

// ===== Đổi màu, font ở đây =====
export const C = {
  primary: '#2347d9', primaryDark: '#1733a3', primaryLight: '#e8edff',
  bg: '#f3f4f8', ink: '#1b2033', muted: '#646a80', line: '#e9ebf2', lineStrong: '#dcdfe9',
  ok: '#187a32', bad: '#c4112f', badBg: '#ffe5e9', white: '#fff',
};
export const F = { m: 'Nunito_600SemiBold', b: 'Nunito_800ExtraBold' };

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
  gear: <><Path d="M4 7h9M18.5 7H20M4 17h1.500M10.500 17H20" /><Circle cx={16} cy={7} r={2.5} /><Circle cx={8} cy={17} r={2.5} /></>,
  sound: <><Path d="M11 5 6 9H3v6h3l5 4z" /><Path d="M15.500 8.500a5 5 0 0 1 0 7M18.500 5.500a9 9 0 0 1 0 13" /></>,
  flame: <Path d="M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-2 1-3.500 2-4.500.5 1.500 1.200 2 2 2C10 8.500 10.500 5 12 3z" fill="#ffb347" />,
  search: <><Circle cx={11} cy={11} r={7} /><Path d="m20 20-4-4" /></>,
  bell: <Path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7M10 20h4" />,
};
export const Icon = ({ n, c = C.ink, s = 24, w = 2.2 }: { n: string; c?: string; s?: number; w?: number }) => (
  <Svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round">
    {paths[n]}
  </Svg>
);

export const Btn = ({ title, onPress, kind = 'primary', style }: { title: string; onPress: () => void; kind?: 'primary' | 'white' | 'plain' | 'danger'; style?: StyleProp<ViewStyle> }) => {
  const k = { primary: [C.primary, C.white, C.primaryDark], white: [C.white, C.primary, '#b9c6fa'], plain: [C.white, C.ink, C.lineStrong], danger: [C.badBg, C.bad, C.badBg] }[kind];
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        { minHeight: 54, borderRadius: 16, backgroundColor: k[0], alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 4, borderColor: k[2], opacity: pressed ? 0.85 : 1 },
        kind === 'plain' && { borderWidth: 2, borderBottomWidth: 4 },
        style,
      ]}>
      <T b c={k[1]} style={{ textAlign: 'center' }}>{title}</T>
    </Pressable>
  );
};

export const IconBtn = ({ n, label, onPress, c, bg, disabled, style }: { n: string; label: string; disabled?: boolean; onPress: () => void; c?: string; bg?: string; style?: StyleProp<ViewStyle> }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} style={({ pressed }) => [{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: bg, opacity: disabled ? 0.35 : pressed ? 0.6 : 1 }, style]}>
    <Icon n={n} c={c} />
  </Pressable>
);

export const Disc = ({ g, s = 28 }: { g?: Grade; s?: number }) => (
  <View
    accessible
    accessibilityLabel={g === 1 ? 'Đã nhớ' : g === 0 ? 'Chưa nhớ' : 'Chưa ôn'}
    style={{ width: s, height: s, borderRadius: s / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: g === 1 ? C.ok : g === 0 ? C.bad : '#e4e7f0' }}>
    <Icon n={g === 1 ? 'check' : g === 0 ? 'x' : 'minus'} c={g === undefined ? C.muted : C.white} s={s * 0.6} w={3.4} />
  </View>
);

export const WordRow = ({ w, onPress, end }: { w: Word; onPress?: () => void; end?: boolean }) => (
  <Pressable disabled={!onPress} onPress={onPress} style={({ pressed }) => [st.row, end && { borderBottomWidth: 0 }, pressed && { backgroundColor: C.bg }]}>
    <Disc g={last(w)} />
    <View style={{ flex: 1 }}>
      <T b s={17}>{w.en}</T>
      <T s={14} c={C.muted}>{w.vi}</T>
    </View>
    {last(w) === 0 && misses(w) > 1 && (
      <View style={st.tag}><T b s={13} c={C.bad}>Quên {misses(w)} lần</T></View>
    )}
  </Pressable>
);

export function Seg<V extends string | number | boolean>({ items, value, onChange }: { items: [V, string][]; value: V; onChange: (v: V) => void }) {
  return (
    <View style={st.seg}>
      {items.map(([v, t]) => (
        <Pressable key={String(v)} accessibilityRole="button" accessibilityState={{ selected: v === value }} onPress={() => onChange(v)} style={[st.segBtn, v === value && st.segOn]}>
          <T b={v === value} s={14} numberOfLines={1}>{t}</T>
        </Pressable>
      ))}
    </View>
  );
}

export const DayHead = ({ day, n }: { day: string; n: number }) => (
  <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingTop: 18, paddingBottom: 4 }}>
    <T b s={14} c={C.muted}>{dayName(day)}</T>
    <T b s={14} c={C.muted}>{n} từ</T>
  </View>
);

export const st = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 68, paddingVertical: 10, borderBottomWidth: 1, borderColor: C.line },
  tag: { backgroundColor: C.badBg, borderRadius: 99, paddingHorizontal: 9, paddingVertical: 3 },
  seg: { flexDirection: 'row', padding: 4, borderRadius: 14, backgroundColor: '#e9ebf2' },
  segBtn: { flex: 1, minHeight: 44, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: C.white },
  field: { minHeight: 52, borderWidth: 2, borderColor: C.lineStrong, borderRadius: 16, backgroundColor: C.white, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, fontFamily: F.m, color: C.ink },
  h1: { fontSize: 32, lineHeight: 40 },
});
