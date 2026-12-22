// Ghép rieng.json và rieng.jpg vào một file IPA đã build, để tên và ảnh không phải lên repo công khai.
// Chạy: node tools/private-ipa.mjs NhoTu.ipa thu-muc-co-hai-file NhoTu-rieng.ipa
// Chỉ nối thêm mục vào file zip, giữ nguyên quyền và nội dung cũ. Sideloadly ký lại toàn bộ khi cài.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { crc32 } from 'node:zlib';

const [, , from, dir, to] = process.argv;
if (!to) throw new Error('Cần: file IPA gốc, thư mục riêng, file IPA mới');
const zip = readFileSync(from);
const end = zip.lastIndexOf(Buffer.from('PK\x05\x06', 'latin1'));
if (end < 0) throw new Error('Không phải file IPA');
const count = zip.readUInt16LE(end + 10), size = zip.readUInt32LE(end + 12), start = zip.readUInt32LE(end + 16);
if (count > 65000 || start === 0xffffffff) throw new Error('File IPA quá lớn');
const old = zip.subarray(start, start + size);
const app = /Payload\/[^/]+\.app\//.exec(old.toString('latin1'))?.[0];
if (!app) throw new Error('Không thấy app trong file IPA');
if (old.includes(`${app}rieng.json`)) throw new Error('File IPA này đã ghép rồi, hãy dùng file gốc');

const locals = [], heads = [];
let at = start;
for (const name of ['rieng.json', 'rieng.jpg']) {
  const data = readFileSync(join(dir, name)), path = Buffer.from(app + name);
  if (name.endsWith('json')) JSON.parse(data);
  const info = Buffer.alloc(26); // phần giống nhau giữa hai loại đầu mục
  info.writeUInt16LE(20, 0); // phiên bản cần để giải nén; không nén, không cờ
  info.writeUInt16LE(0x21, 8); // ngày 1/1/1980
  info.writeUInt32LE(crc32(data), 10);
  info.writeUInt32LE(data.length, 14);
  info.writeUInt32LE(data.length, 18);
  info.writeUInt16LE(path.length, 22);
  locals.push(Buffer.from('PK\x03\x04', 'latin1'), info, path, data);
  const tail = Buffer.alloc(14);
  tail.writeUInt32LE((0o100644 << 16) >>> 0, 6); // quyền đọc bình thường
  tail.writeUInt32LE(at, 10);
  heads.push(Buffer.from('PK\x01\x02\x14\x03', 'latin1'), info, tail, path);
  at += 30 + path.length + data.length;
}
const central = Buffer.concat([old, ...heads]);
const last = Buffer.from(zip.subarray(end, end + 22));
last.writeUInt16LE(count + 2, 8);
last.writeUInt16LE(count + 2, 10);
last.writeUInt32LE(central.length, 12);
last.writeUInt32LE(at, 16);
last.writeUInt16LE(0, 20);
writeFileSync(to, Buffer.concat([zip.subarray(0, start), ...locals, central, last]));
console.log(`Đã tạo ${to}`);
