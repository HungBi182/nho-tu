// Thêm phần mở rộng "hiện nghĩa khi nhấn giữ thông báo" vào dự án Xcode mỗi lần chạy expo prebuild.
const fs = require('fs');
const path = require('path');
const { withDangerousMod, withEntitlementsPlist, withXcodeProject } = require('expo/config-plugins');

const NAME = 'NhoTuMeaning';
const FONTS = ['SpaceGrotesk_700Bold.ttf', 'SpaceGrotesk_500Medium.ttf'];
const SOURCES = ['NotificationViewController.swift', 'AnswerBox.swift'];
const FILES = [
  'targets/meaning/NotificationViewController.swift',
  'modules/answer-log/ios/AnswerBox.swift',
  ...FONTS.map((f) => `node_modules/@expo-google-fonts/space-grotesk/${f.split(/[_.]/)[1]}/${f}`),
];
const GROUPS = 'com.apple.security.application-groups';
// Thư mục chung để hai nút chấm trong khung nhấn giữ gửi kết quả về app.
const groupOf = (bundleId) => `group.${bundleId}`;

const entitlements = (group) => `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>${GROUPS}</key><array><string>${group}</string></array>
</dict>
</plist>
`;

const infoPlist = ({ version = '1.0.0', build = '1' }) => `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleDevelopmentRegion</key><string>vi</string>
  <key>CFBundleDisplayName</key><string>Nhớ Từ</string>
  <key>CFBundleExecutable</key><string>$(EXECUTABLE_NAME)</string>
  <key>CFBundleIdentifier</key><string>$(PRODUCT_BUNDLE_IDENTIFIER)</string>
  <key>CFBundleInfoDictionaryVersion</key><string>6.0</string>
  <key>CFBundleName</key><string>$(PRODUCT_NAME)</string>
  <key>CFBundlePackageType</key><string>XPC!</string>
  <key>CFBundleShortVersionString</key><string>${version}</string>
  <key>CFBundleVersion</key><string>${build}</string>
  <key>UIAppFonts</key><array>${FONTS.map((f) => `<string>${f}</string>`).join('')}</array>
  <key>NSExtension</key>
  <dict>
    <key>NSExtensionAttributes</key>
    <dict>
      <key>UNNotificationExtensionCategory</key>
      <array><string>word</string><string>graded</string></array>
      <key>UNNotificationExtensionDefaultContentHidden</key><true/>
      <key>UNNotificationExtensionInitialContentSizeRatio</key><real>0.6</real>
      <key>UNNotificationExtensionUserInteractionEnabled</key><true/>
    </dict>
    <key>NSExtensionPointIdentifier</key><string>com.apple.usernotifications.content-extension</string>
    <key>NSExtensionPrincipalClass</key><string>$(PRODUCT_MODULE_NAME).NotificationViewController</string>
  </dict>
</dict>
</plist>
`;

const addTarget = (project, bundleId) => {
  // Thư viện xcode lưu tên kèm dấu ngoặc kép.
  if (project.pbxTargetByName(NAME) || project.pbxTargetByName(`"${NAME}"`)) return project;
  // Thư viện xcode bỏ qua việc nối target nếu hai mục này chưa có sẵn.
  const objects = project.hash.project.objects;
  objects.PBXTargetDependency ??= {};
  objects.PBXContainerItemProxy ??= {};

  const target = project.addTarget(NAME, 'app_extension', NAME, bundleId);
  const group = project.addPbxGroup([...SOURCES, ...FONTS, 'Info.plist', `${NAME}.entitlements`], NAME, NAME);
  project.addToPbxGroup(group.uuid, project.getFirstProject().firstProject.mainGroup);
  project.addBuildPhase(SOURCES, 'PBXSourcesBuildPhase', 'Sources', target.uuid);
  project.addBuildPhase([], 'PBXFrameworksBuildPhase', 'Frameworks', target.uuid);
  project.addBuildPhase(FONTS, 'PBXResourcesBuildPhase', 'Resources', target.uuid);

  const list = objects.XCConfigurationList[target.pbxNativeTarget.buildConfigurationList];
  for (const { value } of list.buildConfigurations) {
    Object.assign(objects.XCBuildConfiguration[value].buildSettings, {
      INFOPLIST_FILE: `${NAME}/Info.plist`,
      CODE_SIGN_ENTITLEMENTS: `${NAME}/${NAME}.entitlements`,
      PRODUCT_BUNDLE_IDENTIFIER: `"${bundleId}"`,
      PRODUCT_NAME: `"${NAME}"`,
      IPHONEOS_DEPLOYMENT_TARGET: '16.4',
      TARGETED_DEVICE_FAMILY: '"1"',
      SWIFT_VERSION: '5.0',
      CLANG_ENABLE_MODULES: 'YES',
      APPLICATION_EXTENSION_API_ONLY: 'YES',
      SKIP_INSTALL: 'YES',
      // Code chỉ dùng một protocol của UserNotificationsUI nên trình liên kết tự bỏ framework này, và khung thông báo
      // sẽ trắng vì iOS không nạp được phần mở rộng. Ép giữ lại.
      OTHER_LDFLAGS: '"$(inherited) -Wl,-needed_framework,UserNotificationsUI"',
      LD_RUNPATH_SEARCH_PATHS: '"$(inherited) @executable_path/Frameworks @executable_path/../../Frameworks"',
    });
  }
  return project;
};

module.exports = (config) => {
  config = withDangerousMod(config, [
    'ios',
    (c) => {
      const dir = path.join(c.modRequest.platformProjectRoot, NAME);
      fs.mkdirSync(dir, { recursive: true });
      for (const f of FILES) fs.copyFileSync(path.join(c.modRequest.projectRoot, f), path.join(dir, path.basename(f)));
      fs.writeFileSync(path.join(dir, `${NAME}.entitlements`), entitlements(groupOf(c.ios.bundleIdentifier)));
      fs.writeFileSync(path.join(dir, 'Info.plist'), infoPlist({ version: c.version, build: c.ios?.buildNumber }));
      return c;
    },
  ]);
  config = withEntitlementsPlist(config, (c) => {
    c.modResults[GROUPS] = [groupOf(c.ios.bundleIdentifier)];
    return c;
  });
  return withXcodeProject(config, (c) => {
    addTarget(c.modResults, `${c.ios.bundleIdentifier}.meaning`);
    return c;
  });
};
module.exports.addTarget = addTarget;
