import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from '@/app/App';
import { captureInstallPrompt } from '@/components/layout/InstallAppPrompt';
import './index.css';

// Capture `beforeinstallprompt` as early as possible (before auth/login screens).
captureInstallPrompt();

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Root element #root not found in index.html');
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>
);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Non-blocking: app still works normally if SW registration fails
    });
  });
}
