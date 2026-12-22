# Nhớ Từ

App thẻ ghi nhớ tiếng Anh cho iPhone, viết bằng Expo. Dữ liệu nằm trên máy. Nếu bạn nhập khoá Groq hoặc Gemini trong Cài đặt, từ bạn thêm và câu bạn tra cứu được gửi tới dịch vụ đó.

## Xem nhanh trên iPhone (không cần build)

1. Cài app Expo Go từ App Store, cho iPhone dùng chung Wi-Fi với máy tính.
2. Chạy `npx expo start` rồi quét mã QR bằng Camera.

Trong Expo Go, nút trên thông báo chỉ chạy khi app chưa bị tắt hẳn. Bản cài bằng .ipa thì không bị giới hạn này.

## Lấy file .ipa và cài bằng Sideloadly

1. Đưa code lên một repo GitHub. Tab Actions tự chạy "Build IPA".
2. Xong thì mở lần chạy đó, tải `NhoTu-ipa` ở cuối trang và giải nén ra `NhoTu.ipa`.
3. Cắm iPhone, mở Sideloadly, kéo file vào, nhập Apple ID, bấm Start.
4. Trên iPhone: Cài đặt > Cài đặt chung > VPN và Quản lý thiết bị > tin cậy Apple ID của bạn. Bật Chế độ nhà phát triển nếu máy hỏi.

Apple ID miễn phí thì app hết hạn sau 7 ngày. Cài đè bằng đúng Apple ID đó, đừng xoá app trước, để giữ dữ liệu.

## Các phần chính

- `src/logic.ts`: luật ưu tiên, lịch nhắc, lượt ôn. Test: `npm test`.
- `src/notify.ts`: hẹn thông báo và nhận phản hồi.
- `modules/answer-log`: phần Swift ghi lần chấm trên thông báo khi app đã tắt.
- `targets/meaning`, `plugins/with-meaning.js`: thẻ vàng khi nhấn giữ thông báo. Hai nút màu chỉ hiện khi bản cài có quyền App Group, không có thì dùng nút của iOS.
- `src/ai.ts`: gọi Groq, dự phòng Gemini, tự viết câu ví dụ và dịch câu. Tên model ở đầu file.
- `src/dict.ts`, `src/dict-file.ts`, `assets/dict`: từ điển Anh-Việt dùng không cần mạng, lấy từ Wiktionary (CC BY-SA 4.0). Tạo lại bằng `tools/build-dict.mjs`.
- `src/lookup.ts`, `src/ask.tsx`: câu hỏi gửi AI và tab Tra cứu. AI chỉ được gọi khi bấm nút.
- `src/asked.ts`: 100 câu AI trả lời gần nhất, xem lại không tốn lượt.
- `src/backup.ts`, `src/files.ts`: sao lưu và khôi phục bằng file.
- `src/love.ts`, `src/checkin.tsx`: câu hỏi vui mỗi ngày, chỉ có ở bản cài ghép thêm `rieng.json` và `rieng.jpg` bằng `tools/private-ipa.mjs`. Bản build từ repo không có.
- `src/usage.ts`: số lượt AI còn lại, hiện trong Cài đặt.
- `src/ui.tsx`: màu và font ở đầu file.
