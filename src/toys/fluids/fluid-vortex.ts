import type { ToyModule } from '../../types';
import { getPalette, paletteOptions, rand, TAU } from '../../engines/utils';

/** Fluid Vortex — stir glowing liquid into whirlpools. */

interface Vortex {
  x: number;
  y: number;
  strength: number; // signed spin
  life: number;
}

interface P {
  x: number; y: number;
  vx: number; vy: number;
  hueIdx: number;
}

const toy: ToyModule = {
  settings: [
    { key: 'palette', label: 'Glow palette', type: 'select', default: 'ocean', options: paletteOptions },
    { key: 'count', label: 'Particles', type: 'range', min: 300, max: 2000, step: 100, default: 1000 },
    { key: 'trail', label: 'Trail length', type: 'range', min: 10, max: 95, default: 70 },
  ],
  create(env) {
    let parts: P[] = [];
    let vortices: Vortex[] = [];
    let lastAngle = 0;
    let spinAccum = 0;
    let stirCenter = { x: 0, y: 0 };
    let soundAt = 0;

    const build = () => {
      parts = [];
      const n = Math.floor(Number(env.settings.count) * env.quality);
      for (let i = 0; i < n; i++) {
        parts.push({
          x: rand(env.width),
          y: rand(env.height),
          vx: 0, vy: 0,
          hueIdx: Math.floor(rand(5)),
        });
      }
      vortices = [];
    };
    build();
    env.setCursor('pointer');

    return {
      update(dt) {
        for (const v of vortices) {
          v.life -= dt * 0.35;
          v.strength *= 0.996;
        }
        vortices = vortices.filter((v) => v.life > 0);

        for (const p of parts) {
          for (const v of vortices) {
            const dx = p.x - v.x;
            const dy = p.y - v.y;
            const d2 = dx * dx + dy * dy + 400;
            const f = (v.strength * 5200) / d2;
            // Tangential force + slight inward pull.
            p.vx += (-dy * f - dx * f * 0.15) * dt;
            p.vy += (dx * f - dy * f * 0.15) * dt;
          }
          p.vx *= 0.985;
          p.vy *= 0.985;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          if (p.x < 0) p.x += env.width;
          if (p.x > env.width) p.x -= env.width;
          if (p.y < 0) p.y += env.height;
          if (p.y > env.height) p.y -= env.height;
        }
      },

      render() {
        const { ctx, width, height } = env;
        const fade = 1 - Number(env.settings.trail) / 100;
        ctx.fillStyle = env.theme === 'dark'
          ? `rgba(14,14,22,${0.06 + fade * 0.4})`
          : `rgba(20,22,38,${0.06 + fade * 0.4})`;
        ctx.fillRect(0, 0, width, height);

        const colors = getPalette(env.settings.palette);
        ctx.globalCompositeOperation = 'lighter';
        for (const p of parts) {
          const speed = Math.hypot(p.vx, p.vy);
          const a = Math.min(0.7, 0.12 + speed * 0.004);
          ctx.fillStyle = colors[p.hueIdx % colors.length];
          ctx.globalAlpha = a;
          const s = 1.2 + Math.min(2.4, speed * 0.012);
          ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
        }
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      },

      pointerDown(p) {
        stirCenter = { x: p.x, y: p.y };
        lastAngle = 0;
        spinAccum = 0;
      },

      pointerMove(p) {
        if (!p.down) return;
        // Estimate rotation around the initial press point.
        const angle = Math.atan2(p.y - stirCenter.y, p.x - stirCenter.x);
        if (lastAngle !== 0) {
          let da = angle - lastAngle;
          if (da > Math.PI) da -= TAU;
          if (da < -Math.PI) da += TAU;
          spinAccum = spinAccum * 0.9 + da * 6;
        }
        lastAngle = angle;
        const spin = Math.abs(spinAccum) > 0.3 ? Math.sign(spinAccum) : (p.dx - p.dy > 0 ? 1 : -1);
        vortices.push({
          x: p.x,
          y: p.y,
          strength: spin * Math.min(3, 0.5 + Math.hypot(p.dx, p.dy) * 0.06),
          life: 1,
        });
        if (vortices.length > 24) vortices.shift();
        const now = performance.now();
        if (now - soundAt > 400) {
          soundAt = now;
          env.sound.play('whoosh', { volume: 0.3, pitch: 0.8 });
          env.caption('water swirling');
        }
      },

      settingChanged(key) {
        if (key === 'count') build();
      },
      resize() { build(); },
      reset() {
        build();
        const { ctx, width, height } = env;
        ctx.fillStyle = env.theme === 'dark' ? '#0e0e16' : '#141626';
        ctx.fillRect(0, 0, width, height);
      },
      randomize() {
        const keys = paletteOptions.map((o) => o.value);
        env.settings.palette = keys[Math.floor(Math.random() * keys.length)];
        for (let i = 0; i < 4; i++) {
          vortices.push({
            x: rand(env.width * 0.2, env.width * 0.8),
            y: rand(env.height * 0.2, env.height * 0.8),
            strength: rand(-2.5, 2.5),
            life: 1.4,
          });
        }
      },
    };
  },
};

export default toy;
