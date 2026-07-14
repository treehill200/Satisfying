import type { ToyModule } from '../../types';
import { clamp, damp } from '../../engines/utils';

/** Calligraphy Flow — ink strokes that thin and thicken with speed. */

const toy: ToyModule = {
  settings: [
    { key: 'maxWidth', label: 'Nib width', type: 'range', min: 6, max: 30, default: 16 },
    { key: 'ink', label: 'Ink', type: 'select', default: 'black',
      options: [
        { value: 'black', label: 'Sumi black' },
        { value: 'indigo', label: 'Indigo' },
        { value: 'crimson', label: 'Crimson' },
        { value: 'gold', label: 'Gold' },
      ] },
    { key: 'guides', label: 'Practice guides', type: 'toggle', default: true },
  ],
  create(env) {
    let acc: HTMLCanvasElement;
    let accCtx: CanvasRenderingContext2D;
    let last: { x: number; y: number } | null = null;
    let widthNow = 0;
    let soundAt = 0;

    const INKS: Record<string, string> = {
      black: '#2b2622',
      indigo: '#33437a',
      crimson: '#9c3040',
      gold: '#b08c2c',
    };

    const build = () => {
      acc = document.createElement('canvas');
      acc.width = Math.max(2, env.width);
      acc.height = Math.max(2, env.height);
      accCtx = acc.getContext('2d')!;
      // Rice-paper background
      accCtx.fillStyle = env.theme === 'dark' ? '#282520' : '#f6f0e2';
      accCtx.fillRect(0, 0, acc.width, acc.height);
      accCtx.fillStyle = env.theme === 'dark' ? 'rgba(255,250,230,0.02)' : 'rgba(180,160,120,0.05)';
      for (let i = 0; i < 60; i++) {
        accCtx.fillRect(Math.random() * acc.width, Math.random() * acc.height, 40, 1.5);
      }
    };
    build();
    env.setCursor('crosshair');

    return {
      update() { /* strokes persist */ },

      render() {
        const { ctx, width, height, theme } = env;
        ctx.drawImage(acc, 0, 0);
        if (env.settings.guides) {
          ctx.strokeStyle = theme === 'dark' ? 'rgba(255,240,200,0.08)' : 'rgba(150,120,80,0.16)';
          ctx.lineWidth = 1;
          ctx.setLineDash([10, 10]);
          for (const fy of [0.3, 0.5, 0.7]) {
            ctx.beginPath();
            ctx.moveTo(40, height * fy);
            ctx.lineTo(width - 40, height * fy);
            ctx.stroke();
          }
          ctx.setLineDash([]);
        }
        // Red seal in the corner (little easter-egg charm)
        ctx.fillStyle = 'rgba(200,60,50,0.85)';
        ctx.beginPath();
        ctx.roundRect(width - 52, height - 56, 30, 30, 4);
        ctx.fill();
        ctx.fillStyle = '#f6f0e2';
        ctx.font = '900 17px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillText('滿', width - 37, height - 34);
      },

      pointerDown(p) {
        last = { x: p.x, y: p.y };
        widthNow = Number(env.settings.maxWidth) * 0.7;
      },
      pointerMove(p) {
        if (!p.down || !last) return;
        const speed = Math.hypot(p.dx, p.dy);
        const maxW = Number(env.settings.maxWidth);
        // Pressure (if stylus) takes priority; otherwise slow = thick.
        const targetW = p.pressure > 0 && p.type === 'pen'
          ? maxW * p.pressure * 1.6
          : clamp(maxW * (1.25 - speed * 0.055), maxW * 0.12, maxW * 1.25);
        widthNow = damp(widthNow, targetW, 18, 1 / 60);
        const c = accCtx;
        c.strokeStyle = INKS[String(env.settings.ink)] ?? INKS.black;
        c.lineWidth = widthNow;
        c.lineCap = 'round';
        c.lineJoin = 'round';
        c.globalAlpha = 0.92;
        c.beginPath();
        c.moveTo(last.x, last.y);
        c.lineTo(p.x, p.y);
        c.stroke();
        // Dry-brush texture at high speed
        if (speed > 18) {
          c.globalAlpha = 0.3;
          c.lineWidth = widthNow * 0.4;
          c.beginPath();
          c.moveTo(last.x + 2, last.y + 2);
          c.lineTo(p.x + 2, p.y + 2);
          c.stroke();
        }
        c.globalAlpha = 1;
        last = { x: p.x, y: p.y };
        const now = performance.now();
        if (now - soundAt > 260 && speed > 4) {
          soundAt = now;
          env.sound.play('scrape', { volume: 0.12, pitch: 2.4 });
          env.caption('brush stroke');
        }
      },
      pointerUp() {
        last = null;
      },
      resize() { build(); },
      themeChanged() { build(); },
      reset() { build(); },
      randomize() {
        const keys = Object.keys(INKS);
        env.settings.ink = keys[Math.floor(Math.random() * keys.length)];
        env.settings.maxWidth = 6 + Math.round(Math.random() * 24);
      },
    };
  },
};

export default toy;
