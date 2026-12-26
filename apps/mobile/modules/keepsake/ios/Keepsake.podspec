Pod::Spec.new do |s|
  s.name = 'Keepsake'
  s.version = '1.0.0'
  s.summary = 'Local speech decoding and file verification'
  s.author = 'Storyview'
  s.homepage = 'https://localhost/'
  s.license = { :type => 'Proprietary' }
  s.source = { :path => '.' }
  s.platform = :ios, '16.4'
  s.swift_version = '5.9'
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files = '*.swift'
end
