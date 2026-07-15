import type { ToyModule } from '../../types';
import { clamp, rand } from '../../engines/utils';

/** Grass Mowing — cut clean stripes through an overgrown lawn. */

const toy: ToyModule = {
  settings: [
    { key: 'mowerW', label: 'Mower width', type: 'range', min: 30, max: 80, default: 50 },
    { key: 'stripes', label: 'Stripe contrast', type: 'range', min: 0, max: 100, default: 60 },
  ],
  create(env) {
    const CELL = 14;
    let W = 0;
    let H = 0;
    let grass: Float32Array; // 1 = tall, 0 = cut
    let stripeDir: Int8Array; // -1/1 direction of the cut for striping
    let sway: Float32Array;
    let mower = { x: -100, y: -100, angle: 0, active: false };
    let clippings: { x: number; y: number; vx: number; vy: number; life: number }[] = [];
    let mowed = 0;
    let celebrated = false;
    let motorAt = 0;

    const build = () => {
      W = Math.ceil(env.width / CELL);
      H = Math.ceil(env.height / CELL);
      grass = new Float32Array(W * H).fill(1);
      stripeDir = new Int8Array(W * H);
      sway = new Float32Array(W * H);
      for (let i = 0; i < sway.length; i++) sway[i] = rand(Math.PI * 2);
      clippings = [];
      mowed = 0;
      celebrated = false;
    };
    build();
    env.setCursor('none');

    return {
      update(dt) {
        for (const c of [...clippings]) {
          c.vy += 500 * dt;
          c.x += c.vx * dt;
          c.y += c.vy * dt;
          c.life -= dt;
          if (c.life <= 0) clippings.splice(clippings.indexOf(c), 1);
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        const t = performance.now() * 0.002;
        const stripes = Number(env.settings.stripes) / 100;
        // Cells
        for (let y = 0; y < H; y++) {
          for (let x = 0; x < W; x++) {
            const i = y * W + x;
            const g = grass[i];
            if (g > 0.5) {
              // Tall grass with slight sway shading
              const s = Math.sin(t + sway[i]) * 4;
              ctx.fillStyle = `hsl(${100 + s} ${dark ? 36 : 48}% ${dark ? 26 : 38}%)`;
              ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
              // Blade tufts
              ctx.strokeStyle = `hsl(${104 + s} ${dark ? 40 : 52}% ${dark ? 34 : 46}%)`;
              ctx.lineWidth = 1.6;
              ctx.beginPath();
              const bx = x * CELL + CELL / 2;
              const by = y * CELL + CELL;
              ctx.moveTo(bx, by);
              ctx.quadraticCurveTo(bx + Math.sin(t + sway[i]) * 3, by - CELL * 0.7, bx + Math.sin(t + sway[i]) * 5, by - CELL);
              ctx.stroke();
            } else {
              // Cut lawn with striping by direction
              const dir = stripeDir[i];
              const lift = dir * stripes * 5;
              ctx.fillStyle = `hsl(105 ${dark ? 32 : 44}% ${(dark ? 32 : 48) + lift}%)`;
              ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
            }
          }
        }

        // Clippings
        ctx.fillStyle = dark ? '#7aa84e' : '#8fc45e';
        for (const c of clippings) {
          ctx.fillRect(c.x, c.y, 3, 2);
        }

        // Mower
        if (mower.x > -50) {
          const w = Number(env.settings.mowerW);
          ctx.save();
          ctx.translate(mower.x, mower.y);
          ctx.rotate(mower.angle);
          ctx.fillStyle = dark ? '#8d3a3a' : '#c0392b';
          ctx.beginPath();
          ctx.roundRect(-w / 2, -22, w, 36, 10);
          ctx.fill();
          ctx.fillStyle = '#2c2f36';
          ctx.beginPath();
          ctx.roundRect(-w / 2 + 4, 8, w - 8, 10, 5);
          ctx.fill();
          // Handle
          ctx.strokeStyle = dark ? '#c8ccd8' : '#5c6474';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(-w / 4, 14);
          ctx.lineTo(-w / 4 - 14, 48);
          ctx.moveTo(w / 4, 14);
          ctx.lineTo(w / 4 + 14, 48);
          ctx.stroke();
          ctx.restore();
        }

        // Progress
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.beginPath();
        ctx.roundRect(14, 12, 150, 22, 11);
        ctx.fill();
        ctx.fillStyle = '#a8e07a';
        ctx.beginPath();
        ctx.roundRect(17, 15, 144 * mowed, 16, 8);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = '700 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${Math.round(mowed * 100)}% mowed`, 89, 27);
        void width; void height;
      },

      pointerDown(p) {
        mower.active = true;
        mower.x = p.x;
        mower.y = p.y;
      },
      pointerMove(p) {
        if (!p.down) {
          mower.x = p.x;
          mower.y = p.y;
          return;
        }
        const speed = Math.hypot(p.dx, p.dy);
        if (speed > 0.5) mower.angle = Math.atan2(p.dy, p.dx) + Math.PI / 2;
        mower.x = p.x;
        mower.y = p.y;
        const w = Number(env.settings.mowerW);
        const rad = w / 2 / CELL;
        const cx = p.x / CELL;
        const cy = p.y / CELL;
        const dir: 1 | -1 = p.dx + p.dy >= 0 ? 1 : -1;
        let cut = 0;
        for (let y = Math.max(0, Math.floor(cy - rad)); y < Math.min(H, cy + rad); y++) {
          for (let x = Math.max(0, Math.floor(cx - rad)); x < Math.min(W, cx + rad); x++) {
            const i = y * W + x;
            if (grass[i] > 0.5 && Math.hypot(x - cx, y - cy) < rad) {
              grass[i] = 0;
              stripeDir[i] = dir;
              cut++;
              if (clippings.length < 90 && Math.random() < 0.3) {
                clippings.push({
                  x: x * CELL, y: y * CELL,
                  vx: rand(-60, 60), vy: rand(-120, -40),
                  life: rand(0.4, 0.9),
                });
              }
            }
          }
        }
        if (cut > 0) {
          const now = performance.now();
          if (now - motorAt > 300) {
            motorAt = now;
            env.sound.play('whoosh', { volume: 0.3, pitch: 0.5 });
            env.sound.play('scrape', { volume: 0.2, pitch: 1.6 });
            env.caption('mower whirring');
          }
          // update progress occasionally
          let tall = 0;
          for (let i = 0; i < grass.length; i += 3) if (grass[i] > 0.5) tall++;
          mowed = clamp(1 - tall / (grass.length / 3), 0, 1);
          if (mowed > 0.99 && !celebrated) {
            celebrated = true;
            env.complete('Lawn of the month! 🌱');
          }
        }
      },
      pointerUp() {
        mower.active = false;
      },
      resize() { build(); },
      reset() { build(); },
      randomize() {
        env.settings.mowerW = Math.round(rand(35, 80));
        env.settings.stripes = Math.round(rand(30, 100));
        build();
      },
      destroy() {
        env.setCursor('default');
      },
    };
  },
};

export default toy;
