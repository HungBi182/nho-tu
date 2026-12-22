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
    example.font = .systemFont(ofSize: 17, weight: .medium)

    // Neo-Brutalism Pop: nền vàng, chữ đen, kể cả khi máy đang ở chế độ tối.
    let ink = UIColor(red: 0x11 / 255, green: 0x11 / 255, blue: 0x11 / 255, alpha: 1)
    view.backgroundColor = UIColor(red: 1, green: 0xe6 / 255, blue: 0, alpha: 1)
    let line = UIView()
    line.backgroundColor = ink
    line.translatesAutoresizingMaskIntoConstraints = false
    view.addSubview(line)

    let stack = UIStackView(arrangedSubviews: [word, meaning, example])
    stack.axis = .vertical
    stack.spacing = 8
    stack.translatesAutoresizingMaskIntoConstraints = false
    for label in [word, meaning, example] {
      label.numberOfLines = 0
      label.textColor = ink
    }
    view.addSubview(stack)
    NSLayoutConstraint.activate([
      line.topAnchor.constraint(equalTo: view.topAnchor),
      line.leadingAnchor.constraint(equalTo: view.leadingAnchor),
      line.trailingAnchor.constraint(equalTo: view.trailingAnchor),
      line.heightAnchor.constraint(equalToConstant: 3),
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
