import UIKit
import UserNotifications
import UserNotificationsUI

/// Nội dung hiện ra khi nhấn giữ thông báo: từ, nghĩa và câu ví dụ.
/// Mọi thứ lấy từ chính thông báo, nên không cần dùng chung dữ liệu với app.
final class NotificationViewController: UIViewController, UNNotificationContentExtension {
  private let word = UILabel()
  private let meaning = UILabel()
  private let example = UILabel()

  override func viewDidLoad() {
    super.viewDidLoad()
    word.font = .systemFont(ofSize: 28, weight: .heavy)
    meaning.font = .systemFont(ofSize: 21, weight: .semibold)
    example.font = .systemFont(ofSize: 16)
    example.textColor = .secondaryLabel

    let stack = UIStackView(arrangedSubviews: [word, meaning, example])
    stack.axis = .vertical
    stack.spacing = 8
    stack.translatesAutoresizingMaskIntoConstraints = false
    for label in [word, meaning, example] {
      label.numberOfLines = 0
    }
    view.addSubview(stack)
    NSLayoutConstraint.activate([
      stack.topAnchor.constraint(equalTo: view.topAnchor, constant: 16),
      stack.leadingAnchor.constraint(equalTo: view.leadingAnchor, constant: 16),
      stack.trailingAnchor.constraint(equalTo: view.trailingAnchor, constant: -16),
      stack.bottomAnchor.constraint(equalTo: view.bottomAnchor, constant: -16)
    ])
  }

  func didReceive(_ notification: UNNotification) {
    let content = notification.request.content
    word.text = content.title
    meaning.text = content.userInfo["back"] as? String ?? content.body
    example.text = content.userInfo["ex"] as? String
    example.isHidden = (example.text ?? "").isEmpty

    // Nghĩa đã hiện sẵn nên bỏ nút "Xem nghĩa", chỉ còn hai nút chấm.
    if let actions = extensionContext?.notificationActions {
      extensionContext?.notificationActions = actions.filter { $0.identifier != "peek" }
    }
  }
}
