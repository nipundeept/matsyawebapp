import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { DemoProvider } from './context/DemoContext';
import { LanguageProvider } from './context/LanguageContext';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { LiveTrackingPage } from './pages/LiveTrackingPage';
import { FishingZonesPage } from './pages/FishingZonesPage';
import { WeatherAlertsPage } from './pages/WeatherAlertsPage';
import { SafeRoutePage } from './pages/SafeRoutePage';
import { VoiceAssistantPage } from './pages/VoiceAssistantPage';
import { EmergencySosPage } from './pages/EmergencySosPage';
import { ShoreDashboardPage } from './pages/ShoreDashboardPage';
import { LoginPage } from './pages/LoginPage';
import { SignupPage } from './pages/SignupPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { NativeShellLifecycle } from './utils/nativeShell';

const AuthAwareShell: React.FC = () => {
  const { isAuthenticated } = useAuth();
  return <NativeShellLifecycle isAuthenticated={isAuthenticated} />;
};

const RequireSetup: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { loading, isAuthenticated, setupCompleted } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-900 text-white font-bold">
        Loading Matsya Coastal Safety...
      </div>
    );
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  if (!setupCompleted) {
    return <Navigate to="/setup" replace />;
  }
  return <Layout>{children}</Layout>;
};

const RequireAuthForSetup: React.FC = () => {
  const { loading, isAuthenticated, setupCompleted } = useAuth();
  if (loading) return null;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (setupCompleted) return <Navigate to="/" replace />;
  return <OnboardingPage />;
};

const RedirectIfReady: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, setupCompleted } = useAuth();
  if (isAuthenticated && setupCompleted) {
    return <Navigate to="/" replace />;
  }
  if (isAuthenticated && !setupCompleted) {
    return <Navigate to="/setup" replace />;
  }
  return <>{children}</>;
};

export const App: React.FC = () => {
  return (
    <LanguageProvider>
      <AuthProvider>
        <DemoProvider>
          <BrowserRouter>
            <AuthAwareShell />
            <Routes>
              <Route
                path="/login"
                element={
                  <RedirectIfReady>
                    <LoginPage />
                  </RedirectIfReady>
                }
              />
              <Route
                path="/signup"
                element={
                  <RedirectIfReady>
                    <SignupPage />
                  </RedirectIfReady>
                }
              />
              <Route path="/setup" element={<RequireAuthForSetup />} />

              <Route
                path="/"
                element={
                  <RequireSetup>
                    <HomePage />
                  </RequireSetup>
                }
              />
              <Route
                path="/live-tracking"
                element={
                  <RequireSetup>
                    <LiveTrackingPage />
                  </RequireSetup>
                }
              />
              <Route
                path="/fishing-zones"
                element={
                  <RequireSetup>
                    <FishingZonesPage />
                  </RequireSetup>
                }
              />
              <Route
                path="/sea-weather"
                element={
                  <RequireSetup>
                    <WeatherAlertsPage />
                  </RequireSetup>
                }
              />
              <Route
                path="/safe-route"
                element={
                  <RequireSetup>
                    <SafeRoutePage />
                  </RequireSetup>
                }
              />
              <Route
                path="/voice-guide"
                element={
                  <RequireSetup>
                    <VoiceAssistantPage />
                  </RequireSetup>
                }
              />
              <Route
                path="/emergency-sos"
                element={
                  <RequireSetup>
                    <EmergencySosPage />
                  </RequireSetup>
                }
              />
              <Route
                path="/shore-monitor"
                element={
                  <RequireSetup>
                    <ShoreDashboardPage />
                  </RequireSetup>
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </DemoProvider>
      </AuthProvider>
    </LanguageProvider>
  );
};

export default App;
