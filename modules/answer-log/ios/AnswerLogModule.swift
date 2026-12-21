import ExpoModulesCore
import ExpoNotifications
import UIKit
import UserNotifications

private let storageKey = "nhotu.answers"

/// Xử lý nút bấm trên thông báo ngay ở phần native.
///
/// expo-notifications không gọi JavaScript khi app đã tắt hẳn và nút không mở app, nên lần chấm sẽ mất.
/// Lớp này ghi lần chấm vào UserDefaults; JavaScript đọc lại ở lần mở app sau.
public final class AnswerLog: NotificationDelegate {
  public static let shared = AnswerLog()

  public func didReceive(_ response: UNNotificationResponse, completionHandler: @escaping () -> Void) -> Bool {
    let old = response.notification.request.content
    guard let wordId = (old.userInfo["wordId"] as? NSNumber)?.intValue,
      let content = old.mutableCopy() as? UNMutableNotificationContent else {
      return false
    }

    switch response.actionIdentifier {
    case "remember":
      append(wordId: wordId, grade: 1)
      // Đã nhớ thì bỏ lần nhắc lại đang chờ của chính từ này.
      UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: ["again-\(wordId)"])
    case "forget":
      append(wordId: wordId, grade: 0)
      content.body = old.userInfo["front"] as? String ?? ""
      content.categoryIdentifier = old.userInfo["frontCategory"] as? String ?? "word"
      add(id: "again-\(wordId)", content: content, after: 30 * 60)
    case "peek":
      // Thay thông báo vừa bấm bằng bản có nghĩa, vẫn còn hai nút chấm.
      content.body = old.userInfo["back"] as? String ?? ""
      content.categoryIdentifier = "graded"
      content.sound = nil
      add(id: "peek-\(wordId)", content: content, after: nil)
    default:
      break
    }
    // Trả về false để expo-notifications vẫn nhận được phản hồi này như bình thường.
    return false
  }

  private func add(id: String, content: UNNotificationContent, after seconds: TimeInterval?) {
    let trigger = seconds.map { UNTimeIntervalNotificationTrigger(timeInterval: $0, repeats: false) }
    UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: id, content: content, trigger: trigger))
  }

  private func append(wordId: Int, grade: Int) {
    var list = read()
    list.append(["id": wordId, "g": grade])
    UserDefaults.standard.set(list, forKey: storageKey)
  }

  func read() -> [[String: Int]] {
    UserDefaults.standard.array(forKey: storageKey) as? [[String: Int]] ?? []
  }

  func drop(_ count: Int) {
    UserDefaults.standard.set(Array(read().dropFirst(count)), forKey: storageKey)
  }
}

public final class AnswerLogSubscriber: ExpoAppDelegateSubscriber {
  public func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    NotificationCenterManager.shared.addDelegate(AnswerLog.shared)
    return true
  }
}

public final class AnswerLogModule: Module {
  public func definition() -> ModuleDefinition {
    Name("AnswerLog")

    Function("read") { () -> [[String: Int]] in
      AnswerLog.shared.read()
    }

    Function("drop") { (count: Int) in
      AnswerLog.shared.drop(count)
    }
  }
}
