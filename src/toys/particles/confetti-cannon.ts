import type { ToyModule } from '../../types';
import { getPalette, paletteOptions, rand, TAU } from '../../engines/utils';

/** Confetti Cannon — blast confetti, then steer it with wind or vacuum it up. */

interface Confetto {
  x: number; y: number;
  vx: number; vy: number;
  rot: number; vrot: number;
  w: number; h: number;
  color: string;
  flutter: number;
  settled: boolean;
}

const toy: ToyModule = {
  settings: [
    { key: 'wind', label: 'Wind', type: 'range', min: -100, max: 100, default: 0 },
    { key: 'gravity', label: 'Gravity', type: 'range', min: 10, max: 100, default: 55 },
    { key: 'burst', label: 'Burst size', type: 'range', min: 20, max: 120, default: 60 },
    { key: 'palette', label: 'Colors', type: 'select', default: 'rainbow', options: paletteOptions },
    { key: 'vacuum', label: 'Vacuum mode', type: 'toggle', default: false },
  ],
  create(env) {
    let confetti: Confetto[] = [];
    const maxConfetti = Math.floor(900 * env.quality);
    let cannonAngle = -Math.PI / 4;
    let vac = { x: 0, y: 0, on: false };
    let fired = 0;

    const cannonPos = () => ({ x: 46, y: env.height - 46 });

    env.setCursor('pointer');

    const fire = (targetX: number, targetY: number) => {
      const c = cannonPos();
      cannonAngle = Math.atan2(targetY - c.y, targetX - c.x);
      const colors = getPalette(env.settings.palette);
      const n = Math.floor(Number(env.settings.burst) * env.quality);
      const power = rand(560, 760);
      for (let i = 0; i < n; i++) {
        if (confetti.length >= maxConfetti) confetti.shift();
        const spread = rand(-0.3, 0.3);
        const v = power * rand(0.5, 1.1);
        confetti.push({
          x: c.x + Math.cos(cannonAngle) * 40,
          y: c.y + Math.sin(cannonAngle) * 40,
          vx: Math.cos(cannonAngle + spread) * v,
          vy: Math.sin(cannonAngle + spread) * v,
          rot: rand(TAU),
          vrot: rand(-12, 12),
          w: rand(6, 12),
          h: rand(4, 8),
          color: colors[Math.floor(rand(colors.length))],
          flutter: rand(TAU),
          settled: false,
        });
      }
      fired++;
      env.sound.play('pop', { volume: 0.9, pitch: 0.6 });
      env.sound.play('whoosh', { volume: 0.4, pitch: 1.6 });
      env.caption('confetti blast!');
      env.vibrate(30);
      if (fired === 10) env.complete('Party legend! 🎉');
    };

    return {
      update(dt) {
        const wind = Number(env.settings.wind) * 1.4;
        const g = Number(env.settings.gravity) * 8;
        const vacuumOn = Boolean(env.settings.vacuum) && vac.on;
        for (const c of [...confetti]) {
          if (vacuumOn) {
            const dx = vac.x - c.x;
            const dy = vac.y - c.y;
            const d = Math.hypot(dx, dy);
            if (d < 26) {
              confetti.splice(confetti.indexOf(c), 1);
              if (Math.random() < 0.2) env.sound.play('pop', { volume: 0.25, pitch: 2 });
              continue;
            }
            if (d < 220) {
              const f = (1 - d / 220) * 2600;
              c.vx += (dx / d) * f * dt;
              c.vy += (dy / d) * f * dt;
              c.settled = false;
            }
          }
          if (c.settled && !vacuumOn) continue;
          c.flutter += dt * 8;
          c.vx += wind * dt + Math.sin(c.flutter) * 14 * dt;
          c.vy += g * dt;
          c.vx *= 0.985;
          c.vy *= 0.985;
          c.x += c.vx * dt;
          c.y += c.vy * dt;
          c.rot += c.vrot * dt;
          if (c.y > env.height - 8) {
            c.y = env.height - 8;
            c.vy = 0;
            c.vx *= 0.85;
            if (Math.abs(c.vx) < 6) c.settled = true;
          }
          if (c.x < -30) c.x = env.width + 20;
          if (c.x > env.width + 30) c.x = -20;
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        ctx.fillStyle = dark ? '#232030' : '#f3edf5';
        ctx.fillRect(0, 0, width, height);

        for (const c of confetti) {
          ctx.save();
          ctx.translate(c.x, c.y);
          ctx.rotate(c.rot);
          ctx.scale(1, 0.35 + Math.abs(Math.sin(c.flutter)) * 0.65);
          ctx.fillStyle = c.color;
          ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
          ctx.restore();
        }

        // Cannon
        const cp = cannonPos();
        ctx.save();
        ctx.translate(cp.x, cp.y);
        ctx.rotate(cannonAngle);
        ctx.fillStyle = dark ? '#8a80a0' : '#6a6080';
        ctx.beginPath();
        ctx.roundRect(-8, -14, 52, 28, 8);
        ctx.fill();
        ctx.fillStyle = '#f2b544';
        ctx.beginPath();
        ctx.roundRect(38, -16, 10, 32, 4);
        ctx.fill();
        ctx.restore();
        ctx.fillStyle = dark ? '#5c5470' : '#8d84a0';
        ctx.beginPath();
        ctx.arc(cp.x, cp.y, 17, 0, TAU);
        ctx.fill();

        // Vacuum indicator
        if (env.settings.vacuum && vac.on) {
          ctx.strokeStyle = 'rgba(120,190,255,0.5)';
          ctx.lineWidth = 2;
          for (let i = 0; i < 3; i++) {
            ctx.beginPath();
            ctx.arc(vac.x, vac.y, 60 - ((performance.now() * 0.08 + i * 20) % 60), 0, TAU);
            ctx.stroke();
          }
        }

        ctx.fillStyle = dark ? '#b8b2c2' : '#7a7288';
        ctx.font = '700 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(
          env.settings.vacuum ? 'hold to vacuum the confetti' : 'tap anywhere to fire the cannon',
          width / 2, 26
        );
      },

      pointerDown(p) {
        if (env.settings.vacuum) {
          vac = { x: p.x, y: p.y, on: true };
          env.sound.play('whoosh', { volume: 0.3, pitch: 0.5 });
        } else {
          fire(p.x, p.y);
        }
      },
      pointerMove(p) {
        vac.x = p.x;
        vac.y = p.y;
        if (!p.down) {
          const c = cannonPos();
          cannonAngle = Math.atan2(p.y - c.y, p.x - c.x);
        }
      },
      pointerUp() {
        vac.on = false;
      },
      reset() {
        confetti = [];
        fired = 0;
      },
      randomize() {
        env.settings.wind = Math.round(rand(-90, 90));
        env.settings.gravity = Math.round(rand(15, 90));
        const keys = paletteOptions.map((o) => o.value);
        env.settings.palette = keys[Math.floor(Math.random() * keys.length)];
        fire(rand(env.width * 0.4, env.width), rand(0, env.height * 0.5));
      },
    };
  },
};

export default toy;
