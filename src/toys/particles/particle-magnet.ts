import type { ToyModule } from '../../types';
import { getPalette, paletteOptions, rand, TAU } from '../../engines/utils';

/** Particle Magnet — place attracting and repelling magnets among thousands of particles. */

interface Magnet {
  x: number;
  y: number;
  polarity: 1 | -1;
  strength: number;
}

const toy: ToyModule = {
  settings: [
    { key: 'count', label: 'Particles', type: 'range', min: 500, max: 4000, step: 100, default: 2000 },
    { key: 'strength', label: 'Magnet strength', type: 'range', min: 20, max: 100, default: 60 },
    { key: 'polarity', label: 'Next magnet', type: 'select', default: 'attract',
      options: [
        { value: 'attract', label: '🔴 Attract' },
        { value: 'repel', label: '🔵 Repel' },
      ] },
    { key: 'palette', label: 'Palette', type: 'select', default: 'ocean', options: paletteOptions },
  ],
  create(env) {
    let px: Float32Array;
    let py: Float32Array;
    let vx: Float32Array;
    let vy: Float32Array;
    let ci: Uint8Array;
    let n = 0;
    let magnets: Magnet[] = [];
    let dragMagnet: Magnet | null = null;

    const build = () => {
      n = Math.floor(Number(env.settings.count) * env.quality);
      px = new Float32Array(n);
      py = new Float32Array(n);
      vx = new Float32Array(n);
      vy = new Float32Array(n);
      ci = new Uint8Array(n);
      for (let i = 0; i < n; i++) {
        px[i] = rand(env.width);
        py[i] = rand(env.height);
        ci[i] = i % 5;
      }
      magnets = [];
    };
    build();
    env.setCursor('pointer');

    return {
      update(dt) {
        const S = Number(env.settings.strength) * 3000;
        for (let i = 0; i < n; i++) {
          for (const m of magnets) {
            const dx = m.x - px[i];
            const dy = m.y - py[i];
            const d2 = dx * dx + dy * dy + 900;
            const f = (m.polarity * m.strength * S) / d2;
            const d = Math.sqrt(d2);
            vx[i] += (dx / d) * f * dt;
            vy[i] += (dy / d) * f * dt;
          }
          vx[i] *= 0.965;
          vy[i] *= 0.965;
          px[i] += vx[i] * dt;
          py[i] += vy[i] * dt;
          if (px[i] < 0) { px[i] = 0; vx[i] = Math.abs(vx[i]); }
          if (px[i] > env.width) { px[i] = env.width; vx[i] = -Math.abs(vx[i]); }
          if (py[i] < 0) { py[i] = 0; vy[i] = Math.abs(vy[i]); }
          if (py[i] > env.height) { py[i] = env.height; vy[i] = -Math.abs(vy[i]); }
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        ctx.fillStyle = theme === 'dark' ? 'rgba(16,16,24,0.32)' : 'rgba(22,24,38,0.32)';
        ctx.fillRect(0, 0, width, height);
        const colors = getPalette(env.settings.palette);
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < n; i++) {
          const speed = Math.abs(vx[i]) + Math.abs(vy[i]);
          ctx.fillStyle = colors[ci[i] % colors.length];
          ctx.globalAlpha = Math.min(0.85, 0.25 + speed * 0.003);
          ctx.fillRect(px[i], py[i], 2, 2);
        }
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
        // Magnets
        for (const m of magnets) {
          ctx.fillStyle = m.polarity > 0 ? '#e05c6a' : '#5c8ee0';
          ctx.beginPath();
          ctx.arc(m.x, m.y, 13, 0, TAU);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.8)';
          ctx.lineWidth = 2.5;
          ctx.stroke();
          ctx.fillStyle = '#fff';
          ctx.font = '900 16px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(m.polarity > 0 ? '+' : '−', m.x, m.y + 1);
        }
      },

      pointerDown(p) {
        // Grab existing magnet or place a new one.
        for (const m of magnets) {
          if (Math.hypot(m.x - p.x, m.y - p.y) < 22) {
            dragMagnet = m;
            return;
          }
        }
        if (magnets.length >= 8) magnets.shift();
        const m: Magnet = {
          x: p.x,
          y: p.y,
          polarity: String(env.settings.polarity) === 'attract' ? 1 : -1,
          strength: 1,
        };
        magnets.push(m);
        dragMagnet = m;
        env.sound.play(m.polarity > 0 ? 'ding' : 'boing', { volume: 0.5 });
        env.caption(m.polarity > 0 ? 'attractor placed' : 'repeller placed');
        env.vibrate(12);
      },
      pointerMove(p) {
        if (dragMagnet && p.down) {
          dragMagnet.x = p.x;
          dragMagnet.y = p.y;
        }
      },
      pointerUp() {
        dragMagnet = null;
      },
      wheel(_dy, x, y) {
        // Scroll over a magnet flips its polarity — little discovery moment.
        for (const m of magnets) {
          if (Math.hypot(m.x - x, m.y - y) < 26) {
            m.polarity = (m.polarity * -1) as 1 | -1;
            env.sound.play('click', { volume: 0.5 });
          }
        }
      },
      settingChanged(key) {
        if (key === 'count') build();
      },
      resize() { build(); },
      reset() { build(); },
      randomize() {
        magnets = [];
        for (let i = 0; i < 4; i++) {
          magnets.push({
            x: rand(env.width * 0.2, env.width * 0.8),
            y: rand(env.height * 0.2, env.height * 0.8),
            polarity: Math.random() < 0.5 ? 1 : -1,
            strength: rand(0.6, 1.4),
          });
        }
        const keys = paletteOptions.map((o) => o.value);
        env.settings.palette = keys[Math.floor(Math.random() * keys.length)];
      },
    };
  },
};

export default toy;
