import { useApp, setApp, resolveTheme } from '../../stores/appStore';
import { getAudioState, setAudio, subscribeAudio } from '../../engines/audio';
import { useSyncExternalStore } from 'react';
import { navigate } from '../../app/router';

export default function Header({ onOpenSettings }: { onOpenSettings: () => void }) {
  const app = useApp();
  const audio = useSyncExternalStore(subscribeAudio, getAudioState);
  const theme = resolveTheme(app.theme);

  return (
    <header className="header">
      <a
        className="logo"
        href="#/"
        onClick={(e) => {
          e.preventDefault();
          navigate('/');
        }}
        aria-label="Satisfy Lab home"
      >
        <span className="logo-dot" aria-hidden />
        Satisfy&nbsp;Lab
      </a>
      <div className="header-spacer" />
      <button
        className="btn btn-icon"
        aria-label="Browse the toy library"
        title="Library"
        onClick={() => navigate('/library')}
      >
        🧸
      </button>
      <button
        className={`btn btn-icon ${audio.enabled ? 'active' : ''}`}
        aria-label={audio.enabled ? 'Mute sound' : 'Enable sound'}
        aria-pressed={audio.enabled}
        title="Sound"
        onClick={() => setAudio({ enabled: !audio.enabled })}
      >
        {audio.enabled ? '🔊' : '🔇'}
      </button>
      <button
        className="btn btn-icon"
        aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
        title="Theme"
        onClick={() => setApp({ theme: theme === 'dark' ? 'light' : 'dark' })}
      >
        {theme === 'dark' ? '🌙' : '☀️'}
      </button>
      <button
        className={`btn btn-icon ${app.calmMode ? 'active' : ''}`}
        aria-label={app.calmMode ? 'Disable calm mode' : 'Enable calm mode'}
        aria-pressed={app.calmMode}
        title="Calm mode"
        onClick={() => setApp({ calmMode: !app.calmMode })}
      >
        🍃
      </button>
      <button
        className="btn btn-icon"
        aria-label="Open settings"
        title="Settings"
        onClick={onOpenSettings}
      >
        ⚙️
      </button>
    </header>
  );
}
