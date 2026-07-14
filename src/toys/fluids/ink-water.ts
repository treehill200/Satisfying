import type { ToyModule } from '../../types';
import { getPalette, makeNoise2D, paletteOptions, rand, TAU } from '../../engines/utils';

/** Color Ink in Water — drop ink and stir currents through it. */

interface InkP {
  x: number; y: number;
  vx: number; vy: number;
  color: string;
  size: number;
  life: number;
}

const toy: ToyModule = {
  settings: [
    { key: 'palette', label: 'Ink palette', type: 'select', default: 'rainbow', options: paletteOptions },
    { key: 'flow', label: 'Water current', type: 'range', min: 0, max: 100, default: 35 },
    { key: 'fade', label: 'Ink persistence', type: 'range', min: 10, max: 98, default: 88 },
    { key: 'dropSize', label: 'Drop size', type: 'range', min: 20, max: 120, default: 60 },
  ],
  create(env) {
    const noise = makeNoise2D(99);
    let parts: InkP[] = [];
    let colorIdx = 0;
    let stir = { x: 0, y: 0, vx: 0, vy: 0, active: false };
    let dropsUsed = 0;
    const maxParts = Math.floor(2600 * env.quality);
    // Accumulation buffer so ink leaves soft persistent trails.
    let acc: HTMLCanvasElement;
    let accCtx: CanvasRenderingContext2D;

    const build = () => {
      acc = document.createElement('canvas');
      acc.width = Math.max(2, env.width);
      acc.height = Math.max(2, env.height);
      accCtx = acc.getContext('2d')!;
      parts = [];
      dropsUsed = 0;
      paintBg();
    };
    const paintBg = () => {
      accCtx.fillStyle = env.theme === 'dark' ? '#191921' : '#f2f4f6';
      accCtx.fillRect(0, 0, acc.width, acc.height);
    };
    build();
    env.setCursor('pointer');

    const dropInk = (x: number, y: number) => {
      const colors = getPalette(env.settings.palette);
      const color = colors[colorIdx++ % colors.length];
      const size = Number(env.settings.dropSize);
      const n = Math.floor(size * 1.6 * env.quality);
      for (let i = 0; i < n; i++) {
        if (parts.length >= maxParts) parts.shift();
        const a = rand(TAU);
        const r = Math.sqrt(Math.random()) * size * 0.4;
        parts.push({
          x: x + Math.cos(a) * r,
          y: y + Math.sin(a) * r,
          vx: Math.cos(a) * r * 0.8,
          vy: Math.sin(a) * r * 0.8,
          color,
          size: rand(1.5, 3.5),
          life: rand(6, 14),
        });
      }
      dropsUsed++;
      env.sound.play('drip', { volume: 0.8, pitch: 0.9 });
      env.caption('ink drop');
      if (dropsUsed === 3) env.complete('A three-color swirl! 🎨');
    };

    return {
      update(dt, t) {
        const flow = Number(env.settings.flow) / 100;
        for (const p of parts) {
          p.life -= dt;
          // Curl-ish noise flow
          const nx = noise(p.x * 0.004 + t * 0.06, p.y * 0.004);
          const ny = noise(p.y * 0.004 - t * 0.05, p.x * 0.004 + 40);
          p.vx += nx * flow * 46 * dt;
          p.vy += ny * flow * 46 * dt;
          // Stir impulse
          if (stir.active) {
            const dx = p.x - stir.x;
            const dy = p.y - stir.y;
            const d2 = dx * dx + dy * dy;
            if (d2 < 90 * 90) {
              const f = (1 - Math.sqrt(d2) / 90) * 3;
              p.vx += stir.vx * f * dt * 12;
              p.vy += stir.vy * f * dt * 12;
            }
          }
          p.vx *= 0.965;
          p.vy *= 0.965;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          if (p.x < 0) { p.x = 0; p.vx *= -0.5; }
          if (p.x > env.width) { p.x = env.width; p.vx *= -0.5; }
          if (p.y < 0) { p.y = 0; p.vy *= -0.5; }
          if (p.y > env.height) { p.y = env.height; p.vy *= -0.5; }
        }
        parts = parts.filter((p) => p.life > 0);
        stir.vx *= 0.9;
        stir.vy *= 0.9;
      },

      render() {
        const { ctx, width, height } = env;
        // Fade the accumulation buffer slightly → ink slowly diffuses away.
        const fade = 1 - Number(env.settings.fade) / 100;
        accCtx.fillStyle = env.theme === 'dark'
          ? `rgba(25,25,33,${0.02 + fade * 0.25})`
          : `rgba(242,244,246,${0.02 + fade * 0.25})`;
        accCtx.fillRect(0, 0, width, height);
        accCtx.globalCompositeOperation = 'source-over';
        for (const p of parts) {
          accCtx.globalAlpha = Math.min(0.5, p.life * 0.1);
          accCtx.fillStyle = p.color;
          accCtx.beginPath();
          accCtx.arc(p.x, p.y, p.size, 0, TAU);
          accCtx.fill();
        }
        accCtx.globalAlpha = 1;
        ctx.drawImage(acc, 0, 0);
      },

      pointerDown(p) {
        stir = { x: p.x, y: p.y, vx: 0, vy: 0, active: true };
        dropInk(p.x, p.y);
      },
      pointerMove(p) {
        if (p.down) {
          stir.x = p.x;
          stir.y = p.y;
          stir.vx = p.dx * 6;
          stir.vy = p.dy * 6;
          stir.active = true;
          if (Math.random() < 0.05) env.caption('water swirling');
        }
      },
      pointerUp() {
        stir.active = false;
      },
      resize() { build(); },
      reset() { build(); },
      randomize() {
        build();
        for (let i = 0; i < 4; i++) {
          dropInk(rand(env.width * 0.2, env.width * 0.8), rand(env.height * 0.2, env.height * 0.8));
        }
      },
    };
  },
};

export default toy;
