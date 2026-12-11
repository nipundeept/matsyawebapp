import { Capacitor } from '@capacitor/core';
import { AppLauncher } from '@capacitor/app-launcher';

/**
 * Open external URLs such as WhatsApp deep links (`https://wa.me/...`) and
 * phone dialer links (`tel:1554`) safely on both native Android and web browsers.
 */
export async function openExternalUrl(url: string): Promise<void> {
  if (!url) return;

  if (Capacitor.isNativePlatform()) {
    try {
      await AppLauncher.openUrl({ url });
      return;
    } catch {
      // Fall back to standard browser navigation if AppLauncher cannot open the URI
    }
  }

  if (typeof window === 'undefined') return;
  if (url.startsWith('tel:') || url.startsWith('mailto:')) {
    window.location.href = url;
    return;
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}
