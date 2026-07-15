import type { ToyModule } from '../../types';
import { rand, TAU } from '../../engines/utils';

/** Pebble Stacking — balance river stones into a quiet little tower. */

interface Pebble {
  x: number;
  y: number;
  w: number;
  h: number;
  rot: number;
  hue: number;
  stacked: boolean;
  falling: boolean;
  vx: number;
  vy: number;
  vrot: number;
}

const toy: ToyModule = {
  settings: [
    { key: 'pebbles', label: 'Pebbles', type: 'range', min: 5, max: 12, default: 8 },
    { key: 'forgiveness', label: 'Balance forgiveness', type: 'range', min: 10, max: 60, default: 32 },
  ],
  create(env) {
    let pebbles: Pebble[] = [];
    let stack: Pebble[] = [];
    let grabbed: Pebble | null = null;
    let best = 0;
    let toppling = false;

    const groundY = () => env.height - 46;

    const build = () => {
      const n = Number(env.settings.pebbles);
      pebbles = Array.from({ length: n }, (_, i) => {
        const w = rand(46, 100) * (1 - i / (n * 2.4));
        return {
          x: 50 + (i % 4) * ((env.width - 100) / 3.4),
          y: groundY() - 14 - Math.floor(i / 4) * 42,
          w,
          h: w * rand(0.34, 0.5),
          rot: rand(-0.14, 0.14),
          hue: rand(190, 260),
          stacked: false,
          falling: false,
          vx: 0, vy: 0, vrot: 0,
        };
      });
      stack = [];
      toppling = false;
    };
    build();
    env.setCursor('grab');

    const stackTopY = () => {
      let y = groundY();
      for (const p of stack) y -= p.h * 0.92;
      return y;
    };

    const topple = () => {
      toppling = true;
      env.sound.play('crumble', { volume: 0.8 });
      env.sound.play('thud', { volume: 0.7 });
      env.caption('the tower tumbles!');
      env.vibrate(50);
      for (const p of stack) {
        p.falling = true;
        p.stacked = false;
        p.vx = rand(-120, 120);
        p.vy = rand(-140, -30);
        p.vrot = rand(-5, 5);
      }
      stack = [];
      setTimeout(() => { toppling = false; }, 1200);
    };

    return {
      update(dt) {
        for (const p of pebbles) {
          if (!p.falling) continue;
          p.vy += 1100 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.rot += p.vrot * dt;
          if (p.y > groundY() - p.h / 2) {
            p.y = groundY() - p.h / 2;
            p.vy *= -0.25;
            p.vx *= 0.7;
            p.vrot *= 0.5;
            if (Math.abs(p.vy) < 20) {
              p.falling = false;
              p.vx = p.vy = p.vrot = 0;
            }
          }
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        // Riverside scene
        const bg = ctx.createLinearGradient(0, 0, 0, height);
        bg.addColorStop(0, dark ? '#1e2836' : '#c2dcea');
        bg.addColorStop(0.7, dark ? '#28303e' : '#dceae2');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, width, height);
        // Water strip behind
        ctx.fillStyle = dark ? 'rgba(70,110,150,0.4)' : 'rgba(110,165,200,0.5)';
        ctx.fillRect(0, height * 0.5, width, 40);
        ctx.fillStyle = 'rgba(255,255,255,0.2)';
        for (let i = 0; i < 6; i++) {
          ctx.fillRect(((i * 173 + performance.now() * 0.02) % width), height * 0.5 + 8 + (i % 3) * 10, 40, 3);
        }
        // Ground
        ctx.fillStyle = dark ? '#3a3630' : '#c9b896';
        ctx.fillRect(0, groundY(), width, height - groundY());

        // Stack marker
        ctx.strokeStyle = dark ? 'rgba(255,255,255,0.14)' : 'rgba(90,70,40,0.25)';
        ctx.setLineDash([4, 8]);
        ctx.beginPath();
        ctx.moveTo(width / 2, groundY());
        ctx.lineTo(width / 2, stackTopY() - 60);
        ctx.stroke();
        ctx.setLineDash([]);

        // Pebbles (stack first, then loose)
        const drawPebble = (p: Pebble) => {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = 'rgba(0,0,0,0.18)';
          ctx.beginPath();
          ctx.ellipse(3, p.h * 0.44, p.w * 0.5, p.h * 0.24, 0, 0, TAU);
          ctx.fill();
          const g = ctx.createRadialGradient(-p.w * 0.16, -p.h * 0.2, 2, 0, 0, p.w * 0.6);
          g.addColorStop(0, `hsl(${p.hue} 10% ${dark ? 58 : 70}%)`);
          g.addColorStop(1, `hsl(${p.hue} 14% ${dark ? 36 : 48}%)`);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.ellipse(0, 0, p.w / 2, p.h / 2, 0, 0, TAU);
          ctx.fill();
          // Speckles
          ctx.fillStyle = 'rgba(255,255,255,0.16)';
          for (let i = 0; i < 4; i++) {
            ctx.beginPath();
            ctx.arc((i - 1.5) * p.w * 0.16, ((i * 13) % 5 - 2) * p.h * 0.09, 1.8, 0, TAU);
            ctx.fill();
          }
          ctx.restore();
        };
        for (const p of stack) drawPebble(p);
        for (const p of pebbles) if (!p.stacked && p !== grabbed) drawPebble(p);
        if (grabbed) drawPebble(grabbed);

        ctx.fillStyle = dark ? '#c8c2b8' : '#5c564c';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`tower: ${stack.length} · best: ${best}`, width / 2, 30);
        if (toppling) {
          ctx.font = '900 24px system-ui, sans-serif';
          ctx.fillStyle = '#e08a5c';
          ctx.fillText('whoops!', width / 2, 60);
        }
      },

      pointerDown(p) {
        for (let i = pebbles.length - 1; i >= 0; i--) {
          const pb = pebbles[i];
          if (pb.stacked) continue;
          if (Math.abs(p.x - pb.x) < pb.w / 2 + 10 && Math.abs(p.y - pb.y) < pb.h / 2 + 14) {
            grabbed = pb;
            pb.falling = false;
            env.sound.play('tap', { volume: 0.4, pitch: 0.7 });
            env.setCursor('grabbing');
            return;
          }
        }
      },
      pointerMove(p) {
        if (grabbed && p.down) {
          grabbed.x = p.x;
          grabbed.y = p.y;
          grabbed.rot = Math.max(-0.4, Math.min(0.4, p.dx * 0.02 + grabbed.rot * 0.9));
        }
      },
      pointerUp() {
        if (!grabbed) return;
        const pb = grabbed;
        grabbed = null;
        env.setCursor('grab');
        const topY = stackTopY();
        const cx = env.width / 2;
        // Dropped near the top of the stack?
        if (Math.abs(pb.y - topY) < 60 && Math.abs(pb.x - cx) < 90) {
          const forgiveness = Number(env.settings.forgiveness);
          const prev = stack[stack.length - 1];
          const offset = prev ? Math.abs(pb.x - prev.x) : Math.abs(pb.x - cx);
          const sizePenalty = prev && pb.w > prev.w * 1.3 ? 20 : 0;
          if (offset + sizePenalty > forgiveness + pb.w * 0.24) {
            topple();
            pb.falling = true;
            return;
          }
          pb.stacked = true;
          pb.x = prev ? prev.x + (pb.x - prev.x) * 0.5 : cx;
          pb.y = topY - pb.h * 0.46;
          pb.rot *= 0.4;
          stack.push(pb);
          best = Math.max(best, stack.length);
          env.sound.play('clack', { volume: 0.55, pitch: 0.7 + stack.length * 0.06 });
          env.caption('pebble settles');
          env.vibrate(12);
          if (stack.length === 7) env.complete('Seven stones balanced! 🗿');
        } else {
          pb.falling = true;
        }
      },
      resize() { build(); },
      settingChanged(key) {
        if (key === 'pebbles') build();
      },
      reset() {
        build();
        best = 0;
      },
      randomize() {
        env.settings.pebbles = Math.floor(rand(5, 13));
        build();
      },
    };
  },
};

export default toy;
