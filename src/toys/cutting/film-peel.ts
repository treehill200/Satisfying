import type { ToyModule } from '../../types';
import { clamp } from '../../engines/utils';

/** Protective Film Peel — that new-device peel, in one slow pull. */

const toy: ToyModule = {
  settings: [
    { key: 'device', label: 'Device', type: 'select', default: 'phone',
      options: [
        { value: 'phone', label: 'Phone' },
        { value: 'tablet', label: 'Tablet' },
        { value: 'panel', label: 'Glass panel' },
      ] },
    { key: 'stickiness', label: 'Film stickiness', type: 'range', min: 10, max: 90, default: 40 },
  ],
  create(env) {
    let peel = 0; // 0..1 diagonal progress
    let peelTarget = 0;
    let dragging = false;
    let done = false;
    let soundAt = 0;

    const deviceRect = () => {
      const kind = String(env.settings.device);
      let w: number;
      let h: number;
      if (kind === 'phone') {
        h = Math.min(env.height * 0.8, 520);
        w = h * 0.5;
      } else if (kind === 'tablet') {
        h = Math.min(env.height * 0.72, 460);
        w = h * 0.75;
      } else {
        w = Math.min(env.width * 0.7, 560);
        h = Math.min(env.height * 0.7, 400);
      }
      return { x: (env.width - w) / 2, y: (env.height - h) / 2, w, h };
    };

    const build = () => {
      peel = 0;
      peelTarget = 0;
      done = false;
    };
    build();
    env.setCursor('grab');

    return {
      update(dt) {
        const stick = Number(env.settings.stickiness) / 100;
        // The film resists: progress eases toward the pull target.
        peel += (peelTarget - peel) * Math.min(1, dt * (6 - stick * 4));
        if (!dragging && peel < 0.98) {
          // Film relaxes back a little when released.
          peelTarget = Math.max(peelTarget - dt * 0.12 * stick, peel * 0.98);
        }
        if (peel > 0.985 && !done) {
          done = true;
          peel = 1;
          peelTarget = 1;
          env.sound.play('sparkle', { volume: 0.8 });
          env.complete('Ahhh, fresh screen! 📱✨');
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        ctx.fillStyle = dark ? '#26232b' : '#e9e3da';
        ctx.fillRect(0, 0, width, height);
        const r = deviceRect();

        // Device body
        ctx.fillStyle = dark ? '#11131a' : '#22242e';
        ctx.beginPath();
        ctx.roundRect(r.x - 10, r.y - 10, r.w + 20, r.h + 20, 26);
        ctx.fill();
        // Pristine screen
        const g = ctx.createLinearGradient(r.x, r.y, r.x + r.w, r.y + r.h);
        g.addColorStop(0, '#3a4a6a');
        g.addColorStop(0.5, '#5a3a6a');
        g.addColorStop(1, '#2a4a5a');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.roundRect(r.x, r.y, r.w, r.h, 18);
        ctx.fill();
        // Screen glint
        ctx.fillStyle = 'rgba(255,255,255,0.1)';
        ctx.beginPath();
        ctx.moveTo(r.x + r.w * 0.1, r.y);
        ctx.lineTo(r.x + r.w * 0.35, r.y);
        ctx.lineTo(r.x + r.w * 0.15, r.y + r.h);
        ctx.lineTo(r.x, r.y + r.h * 0.8);
        ctx.fill();

        if (peel < 1) {
          // Film covers from the peel diagonal to the bottom-right.
          // Peel front runs perpendicular to the diagonal.
          const diag = peel * (r.w + r.h);
          ctx.save();
          ctx.beginPath();
          ctx.roundRect(r.x, r.y, r.w, r.h, 18);
          ctx.clip();
          // Remaining film region (beyond the front)
          ctx.beginPath();
          ctx.moveTo(r.x + diag, r.y);
          ctx.lineTo(r.x + r.w, r.y);
          ctx.lineTo(r.x + r.w, r.y + r.h);
          ctx.lineTo(r.x, r.y + r.h);
          ctx.lineTo(r.x, r.y + diag);
          ctx.closePath();
          ctx.fillStyle = dark ? 'rgba(160,175,195,0.4)' : 'rgba(200,215,230,0.55)';
          ctx.fill();
          // Little bubbles under the film
          ctx.fillStyle = 'rgba(255,255,255,0.25)';
          for (let i = 0; i < 12; i++) {
            const bx = r.x + ((i * 83) % r.w);
            const by = r.y + ((i * 131) % r.h);
            if (bx + by - r.x - r.y > diag + 20) {
              ctx.beginPath();
              ctx.arc(bx, by, 3 + (i % 3) * 2, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          // Folded-back peeled part: mirrored triangle along the front.
          const fx = r.x + diag;
          const fy = r.y + diag;
          ctx.beginPath();
          ctx.moveTo(fx, r.y);
          ctx.lineTo(r.x, fy);
          ctx.lineTo(r.x, r.y + Math.max(0, diag - r.w * 0.4));
          ctx.lineTo(r.x + Math.max(0, diag - r.h * 0.4), r.y);
          ctx.closePath();
          const fg = ctx.createLinearGradient(r.x, r.y, fx, fy);
          fg.addColorStop(0, 'rgba(225,238,250,0.9)');
          fg.addColorStop(1, 'rgba(180,200,220,0.75)');
          ctx.fillStyle = fg;
          ctx.fill();
          // Curl highlight along the fold
          ctx.strokeStyle = 'rgba(255,255,255,0.9)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(fx, r.y);
          ctx.lineTo(r.x, fy);
          ctx.stroke();
          ctx.restore();
          // Grab tab
          if (peel < 0.05) {
            ctx.fillStyle = '#e8735c';
            ctx.beginPath();
            ctx.roundRect(r.x - 14, r.y - 14, 44, 26, 8);
            ctx.fill();
            ctx.fillStyle = '#fff';
            ctx.font = '800 11px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('PULL', r.x + 8, r.y + 3);
          }
        }
      },

      pointerDown(p) {
        const r = deviceRect();
        const diag = peel * (r.w + r.h);
        const d = Math.hypot(p.x - (r.x + diag * 0.5), p.y - (r.y + diag * 0.5));
        if (d < 180 || peel < 0.05) {
          dragging = true;
          env.setCursor('grabbing');
          env.sound.play('tap', { volume: 0.4, pitch: 1.5 });
        }
      },
      pointerMove(p) {
        if (!dragging || !p.down || done) return;
        const r = deviceRect();
        const t = clamp(((p.x - r.x) + (p.y - r.y)) / (r.w + r.h), 0, 1);
        if (t > peelTarget) {
          peelTarget = Math.min(t, peelTarget + 0.03);
          const now = performance.now();
          if (now - soundAt > 160) {
            soundAt = now;
            env.sound.play('zip', { volume: 0.3, pitch: 0.7 + peel * 0.6 });
            env.caption('film peeling');
          }
        }
      },
      pointerUp() {
        dragging = false;
        env.setCursor('grab');
      },
      settingChanged(key) {
        if (key === 'device') build();
      },
      reset() { build(); },
      randomize() {
        const d = ['phone', 'tablet', 'panel'];
        env.settings.device = d[Math.floor(Math.random() * d.length)];
        build();
      },
    };
  },
};

export default toy;
