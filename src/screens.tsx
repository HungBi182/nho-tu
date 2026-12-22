import { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, SectionList, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { byWeight, dayName, hhmm, iso, last, misses, needExample, pick, shift, slotMinutes, streak, withSamples, type Options } from './logic';
import { setKey, testKey, useKeys, useUsage, type Provider } from './ai';
import type { Gate } from './checkin';
import { named, setLove, useLove } from './love';
import { choosePhoto, removePhoto } from './love-photo';
import { backupName, fromBackup, merge, sizeOf, toBackup } from './backup';
import { pickText, shareText } from './files';
import { allowed, askPermission, sendTest } from './notify';
import { get, update, useStore } from './store';
import { describe } from './usage';
import { Alert, Btn, C, Card, DayHead, Dots, Field, hard, Head, Icon, IconBtn, Link, press, Seg, st, T, Tag, Title, Toggle, WordCard, WordRow } from './ui';

export type Nav = {
  add: () => void;
  word: (id: number) => void;
  start: () => void;
  hard: () => void;
  toast: (text: string, undo?: () => void) => void;
  gate: (g: Gate) => void;
};
// Lề phải rộng hơn vì bóng cứng đổ sang phải.
const page: ViewStyle = { paddingTop: 20, paddingLeft: 16, paddingRight: 20, paddingBottom: 32, gap: 24 };
const item: ViewStyle = { paddingVertical: 14, borderBottomWidth: 2.5, borderColor: C.ink, gap: 12 };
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
  const hardest = s.words.filter((w) => last(w) === 0).sort(byWeight);
  const lead = [...s.words].sort(byWeight)[0];
  const n = Math.min(s.opt.size, s.words.length);
  const days = streak(s.days);

  return (
    <View style={{ flex: 1 }}>
      <Dots />
      <Head bg={C.yellow} top={top}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 50 }}>
          <T style={{ flex: 1 }}>{dayName(today)}, {new Date().getDate()}/{new Date().getMonth() + 1}</T>
          {days > 0 && <Tag bg={C.purple} s={14}>{days} ngày liền</Tag>}
          <IconBtn n="plus" label="Thêm từ mới" onPress={nav.add} />
        </View>
        <T b accessibilityRole="header" style={[st.h1, { marginTop: 4 }]}>{!n ? 'Thêm từ đầu tiên nhé' : done ? 'Hôm nay ôn xong rồi' : `${n} từ đang chờ bạn`}</T>
      </Head>
      <ScrollView contentContainerStyle={page} showsVerticalScrollIndicator={false}>
        {lead ? (
          <View>
            <View accessibilityElementsHidden style={{ height: 172, marginBottom: 24, marginHorizontal: 34 }}>
              {([[C.mint, '-9deg', -10], [C.pink, '7deg', 10], [C.white, '-2deg', 0]] as const).map(([bg, rotate, x], i) => (
                <View key={i} style={{ position: 'absolute', top: 6, bottom: 0, left: 0, right: 0, borderWidth: 3, borderColor: C.ink, borderRadius: 20, padding: 14, gap: 10, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', transform: [{ translateX: x }, { rotate }], boxShadow: i === 2 ? hard(5) : undefined }}>
                  {i === 2 && (
                    <>
                      <T b s={28} style={{ textAlign: 'center' }} numberOfLines={3} adjustsFontSizeToFit>{lead.en}</T>
                      {misses(lead) > 0 && <Tag bg={C.pink} deg={0}>Quên {misses(lead)} lần</Tag>}
                    </>
                  )}
                </View>
              ))}
            </View>
            <Btn big bg={C.yellow} title={done ? 'Ôn thêm một lượt' : 'Bắt đầu ôn'} onPress={nav.start} />
          </View>
        ) : (
          <Card style={{ gap: 14 }}>
            <T>Nhập từ và nghĩa, app sẽ nhắc bạn cả ngày trên màn hình khóa.</T>
            <Btn bg={C.yellow} title="Thêm từ" onPress={nav.add} />
            <Btn title="Dùng thử với 5 từ mẫu" onPress={() => void update((x) => withSamples(x))} />
          </Card>
        )}

        <Card>
          <View accessibilityLabel="Bảy ngày gần đây" style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            {[6, 5, 4, 3, 2, 1, 0].map((i) => {
              const d = shift(new Date(), -i);
              const ok = s.days.includes(iso(d));
              return (
                <View key={i} style={{ alignItems: 'center', gap: 5 }}>
                  <T s={13}>{DOW[d.getDay()]}</T>
                  <View style={{ width: 36, height: 36, borderRadius: 10, borderWidth: 2.5, borderColor: C.ink, alignItems: 'center', justifyContent: 'center', backgroundColor: ok ? C.mint : C.white, boxShadow: i ? undefined : hard(2.5) }}>
                    {ok ? <Icon n="check" s={20} w={3.4} /> : <T s={13}>{d.getDate()}</T>}
                  </View>
                </View>
              );
            })}
          </View>
        </Card>

        {s.words.length > 0 && !s.opt.on && (
          <Card style={{ gap: 14 }}>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <Icon n="bell" />
              <T style={{ flex: 1 }}>Nhắc {s.opt.per} lần mỗi ngày trên màn hình khóa, ưu tiên từ hay quên.</T>
            </View>
            <Btn bg={C.mint} title="Bật nhắc từ" onPress={() => void turnOn(nav)} />
          </Card>
        )}

        {hardest.length > 0 && (
          <View>
            <Title right={hardest.length > 3 ? <Link title={`Xem cả ${hardest.length} từ`} onPress={nav.hard} style={{ backgroundColor: C.cream }} /> : undefined}>Hay quên nhất</Title>
            <WordCard words={hardest.slice(0, 3)} onPress={nav.word} />
          </View>
        )}
        {s.words.length > 0 && (
          <View>
            <Title right={added.length > 0 ? <Tag s={12} deg={2}>{added.length} từ</Tag> : undefined}>Thêm hôm nay</Title>
            {added.length ? <WordCard words={added} onPress={nav.word} /> : <Card><T>Chưa có từ nào. Bấm nút + ở trên để thêm.</T></Card>}
          </View>
        )}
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
  // Mỗi dòng tự vẽ phần khung thẻ của mình để danh sách dài vẫn cuộn mượt; chồng lên nhau 1px để không hở.
  const side = { backgroundColor: C.white, borderColor: C.ink, borderLeftWidth: 3, borderRightWidth: 3, paddingHorizontal: 14, boxShadow: `6px 0px 0px ${C.ink}` };

  return (
    <View style={{ flex: 1 }}>
      <Dots />
      <Head bg={C.mint} top={top}>
        <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 50 }}>
          <T b accessibilityRole="header" style={[st.h1, { flex: 1 }]}>Kho từ</T>
          <IconBtn n="plus" label="Thêm từ mới" bg={C.yellow} onPress={nav.add} />
        </View>
        <Field value={q} onChangeText={setQ} accessibilityLabel="Tìm từ" placeholder="Tìm tiếng Anh hoặc tiếng Việt" returnKeyType="search" autoCapitalize="none" autoCorrect={false} clearButtonMode="while-editing" style={{ marginTop: 10, marginRight: 3 }} />
      </Head>
      <SectionList
        sections={sections}
        keyExtractor={(w) => String(w.id)}
        stickySectionHeadersEnabled={false}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[page, { gap: 0 }]}
        ListHeaderComponent={<Seg value={filter} onChange={setFilter} items={[['all', `Tất cả ${s.words.length}`], ['no', `Chưa nhớ ${is('no').length}`], ['yes', `Đã nhớ ${is('yes').length}`]]} />}
        renderSectionHeader={({ section }) => <View style={{ paddingTop: 20 }}><DayHead day={section.day} n={section.data.length} /></View>}
        renderItem={({ item, index, section }) => {
          const first = !index;
          const end = index === section.data.length - 1;
          return (
            <View style={[side, !first && { marginTop: -1, paddingTop: 1 }, first && { borderTopWidth: 3, borderTopLeftRadius: 22, borderTopRightRadius: 22, boxShadow: `6px 6px 0px ${C.ink}` }, end && { borderBottomWidth: 3, borderBottomLeftRadius: 22, borderBottomRightRadius: 22, boxShadow: hard(6) }]}>
              {!first && <View style={{ height: 2.5, backgroundColor: C.ink }} />}
              <WordRow w={item} end onPress={() => nav.word(item.id)} />
            </View>
          );
        }}
        ListEmptyComponent={
          <Card style={{ marginTop: 20, gap: 8 }}>
            <T b s={20}>{title}</T>
            <T c={C.muted}>{sub}</T>
            {(filter !== 'yes' || !!key) && <Btn bg={C.yellow} title="Thêm từ" onPress={nav.add} style={{ marginTop: 8 }} />}
          </Card>
        }
      />
    </View>
  );
}

const Step = ({ label, v, lo, hi, set }: { label: string; v: number; lo: number; hi: number; set: (n: number) => void }) => (
  <View style={[item, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}>
    <T>{label}</T>
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <IconBtn n="minus" label={`${label}, sớm hơn`} disabled={v <= lo} onPress={() => set(v - 1)} />
      <T b style={{ width: 68, textAlign: 'center' }}>{v}:00</T>
      <IconBtn n="plus" label={`${label}, muộn hơn`} disabled={v >= hi} onPress={() => set(v + 1)} />
    </View>
  </View>
);

const AI: { p: Provider; name: string; note: string; url: string }[] = [
  { p: 'groq', name: 'Groq', note: 'Dùng trước', url: 'https://console.groq.com/keys' },
  { p: 'gemini', name: 'Google Gemini', note: 'Dự phòng khi Groq hết lượt', url: 'https://aistudio.google.com/apikey' },
];
/** Groq có thanh số lượt còn lại; Gemini chỉ có số đã dùng vì Google không báo. */
function Quota({ p }: { p: Provider }) {
  const usage = useUsage();
  const keys = useKeys();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 20_000);
    return () => clearInterval(t);
  }, []);
  const at = Math.max(now, Date.now());
  const q = describe(p, usage, at);
  const other: Provider = p === 'groq' ? 'gemini' : 'groq';
  const swap = q.out && !!keys[other] && usage[other].wait <= at;
  return (
    <View accessible style={{ gap: 6, marginTop: 4 }}>
      <T b s={15}>{q.text}</T>
      {q.bar !== null && (
        <View style={{ height: 22, borderRadius: 11, borderWidth: 2.5, borderColor: C.ink, backgroundColor: q.out ? C.pink : C.white, overflow: 'hidden' }}>
          {!q.out && <View style={{ width: `${q.bar * 100}%`, height: '100%', backgroundColor: C.yellow, borderRightWidth: q.bar < 1 ? 2.5 : 0, borderColor: C.ink }} />}
        </View>
      )}
      {q.out && q.bar === null && <Tag bg={C.pink}>Tạm hết lượt</Tag>}
      {!!q.note && <T s={14} c={C.muted}>{q.note}{swap ? ` Trong lúc chờ, app dùng ${other === 'groq' ? 'Groq' : 'Gemini'}.` : ''}</T>}
    </View>
  );
}

function KeyRow({ p, name, note, url, end }: (typeof AI)[number] & { end: boolean }) {
  const saved = useKeys()[p];
  const [text, setText] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    const key = text.trim();
    if (!key || busy) return;
    setBusy(true);
    setMsg('');
    const bad = await testKey(p, key);
    if (!bad) {
      try {
        await setKey(p, key);
        setText('');
      } catch {
        setMsg('Không lưu được vào máy. Thử lại nhé.');
      }
    } else setMsg(bad);
    setBusy(false);
  };
  return (
    <View style={{ paddingVertical: 14, borderBottomWidth: end ? 0 : 2.5, borderColor: C.ink, gap: 8 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <T b>{name}</T>
          <T s={14} c={C.muted}>{note}</T>
        </View>
        {saved ? <Tag bg={C.mint}>Đã kết nối</Tag> : null}
      </View>
      {saved ? (
        <>
          <Quota p={p} />
          <Link title="Gỡ khoá" onPress={() => void setKey(p, '').catch(() => setMsg('Không gỡ được. Thử lại nhé.'))} />
        </>
      ) : (
        <>
          <Field value={text} onChangeText={setText} placeholder="Dán khoá API vào đây" accessibilityLabel={`Khoá API ${name}`} secureTextEntry autoCapitalize="none" autoCorrect={false} returnKeyType="done" onSubmitEditing={() => void save()} />
          {!!text.trim() && <Btn bg={C.yellow} title={busy ? 'Đang thử…' : 'Lưu khoá'} onPress={() => void save()} style={{ marginTop: 6 }} />}
          <Link title="Lấy khoá miễn phí" onPress={() => void Linking.openURL(url)} />
        </>
      )}
      {!!msg && <Alert>{msg}</Alert>}
    </View>
  );
}

/** Chỉ hiện sau khi nhấn giữ chữ Cài đặt 3 giây. */
function Secret({ nav }: { nav: Nav }) {
  const l = useLove();
  const [msg, setMsg] = useState('');
  const toggle = (on: boolean) => {
    setMsg(on && !named(l) ? 'Nhập đủ hai tên trước nhé.' : '');
    if (!on || named(l)) setLove({ on });
  };
  const pickPhoto = async () => {
    setMsg('');
    try {
      await choosePhoto();
    } catch {
      setMsg('Không lấy được ảnh này. Thử ảnh khác nhé.');
    }
  };
  const name = (label: string, k: 'her' | 'me') => (
    <View style={{ gap: 6 }}>
      <T b s={14}>{label}</T>
      <Field value={l[k]} onChangeText={(t) => setLove({ [k]: t, ...(!t.trim() && { on: false }) })} accessibilityLabel={label} autoCapitalize="words" autoCorrect={false} maxLength={20} returnKeyType="done" />
    </View>
  );
  return (
    <View>
      <Title>Câu hỏi mỗi ngày</Title>
      <Card style={{ gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <T>Hỏi khi mở app</T>
          <Toggle label="Hỏi khi mở app" value={l.on} onChange={toggle} />
        </View>
        {name('Tên người được hỏi', 'her')}
        {name('Tên bạn', 'me')}
        {!!msg && <Alert>{msg}</Alert>}
        <Btn title={l.photo ? 'Đổi ảnh khác' : 'Chọn ảnh hai người'} onPress={() => void pickPhoto()} />
        {!!l.photo && <Link title="Bỏ ảnh" onPress={removePhoto} />}
        <Btn bg={C.yellow} title="Xem thử" onPress={() => (named(l) ? nav.gate('ask') : setMsg('Nhập đủ hai tên trước nhé.'))} />
        <T s={14} c={C.muted}>Mỗi ngày hỏi 1 lần, tới khi bấm Có. Tên và ảnh chỉ nằm trên máy này. Rời Cài đặt là mục này ẩn đi.</T>
      </Card>
    </View>
  );
}

export function Settings({ nav }: { nav: Nav }) {
  const love = useLove();
  const [secret, setSecret] = useState(false);
  const s = useStore();
  const o = s.opt;
  const top = useSafeAreaInsets().top;
  const set = (p: Partial<Options>) => void update((x) => ({ ...x, opt: { ...x.opt, ...p } }));
  const m = slotMinutes(o);
  const lack = needExample(s.words).length;
  const card = { paddingVertical: 2 };
  const end = { borderBottomWidth: 0 };
  const test = async () => {
    const w = pick(s.words);
    if (!w) return nav.toast('Thêm một từ trước đã');
    if (!(await allowed()) && !(await askPermission())) return void turnOn(nav);
    await sendTest(w);
    nav.toast('Khóa màn hình ngay, 5 giây nữa sẽ hiện');
  };

  const save = async () => {
    if (!s.words.length) return nav.toast('Chưa có từ nào để sao lưu');
    try {
      if (await shareText(backupName(), toBackup(get()))) nav.toast('Đã sao lưu');
    } catch {
      nav.toast('Không tạo được file. Thử lại nhé');
    }
  };
  const restore = async () => {
    try {
      const raw = await pickText();
      if (raw === null) return;
      const file = fromBackup(raw);
      if (!file) return nav.toast('Đây không phải file sao lưu của Nhớ Từ');
      const { next, added } = merge(get(), file);
      await update(() => next);
      nav.toast(added ? `Đã khôi phục ${added} từ` : 'Mọi từ trong file đã có sẵn');
    } catch {
      nav.toast('Không đọc được file. Thử lại nhé');
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <Dots />
      <Head bg={C.white} top={top}>
        <Pressable delayLongPress={3000} onLongPress={() => setSecret(true)}>
          <T b accessibilityRole="header" style={st.h1}>Cài đặt</T>
        </Pressable>
      </Head>
      <ScrollView contentContainerStyle={page} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        {secret && <Secret nav={nav} />}
        {love.on && (
          <Pressable accessibilityRole="button" accessibilityLabel="Nâng cấp gói" onPress={() => nav.gate('store')} style={({ pressed }) => [st.card, { backgroundColor: C.yellow, flexDirection: 'row', alignItems: 'center', gap: 14 }, press(pressed, 6)]}>
            <Icon n="crown" s={38} w={2} />
            <View style={{ flex: 1 }}>
              <T b s={19}>Nâng cấp gói</T>
              <T s={14}>Gói Không Yêu Tạm Thời</T>
            </View>
          </Pressable>
        )}
        <View>
          <Title>Màn hình khóa</Title>
          <Card style={card}>
            <View style={[item, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, !o.on && end]}>
              <T>Nhắc từ trong ngày</T>
              <Toggle label="Nhắc từ trong ngày" value={o.on} onChange={(v) => (v ? void turnOn(nav) : set({ on: false }))} />
            </View>
            {o.on && (
              <>
                <View style={item}>
                  <T>Số lần mỗi ngày</T>
                  <Seg value={o.per} onChange={(per) => set({ per })} items={[[6, '6'], [10, '10'], [15, '15'], [20, '20'], [30, '30']]} />
                  <T s={14} c={C.muted}>Khoảng {m[1] - m[0]} phút một lần: {hhmm(m[0])}, {hhmm(m[1])}, {hhmm(m[2])}… {hhmm(m.at(-1)!)}</T>
                </View>
                <Step label="Từ" v={o.from} lo={5} hi={o.to - 2} set={(from) => set({ from })} />
                <Step label="Đến" v={o.to} lo={o.from + 2} hi={23} set={(to) => set({ to })} />
                <View style={[item, end]}>
                  <T>Nội dung hiện ra</T>
                  <Seg value={o.vi} onChange={(vi) => set({ vi })} items={[[false, 'Chỉ tiếng Anh'], [true, 'Kèm nghĩa']]} />
                </View>
              </>
            )}
          </Card>
          <Btn title="Gửi thử một thông báo" onPress={() => void test()} style={{ marginTop: 20 }} />
        </View>
        <View>
          <Title>Ôn trong app</Title>
          <Card style={card}>
            <View style={[item, end]}>
              <T>Số thẻ mỗi lượt</T>
              <Seg value={o.size} onChange={(size) => set({ size })} items={[[5, '5'], [10, '10'], [20, '20'], [30, '30']]} />
            </View>
          </Card>
        </View>
        <View>
          <Title>Trợ lý AI</Title>
          <Card style={card}>
            {AI.map((a) => <KeyRow key={a.p} {...a} end={false} />)}
            <T s={14} c={C.muted} style={{ paddingVertical: 14 }}>
              {lack ? `${lack} từ chưa có câu ví dụ. ` : ''}Chỉ cần một trong hai khoá. Từ bạn thêm và câu bạn hỏi sẽ được gửi tới dịch vụ đó; khoá chỉ lưu trên máy này.
            </T>
          </Card>
        </View>
        <View>
          <Title right={<Tag s={12} deg={2}>{s.words.length} từ, {sizeOf(s)}</Tag>}>Sao lưu</Title>
          <Card style={{ gap: 12 }}>
            <T s={14} c={C.muted}>Từ vựng chỉ nằm trên máy này, xoá app là mất. Lưu file ra iCloud Drive hoặc gửi cho chính mình để phòng khi cần. File không chứa khoá AI.</T>
            <Btn bg={C.yellow} title="Sao lưu ra file" onPress={() => void save()} />
            <Btn title="Khôi phục từ file" onPress={() => void restore()} />
          </Card>
        </View>
        <View style={{ gap: 4 }}>
          <T s={14} c={C.muted} style={st.onDots}>Từ điển trong app lấy từ Wiktionary tiếng Việt, giấy phép CC BY-SA 4.0, đã rút gọn.</T>
          <Link title="Xem nguồn" onPress={() => void Linking.openURL('https://vi.wiktionary.org')} />
        </View>
      </ScrollView>
    </View>
  );
}
