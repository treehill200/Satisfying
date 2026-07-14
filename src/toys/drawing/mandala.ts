import type { ToyModule } from '../../types';
import { getPalette, paletteOptions, TAU } from '../../engines/utils';

/** Mandala Builder — stamps repeat in rings around the center. */

const STAMPS = ['petal', 'dot', 'leaf', 'diamond', 'moon'];

const toy: ToyModule = {
  settings: [
    { key: 'repeats', label: 'Ring repeats', type: 'range', min: 4, max: 24, default: 12 },
    { key: 'stamp', label: 'Stamp', type: 'select', default: 'petal',
      options: STAMPS.map((s) => ({ value: s, label: s[0].toUpperCase() + s.slice(1) })) },
    { key: 'size', label: 'Stamp size', type: 'range', min: 8, max: 40, default: 20 },
    { key: 'palette', label: 'Palette', type: 'select', default: 'sunset', options: paletteOptions },
  ],
  create(env) {
    let acc: HTMLCanvasElement;
    let accCtx: CanvasRenderingContext2D;
    let colorIdx = 0;
    let lastStampAt = 0;

    const build = () => {
      acc = document.createElement('canvas');
      acc.width = Math.max(2, env.width);
      acc.height = Math.max(2, env.height);
      accCtx = acc.getContext('2d')!;
      accCtx.fillStyle = env.theme === 'dark' ? '#1b1a22' : '#f8f4ec';
      accCtx.fillRect(0, 0, acc.width, acc.height);
      // faint ring guides
      accCtx.strokeStyle = env.theme === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(80,60,80,0.07)';
      const cx = env.width / 2;
      const cy = env.height / 2;
      for (let r = 40; r < Math.min(cx, cy); r += 46) {
        accCtx.beginPath();
        accCtx.arc(cx, cy, r, 0, TAU);
        accCtx.stroke();
      }
    };
    build();
    env.setCursor('crosshair');

    const drawStamp = (c: CanvasRenderingContext2D, kind: string, s: number) => {
      c.beginPath();
      if (kind === 'petal') {
        c.moveTo(0, 0);
        c.quadraticCurveTo(s * 0.7, -s * 0.8, 0, -s * 2);
        c.quadraticCurveTo(-s * 0.7, -s * 0.8, 0, 0);
      } else if (kind === 'dot') {
        c.arc(0, -s, s * 0.55, 0, TAU);
      } else if (kind === 'leaf') {
        c.ellipse(0, -s, s * 0.4, s, 0.35, 0, TAU);
      } else if (kind === 'diamond') {
        c.moveTo(0, 0);
        c.lineTo(s * 0.55, -s);
        c.lineTo(0, -s * 2);
        c.lineTo(-s * 0.55, -s);
        c.closePath();
      } else {
        c.arc(0, -s, s * 0.7, 0.5, TAU - 0.5);
        c.arc(s * 0.34, -s, s * 0.52, TAU - 0.7, 0.7, true);
        c.closePath();
      }
    };

    const stampAt = (x: number, y: number) => {
      const cx = env.width / 2;
      const cy = env.height / 2;
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.hypot(dx, dy);
      const baseAngle = Math.atan2(dy, dx);
      const n = Number(env.settings.repeats);
      const colors = getPalette(env.settings.palette);
      const color = colors[colorIdx % colors.length];
      const size = Number(env.settings.size);
      const kind = String(env.settings.stamp);
      const c = accCtx;
      for (let i = 0; i < n; i++) {
        const a = baseAngle + (i / n) * TAU;
        c.save();
        c.translate(cx + Math.cos(a) * dist, cy + Math.sin(a) * dist);
        c.rotate(a + Math.PI / 2);
        drawStamp(c, kind, size);
        c.fillStyle = color;
        c.globalAlpha = 0.85;
        c.fill();
        c.globalAlpha = 0.9;
        c.strokeStyle = 'rgba(255,255,255,0.35)';
        c.lineWidth = 1.4;
        c.stroke();
        c.restore();
      }
      c.globalAlpha = 1;
    };

    return {
      update() { /* stamps are persistent */ },

      render() {
        env.ctx.drawImage(acc, 0, 0);
        // Center jewel
        const { ctx, width, height } = env;
        const colors = getPalette(env.settings.palette);
        ctx.fillStyle = colors[0];
        ctx.beginPath();
        ctx.arc(width / 2, height / 2, 7, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.6)';
        ctx.lineWidth = 2;
        ctx.stroke();
      },

      pointerDown(p) {
        colorIdx++;
        stampAt(p.x, p.y);
        env.sound.play('chime', { volume: 0.2, pitch: 0.9 + Math.random() * 0.4 });
        env.caption('ring of stamps');
        env.vibrate(8);
      },
      pointerMove(p) {
        if (!p.down) return;
        const now = performance.now();
        if (now - lastStampAt > 90) {
          lastStampAt = now;
          stampAt(p.x, p.y);
          if (Math.random() < 0.2) env.sound.play('tap', { volume: 0.15, pitch: 1.8 });
        }
      },
      resize() { build(); },
      themeChanged() { build(); },
      reset() { build(); },
      randomize() {
        env.settings.repeats = 4 + Math.floor(Math.random() * 20);
        env.settings.stamp = STAMPS[Math.floor(Math.random() * STAMPS.length)];
        const keys = paletteOptions.map((o) => o.value);
        env.settings.palette = keys[Math.floor(Math.random() * keys.length)];
      },
    };
  },
};

export default toy;
