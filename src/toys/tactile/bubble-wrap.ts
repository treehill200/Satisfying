import type { ToyModule } from '../../types';
import { ParticlePool } from '../../engines/particles';
import { rand, TAU } from '../../engines/utils';

/** Bubble Wrap — pop bubbles one by one or sweep across rows. */

interface Bubble {
  x: number; y: number; r: number;
  popped: boolean;
  popT: number;
}

const toy: ToyModule = {
  settings: [
    { key: 'size', label: 'Bubble size', type: 'select', default: 'medium',
      options: [
        { value: 'small', label: 'Small' },
        { value: 'medium', label: 'Medium' },
        { value: 'large', label: 'Large' },
        { value: 'mixed', label: 'Mixed' },
      ] },
    { key: 'refill', label: 'Auto refill', type: 'toggle', default: true },
    { key: 'volume', label: 'Pop volume', type: 'range', min: 0, max: 100, default: 80 },
  ],
  create(env) {
    let bubbles: Bubble[] = [];
    let combo = 0;
    let comboT = 0;
    let popped = 0;
    let refillT = 0;
    const pool = new ParticlePool(300);

    const build = () => {
      bubbles = [];
      const sizeMap: Record<string, number> = { small: 22, medium: 32, large: 46, mixed: 32 };
      const base = sizeMap[String(env.settings.size)] ?? 32;
      const pad = 14;
      const cols = Math.floor((env.width - pad * 2) / base);
      const rows = Math.floor((env.height - pad * 2 - 40) / base);
      const ox = (env.width - cols * base) / 2 + base / 2;
      const oy = (env.height - rows * base) / 2 + base / 2;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const mixed = String(env.settings.size) === 'mixed';
          bubbles.push({
            x: ox + c * base,
            y: oy + r * base,
            r: (base / 2 - 2) * (mixed ? rand(0.6, 1.1) : 1),
            popped: false,
            popT: 0,
          });
        }
      }
      popped = 0;
      combo = 0;
      refillT = 0;
    };
    build();
    env.setCursor('pointer');

    const tryPop = (x: number, y: number) => {
      for (const b of bubbles) {
        if (b.popped) continue;
        if (Math.hypot(b.x - x, b.y - y) < b.r + 4) {
          b.popped = true;
          b.popT = 0.25;
          popped++;
          combo++;
          comboT = 1.2;
          const vol = (Number(env.settings.volume) / 100) * 0.9;
          env.sound.play('pop', { volume: vol, pitch: 1 + combo * 0.015, pan: (b.x / env.width - 0.5) * 1.4 });
          env.caption('pop!');
          env.vibrate(10);
          env.interact();
          for (let i = 0; i < 5; i++) {
            pool.spawn({
              x: b.x, y: b.y,
              vx: rand(-70, 70), vy: rand(-90, -20),
              maxLife: 0.5, size: rand(1.5, 3.5),
              color: 'rgba(255,255,255,0.8)',
            });
          }
          if (popped === bubbles.length) {
            env.complete(`All popped! ✨ combo ×${combo}`);
            if (env.settings.refill) refillT = 1.6;
          }
        }
      }
    };

    return {
      update(dt) {
        pool.update(dt, 500, 1);
        comboT -= dt;
        if (comboT <= 0) combo = 0;
        for (const b of bubbles) if (b.popT > 0) b.popT -= dt;
        if (refillT > 0) {
          refillT -= dt;
          if (refillT <= 0) build();
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        ctx.fillStyle = dark ? '#232630' : '#e8eef4';
        ctx.fillRect(0, 0, width, height);

        for (const b of bubbles) {
          if (b.popped) {
            // Flat popped film
            ctx.fillStyle = dark ? 'rgba(255,255,255,0.05)' : 'rgba(120,140,160,0.13)';
            ctx.beginPath();
            const wob = b.popT > 0 ? 1 + b.popT * 1.5 : 1;
            ctx.arc(b.x, b.y, b.r * 0.85 * wob, 0, TAU);
            ctx.fill();
            continue;
          }
          const g = ctx.createRadialGradient(b.x - b.r * 0.35, b.y - b.r * 0.35, b.r * 0.1, b.x, b.y, b.r);
          if (dark) {
            g.addColorStop(0, 'rgba(190,215,240,0.5)');
            g.addColorStop(0.7, 'rgba(120,150,190,0.25)');
            g.addColorStop(1, 'rgba(100,130,170,0.35)');
          } else {
            g.addColorStop(0, 'rgba(255,255,255,0.95)');
            g.addColorStop(0.7, 'rgba(190,212,235,0.5)');
            g.addColorStop(1, 'rgba(150,175,205,0.55)');
          }
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.r, 0, TAU);
          ctx.fill();
          // Highlight
          ctx.fillStyle = 'rgba(255,255,255,0.75)';
          ctx.beginPath();
          ctx.ellipse(b.x - b.r * 0.32, b.y - b.r * 0.38, b.r * 0.2, b.r * 0.12, -0.6, 0, TAU);
          ctx.fill();
        }
        pool.draw(ctx);

        // HUD
        ctx.fillStyle = dark ? '#c7c2bb' : '#5a554e';
        ctx.font = '700 15px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`${popped} / ${bubbles.length}`, 16, 26);
        if (combo > 2) {
          ctx.textAlign = 'center';
          ctx.font = `900 ${Math.min(34, 18 + combo)}px system-ui, sans-serif`;
          ctx.fillStyle = `hsl(${20 + combo * 6} 85% ${dark ? 65 : 50}%)`;
          ctx.fillText(`combo ×${combo}`, width / 2, 34);
        }
      },

      pointerDown(p) { tryPop(p.x, p.y); },
      pointerMove(p) { if (p.down) tryPop(p.x, p.y); },
      resize() { build(); },
      settingChanged(key) { if (key === 'size') build(); },
      reset() { build(); },
      randomize() {
        const opts = ['small', 'medium', 'large', 'mixed'];
        env.settings.size = opts[Math.floor(Math.random() * opts.length)];
        build();
      },
    };
  },
};

export default toy;
