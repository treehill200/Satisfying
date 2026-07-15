import type { ToyModule } from '../../types';
import { rand, TAU } from '../../engines/utils';

/** Cloud Sculptor — push, pull and carve soft drifting clouds. */

interface Puff {
  x: number;
  y: number;
  r: number;
  ox: number; // drift offset phase
  vx: number;
  vy: number;
}

const toy: ToyModule = {
  settings: [
    { key: 'puffs', label: 'Cloud fluff', type: 'range', min: 20, max: 80, default: 46 },
    { key: 'time', label: 'Time of day', type: 'select', default: 'day',
      options: [
        { value: 'day', label: '☀️ Midday' },
        { value: 'sunset', label: '🌇 Sunset' },
        { value: 'night', label: '🌙 Night' },
      ] },
    { key: 'drift', label: 'Wind drift', type: 'range', min: 0, max: 40, default: 10 },
  ],
  create(env) {
    let puffs: Puff[] = [];
    let mode: 'push' | null = null;

    const build = () => {
      puffs = [];
      const n = Math.floor(Number(env.settings.puffs) * env.quality);
      // Two cloud clusters
      for (let c = 0; c < 2; c++) {
        const cx = env.width * (0.3 + c * 0.4);
        const cy = env.height * (0.32 + c * 0.16);
        for (let i = 0; i < n / 2; i++) {
          const a = rand(TAU);
          const d = Math.sqrt(Math.random());
          puffs.push({
            x: cx + Math.cos(a) * d * 130,
            y: cy + Math.sin(a) * d * 55,
            r: rand(22, 48),
            ox: rand(TAU),
            vx: 0,
            vy: 0,
          });
        }
      }
    };
    build();
    env.setCursor('grab');

    return {
      update(dt, t) {
        const drift = Number(env.settings.drift);
        for (const p of puffs) {
          p.vx *= 0.94;
          p.vy *= 0.94;
          p.x += p.vx * dt + (drift + Math.sin(t * 0.4 + p.ox) * 4) * dt;
          p.y += p.vy * dt + Math.cos(t * 0.3 + p.ox) * 2.4 * dt;
          if (p.x > env.width + p.r) p.x = -p.r;
          if (p.x < -p.r - 10) p.x = env.width + p.r;
          p.y = Math.max(p.r * 0.4, Math.min(env.height * 0.8, p.y));
        }
        // Gentle cohesion: puffs pull toward local neighbors.
        for (let i = 0; i < puffs.length; i += 3) {
          const a = puffs[i];
          const b = puffs[(i + 7) % puffs.length];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d = Math.hypot(dx, dy);
          if (d > 190 && d < 400) {
            a.vx += (dx / d) * 3 * dt;
            a.vy += (dy / d) * 3 * dt;
          }
        }
      },

      render() {
        const { ctx, width, height } = env;
        const time = String(env.settings.time);
        const bg = ctx.createLinearGradient(0, 0, 0, height);
        if (time === 'day') {
          bg.addColorStop(0, '#7fb8e8');
          bg.addColorStop(1, '#cfe8f5');
        } else if (time === 'sunset') {
          bg.addColorStop(0, '#7a5a9c');
          bg.addColorStop(0.55, '#e88a6a');
          bg.addColorStop(1, '#f2c98a');
        } else {
          bg.addColorStop(0, '#141a30');
          bg.addColorStop(1, '#2a3050');
        }
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, width, height);
        if (time === 'night') {
          ctx.fillStyle = 'rgba(255,255,255,0.8)';
          for (let i = 0; i < 40; i++) {
            ctx.globalAlpha = 0.2 + ((i * 37) % 10) / 14;
            ctx.fillRect((i * 173) % width, (i * 89) % (height * 0.7), 2, 2);
          }
          ctx.globalAlpha = 1;
        }

        // Clouds: soft stacked radial puffs.
        const cloudColor = time === 'day'
          ? [255, 255, 255]
          : time === 'sunset'
            ? [255, 235, 220]
            : [190, 200, 225];
        for (const p of puffs) {
          const g = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, p.r);
          g.addColorStop(0, `rgba(${cloudColor[0]},${cloudColor[1]},${cloudColor[2]},0.5)`);
          g.addColorStop(0.7, `rgba(${cloudColor[0]},${cloudColor[1]},${cloudColor[2]},0.22)`);
          g.addColorStop(1, `rgba(${cloudColor[0]},${cloudColor[1]},${cloudColor[2]},0)`);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, TAU);
          ctx.fill();
        }

        // Ground silhouette
        ctx.fillStyle = time === 'night' ? '#0d1220' : time === 'sunset' ? '#4a3450' : '#7aa86a';
        ctx.beginPath();
        ctx.moveTo(0, height);
        for (let x = 0; x <= width; x += 30) {
          ctx.lineTo(x, height - 40 - Math.sin(x * 0.01) * 20);
        }
        ctx.lineTo(width, height);
        ctx.fill();
      },

      pointerDown(p) {
        mode = 'push';
        env.sound.play('whoosh', { volume: 0.2, pitch: 0.5 });
        env.caption('shaping clouds');
        void p;
      },
      pointerMove(p) {
        if (!p.down || !mode) return;
        for (const puff of puffs) {
          const dx = puff.x - p.x;
          const dy = puff.y - p.y;
          const d = Math.hypot(dx, dy);
          if (d < 150 && d > 0.01) {
            const f = (1 - d / 150) * 34;
            // Drag direction carries puffs; pushing away from the pointer core.
            puff.vx += (dx / d) * f * 0.7 + p.dx * f * 0.24;
            puff.vy += (dy / d) * f * 0.7 + p.dy * f * 0.24;
          }
        }
        if (Math.random() < 0.03) env.sound.play('whoosh', { volume: 0.12, pitch: 0.7 });
      },
      pointerUp() {
        mode = null;
      },
      settingChanged(key) {
        if (key === 'puffs') build();
      },
      resize() { build(); },
      reset() { build(); },
      randomize() {
        const t = ['day', 'sunset', 'night'];
        env.settings.time = t[Math.floor(Math.random() * t.length)];
        build();
      },
    };
  },
};

export default toy;
