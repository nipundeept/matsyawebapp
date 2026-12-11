import { Capacitor } from '@capacitor/core';
import { PushNotifications, type PushNotificationSchema } from '@capacitor/push-notifications';
import { getStorageItem, setStorageItem } from './storage';

export const FCM_TOKEN_STORAGE_KEY = 'matsya_fcm_token';
export const COASTAL_ALERT_CHANNEL_ID = 'matsya_coastal_alerts';

let pushInitialized = false;

export function getStoredFcmToken(): string | null {
  return getStorageItem(FCM_TOKEN_STORAGE_KEY);
}

/**
 * Scaffold Firebase Cloud Messaging (FCM) push registration on native Android.
 * Requires `frontend/android/app/google-services.json` from Firebase Console;
 * safely no-ops without crashing if Firebase is not yet configured.
 */
export async function initPushNotifications(
  onForegroundAlert?: (notification: PushNotificationSchema) => void,
): Promise<void> {
  if (!Capacitor.isNativePlatform() || pushInitialized) {
    return;
  }
  pushInitialized = true;

  try {
    await PushNotifications.createChannel({
      id: COASTAL_ALERT_CHANNEL_ID,
      name: 'Coastal Sea & Cyclone Alerts',
      description: 'High-priority INCOIS/IMD sea safety advisories and SOS alerts.',
      importance: 5,
      visibility: 1,
      vibration: true,
    });
  } catch {
    // Channel creation is Android 8+ only; ignore on unsupported environments
  }

  try {
    let perm = await PushNotifications.checkPermissions();
    if (perm.receive === 'prompt') {
      perm = await PushNotifications.requestPermissions();
    }
    if (perm.receive !== 'granted') {
      return;
    }

    await PushNotifications.addListener('registration', (token) => {
      if (token.value) {
        setStorageItem(FCM_TOKEN_STORAGE_KEY, token.value);
      }
    });

    await PushNotifications.addListener('registrationError', (err) => {
      // Expected until Firebase google-services.json is placed in frontend/android/app/
      console.warn('[Matsya Push] Registration deferred:', err.error);
    });

    await PushNotifications.addListener('pushNotificationReceived', (notification) => {
      onForegroundAlert?.(notification);
    });

    await PushNotifications.addListener('pushNotificationActionPerformed', (action) => {
      const targetRoute = action.notification?.data?.route;
      if (typeof targetRoute === 'string' && targetRoute.startsWith('/')) {
        window.location.hash = '';
        window.history.pushState({}, '', targetRoute);
        window.dispatchEvent(new PopStateEvent('popstate'));
      }
    });

    await PushNotifications.register();
  } catch (err) {
    console.warn('[Matsya Push] Push setup skipped:', err);
  }
}
