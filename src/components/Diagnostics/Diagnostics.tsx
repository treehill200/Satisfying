import { useEffect, useState } from 'react';
import { TOYS } from '../../data/toys';
import { useApp, localStorageUsage, resolveQuality } from '../../stores/appStore';
import { audioDiagnostics } from '../../engines/audio';
import { liveLoops, lastFps } from '../ToyPlayer/ToyHost';
import { navigate } from '../../app/router';

type LoadState = 'pending' | 'ok' | 'error';

/** Developer-only diagnostics page (not linked prominently in the UI). */
export default function Diagnostics() {
  const app = useApp();
  const [loadStates, setLoadStates] = useState<Record<string, LoadState>>({});
  const [checking, setChecking] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, []);

  const checkAll = async () => {
    setChecking(true);
    const states: Record<string, LoadState> = {};
    for (const toy of TOYS) {
      try {
        const m = await toy.load();
        states[toy.id] =
          m.default && typeof m.default.create === 'function' && Array.isArray(m.default.settings)
            ? 'ok'
            : 'error';
      } catch {
        states[toy.id] = 'error';
      }
      setLoadStates({ ...states });
    }
    setChecking(false);
  };

  const ids = new Set(TOYS.map((t) => t.id));
  const dupes = TOYS.length - ids.size;
  const missingMeta = TOYS.filter(
    (t) => !t.name || !t.description || !t.category || !t.energy || !t.instructions
  );
  const audio = audioDiagnostics();
  const okCount = Object.values(loadStates).filter((s) => s === 'ok').length;
  const errCount = Object.values(loadStates).filter((s) => s === 'error').length;

  return (
    <main className="diag" data-tick={tick}>
      <h1>🔬 Diagnostics</h1>
      <p style={{ color: 'var(--text-soft)' }}>Developer tools for Satisfy Lab.</p>
      <table>
        <tbody>
          <tr><td>Registered toys</td><td><b>{TOYS.length}</b></td></tr>
          <tr><td>Duplicate IDs</td><td>{dupes === 0 ? '✅ none' : `❌ ${dupes}`}</td></tr>
          <tr><td>Toys missing metadata</td><td>{missingMeta.length === 0 ? '✅ none' : `❌ ${missingMeta.map((t) => t.id).join(', ')}`}</td></tr>
          <tr><td>Module check</td><td>{checking ? `⏳ ${okCount + errCount}/${TOYS.length}…` : errCount > 0 ? `❌ ${errCount} failed` : okCount > 0 ? `✅ all ${okCount} modules loaded` : 'not run'}</td></tr>
          <tr><td>Last measured FPS</td><td>{lastFps.value}</td></tr>
          <tr><td>Active animation loops</td><td>{liveLoops.count}</td></tr>
          <tr><td>Audio context</td><td>{audio.contextState} {audio.enabled ? '(on)' : '(muted)'}</td></tr>
          <tr><td>Quality mode</td><td>{app.quality} (×{resolveQuality(app.quality).toFixed(2)})</td></tr>
          <tr><td>Local storage usage</td><td>{localStorageUsage()}</td></tr>
          <tr><td>Total interactions</td><td>{app.interactions}</td></tr>
        </tbody>
      </table>
      <div style={{ display: 'flex', gap: 10, margin: '20px 0' }}>
        <button className="btn btn-primary" onClick={checkAll} disabled={checking}>
          {checking ? 'Checking…' : 'Load & verify all 100 toy modules'}
        </button>
        <button className="btn" onClick={() => navigate('/')}>← Home</button>
      </div>
      {Object.keys(loadStates).length > 0 && (
        <table>
          <thead>
            <tr><th>Toy</th><th>Category</th><th>Module</th></tr>
          </thead>
          <tbody>
            {TOYS.map((t) => (
              <tr key={t.id}>
                <td>{t.icon} {t.name}</td>
                <td>{t.category}</td>
                <td>{loadStates[t.id] === 'ok' ? '✅' : loadStates[t.id] === 'error' ? '❌ failed' : '…'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </main>
  );
}
