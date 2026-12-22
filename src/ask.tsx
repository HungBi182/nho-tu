import { useEffect, useMemo, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import { ActivityIndicator, Keyboard, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { aiError, askJson, useKeys, useUsage } from './ai';
import { recall, remember, useAsked } from './asked';
import type { DictEntry } from './dict';
import { useDict } from './dict-file';
import { flat } from './dict-key';
import { iso, put, splitExample } from './logic';
import { explainPrompt, linePrompt, readExplain, readLine, readSay, sayPrompt, type Learn } from './lookup';
import { speak } from './review';
import { get, update, useStore } from './store';
import { Alert, Btn, C, Card, Dots, Field, Head, IconBtn, Link, press, Seg, st, T, Tag, Title } from './ui';
import { costText } from './usage';

type Mode = 'line' | 'say' | 'word';
/** again: đang muốn hỏi lại dù đã có câu trả lời. pick: từ đang xem trong câu thoại. */
type Pane = { q: string; ctx: string; busy: string; err: string; again: boolean; pick: string; tone?: 'daily' | 'formal' };
export type AskState = { mode: Mode } & Record<Mode, Pane>;
const pane: Pane = { q: '', ctx: '', busy: '', err: '', again: false, pick: '' };
export const askStart: AskState = { mode: 'word', line: pane, say: pane, word: pane };

const M: Record<Mode, { tab: string; label: string; hint: string; ctx: string; go: string; prompt: (q: string, ctx: string) => string; ok: (r: unknown) => unknown; none: string }> = {
  word: { tab: 'Tra từ', label: 'Từ cần tra', hint: 'Gõ một từ hoặc cụm tiếng Anh', ctx: 'Bạn gặp ở câu nào? (có thể bỏ trống)', go: 'Hỏi AI giải thích thêm', prompt: explainPrompt, ok: readExplain, none: 'AI không nhận ra từ này. Kiểm tra lại chính tả nhé.' },
  line: { tab: 'Thoại phim', label: 'Câu thoại', hint: 'Dán câu thoại bạn không hiểu', ctx: 'Câu trước đó, tên phim hoặc cảnh', go: 'Hỏi AI nghĩa cả câu', prompt: linePrompt, ok: readLine, none: 'AI trả lời chưa đủ. Hỏi lại một lần nữa nhé.' },
  say: { tab: 'Việt sang Anh', label: 'Câu tiếng Việt', hint: 'Nhập câu tiếng Việt bạn muốn nói', ctx: 'Nói với ai, ở đâu, chuyện gì', go: 'Viết câu tiếng Anh', prompt: sayPrompt, ok: readSay, none: 'AI trả lời chưa đủ. Hỏi lại một lần nữa nhé.' },
};

const Fact = ({ name, children }: { name: string; children: ReactNode }) => (
  <View style={{ gap: 2 }}>
    <T s={14} c={C.muted}>{name}</T>
    {children}
  </View>
);
const Answer = ({ tag, text, en }: { tag: string; text: string; en?: boolean }) => (
  <Card style={{ backgroundColor: C.yellow, gap: 10, alignItems: 'flex-start' }}>
    <Tag>{tag}</Tag>
    <T b s={23} selectable style={{ lineHeight: 30 }}>{text}</T>
    {en && <IconBtn n="sound" label="Nghe câu này" onPress={() => speak(text)} />}
  </Card>
);

const FEW = 3;
/** Một mục từ điển. Từ nhiều nghĩa thì chỉ hiện vài nghĩa đầu để nút hỏi AI không bị đẩy xa. */
function Entry({ e, add }: { e: DictEntry; add: (x: Learn) => ReactNode }) {
  const [full, setFull] = useState(false);
  const more = e.senses.length - FEW;
  const list = full || more < 2 ? e.senses : e.senses.slice(0, FEW);
  const mixed = new Set(e.senses.map((x) => x.pos)).size > 1;
  return (
    <Card style={{ paddingBottom: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingBottom: 12, borderBottomWidth: 2.5, borderColor: C.ink }}>
        <View style={{ flex: 1 }}>
          <T b s={26}>{e.word}</T>
          {!!(e.ipa || !mixed) && <T c={C.muted} style={{ fontFamily: undefined }}>{[e.ipa, !mixed && e.senses[0].pos].filter(Boolean).join('  ')}</T>}
          {!!e.from && <T s={14} c={C.muted}>Từ gốc của “{e.from}”</T>}
        </View>
        <IconBtn n="sound" label="Nghe phát âm" bg={C.mint} onPress={() => speak(e.word)} />
      </View>
      {list.map((x, i) => (
        <View key={i} style={[st.row, i === list.length - 1 && { borderBottomWidth: 0 }]}>
          <View style={{ flex: 1, gap: 2 }}>
            {mixed && x.pos !== list[i - 1]?.pos && <T s={13} c={C.muted}>{x.pos}</T>}
            <T b s={17}>{x.vi}</T>
            {!!x.ex && <T s={15}>{x.ex}</T>}
            {!!x.tr && <T s={15} c={C.muted}>{x.tr}</T>}
          </View>
          {add({ en: e.word, vi: x.vi, ex: x.ex, tr: x.tr })}
        </View>
      ))}
      {list.length < e.senses.length && <Btn title={`Xem thêm ${more} nghĩa`} onPress={() => setFull(true)} style={{ marginBottom: 14 }} />}
      <T s={13} c={C.muted}>Nguồn: Wiktionary tiếng Việt</T>
    </Card>
  );
}

/** `state` nằm ở App để đổi tab rồi quay lại vẫn còn câu đang hỏi. */
export function Ask({ state: s, setState, toast, settings }: { state: AskState; setState: Dispatch<SetStateAction<AskState>>; toast: (t: string) => void; settings: () => void }) {
  const top = useSafeAreaInsets().top;
  const words = useStore().words;
  const keys = useKeys();
  const usage = useUsage();
  const asked = useAsked();
  const dict = useDict();
  const { mode } = s;
  const p = s[mode];
  const m = M[mode];
  const q = p.q.trim();
  const ai = !!(keys.groq || keys.gemini);
  const patch = (x: Partial<Pane>, k = mode) => setState((o) => ({ ...o, [k]: { ...o[k], ...x } }));

  const go = async () => {
    const ctx = p.ctx.trim();
    if (!q) return patch({ err: `${m.hint} trước nhé.` });
    if (p.busy) return;
    Keyboard.dismiss();
    patch({ busy: q, err: '' });
    // Người dùng gõ sang câu khác trong lúc chờ thì vẫn cất câu trả lời, nhưng không báo lỗi của câu cũ.
    const end = (err: string) => setState((o) => ({ ...o, [mode]: { ...o[mode], busy: '', ...(o[mode].q.trim() === q && { err, again: !!err && o[mode].again }) } }));
    try {
      const reply = await askJson(m.prompt(q, ctx));
      const ok = m.ok(reply);
      if (ok) remember({ mode, q, ctx, reply });
      end(ok ? '' : m.none);
    } catch (e) {
      end(aiError(e));
    }
  };

  // ---------- Từ điển ----------
  // Chờ ngừng gõ một chút rồi mới tra, để gõ nhanh không bị khựng.
  const target = mode === 'word' ? q : mode === 'line' ? p.pick : '';
  const [slow, setSlow] = useState(target);
  useEffect(() => {
    const t = setTimeout(() => setSlow(target), mode === 'word' ? 180 : 0);
    return () => clearTimeout(t);
  }, [target, mode]);
  const found = useMemo(() => {
    const hits = dict && slow ? dict.find(slow) : [];
    return { q: slow, hits, near: dict && slow && !hits.length ? dict.near(slow) : [] };
  }, [dict, slow]);
  const ready = !!dict && !!target && found.q === target;

  // ---------- Câu AI đã trả lời ----------
  const hit = p.again ? undefined : recall(asked, mode, q, p.ctx);
  const line = mode === 'line' && hit ? readLine(hit.reply) : null;
  const both = mode === 'say' && hit ? readSay(hit.reply) : null;
  const told = mode === 'word' && hit ? readExplain(hit.reply) : null;
  const tone = p.tone ?? both?.pick ?? 'daily';
  const one = both?.[tone];
  const answered = !!(line || both || told);

  // ---------- Lưu vào kho ----------
  const saved = (en: string) => words.some((w) => w.en.toLowerCase() === en.trim().toLowerCase());
  const save = (x: Learn, auto: boolean) => {
    if (get().words.some((w) => w.en.toLowerCase() === x.en.toLowerCase())) return;
    void update((o) => put(o, { ...x, day: iso(new Date()), auto }));
    toast(`Đã thêm ${x.en}`);
  };
  const Add = ({ x, auto = true }: { x: Learn; auto?: boolean }) =>
    saved(x.en) ? <IconBtn n="check" label={`${x.en} đã có trong kho`} bg={C.mint} disabled onPress={() => {}} style={{ opacity: 1 }} /> : <IconBtn n="plus" label={`Thêm ${x.en} vào kho`} bg={C.yellow} onPress={() => save(x, auto)} />;
  // Ví dụ trong từ điển thường là cụm ngắn, có khoá AI thì để AI viết câu dễ nhớ hơn.
  const addSense = (x: Learn) => Add({ x: ai ? { ...x, ex: '', tr: '' } : x, auto: false });
  const learnCard = (list: Learn[], from = '', tr = '') =>
    list.length > 0 && (
      <View>
        <Title>Nên học</Title>
        <Card style={{ paddingVertical: 2, paddingHorizontal: 14 }}>
          {list.map((x, i) => {
            // Câu thoại gốc dễ nhớ hơn câu ví dụ khác, nên dùng nó khi có chứa cụm từ này.
            const own = !!from && from.length <= 120 && !!splitExample(from, x.en)[1];
            return (
              <View key={x.en} style={[st.row, i === list.length - 1 && { borderBottomWidth: 0 }]}>
                <View style={{ flex: 1 }}>
                  <T b s={17}>{x.en}</T>
                  <T s={14} c={C.muted}>{x.vi}</T>
                </View>
                {Add({ x: own ? { ...x, ex: from, tr } : x, auto: !own })}
              </View>
            );
          })}
        </Card>
      </View>
    );

  const entries = ready && found.hits.map((e) => <Entry key={`${e.word}-${e.from}`} e={e} add={addSense} />);
  const missing = ready && !found.hits.length;
  const chips = [...new Set(p.q.replace(/[^\p{L}\p{N}'’\s-]/gu, ' ').split(/\s+/).filter((w) => /\p{L}/u.test(w)))].slice(0, 40);
  const free = <View style={{ alignSelf: 'flex-start' }}><Tag bg={C.mint}>Từ điển, không tốn lượt</Tag></View>;
  const chip = (w: string, on: boolean, tap: () => void) => (
    <Pressable key={w} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={tap} style={({ pressed }) => [st.btn, { minHeight: 44, paddingHorizontal: 12, backgroundColor: on ? C.yellow : C.white }, press(pressed, 3)]}>
      <T b>{w}</T>
    </Pressable>
  );

  return (
    <View style={{ flex: 1 }}>
      <Dots />
      <Head bg={C.purple} top={top}>
        <View style={{ minHeight: 50, justifyContent: 'center' }}>
          <T b c={C.white} accessibilityRole="header" style={st.h1}>Tra cứu</T>
        </View>
      </Head>
      <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: 20, paddingLeft: 16, paddingRight: 20, paddingBottom: 90, gap: 18 }}>
        <Seg value={mode} onChange={(k) => setState((o) => ({ ...o, mode: k }))} items={(['line', 'say', 'word'] as Mode[]).map((k): [Mode, string] => [k, M[k].tab])} />
        <Field key={mode} value={p.q} onChangeText={(t) => patch({ q: t, err: '', again: false, pick: '', tone: undefined })} accessibilityLabel={m.label} placeholder={m.hint} maxLength={400} multiline={mode !== 'word'} autoCapitalize={mode === 'word' ? 'none' : 'sentences'} autoCorrect={mode === 'say'} returnKeyType={mode === 'word' ? 'search' : 'default'} clearButtonMode="while-editing" style={mode !== 'word' && { minHeight: 84, textAlignVertical: 'top' }} />

        {dict === false && mode !== 'say' && <Alert>Không mở được từ điển. Đóng app rồi mở lại nhé.</Alert>}
        {mode === 'line' && chips.length > 0 && !!dict && (
          <>
            {free}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{chips.map((w) => chip(w, w === p.pick, () => { Keyboard.dismiss(); patch({ pick: w }); }))}</View>
            {!p.pick && <T s={14} c={C.muted} style={st.onDots}>Chạm một từ để xem nghĩa.</T>}
          </>
        )}
        {mode === 'word' && ready && found.hits.length > 0 && free}
        {mode !== 'say' && entries}
        {mode === 'word' && !q && <T s={14} c={C.muted} style={st.onDots}>Gõ đến đâu, nghĩa hiện ra đến đó. Không cần mạng.</T>}
        {missing && (
          <Card style={{ gap: 12 }}>
            <T b s={18}>Từ điển không có “{target}”</T>
            {found.near.length > 0 ? (
              <>
                <T c={C.muted}>Có phải bạn muốn tra từ này?</T>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{found.near.map((w) => chip(w, true, () => patch(mode === 'word' ? { q: w } : { pick: w })))}</View>
              </>
            ) : (
              <T c={C.muted}>{mode === 'line' ? 'Có thể là tên riêng hoặc tiếng lóng.' : 'Cụm từ và tiếng lóng thì hỏi AI ở dưới.'}</T>
            )}
          </Card>
        )}

        {!!q && !answered && (ai ? (
          <Card style={{ backgroundColor: C.purple, gap: 12 }}>
            {p.busy ? (
              <View accessibilityLiveRegion="polite" style={{ minHeight: 76, flexDirection: 'row', gap: 12, alignItems: 'center', justifyContent: 'center' }}>
                <ActivityIndicator color={C.white} />
                <T b c={C.white}>Đang hỏi AI…</T>
              </View>
            ) : (
              <>
                <Field value={p.ctx} onChangeText={(ctx) => patch({ ctx })} accessibilityLabel="Ngữ cảnh" placeholder={m.ctx} maxLength={300} />
                <Btn bg={C.yellow} title={m.go} onPress={() => void go()} />
                <T s={14} c={C.white}>{costText(usage, !!keys.groq, Date.now())}</T>
              </>
            )}
          </Card>
        ) : (
          <Card style={{ gap: 10 }}>
            <T b s={18}>{mode === 'say' ? 'Cần khoá AI để viết câu' : 'Muốn AI giải thích thêm?'}</T>
            <T c={C.muted}>Lấy khoá miễn phí của Groq hoặc Gemini, dán vào Cài đặt một lần là dùng được.</T>
            <Btn bg={C.yellow} title="Mở Cài đặt" onPress={settings} />
          </Card>
        ))}
        {!!p.err && <Alert>{p.err}</Alert>}

        {told && (
          <>
            <Answer tag="AI trả lời" text={told.meaning} />
            {!!(told.when || told.diff) && (
              <Card style={{ gap: 12 }}>
                {!!told.when && <Fact name="Khi nào dùng"><T>{told.when}</T></Fact>}
                {!!told.diff && <Fact name="Đừng nhầm với"><T>{told.diff}</T></Fact>}
              </Card>
            )}
            {learnCard(told.learn)}
          </>
        )}
        {line && (
          <>
            <Answer tag="Nghĩa trong cảnh" text={line.meaning} />
            {!!(line.literal || line.tone || line.why) && (
              <Card style={{ gap: 12 }}>
                {!!line.literal && <Fact name="Nghĩa đen"><T>{line.literal}</T></Fact>}
                {!!line.tone && <Fact name="Sắc thái"><T>{line.tone}</T></Fact>}
                {!!line.why && <Fact name="Vì sao nói vậy"><T>{line.why}</T></Fact>}
              </Card>
            )}
            {line.alt.length > 0 && (
              <Card style={{ gap: 12 }}>
                <T b>Có thể hiểu khác</T>
                {line.alt.map((a) => <Fact key={a.when} name={a.when}><T>{a.meaning}</T></Fact>)}
              </Card>
            )}
            {learnCard(line.learn, p.q.trim(), line.meaning)}
          </>
        )}
        {both && one && (
          <>
            <Seg value={tone} onChange={(t) => patch({ tone: t })} items={[['daily', 'Hàng ngày'], ['formal', 'Trang trọng']]} />
            <Answer en tag={tone === both.pick ? 'Hợp tình huống này nhất' : tone === 'daily' ? 'Với bạn bè, người quen' : 'Với cấp trên, khách hàng'} text={one.en} />
            {!!(one.note || both.avoid.en) && (
              <Card style={{ gap: 12 }}>
                {!!one.note && <Fact name="Khi nào dùng"><T>{one.note}</T></Fact>}
                {!!both.avoid.en && (
                  <Fact name="Đừng nói">
                    <T style={{ textDecorationLine: 'line-through' }}>{both.avoid.en}</T>
                    {!!both.avoid.why && <T>{both.avoid.why}</T>}
                  </Fact>
                )}
              </Card>
            )}
            {learnCard(one.learn, one.en, p.q.trim())}
          </>
        )}
        {answered && (
          <View>
            <T s={14} c={C.muted} style={st.onDots}>AI có thể sai. Câu trả lời đã lưu trên máy, xem lại không tốn lượt.</T>
            {ai && <Link title="Hỏi lại AI" onPress={() => patch({ again: true, ctx: hit?.ctx ?? '' })} />}
          </View>
        )}
      </ScrollView>
    </View>
  );
}
