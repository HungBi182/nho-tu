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
    guard let wordId = AnswerBox.wordId(old),
      let content = old.mutableCopy() as? UNMutableNotificationContent else {
      return false
    }

    switch response.actionIdentifier {
    case "remember":
      append(wordId: wordId, grade: 1)
      AnswerBox.remind(id: wordId, grade: 1, title: old.title, info: old.userInfo)
    case "forget":
      append(wordId: wordId, grade: 0)
      AnswerBox.remind(id: wordId, grade: 0, title: old.title, info: old.userInfo)
    case "peek":
      // Thay thông báo vừa bấm bằng bản có nghĩa, vẫn còn hai nút chấm.
      content.body = old.userInfo["back"] as? String ?? ""
      content.categoryIdentifier = "graded"
      content.sound = nil
      UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: "peek-\(wordId)", content: content, trigger: nil))
    default:
      break
    }
    // Trả về false để expo-notifications vẫn nhận được phản hồi này như bình thường.
    return false
  }

  private func append(wordId: Int, grade: Int) {
    var list = read()
    list.append(["id": wordId, "g": grade])
    UserDefaults.standard.set(list, forKey: storageKey)
  }

  /// Chuyển các lần chấm bằng nút màu trong khung nhấn giữ vào cùng sổ này.
  func collect() {
    AnswerBox.take { item in
      append(wordId: item.id, grade: item.grade)
      let info = (try? JSONSerialization.jsonObject(with: item.info)) as? [String: Any] ?? [:]
      // Khung nhấn giữ đã thử hẹn; hẹn lại cùng mã ở đây phòng khi iOS không cho nó hẹn.
      AnswerBox.remind(id: item.id, grade: item.grade, title: item.title, info: info, at: item.at)
    }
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
    AnswerBox.open()
    return true
  }
}

public final class AnswerLogModule: Module {
  public func definition() -> ModuleDefinition {
    Name("AnswerLog")

    Function("read") { () -> [[String: Int]] in
      AnswerLog.shared.collect()
      return AnswerLog.shared.read()
    }

    Function("drop") { (count: Int) in
      AnswerLog.shared.drop(count)
    }
  }
}
