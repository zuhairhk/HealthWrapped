import ExpoModulesCore

public class SleepObserverAppDelegate: ExpoAppDelegateSubscriber {
  public func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    SleepObserver.shared.startIfEnabled()
    return true
  }
}
