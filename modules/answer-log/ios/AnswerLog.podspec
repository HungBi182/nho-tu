Pod::Spec.new do |s|
  s.name           = 'AnswerLog'
  s.version        = '1.0.0'
  s.summary        = 'Ghi lại lần chấm trên thông báo, kể cả khi app đã tắt'
  s.description    = s.summary
  s.author         = 'Nho Tu'
  s.homepage       = 'https://localhost'
  s.license        = 'MIT'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.dependency 'ExpoNotifications'

  s.source_files = '**/*.{h,m,swift}'
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end
