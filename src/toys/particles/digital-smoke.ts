import type { ToyModule } from '../../types';
import { makeNoise2D, rand, TAU } from '../../engines/utils';

/** Digital Smoke — push and swirl soft clouds of smoke. */

interface Puff {
  x: number; y: number;
  vx: number; vy: number;
  r: number;
  life: number;
  maxLife: number;
  hue: number;
}

const toy: ToyModule = {
  settings: [
    { key: 'hue', label: 'Smoke tint', type: 'range', min: 0, max: 360, default: 220 },
    { key: 'colored', label: 'Rainbow smoke', type: 'toggle', default: false },
    { key: 'density', label: 'Density', type: 'range', min: 20, max: 100, default: 60 },
    { key: 'ambient', label: 'Ambient chimney', type: 'toggle', default: true },
  ],
  create(env) {
    const noise = makeNoise2D(5);
    let puffs: Puff[] = [];
    const maxPuffs = Math.floor(500 * env.quality);
    let hueT = 0;

    env.setCursor('grab');

    const addPuff = (x: number, y: number, vx0: number, vy0: number) => {
      if (puffs.length >= maxPuffs) puffs.shift();
      hueT += 2;
      puffs.push({
        x, y,
        vx: vx0, vy: vy0,
        r: rand(14, 34),
        maxLife: rand(2.5, 5),
        life: 0,
        hue: env.settings.colored ? hueT % 360 : Number(env.settings.hue),
      });
    };

    return {
      update(dt, t) {
        for (const p of puffs) {
          p.life += dt;
          const nx = noise(p.x * 0.003 + t * 0.1, p.y * 0.003);
          const ny = noise(p.y * 0.003 - t * 0.08, p.x * 0.003 + 33);
          p.vx += nx * 26 * dt;
          p.vy += (ny * 20 - 14) * dt; // gentle rise
          p.vx *= 0.985;
          p.vy *= 0.985;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.r += dt * 8;
        }
        puffs = puffs.filter((p) => p.life < p.maxLife);
        // Ambient chimney puffs
        if (env.settings.ambient && Math.random() < Number(env.settings.density) / 100 * 0.5) {
          addPuff(env.width * 0.5 + rand(-20, 20), env.height - 20, rand(-6, 6), rand(-40, -20));
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        ctx.fillStyle = dark ? '#15141c' : '#1e1d28';
        ctx.fillRect(0, 0, width, height);
        ctx.globalCompositeOperation = 'lighter';
        for (const p of puffs) {
          const fadeIn = Math.min(1, p.life * 3);
          const fadeOut = 1 - p.life / p.maxLife;
          const a = fadeIn * fadeOut * 0.16;
          const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
          g.addColorStop(0, `hsla(${p.hue}, 40%, 70%, ${a})`);
          g.addColorStop(1, `hsla(${p.hue}, 40%, 60%, 0)`);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, TAU);
          ctx.fill();
        }
        ctx.globalCompositeOperation = 'source-over';
      },

      pointerDown(p) {
        for (let i = 0; i < 6; i++) addPuff(p.x, p.y, rand(-30, 30), rand(-30, 30));
        env.sound.play('whoosh', { volume: 0.25, pitch: 0.5 });
        env.caption('poof');
      },
      pointerMove(p) {
        // Push existing smoke around the pointer.
        for (const puff of puffs) {
          const dx = puff.x - p.x;
          const dy = puff.y - p.y;
          const d = Math.hypot(dx, dy);
          if (d < 110 && d > 0.01) {
            const f = (1 - d / 110) * 32;
            puff.vx += (dx / d) * f + p.dx * f * 0.14;
            puff.vy += (dy / d) * f + p.dy * f * 0.14;
          }
        }
        if (p.down) {
          const density = Number(env.settings.density) / 100;
          if (Math.random() < density) addPuff(p.x, p.y, p.dx * 6, p.dy * 6);
        }
      },
      reset() {
        puffs = [];
      },
      randomize() {
        env.settings.hue = Math.floor(Math.random() * 360);
        env.settings.colored = Math.random() < 0.4;
        puffs = [];
        for (let i = 0; i < 30; i++) {
          addPuff(rand(env.width), rand(env.height * 0.4, env.height), rand(-20, 20), rand(-30, 0));
        }
      },
    };
  },
};

export default toy;
