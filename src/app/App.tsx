import { lazy, Suspense, useEffect, useState } from 'react';
import { useRoute } from './router';
import { useApp, resolveTheme, prefersReducedMotion } from '../stores/appStore';
import Header from '../components/Header/Header';
import Home from '../components/Home/Home';
import Library from '../components/Library/Library';
import AppSettings from '../components/AppSettings/AppSettings';

const ToyPlayer = lazy(() => import('../components/ToyPlayer/ToyPlayer'));
const Diagnostics = lazy(() => import('../components/Diagnostics/Diagnostics'));

export default function App() {
  const route = useRoute();
  const app = useApp();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [, force] = useState(0);

  const theme = resolveTheme(app.theme);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = app.calmMode && theme === 'light' ? 'light' : theme;
    root.dataset.contrast = app.highContrast ? 'high' : 'normal';
    root.dataset.reducedMotion = String(prefersReducedMotion());
    root.dataset.calm = String(app.calmMode);
    const meta = document.querySelector('meta[name=theme-color]');
    meta?.setAttribute('content', theme === 'dark' ? '#201e24' : '#f4f1ec');
  }, [theme, app.highContrast, app.reducedMotion, app.calmMode]);

  // Re-render on system theme change when in auto mode.
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const fn = () => force((n) => n + 1);
    mq.addEventListener?.('change', fn);
    return () => mq.removeEventListener?.('change', fn);
  }, []);

  const inToy = route.page === 'toy';

  return (
    <>
      {!inToy && <Header onOpenSettings={() => setSettingsOpen(true)} />}
      {route.page === 'home' && <Home />}
      {route.page === 'library' && <Library />}
      {route.page === 'diagnostics' && (
        <Suspense fallback={<PageLoader />}>
          <Diagnostics />
        </Suspense>
      )}
      {inToy && route.toyId && (
        <Suspense fallback={<PageLoader />}>
          <ToyPlayer toyId={route.toyId} key={route.toyId} />
        </Suspense>
      )}
      {settingsOpen && <AppSettings onClose={() => setSettingsOpen(false)} />}
    </>
  );
}

function PageLoader() {
  return (
    <div className="toy-loading" style={{ position: 'fixed', inset: 0 }}>
      <div className="loader-dot" />
    </div>
  );
}
