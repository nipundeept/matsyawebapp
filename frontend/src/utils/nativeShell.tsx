import React, { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';
import { initPushNotifications } from './pushNotifications';

/**
 * Configures Android/iOS native shell lifecycle:
 * - Dark status bar with nautical navy background
 * - SplashScreen hide after first render
 * - Android hardware back button (navigates back, exits app at root)
 * - Push notification permission + FCM token scaffold
 */
export const NativeShellLifecycle: React.FC<{ isAuthenticated: boolean }> = ({
  isAuthenticated,
}) => {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
    StatusBar.setBackgroundColor({ color: '#0F172A' }).catch(() => {});
    SplashScreen.hide().catch(() => {});
  }, []);

  useEffect(() => {
    if (!Capacitor.isNativePlatform() || !isAuthenticated) return;
    void initPushNotifications();
  }, [isAuthenticated]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    let removeListener: (() => void) | undefined;
    CapacitorApp.addListener('backButton', ({ canGoBack }) => {
      const atRoot = location.pathname === '/' || location.pathname === '/login';
      if (!atRoot && (canGoBack || window.history.length > 1)) {
        navigate(-1);
      } else {
        void CapacitorApp.exitApp();
      }
    })
      .then((handle) => {
        removeListener = () => {
          void handle.remove();
        };
      })
      .catch(() => {});

    return () => {
      removeListener?.();
    };
  }, [location.pathname, navigate]);

  return null;
};
