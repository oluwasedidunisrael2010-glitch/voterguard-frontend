import { useEffect, useState } from 'react';
import type { NetworkState } from '@/src/types';

export function useNetworkStatus(simulatedOffline: boolean): NetworkState {
  const [browserOnline, setBrowserOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [lastChangedAt, setLastChangedAt] = useState<string>(() => new Date().toISOString());

  useEffect(() => {
    const handleOnline = () => {
      setBrowserOnline(true);
      setLastChangedAt(new Date().toISOString());
    };
    const handleOffline = () => {
      setBrowserOnline(false);
      setLastChangedAt(new Date().toISOString());
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    setLastChangedAt(new Date().toISOString());
  }, [simulatedOffline]);

  return {
    browserOnline,
    simulatedOffline,
    isOnline: browserOnline && !simulatedOffline,
    lastChangedAt,
  };
}
