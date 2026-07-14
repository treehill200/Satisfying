import type { ToyModule } from '../../types';
import { rand, seededRandom, TAU } from '../../engines/utils';

/** Ball Bearing Maze — tilt the board to roll steel balls into the holes. */

interface Wall {
  x: number; y: number; w: number; h: number;
}

const toy: ToyModule = {
  settings: [
    { key: 'balls', label: 'Balls', type: 'range', min: 1, max: 6, default: 3 },
    { key: 'sensitivity', label: 'Tilt sensitivity', type: 'range', min: 20, max: 100, default: 55 },
    { key: 'walls', label: 'Maze density', type: 'range', min: 4, max: 14, default: 8 },
  ],
  create(env) {
    let walls: Wall[] = [];
    let holes: { x: number; y: number; filled: boolean }[] = [];
    let balls: { x: number; y: number; vx: number; vy: number; done: boolean }[] = [];
    let tilt = { x: 0, y: 0 };
    let dragStart: { x: number; y: number } | null = null;
    let celebrated = false;
    const R = 11;

    const build = () => {
      const seed = Math.floor(Math.random() * 1e9);
      const rnd = seededRandom(seed);
      walls = [];
      const n = Number(env.settings.walls);
      for (let i = 0; i < n; i++) {
        const horizontal = rnd() < 0.5;
        walls.push({
          x: 30 + rnd() * (env.width - 200),
          y: 60 + rnd() * (env.height - 160),
          w: horizontal ? 80 + rnd() * 160 : 12,
          h: horizontal ? 12 : 60 + rnd() * 120,
        });
      }
      holes = [];
      const ballCount = Number(env.settings.balls);
      for (let i = 0; i < ballCount; i++) {
        holes.push({
          x: 50 + rnd() * (env.width - 100),
          y: env.height * 0.5 + rnd() * (env.height * 0.4),
          filled: false,
        });
      }
      balls = Array.from({ length: ballCount }, (_, i) => ({
        x: 40 + i * 34,
        y: 40,
        vx: 0,
        vy: 0,
        done: false,
      }));
      tilt = { x: 0, y: 0 };
      celebrated = false;
    };
    build();
    env.setCursor('grab');

    return {
      update(dt) {
        const sens = Number(env.settings.sensitivity) * 14;
        for (const b of balls) {
          if (b.done) continue;
          b.vx += tilt.x * sens * dt;
          b.vy += tilt.y * sens * dt;
          b.vx *= 0.99;
          b.vy *= 0.99;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          // Bounds
          if (b.x < R + 14) { b.x = R + 14; b.vx = Math.abs(b.vx) * 0.4; }
          if (b.x > env.width - R - 14) { b.x = env.width - R - 14; b.vx = -Math.abs(b.vx) * 0.4; }
          if (b.y < R + 14) { b.y = R + 14; b.vy = Math.abs(b.vy) * 0.4; }
          if (b.y > env.height - R - 14) { b.y = env.height - R - 14; b.vy = -Math.abs(b.vy) * 0.4; }
          // Walls
          for (const w of walls) {
            const nx = Math.max(w.x, Math.min(w.x + w.w, b.x));
            const ny = Math.max(w.y, Math.min(w.y + w.h, b.y));
            const dx = b.x - nx;
            const dy = b.y - ny;
            const d = Math.hypot(dx, dy);
            if (d < R && d > 0.001) {
              b.x = nx + (dx / d) * R;
              b.y = ny + (dy / d) * R;
              const dot = b.vx * (dx / d) + b.vy * (dy / d);
              if (dot < 0) {
                b.vx -= 1.4 * dot * (dx / d);
                b.vy -= 1.4 * dot * (dy / d);
                if (Math.abs(dot) > 80) {
                  env.sound.play('clack', { volume: Math.min(0.4, Math.abs(dot) * 0.002), pitch: 1.6 });
                }
              }
            }
          }
          // Holes
          for (const h of holes) {
            if (h.filled) continue;
            const d = Math.hypot(b.x - h.x, b.y - h.y);
            if (d < 15) {
              b.vx += ((h.x - b.x) / d) * 800 * dt;
              b.vy += ((h.y - b.y) / d) * 800 * dt;
              if (d < 6 && Math.hypot(b.vx, b.vy) < 260) {
                b.done = true;
                h.filled = true;
                env.sound.play('thud', { volume: 0.6, pitch: 1.3 });
                env.sound.play('ding', { volume: 0.4 });
                env.caption('ball drops in!');
                env.vibrate(25);
              }
            }
          }
          // Ball-ball
          for (const o of balls) {
            if (o === b || o.done) continue;
            const dx = o.x - b.x;
            const dy = o.y - b.y;
            const d = Math.hypot(dx, dy);
            if (d < R * 2 && d > 0.001) {
              const push = (R * 2 - d) / 2;
              b.x -= (dx / d) * push;
              b.y -= (dy / d) * push;
              o.x += (dx / d) * push;
              o.y += (dy / d) * push;
            }
          }
        }
        if (!celebrated && balls.length && balls.every((b) => b.done)) {
          celebrated = true;
          env.complete('Maze mastered! 🎯');
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        // Board with tilt shading
        const g = ctx.createLinearGradient(
          width / 2 - tilt.x * 200, height / 2 - tilt.y * 200,
          width / 2 + tilt.x * 200, height / 2 + tilt.y * 200
        );
        g.addColorStop(0, dark ? '#4a3c2a' : '#d8b888');
        g.addColorStop(1, dark ? '#382c1e' : '#c0a070');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, width, height);
        // Rim
        ctx.strokeStyle = dark ? '#5c4a32' : '#a8854e';
        ctx.lineWidth = 16;
        ctx.strokeRect(8, 8, width - 16, height - 16);

        // Holes
        for (const h of holes) {
          const hg = ctx.createRadialGradient(h.x, h.y, 1, h.x, h.y, 15);
          hg.addColorStop(0, '#0c0a08');
          hg.addColorStop(0.8, '#1e180f');
          hg.addColorStop(1, 'rgba(30,24,15,0)');
          ctx.fillStyle = hg;
          ctx.beginPath();
          ctx.arc(h.x, h.y, 16, 0, TAU);
          ctx.fill();
          if (h.filled) {
            ctx.fillStyle = '#8a94a4';
            ctx.beginPath();
            ctx.arc(h.x, h.y, 8, 0, TAU);
            ctx.fill();
          }
        }
        // Walls
        for (const w of walls) {
          ctx.fillStyle = dark ? '#5f4c34' : '#a8814e';
          ctx.beginPath();
          ctx.roundRect(w.x, w.y, w.w, w.h, 5);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.16)';
          ctx.beginPath();
          ctx.roundRect(w.x, w.y, w.w, 4, 2);
          ctx.fill();
        }
        // Balls
        for (const b of balls) {
          if (b.done) continue;
          ctx.fillStyle = 'rgba(0,0,0,0.25)';
          ctx.beginPath();
          ctx.ellipse(b.x + 3, b.y + 4, R, R * 0.8, 0, 0, TAU);
          ctx.fill();
          const bg2 = ctx.createRadialGradient(b.x - 4, b.y - 4, 1, b.x, b.y, R);
          bg2.addColorStop(0, '#ffffff');
          bg2.addColorStop(0.4, '#c0c8d4');
          bg2.addColorStop(1, '#6a7484');
          ctx.fillStyle = bg2;
          ctx.beginPath();
          ctx.arc(b.x, b.y, R, 0, TAU);
          ctx.fill();
        }
        // Tilt indicator
        ctx.strokeStyle = 'rgba(0,0,0,0.3)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(width - 44, 44, 20, 0, TAU);
        ctx.stroke();
        ctx.fillStyle = dark ? '#f2d060' : '#7a5c28';
        ctx.beginPath();
        ctx.arc(width - 44 + tilt.x * 16, 44 + tilt.y * 16, 5, 0, TAU);
        ctx.fill();
      },

      pointerDown(p) {
        dragStart = { x: p.x, y: p.y };
        env.setCursor('grabbing');
      },
      pointerMove(p) {
        if (!dragStart || !p.down) return;
        tilt.x = Math.max(-1, Math.min(1, (p.x - dragStart.x) / 120));
        tilt.y = Math.max(-1, Math.min(1, (p.y - dragStart.y) / 120));
      },
      pointerUp() {
        dragStart = null;
        tilt = { x: 0, y: 0 };
        env.setCursor('grab');
      },
      settingChanged() { build(); },
      resize() { build(); },
      reset() { build(); },
      randomize() {
        env.settings.walls = Math.floor(rand(4, 15));
        env.settings.balls = Math.floor(rand(1, 7));
        build();
      },
    };
  },
};

export default toy;
