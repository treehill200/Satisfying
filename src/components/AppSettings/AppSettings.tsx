import { useSyncExternalStore } from 'react';
import { setApp, useApp, type Quality, type Theme } from '../../stores/appStore';
import { getAudioState, setAudio, subscribeAudio } from '../../engines/audio';

export default function AppSettings({ onClose }: { onClose: () => void }) {
  const app = useApp();
  const audio = useSyncExternalStore(subscribeAudio, getAudioState);

  return (
    <div className="app-settings" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="app-settings-panel" role="dialog" aria-modal="true" aria-label="App settings">
        <h3 style={{ margin: 0, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          Settings
          <button className="btn btn-icon" aria-label="Close settings" onClick={onClose}>
            ✕
          </button>
        </h3>

        <div className="setting-row">
          <label>Theme</label>
          <Seg
            options={[
              { v: 'light', l: '☀️ Light' },
              { v: 'dark', l: '🌙 Dark' },
              { v: 'auto', l: 'Auto' },
            ]}
            value={app.theme}
            onChange={(v) => setApp({ theme: v as Theme })}
          />
        </div>

        <div className="setting-row">
          <label>Performance quality</label>
          <Seg
            options={[
              { v: 'low', l: 'Low' },
              { v: 'balanced', l: 'Balanced' },
              { v: 'high', l: 'High' },
              { v: 'auto', l: 'Auto' },
            ]}
            value={app.quality}
            onChange={(v) => setApp({ quality: v as Quality })}
          />
        </div>

        <ToggleRow label="🍃 Calm mode — softer, slower, only relaxing toys" value={app.calmMode} onChange={(v) => setApp({ calmMode: v })} />
        <ToggleRow label="🐢 Reduced motion" value={app.reducedMotion} onChange={(v) => setApp({ reducedMotion: v })} />
        <ToggleRow label="🔳 High contrast" value={app.highContrast} onChange={(v) => setApp({ highContrast: v })} />
        <ToggleRow label="💬 Sound captions (“pop”, “click”…)" value={app.captions} onChange={(v) => setApp({ captions: v })} />

        <h3 style={{ margin: '8px 0 0' }}>Sound</h3>
        <ToggleRow label="🔊 Sound enabled" value={audio.enabled} onChange={(v) => setAudio({ enabled: v })} />
        <ToggleRow label="🤫 Quiet mode — very soft sounds" value={audio.quiet} onChange={(v) => setAudio({ quiet: v })} />
        <VolRow label="Master volume" value={audio.masterVol} onChange={(v) => setAudio({ masterVol: v })} />
        <VolRow label="Effects volume" value={audio.effectsVol} onChange={(v) => setAudio({ effectsVol: v })} />
        <VolRow label="Ambient volume" value={audio.ambientVol} onChange={(v) => setAudio({ ambientVol: v })} />

        <p style={{ color: 'var(--text-soft)', fontSize: 12.5, margin: '4px 0 0' }}>
          Everything is stored locally in your browser. No accounts, no tracking, no uploads.
        </p>
      </div>
    </div>
  );
}

function Seg({
  options,
  value,
  onChange,
}: {
  options: { v: string; l: string }[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="seg" role="radiogroup">
      {options.map((o) => (
        <button
          key={o.v}
          role="radio"
          aria-checked={value === o.v}
          className={value === o.v ? 'active' : ''}
          onClick={() => onChange(o.v)}
        >
          {o.l}
        </button>
      ))}
    </div>
  );
}

function ToggleRow({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="toggle-row">
      <span>{label}</span>
      <button
        className={`toggle ${value ? 'on' : ''}`}
        role="switch"
        aria-checked={value}
        aria-label={label}
        onClick={() => onChange(!value)}
      />
    </div>
  );
}

function VolRow({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <div className="setting-row">
      <label>
        {label}
        <span>{Math.round(value * 100)}%</span>
      </label>
      <input
        type="range"
        min={0}
        max={1}
        step={0.05}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label={label}
      />
    </div>
  );
}
