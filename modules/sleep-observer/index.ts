import { NativeModule, requireOptionalNativeModule } from 'expo';

declare class SleepObserverModule extends NativeModule<{ onSleepUpdate: () => void }> {
  setEnabled(enabled: boolean): Promise<void>;
  finish(): Promise<void>;
}

// null on Android
export const SleepObserver = requireOptionalNativeModule<SleepObserverModule>('SleepObserver');
