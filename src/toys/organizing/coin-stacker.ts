import type { ToyModule } from '../../types';
import { rand, TAU } from '../../engines/utils';

/** Coin Stacker — time each drop to build a perfectly aligned tower. */

interface Coin {
  x: number;
  y: number;
  vy: number;
  landed: boolean;
}

const toy: ToyModule = {
  settings: [
    { key: 'speed', label: 'Swing speed', type: 'range', min: 20, max: 100, default: 50 },
    { key: 'coinW', label: 'Coin size', type: 'range', min: 50, max: 110, default: 80 },
    { key: 'wobbleLimit', label: 'Stability', type: 'range', min: 20, max: 70, default: 45 },
  ],
  create(env) {
    const COIN_H = 16;
    let stack: Coin[] = [];
    let swing: Coin | null = null;
    let swingT = 0;
    let falling: Coin | null = null;
    let toppling = false;
    let toppleCoins: { x: number; y: number; vx: number; vy: number; rot: number; vrot: number }[] = [];
    let best = 0;

    const baseY = () => env.height - 40;

    const newSwing = () => {
      swing = { x: env.width / 2, y: 80, vy: 0, landed: false };
      swingT = rand(TAU);
    };

    const build = () => {
      stack = [];
      falling = null;
      toppling = false;
      toppleCoins = [];
      newSwing();
    };
    build();
    env.setCursor('pointer');

    return {
      update(dt) {
        const W = Number(env.settings.coinW);
        if (swing && !toppling) {
          swingT += dt * (Number(env.settings.speed) / 100) * 3.4;
          const range = env.width * 0.32;
          swing.x = env.width / 2 + Math.sin(swingT) * range;
        }
        if (falling) {
          falling.vy += 1600 * dt;
          falling.y += falling.vy * dt;
          const targetY = baseY() - (stack.length + 1) * COIN_H;
          if (falling.y >= targetY) {
            falling.y = targetY;
            const prevX = stack.length ? stack[stack.length - 1].x : env.width / 2;
            const off = Math.abs(falling.x - prevX);
            const limit = W * (Number(env.settings.wobbleLimit) / 100);
            if (off > limit && stack.length > 0) {
              // Topple!
              toppling = true;
              env.sound.play('crack', { volume: 0.5 });
              env.sound.play('thud', { volume: 0.8 });
              env.caption('crash!');
              env.vibrate(50);
              toppleCoins = [...stack, falling].map((c, i) => ({
                x: c.x,
                y: c.y,
                vx: rand(-160, 160) * (i / stack.length + 0.3),
                vy: rand(-220, -40),
                rot: 0,
                vrot: rand(-8, 8),
              }));
              stack = [];
              falling = null;
              setTimeout(() => {
                toppling = false;
                toppleCoins = [];
                newSwing();
              }, 1400);
            } else {
              falling.landed = true;
              stack.push(falling);
              falling = null;
              best = Math.max(best, stack.length);
              const pitch = 1 + stack.length * 0.05;
              env.sound.play('clack', { volume: 0.7, pitch });
              env.caption('clink');
              env.vibrate(12);
              if (stack.length === 10) env.complete('Ten high — champion stacker! 🪙');
              newSwing();
            }
          }
        }
        for (const c of toppleCoins) {
          c.vy += 1400 * dt;
          c.x += c.vx * dt;
          c.y += c.vy * dt;
          c.rot += c.vrot * dt;
          if (c.y > baseY() - 8) {
            c.y = baseY() - 8;
            c.vy *= -0.3;
            c.vx *= 0.8;
          }
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        const W = Number(env.settings.coinW);
        ctx.fillStyle = dark ? '#262330' : '#efe9de';
        ctx.fillRect(0, 0, width, height);
        // Table
        ctx.fillStyle = dark ? '#3a3040' : '#c9a878';
        ctx.fillRect(0, baseY(), width, height - baseY());

        const drawCoin = (x: number, y: number, rot = 0, highlight = false) => {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(rot);
          ctx.fillStyle = '#c9952e';
          ctx.beginPath();
          ctx.ellipse(0, COIN_H * 0.3, W / 2, COIN_H * 0.55, 0, 0, TAU);
          ctx.fill();
          ctx.fillStyle = highlight ? '#ffd970' : '#e8b84a';
          ctx.beginPath();
          ctx.ellipse(0, 0, W / 2, COIN_H * 0.55, 0, 0, TAU);
          ctx.fill();
          ctx.strokeStyle = '#c9952e';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(0, 0, W / 2 - 6, COIN_H * 0.35, 0, 0, TAU);
          ctx.stroke();
          ctx.restore();
        };

        // Stack
        stack.forEach((c, i) => drawCoin(c.x, baseY() - (i + 1) * COIN_H));
        // Falling
        if (falling) drawCoin(falling.x, falling.y);
        // Toppling coins
        for (const c of toppleCoins) drawCoin(c.x, c.y, c.rot);
        // Swinging coin + guide
        if (swing && !toppling) {
          drawCoin(swing.x, swing.y, 0, true);
          ctx.strokeStyle = dark ? 'rgba(255,255,255,0.14)' : 'rgba(60,50,40,0.15)';
          ctx.setLineDash([4, 8]);
          ctx.beginPath();
          ctx.moveTo(swing.x, swing.y + COIN_H);
          ctx.lineTo(swing.x, baseY() - (stack.length + 1) * COIN_H);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // HUD
        ctx.fillStyle = dark ? '#d8d2c8' : '#5a544c';
        ctx.font = '800 18px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`stack ${stack.length}`, 16, 32);
        ctx.font = '700 13px system-ui, sans-serif';
        ctx.fillText(`best ${best}`, 16, 52);
        if (toppling) {
          ctx.textAlign = 'center';
          ctx.font = '900 26px system-ui, sans-serif';
          ctx.fillStyle = '#e05c5c';
          ctx.fillText('TOPPLED!', width / 2, height * 0.4);
        }
      },

      pointerDown() {
        if (swing && !falling && !toppling) {
          falling = swing;
          swing = null;
          env.sound.play('whoosh', { volume: 0.3, pitch: 1.4 });
        }
      },
      reset() { build(); },
      randomize() {
        env.settings.speed = Math.round(rand(30, 95));
        build();
      },
    };
  },
};

export default toy;
