import type { ToyModule } from '../../types';
import { rand, TAU } from '../../engines/utils';

/** Snow Globe — shake it up and watch the flakes settle over a tiny scene. */

const toy: ToyModule = {
  settings: [
    { key: 'snow', label: 'Snow amount', type: 'range', min: 80, max: 400, step: 20, default: 220 },
    { key: 'scene', label: 'Scene', type: 'select', default: 'cabin',
      options: [
        { value: 'cabin', label: 'Cozy cabin' },
        { value: 'trees', label: 'Pine forest' },
        { value: 'castle', label: 'Tiny castle' },
      ] },
    { key: 'sparkleSnow', label: 'Glitter snow', type: 'toggle', default: false },
  ],
  create(env) {
    let fx: Float32Array;
    let fy: Float32Array;
    let fvx: Float32Array;
    let fvy: Float32Array;
    let fs: Float32Array;
    let n = 0;
    let stir = { x: 0, y: 0, dx: 0, dy: 0, active: false };
    let shakeEnergy = 0;

    const globe = () => {
      const r = Math.min(env.width, env.height) * 0.36;
      return { cx: env.width / 2, cy: env.height / 2 - 14, r };
    };

    const build = () => {
      n = Math.floor(Number(env.settings.snow) * env.quality);
      fx = new Float32Array(n);
      fy = new Float32Array(n);
      fvx = new Float32Array(n);
      fvy = new Float32Array(n);
      fs = new Float32Array(n);
      const g = globe();
      for (let i = 0; i < n; i++) {
        const a = rand(TAU);
        const rr = Math.sqrt(Math.random()) * g.r * 0.92;
        fx[i] = g.cx + Math.cos(a) * rr;
        fy[i] = g.cy + Math.sin(a) * rr;
        fs[i] = rand(1.2, 3);
      }
    };
    build();
    env.setCursor('grab');

    return {
      update(dt) {
        const g = globe();
        shakeEnergy = Math.max(0, shakeEnergy - dt * 0.6);
        for (let i = 0; i < n; i++) {
          // Gentle gravity + drift
          fvy[i] += (14 + fs[i] * 6) * dt;
          fvx[i] += Math.sin(performance.now() * 0.001 + i) * 3 * dt;
          if (stir.active) {
            const dx = fx[i] - stir.x;
            const dy = fy[i] - stir.y;
            const d = Math.hypot(dx, dy);
            if (d < 130) {
              const f = (1 - d / 130) * 22;
              fvx[i] += stir.dx * f * dt;
              fvy[i] += stir.dy * f * dt;
            }
          }
          fvx[i] *= 0.985;
          fvy[i] *= 0.97;
          fx[i] += fvx[i] * dt;
          fy[i] += fvy[i] * dt;
          // Keep inside globe
          const dx = fx[i] - g.cx;
          const dy = fy[i] - g.cy;
          const d = Math.hypot(dx, dy);
          if (d > g.r - 4) {
            const nx = dx / d;
            const ny = dy / d;
            fx[i] = g.cx + nx * (g.r - 4);
            fy[i] = g.cy + ny * (g.r - 4);
            const dot = fvx[i] * nx + fvy[i] * ny;
            fvx[i] -= 1.6 * dot * nx;
            fvy[i] -= 1.6 * dot * ny;
            fvx[i] *= 0.4;
            fvy[i] *= 0.4;
          }
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        const bg = ctx.createLinearGradient(0, 0, 0, height);
        bg.addColorStop(0, dark ? '#1c1e2e' : '#dfe8f2');
        bg.addColorStop(1, dark ? '#2b2438' : '#f2e6dc');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, width, height);
        const g = globe();

        // Base
        ctx.fillStyle = dark ? '#54432e' : '#8d6a44';
        ctx.beginPath();
        ctx.moveTo(g.cx - g.r * 0.55, g.cy + g.r * 0.86);
        ctx.lineTo(g.cx + g.r * 0.55, g.cy + g.r * 0.86);
        ctx.lineTo(g.cx + g.r * 0.7, height - 14);
        ctx.lineTo(g.cx - g.r * 0.7, height - 14);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fillRect(g.cx - g.r * 0.6, g.cy + g.r * 0.92, g.r * 1.2, 8);

        // Globe glass backdrop
        ctx.save();
        ctx.beginPath();
        ctx.arc(g.cx, g.cy, g.r, 0, TAU);
        ctx.clip();
        const inner = ctx.createLinearGradient(0, g.cy - g.r, 0, g.cy + g.r);
        inner.addColorStop(0, dark ? '#28304d' : '#b8d4ee');
        inner.addColorStop(1, dark ? '#1a2038' : '#8fb8dd');
        ctx.fillStyle = inner;
        ctx.fillRect(g.cx - g.r, g.cy - g.r, g.r * 2, g.r * 2);
        // Snow floor
        ctx.fillStyle = '#eef4f8';
        ctx.beginPath();
        ctx.ellipse(g.cx, g.cy + g.r * 0.72, g.r * 0.85, g.r * 0.3, 0, 0, TAU);
        ctx.fill();

        // Scene
        const scene = String(env.settings.scene);
        const baseY = g.cy + g.r * 0.55;
        if (scene === 'cabin') {
          ctx.fillStyle = '#8d5c38';
          ctx.fillRect(g.cx - 40, baseY - 52, 80, 52);
          ctx.fillStyle = '#5c3a22';
          ctx.beginPath();
          ctx.moveTo(g.cx - 52, baseY - 50);
          ctx.lineTo(g.cx, baseY - 92);
          ctx.lineTo(g.cx + 52, baseY - 50);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#ffd98a';
          ctx.fillRect(g.cx - 14, baseY - 36, 20, 20);
          ctx.fillStyle = '#eef4f8';
          ctx.fillRect(g.cx - 54, baseY - 54, 108, 6);
        } else if (scene === 'trees') {
          for (const [ox, s] of [[-56, 0.7], [0, 1], [52, 0.8]] as const) {
            ctx.fillStyle = '#2e6a4a';
            for (let l = 0; l < 3; l++) {
              const w = (46 - l * 10) * s;
              const y = baseY - (18 + l * 26) * s;
              ctx.beginPath();
              ctx.moveTo(g.cx + ox - w, y);
              ctx.lineTo(g.cx + ox, y - 34 * s);
              ctx.lineTo(g.cx + ox + w, y);
              ctx.closePath();
              ctx.fill();
            }
            ctx.fillStyle = '#6a4a2e';
            ctx.fillRect(g.cx + ox - 5 * s, baseY - 16 * s, 10 * s, 16 * s);
          }
        } else {
          ctx.fillStyle = '#9aa8c0';
          ctx.fillRect(g.cx - 46, baseY - 60, 92, 60);
          for (const ox of [-46, 46]) {
            ctx.fillRect(g.cx + ox - 12, baseY - 84, 24, 84);
            ctx.beginPath();
            ctx.moveTo(g.cx + ox - 16, baseY - 82);
            ctx.lineTo(g.cx + ox, baseY - 108);
            ctx.lineTo(g.cx + ox + 16, baseY - 82);
            ctx.fill();
          }
          ctx.fillStyle = '#5c6880';
          ctx.fillRect(g.cx - 12, baseY - 34, 24, 34);
        }

        // Snow
        const glitter = Boolean(env.settings.sparkleSnow);
        for (let i = 0; i < n; i++) {
          if (glitter && i % 5 === 0) {
            ctx.fillStyle = `hsl(${(i * 47) % 360} 80% 80%)`;
          } else {
            ctx.fillStyle = 'rgba(255,255,255,0.92)';
          }
          ctx.fillRect(fx[i], fy[i], fs[i], fs[i]);
        }
        ctx.restore();

        // Glass shine
        ctx.strokeStyle = dark ? 'rgba(220,235,255,0.4)' : 'rgba(255,255,255,0.9)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(g.cx, g.cy, g.r, 0, TAU);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(g.cx, g.cy, g.r - 12, -2.2, -1.4);
        ctx.stroke();
      },

      pointerDown(p) {
        stir = { x: p.x, y: p.y, dx: 0, dy: 0, active: true };
        env.setCursor('grabbing');
      },
      pointerMove(p) {
        if (!p.down) return;
        stir.x = p.x;
        stir.y = p.y;
        stir.dx = p.dx * 16;
        stir.dy = p.dy * 16;
        const speed = Math.hypot(p.dx, p.dy);
        if (speed > 14) {
          shakeEnergy = Math.min(1, shakeEnergy + speed * 0.006);
          if (Math.random() < 0.14) {
            env.sound.play('swoosh', { volume: 0.25, pitch: 1.4 });
            env.caption('snow swirling');
          }
        }
      },
      pointerUp() {
        stir.active = false;
        env.setCursor('grab');
      },
      settingChanged(key) {
        if (key === 'snow') build();
      },
      resize() { build(); },
      reset() { build(); },
      randomize() {
        const s = ['cabin', 'trees', 'castle'];
        env.settings.scene = s[Math.floor(Math.random() * s.length)];
        build();
        // Give it a good shake
        for (let i = 0; i < n; i++) {
          fvx[i] = rand(-140, 140);
          fvy[i] = rand(-140, 140);
        }
      },
    };
  },
};

export default toy;
