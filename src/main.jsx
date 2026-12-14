import { render } from 'preact';
import './styl.css';
import { nacti } from './jadro/uloziste.js';
import { spustSync } from './jadro/sync.js';
import { App } from './app.jsx';
import { spustHloubku } from './jadro/hloubka.js';
import './jadro/widget.js';
import { spustAktualizace } from './jadro/aktualizace.js';

await nacti();
render(<App />, document.getElementById('app'));
spustSync();
spustHloubku();
if (import.meta.env.PROD) spustAktualizace();

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register('./sw.js');
}
