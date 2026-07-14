import type { ToyModule } from '../../types';
import { getPalette, paletteOptions, rand, TAU } from '../../engines/utils';

/** Spirograph Studio — nested gears trace looping geometry. */

const toy: ToyModule = {
  settings: [
    { key: 'outerR', label: 'Outer ring', type: 'range', min: 40, max: 100, default: 80 },
    { key: 'innerR', label: 'Inner gear', type: 'range', min: 10, max: 90, default: 52 },
    { key: 'pen', label: 'Pen offset', type: 'range', min: 10, max: 100, default: 70 },
    { key: 'speed', label: 'Draw speed', type: 'range', min: 5, max: 100, default: 40 },
    { key: 'palette', label: 'Ink palette', type: 'select', default: 'rainbow', options: paletteOptions },
    { key: 'playing', label: 'Auto draw', type: 'toggle', default: true },
  ],
  create(env) {
    let acc: HTMLCanvasElement;
    let accCtx: CanvasRenderingContext2D;
    let t = 0;
    let lastPt: { x: number; y: number } | null = null;
    let colorT = 0;
    let manualSpin = 0;

    const build = () => {
      acc = document.createElement('canvas');
      acc.width = Math.max(2, env.width);
      acc.height = Math.max(2, env.height);
      accCtx = acc.getContext('2d')!;
      accCtx.fillStyle = env.theme === 'dark' ? '#1c1a23' : '#faf7f0';
      accCtx.fillRect(0, 0, acc.width, acc.height);
      t = 0;
      lastPt = null;
    };
    build();
    env.setCursor('grab');

    const penPos = (tt: number) => {
      const scale = Math.min(env.width, env.height) * 0.0042;
      const R = Number(env.settings.outerR) * scale;
      const r = Number(env.settings.innerR) * scale * 0.8;
      const d = (Number(env.settings.pen) / 100) * r * 1.6;
      const cx = env.width / 2;
      const cy = env.height / 2;
      const k = (R - r) / r;
      return {
        x: cx + (R - r) * Math.cos(tt) + d * Math.cos(k * tt),
        y: cy + (R - r) * Math.sin(tt) - d * Math.sin(k * tt),
      };
    };

    const step = (dtt: number) => {
      const colors = getPalette(env.settings.palette);
      const c = accCtx;
      const steps = Math.max(1, Math.ceil(Math.abs(dtt) / 0.03));
      const dir = Math.sign(dtt);
      for (let i = 0; i < steps; i++) {
        const nt = t + dir * Math.min(0.03, Math.abs(dtt) / steps);
        const p = penPos(nt);
        if (lastPt) {
          colorT += 0.002;
          c.strokeStyle = colors[Math.floor(colorT) % colors.length];
          c.lineWidth = 1.6;
          c.lineCap = 'round';
          c.globalAlpha = 0.85;
          c.beginPath();
          c.moveTo(lastPt.x, lastPt.y);
          c.lineTo(p.x, p.y);
          c.stroke();
          c.globalAlpha = 1;
        }
        lastPt = p;
        t = nt;
      }
    };

    return {
      update(dt) {
        if (env.settings.playing) {
          step(dt * (Number(env.settings.speed) / 100) * 8);
        }
        if (Math.abs(manualSpin) > 0.001) {
          step(manualSpin);
          manualSpin *= 0.9;
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        ctx.drawImage(acc, 0, 0);
        // Gear visualization
        const scale = Math.min(width, height) * 0.0042;
        const R = Number(env.settings.outerR) * scale;
        const r = Number(env.settings.innerR) * scale * 0.8;
        const cx = width / 2;
        const cy = height / 2;
        ctx.strokeStyle = dark ? 'rgba(255,255,255,0.14)' : 'rgba(60,50,80,0.16)';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 6]);
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, TAU);
        ctx.stroke();
        const gearX = cx + (R - r) * Math.cos(t);
        const gearY = cy + (R - r) * Math.sin(t);
        ctx.beginPath();
        ctx.arc(gearX, gearY, r, 0, TAU);
        ctx.stroke();
        ctx.setLineDash([]);
        const p = penPos(t);
        ctx.fillStyle = dark ? '#f2d060' : '#e0803c';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 5, 0, TAU);
        ctx.fill();
      },

      pointerDown() {
        env.settings.playing = false;
      },
      pointerMove(p) {
        if (!p.down) return;
        manualSpin += (p.dx - p.dy) * 0.004;
        if (Math.random() < 0.05) env.caption('gears turning');
      },
      pointerUp() { /* keep manual momentum */ },
      settingChanged(key) {
        if (key === 'outerR' || key === 'innerR' || key === 'pen') {
          lastPt = null;
        }
      },
      resize() { build(); },
      themeChanged() { build(); },
      reset() { build(); },
      randomize() {
        env.settings.outerR = Math.round(rand(50, 100));
        env.settings.innerR = Math.round(rand(15, 85));
        env.settings.pen = Math.round(rand(20, 100));
        const keys = paletteOptions.map((o) => o.value);
        env.settings.palette = keys[Math.floor(Math.random() * keys.length)];
        env.settings.playing = true;
        build();
      },
    };
  },
};

export default toy;
