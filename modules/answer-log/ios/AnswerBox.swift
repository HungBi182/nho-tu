import Foundation
import UserNotifications

/// Thư mục chung để khung nhấn giữ (một tiến trình riêng) gửi kết quả chấm về app.
/// File này được dùng ở cả hai nơi: plugins/with-meaning.js chép nó sang phần mở rộng.
enum AnswerBox {
  struct Item: Codable {
    let id: Int
    let grade: Int
    let at: Date
    let title: String
    let info: Data
  }

  /// Có thư mục này nghĩa là bản cài được cấp quyền App Group. Sideloadly có thể đổi tên nhóm khi ký lại,
  /// nên đọc tên thật trong hồ sơ ký trước, rồi mới thử tên mặc định.
  static let folder: URL? = {
    for group in signedGroups() + [defaultGroup()] {
      guard let root = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group) else { continue }
      let url = root.appendingPathComponent("answers", isDirectory: true)
      if (try? FileManager.default.createDirectory(at: url, withIntermediateDirectories: true)) != nil { return url }
    }
    return nil
  }()

  /// App tạo dấu này mỗi lần mở. Khung nhấn giữ chỉ hiện nút màu khi thấy nó, để chắc chắn app đọc được cùng thư mục.
  private static var marker: URL? { folder?.appendingPathComponent("ready") }
  static func open() { if let marker { try? Data().write(to: marker) } }
  static var isOpen: Bool { marker.map { FileManager.default.fileExists(atPath: $0.path) } ?? false }

  static func put(_ content: UNNotificationContent, grade: Int, key: String) -> Bool {
    guard isOpen, let folder, let id = wordId(content) else { return false }
    let info = content.userInfo.reduce(into: [String: Any]()) { if let key = $1.key as? String { $0[key] = $1.value } }
    guard JSONSerialization.isValidJSONObject(info),
      let infoData = try? JSONSerialization.data(withJSONObject: info),
      let data = try? JSONEncoder().encode(Item(id: id, grade: grade, at: Date(), title: content.title, info: infoData))
    else { return false }
    // Mỗi thông báo một file: bấm lại cùng thông báo thì lần sau thay lần trước.
    let name = key.map { $0.isLetter || $0.isNumber ? String($0) : "-" }.joined()
    return (try? data.write(to: folder.appendingPathComponent(name + ".json"), options: .atomic)) != nil
  }

  /// Lấy hết kết quả theo thứ tự chấm. `save` ghi xong thì mới xoá file.
  static func take(_ save: (Item) -> Void) {
    guard let folder, let files = try? FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: nil) else { return }
    let items = files.filter { $0.pathExtension == "json" }.compactMap { url -> (URL, Item)? in
      guard let data = try? Data(contentsOf: url), let item = try? JSONDecoder().decode(Item.self, from: data) else { return nil }
      return (url, item)
    }
    for (url, item) in items.sorted(by: { $0.1.at < $1.1.at }) {
      save(item)
      try? FileManager.default.removeItem(at: url)
    }
  }

  static func wordId(_ content: UNNotificationContent) -> Int? { (content.userInfo["wordId"] as? NSNumber)?.intValue }

  /// Quên thì nhắc lại sau 30 phút kể từ lúc chấm, nhớ thì bỏ lần nhắc đang chờ. Gọi nhiều lần vẫn chỉ có một lần nhắc.
  static func remind(id: Int, grade: Int, title: String, info: [AnyHashable: Any], at: Date = Date()) {
    let center = UNUserNotificationCenter.current()
    if grade == 1 { return center.removePendingNotificationRequests(withIdentifiers: ["again-\(id)"]) }
    let left = at.timeIntervalSinceNow + 30 * 60
    guard left > 1 else { return }
    let content = UNMutableNotificationContent()
    content.title = title
    content.body = info["front"] as? String ?? ""
    content.categoryIdentifier = info["frontCategory"] as? String ?? "word"
    content.userInfo = info
    content.sound = .default
    let trigger = UNTimeIntervalNotificationTrigger(timeInterval: left, repeats: false)
    center.add(UNNotificationRequest(identifier: "again-\(id)", content: content, trigger: trigger))
  }

  private static func defaultGroup() -> String {
    var id = Bundle.main.bundleIdentifier ?? ""
    if Bundle.main.bundlePath.hasSuffix(".appex"), let dot = id.lastIndex(of: ".") { id = String(id[..<dot]) }
    return "group." + id
  }

  private static func signedGroups() -> [String] {
    guard let url = Bundle.main.url(forResource: "embedded", withExtension: "mobileprovision"),
      let data = try? Data(contentsOf: url),
      let start = data.range(of: Data("<?xml".utf8)),
      let end = data.range(of: Data("</plist>".utf8), in: start.lowerBound..<data.endIndex),
      let plist = try? PropertyListSerialization.propertyList(from: data.subdata(in: start.lowerBound..<end.upperBound), format: nil),
      let rights = (plist as? [String: Any])?["Entitlements"] as? [String: Any]
    else { return [] }
    return rights["com.apple.security.application-groups"] as? [String] ?? []
  }
}
