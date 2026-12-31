import './style.css';
import { App } from './ui/app.js';

window.__LINGQI__ = new App();
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
