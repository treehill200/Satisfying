import type { ToyModule } from '../../types';

/** Water Ripple Pond — a real 2D wave simulation with reflections. */

const toy: ToyModule = {
  settings: [
    { key: 'damping', label: 'Calmness', type: 'range', min: 88, max: 99, default: 96 },
    { key: 'drop', label: 'Drop size', type: 'range', min: 1, max: 6, default: 3 },
    { key: 'tint', label: 'Water tint', type: 'select', default: 'lagoon',
      options: [
        { value: 'lagoon', label: 'Lagoon' },
        { value: 'dusk', label: 'Dusk' },
        { value: 'spring', label: 'Spring' },
      ] },
  ],
  create(env) {
    const scale = env.quality > 0.7 ? 3 : 4;
    let W = 0;
    let H = 0;
    let curr: Float32Array;
    let prev: Float32Array;
    let img: ImageData;
    let off: HTMLCanvasElement;
    let offCtx: CanvasRenderingContext2D;
    let lily: { x: number; y: number; r: number; a: number }[] = [];

    const TINTS: Record<string, { r: number; g: number; b: number; hr: number; hg: number; hb: number }> = {
      lagoon: { r: 30, g: 110, b: 145, hr: 170, hg: 225, hb: 235 },
      dusk: { r: 60, g: 55, b: 110, hr: 200, hg: 180, hb: 235 },
      spring: { r: 35, g: 120, b: 110, hr: 180, hg: 235, hb: 215 },
    };

    const build = () => {
      W = Math.max(40, Math.floor(env.width / scale));
      H = Math.max(30, Math.floor(env.height / scale));
      curr = new Float32Array(W * H);
      prev = new Float32Array(W * H);
      off = document.createElement('canvas');
      off.width = W;
      off.height = H;
      offCtx = off.getContext('2d')!;
      img = offCtx.createImageData(W, H);
      lily = Array.from({ length: 4 }, (_, i) => ({
        x: (0.2 + 0.22 * i) * env.width,
        y: (0.25 + (i % 2) * 0.45) * env.height,
        r: 22 + (i % 3) * 9,
        a: Math.random() * 6,
      }));
    };
    build();
    env.setCursor('pointer');

    const drop = (x: number, y: number, power: number) => {
      const gx = Math.floor(x / scale);
      const gy = Math.floor(y / scale);
      const R = Number(env.settings.drop) + 1;
      for (let j = -R; j <= R; j++) {
        for (let i = -R; i <= R; i++) {
          const d = Math.hypot(i, j);
          if (d <= R) {
            const px = gx + i;
            const py = gy + j;
            if (px > 1 && px < W - 1 && py > 1 && py < H - 1) {
              prev[py * W + px] -= power * Math.cos((d / R) * Math.PI * 0.5);
            }
          }
        }
      }
    };

    let accum = 0;

    return {
      update(dt) {
        accum += dt;
        const steps = Math.min(3, Math.floor(accum / 0.016));
        accum -= steps * 0.016;
        const damping = Number(env.settings.damping) / 100;
        for (let s = 0; s < steps; s++) {
          for (let y = 1; y < H - 1; y++) {
            const row = y * W;
            for (let x = 1; x < W - 1; x++) {
              const i = row + x;
              curr[i] = ((prev[i - 1] + prev[i + 1] + prev[i - W] + prev[i + W]) / 2 - curr[i]) * damping;
            }
          }
          const t = prev;
          prev = curr;
          curr = t;
        }
        for (const l of lily) {
          const gx = Math.floor(l.x / scale);
          const gy = Math.floor(l.y / scale);
          if (gx > 0 && gx < W && gy > 0 && gy < H) {
            l.y += prev[gy * W + gx] * 0.02;
            l.x += Math.sin(l.a) * 0.05;
            l.a += dt * 0.3;
          }
        }
      },

      render() {
        const { ctx, width, height } = env;
        const tint = TINTS[String(env.settings.tint)] ?? TINTS.lagoon;
        const data = img.data;
        for (let i = 0; i < W * H; i++) {
          const h = prev[i];
          // Fake refraction shading from x-gradient.
          const gx = i % W < W - 1 ? prev[i + 1] - h : 0;
          const light = Math.max(-1, Math.min(1, gx * 0.9));
          const o = i * 4;
          data[o] = tint.r + light * (tint.hr - tint.r) + h * 4;
          data[o + 1] = tint.g + light * (tint.hg - tint.g) + h * 4;
          data[o + 2] = tint.b + light * (tint.hb - tint.b) + h * 4;
          data[o + 3] = 255;
        }
        offCtx.putImageData(img, 0, 0);
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(off, 0, 0, width, height);
        // Lily pads
        for (const l of lily) {
          ctx.fillStyle = 'rgba(80,150,90,0.9)';
          ctx.beginPath();
          ctx.ellipse(l.x, l.y, l.r, l.r * 0.8, l.a * 0.1, 0.3, Math.PI * 2);
          ctx.lineTo(l.x, l.y);
          ctx.fill();
        }
      },

      pointerDown(p) {
        drop(p.x, p.y, 26);
        env.sound.play('drip', { volume: 0.7 });
        env.caption('plip');
      },
      pointerMove(p) {
        if (p.down && (Math.abs(p.dx) > 2 || Math.abs(p.dy) > 2)) {
          drop(p.x, p.y, 8);
          if (Math.random() < 0.1) env.sound.play('splash', { volume: 0.25 });
        }
      },
      resize() { build(); },
      reset() { build(); },
      randomize() {
        const keys = ['lagoon', 'dusk', 'spring'];
        env.settings.tint = keys[Math.floor(Math.random() * keys.length)];
        for (let i = 0; i < 6; i++) {
          drop(Math.random() * env.width, Math.random() * env.height, 20);
        }
      },
    };
  },
};

export default toy;
