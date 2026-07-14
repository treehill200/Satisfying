import type { ToyModule } from '../../types';
import { getPalette, paletteOptions, seededRandom } from '../../engines/utils';

/** Pixel Mosaic — paint tiles to complete cozy patterns or freestyle. */

const toy: ToyModule = {
  settings: [
    { key: 'grid', label: 'Grid size', type: 'select', default: '16',
      options: [
        { value: '12', label: '12 × 12' },
        { value: '16', label: '16 × 16' },
        { value: '24', label: '24 × 24' },
      ] },
    { key: 'palette', label: 'Palette', type: 'select', default: 'pastel', options: paletteOptions },
    { key: 'color', label: 'Brush color', type: 'range', min: 0, max: 4, default: 0 },
    { key: 'pattern', label: 'Pattern hint', type: 'toggle', default: true },
  ],
  create(env) {
    let N = 16;
    let cells: Int8Array; // -1 empty, else palette index
    let target: Int8Array; // suggested pattern
    let matched = 0;
    let celebrated = false;

    const build = () => {
      N = Number(env.settings.grid);
      cells = new Int8Array(N * N).fill(-1);
      // Generate a symmetric quilt-like target pattern.
      const rnd = seededRandom(Math.floor(Math.random() * 1e9));
      target = new Int8Array(N * N).fill(-1);
      for (let y = 0; y < Math.ceil(N / 2); y++) {
        for (let x = 0; x < Math.ceil(N / 2); x++) {
          const ring = Math.max(Math.abs(x - N / 2 + 0.5), Math.abs(y - N / 2 + 0.5));
          const v = (Math.floor(ring + rnd() * 1.6)) % 5;
          const set = (xx: number, yy: number) => {
            if (xx >= 0 && xx < N && yy >= 0 && yy < N) target[yy * N + xx] = v;
          };
          set(x, y);
          set(N - 1 - x, y);
          set(x, N - 1 - y);
          set(N - 1 - x, N - 1 - y);
        }
      }
      matched = 0;
      celebrated = false;
    };
    build();
    env.setCursor('pointer');

    const layout = () => {
      const size = Math.min(env.width, env.height) * 0.8;
      const cell = size / N;
      return { cell, ox: (env.width - size) / 2, oy: (env.height - size) / 2 };
    };

    const recount = () => {
      matched = 0;
      for (let i = 0; i < N * N; i++) if (cells[i] >= 0 && cells[i] === target[i]) matched++;
      if (matched === N * N && !celebrated) {
        celebrated = true;
        env.complete('Mosaic complete! 🧩');
      }
    };

    return {
      update() { /* static grid */ },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        ctx.fillStyle = dark ? '#211f28' : '#ece7dd';
        ctx.fillRect(0, 0, width, height);
        const { cell, ox, oy } = layout();
        const colors = getPalette(env.settings.palette);
        const showHint = Boolean(env.settings.pattern);

        for (let y = 0; y < N; y++) {
          for (let x = 0; x < N; x++) {
            const i = y * N + x;
            const px = ox + x * cell;
            const py = oy + y * cell;
            if (cells[i] >= 0) {
              ctx.fillStyle = colors[cells[i] % colors.length];
              ctx.fillRect(px, py, cell - 1, cell - 1);
              if (cells[i] === target[i] && showHint) {
                ctx.fillStyle = 'rgba(255,255,255,0.18)';
                ctx.fillRect(px, py, cell - 1, (cell - 1) / 3);
              }
            } else if (showHint && target[i] >= 0) {
              ctx.globalAlpha = 0.18;
              ctx.fillStyle = colors[target[i] % colors.length];
              ctx.fillRect(px, py, cell - 1, cell - 1);
              ctx.globalAlpha = 1;
            } else {
              ctx.fillStyle = dark ? '#2b2933' : '#f6f2ea';
              ctx.fillRect(px, py, cell - 1, cell - 1);
            }
          }
        }

        // Palette selector strip
        const sw = 34;
        colors.slice(0, 5).forEach((c, i) => {
          const sx = width / 2 - (5 * sw) / 2 + i * sw;
          ctx.fillStyle = c;
          ctx.beginPath();
          ctx.roundRect(sx, height - 42, sw - 6, 28, 8);
          ctx.fill();
          if (i === Number(env.settings.color)) {
            ctx.strokeStyle = dark ? '#fff' : '#332f2a';
            ctx.lineWidth = 3;
            ctx.stroke();
          }
        });

        if (showHint) {
          ctx.fillStyle = dark ? '#b8b2aa' : '#7a7268';
          ctx.font = '700 13px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(`${matched} / ${N * N}`, width / 2, oy - 10);
        }
      },

      pointerDown(p) {
        // Palette pick?
        const sw = 34;
        if (p.y > env.height - 46) {
          const idx = Math.floor((p.x - (env.width / 2 - (5 * sw) / 2)) / sw);
          if (idx >= 0 && idx < 5) {
            env.settings.color = idx;
            env.sound.play('click', { volume: 0.4 });
            return;
          }
        }
        this.pointerMove!(p);
      },
      pointerMove(p) {
        if (!p.down) return;
        const { cell, ox, oy } = layout();
        const x = Math.floor((p.x - ox) / cell);
        const y = Math.floor((p.y - oy) / cell);
        if (x < 0 || x >= N || y < 0 || y >= N) return;
        const i = y * N + x;
        const c = Number(env.settings.color);
        if (cells[i] !== c) {
          cells[i] = c;
          env.sound.play('tap', { volume: 0.28, pitch: 1.3 + c * 0.15 });
          if (cells[i] === target[i]) env.caption('tile matches!');
          recount();
        }
      },
      settingChanged(key) {
        if (key === 'grid') build();
      },
      reset() { build(); },
      randomize() {
        const keys = paletteOptions.map((o) => o.value);
        env.settings.palette = keys[Math.floor(Math.random() * keys.length)];
        build();
      },
    };
  },
};

export default toy;
