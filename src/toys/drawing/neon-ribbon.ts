import type { ToyModule } from '../../types';
import { getPalette, paletteOptions, TAU } from '../../engines/utils';

/** Neon Ribbon — glowing ribbons trail, curl and slowly fade. */

interface RibbonPt {
  x: number;
  y: number;
  life: number;
  width: number;
  color: string;
}

const toy: ToyModule = {
  settings: [
    { key: 'palette', label: 'Glow palette', type: 'select', default: 'rainbow', options: paletteOptions },
    { key: 'width', label: 'Ribbon width', type: 'range', min: 4, max: 30, default: 14 },
    { key: 'fade', label: 'Fade time', type: 'range', min: 1, max: 10, step: 0.5, default: 4 },
    { key: 'ghost', label: 'Idle swirl', type: 'toggle', default: true },
  ],
  create(env) {
    let ribbons: RibbonPt[][] = [];
    let current: RibbonPt[] | null = null;
    let colorT = 0;
    let ghostT = 0;
    let soundAt = 0;

    env.setCursor('crosshair');

    const addPoint = (arr: RibbonPt[], x: number, y: number, speed: number) => {
      const colors = getPalette(env.settings.palette);
      colorT += 0.06;
      arr.push({
        x, y,
        life: Number(env.settings.fade),
        width: Number(env.settings.width) * (0.5 + Math.min(1, speed * 0.03)),
        color: colors[Math.floor(colorT) % colors.length],
      });
      if (arr.length > 200) arr.shift();
    };

    return {
      update(dt, t) {
        for (const r of ribbons) {
          for (const p of r) p.life -= dt;
        }
        ribbons = ribbons.filter((r) => {
          while (r.length && r[0].life <= 0) r.shift();
          return r.length > 0;
        });
        // Idle ambient swirl when nothing is drawn
        if (env.settings.ghost && !current && ribbons.length === 0 && !env.reducedMotion) {
          ghostT += dt;
          if (ghostT > 0.03) {
            ghostT = 0;
            const cx = env.width / 2 + Math.cos(t * 0.7) * env.width * 0.26;
            const cy = env.height / 2 + Math.sin(t * 1.1) * env.height * 0.24;
            if (!ribbons.length) ribbons.push([]);
            addPoint(ribbons[0], cx, cy, 10);
          }
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        ctx.fillStyle = theme === 'dark' ? '#12111a' : '#1a1826';
        ctx.fillRect(0, 0, width, height);
        ctx.globalCompositeOperation = 'lighter';
        const all = current ? [...ribbons, current] : ribbons;
        for (const r of all) {
          for (let pass = 0; pass < 2; pass++) {
            for (let i = 1; i < r.length; i++) {
              const p0 = r[i - 1];
              const p1 = r[i];
              const a = Math.min(1, p1.life / Number(env.settings.fade));
              ctx.strokeStyle = p1.color;
              ctx.globalAlpha = pass === 0 ? a * 0.16 : a * 0.85;
              ctx.lineWidth = pass === 0 ? p1.width * 2.6 : p1.width * 0.6;
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(p0.x, p0.y);
              ctx.lineTo(p1.x, p1.y);
              ctx.stroke();
            }
          }
        }
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
        void TAU;
      },

      pointerDown(p) {
        current = [];
        addPoint(current, p.x, p.y, 1);
      },
      pointerMove(p) {
        if (!p.down || !current) return;
        const speed = Math.hypot(p.dx, p.dy);
        addPoint(current, p.x, p.y, speed);
        const now = performance.now();
        if (now - soundAt > 300 && speed > 6) {
          soundAt = now;
          env.sound.play('chime', { volume: 0.07, pitch: 0.6 + speed * 0.02 });
          env.caption('glowing trail');
        }
      },
      pointerUp() {
        if (current) {
          ribbons.push(current);
          current = null;
        }
      },
      reset() {
        ribbons = [];
        current = null;
      },
      randomize() {
        const keys = paletteOptions.map((o) => o.value);
        env.settings.palette = keys[Math.floor(Math.random() * keys.length)];
        env.settings.width = 4 + Math.round(Math.random() * 26);
      },
    };
  },
};

export default toy;
