import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Register PWA Service Worker for full offline capability on Android & Desktop
registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(<App />);
