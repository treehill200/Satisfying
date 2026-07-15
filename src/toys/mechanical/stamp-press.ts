import type { ToyModule } from '../../types';
import { rand, TAU } from '../../engines/utils';

/** Stamp Press — ink stamps onto paper in tidy repeating patterns. */

interface Print {
  x: number;
  y: number;
  stamp: string;
  color: string;
  rot: number;
  scale: number;
  age: number;
}

const STAMPS = ['★', '♥', '✿', '☾', '✈', '🄰', '❄', '☘'];
const INKS = ['#c0392b', '#2c6fa8', '#3d8a4a', '#8e44ad', '#e67e22', '#2c3e50'];

const toy: ToyModule = {
  settings: [
    { key: 'stamp', label: 'Stamp', type: 'select', default: '0',
      options: STAMPS.map((s, i) => ({ value: String(i), label: s })) },
    { key: 'ink', label: 'Ink pad', type: 'select', default: '0',
      options: ['Red', 'Blue', 'Green', 'Purple', 'Orange', 'Navy'].map((l, i) => ({ value: String(i), label: l })) },
    { key: 'size', label: 'Stamp size', type: 'range', min: 20, max: 70, default: 40 },
    { key: 'snapGrid', label: 'Snap to grid', type: 'toggle', default: false },
  ],
  create(env) {
    let prints: Print[] = [];
    let pressAnim: { x: number; y: number; t: number } | null = null;
    let inkLevel = 1;

    env.setCursor('pointer');

    return {
      update(dt) {
        for (const p of prints) p.age += dt;
        if (pressAnim) {
          pressAnim.t += dt * 6;
          if (pressAnim.t >= 1) pressAnim = null;
        }
        inkLevel = Math.min(1, inkLevel + dt * 0.06);
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        // Desk
        ctx.fillStyle = dark ? '#2c2620' : '#c9a878';
        ctx.fillRect(0, 0, width, height);
        // Paper
        const m = 34;
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.25)';
        ctx.shadowBlur = 16;
        ctx.fillStyle = dark ? '#e8e2d4' : '#fdfaf2';
        ctx.fillRect(m, m, width - m * 2, height - m * 2);
        ctx.restore();

        // Grid hint
        if (env.settings.snapGrid) {
          ctx.strokeStyle = 'rgba(100,120,160,0.14)';
          ctx.lineWidth = 1;
          const g = Number(env.settings.size) * 1.6;
          for (let x = m + g / 2; x < width - m; x += g) {
            for (let y = m + g / 2; y < height - m; y += g) {
              ctx.beginPath();
              ctx.arc(x, y, 2, 0, TAU);
              ctx.stroke();
            }
          }
        }

        // Prints
        ctx.save();
        ctx.beginPath();
        ctx.rect(m, m, width - m * 2, height - m * 2);
        ctx.clip();
        for (const p of prints) {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.font = `${Number(p.scale)}px system-ui, serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = p.color;
          ctx.globalAlpha = Math.min(0.9, 0.4 + p.age * 0.4);
          ctx.fillText(p.stamp, 0, 0);
          ctx.restore();
        }
        ctx.globalAlpha = 1;
        ctx.restore();

        // Press animation (stamp handle coming down)
        if (pressAnim) {
          const t = pressAnim.t;
          const lift = t < 0.5 ? (0.5 - t) * 60 : (t - 0.5) * 80;
          ctx.save();
          ctx.translate(pressAnim.x, pressAnim.y - 40 - lift);
          ctx.fillStyle = dark ? '#8d6a4a' : '#8d6a4a';
          ctx.beginPath();
          ctx.roundRect(-12, -44, 24, 34, 8);
          ctx.fill();
          ctx.fillStyle = dark ? '#4d4458' : '#5c5468';
          ctx.beginPath();
          ctx.roundRect(-26, -14, 52, 22, 6);
          ctx.fill();
          ctx.restore();
        }

        // Ink pad + level
        ctx.fillStyle = '#3a3640';
        ctx.beginPath();
        ctx.roundRect(width - 120, height - 66, 92, 40, 10);
        ctx.fill();
        ctx.fillStyle = INKS[Number(env.settings.ink) % INKS.length];
        ctx.globalAlpha = 0.4 + inkLevel * 0.6;
        ctx.beginPath();
        ctx.roundRect(width - 114, height - 60, 80, 28, 7);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = dark ? '#c8c2b8' : '#5a544c';
        ctx.font = '700 11px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('ink pad', width - 74, height - 72);
      },

      pointerDown(p) {
        const { width, height } = env;
        // Re-ink on the pad
        if (p.x > width - 124 && p.y > height - 70) {
          inkLevel = 1;
          env.sound.play('squish', { volume: 0.5, pitch: 1.4 });
          env.caption('re-inked');
          return;
        }
        const m = 34;
        if (p.x < m || p.x > width - m || p.y < m || p.y > height - m) return;
        let x = p.x;
        let y = p.y;
        if (env.settings.snapGrid) {
          const g = Number(env.settings.size) * 1.6;
          x = m + g / 2 + Math.round((p.x - m - g / 2) / g) * g;
          y = m + g / 2 + Math.round((p.y - m - g / 2) / g) * g;
        }
        prints.push({
          x, y,
          stamp: STAMPS[Number(env.settings.stamp) % STAMPS.length],
          color: INKS[Number(env.settings.ink) % INKS.length],
          rot: env.settings.snapGrid ? 0 : rand(-0.12, 0.12),
          scale: Number(env.settings.size) * (0.5 + inkLevel * 0.5) + 10,
          age: 0,
        });
        if (prints.length > 200) prints.shift();
        inkLevel = Math.max(0.25, inkLevel - 0.12);
        pressAnim = { x, y, t: 0 };
        env.sound.play('thud', { volume: 0.5, pitch: 1.5 });
        env.sound.play('squish', { volume: 0.25, pitch: 1.8 });
        env.caption('stamp!');
        env.vibrate(14);
        if (prints.length === 30) env.complete('A page full of prints! 📮');
      },

      reset() {
        prints = [];
        inkLevel = 1;
      },
      randomize() {
        env.settings.stamp = String(Math.floor(Math.random() * STAMPS.length));
        env.settings.ink = String(Math.floor(Math.random() * INKS.length));
        env.settings.snapGrid = Math.random() < 0.5;
      },
    };
  },
};

export default toy;
