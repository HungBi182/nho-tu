import { useState } from 'react';
import { Linking, Pressable, ScrollView, SectionList, Switch, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { byWeight, dayName, hhmm, iso, last, misses, pick, shift, slotMinutes, streak, withSamples, type Options } from './logic';
import { allowed, askPermission, sendTest } from './notify';
import { update, useStore } from './store';
import { Btn, C, DayHead, Icon, IconBtn, Seg, st, T, WordRow } from './ui';

export type Nav = {
  add: () => void;
  word: (id: number) => void;
  start: () => void;
  hard: () => void;
  toast: (text: string, undo?: () => void) => void;
};
const TAB_SPACE = 110;
const DOW = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

/** Xin quyền rồi bật nhắc. Đã từ chối trước đó thì iOS không hỏi lại, phải mở Cài đặt của máy. */
const turnOn = async (nav: Nav) => {
  if ((await allowed()) || (await askPermission())) {
    void update((s) => ({ ...s, opt: { ...s.opt, on: true } }));
    nav.toast('Đã bật nhắc từ');
  } else {
    nav.toast('Hãy bật Thông báo cho app');
    Linking.openSettings().catch(() => {});
  }
};

export function Home({ nav }: { nav: Nav }) {
  const s = useStore();
  const top = useSafeAreaInsets().top;
  const today = iso(new Date());
  const done = s.days.includes(today);
  const added = s.words.filter((w) => w.day === today);
  const hard = s.words.filter((w) => last(w) === 0).sort(byWeight);
  const lead = [...s.words].sort(byWeight)[0];
  const n = Math.min(s.opt.size, s.words.length);
  const days = streak(s.days);

  return (
    <View style={{ flex: 1, backgroundColor: C.primary, paddingTop: top }}>
      <ScrollView style={{ backgroundColor: C.white }} contentContainerStyle={{ paddingBottom: TAB_SPACE }} showsVerticalScrollIndicator={false} bounces={false}>
        <View style={{ backgroundColor: C.primary, padding: 16, paddingTop: 12, paddingBottom: 56 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 36 }}>
            <T c={C.white}>{dayName(today)}, {new Date().getDate()}/{new Date().getMonth() + 1}</T>
            {days > 0 && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.white, borderRadius: 99, paddingHorizontal: 12, minHeight: 36 }}>
                <Icon n="flame" c="#d35400" s={18} />
                <T b s={14}>{days} ngày liền</T>
              </View>
            )}
          </View>
          <T b c={C.white} style={[st.h1, { marginTop: 10 }]}>{!n ? 'Thêm từ đầu tiên nhé' : done ? 'Hôm nay ôn xong rồi' : `${n} từ đang chờ bạn`}</T>
          {lead ? (
            <>
              <View accessibilityElementsHidden style={{ height: 172, marginTop: 22, marginBottom: 24, alignItems: 'center' }}>
                {([['#8fa5ff', '-11deg', -22], ['#c3cfff', '7deg', 20], [C.white, '-2deg', 0]] as const).map(([bg, rotate, x], i) => (
                  <View key={i} style={{ position: 'absolute', top: 8, width: 226, height: 150, borderRadius: 20, padding: 14, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', transform: [{ translateX: x }, { rotate }] }}>
                    {i === 2 && (
                      <>
                        <T b s={26} style={{ textAlign: 'center' }} numberOfLines={3} adjustsFontSizeToFit>{lead.en}</T>
                        {misses(lead) > 0 && <T b s={13} c={C.bad} style={{ marginTop: 6 }}>Quên {misses(lead)} lần</T>}
                      </>
                    )}
                  </View>
                ))}
              </View>
              <Btn kind="white" title={done ? 'Ôn thêm một lượt' : 'Bắt đầu ôn'} onPress={nav.start} />
            </>
          ) : (
            <View style={{ gap: 12, marginTop: 20 }}>
              <Btn kind="white" title="Thêm từ" onPress={nav.add} />
              <Pressable accessibilityRole="button" onPress={() => void update((x) => withSamples(x))} style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
                <T b c={C.white}>Dùng thử với 5 từ mẫu</T>
              </Pressable>
            </View>
          )}
        </View>

        <View style={{ backgroundColor: C.white, borderTopLeftRadius: 28, borderTopRightRadius: 28, marginTop: -28, padding: 16, paddingTop: 20 }}>
          <View accessibilityLabel="Bảy ngày gần đây" style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 20 }}>
            {[6, 5, 4, 3, 2, 1, 0].map((i) => {
              const d = shift(new Date(), -i);
              const ok = s.days.includes(iso(d));
              return (
                <View key={i} style={{ alignItems: 'center', gap: 4 }}>
                  <T s={13} c={C.muted}>{DOW[d.getDay()]}</T>
                  <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: ok ? C.primary : C.bg, borderWidth: i ? 0 : 2, borderColor: C.primary }}>
                    {ok ? <Icon n="check" c={C.white} s={18} w={3.2} /> : <T b s={13} c={C.muted}>{d.getDate()}</T>}
                  </View>
                </View>
              );
            })}
          </View>

          {s.words.length > 0 && !s.opt.on && (
            <View style={{ backgroundColor: C.primaryLight, borderRadius: 20, padding: 16, marginBottom: 16, gap: 12 }}>
              <View style={{ flexDirection: 'row', gap: 12 }}>
                <Icon n="bell" c={C.primary} />
                <T style={{ flex: 1 }}>Nhắc {s.opt.per} lần mỗi ngày trên màn hình khóa, ưu tiên từ hay quên.</T>
              </View>
              <Btn title="Bật nhắc từ" onPress={() => void turnOn(nav)} />
            </View>
          )}

          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 44 }}>
            <T b s={20}>Thêm hôm nay</T>
            {added.length > 0 && <T c={C.muted}>{added.length} từ</T>}
          </View>
          {added.length ? added.map((w, i) => <WordRow key={w.id} w={w} end={i === added.length - 1} onPress={() => nav.word(w.id)} />) : <T c={C.muted}>Chưa có từ nào. Bấm nút + để thêm.</T>}

          {hard.length > 0 && (
            <>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 44, marginTop: 16 }}>
                <T b s={20}>Hay quên nhất</T>
                <Pressable accessibilityRole="button" onPress={nav.hard} style={{ minHeight: 44, justifyContent: 'center' }}>
                  <T b c={C.primary}>Xem cả {hard.length} từ</T>
                </Pressable>
              </View>
              {hard.slice(0, 3).map((w, i) => <WordRow key={w.id} w={w} end={i === Math.min(3, hard.length) - 1} onPress={() => nav.word(w.id)} />)}
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

export type Filter = 'all' | 'no' | 'yes';
export function Words({ nav, filter, setFilter }: { nav: Nav; filter: Filter; setFilter: (f: Filter) => void }) {
  const s = useStore();
  const top = useSafeAreaInsets().top;
  const [q, setQ] = useState('');
  const is = (f: Filter) => s.words.filter((w) => f === 'all' || (f === 'yes') === (last(w) === 1));
  const key = q.trim().toLowerCase();
  const list = is(filter).filter((w) => `${w.en} ${w.vi}`.toLowerCase().includes(key));
  const sections = [...new Set(list.map((w) => w.day))].sort().reverse().map((day) => ({ day, data: list.filter((w) => w.day === day) }));
  const [title, sub] = key
    ? ['Không thấy từ này', 'Thêm nó vào kho để học luôn.']
    : filter === 'yes'
      ? ['Chưa có từ nào đã nhớ', 'Ôn một lượt để có từ đầu tiên.']
      : filter === 'no' && s.words.length
        ? ['Bạn đã nhớ hết rồi', 'Thêm từ mới để học tiếp.']
        : ['Kho còn trống', 'Thêm từ đầu tiên để bắt đầu.'];

  return (
    <View style={{ flex: 1, backgroundColor: C.white, paddingTop: top, paddingHorizontal: 16 }}>
      <T b style={[st.h1, { marginTop: 12 }]}>Kho từ</T>
      <View style={{ marginTop: 12 }}>
        <TextInput value={q} onChangeText={setQ} accessibilityLabel="Tìm từ" placeholder="Tìm tiếng Anh hoặc tiếng Việt" placeholderTextColor="#74798e" returnKeyType="search" autoCapitalize="none" autoCorrect={false} clearButtonMode="while-editing" style={[st.field, { paddingLeft: 46 }]} />
        <View style={{ position: 'absolute', left: 14, top: 14, pointerEvents: 'none' }}><Icon n="search" c={C.muted} /></View>
      </View>
      <View style={{ marginTop: 12 }}>
        <Seg value={filter} onChange={setFilter} items={[['all', `Tất cả ${s.words.length}`], ['no', `Chưa nhớ ${is('no').length}`], ['yes', `Đã nhớ ${is('yes').length}`]]} />
      </View>
      <SectionList
        sections={sections}
        keyExtractor={(w) => String(w.id)}
        stickySectionHeadersEnabled={false}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: TAB_SPACE }}
        renderSectionHeader={({ section }) => <DayHead day={section.day} n={section.data.length} />}
        renderItem={({ item, index, section }) => <WordRow w={item} end={index === section.data.length - 1} onPress={() => nav.word(item.id)} />}
        ListEmptyComponent={
          <View style={{ alignItems: 'center', paddingTop: 56, paddingHorizontal: 24, gap: 6 }}>
            <T b s={20}>{title}</T>
            <T c={C.muted} style={{ textAlign: 'center' }}>{sub}</T>
            {(filter !== 'yes' || !!key) && <Btn title="Thêm từ" onPress={nav.add} style={{ marginTop: 14, alignSelf: 'stretch' }} />}
          </View>
        }
      />
    </View>
  );
}

const Step = ({ label, v, lo, hi, set }: { label: string; v: number; lo: number; hi: number; set: (n: number) => void }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12, borderBottomWidth: 1, borderColor: C.line }}>
    <T>{label}</T>
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <IconBtn n="minus" label={`${label}, sớm hơn`} bg={C.bg} disabled={v <= lo} onPress={() => set(v - 1)} />
      <T b style={{ width: 60, textAlign: 'center' }}>{v}:00</T>
      <IconBtn n="plus" label={`${label}, muộn hơn`} bg={C.bg} disabled={v >= hi} onPress={() => set(v + 1)} />
    </View>
  </View>
);

export function Settings({ nav }: { nav: Nav }) {
  const s = useStore();
  const o = s.opt;
  const top = useSafeAreaInsets().top;
  const set = (p: Partial<Options>) => void update((x) => ({ ...x, opt: { ...x.opt, ...p } }));
  const card = { backgroundColor: C.white, borderRadius: 20, paddingHorizontal: 16, marginBottom: 20 };
  const item = { paddingVertical: 14, borderBottomWidth: 1, borderColor: C.line, gap: 10 };
  const m = slotMinutes(o);
  const test = async () => {
    const w = pick(s.words);
    if (!w) return nav.toast('Thêm một từ trước đã');
    if (!(await allowed()) && !(await askPermission())) return void turnOn(nav);
    await sendTest(w);
    nav.toast('Khóa màn hình ngay, 5 giây nữa sẽ hiện');
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ paddingTop: top + 12, paddingHorizontal: 16, paddingBottom: TAB_SPACE }}>
      <T b style={st.h1}>Cài đặt</T>
      <T b s={14} c={C.muted} style={{ margin: 16, marginBottom: 8 }}>Thông báo màn hình khóa</T>
      <View style={card}>
        <View style={[item, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, !o.on && { borderBottomWidth: 0 }]}>
          <T>Nhắc từ trong ngày</T>
          <Switch accessibilityLabel="Nhắc từ trong ngày" value={o.on} onValueChange={(v) => (v ? void turnOn(nav) : set({ on: false }))} trackColor={{ true: C.primary }} />
        </View>
        {o.on && (
          <>
            <View style={item}>
              <T>Số lần mỗi ngày</T>
              <Seg value={o.per} onChange={(per) => set({ per })} items={[[6, '6'], [10, '10'], [15, '15'], [20, '20'], [30, '30']]} />
            </View>
            <Step label="Từ" v={o.from} lo={5} hi={o.to - 2} set={(from) => set({ from })} />
            <Step label="Đến" v={o.to} lo={o.from + 2} hi={23} set={(to) => set({ to })} />
            <View style={item}>
              <T s={14} c={C.muted}>Khoảng {m[1] - m[0]} phút một lần: {hhmm(m[0])}, {hhmm(m[1])}, {hhmm(m[2])}… {hhmm(m.at(-1)!)}</T>
            </View>
            <View style={[item, { borderBottomWidth: 0 }]}>
              <T>Nội dung hiện ra</T>
              <Seg value={o.vi} onChange={(vi) => set({ vi })} items={[[false, 'Chỉ tiếng Anh'], [true, 'Kèm nghĩa']]} />
            </View>
          </>
        )}
      </View>
      <Btn kind="plain" title="Gửi thử một thông báo" onPress={() => void test()} />
      <T b s={14} c={C.muted} style={{ margin: 16, marginTop: 24, marginBottom: 8 }}>Ôn trong app</T>
      <View style={card}>
        <View style={[item, { borderBottomWidth: 0 }]}>
          <T>Số thẻ mỗi lượt</T>
          <Seg value={o.size} onChange={(size) => set({ size })} items={[[5, '5'], [10, '10'], [20, '20'], [30, '30']]} />
        </View>
      </View>
    </ScrollView>
  );
}
