import type { ToyModule } from '../../types';
import { ParticlePool } from '../../engines/particles';
import { makeNoise2D, rand } from '../../engines/utils';

/** Rust Removal — sand rusty metal down to a mirror shine, layer by layer. */

const toy: ToyModule = {
  settings: [
    { key: 'grit', label: 'Sander size', type: 'range', min: 20, max: 70, default: 42 },
    { key: 'layers', label: 'Rust depth', type: 'range', min: 2, max: 5, default: 3 },
  ],
  create(env) {
    const noise = makeNoise2D(42);
    const scale = 10;
    let W = 0;
    let H = 0;
    let rust: Float32Array; // remaining rust "depth" per cell
    let maxDepth = 3;
    const sparks = new ParticlePool(160);
    let progress = 0;
    let celebrated = false;
    let soundAt = 0;
    let shineT = 0;

    const build = () => {
      W = Math.ceil(env.width / scale);
      H = Math.ceil(env.height / scale);
      maxDepth = Number(env.settings.layers);
      rust = new Float32Array(W * H);
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const n = noise(x * 0.12, y * 0.12) * 0.5 + 0.5;
          rust[y * W + x] = Math.max(0.4, n) * maxDepth;
        }
      }
      progress = 0;
      celebrated = false;
      sparks.clear();
    };
    build();
    env.setCursor('pointer');

    return {
      update(dt, t) {
        sparks.update(dt, 400, 1);
        shineT = t;
      },

      render() {
        const { ctx, width, height } = env;
        // Polished metal base with a moving sheen.
        const g = ctx.createLinearGradient(0, 0, width, height);
        const shift = (Math.sin(shineT * 0.4) + 1) / 2;
        g.addColorStop(0, '#9aa4b2');
        g.addColorStop(Math.max(0.01, Math.min(0.99, shift)), '#e8f0f8');
        g.addColorStop(1, '#7d8795');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, width, height);

        // Rust cells (deeper = darker, crustier).
        for (let y = 0; y < H; y++) {
          for (let x = 0; x < W; x++) {
            const d = rust[y * W + x];
            if (d <= 0.02) continue;
            const f = Math.min(1, d / maxDepth);
            const r = 150 - f * 60 + ((x * 13 + y * 7) % 10);
            const gr = 90 - f * 40;
            const b = 50 - f * 25;
            ctx.fillStyle = `rgba(${r | 0},${gr | 0},${b | 0},${Math.min(1, d * 1.6)})`;
            ctx.fillRect(x * scale, y * scale, scale + 0.5, scale + 0.5);
          }
        }
        sparks.draw(ctx, true);

        // Progress
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.beginPath();
        ctx.roundRect(14, 12, 150, 22, 11);
        ctx.fill();
        ctx.fillStyle = '#8fd9e8';
        ctx.beginPath();
        ctx.roundRect(17, 15, 144 * progress, 16, 8);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = '700 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${Math.round(progress * 100)}% shiny`, 89, 27);
      },

      pointerDown(p) {
        this.pointerMove!(p);
      },

      pointerMove(p) {
        if (!p.down) return;
        const R = Number(env.settings.grit) / scale;
        const cx = p.x / scale;
        const cy = p.y / scale;
        let removed = 0;
        for (let y = Math.max(0, Math.floor(cy - R)); y < Math.min(H, cy + R); y++) {
          for (let x = Math.max(0, Math.floor(cx - R)); x < Math.min(W, cx + R); x++) {
            const d = Math.hypot(x - cx, y - cy);
            if (d < R) {
              const i = y * W + x;
              if (rust[i] > 0) {
                const amt = (1 - d / R) * 0.09;
                rust[i] = Math.max(0, rust[i] - amt);
                removed += amt;
              }
            }
          }
        }
        if (removed > 0.05) {
          const now = performance.now();
          if (now - soundAt > 180) {
            soundAt = now;
            env.sound.play('scrape', { volume: 0.45, pitch: 1.1 });
            env.caption('sanding');
          }
          if (Math.random() < 0.5) {
            sparks.spawn({
              x: p.x + rand(-16, 16),
              y: p.y + rand(-16, 16),
              vx: rand(-60, 60),
              vy: rand(-90, -20),
              maxLife: rand(0.2, 0.5),
              size: rand(1, 2.5),
              color: '#ffd9a0',
            });
          }
          // Update progress cheaply.
          let sum = 0;
          for (let i = 0; i < rust.length; i += 4) sum += rust[i];
          const full = (rust.length / 4) * maxDepth * 0.8;
          progress = Math.min(1, Math.max(0, 1 - sum / full));
          if (progress > 0.985 && !celebrated) {
            celebrated = true;
            env.complete('Mirror finish! ✨');
          }
        }
      },

      resize() { build(); },
      settingChanged(key) {
        if (key === 'layers') build();
      },
      reset() { build(); },
      randomize() {
        env.settings.layers = Math.floor(rand(2, 6));
        build();
      },
    };
  },
};

export default toy;
