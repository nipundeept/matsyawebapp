import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Network } from '@capacitor/network';
import { getStorageJson, setStorageJson } from './storage';

export interface CachedPayload<T> {
  data: T;
  cachedAt: string;
  etag?: string | null;
}

const CACHE_PREFIX = 'matsya_offline_cache_';

export function saveOfflineCache<T>(key: string, data: T, etag?: string | null): CachedPayload<T> {
  const entry: CachedPayload<T> = {
    data,
    cachedAt: new Date().toISOString(),
    etag: etag ?? null,
  };
  setStorageJson(`${CACHE_PREFIX}${key}`, entry);
  return entry;
}

export function loadOfflineCache<T>(key: string): CachedPayload<T> | null {
  return getStorageJson<CachedPayload<T>>(`${CACHE_PREFIX}${key}`);
}

export function formatCachedTimestamp(iso?: string | null): string {
  if (!iso) return 'Unknown time';
  try {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return iso;
    return dt.toLocaleString([], {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

/**
 * Reactive online/offline state backed by @capacitor/network on mobile and
 * window online/offline events on web.
 */
export function useOnlineStatus(): boolean {
  const [online, setOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    let mounted = true;
    let removeNativeListener: (() => void) | undefined;

    if (Capacitor.isNativePlatform()) {
      Network.getStatus()
        .then((status) => {
          if (mounted) setOnline(status.connected);
        })
        .catch(() => {});

      Network.addListener('networkStatusChange', (status) => {
        if (mounted) setOnline(status.connected);
      })
        .then((handle) => {
          removeNativeListener = () => {
            void handle.remove();
          };
        })
        .catch(() => {});
    }

    const handleOnline = () => {
      if (mounted) setOnline(true);
    };
    const handleOffline = () => {
      if (mounted) setOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      mounted = false;
      removeNativeListener?.();
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return online;
}
