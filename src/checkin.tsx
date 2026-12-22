import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Image, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { iso } from './logic';
import { setLove, useLove } from './love';
import { photoUri } from './love-photo';
import { Btn, C, Card, Dots, hard, Icon, IconBtn, T } from './ui';

/** ask: câu hỏi mỗi ngày. pay: gói mở từ nút Không. store: gói mở từ Cài đặt, bấm X thì về Cài đặt. */
export type Gate = 'ask' | 'pay' | 'store';

const Pop = ({ children, label }: { children: ReactNode; label: string }) => {
  const inset = useSafeAreaInsets();
  const grow = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(grow, { toValue: 1, duration: 260, easing: Easing.out(Easing.back(1.4)), useNativeDriver: Platform.OS !== 'web' }).start();
  }, [grow]);
  return (
    // Nền tối nhận chạm nhưng không đóng: phải chọn một nút.
    <View accessibilityViewIsModal accessibilityLabel={label} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.45)' }]}>
      <ScrollView showsVerticalScrollIndicator={false} bounces={false} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingTop: inset.top + 12, paddingBottom: inset.bottom + 18, paddingLeft: 19, paddingRight: 25 }}>
        <Animated.View style={{ backgroundColor: C.cream, borderWidth: 3, borderColor: C.ink, borderRadius: 22, boxShadow: hard(6), transform: [{ scale: grow.interpolate({ inputRange: [0, 1], outputRange: [0.88, 1] }) }] }}>{children}</Animated.View>
      </ScrollView>
    </View>
  );
};

const W = 206, H = 170;
const Tape = ({ at }: { at: object }) => <View style={[{ position: 'absolute', width: 72, height: 24, backgroundColor: '#f3dc9d', borderWidth: 2, borderColor: C.ink, transform: [{ rotate: '-38deg' }] }, at]} />;
function Polaroid({ name, ratio, text }: { name: string; ratio: number; text: string }) {
  const [bad, setBad] = useState(false);
  if (bad) return null;
  // Phủ kín khung. Ảnh dọc thì lấy phần hơi lệch lên trên, vì mặt người thường ở đó.
  const w = Math.max(W, H * ratio), h = w / ratio;
  return (
    <View style={{ alignSelf: 'center', padding: 11, paddingBottom: 0, backgroundColor: C.white, borderWidth: 3, borderColor: C.ink, borderRadius: 8, boxShadow: hard(4), transform: [{ rotate: '-3deg' }] }}>
      <View style={{ width: W + 4, height: H + 4, borderWidth: 2, borderColor: C.ink, borderRadius: 4, overflow: 'hidden' }}>
        <Image source={{ uri: photoUri(name) }} onError={() => setBad(true)} accessibilityLabel={`Ảnh ${text}`} style={{ position: 'absolute', width: w, height: h, left: (W - w) / 2, top: (H - h) * 0.3 }} />
      </View>
      <T b style={{ textAlign: 'center', paddingVertical: 8 }} numberOfLines={1}>{text}</T>
      <Tape at={{ left: -28, top: 0 }} />
      <Tape at={{ right: -28, bottom: 2 }} />
    </View>
  );
}

export function CheckIn({ gate, setGate, toast }: { gate: Gate; setGate: (g: Gate | null) => void; toast: (t: string) => void }) {
  const l = useLove();
  const inset = useSafeAreaInsets();
  const [broken, setBroken] = useState(false);
  const her = l.her.trim(), me = l.me.trim();

  if (gate === 'ask')
    return (
      <Pop label={`Thông báo từ dev ${me}`}>
        <View style={{ backgroundColor: C.yellow, borderBottomWidth: 3, borderColor: C.ink, borderTopLeftRadius: 18, borderTopRightRadius: 18, paddingVertical: 12, paddingHorizontal: 10 }}>
          <T b s={17} style={{ textAlign: 'center' }}>THÔNG BÁO TỪ DEV {me.toUpperCase()}</T>
        </View>
        <View style={{ paddingTop: 24, paddingBottom: 22, paddingLeft: 18, paddingRight: 22, gap: 18 }}>
          {!!l.photo && <Polaroid key={l.photo} name={l.photo} ratio={l.ratio} text={`${me} & ${her}`} />}
          <T b s={26} accessibilityRole="header" style={{ textAlign: 'center', lineHeight: 33, letterSpacing: -0.4 }}>Hôm nay {her} có yêu {me} không?</T>
          <View style={{ gap: 14 }}>
            <Btn big bg={C.mint} title="CÓ" onPress={() => { setLove({ last: iso(new Date()) }); setGate(null); toast('Mai app sẽ hỏi lại'); }} />
            <Btn big bg={C.pink} title="KHÔNG" onPress={() => setGate('pay')} />
          </View>
        </View>
      </Pop>
    );

  const perks: [string, string, string][] = [
    ['broken', C.pink, `Mở khóa nút 'Không yêu ${me}' (1 lần duy nhất)`],
    ['card', C.yellow, 'Thanh toán một lần, không gia hạn'],
    ['clock', C.mint, 'Cho phép không yêu tạm thời, hôm sau hỏi lại'],
    ['note', C.yellow, `Đính kèm lý do gửi thẳng cho ${me}`],
  ];
  return (
    <View style={StyleSheet.absoluteFill}>
      <View accessibilityViewIsModal={!broken} accessibilityElementsHidden={broken} style={{ flex: 1 }}>
        <Dots />
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: inset.top + 10, paddingLeft: 12, paddingRight: 18, paddingBottom: 24, gap: 20 }}>
          <View style={{ backgroundColor: '#00c2a8', borderWidth: 3, borderColor: C.ink, borderRadius: 26, boxShadow: hard(6), paddingTop: 26, paddingBottom: 22, paddingHorizontal: 18, alignItems: 'center', gap: 14 }}>
            <View style={{ width: 80, height: 80, borderRadius: 20, borderWidth: 3, borderColor: C.ink, backgroundColor: C.white, boxShadow: hard(4), alignItems: 'center', justifyContent: 'center' }}>
              <Icon n="crown" s={46} w={1.8} />
            </View>
            <T b s={30} accessibilityRole="header" style={{ textAlign: 'center', lineHeight: 37, letterSpacing: -0.5 }}>Gói Không Yêu{'\n'}Tạm Thời</T>
            <View style={{ backgroundColor: C.yellow, borderWidth: 2.5, borderColor: C.ink, borderRadius: 10, paddingVertical: 6, paddingHorizontal: 12, transform: [{ rotate: '-1deg' }] }}>
              <T b s={14} style={{ textAlign: 'center' }}>Yêu cầu thanh toán để mở khóa nút 'Không'</T>
            </View>
            <IconBtn n="x" label={gate === 'store' ? 'Đóng' : 'Quay lại chọn Có hoặc Không'} onPress={() => setGate(gate === 'store' ? null : 'ask')} style={{ position: 'absolute', top: 12, right: 14, borderRadius: 23 }} />
          </View>
          <Card style={{ paddingVertical: 2, paddingHorizontal: 14 }}>
            {perks.map(([icon, bg, text], i) => (
              <View key={icon} accessible style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 68, paddingVertical: 10, borderTopWidth: i ? 2.5 : 0, borderColor: C.ink }}>
                <View style={{ width: 42, height: 42, borderRadius: 11, borderWidth: 2.5, borderColor: C.ink, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}><Icon n={icon} s={22} w={2.4} /></View>
                <T b style={{ flex: 1 }}>{text}</T>
                <Icon n="check" s={22} w={3.4} />
              </View>
            ))}
          </Card>
        </ScrollView>
        <View style={{ backgroundColor: C.cream, borderTopWidth: 3, borderColor: C.ink, paddingTop: 14, paddingLeft: 14, paddingRight: 19, paddingBottom: Math.max(inset.bottom, 12), gap: 10 }}>
          <Btn big bg={C.yellow} title="Tiếp tục • 500.000đ" onPress={() => setBroken(true)} />
          <T s={13} style={{ textAlign: 'center' }}>500.000đ mỗi lần bấm. Tự động hết hạn sau 24 giờ.</T>
          <T s={13} c={C.muted} style={{ textAlign: 'center' }}>Khôi phục giao dịch  •  Điều khoản  •  Quyền riêng tư</T>
        </View>
      </View>
      {broken && (
        <Pop label="Hệ thống đang lỗi">
          <View style={{ paddingTop: 22, paddingBottom: 22, paddingLeft: 18, paddingRight: 22, gap: 14 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 }}>
              <Icon n="warn" />
              <T b s={21} accessibilityRole="header">Hệ thống đang lỗi</T>
            </View>
            <View style={{ gap: 4 }}>
              <T style={{ textAlign: 'center' }}>Hệ thống đang lỗi, vui lòng thử lại sau.</T>
              <T s={14} c={C.muted} style={{ textAlign: 'center' }}>Hoặc quay lại bấm "Có" cho nhanh.</T>
            </View>
            <Btn bg={C.yellow} title="OK" onPress={() => setBroken(false)} />
          </View>
        </Pop>
      )}
    </View>
  );
}
