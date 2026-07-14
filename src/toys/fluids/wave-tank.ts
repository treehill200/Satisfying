import type { ToyModule } from '../../types';
import { clamp, rand, TAU } from '../../engines/utils';

/** Wave Tank — a springy 1D water surface with floating toys. */

interface Floater {
  x: number;
  y: number;
  vy: number;
  r: number;
  kind: number;
  rot: number;
}

const toy: ToyModule = {
  settings: [
    { key: 'strength', label: 'Wave power', type: 'range', min: 20, max: 100, default: 60 },
    { key: 'floaters', label: 'Floating toys', type: 'range', min: 0, max: 8, default: 3 },
    { key: 'tension', label: 'Water tension', type: 'range', min: 10, max: 90, default: 45 },
  ],
  create(env) {
    const N = 120;
    let heights = new Float32Array(N);
    let vels = new Float32Array(N);
    let floaters: Floater[] = [];
    let soundAt = 0;

    const waterLevel = () => env.height * 0.55;

    const build = () => {
      heights.fill(0);
      vels.fill(0);
      floaters = [];
      const n = Number(env.settings.floaters);
      for (let i = 0; i < n; i++) {
        floaters.push({
          x: env.width * ((i + 0.7) / (n + 1)),
          y: waterLevel(),
          vy: 0,
          r: rand(16, 26),
          kind: i % 3,
          rot: 0,
        });
      }
    };
    build();
    env.setCursor('pointer');

    const surfaceAt = (x: number) => {
      const i = clamp(Math.floor((x / env.width) * N), 0, N - 1);
      return waterLevel() + heights[i];
    };

    return {
      update(dt) {
        const k = 0.02 + (Number(env.settings.tension) / 100) * 0.08;
        const damp = 0.995;
        // Springs to rest + neighbor propagation.
        for (let i = 0; i < N; i++) {
          vels[i] += -heights[i] * k;
          vels[i] *= damp;
        }
        for (let pass = 0; pass < 3; pass++) {
          for (let i = 0; i < N; i++) {
            const l = i > 0 ? heights[i - 1] : heights[i];
            const r = i < N - 1 ? heights[i + 1] : heights[i];
            vels[i] += (l + r - 2 * heights[i]) * 0.12;
          }
        }
        for (let i = 0; i < N; i++) heights[i] += vels[i];

        // Floaters bob on the surface.
        for (const f of floaters) {
          const sy = surfaceAt(f.x);
          const depth = f.y - sy;
          f.vy += (-depth * 14 - f.vy * 3) * dt * 6;
          f.y += f.vy * dt * 60;
          const i = clamp(Math.floor((f.x / env.width) * N), 1, N - 2);
          f.rot = (heights[i + 1] - heights[i - 1]) * 0.04;
          // Drift with the slope
          f.x += (heights[i - 1] - heights[i + 1]) * dt * 3;
          f.x = clamp(f.x, 20, env.width - 20);
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        ctx.fillStyle = dark ? '#1f2230' : '#eaf2f6';
        ctx.fillRect(0, 0, width, height);
        const wl = waterLevel();

        // Water body
        ctx.beginPath();
        ctx.moveTo(0, height);
        ctx.lineTo(0, wl + heights[0]);
        for (let i = 1; i < N; i++) {
          ctx.lineTo((i / (N - 1)) * width, wl + heights[i]);
        }
        ctx.lineTo(width, height);
        ctx.closePath();
        const g = ctx.createLinearGradient(0, wl - 40, 0, height);
        g.addColorStop(0, dark ? '#3d6a96' : '#67aede');
        g.addColorStop(1, dark ? '#1c3a5c' : '#3577ab');
        ctx.fillStyle = g;
        ctx.fill();
        // Surface highlight
        ctx.strokeStyle = 'rgba(255,255,255,0.55)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, wl + heights[0]);
        for (let i = 1; i < N; i++) {
          ctx.lineTo((i / (N - 1)) * width, wl + heights[i]);
        }
        ctx.stroke();

        // Floaters
        for (const f of floaters) {
          ctx.save();
          ctx.translate(f.x, f.y - f.r * 0.4);
          ctx.rotate(f.rot);
          if (f.kind === 0) {
            // Rubber duck
            ctx.fillStyle = '#f7c948';
            ctx.beginPath();
            ctx.ellipse(0, 0, f.r, f.r * 0.75, 0, 0, TAU);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(f.r * 0.55, -f.r * 0.7, f.r * 0.5, 0, TAU);
            ctx.fill();
            ctx.fillStyle = '#e88a2c';
            ctx.beginPath();
            ctx.ellipse(f.r * 1.05, -f.r * 0.65, f.r * 0.22, f.r * 0.13, 0, 0, TAU);
            ctx.fill();
            ctx.fillStyle = '#333';
            ctx.beginPath();
            ctx.arc(f.r * 0.68, -f.r * 0.8, 2.2, 0, TAU);
            ctx.fill();
          } else if (f.kind === 1) {
            // Beach ball
            ctx.fillStyle = '#f2f2f2';
            ctx.beginPath();
            ctx.arc(0, 0, f.r, 0, TAU);
            ctx.fill();
            for (let s = 0; s < 3; s++) {
              ctx.fillStyle = ['#e05c5c', '#4a90d9', '#f2b544'][s];
              ctx.beginPath();
              ctx.moveTo(0, 0);
              ctx.arc(0, 0, f.r, (s * TAU) / 3, (s * TAU) / 3 + TAU / 6);
              ctx.closePath();
              ctx.fill();
            }
          } else {
            // Little boat
            ctx.fillStyle = '#b06a3c';
            ctx.beginPath();
            ctx.moveTo(-f.r, -2);
            ctx.lineTo(f.r, -2);
            ctx.lineTo(f.r * 0.6, f.r * 0.7);
            ctx.lineTo(-f.r * 0.6, f.r * 0.7);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#eee';
            ctx.beginPath();
            ctx.moveTo(0, -2);
            ctx.lineTo(0, -f.r * 1.4);
            ctx.lineTo(f.r * 0.8, -4);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
        }
      },

      pointerDown(p) {
        this.pointerMove!({ ...p, dx: 0, dy: 6 });
        env.sound.play('splash', { volume: 0.5 });
        env.caption('splash');
      },

      pointerMove(p) {
        if (!p.down && Math.abs(p.dy) < 1) return;
        const i = clamp(Math.floor((p.x / env.width) * N), 1, N - 2);
        const power = Number(env.settings.strength) / 100;
        const wl = waterLevel();
        if (Math.abs(p.y - (wl + heights[i])) < 90) {
          const impulse = clamp(p.dy, -30, 30) * power * 0.6;
          vels[i] += impulse;
          vels[i - 1] += impulse * 0.6;
          vels[i + 1] += impulse * 0.6;
          const now = performance.now();
          if (p.down && now - soundAt > 250 && Math.abs(impulse) > 3) {
            soundAt = now;
            env.sound.play('splash', { volume: 0.35, pitch: 1.1 });
            env.caption('waves');
          }
        }
      },

      resize() { build(); },
      settingChanged(key) {
        if (key === 'floaters') build();
      },
      reset() { build(); },
      randomize() {
        env.settings.floaters = Math.floor(rand(1, 9));
        build();
        for (let i = 0; i < 5; i++) vels[Math.floor(Math.random() * N)] += rand(-25, 25);
      },
    };
  },
};

export default toy;
