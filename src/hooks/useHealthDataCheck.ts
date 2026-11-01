import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { hasAnyHealthData } from '../services/healthKitService';

type Status = 'checking' | 'found' | 'none';

export function useHealthDataCheck() {
  const [status, setStatus] = useState<Status>('checking');
  const [rechecking, setRechecking] = useState(false);

  const check = useCallback(async () => {
    setRechecking(true);
    const found = await hasAnyHealthData();
    setStatus(found ? 'found' : 'none');
    setRechecking(false);
  }, []);

  useEffect(() => {
    check();
  }, [check]);

  // Coming back from Settings is the moment access may have changed
  useEffect(() => {
    if (status !== 'none') return;
    const sub = AppState.addEventListener('change', next => {
      if (next === 'active') check();
    });
    return () => sub.remove();
  }, [status, check]);

  const continueAnyway = useCallback(() => setStatus('found'), []);

  return { status, rechecking, check, continueAnyway };
}
