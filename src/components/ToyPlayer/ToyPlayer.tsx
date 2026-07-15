import {
  Component,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { TOYS, TOY_INDEX, getToy, surpriseToy } from '../../data/toys';
import type { SettingValues, ToyModule } from '../../types';
import {
  completeChallenge,
  getApp,
  recordPlay,
  saveToySettings,
  toggleFavorite,
  useApp,
} from '../../stores/appStore';
import { dailyChallenge } from '../../data/challenges';
import { getAudioState, setAudio, subscribeAudio } from '../../engines/audio';
import { useSyncExternalStore } from 'react';
import { navigate } from '../../app/router';
import ToyHost, { type ToyHostHandle } from './ToyHost';
import SettingsPanel from '../SettingsPanel/SettingsPanel';

export default function ToyPlayer({ toyId }: { toyId: string }) {
  const toy = getToy(toyId);
  const app = useApp();
  const audio = useSyncExternalStore(subscribeAudio, getAudioState);
  const [module, setModule] = useState<ToyModule | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [celebration, setCelebration] = useState<string | null>(null);
  const [caption, setCaption] = useState<string | null>(null);
  const [hidden, setHidden] = useState(false);
  const [resetFlash, setResetFlash] = useState(0);
  const [interactions, setInteractions] = useState(0);
  const hostRef = useRef<ToyHostHandle>(null);
  const playerRef = useRef<HTMLDivElement>(null);
  const captionTimer = useRef<number>(0);
  const celebrationTimer = useRef<number>(0);

  // Merge default settings with per-toy persisted values.
  const [settings, setSettings] = useState<SettingValues>({});
  const specs = module?.settings ?? [];

  useEffect(() => {
    if (!toy) return;
    let live = true;
    recordPlay(toy.id);
    toy
      .load()
      .then((m) => {
        if (!live) return;
        const defaults: SettingValues = {};
        for (const s of m.default.settings) defaults[s.key] = s.default;
        const saved = getApp().toySettings[toy.id] ?? {};
        // Drop saved values whose spec no longer exists or type changed.
        const merged = { ...defaults };
        for (const [k, v] of Object.entries(saved)) {
          if (k in defaults && typeof v === typeof defaults[k]) merged[k] = v;
        }
        setSettings(merged);
        setModule(() => m.default);
      })
      .catch((err) => {
        console.error(`Failed to load toy "${toy.id}"`, err);
        if (live) setLoadError(true);
      });
    return () => {
      live = false;
    };
  }, [toy]);

  // Escape closes panels / exits.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showSettings) setShowSettings(false);
        else if (focusMode) setFocusMode(false);
        else navigate('/library');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showSettings, focusMode]);

  const index = toy ? TOY_INDEX[toy.id] : 0;
  const prevToy = TOYS[(index - 1 + TOYS.length) % TOYS.length];
  const nextToy = TOYS[(index + 1) % TOYS.length];

  const faved = toy ? app.favorites.includes(toy.id) : false;

  const updateSetting = (key: string, value: number | string | boolean) => {
    setSettings((s) => {
      const next = { ...s, [key]: value };
      if (toy) saveToySettings(toy.id, next);
      return next;
    });
    hostRef.current?.updateSetting(key, value);
  };

  const doReset = () => {
    hostRef.current?.reset();
    setResetFlash((n) => n + 1);
  };

  const toggleFullscreen = () => {
    const el = playerRef.current;
    if (!el) return;
    if (document.fullscreenElement) document.exitFullscreen?.();
    else el.requestFullscreen?.().catch(() => { /* unsupported */ });
  };

  const stableEnvCallbacks = useMemo(
    () => ({
      onInteract: () => setInteractions((n) => n + 1),
      onComplete: (msg: string) => {
        clearTimeout(celebrationTimer.current);
        setCelebration(msg);
        celebrationTimer.current = window.setTimeout(() => setCelebration(null), 1900);
        // A success inside today's challenge toy counts as completing it.
        const daily = dailyChallenge();
        if (daily.toyId === toyId) completeChallenge(daily.id);
      },
      onCaption: (text: string) => {
        if (!getApp().captions) return;
        clearTimeout(captionTimer.current);
        setCaption(text);
        captionTimer.current = window.setTimeout(() => setCaption(null), 1400);
      },
      onActivity: (active: boolean) => setHidden(active),
    }),
    []
  );

  if (!toy) {
    return (
      <div className="player">
        <div className="toy-error">
          <h2>Toy not found</h2>
          <button className="btn btn-primary" onClick={() => navigate('/library')}>
            Back to library
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`player ${hidden ? 'controls-hidden' : ''}`} ref={playerRef}>
      {!focusMode && (
        <div className="player-topbar">
          <button className="btn btn-icon" aria-label="Back to library" onClick={() => navigate('/library')}>
            ←
          </button>
          <div className="title-block">
            <h1>
              {toy.icon} {toy.name}
            </h1>
            <span className="instructions">{toy.instructions}</span>
          </div>
          <span className="player-counter" aria-label={`${interactions} interactions this session`}>
            👆 {interactions}
          </span>
          <button
            className={`btn btn-icon ${faved ? 'active' : ''}`}
            aria-label={faved ? 'Remove from favorites' : 'Add to favorites'}
            aria-pressed={faved}
            onClick={() => toggleFavorite(toy.id)}
          >
            {faved ? '❤️' : '🤍'}
          </button>
          <button
            className={`btn btn-icon ${audio.enabled ? 'active' : ''}`}
            aria-label={audio.enabled ? 'Mute sound' : 'Enable sound'}
            aria-pressed={audio.enabled}
            onClick={() => setAudio({ enabled: !audio.enabled })}
          >
            {audio.enabled ? '🔊' : '🔇'}
          </button>
          <button className="btn btn-icon" aria-label="Focus mode" title="Focus mode" onClick={() => setFocusMode(true)}>
            🎯
          </button>
          <button className="btn btn-icon" aria-label="Toggle fullscreen" onClick={toggleFullscreen}>
            ⛶
          </button>
        </div>
      )}

      <div className="player-stage" role="application" aria-label={`${toy.name}. ${toy.a11y}. ${toy.instructions}`}>
        {loadError ? (
          <div className="toy-error">
            <h2>😵 This toy failed to load</h2>
            <p style={{ color: 'var(--text-soft)' }}>Check your connection and try again.</p>
            <button className="btn btn-primary" onClick={() => location.reload()}>
              Retry
            </button>
          </div>
        ) : module ? (
          <ToyErrorBoundary toyId={toy.id}>
            <ToyHost
              ref={hostRef}
              module={module}
              toyId={toy.id}
              settings={settings}
              {...stableEnvCallbacks}
            />
          </ToyErrorBoundary>
        ) : (
          <div className="toy-loading">
            <div className="loader-dot" />
            <span>Warming up {toy.name}…</span>
          </div>
        )}

        {resetFlash > 0 && <div key={resetFlash} className="reset-flash" />}
        {celebration && <div className="celebrate">{celebration}</div>}
        {caption && (
          <div className="caption-live" role="status" aria-live="polite">
            🔉 {caption}
          </div>
        )}

        {showSettings && module && (
          <SettingsPanel
            specs={specs}
            values={settings}
            onChange={updateSetting}
            onClose={() => setShowSettings(false)}
          />
        )}
      </div>

      {focusMode ? (
        <div className="player-bottombar glass">
          <button className="btn" onClick={doReset}>
            ↺ Reset
          </button>
          <button className="btn" onClick={() => setFocusMode(false)}>
            ✕ Exit focus
          </button>
        </div>
      ) : (
        <div className="player-bottombar glass">
          <button className="btn btn-icon" aria-label={`Previous toy: ${prevToy.name}`} title={prevToy.name} onClick={() => navigate(`/toy/${prevToy.id}`)}>
            ⏮
          </button>
          <button className="btn" onClick={doReset} aria-label="Reset toy">
            ↺ Reset
          </button>
          <button className="btn" onClick={() => hostRef.current?.randomize()} aria-label="Randomize toy">
            🎲
          </button>
          {toy.screenshot && (
            <button className="btn btn-icon" aria-label="Save a screenshot" title="Screenshot" onClick={() => hostRef.current?.screenshot()}>
              📸
            </button>
          )}
          <button
            className={`btn btn-icon ${showSettings ? 'active' : ''}`}
            aria-label="Toy settings"
            aria-expanded={showSettings}
            onClick={() => setShowSettings((v) => !v)}
          >
            🎚️
          </button>
          <button
            className="btn btn-icon"
            aria-label="Open another random toy"
            title="Random toy"
            onClick={() => navigate(`/toy/${surpriseToy([toy.id, ...getApp().recents]).id}`)}
          >
            ✨
          </button>
          <button className="btn btn-icon" aria-label={`Next toy: ${nextToy.name}`} title={nextToy.name} onClick={() => navigate(`/toy/${nextToy.id}`)}>
            ⏭
          </button>
        </div>
      )}
    </div>
  );
}

class ToyErrorBoundary extends Component<{ toyId: string; children: ReactNode }, { error: boolean }> {
  state = { error: false };
  static getDerivedStateFromError() {
    return { error: true };
  }
  componentDidCatch(err: unknown) {
    console.error(`[SatisfyLab] toy "${this.props.toyId}" crashed`, err);
  }
  render() {
    if (this.state.error) {
      return (
        <div className="toy-error">
          <h2>😵 Something wobbled too hard</h2>
          <p style={{ color: 'var(--text-soft)' }}>This toy hit an error.</p>
          <button className="btn btn-primary" onClick={() => this.setState({ error: false })}>
            Try again
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
