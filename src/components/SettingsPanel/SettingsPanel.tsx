import type { SettingSpec, SettingValues } from '../../types';

interface Props {
  specs: SettingSpec[];
  values: SettingValues;
  onChange(key: string, value: number | string | boolean): void;
  onClose(): void;
}

/** Per-toy settings panel; every control updates the toy in real time. */
export default function SettingsPanel({ specs, values, onChange, onClose }: Props) {
  return (
    <aside className="settings-panel glass" aria-label="Toy settings">
      <h3>
        Settings
        <button className="btn btn-icon" style={{ minWidth: 34, minHeight: 34, padding: 4 }} aria-label="Close settings" onClick={onClose}>
          ✕
        </button>
      </h3>
      {specs.length === 0 && (
        <p style={{ color: 'var(--text-soft)', fontSize: 13 }}>This toy has no extra settings.</p>
      )}
      {specs.map((s) => {
        const v = values[s.key] ?? s.default;
        if (s.type === 'range') {
          return (
            <div className="setting-row" key={s.key}>
              <label htmlFor={`set-${s.key}`}>
                {s.label}
                <span>{formatVal(Number(v), s)}</span>
              </label>
              <input
                id={`set-${s.key}`}
                type="range"
                min={s.min}
                max={s.max}
                step={s.step ?? 1}
                value={Number(v)}
                onChange={(e) => onChange(s.key, Number(e.target.value))}
              />
            </div>
          );
        }
        if (s.type === 'select') {
          return (
            <div className="setting-row" key={s.key}>
              <label htmlFor={`set-${s.key}`}>{s.label}</label>
              <select
                id={`set-${s.key}`}
                value={String(v)}
                onChange={(e) => onChange(s.key, e.target.value)}
              >
                {s.options?.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          );
        }
        return (
          <div className="toggle-row" key={s.key}>
            <span>{s.label}</span>
            <button
              className={`toggle ${v ? 'on' : ''}`}
              role="switch"
              aria-checked={Boolean(v)}
              aria-label={s.label}
              onClick={() => onChange(s.key, !v)}
            />
          </div>
        );
      })}
    </aside>
  );
}

function formatVal(v: number, s: SettingSpec): string {
  const step = s.step ?? 1;
  return step < 1 ? v.toFixed(2).replace(/0+$/, '').replace(/\.$/, '') : String(Math.round(v));
}
