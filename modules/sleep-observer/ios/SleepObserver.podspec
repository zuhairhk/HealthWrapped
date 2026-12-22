Pod::Spec.new do |s|
  s.name           = 'SleepObserver'
  s.version        = '1.0.0'
  s.summary        = 'Wakes Tempo when Apple Health gets new sleep data'
  s.author         = 'Tempo'
  s.homepage       = 'https://github.com/zuhairhk/HealthWrapped'
  s.license        = 'MIT'
  s.platforms      = { :ios => '16.4' }
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks = 'HealthKit'
  s.source_files = '*.swift'
end
