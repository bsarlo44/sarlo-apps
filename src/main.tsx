import React from 'react';
import { startWebApp } from './web/runtime';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App';
import './ui/styles.css';
import './ui/refined.css';
import './ui/prayer-journal.css';
createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

void startWebApp();
