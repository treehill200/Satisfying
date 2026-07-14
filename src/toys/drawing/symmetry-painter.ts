import type { ToyModule } from '../../types';
import { getPalette, paletteOptions, TAU } from '../../engines/utils';

/** Symmetry Painter — strokes mirror across adjustable symmetry axes. */

const toy: ToyModule = {
  settings: [
    { key: 'axes', label: 'Symmetry axes', type: 'range', min: 2, max: 16, default: 8 },
    { key: 'mirror', label: 'Mirror reflect', type: 'toggle', default: true },
    { key: 'brush', label: 'Brush size', type: 'range', min: 2, max: 20, default: 7 },
    { key: 'palette', label: 'Palette', type: 'select', default: 'candy', options: paletteOptions },
    { key: 'rainbow', label: 'Rainbow cycle', type: 'toggle', default: true },
  ],
  create(env) {
    let acc: HTMLCanvasElement;
    let accCtx: CanvasRenderingContext2D;
    let last: { x: number; y: number } | null = null;
    let hueT = 0;
    let colorIdx = 0;
    let strokeSoundAt = 0;

    const build = (keep = false) => {
      const old = acc;
      acc = document.createElement('canvas');
      acc.width = Math.max(2, env.width);
      acc.height = Math.max(2, env.height);
      accCtx = acc.getContext('2d')!;
      paintBg();
      if (keep && old) accCtx.drawImage(old, 0, 0);
    };
    const paintBg = () => {
      accCtx.fillStyle = env.theme === 'dark' ? '#1d1b24' : '#faf7f0';
      accCtx.fillRect(0, 0, acc.width, acc.height);
    };
    build();
    env.setCursor('crosshair');

    const strokeColor = () => {
      const colors = getPalette(env.settings.palette);
      if (env.settings.rainbow) {
        return colors[Math.floor(hueT) % colors.length];
      }
      return colors[colorIdx % colors.length];
    };

    const drawSym = (x1: number, y1: number, x2: number, y2: number) => {
      const n = Number(env.settings.axes);
      const mirror = Boolean(env.settings.mirror);
      const cx = env.width / 2;
      const cy = env.height / 2;
      const c = accCtx;
      c.strokeStyle = strokeColor();
      c.lineWidth = Number(env.settings.brush);
      c.lineCap = 'round';
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU;
        const cos = Math.cos(a);
        const sin = Math.sin(a);
        const tx = (x: number, y: number) => ({
          x: cx + (x - cx) * cos - (y - cy) * sin,
          y: cy + (x - cx) * sin + (y - cy) * cos,
        });
        const p1 = tx(x1, y1);
        const p2 = tx(x2, y2);
        c.beginPath();
        c.moveTo(p1.x, p1.y);
        c.lineTo(p2.x, p2.y);
        c.stroke();
        if (mirror) {
          const m1 = tx(x1, 2 * cy - y1);
          const m2 = tx(x2, 2 * cy - y2);
          c.beginPath();
          c.moveTo(m1.x, m1.y);
          c.lineTo(m2.x, m2.y);
          c.stroke();
        }
      }
    };

    return {
      update(dt) {
        hueT += dt * 2;
      },

      render() {
        const { ctx } = env;
        ctx.drawImage(acc, 0, 0);
        // Subtle axis hint while idle
        if (!last) {
          const n = Number(env.settings.axes);
          const cx = env.width / 2;
          const cy = env.height / 2;
          ctx.strokeStyle = env.theme === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.045)';
          ctx.lineWidth = 1;
          for (let i = 0; i < n; i++) {
            const a = (i / n) * TAU;
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(cx + Math.cos(a) * Math.max(env.width, env.height), cy + Math.sin(a) * Math.max(env.width, env.height));
            ctx.stroke();
          }
        }
      },

      pointerDown(p) {
        last = { x: p.x, y: p.y };
        colorIdx++;
        drawSym(p.x, p.y, p.x + 0.01, p.y + 0.01);
        env.sound.play('tap', { volume: 0.3, pitch: 1.6 });
      },
      pointerMove(p) {
        if (!p.down || !last) return;
        drawSym(last.x, last.y, p.x, p.y);
        last = { x: p.x, y: p.y };
        const now = performance.now();
        if (now - strokeSoundAt > 350) {
          strokeSoundAt = now;
          env.sound.play('chime', { volume: 0.08, pitch: 0.8 + Math.random() });
          env.caption('painting');
        }
      },
      pointerUp() {
        last = null;
      },
      resize() { build(true); },
      themeChanged() { build(); },
      reset() { build(); },
      randomize() {
        env.settings.axes = 2 + Math.floor(Math.random() * 14);
        const keys = paletteOptions.map((o) => o.value);
        env.settings.palette = keys[Math.floor(Math.random() * keys.length)];
        build();
      },
    };
  },
};

export default toy;
