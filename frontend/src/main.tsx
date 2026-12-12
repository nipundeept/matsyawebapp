import React from 'react';
import ReactDOM from 'react-dom/client';
import 'leaflet/dist/leaflet.css';
import { App } from './App';
import './index.css';
import { applyDemoQueryParam } from './context/demoMode';

applyDemoQueryParam();

async function bootstrap() {
  await initAppStorage([
    'matsya_access_token',
    'matsya_refresh_token',
    'matsya_user_profile',
    'matsya_lang',
    'matsya_bilingual',
    'matsya_fcm_token',
  ]);

  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
}

void bootstrap();
