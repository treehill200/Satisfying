import type { ToyModule } from '../../types';
import { getPalette, paletteOptions, rand } from '../../engines/utils';

/** Glitter Pool — sweep through liquid glitter that catches the light. */

const toy: ToyModule = {
  settings: [
    { key: 'count', label: 'Glitter amount', type: 'range', min: 800, max: 4000, step: 200, default: 2200 },
    { key: 'palette', label: 'Glitter colors', type: 'select', default: 'candy', options: paletteOptions },
    { key: 'flow', label: 'Liquid thickness', type: 'range', min: 10, max: 90, default: 45 },
  ],
  create(env) {
    let px: Float32Array;
    let py: Float32Array;
    let vx: Float32Array;
    let vy: Float32Array;
    let phase: Float32Array;
    let ci: Uint8Array;
    let n = 0;

    const build = () => {
      n = Math.floor(Number(env.settings.count) * env.quality);
      px = new Float32Array(n);
      py = new Float32Array(n);
      vx = new Float32Array(n);
      vy = new Float32Array(n);
      phase = new Float32Array(n);
      ci = new Uint8Array(n);
      for (let i = 0; i < n; i++) {
        px[i] = rand(env.width);
        py[i] = rand(env.height);
        phase[i] = rand(Math.PI * 2);
        ci[i] = i % 5;
      }
    };
    build();
    env.setCursor('pointer');

    let pointer = { x: -999, y: -999, dx: 0, dy: 0 };

    return {
      update(dt, t) {
        const drag = 1 - (Number(env.settings.flow) / 100) * 0.06;
        for (let i = 0; i < n; i++) {
          const dx = px[i] - pointer.x;
          const dy = py[i] - pointer.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < 120 * 120 && d2 > 1) {
            const d = Math.sqrt(d2);
            const f = (1 - d / 120) * 30;
            // Flow around the pointer: push away + carry along the motion.
            vx[i] += ((dx / d) * f + pointer.dx * f * 0.22) * dt * 12;
            vy[i] += ((dy / d) * f + pointer.dy * f * 0.22) * dt * 12;
          }
          // Slow ambient current
          vx[i] += Math.sin(t * 0.3 + py[i] * 0.01) * 1.4 * dt;
          vx[i] *= drag;
          vy[i] *= drag;
          px[i] += vx[i] * dt;
          py[i] += vy[i] * dt;
          if (px[i] < 0) px[i] += env.width;
          if (px[i] > env.width) px[i] -= env.width;
          if (py[i] < 0) py[i] += env.height;
          if (py[i] > env.height) py[i] -= env.height;
        }
        pointer.dx *= 0.9;
        pointer.dy *= 0.9;
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        const bg = ctx.createLinearGradient(0, 0, 0, height);
        bg.addColorStop(0, dark ? '#171223' : '#251c3a');
        bg.addColorStop(1, dark ? '#0f0c18' : '#14102a');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, width, height);
        const colors = getPalette(env.settings.palette);
        const t = performance.now() * 0.004;
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < n; i++) {
          // Flakes twinkle as they rotate through the light.
          const tw = Math.sin(t + phase[i] + px[i] * 0.02);
          const speed = Math.abs(vx[i]) + Math.abs(vy[i]);
          const bright = Math.max(0, tw) * (0.3 + Math.min(0.7, speed * 0.01));
          if (bright < 0.04) continue;
          ctx.fillStyle = colors[ci[i] % colors.length];
          ctx.globalAlpha = bright;
          const s = tw > 0.93 ? 3.4 : 1.8;
          ctx.fillRect(px[i] - s / 2, py[i] - s / 2, s, s);
        }
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      },

      pointerDown(p) {
        pointer = { x: p.x, y: p.y, dx: 0, dy: 0 };
        env.sound.play('sparkle', { volume: 0.3, pitch: 1.4 });
        env.caption('glitter shimmer');
      },
      pointerMove(p) {
        pointer.x = p.x;
        pointer.y = p.y;
        pointer.dx = p.dx * 6;
        pointer.dy = p.dy * 6;
        if (p.down && Math.random() < 0.05 && Math.hypot(p.dx, p.dy) > 8) {
          env.sound.play('sparkle', { volume: 0.12, pitch: 1.8 });
        }
      },
      pointerUp() {
        pointer.x = -999;
        pointer.y = -999;
      },
      settingChanged(key) {
        if (key === 'count') build();
      },
      resize() { build(); },
      reset() { build(); },
      randomize() {
        const keys = paletteOptions.map((o) => o.value);
        env.settings.palette = keys[Math.floor(Math.random() * keys.length)];
        build();
        for (let i = 0; i < n; i++) {
          vx[i] = rand(-60, 60);
          vy[i] = rand(-60, 60);
        }
      },
    };
  },
};

export default toy;
