import UIKit
import UserNotifications
import UserNotificationsUI

private let ink = UIColor(red: 0x11 / 255, green: 0x11 / 255, blue: 0x11 / 255, alpha: 1)
private let cream = UIColor(red: 1, green: 0xf8 / 255, blue: 0xe7 / 255, alpha: 1)
private let yellow = UIColor(red: 1, green: 0xe6 / 255, blue: 0, alpha: 1)
private let mint = UIColor(red: 0, green: 0xf5 / 255, blue: 0xd4 / 255, alpha: 1)
private let pink = UIColor(red: 1, green: 0x5d / 255, blue: 0x8f / 255, alpha: 1)

private func grotesk(_ size: CGFloat, bold: Bool = true) -> UIFont {
  UIFont(name: bold ? "SpaceGrotesk-Bold" : "SpaceGrotesk-Medium", size: size) ?? .systemFont(ofSize: size, weight: bold ? .bold : .medium)
}

private func label(_ size: CGFloat, bold: Bool = true) -> UILabel {
  let view = UILabel()
  view.font = grotesk(size, bold: bold)
  view.textColor = ink
  view.numberOfLines = 0
  return view
}

/// Vẽ nền của từ trong câu ví dụ thành khung trắng viền đen.
private final class BoxLayout: NSLayoutManager {
  override func fillBackgroundRectArray(_ rectArray: UnsafePointer<CGRect>, count rectCount: Int, forCharacterRange charRange: NSRange, color: UIColor) {
    ink.setStroke()
    color.setFill()
    for i in 0..<rectCount {
      var box = rectArray[i].insetBy(dx: 0, dy: 1)
      box.origin.x -= 5
      box.size.width += 5
      let path = UIBezierPath(roundedRect: box, cornerRadius: 6)
      path.lineWidth = 2
      path.fill()
      path.stroke()
    }
  }
}

/// Nút giống trong app: viền đen, bóng cứng, bấm thì lún xuống.
private final class PopButton: UIButton {
  convenience init(_ title: String, symbol: String, color: UIColor) {
    self.init(type: .custom)
    var look = UIButton.Configuration.plain()
    look.image = UIImage(systemName: symbol, withConfiguration: UIImage.SymbolConfiguration(pointSize: 17, weight: .black))
    look.imagePadding = 8
    look.attributedTitle = AttributedString(title, attributes: AttributeContainer([.font: grotesk(17)]))
    look.baseForegroundColor = ink
    look.contentInsets = NSDirectionalEdgeInsets(top: 8, leading: 4, bottom: 8, trailing: 4)
    look.cornerStyle = .fixed
    look.background.cornerRadius = 14
    look.background.backgroundColor = color
    look.background.strokeColor = ink
    look.background.strokeWidth = 3
    configuration = look
    layer.shadowColor = ink.cgColor
    layer.shadowOpacity = 1
    layer.shadowRadius = 0
    layer.shadowOffset = CGSize(width: 4, height: 4)
    heightAnchor.constraint(equalToConstant: 56).isActive = true
  }

  override var isHighlighted: Bool {
    didSet {
      transform = isHighlighted ? CGAffineTransform(translationX: 3, y: 3) : .identity
      layer.shadowOffset = isHighlighted ? CGSize(width: 1, height: 1) : CGSize(width: 4, height: 4)
    }
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    layer.shadowPath = UIBezierPath(roundedRect: bounds, cornerRadius: 14).cgPath
  }
}

/// Thẻ vàng hiện ra khi nhấn giữ thông báo. Nội dung lấy từ chính thông báo.
/// Có thư mục chung với app thì chấm bằng hai nút màu trong thẻ, không có thì dùng nút của iOS.
final class NotificationViewController: UIViewController, UNNotificationContentExtension {
  private let word = label(30)
  private let meaning = label(21)
  private let line = UIView()
  private let page = UIStackView()
  private let foot = UIView()
  private let exampleText = NSTextStorage() // UITextView không tự giữ đối tượng này
  private var example: UITextView!
  private var shown: UNNotification?
  private var graded = false

  override func viewDidLoad() {
    super.viewDidLoad()
    view.backgroundColor = yellow

    let layout = BoxLayout()
    let container = NSTextContainer(size: CGSize(width: 0, height: CGFloat.greatestFiniteMagnitude))
    container.widthTracksTextView = true
    container.lineFragmentPadding = 6 // chỗ cho khung khi từ nằm đầu dòng
    layout.addTextContainer(container)
    exampleText.addLayoutManager(layout)
    example = UITextView(frame: .zero, textContainer: container)
    example.backgroundColor = .clear
    example.isScrollEnabled = false
    example.isEditable = false
    example.isUserInteractionEnabled = false
    example.textContainerInset = UIEdgeInsets(top: 3, left: -6, bottom: 3, right: -6)
    example.clipsToBounds = false

    line.backgroundColor = ink
    line.heightAnchor.constraint(equalToConstant: 3).isActive = true
    let card = UIStackView(arrangedSubviews: [word, meaning, line, example])
    card.axis = .vertical
    card.spacing = 10
    card.setCustomSpacing(14, after: meaning)
    card.isLayoutMarginsRelativeArrangement = true
    card.directionalLayoutMargins = NSDirectionalEdgeInsets(top: 18, leading: 20, bottom: 18, trailing: 20)

    let no = PopButton("Chưa nhớ", symbol: "xmark", color: pink)
    let yes = PopButton("Đã nhớ", symbol: "checkmark", color: mint)
    no.addAction(UIAction { [weak self] _ in self?.answer(0) }, for: .touchUpInside)
    yes.addAction(UIAction { [weak self] _ in self?.answer(1) }, for: .touchUpInside)
    let buttons = UIStackView(arrangedSubviews: [no, yes])
    buttons.spacing = 14
    buttons.distribution = .fillEqually
    let edge = UIView()
    edge.backgroundColor = ink
    foot.backgroundColor = cream
    for item in [edge, buttons] {
      item.translatesAutoresizingMaskIntoConstraints = false
      foot.addSubview(item)
    }

    page.axis = .vertical
    page.addArrangedSubview(card)
    page.addArrangedSubview(foot)
    page.translatesAutoresizingMaskIntoConstraints = false
    view.addSubview(page)
    let bottom = page.bottomAnchor.constraint(equalTo: view.bottomAnchor)
    bottom.priority = .defaultHigh
    let footEnd = buttons.bottomAnchor.constraint(equalTo: foot.bottomAnchor, constant: -20)
    footEnd.priority = .defaultHigh // nhường khi phần nút bị ẩn
    NSLayoutConstraint.activate([
      page.topAnchor.constraint(equalTo: view.topAnchor),
      page.leadingAnchor.constraint(equalTo: view.leadingAnchor),
      page.trailingAnchor.constraint(equalTo: view.trailingAnchor),
      bottom,
      edge.topAnchor.constraint(equalTo: foot.topAnchor),
      edge.leadingAnchor.constraint(equalTo: foot.leadingAnchor),
      edge.trailingAnchor.constraint(equalTo: foot.trailingAnchor),
      edge.heightAnchor.constraint(equalToConstant: 3),
      buttons.topAnchor.constraint(equalTo: foot.topAnchor, constant: 19),
      buttons.leadingAnchor.constraint(equalTo: foot.leadingAnchor, constant: 16),
      buttons.trailingAnchor.constraint(equalTo: foot.trailingAnchor, constant: -20),
      footEnd
    ])
  }

  override func viewDidLayoutSubviews() {
    super.viewDidLayoutSubviews()
    guard view.bounds.width > 0 else { return }
    let height = page.systemLayoutSizeFitting(
      CGSize(width: view.bounds.width, height: 0), withHorizontalFittingPriority: .required, verticalFittingPriority: .fittingSizeLevel
    ).height
    if abs(preferredContentSize.height - height) > 0.5 { preferredContentSize = CGSize(width: view.bounds.width, height: height) }
  }

  func didReceive(_ notification: UNNotification) {
    shown = notification
    let content = notification.request.content
    word.text = content.title
    meaning.text = content.userInfo["back"] as? String ?? content.body
    let text = content.userInfo["ex"] as? String ?? ""
    exampleText.setAttributedString(marked(text, content.userInfo))
    example.isHidden = text.isEmpty
    line.isHidden = text.isEmpty
    example.invalidateIntrinsicContentSize()

    let own = AnswerBox.isOpen && AnswerBox.wordId(content) != nil
    foot.isHidden = !own
    extensionContext?.notificationActions = own ? [] : systemActions()
    view.setNeedsLayout()
  }

  /// Chỉ chạy khi dùng nút của iOS. App vẫn là nơi ghi kết quả.
  func didReceive(_ response: UNNotificationResponse, completionHandler completion: @escaping (UNNotificationContentExtensionResponseOption) -> Void) {
    switch response.actionIdentifier {
    case "remember": showResult(1)
    case "forget": showResult(0)
    default: return completion(.dismissAndForwardAction)
    }
    DispatchQueue.main.asyncAfter(deadline: .now() + 0.7) { completion(.dismissAndForwardAction) }
  }

  private func answer(_ grade: Int) {
    guard !graded, let shown else { return }
    let request = shown.request
    let key = "\(request.identifier)-\(Int(shown.date.timeIntervalSince1970))"
    guard let id = AnswerBox.wordId(request.content), AnswerBox.put(request.content, grade: grade, key: key) else {
      // Không ghi được thì chuyển sang nút của iOS, không báo đã chấm.
      foot.isHidden = true
      extensionContext?.notificationActions = systemActions()
      return view.setNeedsLayout()
    }
    graded = true
    AnswerBox.remind(id: id, grade: grade, title: request.content.title, info: request.content.userInfo)
    showResult(grade)
    DispatchQueue.main.asyncAfter(deadline: .now() + 0.9) { [weak self] in
      UNUserNotificationCenter.current().removeDeliveredNotifications(withIdentifiers: [request.identifier])
      self?.extensionContext?.dismissNotificationContentExtension()
    }
  }

  private func systemActions() -> [UNNotificationAction] {
    [
      UNNotificationAction(identifier: "remember", title: "Đã nhớ", options: [], icon: UNNotificationActionIcon(systemImageName: "checkmark")),
      UNNotificationAction(identifier: "forget", title: "Chưa nhớ", options: [.destructive], icon: UNNotificationActionIcon(systemImageName: "xmark"))
    ]
  }

  private func marked(_ text: String, _ info: [AnyHashable: Any]) -> NSAttributedString {
    let style = NSMutableParagraphStyle()
    style.lineSpacing = 4
    let result = NSMutableAttributedString(string: text, attributes: [.font: grotesk(17, bold: false), .foregroundColor: ink, .paragraphStyle: style])
    let at = (info["at"] as? NSNumber)?.intValue ?? 0
    let len = (info["len"] as? NSNumber)?.intValue ?? 0
    guard at >= 0, len > 0, at + len <= result.length else { return result }
    result.addAttributes([.font: grotesk(17), .backgroundColor: UIColor.white], range: NSRange(location: at, length: len))
    result.addAttribute(.kern, value: 5, range: NSRange(location: at + len - 1, length: 1))
    if at > 0 { result.addAttribute(.kern, value: 5, range: NSRange(location: at - 1, length: 1)) }
    return result
  }

  private func showResult(_ grade: Int) {
    let cover = UIView()
    cover.backgroundColor = grade == 1 ? mint : pink
    let icon = UIImageView(image: UIImage(systemName: grade == 1 ? "checkmark" : "xmark", withConfiguration: UIImage.SymbolConfiguration(pointSize: 38, weight: .black)))
    icon.tintColor = ink
    let title = label(26)
    title.text = grade == 1 ? "Đã nhớ" : "Chưa nhớ"
    let note = label(16, bold: false)
    note.text = grade == 1 ? "Từ này sẽ hiện thưa hơn." : "Từ này sẽ hiện nhiều hơn."
    let stack = UIStackView(arrangedSubviews: [icon, title, note])
    stack.axis = .vertical
    stack.alignment = .center
    stack.spacing = 6
    cover.translatesAutoresizingMaskIntoConstraints = false
    stack.translatesAutoresizingMaskIntoConstraints = false
    view.addSubview(cover)
    cover.addSubview(stack)
    NSLayoutConstraint.activate([
      cover.topAnchor.constraint(equalTo: view.topAnchor),
      cover.bottomAnchor.constraint(equalTo: view.bottomAnchor),
      cover.leadingAnchor.constraint(equalTo: view.leadingAnchor),
      cover.trailingAnchor.constraint(equalTo: view.trailingAnchor),
      stack.centerXAnchor.constraint(equalTo: cover.centerXAnchor),
      stack.centerYAnchor.constraint(equalTo: cover.centerYAnchor)
    ])
    UIAccessibility.post(notification: .announcement, argument: title.text)
  }
}
