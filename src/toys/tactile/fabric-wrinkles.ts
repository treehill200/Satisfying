import type { ToyModule } from '../../types';
import { ParticlePool } from '../../engines/particles';
import { pointSegDist, rand } from '../../engines/utils';

/** Soft Fabric Wrinkles — scrunch silky fabric, then iron it smooth. */

interface Wrinkle {
  x1: number; y1: number; x2: number; y2: number;
  depth: number; // 0..1
  width: number;
}

const toy: ToyModule = {
  settings: [
    { key: 'tool', label: 'Tool', type: 'select', default: 'hand',
      options: [
        { value: 'hand', label: '✋ Hand (wrinkle)' },
        { value: 'iron', label: '🔥 Iron (smooth)' },
      ] },
    { key: 'fabric', label: 'Fabric', type: 'select', default: 'silk',
      options: [
        { value: 'silk', label: 'Rose silk' },
        { value: 'linen', label: 'Linen' },
        { value: 'navy', label: 'Navy satin' },
        { value: 'sage', label: 'Sage cotton' },
      ] },
    { key: 'steam', label: 'Steam', type: 'toggle', default: true },
  ],
  create(env) {
    let wrinkles: Wrinkle[] = [];
    let last: { x: number; y: number } | null = null;
    let ironing = false;
    let ironX = 0;
    let ironY = 0;
    const steam = new ParticlePool(120);
    let soundAt = 0;

    const FABRICS: Record<string, { a: string; b: string; sheen: number }> = {
      silk: { a: '#f0b7c8', b: '#d98aa5', sheen: 0.5 },
      linen: { a: '#e8dcc3', b: '#cbbc9b', sheen: 0.15 },
      navy: { a: '#5670a8', b: '#33487a', sheen: 0.6 },
      sage: { a: '#b9ccae', b: '#93aa85', sheen: 0.2 },
    };

    env.setCursor('grab');

    return {
      update(dt) {
        steam.update(dt, -120, 1.2);
        if (ironing) {
          let smoothed = false;
          for (const w of wrinkles) {
            const d = pointSegDist(ironX, ironY, w.x1, w.y1, w.x2, w.y2);
            if (d < 70) {
              w.depth = Math.max(0, w.depth - dt * 2.2);
              smoothed = true;
            }
          }
          if (smoothed) {
            if (env.settings.steam && Math.random() < 0.4) {
              steam.spawn({
                x: ironX + rand(-40, 40),
                y: ironY - 16,
                vx: rand(-12, 12),
                vy: rand(-50, -20),
                maxLife: rand(0.8, 1.6),
                size: rand(6, 14),
                color: 'rgba(255,255,255,0.35)',
              });
            }
            const now = performance.now();
            if (now - soundAt > 350) {
              soundAt = now;
              env.sound.play('spray', { volume: 0.3, pitch: 0.7 });
              env.caption('steam hiss');
            }
          }
          const before = wrinkles.length;
          wrinkles = wrinkles.filter((w) => w.depth > 0.03);
          if (before > 0 && wrinkles.length === 0) {
            env.complete('Perfectly smooth! 🧺');
          }
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        ctx.fillStyle = dark ? '#26232b' : '#efe9e2';
        ctx.fillRect(0, 0, width, height);

        const f = FABRICS[String(env.settings.fabric)] ?? FABRICS.silk;
        const m = 26;
        // Fabric base with soft diagonal sheen.
        const g = ctx.createLinearGradient(m, m, width - m, height - m);
        g.addColorStop(0, f.a);
        g.addColorStop(0.5, f.b);
        g.addColorStop(1, f.a);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.roundRect(m, m, width - m * 2, height - m * 2, 18);
        ctx.fill();
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(m, m, width - m * 2, height - m * 2, 18);
        ctx.clip();

        // Wrinkles: dark ridge + light edge along each stored segment.
        for (const w of wrinkles) {
          const a = w.depth;
          ctx.lineCap = 'round';
          ctx.strokeStyle = `rgba(30,15,25,${0.28 * a})`;
          ctx.lineWidth = w.width * a;
          ctx.beginPath();
          ctx.moveTo(w.x1, w.y1);
          ctx.lineTo(w.x2, w.y2);
          ctx.stroke();
          ctx.strokeStyle = `rgba(255,255,255,${f.sheen * 0.7 * a})`;
          ctx.lineWidth = Math.max(1, w.width * a * 0.4);
          ctx.beginPath();
          ctx.moveTo(w.x1 - 3, w.y1 - 3);
          ctx.lineTo(w.x2 - 3, w.y2 - 3);
          ctx.stroke();
        }
        ctx.restore();

        steam.draw(ctx);

        // Iron
        if (String(env.settings.tool) === 'iron') {
          ctx.save();
          ctx.translate(ironX || width / 2, ironY || height / 2);
          ctx.fillStyle = dark ? '#8f96a8' : '#5f6b80';
          ctx.beginPath();
          ctx.moveTo(-55, 24);
          ctx.quadraticCurveTo(-70, -8, -30, -18);
          ctx.lineTo(40, -18);
          ctx.quadraticCurveTo(72, -14, 58, 24);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = dark ? '#c3c9d6' : '#93a0b5';
          ctx.beginPath();
          ctx.roundRect(-26, -38, 58, 24, 10);
          ctx.fill();
          ctx.restore();
        }
      },

      pointerDown(p) {
        last = { x: p.x, y: p.y };
        if (String(env.settings.tool) === 'iron') {
          ironing = true;
          ironX = p.x;
          ironY = p.y;
        }
      },

      pointerMove(p) {
        if (!p.down) return;
        if (String(env.settings.tool) === 'iron') {
          ironX = p.x;
          ironY = p.y;
          return;
        }
        if (!last) return;
        const d = Math.hypot(p.x - last.x, p.y - last.y);
        if (d > 14) {
          // Wrinkles form perpendicular to the drag direction.
          const nx = -(p.y - last.y) / d;
          const ny = (p.x - last.x) / d;
          const len = rand(30, 90);
          wrinkles.push({
            x1: p.x - nx * len,
            y1: p.y - ny * len,
            x2: p.x + nx * len,
            y2: p.y + ny * len,
            depth: rand(0.6, 1),
            width: rand(4, 10),
          });
          if (wrinkles.length > 90) wrinkles.shift();
          last = { x: p.x, y: p.y };
          const now = performance.now();
          if (now - soundAt > 220) {
            soundAt = now;
            env.sound.play('scrape', { volume: 0.25, pitch: 0.6 });
            env.caption('fabric rustle');
          }
        }
      },

      pointerUp() {
        last = null;
        ironing = false;
      },
      reset() {
        wrinkles = [];
        steam.clear();
      },
      randomize() {
        wrinkles = [];
        for (let i = 0; i < 26; i++) {
          const x = rand(60, env.width - 60);
          const y = rand(60, env.height - 60);
          const a = rand(0, Math.PI);
          const len = rand(30, 90);
          wrinkles.push({
            x1: x - Math.cos(a) * len, y1: y - Math.sin(a) * len,
            x2: x + Math.cos(a) * len, y2: y + Math.sin(a) * len,
            depth: rand(0.5, 1), width: rand(4, 10),
          });
        }
      },
    };
  },
};

export default toy;
