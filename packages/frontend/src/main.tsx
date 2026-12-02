import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './lib/gsap'; // Initialize GSAP with plugins and prefers-reduced-motion
import App from './App';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    try {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    } catch {
      /* service worker unavailable */
    }
  });
}
