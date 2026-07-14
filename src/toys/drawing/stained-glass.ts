import type { ToyModule } from '../../types';
import { getPalette, paletteOptions, TAU } from '../../engines/utils';

/** Stained Glass Maker — draw leading lines, then fill panels with light. */

const toy: ToyModule = {
  settings: [
    { key: 'palette', label: 'Glass palette', type: 'select', default: 'rainbow', options: paletteOptions },
    { key: 'color', label: 'Glass color', type: 'range', min: 0, max: 5, default: 0 },
    { key: 'leadWidth', label: 'Lead width', type: 'range', min: 3, max: 10, default: 5 },
    { key: 'mode', label: 'Tool', type: 'select', default: 'draw',
      options: [
        { value: 'draw', label: '✏️ Draw lines' },
        { value: 'fill', label: '🎨 Fill panels' },
      ] },
  ],
  create(env) {
    // Low-res region grid for flood fill.
    const scale = 4;
    let W = 0;
    let H = 0;
    let wall: Uint8Array; // 1 = lead line
    let fills: Int16Array; // -1 none, else color index
    let lines: HTMLCanvasElement;
    let linesCtx: CanvasRenderingContext2D;
    let last: { x: number; y: number } | null = null;
    let lightT = 0;
    let fillCount = 0;

    const build = () => {
      W = Math.ceil(env.width / scale);
      H = Math.ceil(env.height / scale);
      wall = new Uint8Array(W * H);
      fills = new Int16Array(W * H).fill(-1);
      lines = document.createElement('canvas');
      lines.width = env.width;
      lines.height = env.height;
      linesCtx = lines.getContext('2d')!;
      // Border lead
      for (let x = 0; x < W; x++) { wall[x] = 1; wall[(H - 1) * W + x] = 1; }
      for (let y = 0; y < H; y++) { wall[y * W] = 1; wall[y * W + W - 1] = 1; }
      fillCount = 0;
    };
    build();
    env.setCursor('crosshair');

    const markLine = (x1: number, y1: number, x2: number, y2: number) => {
      const lw = Number(env.settings.leadWidth);
      // Draw visible line
      linesCtx.strokeStyle = '#2b2a30';
      linesCtx.lineWidth = lw;
      linesCtx.lineCap = 'round';
      linesCtx.beginPath();
      linesCtx.moveTo(x1, y1);
      linesCtx.lineTo(x2, y2);
      linesCtx.stroke();
      // Mark wall cells along the segment
      const d = Math.hypot(x2 - x1, y2 - y1);
      const steps = Math.max(1, Math.ceil(d / scale));
      const rad = Math.max(1, Math.round(lw / scale));
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const gx = Math.floor((x1 + (x2 - x1) * t) / scale);
        const gy = Math.floor((y1 + (y2 - y1) * t) / scale);
        for (let oy = -rad; oy <= rad; oy++) {
          for (let ox = -rad; ox <= rad; ox++) {
            const x = gx + ox;
            const y = gy + oy;
            if (x >= 0 && x < W && y >= 0 && y < H) wall[y * W + x] = 1;
          }
        }
      }
    };

    const floodFill = (px: number, py: number) => {
      const sx = Math.floor(px / scale);
      const sy = Math.floor(py / scale);
      if (sx < 0 || sx >= W || sy < 0 || sy >= H || wall[sy * W + sx]) return;
      const color = Number(env.settings.color);
      const target = fills[sy * W + sx];
      if (target === color) return;
      const queue = [sy * W + sx];
      let filled = 0;
      const cap = W * H;
      while (queue.length && filled < cap) {
        const i = queue.pop()!;
        if (wall[i] || fills[i] === color) continue;
        if (fills[i] !== target) continue;
        fills[i] = color;
        filled++;
        const x = i % W;
        if (x > 0) queue.push(i - 1);
        if (x < W - 1) queue.push(i + 1);
        if (i - W >= 0) queue.push(i - W);
        if (i + W < W * H) queue.push(i + W);
      }
      if (filled > 4) {
        fillCount++;
        env.sound.play('chime', { volume: 0.4, pitch: 1 + color * 0.15 });
        env.caption('panel glows');
        env.vibrate(10);
        if (fillCount === 8) env.complete('Radiant! ⛪');
      }
    };

    return {
      update(dt) {
        lightT += dt;
      },

      render() {
        const { ctx, width, height } = env;
        // Dark backing
        ctx.fillStyle = '#1c1b22';
        ctx.fillRect(0, 0, width, height);
        // Filled panels with translucent glow
        const colors = getPalette(env.settings.palette);
        for (let y = 0; y < H; y++) {
          for (let x = 0; x < W; x++) {
            const f = fills[y * W + x];
            if (f >= 0 && !wall[y * W + x]) {
              ctx.fillStyle = colors[f % colors.length];
              ctx.globalAlpha = 0.75;
              ctx.fillRect(x * scale, y * scale, scale, scale);
            }
          }
        }
        ctx.globalAlpha = 1;
        // Moving light beam
        const lx = (Math.sin(lightT * 0.3) * 0.5 + 0.5) * width;
        const lg = ctx.createLinearGradient(lx - 160, 0, lx + 160, 0);
        lg.addColorStop(0, 'rgba(255,250,220,0)');
        lg.addColorStop(0.5, 'rgba(255,250,220,0.15)');
        lg.addColorStop(1, 'rgba(255,250,220,0)');
        ctx.fillStyle = lg;
        ctx.fillRect(0, 0, width, height);
        // Lead lines on top
        ctx.drawImage(lines, 0, 0);
        // Frame
        ctx.strokeStyle = '#3d3a42';
        ctx.lineWidth = 12;
        ctx.strokeRect(6, 6, width - 12, height - 12);

        // Color swatches
        const sw = 30;
        colors.slice(0, 6).forEach((c, i) => {
          const sx = width / 2 - (6 * sw) / 2 + i * sw;
          ctx.fillStyle = c;
          ctx.beginPath();
          ctx.roundRect(sx, height - 40, sw - 5, 24, 6);
          ctx.fill();
          if (i === Number(env.settings.color)) {
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 2.5;
            ctx.stroke();
          }
        });
        void TAU;
      },

      pointerDown(p) {
        // Swatch pick
        if (p.y > env.height - 46) {
          const sw = 30;
          const idx = Math.floor((p.x - (env.width / 2 - (6 * sw) / 2)) / sw);
          if (idx >= 0 && idx < 6) {
            env.settings.color = idx;
            env.sound.play('click', { volume: 0.4 });
            return;
          }
        }
        if (String(env.settings.mode) === 'fill') {
          floodFill(p.x, p.y);
        } else {
          last = { x: p.x, y: p.y };
        }
      },
      pointerMove(p) {
        if (!p.down || !last || String(env.settings.mode) !== 'draw') return;
        markLine(last.x, last.y, p.x, p.y);
        last = { x: p.x, y: p.y };
        if (Math.random() < 0.06) {
          env.sound.play('scrape', { volume: 0.12, pitch: 1.8 });
          env.caption('drawing lead line');
        }
      },
      pointerUp() {
        last = null;
      },
      resize() { build(); },
      reset() { build(); },
      randomize() {
        build();
        // Seed with a few random lines to divide the glass.
        for (let i = 0; i < 6; i++) {
          const x1 = Math.random() * env.width;
          const y1 = Math.random() * env.height;
          markLine(x1, y1, x1 + (Math.random() - 0.5) * env.width, y1 + (Math.random() - 0.5) * env.height);
        }
        const keys = paletteOptions.map((o) => o.value);
        env.settings.palette = keys[Math.floor(Math.random() * keys.length)];
      },
    };
  },
};

export default toy;
