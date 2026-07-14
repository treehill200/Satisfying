import { memo, useEffect, useRef } from 'react';
import type { ToyMeta } from '../../types';
import { CATEGORY_LABELS, ENERGY_LABELS } from '../../data/toys';
import { toggleFavorite, useApp } from '../../stores/appStore';
import { navigate } from '../../app/router';
import { playSfx } from '../../engines/audio';
import { hsl } from '../../engines/utils';

/** Card with a lightweight animated preview (animates on hover / touch). */
function ToyCard({ toy, compact }: { toy: ToyMeta; compact?: boolean }) {
  const app = useApp();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cardRef = useRef<HTMLButtonElement>(null);
  const anim = useRef<number>(0);

  const faved = app.favorites.includes(toy.id);
  const played = (app.playCounts[toy.id] ?? 0) > 0;

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d')!;
    const w = (c.width = 280);
    const h = (c.height = 175);
    const dark = document.documentElement.dataset.theme === 'dark';
    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      const l1 = dark ? 26 : 88;
      const l2 = dark ? 20 : 78;
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, hsl(toy.hue, dark ? 30 : 55, l1));
      g.addColorStop(1, hsl((toy.hue + 40) % 360, dark ? 32 : 60, l2));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      // Drifting soft blobs unique per toy.
      for (let i = 0; i < 4; i++) {
        const ph = i * 1.7 + toy.hue * 0.05;
        const x = w * (0.2 + 0.6 * (0.5 + 0.5 * Math.sin(t * 0.0004 + ph)));
        const y = h * (0.25 + 0.5 * (0.5 + 0.5 * Math.cos(t * 0.0005 + ph * 1.3)));
        const r = 24 + 14 * Math.sin(t * 0.0006 + ph * 2);
        ctx.fillStyle = hsl((toy.hue + i * 25) % 360, 60, dark ? 38 : 72, 0.35);
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    draw(performance.now());

    const card = cardRef.current;
    if (!card) return;
    let running = false;
    const loop = (t: number) => {
      if (!running) return;
      draw(t);
      anim.current = requestAnimationFrame(loop);
    };
    const start = () => {
      if (running || document.documentElement.dataset.reducedMotion === 'true') return;
      running = true;
      anim.current = requestAnimationFrame(loop);
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(anim.current);
    };
    const tilt = (e: PointerEvent) => {
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      card.style.setProperty('--rx', `${(-py * 5).toFixed(2)}deg`);
      card.style.setProperty('--ry', `${(px * 5).toFixed(2)}deg`);
    };
    const untilt = () => {
      card.style.setProperty('--rx', '0deg');
      card.style.setProperty('--ry', '0deg');
      stop();
    };
    card.addEventListener('pointerenter', start);
    card.addEventListener('pointermove', tilt);
    card.addEventListener('pointerleave', untilt);
    return () => {
      stop();
      card.removeEventListener('pointerenter', start);
      card.removeEventListener('pointermove', tilt);
      card.removeEventListener('pointerleave', untilt);
    };
  }, [toy.hue, app.theme]);

  return (
    <button
      ref={cardRef}
      className="toy-card"
      onClick={() => {
        playSfx('tap');
        navigate(`/toy/${toy.id}`);
      }}
      aria-label={`Play ${toy.name}. ${toy.description}`}
      style={compact ? { width: 200, flex: 'none' } : undefined}
    >
      <span
        className={`fav-btn ${faved ? 'faved' : ''}`}
        role="button"
        tabIndex={0}
        aria-label={faved ? `Remove ${toy.name} from favorites` : `Add ${toy.name} to favorites`}
        onClick={(e) => {
          e.stopPropagation();
          playSfx(faved ? 'click' : 'chime', { volume: 0.6 });
          toggleFavorite(toy.id);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            e.stopPropagation();
            toggleFavorite(toy.id);
          }
        }}
      >
        {faved ? '❤️' : '🤍'}
      </span>
      <span className="toy-card-preview" aria-hidden>
        <canvas ref={canvasRef} />
        <span className="toy-card-icon">{toy.icon}</span>
      </span>
      <span className="toy-card-body">
        <span className="toy-card-name">
          {toy.name}
          {played && <span className="played-dot" title="Played" aria-label="Played" />}
        </span>
        {!compact && <span className="toy-card-desc">{toy.description}</span>}
        <span className="toy-card-meta">
          <span className={`tag energy-${toy.energy}`}>{ENERGY_LABELS[toy.energy]}</span>
          <span className="tag" style={{ background: 'var(--bg)', color: 'var(--text-soft)' }}>
            {CATEGORY_LABELS[toy.category]}
          </span>
        </span>
      </span>
    </button>
  );
}

export default memo(ToyCard);
