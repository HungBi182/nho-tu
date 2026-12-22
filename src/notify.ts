import { requireOptionalNativeModule } from 'expo';
import * as N from 'expo-notifications';
import { AppState, Platform } from 'react-native';
import { grade, last, MAX_SLOTS, misses, schedule, splitExample, type Grade, type Word } from './logic';
import { get, subscribe, update } from './store';

// Có trong bản cài bằng .ipa. Trong Expo Go thì không có, khi đó JavaScript tự xử lý (chỉ chạy khi app chưa tắt hẳn).
const log = requireOptionalNativeModule<{ read(): { id: number; g: Grade }[]; drop(n: number): void }>('AnswerLog');
const supported = Platform.OS === 'ios';

const content = (w: Word): N.NotificationContentInput => {
  const n = misses(w);
  const [pre, hit] = splitExample(w.ex ?? '', w.en);
  // Câu ví dụ là gợi ý. Chưa có câu thì dùng lời nhắc.
  const front = get().opt.vi ? w.vi : w.ex ? w.ex : last(w) === 0 ? `Bạn đã quên từ này ${n} lần. Nhấn giữ để xem nghĩa.` : 'Còn nhớ nghĩa không? Nhấn giữ để xem.';
  const frontCategory = get().opt.vi ? 'graded' : 'word';
  return {
    title: w.en,
    body: front,
    sound: 'default',
    categoryIdentifier: frontCategory,
    data: { wordId: w.id, front, back: w.vi, ex: w.ex, at: pre.length, len: hit.length, frontCategory },
  };
};

// ---------- Quyền ----------
export const allowed = async () => supported && (await N.getPermissionsAsync()).granted;
export const askPermission = async () =>
  supported && (await N.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } })).granted;

// ---------- Lịch nhắc ----------
let dirty = true;
let timer: ReturnType<typeof setTimeout> | undefined;
let chain: Promise<void> = Promise.resolve();

const plan = async () => {
  dirty = false;
  if (!get().opt.on || !(await allowed())) return N.cancelAllScheduledNotificationsAsync();
  const slots = schedule(get());
  // Trùng mã thì iOS thay thông báo cũ, nên không có lúc nào lịch bị trống.
  await Promise.all(
    slots.map(({ at, word }, i) =>
      N.scheduleNotificationAsync({
        identifier: `slot-${i}`,
        content: content(word),
        trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: at },
      }),
    ),
  );
  await Promise.all(
    Array.from({ length: MAX_SLOTS - slots.length }, (_, i) => N.cancelScheduledNotificationAsync(`slot-${slots.length + i}`)),
  );
};
export const replan = () => {
  if (!supported) return;
  clearTimeout(timer);
  chain = chain.then(plan).catch((e) => {
    dirty = true;
    console.warn('Không hẹn được thông báo', e);
  });
};
export const forgetWord = (id: number) => {
  if (supported) N.cancelScheduledNotificationAsync(`again-${id}`).catch(() => {});
};

export const sendTest = async (w: Word) => {
  await N.scheduleNotificationAsync({
    identifier: 'test',
    content: content(w),
    trigger: { type: N.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 5 },
  });
};

// ---------- Phản hồi từ thông báo ----------
/** Đọc các lần chấm mà phần native đã ghi khi app tắt. Ghi xong xuống máy mới xoá khỏi sổ tạm. */
let draining = false;
const drain = async () => {
  if (!log || draining) return;
  draining = true;
  try {
    const list = log.read();
    if (list.length) {
      await update((s) => list.reduce((acc, x) => grade(acc, x.id, x.g), s));
      log.drop(list.length);
    }
  } finally {
    draining = false;
  }
  if (log.read().length) await drain();
};

const again = (w: Word, id: string, patch: Partial<N.NotificationContentInput>, seconds?: number) =>
  N.scheduleNotificationAsync({
    identifier: id,
    content: { ...content(w), ...patch },
    trigger: seconds ? { type: N.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds } : null,
  });

let handled = '';
const onResponse = (r: N.NotificationResponse, open: (id: number) => void) => {
  const id = Number(r.notification.request.content.data?.wordId);
  const key = `${r.notification.request.identifier}|${r.notification.date}|${r.actionIdentifier}`;
  if (!id || key === handled) return;
  handled = key;
  if (r.actionIdentifier === N.DEFAULT_ACTION_IDENTIFIER) return open(id);
  if (log) return void drain();
  const w = get().words.find((x) => x.id === id);
  if (!w) return;
  if (r.actionIdentifier === 'peek') void again(w, `peek-${id}`, { body: w.vi, categoryIdentifier: 'graded', sound: false });
  if (r.actionIdentifier === 'remember') {
    void update((s) => grade(s, id, 1));
    forgetWord(id);
  }
  if (r.actionIdentifier === 'forget') {
    void update((s) => grade(s, id, 0));
    void again(w, `again-${id}`, {}, 30 * 60);
  }
};

/** Gọi một lần sau khi đã đọc dữ liệu. `open` mở thẻ của từ mà người dùng vừa chạm trên màn hình khóa. */
export const startNotifications = (open: (id: number) => void) => {
  if (!supported) return () => {};
  N.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
  const quiet = { opensAppToForeground: false };
  const yes = { identifier: 'remember', buttonTitle: 'Đã nhớ', options: quiet };
  const no = { identifier: 'forget', buttonTitle: 'Chưa nhớ', options: { ...quiet, isDestructive: true } };
  const peek = { identifier: 'peek', buttonTitle: 'Xem nghĩa', options: quiet };
  // Phải lần lượt: thư viện đọc rồi ghi đè cả danh sách, gọi song song thì mất một bộ nút.
  N.setNotificationCategoryAsync('word', [peek, yes, no])
    .then(() => N.setNotificationCategoryAsync('graded', [yes, no]))
    .catch((e) => console.warn('Không đăng ký được nút thông báo', e));

  const sub = N.addNotificationResponseReceivedListener((r) => onResponse(r, open));
  const first = N.getLastNotificationResponse();
  if (first) {
    N.clearLastNotificationResponse();
    onResponse(first, open);
  }
  const wake = () => void drain().then(replan);
  wake();

  const unsub = subscribe(() => {
    dirty = true;
    clearTimeout(timer);
    timer = setTimeout(replan, 1500);
  });
  const app = AppState.addEventListener('change', (s) => {
    if (s === 'active') wake();
    else if (dirty) replan(); // rời app trước khi hết 1,5 giây thì hẹn luôn
  });
  return () => {
    sub.remove();
    app.remove();
    unsub();
    clearTimeout(timer);
  };
};
