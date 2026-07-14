import type { ToyModule } from '../../types';
import { makeNoise2D, rand, TAU } from '../../engines/utils';

/** Firefly Field — carry a lantern through the dark; fireflies gather. */

interface Fly {
  x: number; y: number;
  vx: number; vy: number;
  glow: number; // pulse phase
  pulse: number;
  gathered: boolean;
}

const toy: ToyModule = {
  settings: [
    { key: 'flies', label: 'Fireflies', type: 'range', min: 20, max: 120, default: 60 },
    { key: 'lure', label: 'Lantern warmth', type: 'range', min: 40, max: 180, default: 110 },
    { key: 'moon', label: 'Moonlight', type: 'toggle', default: true },
  ],
  create(env) {
    const noise = makeNoise2D(88);
    let flies: Fly[] = [];
    let lantern = { x: -200, y: -200, on: false };
    let gatheredCount = 0;
    let celebrated = false;

    const build = () => {
      flies = [];
      const nFlies = Math.floor(Number(env.settings.flies) * env.quality);
      for (let i = 0; i < nFlies; i++) {
        flies.push({
          x: rand(env.width),
          y: rand(env.height * 0.25, env.height * 0.95),
          vx: 0, vy: 0,
          glow: rand(TAU),
          pulse: rand(0.6, 1.6),
          gathered: false,
        });
      }
      celebrated = false;
    };
    build();
    env.setCursor('none');

    return {
      update(dt, t) {
        const lure = Number(env.settings.lure);
        gatheredCount = 0;
        for (const f of flies) {
          f.glow += dt * f.pulse * 3;
          // Wander
          const nx = noise(f.x * 0.004 + t * 0.14, f.y * 0.004);
          const ny = noise(f.y * 0.004 - t * 0.11, f.x * 0.004 + 7);
          f.vx += nx * 30 * dt;
          f.vy += ny * 26 * dt;
          // Attraction to the lantern
          if (lantern.on) {
            const dx = lantern.x - f.x;
            const dy = lantern.y - f.y;
            const d = Math.hypot(dx, dy);
            if (d < lure * 2.2 && d > 24) {
              const fo = (1 - d / (lure * 2.2)) * 46;
              f.vx += (dx / d) * fo * dt;
              f.vy += (dy / d) * fo * dt;
            }
            if (d < lure) {
              f.gathered = true;
              gatheredCount++;
              // Orbit gently inside the warm zone
              f.vx += (-dy / (d + 4)) * 18 * dt;
              f.vy += (dx / (d + 4)) * 18 * dt;
            } else {
              f.gathered = false;
            }
          }
          f.vx *= 0.97;
          f.vy *= 0.97;
          f.x += f.vx * dt * 24;
          f.y += f.vy * dt * 24;
          if (f.x < 0) f.x += env.width;
          if (f.x > env.width) f.x -= env.width;
          if (f.y < env.height * 0.15) f.y = env.height * 0.15;
          if (f.y > env.height) f.y = env.height;
        }
        if (gatheredCount > flies.length * 0.7 && !celebrated) {
          celebrated = true;
          env.complete('The swarm loves you! ✨');
        }
      },

      render() {
        const { ctx, width, height } = env;
        // Night meadow
        const bg = ctx.createLinearGradient(0, 0, 0, height);
        bg.addColorStop(0, '#0a0e1e');
        bg.addColorStop(0.7, '#101828');
        bg.addColorStop(1, '#152218');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, width, height);
        // Moon
        if (env.settings.moon) {
          const g = ctx.createRadialGradient(width * 0.8, height * 0.16, 4, width * 0.8, height * 0.16, 70);
          g.addColorStop(0, 'rgba(230,238,255,0.9)');
          g.addColorStop(0.3, 'rgba(200,215,255,0.28)');
          g.addColorStop(1, 'rgba(200,215,255,0)');
          ctx.fillStyle = g;
          ctx.fillRect(width * 0.8 - 70, height * 0.16 - 70, 140, 140);
        }
        // Grass silhouettes
        ctx.strokeStyle = 'rgba(30,52,36,0.9)';
        ctx.lineWidth = 3;
        for (let i = 0; i < 40; i++) {
          const gx = (i / 40) * width + ((i * 37) % 14);
          const gh = 26 + ((i * 53) % 34);
          const sway = Math.sin(performance.now() * 0.0008 + i) * 4;
          ctx.beginPath();
          ctx.moveTo(gx, height);
          ctx.quadraticCurveTo(gx + sway, height - gh * 0.6, gx + sway * 2, height - gh);
          ctx.stroke();
        }

        // Lantern glow
        if (lantern.on) {
          const lure = Number(env.settings.lure);
          const g = ctx.createRadialGradient(lantern.x, lantern.y, 4, lantern.x, lantern.y, lure * 1.4);
          g.addColorStop(0, 'rgba(255,214,140,0.5)');
          g.addColorStop(0.4, 'rgba(255,190,110,0.14)');
          g.addColorStop(1, 'rgba(255,190,110,0)');
          ctx.fillStyle = g;
          ctx.fillRect(lantern.x - lure * 1.4, lantern.y - lure * 1.4, lure * 2.8, lure * 2.8);
          // Lantern body
          ctx.fillStyle = '#3a3226';
          ctx.beginPath();
          ctx.roundRect(lantern.x - 9, lantern.y - 14, 18, 26, 5);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,224,150,0.95)';
          ctx.beginPath();
          ctx.roundRect(lantern.x - 5, lantern.y - 9, 10, 16, 3);
          ctx.fill();
        }

        // Fireflies
        ctx.globalCompositeOperation = 'lighter';
        for (const f of flies) {
          const b = Math.max(0, Math.sin(f.glow)) ** 2;
          if (b < 0.03) continue;
          const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, 9);
          g.addColorStop(0, `rgba(220,255,140,${b * 0.95})`);
          g.addColorStop(0.4, `rgba(190,235,90,${b * 0.4})`);
          g.addColorStop(1, 'rgba(190,235,90,0)');
          ctx.fillStyle = g;
          ctx.fillRect(f.x - 9, f.y - 9, 18, 18);
        }
        ctx.globalCompositeOperation = 'source-over';
      },

      pointerDown(p) {
        lantern = { x: p.x, y: p.y, on: true };
        env.sound.play('chime', { volume: 0.2, pitch: 0.7 });
        env.caption('lantern lit');
      },
      pointerMove(p) {
        lantern.x = p.x;
        lantern.y = p.y;
        if (!lantern.on) lantern.on = true;
      },
      settingChanged(key) {
        if (key === 'flies') build();
      },
      resize() { build(); },
      reset() { build(); },
      randomize() {
        env.settings.flies = Math.round(rand(30, 120));
        env.settings.lure = Math.round(rand(60, 170));
        build();
      },
      destroy() {
        env.setCursor('default');
      },
    };
  },
};

export default toy;
