import type { ToyModule } from '../../types';
import { clamp, pick, rand } from '../../engines/utils';

/** Sticker Peel — peel slowly from the corner; rush it and it tears. */

const STICKER_STYLES = [
  { emoji: '🌟', bg: '#f2c94c' },
  { emoji: '🍓', bg: '#e8738a' },
  { emoji: '🐳', bg: '#6aa8e0' },
  { emoji: '🌈', bg: '#b08ae0' },
  { emoji: '🥑', bg: '#8ec978' },
];

const toy: ToyModule = {
  settings: [
    { key: 'fragility', label: 'Sticker fragility', type: 'range', min: 10, max: 90, default: 50 },
    { key: 'size', label: 'Sticker size', type: 'range', min: 90, max: 200, default: 140 },
  ],
  create(env) {
    let peel = 0;
    let torn = false;
    let done = false;
    let dragging = false;
    let style = pick(STICKER_STYLES);
    let stickersPeeled = 0;
    let tornAt = 0;
    let soundAt = 0;

    const stickerRect = () => {
      const s = Number(env.settings.size);
      return { x: env.width / 2 - s / 2, y: env.height / 2 - s / 2, s };
    };

    const build = () => {
      peel = 0;
      torn = false;
      done = false;
      style = pick(STICKER_STYLES);
    };
    build();
    env.setCursor('grab');

    return {
      update(dt) {
        if (torn && performance.now() - tornAt > 1500) build();
        if (done && peel < 1.4) peel += dt * 0.8;
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        // Notebook page background
        ctx.fillStyle = dark ? '#2b2a33' : '#f8f4ea';
        ctx.fillRect(0, 0, width, height);
        ctx.strokeStyle = dark ? 'rgba(140,160,200,0.15)' : 'rgba(120,150,200,0.3)';
        ctx.lineWidth = 1;
        for (let y = 40; y < height; y += 34) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(width, y);
          ctx.stroke();
        }

        const r = stickerRect();
        const cx = r.x + r.s / 2;
        const cy = r.y + r.s / 2;

        if (!done || peel < 1.4) {
          ctx.save();
          ctx.translate(cx, cy);
          if (done) {
            // Sticker floats away
            ctx.translate(0, -(peel - 1) * 300);
            ctx.rotate((peel - 1) * 0.8);
            ctx.globalAlpha = clamp(1.4 - peel, 0, 1) * 2.5;
          }
          // Sticker base
          const lift = torn ? 0 : peel;
          ctx.beginPath();
          ctx.arc(0, 0, r.s / 2, 0, Math.PI * 2);
          ctx.fillStyle = style.bg;
          ctx.fill();
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 6;
          ctx.stroke();
          ctx.font = `${r.s * 0.42}px system-ui`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(style.emoji, 0, 4);

          if (torn) {
            // Jagged tear across
            ctx.strokeStyle = dark ? '#f8f4ea' : '#fff';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.moveTo(-r.s / 2, -8);
            for (let x = -r.s / 2; x <= r.s / 2; x += 12) {
              ctx.lineTo(x, rand(-14, 14));
            }
            ctx.stroke();
            ctx.fillStyle = 'rgba(0,0,0,0.2)';
            ctx.beginPath();
            ctx.arc(0, 0, r.s / 2, 0, Math.PI * 2);
            ctx.fill();
          } else if (!done && lift > 0.02) {
            // Peeled corner fold (top-left, grows with lift)
            const f = lift * r.s;
            ctx.save();
            ctx.beginPath();
            ctx.arc(0, 0, r.s / 2 + 3, 0, Math.PI * 2);
            ctx.clip();
            ctx.fillStyle = dark ? '#2b2a33' : '#f8f4ea';
            ctx.beginPath();
            ctx.moveTo(-r.s / 2 - 4, -r.s / 2 + f);
            ctx.lineTo(-r.s / 2 + f, -r.s / 2 - 4);
            ctx.lineTo(-r.s / 2 - 4, -r.s / 2 - 4);
            ctx.fill();
            // The folded-back flap
            const fg = ctx.createLinearGradient(-r.s / 2, -r.s / 2, -r.s / 2 + f, -r.s / 2 + f);
            fg.addColorStop(0, '#ffffff');
            fg.addColorStop(1, '#d8d8dc');
            ctx.fillStyle = fg;
            ctx.beginPath();
            ctx.moveTo(-r.s / 2 + f, -r.s / 2);
            ctx.lineTo(-r.s / 2, -r.s / 2 + f);
            ctx.lineTo(-r.s / 2 + f * 0.16, -r.s / 2 + f * 0.16);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }
          ctx.restore();
          ctx.globalAlpha = 1;
        }

        // Peel meter
        ctx.fillStyle = dark ? '#3a3644' : '#e2dacc';
        ctx.beginPath();
        ctx.roundRect(width / 2 - 90, height - 40, 180, 12, 6);
        ctx.fill();
        ctx.fillStyle = torn ? '#e05c5c' : '#7ec98e';
        ctx.beginPath();
        ctx.roundRect(width / 2 - 90, height - 40, 180 * clamp(peel, 0, 1), 12, 6);
        ctx.fill();
        ctx.fillStyle = dark ? '#b8b2aa' : '#7a7268';
        ctx.font = '700 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(
          torn ? 'it tore! new sticker coming…' : done ? `peeled cleanly! total: ${stickersPeeled}` : 'peel gently from the top-left corner',
          width / 2, height - 52
        );
      },

      pointerDown(p) {
        const r = stickerRect();
        if (Math.hypot(p.x - r.x, p.y - r.y) < r.s * 0.7) {
          dragging = true;
          env.setCursor('grabbing');
        }
      },
      pointerMove(p) {
        if (!dragging || !p.down || torn || done) return;
        const speed = Math.hypot(p.dx, p.dy);
        const fragility = Number(env.settings.fragility) / 100;
        const limit = 26 - fragility * 18;
        if (speed > limit && peel > 0.1) {
          torn = true;
          tornAt = performance.now();
          env.sound.play('tear', { volume: 0.9 });
          env.caption('rip!');
          env.vibrate(40);
          return;
        }
        peel = clamp(peel + speed * 0.0022, 0, 1);
        const now = performance.now();
        if (now - soundAt > 200 && speed > 1) {
          soundAt = now;
          env.sound.play('zip', { volume: 0.2, pitch: 0.6 + peel });
          env.caption('slow peel');
        }
        if (peel >= 1) {
          done = true;
          stickersPeeled++;
          env.complete('Clean peel! 🏷️');
          setTimeout(() => { if (done) build(); }, 1800);
        }
      },
      pointerUp() {
        dragging = false;
        env.setCursor('grab');
      },
      reset() { build(); },
      randomize() {
        env.settings.size = Math.round(rand(100, 200));
        env.settings.fragility = Math.round(rand(20, 85));
        build();
      },
    };
  },
};

export default toy;
