import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';

const memoryStore = new Map<string, string>();
let initialized = false;

/**
 * Hydrate the synchronous in-memory storage cache from Capacitor Preferences (native)
 * or localStorage (web) before React mounts so auth/language state loads without flashes.
 */
export async function initAppStorage(extraKeys: string[] = []): Promise<void> {
  if (initialized) return;
  initialized = true;

  if (Capacitor.isNativePlatform()) {
    try {
      const { keys } = await Preferences.keys();
      const allKeys = Array.from(new Set([...keys, ...extraKeys]));
      await Promise.all(
        allKeys.map(async (key) => {
          const { value } = await Preferences.get({ key });
          if (value !== null) {
            memoryStore.set(key, value);
          }
        }),
      );
      return;
    } catch {
      // Fall back to localStorage below if Preferences fails
    }
  }

  if (typeof window !== 'undefined') {
    try {
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const key = window.localStorage.key(i);
        if (key) {
          const val = window.localStorage.getItem(key);
          if (val !== null) memoryStore.set(key, val);
        }
      }
    } catch {
      // Ignore private browsing errors
    }
  }
}

export function getStorageItem(key: string): string | null {
  if (memoryStore.has(key)) {
    return memoryStore.get(key) ?? null;
  }
  if (!Capacitor.isNativePlatform() && typeof window !== 'undefined') {
    try {
      const val = window.localStorage.getItem(key);
      if (val !== null) memoryStore.set(key, val);
      return val;
    } catch {
      return null;
    }
  }
  return null;
}

export function setStorageItem(key: string, value: string): void {
  memoryStore.set(key, value);
  if (Capacitor.isNativePlatform()) {
    void Preferences.set({ key, value }).catch(() => {});
    return;
  }
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // Ignore storage quota / private browsing errors
    }
  }
}

export function removeStorageItem(key: string): void {
  memoryStore.delete(key);
  if (Capacitor.isNativePlatform()) {
    void Preferences.remove({ key }).catch(() => {});
    return;
  }
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Ignore storage errors
    }
  }
}

export function getStorageJson<T>(key: string): T | null {
  const raw = getStorageItem(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function setStorageJson(key: string, value: unknown): void {
  try {
    setStorageItem(key, JSON.stringify(value));
  } catch {
    // Ignore serialization errors
  }
}
