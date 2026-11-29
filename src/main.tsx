import React, { lazy, Suspense } from 'react';
import { startOnlineApp } from './web/online';
import { createRoot } from 'react-dom/client';
import { PrayerApp } from './ui/PrayerApp';
import './ui/styles.css';
import './ui/refined.css';
import './ui/prayer-journal.css';
import './ui/prayer-web.css';
const Root =
  import.meta.env.MODE === 'native'
    ? lazy(() => import('./ui/App').then((module) => ({ default: module.App })))
    : PrayerApp;
createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Suspense fallback={<main className="loading">Opening Steward…</main>}>
      <Root />
    </Suspense>
  </React.StrictMode>,
);

if (import.meta.env.MODE !== 'native') void startOnlineApp();
