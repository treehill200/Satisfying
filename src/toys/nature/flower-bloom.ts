import type { ToyModule } from '../../types';
import { clamp, rand, TAU } from '../../engines/utils';

/** Flower Bloom — balance sun and water to coax flowers into bloom. */

interface Flower {
  x: number;
  stemH: number;
  bloom: number; // 0 bud .. 1 full bloom
  hue: number;
  petals: number;
  sway: number;
  petalWobble: number;
  water: number; // 0..1 soil moisture
}

const toy: ToyModule = {
  settings: [
    { key: 'sun', label: 'Sunlight', type: 'range', min: 0, max: 100, default: 50 },
    { key: 'flowers', label: 'Flowers', type: 'range', min: 2, max: 6, default: 3 },
  ],
  create(env) {
    let flowers: Flower[] = [];
    let watering = false;
    let wx = 0;
    let wy = 0;
    let drops: { x: number; y: number; vy: number }[] = [];
    let bloomed = 0;
    let celebrated = false;
    let soundAt = 0;

    const soilY = () => env.height * 0.82;

    const build = () => {
      const n = Number(env.settings.flowers);
      flowers = Array.from({ length: n }, (_, i) => ({
        x: env.width * ((i + 0.5) / n),
        stemH: rand(0.5, 0.75) * (soilY() - env.height * 0.2),
        bloom: 0.02,
        hue: rand(0, 360),
        petals: 5 + Math.floor(rand(0, 4)),
        sway: rand(TAU),
        petalWobble: 0,
        water: 0.3,
      }));
      bloomed = 0;
      celebrated = false;
      drops = [];
    };
    build();
    env.setCursor('pointer');

    return {
      update(dt, t) {
        const sun = Number(env.settings.sun) / 100;
        for (const d of [...drops]) {
          d.vy += 900 * dt;
          d.y += d.vy * dt;
          if (d.y > soilY()) {
            drops.splice(drops.indexOf(d), 1);
            // Water the nearest flower
            let best: Flower | null = null;
            let bd = 90;
            for (const f of flowers) {
              const dist = Math.abs(f.x - d.x);
              if (dist < bd) { bd = dist; best = f; }
            }
            if (best) best.water = clamp(best.water + 0.03, 0, 1);
          }
        }
        if (watering) {
          for (let i = 0; i < 2; i++) {
            drops.push({ x: wx + rand(-14, 14), y: wy + 20, vy: rand(30, 90) });
          }
          const now = performance.now();
          if (now - soundAt > 400) {
            soundAt = now;
            env.sound.play('drip', { volume: 0.3 });
            env.caption('watering');
          }
        }
        bloomed = 0;
        for (const f of flowers) {
          f.sway = Math.sin(t * 0.8 + f.x) * 0.04;
          f.petalWobble *= 0.92;
          f.water = clamp(f.water - dt * 0.015 * (0.5 + sun), 0, 1);
          // Bloom needs both light and moisture in a good range.
          const sunOK = sun > 0.25 && sun < 0.9;
          const waterOK = f.water > 0.25 && f.water < 0.9;
          if (sunOK && waterOK) {
            const before = f.bloom;
            f.bloom = clamp(f.bloom + dt * 0.06, 0, 1);
            if (before < 1 && f.bloom >= 1) {
              env.sound.play('chime', { volume: 0.5, pitch: 1 + f.hue / 720 });
              env.caption('a flower blooms!');
            }
          } else if (f.water < 0.1 || sun > 0.95) {
            f.bloom = clamp(f.bloom - dt * 0.02, 0.02, 1);
          }
          if (f.bloom >= 1) bloomed++;
        }
        if (bloomed >= Math.min(3, flowers.length) && !celebrated) {
          celebrated = true;
          env.complete('Full bloom! 🌸');
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        const sun = Number(env.settings.sun) / 100;
        // Sky shifts with sunlight
        const bg = ctx.createLinearGradient(0, 0, 0, height);
        if (dark) {
          bg.addColorStop(0, `hsl(230 30% ${10 + sun * 18}%)`);
          bg.addColorStop(1, `hsl(250 24% ${16 + sun * 12}%)`);
        } else {
          bg.addColorStop(0, `hsl(${205 - sun * 12} ${50 + sun * 24}% ${64 + sun * 16}%)`);
          bg.addColorStop(1, `hsl(45 60% ${78 + sun * 8}%)`);
        }
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, width, height);
        // Sun
        const sunG = ctx.createRadialGradient(width * 0.82, height * 0.16, 4, width * 0.82, height * 0.16, 44 + sun * 42);
        sunG.addColorStop(0, `rgba(255,230,150,${0.4 + sun * 0.6})`);
        sunG.addColorStop(1, 'rgba(255,220,130,0)');
        ctx.fillStyle = sunG;
        ctx.fillRect(0, 0, width, height * 0.5);

        // Soil
        ctx.fillStyle = dark ? '#3d3226' : '#6d5238';
        ctx.fillRect(0, soilY(), width, height - soilY());
        ctx.fillStyle = dark ? '#332a1f' : '#5c452e';
        for (let x = 0; x < width; x += 26) {
          ctx.beginPath();
          ctx.arc(x + 8, soilY() + 10 + (x % 3) * 6, 4, 0, TAU);
          ctx.fill();
        }

        // Flowers
        for (const f of flowers) {
          const topX = f.x + Math.sin(f.sway) * 20;
          const topY = soilY() - f.stemH;
          // Soil moisture ring
          ctx.fillStyle = `rgba(40,60,110,${f.water * 0.35})`;
          ctx.beginPath();
          ctx.ellipse(f.x, soilY() + 6, 40, 10, 0, 0, TAU);
          ctx.fill();
          // Stem
          ctx.strokeStyle = dark ? '#4c7a48' : '#4a8a44';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(f.x, soilY());
          ctx.quadraticCurveTo(f.x + Math.sin(f.sway) * 8, soilY() - f.stemH * 0.55, topX, topY);
          ctx.stroke();
          // Leaf
          ctx.fillStyle = dark ? '#55854e' : '#5c9c52';
          ctx.beginPath();
          ctx.ellipse(f.x + 14, soilY() - f.stemH * 0.4, 16, 7, -0.5, 0, TAU);
          ctx.fill();
          // Petals
          const petalLen = 10 + f.bloom * 26;
          const openAngle = f.bloom * 1;
          for (let i = 0; i < f.petals; i++) {
            const a = (i / f.petals) * TAU + f.petalWobble * Math.sin(i * 2.4);
            ctx.save();
            ctx.translate(topX, topY);
            ctx.rotate(a);
            ctx.scale(1, 0.28 + openAngle * 0.72);
            ctx.fillStyle = `hsl(${f.hue} 72% ${dark ? 62 : 68}%)`;
            ctx.beginPath();
            ctx.ellipse(petalLen * 0.62, 0, petalLen * 0.62, petalLen * 0.32, 0, 0, TAU);
            ctx.fill();
            ctx.restore();
          }
          // Center
          ctx.fillStyle = f.bloom > 0.5 ? '#f2c94c' : '#7a9a4c';
          ctx.beginPath();
          ctx.arc(topX, topY, 6 + f.bloom * 5, 0, TAU);
          ctx.fill();
        }

        // Watering can (while watering)
        if (watering) {
          ctx.save();
          ctx.translate(wx, wy);
          ctx.rotate(0.4);
          ctx.fillStyle = dark ? '#7a8496' : '#5c8296';
          ctx.beginPath();
          ctx.roundRect(-30, -18, 52, 38, 10);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(20, -6);
          ctx.lineTo(46, 12);
          ctx.lineTo(40, 20);
          ctx.lineTo(16, 4);
          ctx.fill();
          ctx.restore();
        }
        // Drops
        ctx.fillStyle = 'rgba(120,180,235,0.9)';
        for (const d of drops) {
          ctx.beginPath();
          ctx.ellipse(d.x, d.y, 2.4, 4.2, 0, 0, TAU);
          ctx.fill();
        }

        ctx.fillStyle = dark ? 'rgba(255,255,255,0.75)' : 'rgba(60,60,40,0.75)';
        ctx.font = '700 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${bloomed} in bloom · hold to water · adjust sunlight in settings`, width / 2, 26);
      },

      pointerDown(p) {
        // Touch petals → wobble
        for (const f of flowers) {
          const topY = soilY() - f.stemH;
          if (Math.hypot(f.x - p.x, topY - p.y) < 46 && f.bloom > 0.3) {
            f.petalWobble = 0.5;
            env.sound.play('chime', { volume: 0.2, pitch: 1.8 });
            env.caption('petals flutter');
            return;
          }
        }
        watering = true;
        wx = p.x;
        wy = Math.min(p.y, soilY() - 60);
      },
      pointerMove(p) {
        wx = p.x;
        wy = Math.min(p.y, soilY() - 60);
      },
      pointerUp() {
        watering = false;
      },
      resize() { build(); },
      settingChanged(key) {
        if (key === 'flowers') build();
      },
      reset() { build(); },
      randomize() {
        env.settings.sun = Math.round(rand(30, 85));
        env.settings.flowers = Math.floor(rand(2, 7));
        build();
      },
    };
  },
};

export default toy;
