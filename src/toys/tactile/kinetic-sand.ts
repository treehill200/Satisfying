import type { ToyModule } from '../../types';
import { clamp, pointSegDist, rand, roundRect } from '../../engines/utils';

/** Kinetic Sand Slicer — drag a blade through a block of packed sand grains. */

interface Grain {
  x: number; y: number;
  vx: number; vy: number;
  r: number;
  shade: number;
  settled: boolean;
}

const SAND_COLORS: Record<string, [number, number]> = {
  natural: [36, 78],
  rose: [345, 82],
  mint: [160, 78],
  lavender: [265, 80],
  sky: [205, 80],
};

const toy: ToyModule = {
  settings: [
    { key: 'color', label: 'Sand color', type: 'select', default: 'natural',
      options: Object.keys(SAND_COLORS).map((v) => ({ value: v, label: v[0].toUpperCase() + v.slice(1) })) },
    { key: 'blade', label: 'Blade width', type: 'range', min: 6, max: 40, default: 16 },
    { key: 'crumble', label: 'Crumble amount', type: 'range', min: 0, max: 100, default: 45 },
  ],
  create(env) {
    let grains: Grain[] = [];
    let last: { x: number; y: number } | null = null;
    let sliceGlow: { x1: number; y1: number; x2: number; y2: number; t: number }[] = [];

    const build = () => {
      grains = [];
      const bw = Math.min(env.width * 0.72, 640);
      const bh = Math.min(env.height * 0.5, 340);
      const x0 = (env.width - bw) / 2;
      const y0 = (env.height - bh) / 2 - 20;
      const step = Math.max(7, 11 - env.quality * 4);
      for (let y = y0; y < y0 + bh; y += step) {
        for (let x = x0; x < x0 + bw; x += step) {
          grains.push({
            x: x + rand(-2, 2),
            y: y + rand(-2, 2),
            vx: 0, vy: 0,
            r: step * 0.62,
            shade: rand(-8, 8),
            settled: true,
          });
        }
      }
      sliceGlow = [];
    };
    build();
    env.setCursor('crosshair');

    let sliceSoundAt = 0;

    return {
      update(dt) {
        const floor = env.height - 30;
        for (const g of grains) {
          if (g.settled) continue;
          g.vy += 900 * dt;
          g.vx *= 0.985;
          g.x += g.vx * dt;
          g.y += g.vy * dt;
          if (g.y > floor - g.r) {
            g.y = floor - g.r;
            g.vy *= -0.12;
            g.vx *= 0.7;
            if (Math.abs(g.vy) < 12 && Math.abs(g.vx) < 8) {
              g.settled = true;
              g.vx = g.vy = 0;
            }
          }
          if (g.x < g.r) { g.x = g.r; g.vx = Math.abs(g.vx) * 0.4; }
          if (g.x > env.width - g.r) { g.x = env.width - g.r; g.vx = -Math.abs(g.vx) * 0.4; }
        }
        for (const s of sliceGlow) s.t -= dt;
        sliceGlow = sliceGlow.filter((s) => s.t > 0);
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        ctx.fillStyle = dark ? '#26242c' : '#efe9df';
        ctx.fillRect(0, 0, width, height);
        // Tray
        ctx.fillStyle = dark ? '#312e38' : '#e0d6c6';
        roundRect(ctx, 14, height - 34, width - 28, 24, 12);
        ctx.fill();

        const [hue, light] = SAND_COLORS[String(env.settings.color)] ?? SAND_COLORS.natural;
        for (const g of grains) {
          ctx.fillStyle = `hsl(${hue} 42% ${clamp(light + g.shade - (dark ? 22 : 0), 10, 92)}%)`;
          ctx.beginPath();
          ctx.arc(g.x, g.y, g.r, 0, Math.PI * 2);
          ctx.fill();
        }
        // Fresh slice shimmer
        for (const s of sliceGlow) {
          ctx.strokeStyle = `hsla(${hue}, 60%, ${dark ? 70 : 30}%, ${s.t * 0.8})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(s.x1, s.y1);
          ctx.lineTo(s.x2, s.y2);
          ctx.stroke();
        }
      },

      pointerDown(p) {
        last = { x: p.x, y: p.y };
      },

      pointerMove(p) {
        if (!p.down || !last) return;
        const blade = Number(env.settings.blade);
        const crumble = Number(env.settings.crumble) / 100;
        let moved = 0;
        const nx = -(p.y - last.y);
        const ny = p.x - last.x;
        const nlen = Math.hypot(nx, ny) || 1;
        for (const g of grains) {
          const d = pointSegDist(g.x, g.y, last.x, last.y, p.x, p.y);
          if (d < blade) {
            const side = (g.x - last.x) * (p.y - last.y) - (g.y - last.y) * (p.x - last.x) > 0 ? 1 : -1;
            const push = (blade - d) * 0.55;
            g.x += (nx / nlen) * push * -side;
            g.y += (ny / nlen) * push * -side;
            moved++;
            if (Math.random() < crumble * 0.25) {
              g.settled = false;
              g.vx = rand(-30, 30) + (nx / nlen) * -side * 40;
              g.vy = rand(-20, 10);
            }
          }
        }
        if (moved > 3) {
          sliceGlow.push({ x1: last.x, y1: last.y, x2: p.x, y2: p.y, t: 0.7 });
          const now = performance.now();
          if (now - sliceSoundAt > 90) {
            sliceSoundAt = now;
            env.sound.play('sand', { volume: 0.7 });
            env.caption('sand slicing');
          }
        }
        last = { x: p.x, y: p.y };
      },

      pointerUp() {
        last = null;
      },

      resize() {
        build();
      },

      reset() {
        build();
      },

      randomize() {
        const keys = Object.keys(SAND_COLORS);
        env.settings.color = keys[Math.floor(Math.random() * keys.length)];
        build();
      },
    };
  },
};

export default toy;
