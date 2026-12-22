import { useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import { ActivityIndicator, Keyboard, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { aiError, askJson, useKeys } from './ai';
import { iso, put, splitExample } from './logic';
import { linePrompt, readEntry, readLine, readSay, sayPrompt, wordPrompt, type Entry, type Learn, type Line, type SayBoth } from './lookup';
import { speak } from './review';
import { get, update, useStore } from './store';
import { Alert, Btn, C, Card, Dots, Field, Head, IconBtn, Seg, st, T, Tag, Title } from './ui';

type Mode = 'line' | 'say' | 'word';
type Pane = { q: string; ctx: string; run: number; busy: boolean; err: string; asked: string; line?: Line; say?: SayBoth; word?: Entry; tone: 'daily' | 'formal' };
export type AskState = { mode: Mode } & Record<Mode, Pane>;
const pane: Pane = { q: '', ctx: '', run: 0, busy: false, err: '', asked: '', tone: 'daily' };
export const askStart: AskState = { mode: 'line', line: pane, say: pane, word: pane };

const M: Record<Mode, { tab: string; label: string; hint: string; ctx?: string; go: string }> = {
  line: { tab: 'Thoại phim', label: 'Câu thoại', hint: 'Dán câu thoại bạn không hiểu', ctx: 'Câu trước đó, tên phim hoặc cảnh', go: 'Giải thích' },
  say: { tab: 'Việt sang Anh', label: 'Câu tiếng Việt', hint: 'Nhập câu tiếng Việt bạn muốn nói', ctx: 'Nói với ai, ở đâu, chuyện gì', go: 'Viết câu tiếng Anh' },
  word: { tab: 'Tra từ', label: 'Từ cần tra', hint: 'Gõ một từ hoặc cụm tiếng Anh', go: 'Tra từ' },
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

/** `state` nằm ở App để đổi tab rồi quay lại vẫn còn câu đang hỏi. */
export function Ask({ state: s, setState, toast, settings }: { state: AskState; setState: Dispatch<SetStateAction<AskState>>; toast: (t: string) => void; settings: () => void }) {
  const top = useSafeAreaInsets().top;
  const words = useStore().words;
  const keys = useKeys();
  const { mode } = s;
  const p = s[mode];
  const m = M[mode];
  const patch = (k: Mode, x: Partial<Pane>, run?: number) => setState((o) => (run !== undefined && o[k].run !== run ? o : { ...o, [k]: { ...o[k], ...x } }));

  const go = async () => {
    const q = p.q.trim(), ctx = p.ctx.trim(), run = p.run + 1;
    if (!q) return patch(mode, { err: `${m.hint} trước nhé.` });
    if (p.busy) return;
    Keyboard.dismiss();
    patch(mode, { run, busy: true, err: '', asked: q, line: undefined, say: undefined, word: undefined });
    try {
      let got: Partial<Pane>;
      if (mode === 'line') got = { line: readLine(await askJson(linePrompt(q, ctx))) ?? undefined };
      else if (mode === 'say') {
        const say = readSay(await askJson(sayPrompt(q, ctx))) ?? undefined;
        got = { say, tone: say?.pick ?? 'daily' };
      } else got = { word: readEntry(await askJson(wordPrompt(q)), q) };
      const ok = got.line || got.say || got.word;
      patch(mode, { ...got, busy: false, err: ok ? '' : 'AI trả lời chưa đủ. Hỏi lại một lần nữa nhé.' }, run);
    } catch (e) {
      patch(mode, { busy: false, err: aiError(e) }, run);
    }
  };

  const saved = (en: string) => words.some((w) => w.en.toLowerCase() === en.trim().toLowerCase());
  const save = (x: Learn, auto = true) => {
    if (get().words.some((w) => w.en.toLowerCase() === x.en.toLowerCase())) return;
    void update((o) => put(o, { en: x.en, vi: x.vi, ex: x.ex, day: iso(new Date()), auto }));
    toast(`Đã thêm ${x.en}`);
  };
  const Add = ({ x, auto }: { x: Learn; auto?: boolean }) =>
    saved(x.en) ? <IconBtn n="check" label={`${x.en} đã có trong kho`} bg={C.mint} disabled onPress={() => {}} style={{ opacity: 1 }} /> : <IconBtn n="plus" label={`Thêm ${x.en} vào kho`} bg={C.yellow} onPress={() => save(x, auto)} />;
  const learnCard = (list: Learn[], from = '') =>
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
                {Add({ x: own ? { ...x, ex: from } : x, auto: !own })}
              </View>
            );
          })}
        </Card>
      </View>
    );

  const say = p.say?.[p.tone];
  return (
    <View style={{ flex: 1 }}>
      <Dots />
      <Head bg={C.purple} top={top}>
        <View style={{ minHeight: 50, justifyContent: 'center' }}>
          <T b c={C.white} accessibilityRole="header" style={st.h1}>Tra cứu</T>
        </View>
      </Head>
      <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: 20, paddingLeft: 16, paddingRight: 20, paddingBottom: 90, gap: 18 }}>
        <Seg value={mode} onChange={(k) => setState((o) => ({ ...o, mode: k }))} items={(Object.keys(M) as Mode[]).map((k): [Mode, string] => [k, M[k].tab])} />
        {!keys.groq && !keys.gemini ? (
          <Card style={{ gap: 10 }}>
            <T b s={20}>Cần khoá AI để tra cứu</T>
            <T c={C.muted}>Lấy khoá miễn phí của Groq hoặc Gemini, dán vào Cài đặt một lần là dùng được.</T>
            <Btn bg={C.yellow} title="Mở Cài đặt" onPress={settings} />
          </Card>
        ) : (
          <View style={{ gap: 12 }}>
            <Field key={mode} value={p.q} onChangeText={(q) => patch(mode, { q, err: '' })} accessibilityLabel={m.label} placeholder={m.hint} maxLength={400} multiline={mode !== 'word'} autoCapitalize={mode === 'word' ? 'none' : 'sentences'} autoCorrect={mode === 'say'} returnKeyType={mode === 'word' ? 'search' : 'default'} onSubmitEditing={mode === 'word' ? () => void go() : undefined} style={mode !== 'word' && { minHeight: 84, textAlignVertical: 'top' }} />
            {!!m.ctx && <Field value={p.ctx} onChangeText={(ctx) => patch(mode, { ctx })} accessibilityLabel="Ngữ cảnh" placeholder={m.ctx} maxLength={300} />}
            <Btn bg={C.yellow} title={p.busy ? 'Đang hỏi AI…' : m.go} onPress={() => void go()} />
          </View>
        )}
        {!!p.err && <Alert>{p.err}</Alert>}
        {p.busy && <ActivityIndicator color={C.ink} size="large" accessibilityLabel="Đang hỏi AI" />}

        {mode === 'line' && p.line && (
          <>
            <Answer tag="Nghĩa trong cảnh" text={p.line.meaning} />
            {!!(p.line.literal || p.line.tone || p.line.why) && (
              <Card style={{ gap: 12 }}>
                {!!p.line.literal && <Fact name="Nghĩa đen"><T>{p.line.literal}</T></Fact>}
                {!!p.line.tone && <Fact name="Sắc thái"><T>{p.line.tone}</T></Fact>}
                {!!p.line.why && <Fact name="Vì sao nói vậy"><T>{p.line.why}</T></Fact>}
              </Card>
            )}
            {p.line.alt.length > 0 && (
              <Card style={{ gap: 12 }}>
                <T b>Có thể hiểu khác</T>
                {p.line.alt.map((a) => <Fact key={a.when} name={a.when}><T>{a.meaning}</T></Fact>)}
              </Card>
            )}
            {learnCard(p.line.learn, p.asked)}
          </>
        )}
        {mode === 'say' && p.say && say && (
          <>
            <Seg value={p.tone} onChange={(tone) => patch('say', { tone })} items={[['daily', 'Hàng ngày'], ['formal', 'Trang trọng']]} />
            <Answer en tag={p.tone === p.say.pick ? 'Hợp tình huống này nhất' : p.tone === 'daily' ? 'Với bạn bè, người quen' : 'Với cấp trên, khách hàng'} text={say.en} />
            {!!(say.note || p.say.avoid.en) && (
              <Card style={{ gap: 12 }}>
                {!!say.note && <Fact name="Khi nào dùng"><T>{say.note}</T></Fact>}
                {!!p.say.avoid.en && (
                  <Fact name="Đừng nói">
                    <T style={{ textDecorationLine: 'line-through' }}>{p.say.avoid.en}</T>
                    {!!p.say.avoid.why && <T>{p.say.avoid.why}</T>}
                  </Fact>
                )}
              </Card>
            )}
            {learnCard(say.learn, say.en)}
          </>
        )}
        {mode === 'word' && p.word && (p.word.senses.length ? (
          <>
            <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ flex: 1 }}>
                <T b s={26}>{p.word.word}</T>
                {!!p.word.ipa && <T c={C.muted} style={{ fontFamily: undefined }}>{p.word.ipa}</T>}
              </View>
              <IconBtn n="sound" label="Nghe phát âm" bg={C.mint} onPress={() => speak(p.word!.word)} />
            </Card>
            <Card style={{ paddingVertical: 2, paddingHorizontal: 14 }}>
              {p.word.senses.map((x, i, all) => (
                <View key={i} style={[st.row, i === all.length - 1 && { borderBottomWidth: 0 }]}>
                  <View style={{ flex: 1, gap: 2 }}>
                    {!!x.pos && <T s={13} c={C.muted}>{x.pos}</T>}
                    <T b s={17}>{x.vi}</T>
                    {!!x.ex && <T s={15}>{x.ex}</T>}
                  </View>
                  {Add({ x: { en: p.word!.word, vi: x.vi, ex: x.ex } })}
                </View>
              ))}
            </Card>
          </>
        ) : (
          <Card style={{ gap: 6 }}>
            <T b s={20}>Không tìm thấy từ này</T>
            <T c={C.muted}>Kiểm tra lại chính tả rồi tra lần nữa nhé.</T>
          </Card>
        ))}
        {!!(p.line || p.say || p.word?.senses.length) && <T s={14} c={C.muted} style={st.onDots}>AI có thể sai. Câu quan trọng thì nên hỏi thêm người rành tiếng Anh.</T>}
      </ScrollView>
    </View>
  );
}
