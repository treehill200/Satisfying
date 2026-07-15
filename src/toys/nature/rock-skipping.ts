import type { ToyModule } from '../../types';
import { rand, TAU } from '../../engines/utils';

/** Rock Skipping — flat and fast skips best across the evening lake. */

interface Stone {
  x: number; y: number;
  vx: number; vy: number;
  spin: number;
  skips: number;
  sunk: boolean;
}

interface Ripple {
  x: number;
  r: number;
  t: number;
}

const toy: ToyModule = {
  settings: [
    { key: 'spin', label: 'Stone spin', type: 'range', min: 20, max: 100, default: 60 },
    { key: 'weight', label: 'Stone weight', type: 'range', min: 20, max: 100, default: 50 },
  ],
  create(env) {
    let stone: Stone | null = null;
    let aiming: { x: number; y: number } | null = null;
    let aimNow = { x: 0, y: 0 };
    let ripples: Ripple[] = [];
    let best = 0;
    let lastSkips = 0;
    let throws = 0;

    const waterY = () => env.height * 0.62;
    const launchPos = () => ({ x: 60, y: waterY() - 30 });

    env.setCursor('grab');

    return {
      update(dt) {
        for (const r of ripples) {
          r.t += dt;
          r.r += dt * 60;
        }
        ripples = ripples.filter((r) => r.t < 1.4);

        if (stone && !stone.sunk) {
          const weight = Number(env.settings.weight) / 100;
          stone.vy += (500 + weight * 500) * dt;
          stone.x += stone.vx * dt;
          stone.y += stone.vy * dt;
          if (stone.y >= waterY()) {
            // Contact with water: skip or sink based on speed, angle and spin.
            const speed = Math.hypot(stone.vx, stone.vy);
            const angle = Math.atan2(stone.vy, stone.vx); // shallow = small
            const spin = Number(env.settings.spin) / 100;
            const shallow = angle < 0.55;
            const fastEnough = speed > 260 - spin * 90 - stone.skips * 18;
            if (shallow && fastEnough && stone.skips < 12) {
              stone.y = waterY() - 1;
              stone.vy = -Math.abs(stone.vy) * (0.52 + spin * 0.18);
              stone.vx *= 0.86;
              stone.skips++;
              lastSkips = stone.skips;
              best = Math.max(best, stone.skips);
              ripples.push({ x: stone.x, r: 6, t: 0 });
              env.sound.play('drip', { volume: 0.5, pitch: 1 + stone.skips * 0.12, pan: (stone.x / env.width - 0.5) * 1.6 });
              env.caption(`skip ${stone.skips}!`);
              if (stone.skips === 5) env.complete('Five skips! 🪨');
            } else {
              stone.sunk = true;
              ripples.push({ x: stone.x, r: 10, t: 0 });
              ripples.push({ x: stone.x, r: 4, t: -0.2 });
              env.sound.play('splash', { volume: 0.7, pitch: 0.7 });
              env.caption('kerploosh');
            }
          }
          if (stone.x > env.width + 40) stone = null;
        }
        if (stone?.sunk) {
          stone.y += 60 * dt;
          if (stone.y > waterY() + 80) stone = null;
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        // Evening sky
        const sky = ctx.createLinearGradient(0, 0, 0, waterY());
        sky.addColorStop(0, dark ? '#1c2440' : '#7f9cc9');
        sky.addColorStop(1, dark ? '#3d3050' : '#e8b088');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, width, waterY());
        // Sun low on the horizon
        ctx.fillStyle = dark ? 'rgba(230,225,255,0.8)' : 'rgba(255,220,160,0.95)';
        ctx.beginPath();
        ctx.arc(width * 0.75, waterY() - 40, 30, 0, TAU);
        ctx.fill();
        // Hills
        ctx.fillStyle = dark ? '#141c30' : '#4a6a8c';
        ctx.beginPath();
        ctx.moveTo(0, waterY());
        for (let x = 0; x <= width; x += 24) {
          ctx.lineTo(x, waterY() - 26 - Math.sin(x * 0.008) * 22);
        }
        ctx.lineTo(width, waterY());
        ctx.fill();
        // Water
        const water = ctx.createLinearGradient(0, waterY(), 0, height);
        water.addColorStop(0, dark ? '#22304a' : '#5a86ad');
        water.addColorStop(1, dark ? '#131c30' : '#2f5578');
        ctx.fillStyle = water;
        ctx.fillRect(0, waterY(), width, height - waterY());
        // Sun reflection
        ctx.fillStyle = dark ? 'rgba(210,205,255,0.14)' : 'rgba(255,220,160,0.25)';
        for (let i = 0; i < 8; i++) {
          const yy = waterY() + 12 + i * 16;
          const w2 = 50 - i * 4 + Math.sin(performance.now() * 0.002 + i) * 8;
          ctx.fillRect(width * 0.75 - w2 / 2, yy, w2, 5);
        }
        // Ripples
        for (const r of ripples) {
          const a = Math.max(0, 1 - r.t / 1.4);
          ctx.strokeStyle = `rgba(255,255,255,${a * 0.5})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(r.x, waterY() + 3, r.r, r.r * 0.24, 0, 0, TAU);
          ctx.stroke();
        }

        // Launch stone / aim
        const lp = launchPos();
        if (!stone) {
          ctx.fillStyle = dark ? '#8d94a4' : '#6d7484';
          ctx.beginPath();
          ctx.ellipse(lp.x, lp.y, 12, 8, -0.2, 0, TAU);
          ctx.fill();
          if (aiming) {
            const dx = aimNow.x - aiming.x;
            const dy = aimNow.y - aiming.y;
            ctx.strokeStyle = 'rgba(255,255,255,0.6)';
            ctx.setLineDash([5, 5]);
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(lp.x, lp.y);
            ctx.lineTo(lp.x - dx * 1.4, lp.y - dy * 1.4);
            ctx.stroke();
            ctx.setLineDash([]);
            const power = Math.min(1, Math.hypot(dx, dy) / 200);
            ctx.fillStyle = `hsl(${120 - power * 100} 70% 55%)`;
            ctx.beginPath();
            ctx.roundRect(lp.x - 30, lp.y - 40, 60 * power, 8, 4);
            ctx.fill();
          }
        } else {
          ctx.save();
          ctx.translate(stone.x, stone.y);
          ctx.rotate(stone.spin * performance.now() * 0.001);
          ctx.fillStyle = dark ? '#8d94a4' : '#6d7484';
          ctx.beginPath();
          ctx.ellipse(0, 0, 11, 7, 0, 0, TAU);
          ctx.fill();
          ctx.restore();
        }

        // HUD
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.font = '700 15px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`last: ${lastSkips} skips · best: ${best}`, 16, 30);
        ctx.font = '700 12px system-ui, sans-serif';
        ctx.fillText('drag back from the stone, release to throw', 16, 50);
        void throws;
      },

      pointerDown(p) {
        if (!stone) {
          aiming = { x: p.x, y: p.y };
          aimNow = { x: p.x, y: p.y };
          env.setCursor('grabbing');
        }
      },
      pointerMove(p) {
        aimNow = { x: p.x, y: p.y };
      },
      pointerUp(p) {
        if (aiming && !stone) {
          const dx = aiming.x - p.x;
          const dy = aiming.y - p.y;
          const power = Math.min(320, Math.hypot(dx, dy) * 2.2);
          if (power > 40) {
            const lp = launchPos();
            const a = Math.atan2(dy, dx);
            stone = {
              x: lp.x,
              y: lp.y,
              vx: Math.max(120, Math.cos(a) * power * 2.4),
              vy: Math.min(-30, Math.sin(a) * power * 1.6),
              spin: Number(env.settings.spin) / 20,
              skips: 0,
              sunk: false,
            };
            throws++;
            lastSkips = 0;
            env.sound.play('whoosh', { volume: 0.5, pitch: 1.3 });
            env.caption('stone flies');
          }
          aiming = null;
          env.setCursor('grab');
        }
      },
      reset() {
        stone = null;
        ripples = [];
        best = 0;
        lastSkips = 0;
        throws = 0;
      },
      randomize() {
        env.settings.spin = Math.round(rand(30, 100));
        env.settings.weight = Math.round(rand(20, 90));
      },
    };
  },
};

export default toy;
