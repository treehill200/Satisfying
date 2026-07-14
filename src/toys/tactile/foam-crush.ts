import type { ToyModule } from '../../types';
import { clamp, hsl } from '../../engines/utils';

/** Foam Crushing — press dents into memory foam that slowly rise back. */

const toy: ToyModule = {
  settings: [
    { key: 'recovery', label: 'Recovery speed', type: 'range', min: 5, max: 100, default: 30 },
    { key: 'depth', label: 'Press depth', type: 'range', min: 20, max: 100, default: 65 },
    { key: 'radius', label: 'Press size', type: 'range', min: 20, max: 90, default: 48 },
    { key: 'hue', label: 'Foam tint', type: 'range', min: 0, max: 360, default: 45 },
  ],
  create(env) {
    const COLS = 72;
    const ROWS = 48;
    let heights = new Float32Array(COLS * ROWS); // 0 = full height, 1 = crushed
    let pressing = false;
    let px = 0;
    let py = 0;
    let squishAt = 0;

    const cellW = () => env.width / COLS;
    const cellH = () => env.height / ROWS;

    const press = (x: number, y: number) => {
      const R = Number(env.settings.radius);
      const depth = Number(env.settings.depth) / 100;
      const cw = cellW();
      const ch = cellH();
      const cx = x / cw;
      const cy = y / ch;
      const rc = R / cw;
      let any = false;
      for (let j = Math.max(0, Math.floor(cy - rc)); j < Math.min(ROWS, cy + rc); j++) {
        for (let i = Math.max(0, Math.floor(cx - rc)); i < Math.min(COLS, cx + rc); i++) {
          const d = Math.hypot(i - cx, (j - cy) * (ch / cw));
          if (d < rc) {
            const target = depth * Math.cos((d / rc) * Math.PI * 0.5);
            const idx = j * COLS + i;
            if (heights[idx] < target) {
              heights[idx] = Math.min(1, heights[idx] + (target - heights[idx]) * 0.35);
              any = true;
            }
          }
        }
      }
      if (any) {
        const now = performance.now();
        if (now - squishAt > 160) {
          squishAt = now;
          env.sound.play('squish', { volume: 0.5, pitch: 0.8 });
          env.caption('soft squish');
        }
      }
    };

    env.setCursor('pointer');

    return {
      update(dt) {
        const rec = (Number(env.settings.recovery) / 100) * 0.5;
        for (let i = 0; i < heights.length; i++) {
          if (heights[i] > 0) heights[i] = Math.max(0, heights[i] - rec * dt * (0.3 + heights[i]));
        }
        if (pressing) press(px, py);
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        const hue = Number(env.settings.hue);
        const cw = cellW();
        const ch = cellH();
        ctx.fillStyle = dark ? '#221f28' : '#efe8de';
        ctx.fillRect(0, 0, width, height);
        for (let j = 0; j < ROWS; j++) {
          for (let i = 0; i < COLS; i++) {
            const hgt = heights[j * COLS + i];
            // Lighting: compare with right/bottom neighbor for a bevel effect.
            const hr = i < COLS - 1 ? heights[j * COLS + i + 1] : hgt;
            const hb = j < ROWS - 1 ? heights[(j + 1) * COLS + i] : hgt;
            const slope = (hr - hgt) * 1.6 + (hb - hgt) * 1.2;
            const baseL = dark ? 38 : 78;
            const l = clamp(baseL - hgt * (dark ? 16 : 22) + slope * 60, 8, 95);
            ctx.fillStyle = hsl(hue, dark ? 22 : 38, l);
            ctx.fillRect(i * cw, j * ch, cw + 0.5, ch + 0.5);
          }
        }
      },

      pointerDown(p) {
        pressing = true;
        px = p.x;
        py = p.y;
        press(p.x, p.y);
        env.vibrate(12);
      },
      pointerMove(p) {
        if (p.down) {
          px = p.x;
          py = p.y;
        }
      },
      pointerUp() {
        pressing = false;
      },
      reset() {
        heights = new Float32Array(COLS * ROWS);
      },
      randomize() {
        env.settings.hue = Math.floor(Math.random() * 360);
        for (let i = 0; i < heights.length; i++) heights[i] = Math.random() * 0.6;
      },
    };
  },
};

export default toy;
