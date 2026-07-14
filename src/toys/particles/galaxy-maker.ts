import type { ToyModule } from '../../types';
import { rand, TAU } from '../../engines/utils';

/** Galaxy Maker — fling stars into orbit around a glowing core. */

const toy: ToyModule = {
  settings: [
    { key: 'coreMass', label: 'Core gravity', type: 'range', min: 20, max: 100, default: 55 },
    { key: 'starSize', label: 'Star brightness', type: 'range', min: 1, max: 4, step: 0.5, default: 2 },
    { key: 'trails', label: 'Star trails', type: 'range', min: 10, max: 95, default: 80 },
  ],
  create(env) {
    const maxStars = Math.floor(3000 * env.quality);
    let sx = new Float32Array(maxStars);
    let sy = new Float32Array(maxStars);
    let svx = new Float32Array(maxStars);
    let svy = new Float32Array(maxStars);
    let hue = new Float32Array(maxStars);
    let count = 0;
    let fling: { x: number; y: number } | null = null;
    let flingNow = { x: 0, y: 0 };
    let cleared = true;

    const addStar = (x: number, y: number, vx0: number, vy0: number) => {
      const i = count % maxStars;
      sx[i] = x;
      sy[i] = y;
      svx[i] = vx0;
      svy[i] = vy0;
      hue[i] = rand(190, 320);
      count++;
    };

    const seedDisk = () => {
      const cx = env.width / 2;
      const cy = env.height / 2;
      const G = Number(env.settings.coreMass) * 42000;
      for (let k = 0; k < 400 * env.quality; k++) {
        const a = rand(TAU);
        const r = rand(50, Math.min(env.width, env.height) * 0.4);
        const v = Math.sqrt(G / r);
        addStar(
          cx + Math.cos(a) * r,
          cy + Math.sin(a) * r,
          -Math.sin(a) * v,
          Math.cos(a) * v
        );
      }
      cleared = false;
    };

    env.setCursor('crosshair');

    return {
      update(dt) {
        const cx = env.width / 2;
        const cy = env.height / 2;
        const G = Number(env.settings.coreMass) * 42000;
        const N = Math.min(count, maxStars);
        for (let i = 0; i < N; i++) {
          const dx = cx - sx[i];
          const dy = cy - sy[i];
          const d2 = dx * dx + dy * dy + 600;
          const d = Math.sqrt(d2);
          const f = G / d2;
          svx[i] += (dx / d) * f * dt;
          svy[i] += (dy / d) * f * dt;
          sx[i] += svx[i] * dt;
          sy[i] += svy[i] * dt;
          // Swallowed by the core → respawn on the rim.
          if (d < 26) {
            const a = rand(TAU);
            const r = Math.min(env.width, env.height) * 0.42;
            const v = Math.sqrt(G / r) * rand(0.8, 1);
            sx[i] = cx + Math.cos(a) * r;
            sy[i] = cy + Math.sin(a) * r;
            svx[i] = -Math.sin(a) * v;
            svy[i] = Math.cos(a) * v;
          }
        }
      },

      render() {
        const { ctx, width, height } = env;
        const fade = 1 - Number(env.settings.trails) / 100;
        ctx.fillStyle = `rgba(8,8,18,${0.03 + fade * 0.35})`;
        ctx.fillRect(0, 0, width, height);
        const cx = width / 2;
        const cy = height / 2;
        // Core glow
        const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, 60);
        g.addColorStop(0, 'rgba(255,240,210,0.9)');
        g.addColorStop(0.3, 'rgba(255,200,140,0.35)');
        g.addColorStop(1, 'rgba(255,180,120,0)');
        ctx.fillStyle = g;
        ctx.fillRect(cx - 60, cy - 60, 120, 120);

        ctx.globalCompositeOperation = 'lighter';
        const size = Number(env.settings.starSize);
        const N = Math.min(count, maxStars);
        for (let i = 0; i < N; i++) {
          ctx.fillStyle = `hsla(${hue[i]}, 80%, 78%, 0.85)`;
          ctx.fillRect(sx[i], sy[i], size, size);
        }
        ctx.globalCompositeOperation = 'source-over';

        // Fling preview
        if (fling) {
          ctx.strokeStyle = 'rgba(255,255,255,0.5)';
          ctx.setLineDash([5, 5]);
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(fling.x, fling.y);
          ctx.lineTo(flingNow.x, flingNow.y);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        if (count === 0 && cleared) {
          ctx.fillStyle = 'rgba(255,255,255,0.55)';
          ctx.font = '700 15px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('drag to fling stars into orbit ✨', cx, cy - 80);
        }
      },

      pointerDown(p) {
        fling = { x: p.x, y: p.y };
        flingNow = { x: p.x, y: p.y };
      },
      pointerMove(p) {
        flingNow = { x: p.x, y: p.y };
        if (p.down && fling) {
          // Sprinkle stars along the drag with the drag velocity.
          for (let k = 0; k < 4; k++) {
            addStar(
              p.x + rand(-8, 8),
              p.y + rand(-8, 8),
              p.dx * 14 + rand(-14, 14),
              p.dy * 14 + rand(-14, 14)
            );
          }
          if (Math.random() < 0.06) {
            env.sound.play('sparkle', { volume: 0.2 });
            env.caption('stardust');
          }
        }
      },
      pointerUp() {
        fling = null;
        if (count > 800) env.complete('A galaxy is born! 🌌');
      },
      settingChanged() { /* live */ },
      reset() {
        count = 0;
        cleared = true;
        const { ctx, width, height } = env;
        ctx.fillStyle = '#08080f';
        ctx.fillRect(0, 0, width, height);
      },
      randomize() {
        count = 0;
        seedDisk();
        env.sound.play('whoosh', { volume: 0.4 });
      },
    };
  },
};

export default toy;
