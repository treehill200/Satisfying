import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './app/App';
import { loadAudioSettings } from './engines/audio';
import './styles/global.css';

loadAudioSettings();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
