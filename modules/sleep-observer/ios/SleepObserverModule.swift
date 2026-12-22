import ExpoModulesCore

public class SleepObserverModule: Module {
  public func definition() -> ModuleDefinition {
    Name("SleepObserver")
    Events("onSleepUpdate")

    OnStartObserving {
      DispatchQueue.main.async {
        SleepObserver.shared.onUpdate = { [weak self] in self?.sendEvent("onSleepUpdate") }
      }
    }
    OnStopObserving {
      DispatchQueue.main.async { SleepObserver.shared.onUpdate = nil }
    }

    AsyncFunction("setEnabled") { (enabled: Bool) in
      SleepObserver.shared.setEnabled(enabled)
    }.runOnQueue(.main)

    AsyncFunction("finish") {
      SleepObserver.shared.finish()
    }.runOnQueue(.main)
  }
}
