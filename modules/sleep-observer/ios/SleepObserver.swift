import HealthKit
import UIKit

// HealthKit relaunches a terminated app for new samples only if the observer is
// registered during launch, before JS exists. react-native-healthkit does that
// part but never tells JS, and its own subscription only sees samples that start
// after subscribing, which last night's sleep never does.
//
// All state is touched on the main thread only.
final class SleepObserver {
  static let shared = SleepObserver()

  private static let enabledKey = "tempo.sleepObserver.enabled"
  private static let maxWorkSeconds = 20.0

  private let store = HKHealthStore()
  private let sleepType = HKCategoryType(.sleepAnalysis)
  private var query: HKObserverQuery?
  private var completions: [HKObserverQueryCompletionHandler] = []
  private var backgroundTask: UIBackgroundTaskIdentifier = .invalid
  private var pending = false

  var onUpdate: (() -> Void)? {
    didSet {
      guard pending, let onUpdate else { return }
      pending = false
      onUpdate()
    }
  }

  func setEnabled(_ enabled: Bool) {
    UserDefaults.standard.set(enabled, forKey: Self.enabledKey)
    if enabled {
      startIfEnabled()
    } else {
      if let query { store.stop(query) }
      query = nil
      store.disableBackgroundDelivery(for: sleepType) { _, _ in }
      finish()
    }
  }

  func startIfEnabled() {
    guard query == nil,
          HKHealthStore.isHealthDataAvailable(),
          UserDefaults.standard.bool(forKey: Self.enabledKey) else { return }

    let query = HKObserverQuery(sampleType: sleepType, predicate: nil) { [weak self] _, completion, error in
      DispatchQueue.main.async {
        guard let self, error == nil else { completion(); return }
        self.handleUpdate(completion)
      }
    }
    self.query = query
    store.execute(query)
    store.enableBackgroundDelivery(for: sleepType, frequency: .immediate) { _, error in
      if let error { NSLog("[SleepObserver] background delivery failed: \(error.localizedDescription)") }
    }
  }

  // Tells HealthKit the update was handled. JS calls this when it's done.
  func finish() {
    completions.forEach { $0() }
    completions = []
    if backgroundTask != .invalid {
      UIApplication.shared.endBackgroundTask(backgroundTask)
      backgroundTask = .invalid
    }
  }

  private func handleUpdate(_ completion: @escaping HKObserverQueryCompletionHandler) {
    completions.append(completion)
    if backgroundTask == .invalid {
      backgroundTask = UIApplication.shared.beginBackgroundTask(withName: "Sleep update") { [weak self] in
        self?.finish()
      }
      // Skipping the completion handler makes HealthKit back off, so never rely on JS alone
      let task = backgroundTask
      DispatchQueue.main.asyncAfter(deadline: .now() + Self.maxWorkSeconds) { [weak self] in
        guard let self, self.backgroundTask == task else { return }
        self.finish()
      }
    }
    if let onUpdate { onUpdate() } else { pending = true }
  }
}
