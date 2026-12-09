import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

if (typeof window !== 'undefined' && !window.desktopApp?.isElectron) {
  registerSW({
    immediate: true,
    onOfflineReady() {
      // Service worker precached game assets for offline play
    },
  });
}

createRoot(document.getElementById('root')!).render(<App />);
