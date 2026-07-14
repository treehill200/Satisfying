import type { ToyModule } from '../../types';
import { damp, rand, TAU } from '../../engines/utils';

/** Balance Builder — stack weights on a seesaw into perfect equilibrium. */

interface Weight {
  mass: number; // 1..5
  x: number; // world position (free) or beam offset (placed)
  y: number;
  placed: boolean;
  beamOffset: number;
  hue: number;
}

const toy: ToyModule = {
  settings: [
    { key: 'weights', label: 'Weights', type: 'range', min: 3, max: 8, default: 5 },
    { key: 'tolerance', label: 'Balance tolerance', type: 'range', min: 2, max: 15, default: 6 },
  ],
  create(env) {
    let weights: Weight[] = [];
    let angle = 0;
    let angleVel = 0;
    let grabbed: Weight | null = null;
    let celebrated = false;
    let balanceTimer = 0;

    const pivot = () => ({ x: env.width / 2, y: env.height * 0.55 });
    const beamHalf = () => Math.min(env.width * 0.36, 300);

    const build = () => {
      const n = Number(env.settings.weights);
      weights = Array.from({ length: n }, (_, i) => ({
        mass: 1 + (i % 5),
        x: env.width * ((i + 0.5) / n),
        y: env.height * 0.88,
        placed: false,
        beamOffset: 0,
        hue: (i * 67) % 360,
      }));
      angle = 0;
      angleVel = 0;
      celebrated = false;
      balanceTimer = 0;
    };
    build();
    env.setCursor('grab');

    return {
      update(dt) {
        // Torque from placed weights
        let torque = 0;
        for (const w of weights) {
          if (w.placed) torque += w.mass * w.beamOffset;
        }
        const target = Math.max(-0.35, Math.min(0.35, torque * 0.00045));
        angleVel += (target - angle) * 6 * dt;
        angleVel *= 0.92;
        angle += angleVel;
        angle = damp(angle, target, 3, dt);

        // Balanced check
        const placedCount = weights.filter((w) => w.placed).length;
        const tol = Number(env.settings.tolerance) * 0.004;
        if (placedCount === weights.length && Math.abs(angle) < tol && !grabbed) {
          balanceTimer += dt;
          if (balanceTimer > 1.2 && !celebrated) {
            celebrated = true;
            env.complete('Perfect equilibrium! ⚖️');
          }
        } else {
          balanceTimer = 0;
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        ctx.fillStyle = dark ? '#242230' : '#f0ebe0';
        ctx.fillRect(0, 0, width, height);
        const pv = pivot();
        const half = beamHalf();

        // Pivot stand
        ctx.fillStyle = dark ? '#5c5468' : '#8d8578';
        ctx.beginPath();
        ctx.moveTo(pv.x - 34, height * 0.8);
        ctx.lineTo(pv.x, pv.y);
        ctx.lineTo(pv.x + 34, height * 0.8);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.roundRect(pv.x - 70, height * 0.8, 140, 16, 8);
        ctx.fill();

        // Beam
        ctx.save();
        ctx.translate(pv.x, pv.y);
        ctx.rotate(angle);
        ctx.fillStyle = dark ? '#8d7a54' : '#b08d54';
        ctx.beginPath();
        ctx.roundRect(-half, -9, half * 2, 18, 9);
        ctx.fill();
        // Tick marks
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        for (let o = -half + 30; o < half; o += 60) {
          ctx.fillRect(o - 1.5, -9, 3, 18);
        }
        // Placed weights ride the beam
        for (const w of weights) {
          if (!w.placed) continue;
          const size = 14 + w.mass * 5;
          ctx.fillStyle = `hsl(${w.hue} 60% ${dark ? 55 : 55}%)`;
          ctx.beginPath();
          ctx.roundRect(w.beamOffset - size / 2, -9 - size, size, size, 6);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          ctx.font = `800 ${10 + w.mass}px system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillText(String(w.mass), w.beamOffset, -13 - size / 2 + 5);
        }
        ctx.restore();

        // Angle meter
        const tol = Number(env.settings.tolerance) * 0.004;
        const ok = Math.abs(angle) < tol;
        ctx.fillStyle = ok ? '#5fc98e' : dark ? '#e0a95c' : '#c07d2c';
        ctx.font = '800 15px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ok ? '● balanced' : `tilt ${(angle * 180 / Math.PI).toFixed(1)}°`, width / 2, 30);

        // Free weights on the shelf
        for (const w of weights) {
          if (w.placed) continue;
          const size = 14 + w.mass * 5;
          ctx.fillStyle = `hsl(${w.hue} 60% ${dark ? 55 : 55}%)`;
          ctx.beginPath();
          ctx.roundRect(w.x - size / 2, w.y - size, size, size, 6);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          ctx.font = `800 ${10 + w.mass}px system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillText(String(w.mass), w.x, w.y - size / 2 + 5);
        }
        void TAU;
      },

      pointerDown(p) {
        // Grab free or placed weight
        const pv = pivot();
        for (const w of weights) {
          const size = 14 + w.mass * 5;
          let wx: number;
          let wy: number;
          if (w.placed) {
            wx = pv.x + Math.cos(angle) * w.beamOffset;
            wy = pv.y + Math.sin(angle) * w.beamOffset - size / 2 - 9;
          } else {
            wx = w.x;
            wy = w.y - size / 2;
          }
          if (Math.abs(p.x - wx) < size / 2 + 12 && Math.abs(p.y - wy) < size / 2 + 12) {
            grabbed = w;
            w.placed = false;
            env.sound.play('tap', { volume: 0.5 });
            env.setCursor('grabbing');
            return;
          }
        }
      },
      pointerMove(p) {
        if (grabbed && p.down) {
          grabbed.x = p.x;
          grabbed.y = p.y;
        }
      },
      pointerUp(p) {
        if (!grabbed) return;
        const pv = pivot();
        const half = beamHalf();
        // Near the beam? Snap onto it.
        const rel = { x: p.x - pv.x, y: p.y - pv.y };
        const along = rel.x * Math.cos(angle) + rel.y * Math.sin(angle);
        const perp = -rel.x * Math.sin(angle) + rel.y * Math.cos(angle);
        if (Math.abs(along) < half && Math.abs(perp) < 70) {
          grabbed.placed = true;
          grabbed.beamOffset = along;
          env.sound.play('thud', { volume: 0.5, pitch: 1.4 - grabbed.mass * 0.08 });
          env.caption('weight placed');
          env.vibrate(15);
        } else {
          grabbed.y = env.height * 0.88;
        }
        grabbed = null;
        celebrated = false;
        env.setCursor('grab');
      },
      settingChanged(key) {
        if (key === 'weights') build();
      },
      resize() { build(); },
      reset() { build(); },
      randomize() {
        env.settings.weights = Math.floor(rand(3, 9));
        build();
      },
    };
  },
};

export default toy;
