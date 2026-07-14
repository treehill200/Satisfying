import type { ToyModule } from '../../types';
import { rand, TAU } from '../../engines/utils';

/** Oil and Water — tilt and stir a container of liquids that refuse to mix. */

interface Bubble {
  x: number; y: number;
  vx: number; vy: number;
  r: number;
}

const toy: ToyModule = {
  settings: [
    { key: 'tilt', label: 'Container tilt', type: 'range', min: -45, max: 45, default: 0 },
    { key: 'bubbles', label: 'Oil amount', type: 'range', min: 5, max: 30, default: 14 },
    { key: 'style', label: 'Colors', type: 'select', default: 'classic',
      options: [
        { value: 'classic', label: 'Olive & sea' },
        { value: 'sunset', label: 'Amber & plum' },
        { value: 'neon', label: 'Citrus & ink' },
      ] },
  ],
  create(env) {
    let bubbles: Bubble[] = [];
    let stir = { x: 0, y: 0, dx: 0, dy: 0, active: false };

    const STYLES: Record<string, { oil: string; oilHi: string; water1: string; water2: string }> = {
      classic: { oil: '#d9c25e', oilHi: '#f2e39a', water1: '#3d7fa6', water2: '#255a7c' },
      sunset: { oil: '#e8a04c', oilHi: '#ffd9a0', water1: '#6b4a8c', water2: '#443060' },
      neon: { oil: '#c8e04a', oilHi: '#eeffb0', water1: '#28306b', water2: '#161c45' },
    };

    const build = () => {
      bubbles = [];
      const n = Number(env.settings.bubbles);
      for (let i = 0; i < n; i++) {
        bubbles.push({
          x: rand(env.width * 0.15, env.width * 0.85),
          y: rand(env.height * 0.15, env.height * 0.7),
          vx: 0,
          vy: 0,
          r: rand(14, 42),
        });
      }
    };
    build();
    env.setCursor('pointer');

    // Water line height responds to tilt (drawn as a rotated surface).
    return {
      update(dt) {
        const tilt = (Number(env.settings.tilt) / 180) * Math.PI;
        const gx = Math.sin(tilt) * 500;
        const gy = Math.cos(tilt) * 500;
        // Oil is buoyant: it accelerates opposite to gravity toward the surface.
        for (const b of bubbles) {
          b.vx += -gx * dt * 0.6;
          b.vy += -gy * dt * 0.6;
          if (stir.active) {
            const d = Math.hypot(b.x - stir.x, b.y - stir.y);
            if (d < 140) {
              const f = 1 - d / 140;
              b.vx += stir.dx * f * 30 * dt;
              b.vy += stir.dy * f * 30 * dt;
            }
          }
          b.vx *= 0.96;
          b.vy *= 0.96;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          const m = 20;
          if (b.x < m + b.r) { b.x = m + b.r; b.vx = Math.abs(b.vx) * 0.4; }
          if (b.x > env.width - m - b.r) { b.x = env.width - m - b.r; b.vx = -Math.abs(b.vx) * 0.4; }
          if (b.y < m + b.r) { b.y = m + b.r; b.vy = Math.abs(b.vy) * 0.4; }
          if (b.y > env.height - m - b.r) { b.y = env.height - m - b.r; b.vy = -Math.abs(b.vy) * 0.4; }
        }
        // Soft repulsion + merging
        for (let i = 0; i < bubbles.length; i++) {
          for (let j = i + 1; j < bubbles.length; j++) {
            const a = bubbles[i];
            const b = bubbles[j];
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const d = Math.hypot(dx, dy) || 0.001;
            const min = (a.r + b.r) * 0.9;
            if (d < min) {
              const rel = Math.hypot(a.vx - b.vx, a.vy - b.vy);
              if (rel < 22 && bubbles.length > 4 && Math.random() < 0.02) {
                a.r = Math.min(60, Math.sqrt(a.r * a.r + b.r * b.r));
                bubbles.splice(j, 1);
                env.sound.play('bubble', { volume: 0.4 });
                env.caption('bubbles merge');
                j--;
                continue;
              }
              const push = (min - d) * 0.5;
              a.x -= (dx / d) * push;
              a.y -= (dy / d) * push;
              b.x += (dx / d) * push;
              b.y += (dy / d) * push;
            }
          }
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        const S = STYLES[String(env.settings.style)] ?? STYLES.classic;
        ctx.fillStyle = dark ? '#211f26' : '#ece6dd';
        ctx.fillRect(0, 0, width, height);

        // Container
        const m = 20;
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(m, m, width - m * 2, height - m * 2, 24);
        ctx.clip();
        const g = ctx.createLinearGradient(0, 0, 0, height);
        g.addColorStop(0, S.water1);
        g.addColorStop(1, S.water2);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, width, height);

        // Oil bubbles
        for (const b of bubbles) {
          const og = ctx.createRadialGradient(b.x - b.r * 0.3, b.y - b.r * 0.35, b.r * 0.1, b.x, b.y, b.r);
          og.addColorStop(0, S.oilHi);
          og.addColorStop(1, S.oil);
          ctx.fillStyle = og;
          ctx.globalAlpha = 0.92;
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.r, 0, TAU);
          ctx.fill();
          ctx.globalAlpha = 1;
          ctx.fillStyle = 'rgba(255,255,255,0.35)';
          ctx.beginPath();
          ctx.ellipse(b.x - b.r * 0.3, b.y - b.r * 0.4, b.r * 0.22, b.r * 0.12, -0.6, 0, TAU);
          ctx.fill();
        }
        ctx.restore();
        // Glass border
        ctx.strokeStyle = dark ? 'rgba(255,255,255,0.22)' : 'rgba(60,60,80,0.3)';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.roundRect(m, m, width - m * 2, height - m * 2, 24);
        ctx.stroke();
      },

      pointerDown(p) {
        stir = { x: p.x, y: p.y, dx: 0, dy: 0, active: true };
        // Tap directly on a bubble → split it.
        for (const b of bubbles) {
          if (Math.hypot(b.x - p.x, b.y - p.y) < b.r && b.r > 18 && bubbles.length < 40) {
            const nr = b.r / Math.SQRT2;
            b.r = nr;
            bubbles.push({ x: b.x + nr, y: b.y, vx: 60, vy: rand(-30, 30), r: nr });
            b.vx = -60;
            env.sound.play('pop', { volume: 0.5, pitch: 0.8 });
            env.caption('bubble splits');
            break;
          }
        }
      },
      pointerMove(p) {
        if (p.down) {
          stir.x = p.x;
          stir.y = p.y;
          stir.dx = p.dx;
          stir.dy = p.dy;
          if (Math.random() < 0.04) env.sound.play('splash', { volume: 0.2 });
        }
      },
      pointerUp() {
        stir.active = false;
      },
      settingChanged(key) {
        if (key === 'bubbles') build();
      },
      resize() { build(); },
      reset() {
        env.settings.tilt = 0;
        build();
      },
      randomize() {
        const keys = ['classic', 'sunset', 'neon'];
        env.settings.style = keys[Math.floor(Math.random() * keys.length)];
        env.settings.tilt = Math.round(rand(-40, 40));
        build();
      },
    };
  },
};

export default toy;
