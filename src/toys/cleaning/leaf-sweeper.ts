import type { ToyModule } from '../../types';
import { rand, TAU } from '../../engines/utils';

/** Leaf Sweeper — blow scattered autumn leaves into one tidy pile. */

interface Leaf {
  x: number; y: number;
  vx: number; vy: number;
  rot: number; vrot: number;
  size: number;
  hue: number;
  flip: number;
}

const toy: ToyModule = {
  settings: [
    { key: 'power', label: 'Blower power', type: 'range', min: 30, max: 100, default: 65 },
    { key: 'leaves', label: 'Leaf count', type: 'range', min: 30, max: 150, default: 80 },
    { key: 'mode', label: 'Tool', type: 'select', default: 'blower',
      options: [
        { value: 'blower', label: '🌬️ Leaf blower' },
        { value: 'broom', label: '🧹 Broom' },
      ] },
  ],
  create(env) {
    let leaves: Leaf[] = [];
    let target = { x: 0, y: 0, r: 90 };
    let blowing = false;
    let bx = 0;
    let by = 0;
    let pct = 0;
    let celebrated = false;
    let soundAt = 0;

    const build = () => {
      leaves = [];
      const n = Math.floor(Number(env.settings.leaves) * env.quality);
      for (let i = 0; i < n; i++) {
        leaves.push({
          x: rand(30, env.width - 30),
          y: rand(30, env.height - 30),
          vx: 0, vy: 0,
          rot: rand(TAU), vrot: 0,
          size: rand(8, 16),
          hue: rand(15, 55),
          flip: rand(TAU),
        });
      }
      target = { x: env.width * 0.8, y: env.height * 0.75, r: Math.min(110, env.width * 0.16) };
      celebrated = false;
    };
    build();
    env.setCursor('pointer');

    return {
      update(dt) {
        const power = Number(env.settings.power);
        const broom = String(env.settings.mode) === 'broom';
        let inside = 0;
        for (const l of leaves) {
          if (blowing) {
            const dx = l.x - bx;
            const dy = l.y - by;
            const d = Math.hypot(dx, dy) || 1;
            const range = broom ? 70 : power * 2.2;
            if (d < range) {
              const f = (1 - d / range) * power * (broom ? 0.36 : 0.22);
              l.vx += (dx / d) * f * dt * 60;
              l.vy += (dy / d) * f * dt * 60;
              l.vrot += rand(-6, 6) * dt * 10;
            }
          }
          l.vx *= 0.94;
          l.vy *= 0.94;
          l.vrot *= 0.95;
          l.x += l.vx * dt;
          l.y += l.vy * dt;
          l.rot += l.vrot * dt;
          l.flip += dt * (1 + Math.abs(l.vx) * 0.02);
          if (l.x < 14) { l.x = 14; l.vx = Math.abs(l.vx) * 0.4; }
          if (l.x > env.width - 14) { l.x = env.width - 14; l.vx = -Math.abs(l.vx) * 0.4; }
          if (l.y < 14) { l.y = 14; l.vy = Math.abs(l.vy) * 0.4; }
          if (l.y > env.height - 14) { l.y = env.height - 14; l.vy = -Math.abs(l.vy) * 0.4; }
          if (Math.hypot(l.x - target.x, l.y - target.y) < target.r) inside++;
        }
        pct = leaves.length ? inside / leaves.length : 0;
        if (pct > 0.9 && !celebrated) {
          celebrated = true;
          env.complete('Tidy pile! 🍂');
        }
        if (blowing) {
          const now = performance.now();
          if (now - soundAt > 380) {
            soundAt = now;
            env.sound.play(broom ? 'scrape' : 'whoosh', { volume: 0.35, pitch: broom ? 0.8 : 0.55 });
            env.caption(broom ? 'sweeping' : 'blowing air');
          }
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        // Lawn
        ctx.fillStyle = dark ? '#243428' : '#a4c98a';
        ctx.fillRect(0, 0, width, height);
        ctx.fillStyle = dark ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.12)';
        for (let y = 0; y < height; y += 44) ctx.fillRect(0, y, width, 22);

        // Target circle
        ctx.strokeStyle = dark ? 'rgba(255,235,180,0.5)' : 'rgba(120,90,40,0.55)';
        ctx.setLineDash([10, 8]);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(target.x, target.y, target.r, 0, TAU);
        ctx.stroke();
        ctx.setLineDash([]);

        // Leaves
        for (const l of leaves) {
          ctx.save();
          ctx.translate(l.x, l.y);
          ctx.rotate(l.rot);
          const squish = 0.4 + Math.abs(Math.sin(l.flip)) * 0.6;
          ctx.scale(1, squish);
          ctx.fillStyle = `hsl(${l.hue} 70% ${dark ? 45 : 50}%)`;
          ctx.beginPath();
          ctx.ellipse(0, 0, l.size, l.size * 0.55, 0, 0, TAU);
          ctx.fill();
          ctx.strokeStyle = `hsl(${l.hue} 70% ${dark ? 30 : 35}%)`;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(-l.size, 0);
          ctx.lineTo(l.size, 0);
          ctx.stroke();
          ctx.restore();
        }

        // Blower nozzle
        if (blowing && String(env.settings.mode) === 'blower') {
          ctx.strokeStyle = 'rgba(255,255,255,0.25)';
          ctx.lineWidth = 2;
          for (let i = 0; i < 3; i++) {
            ctx.beginPath();
            ctx.arc(bx, by, 24 + i * 20 + (performance.now() * 0.06) % 20, 0, TAU);
            ctx.stroke();
          }
        }

        // HUD
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.beginPath();
        ctx.roundRect(14, 12, 150, 22, 11);
        ctx.fill();
        ctx.fillStyle = '#f2c86a';
        ctx.beginPath();
        ctx.roundRect(17, 15, 144 * pct, 16, 8);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = '700 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${Math.round(pct * 100)}% in the pile`, 89, 27);
      },

      pointerDown(p) {
        blowing = true;
        bx = p.x;
        by = p.y;
      },
      pointerMove(p) {
        bx = p.x;
        by = p.y;
      },
      pointerUp() {
        blowing = false;
      },
      resize() { build(); },
      settingChanged(key) {
        if (key === 'leaves') build();
      },
      reset() { build(); },
      randomize() {
        env.settings.leaves = Math.round(rand(40, 150));
        build();
      },
    };
  },
};

export default toy;
