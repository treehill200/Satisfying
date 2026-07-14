import type { ToyModule } from '../../types';
import { clamp } from '../../engines/utils';

/** Layered Sand Pour — a falling-sand automaton building striped art in a jar. */

const COLORS = ['#e8b04b', '#d96a6a', '#7fb56b', '#5f9dd9', '#a97ee0', '#e88ab5', '#f2f2f2', '#8a6f52'];

const toy: ToyModule = {
  settings: [
    { key: 'color', label: 'Sand color', type: 'select', default: '0',
      options: ['Gold', 'Coral', 'Moss', 'Sky', 'Violet', 'Pink', 'White', 'Earth']
        .map((l, i) => ({ value: String(i), label: l })) },
    { key: 'flow', label: 'Pour rate', type: 'range', min: 1, max: 8, default: 4 },
    { key: 'autoColor', label: 'Auto-change color', type: 'toggle', default: false },
  ],
  create(env) {
    const scale = 5;
    let W = 0;
    let H = 0;
    let grid: Uint8Array; // 0 empty, else color index + 1
    let jarL = 0;
    let jarR = 0;
    let jarT = 0;
    let jarB = 0;
    let pouring = false;
    let px = 0;
    let poursSinceSwitch = 0;
    let soundAt = 0;
    let off: HTMLCanvasElement;
    let offCtx: CanvasRenderingContext2D;
    let img: ImageData;
    let rgb: number[][] = [];

    const build = () => {
      W = Math.floor(env.width / scale);
      H = Math.floor(env.height / scale);
      grid = new Uint8Array(W * H);
      jarL = Math.floor(W * 0.22);
      jarR = Math.floor(W * 0.78);
      jarT = Math.floor(H * 0.22);
      jarB = H - 4;
      off = document.createElement('canvas');
      off.width = W;
      off.height = H;
      offCtx = off.getContext('2d')!;
      img = offCtx.createImageData(W, H);
      rgb = COLORS.map((c) => [
        parseInt(c.slice(1, 3), 16),
        parseInt(c.slice(3, 5), 16),
        parseInt(c.slice(5, 7), 16),
      ]);
    };
    build();
    env.setCursor('pointer');

    return {
      update(dt) {
        // Pour grains
        if (pouring) {
          const gx = clamp(Math.floor(px / scale), jarL + 1, jarR - 1);
          const rate = Number(env.settings.flow) * 2;
          const ci = (Number(env.settings.color) % COLORS.length) + 1;
          for (let k = 0; k < rate; k++) {
            const x = clamp(gx + Math.floor(Math.random() * 5) - 2, jarL + 1, jarR - 1);
            const y = jarT + 1 + Math.floor(Math.random() * 2);
            if (!grid[y * W + x]) grid[y * W + x] = ci;
          }
          const now = performance.now();
          if (now - soundAt > 300) {
            soundAt = now;
            env.sound.play('sand', { volume: 0.4 });
            env.caption('sand pouring');
          }
          if (env.settings.autoColor && ++poursSinceSwitch > 140) {
            poursSinceSwitch = 0;
            env.settings.color = String((Number(env.settings.color) + 1) % COLORS.length);
          }
        }
        // Falling sand simulation (bottom-up)
        const iterations = 2;
        for (let it = 0; it < iterations; it++) {
          for (let y = jarB - 1; y >= jarT; y--) {
            const leftFirst = Math.random() < 0.5;
            for (let x = jarL + 1; x < jarR; x++) {
              const i = y * W + x;
              const v = grid[i];
              if (!v) continue;
              const below = (y + 1) * W + x;
              if (y + 1 < jarB && !grid[below]) {
                grid[below] = v;
                grid[i] = 0;
                continue;
              }
              const d1 = leftFirst ? -1 : 1;
              const d2 = -d1;
              if (y + 1 < jarB && x + d1 > jarL && x + d1 < jarR && !grid[below + d1] && !grid[i + d1]) {
                grid[below + d1] = v;
                grid[i] = 0;
              } else if (y + 1 < jarB && x + d2 > jarL && x + d2 < jarR && !grid[below + d2] && !grid[i + d2]) {
                grid[below + d2] = v;
                grid[i] = 0;
              }
            }
          }
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        ctx.fillStyle = dark ? '#242028' : '#f0e9df';
        ctx.fillRect(0, 0, width, height);

        // Draw grid
        const data = img.data;
        data.fill(0);
        const bgDark = dark;
        for (let y = 0; y < H; y++) {
          for (let x = 0; x < W; x++) {
            const v = grid[y * W + x];
            const o = (y * W + x) * 4;
            const inJar = x >= jarL && x <= jarR && y >= jarT && y <= jarB;
            if (v) {
              const c = rgb[v - 1];
              const jitter = ((x * 7 + y * 13) % 5) - 2;
              data[o] = c[0] + jitter * 4;
              data[o + 1] = c[1] + jitter * 4;
              data[o + 2] = c[2] + jitter * 4;
              data[o + 3] = 255;
            } else if (inJar) {
              data[o] = bgDark ? 38 : 228;
              data[o + 1] = bgDark ? 38 : 232;
              data[o + 2] = bgDark ? 48 : 238;
              data[o + 3] = 255;
            }
          }
        }
        offCtx.putImageData(img, 0, 0);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(off, 0, 0, W * scale, H * scale);
        ctx.imageSmoothingEnabled = true;

        // Jar outline
        ctx.strokeStyle = dark ? 'rgba(255,255,255,0.4)' : 'rgba(70,60,80,0.5)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(jarL * scale, jarT * scale - 16);
        ctx.lineTo(jarL * scale, jarB * scale);
        ctx.lineTo(jarR * scale + scale, jarB * scale);
        ctx.lineTo(jarR * scale + scale, jarT * scale - 16);
        ctx.stroke();

        // Funnel indicator at pour position
        if (pouring) {
          const c = COLORS[Number(env.settings.color) % COLORS.length];
          ctx.fillStyle = c;
          const sx = clamp(px, (jarL + 1) * scale, (jarR - 1) * scale);
          ctx.fillRect(sx - 2, 10, 4, jarT * scale - 8);
        }
        // Color swatch preview
        ctx.fillStyle = COLORS[Number(env.settings.color) % COLORS.length];
        ctx.beginPath();
        ctx.arc(26, 26, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.25)';
        ctx.lineWidth = 2;
        ctx.stroke();
      },

      pointerDown(p) {
        pouring = true;
        px = p.x;
      },
      pointerMove(p) {
        px = p.x;
      },
      pointerUp() {
        pouring = false;
      },
      resize() { build(); },
      reset() { build(); },
      randomize() {
        env.settings.color = String(Math.floor(Math.random() * COLORS.length));
        env.settings.autoColor = Math.random() < 0.5;
      },
    };
  },
};

export default toy;
