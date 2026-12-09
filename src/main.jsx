import { render } from 'preact';
import './styl.css';
import { nacti } from './jadro/uloziste.js';
import { spustSync } from './jadro/sync.js';
import { App } from './app.jsx';

await nacti();
render(<App />, document.getElementById('app'));
spustSync();

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register('./sw.js');
}
