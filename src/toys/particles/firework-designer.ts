import type { ToyModule } from '../../types';
import { getPalette, paletteOptions, rand, TAU } from '../../engines/utils';
import { ParticlePool } from '../../engines/particles';

/** Firework Designer — draw a shape, then launch it into the night sky. */

interface Rocket {
  x: number;
  y: number;
  vy: number;
  targetY: number;
  shape: { x: number; y: number }[];
  colors: string[];
}

const toy: ToyModule = {
  settings: [
    { key: 'palette', label: 'Colors', type: 'select', default: 'rainbow', options: paletteOptions },
    { key: 'size', label: 'Burst size', type: 'range', min: 60, max: 220, default: 130 },
    { key: 'sparkle', label: 'Sparkle amount', type: 'range', min: 20, max: 100, default: 60 },
    { key: 'autoLaunch', label: 'Auto launch', type: 'toggle', default: false },
  ],
  create(env) {
    let shape: { x: number; y: number }[] = [];
    let drawing = false;
    let rockets: Rocket[] = [];
    const sparks = new ParticlePool(2200);
    let launched = 0;
    let autoT = 0;

    const padRect = () => {
      const s = Math.min(env.width * 0.32, 190);
      return { x: 18, y: env.height - s - 60, s };
    };

    env.setCursor('crosshair');

    const launch = () => {
      const pad = padRect();
      const size = Number(env.settings.size);
      const colors = getPalette(env.settings.palette);
      // Normalize shape to unit space; fall back to a ring.
      let pts = shape;
      if (pts.length < 6) {
        pts = Array.from({ length: 26 }, (_, i) => ({
          x: pad.x + pad.s / 2 + Math.cos((i / 26) * TAU) * pad.s * 0.4,
          y: pad.y + pad.s / 2 + Math.sin((i / 26) * TAU) * pad.s * 0.4,
        }));
      }
      const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
      const cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
      const scaleBase = Math.max(...pts.map((p) => Math.hypot(p.x - cx, p.y - cy))) || 1;
      const norm = pts.map((p) => ({
        x: ((p.x - cx) / scaleBase) * size,
        y: ((p.y - cy) / scaleBase) * size,
      }));
      rockets.push({
        x: rand(env.width * 0.3, env.width * 0.7),
        y: env.height + 8,
        vy: -rand(env.height * 0.75, env.height * 0.95),
        targetY: rand(env.height * 0.22, env.height * 0.4),
        shape: norm,
        colors,
      });
      launched++;
      env.sound.play('whoosh', { volume: 0.6, pitch: 1.5 });
      env.caption('rocket launched');
    };

    const explode = (r: Rocket) => {
      const sparkle = Number(env.settings.sparkle) / 100;
      for (const p of r.shape) {
        const jitter = 0.06;
        sparks.spawn({
          x: r.x,
          y: r.y,
          vx: p.x * 2.4 + rand(-p.x * jitter * 8, p.x * jitter * 8),
          vy: p.y * 2.4 + rand(-p.y * jitter * 8, p.y * jitter * 8),
          maxLife: rand(1, 1.7),
          size: rand(1.6, 3.2),
          color: r.colors[Math.floor(rand(r.colors.length))],
        });
      }
      // Extra sparkle filler
      const extra = Math.floor(60 * sparkle * env.quality);
      for (let i = 0; i < extra; i++) {
        const a = rand(TAU);
        const v = rand(30, 130);
        sparks.spawn({
          x: r.x, y: r.y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v,
          maxLife: rand(0.5, 1.1),
          size: rand(1, 2),
          color: '#fff8e0',
        });
      }
      env.sound.play('crack', { volume: 0.8, pitch: 0.6 });
      env.sound.play('sparkle', { volume: 0.6 });
      env.caption('BOOM — sparkles!');
      env.vibrate(30);
      if (launched === 5) env.complete('Grand finale! 🎆');
    };

    return {
      update(dt) {
        sparks.update(dt, 60, 0.5);
        for (const r of [...rockets]) {
          r.vy += 520 * dt;
          r.y += r.vy * dt;
          if (r.y <= r.targetY || r.vy > -40) {
            explode(r);
            rockets.splice(rockets.indexOf(r), 1);
          }
        }
        if (env.settings.autoLaunch) {
          autoT -= dt;
          if (autoT <= 0) {
            autoT = rand(1.2, 2.4);
            launch();
          }
        }
      },

      render() {
        const { ctx, width, height } = env;
        // Night sky with soft fade for trails
        ctx.fillStyle = 'rgba(10,10,26,0.22)';
        ctx.fillRect(0, 0, width, height);
        // Stars
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        for (let i = 0; i < 20; i++) {
          if ((i * 997) % 7 < 1) continue;
          ctx.globalAlpha = 0.2 + ((i * 37) % 10) / 20;
          ctx.fillRect(((i * 173) % width), ((i * 89) % (height * 0.5)), 2, 2);
        }
        ctx.globalAlpha = 1;
        // City silhouette
        ctx.fillStyle = '#0c0c18';
        for (let i = 0; i < 12; i++) {
          const bw = 50 + ((i * 37) % 40);
          const bh = 40 + ((i * 91) % 90);
          ctx.fillRect((i / 12) * width, height - bh, bw, bh);
        }

        ctx.globalCompositeOperation = 'lighter';
        sparks.draw(ctx, true);
        // Rockets
        for (const r of rockets) {
          ctx.fillStyle = '#ffd9a0';
          ctx.beginPath();
          ctx.arc(r.x, r.y, 3, 0, TAU);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,200,120,0.5)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(r.x, r.y);
          ctx.lineTo(r.x, r.y + 18);
          ctx.stroke();
        }
        ctx.globalCompositeOperation = 'source-over';

        // Drawing pad
        const pad = padRect();
        ctx.fillStyle = 'rgba(20,22,40,0.8)';
        ctx.beginPath();
        ctx.roundRect(pad.x, pad.y, pad.s, pad.s, 14);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.3)';
        ctx.lineWidth = 2;
        ctx.stroke();
        if (shape.length > 1) {
          ctx.strokeStyle = '#ffd970';
          ctx.lineWidth = 2.5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          shape.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
          ctx.stroke();
        } else {
          ctx.fillStyle = 'rgba(255,255,255,0.5)';
          ctx.font = '700 12px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('draw a shape', pad.x + pad.s / 2, pad.y + pad.s / 2);
        }
        // Launch button
        ctx.fillStyle = '#e0563c';
        ctx.beginPath();
        ctx.roundRect(pad.x, pad.y + pad.s + 10, pad.s, 38, 19);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = '800 15px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🚀 LAUNCH', pad.x + pad.s / 2, pad.y + pad.s + 34);
      },

      pointerDown(p) {
        const pad = padRect();
        if (p.x > pad.x && p.x < pad.x + pad.s && p.y > pad.y + pad.s + 6 && p.y < pad.y + pad.s + 52) {
          launch();
          return;
        }
        if (p.x > pad.x && p.x < pad.x + pad.s && p.y > pad.y && p.y < pad.y + pad.s) {
          drawing = true;
          shape = [{ x: p.x, y: p.y }];
          return;
        }
        // Tap in the sky: quick launch to that spot.
        launch();
        rockets[rockets.length - 1].x = p.x;
        rockets[rockets.length - 1].targetY = Math.max(60, p.y);
      },
      pointerMove(p) {
        if (!drawing || !p.down) return;
        const pad = padRect();
        const x = Math.max(pad.x, Math.min(pad.x + pad.s, p.x));
        const y = Math.max(pad.y, Math.min(pad.y + pad.s, p.y));
        const lastPt = shape[shape.length - 1];
        if (Math.hypot(x - lastPt.x, y - lastPt.y) > 5) {
          shape.push({ x, y });
          if (shape.length > 80) shape.shift();
        }
      },
      pointerUp() {
        drawing = false;
      },
      reset() {
        shape = [];
        rockets = [];
        sparks.clear();
        launched = 0;
        const { ctx, width, height } = env;
        ctx.fillStyle = '#0a0a1a';
        ctx.fillRect(0, 0, width, height);
      },
      randomize() {
        const keys = paletteOptions.map((o) => o.value);
        env.settings.palette = keys[Math.floor(Math.random() * keys.length)];
        // Random preset shape: star or heart
        const pad = padRect();
        const cx = pad.x + pad.s / 2;
        const cy = pad.y + pad.s / 2;
        shape = [];
        if (Math.random() < 0.5) {
          for (let i = 0; i <= 10; i++) {
            const r = i % 2 === 0 ? pad.s * 0.42 : pad.s * 0.18;
            const a = (i / 10) * TAU - Math.PI / 2;
            shape.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
          }
        } else {
          for (let i = 0; i <= 24; i++) {
            const t = (i / 24) * TAU;
            shape.push({
              x: cx + pad.s * 0.028 * 16 * Math.sin(t) ** 3,
              y: cy - pad.s * 0.022 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)),
            });
          }
        }
        launch();
      },
    };
  },
};

export default toy;
