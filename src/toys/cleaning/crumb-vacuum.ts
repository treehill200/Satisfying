import type { ToyModule } from '../../types';
import { rand, TAU } from '../../engines/utils';

/** Crumb Vacuum — suck up crumbs and glitter, but leave the coins alone. */

interface Crumb {
  x: number; y: number;
  vx: number; vy: number;
  r: number;
  kind: 'crumb' | 'glitter' | 'hair' | 'coin';
  hue: number;
  gone: boolean;
}

const toy: ToyModule = {
  settings: [
    { key: 'suction', label: 'Suction power', type: 'range', min: 30, max: 100, default: 60 },
    { key: 'amount', label: 'Mess amount', type: 'range', min: 40, max: 200, default: 100 },
    { key: 'coins', label: 'Coins to avoid', type: 'range', min: 0, max: 6, default: 3 },
  ],
  create(env) {
    let crumbs: Crumb[] = [];
    let vx = -100;
    let vy = -100;
    let active = false;
    let sucked = 0;
    let totalMess = 0;
    let celebrated = false;
    let humAt = 0;
    let coinWarn = 0;

    const build = () => {
      crumbs = [];
      const n = Math.floor(Number(env.settings.amount) * env.quality);
      for (let i = 0; i < n; i++) {
        const kindRoll = Math.random();
        const kind = kindRoll < 0.55 ? 'crumb' : kindRoll < 0.8 ? 'glitter' : 'hair';
        crumbs.push({
          x: rand(30, env.width - 30),
          y: rand(30, env.height - 30),
          vx: 0, vy: 0,
          r: kind === 'glitter' ? rand(1.5, 3) : kind === 'hair' ? rand(8, 14) : rand(2.5, 6),
          kind,
          hue: kind === 'glitter' ? rand(360) : rand(28, 45),
          gone: false,
        });
      }
      for (let i = 0; i < Number(env.settings.coins); i++) {
        crumbs.push({
          x: rand(60, env.width - 60),
          y: rand(60, env.height - 60),
          vx: 0, vy: 0,
          r: 15,
          kind: 'coin',
          hue: 46,
          gone: false,
        });
      }
      totalMess = crumbs.filter((c) => c.kind !== 'coin').length;
      sucked = 0;
      celebrated = false;
    };
    build();
    env.setCursor('none');

    return {
      update(dt) {
        const power = Number(env.settings.suction);
        coinWarn = Math.max(0, coinWarn - dt);
        if (active) {
          const now = performance.now();
          if (now - humAt > 500) {
            humAt = now;
            env.sound.play('whoosh', { volume: 0.25, pitch: 0.6 });
          }
        }
        for (const c of crumbs) {
          if (c.gone) continue;
          const dx = vx - c.x;
          const dy = vy - c.y;
          const d = Math.hypot(dx, dy);
          const range = power * 1.6;
          if (active && d < range) {
            const weight = c.kind === 'coin' ? 0.06 : c.kind === 'hair' ? 0.7 : 1;
            const f = ((1 - d / range) * power * 14 * weight) / Math.max(20, d);
            c.vx += dx * f * dt * 10;
            c.vy += dy * f * dt * 10;
            if (c.kind === 'coin') {
              if (d < 40) coinWarn = 0.6;
            } else if (d < 22) {
              c.gone = true;
              sucked++;
              env.sound.play('pop', { volume: 0.4, pitch: 1.6 });
              env.caption('slurp');
              if (sucked >= totalMess && !celebrated) {
                celebrated = true;
                env.complete('All clean — coins safe! 🧹');
              }
            }
          }
          c.vx *= 0.9;
          c.vy *= 0.9;
          c.x += c.vx * dt;
          c.y += c.vy * dt;
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        // Carpet
        ctx.fillStyle = dark ? '#2e3138' : '#cfc4b2';
        ctx.fillRect(0, 0, width, height);
        ctx.fillStyle = dark ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.03)';
        for (let y = 0; y < height; y += 8) ctx.fillRect(0, y, width, 4);

        for (const c of crumbs) {
          if (c.gone) continue;
          if (c.kind === 'coin') {
            ctx.fillStyle = '#d9a93f';
            ctx.beginPath();
            ctx.arc(c.x, c.y, c.r, 0, TAU);
            ctx.fill();
            ctx.strokeStyle = '#a87f22';
            ctx.lineWidth = 2.5;
            ctx.stroke();
            ctx.fillStyle = '#a87f22';
            ctx.font = '900 14px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('$', c.x, c.y + 1);
          } else if (c.kind === 'hair') {
            ctx.strokeStyle = dark ? '#8d8578' : '#6d675c';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(c.x - c.r, c.y);
            ctx.quadraticCurveTo(c.x, c.y - c.r, c.x + c.r, c.y + c.r * 0.4);
            ctx.stroke();
          } else if (c.kind === 'glitter') {
            ctx.fillStyle = `hsl(${c.hue} 85% ${dark ? 70 : 60}%)`;
            ctx.fillRect(c.x - c.r, c.y - c.r, c.r * 2, c.r * 2);
          } else {
            ctx.fillStyle = `hsl(${c.hue} 45% ${dark ? 55 : 45}%)`;
            ctx.beginPath();
            ctx.arc(c.x, c.y, c.r, 0, TAU);
            ctx.fill();
          }
        }

        // Vacuum head
        if (vx > -50) {
          ctx.save();
          ctx.translate(vx, vy);
          if (active) {
            ctx.strokeStyle = 'rgba(140,190,255,0.35)';
            ctx.lineWidth = 2;
            const range = Number(env.settings.suction) * 1.6;
            ctx.beginPath();
            ctx.arc(0, 0, range, 0, TAU);
            ctx.stroke();
          }
          ctx.fillStyle = dark ? '#7a8296' : '#5a6478';
          ctx.beginPath();
          ctx.roundRect(-30, -18, 60, 36, 14);
          ctx.fill();
          ctx.fillStyle = dark ? '#a8b0c4' : '#8a94a8';
          ctx.beginPath();
          ctx.roundRect(-22, -8, 44, 16, 8);
          ctx.fill();
          ctx.restore();
        }

        // HUD
        ctx.fillStyle = dark ? '#d8d2c8' : '#4d4840';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`${sucked} / ${totalMess}`, 14, 26);
        if (coinWarn > 0) {
          ctx.fillStyle = '#e05c5c';
          ctx.textAlign = 'center';
          ctx.fillText('⚠ not the coin!', width / 2, 30);
        }
      },

      pointerDown(p) {
        active = true;
        vx = p.x;
        vy = p.y;
      },
      pointerMove(p) {
        vx = p.x;
        vy = p.y;
      },
      pointerUp() {
        active = false;
      },
      resize() { build(); },
      settingChanged(key) {
        if (key === 'amount' || key === 'coins') build();
      },
      reset() { build(); },
      randomize() {
        env.settings.amount = Math.round(rand(60, 200));
        env.settings.coins = Math.floor(rand(0, 7));
        build();
      },
      destroy() {
        env.setCursor('default');
      },
    };
  },
};

export default toy;
