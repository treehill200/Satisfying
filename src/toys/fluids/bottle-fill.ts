import type { ToyModule } from '../../types';
import { clamp, rand } from '../../engines/utils';

/** Bottle Filling — fill each bottle exactly to the line without spilling. */

interface Bottle {
  x: number;
  w: number;
  h: number;
  fill: number; // 0..1
  target: number; // 0..1
  scored: boolean;
  score: number; // 0..1 accuracy
  hue: number;
}

const toy: ToyModule = {
  settings: [
    { key: 'count', label: 'Bottles', type: 'range', min: 2, max: 6, default: 4 },
    { key: 'speed', label: 'Pour speed', type: 'range', min: 20, max: 100, default: 55 },
    { key: 'tolerance', label: 'Forgiveness', type: 'range', min: 2, max: 12, default: 6 },
  ],
  create(env) {
    let bottles: Bottle[] = [];
    let pourX = 0.5;
    let pouring = false;
    let spill = 0;
    let doneShown = false;
    let soundAt = 0;

    const build = () => {
      bottles = [];
      const n = Number(env.settings.count);
      const bw = Math.min(90, (env.width - 80) / n - 20);
      for (let i = 0; i < n; i++) {
        bottles.push({
          x: env.width * ((i + 0.5) / n),
          w: bw,
          h: Math.min(env.height * 0.45, 260),
          fill: 0,
          target: rand(0.45, 0.9),
          scored: false,
          score: 0,
          hue: 15 + i * 47,
        });
      }
      spill = 0;
      doneShown = false;
    };
    build();
    env.setCursor('pointer');

    const bottleAt = (x: number) => bottles.find((b) => Math.abs(b.x - x) < b.w / 2 + 8);

    return {
      update(dt) {
        if (pouring) {
          const b = bottleAt(pourX * env.width);
          const rate = (Number(env.settings.speed) / 100) * 0.55 * dt;
          if (b) {
            b.fill = clamp(b.fill + rate, 0, 1.08);
            if (b.fill > 1.02) spill += dt;
            const now = performance.now();
            if (now - soundAt > 300) {
              soundAt = now;
              env.sound.play('splash', { volume: 0.3, pitch: 0.7 + b.fill * 0.8 });
              env.caption('water filling');
            }
          } else {
            spill += dt;
          }
        } else {
          // Score bottles when pour stops.
          const tol = Number(env.settings.tolerance) / 100;
          for (const b of bottles) {
            if (!b.scored && b.fill > 0.05) {
              const err = Math.abs(b.fill - b.target);
              if (err < tol) {
                b.scored = true;
                b.score = 1 - err / tol;
                env.sound.play('ding', { volume: 0.6, pitch: 1 + b.score * 0.4 });
              }
            }
          }
          if (!doneShown && bottles.every((b) => b.scored)) {
            doneShown = true;
            const avg = bottles.reduce((s, b) => s + b.score, 0) / bottles.length;
            env.complete(avg > 0.75 ? 'Perfect pours! 🏆' : 'All bottles filled! 🍾');
          }
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        ctx.fillStyle = dark ? '#22242c' : '#eef0ee';
        ctx.fillRect(0, 0, width, height);
        // Counter surface
        const floorY = height - 60;
        ctx.fillStyle = dark ? '#2f3038' : '#ddd8ce';
        ctx.fillRect(0, floorY, width, 60);

        // Tap rail + spout
        ctx.fillStyle = dark ? '#4a4c58' : '#aab0b8';
        ctx.fillRect(0, 18, width, 10);
        const sx = pourX * width;
        ctx.fillStyle = dark ? '#697080' : '#8792a0';
        ctx.beginPath();
        ctx.roundRect(sx - 16, 14, 32, 34, 8);
        ctx.fill();

        // Stream
        if (pouring) {
          ctx.fillStyle = 'rgba(120,190,235,0.85)';
          ctx.fillRect(sx - 4, 46, 8, floorY - 46);
        }

        for (const b of bottles) {
          const bx = b.x - b.w / 2;
          const by = floorY - b.h;
          // Water inside
          const wh = b.h * Math.min(1, b.fill);
          ctx.fillStyle = `hsla(${b.hue}, 65%, 60%, 0.75)`;
          ctx.beginPath();
          ctx.roundRect(bx + 4, floorY - wh, b.w - 8, wh, b.fill >= 1 ? 8 : [0, 0, 10, 10]);
          ctx.fill();
          // Overfill foam
          if (b.fill > 1) {
            ctx.fillStyle = 'rgba(255,255,255,0.8)';
            ctx.beginPath();
            ctx.ellipse(b.x, by - 4, b.w * 0.45, 7, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          // Glass
          ctx.strokeStyle = dark ? 'rgba(220,230,245,0.55)' : 'rgba(90,105,125,0.65)';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(bx, by);
          ctx.lineTo(bx, floorY - 6);
          ctx.quadraticCurveTo(bx, floorY, bx + 8, floorY);
          ctx.lineTo(bx + b.w - 8, floorY);
          ctx.quadraticCurveTo(bx + b.w, floorY, bx + b.w, floorY - 6);
          ctx.lineTo(bx + b.w, by);
          ctx.stroke();
          // Target line
          const ty = floorY - b.h * b.target;
          ctx.strokeStyle = b.scored ? '#5fc98e' : dark ? '#f2b555' : '#e08a2c';
          ctx.setLineDash([6, 4]);
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(bx - 8, ty);
          ctx.lineTo(bx + b.w + 8, ty);
          ctx.stroke();
          ctx.setLineDash([]);
          if (b.scored) {
            ctx.font = '900 18px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillStyle = '#5fc98e';
            ctx.fillText(b.score > 0.8 ? '★' : '✓', b.x, by - 14);
          }
        }

        // Spill meter
        if (spill > 0.05) {
          ctx.fillStyle = dark ? '#e08a8a' : '#c05555';
          ctx.font = '700 13px system-ui, sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText(`spilled ${(spill * 10).toFixed(1)}`, 16, height - 22);
        }
      },

      pointerDown(p) {
        pouring = true;
        pourX = clamp(p.x / env.width, 0.03, 0.97);
      },
      pointerMove(p) {
        pourX = clamp(p.x / env.width, 0.03, 0.97);
      },
      pointerUp() {
        pouring = false;
      },
      resize() { build(); },
      settingChanged(key) {
        if (key === 'count') build();
      },
      reset() { build(); },
      randomize() {
        env.settings.count = Math.floor(rand(2, 7));
        build();
      },
    };
  },
};

export default toy;
