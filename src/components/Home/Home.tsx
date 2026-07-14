import { useEffect, useRef } from 'react';
import { TOYS, toyOfTheDay, surpriseToy, getToy } from '../../data/toys';
import { dailyChallenge } from '../../data/challenges';
import { useApp } from '../../stores/appStore';
import { navigate } from '../../app/router';
import ToyCard from '../ToyCard/ToyCard';
import { playSfx } from '../../engines/audio';
import { hsl } from '../../engines/utils';

export default function Home() {
  const app = useApp();
  const daily = dailyChallenge();
  const dailyToy = getToy(daily.toyId)!;
  const dailyDone = app.completedChallenges.includes(daily.id);
  const featured = toyOfTheDay();
  const recents = app.recents.map(getToy).filter(Boolean).slice(0, 8);
  const favs = app.favorites.map(getToy).filter(Boolean).slice(0, 8);
  const previewStrip = TOYS.filter((t) => t.energy === 'calm').slice(0, 10);

  return (
    <main>
      <section className="hero">
        <HeroBackground />
        <div className="hero-content">
          <h1>
            100 tiny ways to make your <span className="grad">brain happy</span>.
          </h1>
          <p>
            A playground of satisfying little machines — pop, pour, slice, stack,
            clean and swirl to your heart's content.
          </p>
          <div className="hero-buttons">
            <button
              className="btn btn-primary"
              onClick={() => {
                playSfx('chime');
                navigate('/library');
              }}
            >
              ▶ Start Playing
            </button>
            <button
              className="btn"
              onClick={() => {
                playSfx('sparkle');
                navigate(`/toy/${surpriseToy(app.recents).id}`);
              }}
            >
              🎲 Surprise Me
            </button>
          </div>
          <span className="stat-pill">
            ✨ {app.interactions.toLocaleString()} satisfying interactions and counting
          </span>
        </div>
      </section>

      <section className="section">
        <button
          className="challenge-banner glass"
          onClick={() => navigate(`/toy/${daily.toyId}`)}
          aria-label={`Daily challenge: ${daily.title}. ${daily.detail}`}
        >
          <span className="challenge-emoji" aria-hidden>
            {dailyDone ? '✅' : daily.emoji}
          </span>
          <span className="challenge-text">
            <b>
              Daily challenge — {daily.title}
              {dailyDone ? ' · done!' : ''}
            </b>
            <span>
              {daily.detail} · in {dailyToy.name}
            </span>
          </span>
          <span aria-hidden>→</span>
        </button>

        <h2>
          🌟 Toy of the day <span className="sub">a new pick every day</span>
        </h2>
        <div className="row-scroll">
          <ToyCard toy={featured} compact />
        </div>

        {recents.length > 0 && (
          <>
            <h2>
              🕐 Recently played <span className="sub">pick up where you left off</span>
            </h2>
            <div className="row-scroll">
              {recents.map((t) => (
                <ToyCard key={t!.id} toy={t!} compact />
              ))}
            </div>
          </>
        )}

        {favs.length > 0 && (
          <>
            <h2>
              ❤️ Your favorites
            </h2>
            <div className="row-scroll">
              {favs.map((t) => (
                <ToyCard key={t!.id} toy={t!} compact />
              ))}
            </div>
          </>
        )}

        <h2>
          🍃 Calm picks <span className="sub">slow, soft and soothing</span>
        </h2>
        <div className="row-scroll">
          {previewStrip.map((t) => (
            <ToyCard key={t.id} toy={t} compact />
          ))}
        </div>
      </section>

      <footer className="footer">
        Made for idle hands. Everything runs in your browser — nothing is uploaded,
        no account needed.
        <br />
        <button onClick={() => navigate('/diagnostics')} aria-label="Open developer diagnostics">
          diagnostics
        </button>
      </footer>
    </main>
  );
}

/** Gentle interactive hero background: soft orbs drift and lean toward the cursor. */
function HeroBackground() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d')!;
    let w = 0;
    let h = 0;
    let raf = 0;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const mouse = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };
    const reduced = document.documentElement.dataset.reducedMotion === 'true';

    const orbs = Array.from({ length: 14 }, (_, i) => ({
      seed: i * 7.3,
      hue: [18, 165, 255, 330, 40, 200][i % 6],
      r: 30 + (i % 5) * 22,
      depth: 0.3 + (i % 4) * 0.22,
    }));

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      w = rect.width;
      h = rect.height;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouse.tx = (e.clientX - rect.left) / rect.width;
      mouse.ty = (e.clientY - rect.top) / rect.height;
    };
    window.addEventListener('pointermove', onMove, { passive: true });

    const loop = (t: number) => {
      mouse.x += (mouse.tx - mouse.x) * 0.05;
      mouse.y += (mouse.ty - mouse.y) * 0.05;
      ctx.clearRect(0, 0, w, h);
      const dark = document.documentElement.dataset.theme === 'dark';
      for (const o of orbs) {
        const bx = w * (0.5 + 0.42 * Math.sin(t * 0.00012 + o.seed));
        const by = h * (0.5 + 0.38 * Math.cos(t * 0.00009 + o.seed * 1.7));
        const x = bx + (mouse.x - 0.5) * 70 * o.depth;
        const y = by + (mouse.y - 0.5) * 70 * o.depth;
        const g = ctx.createRadialGradient(x, y, 0, x, y, o.r * 2.2);
        g.addColorStop(0, hsl(o.hue, dark ? 45 : 70, dark ? 40 : 80, dark ? 0.22 : 0.4));
        g.addColorStop(1, hsl(o.hue, 60, 70, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, o.r * 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      if (!reduced) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('pointermove', onMove);
    };
  }, []);

  return <canvas className="hero-canvas" ref={ref} aria-hidden />;
}
