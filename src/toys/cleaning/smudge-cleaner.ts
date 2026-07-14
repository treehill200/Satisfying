import type { ToyModule } from '../../types';
import { DirtLayer } from '../../engines/dirtLayer';
import { rand, TAU } from '../../engines/utils';

/** Screen Smudge Cleaner — wipe fingerprints off glass until it squeaks. */

const toy: ToyModule = {
  settings: [
    { key: 'cloth', label: 'Cloth size', type: 'range', min: 30, max: 90, default: 55 },
    { key: 'smudges', label: 'Smudge amount', type: 'range', min: 10, max: 60, default: 30 },
    { key: 'wallpaper', label: 'Wallpaper', type: 'select', default: 'gradient',
      options: [
        { value: 'gradient', label: 'Gradient' },
        { value: 'mountains', label: 'Mountains' },
        { value: 'bubbles', label: 'Bubbles' },
      ] },
  ],
  create(env) {
    let smudge!: DirtLayer;
    let cleaned = 0;
    let checkT = 0;
    let celebrated = false;
    let cx = -100;
    let cy = -100;
    let wiping = false;
    let soundAt = 0;

    const phoneRect = () => {
      const h = Math.min(env.height * 0.82, 560);
      const w = Math.min(env.width * 0.6, h * 0.52);
      return { x: (env.width - w) / 2, y: (env.height - h) / 2, w, h };
    };

    const build = () => {
      smudge = new DirtLayer(env.width, env.height);
      const c = smudge.ctx;
      const r = phoneRect();
      c.save();
      c.beginPath();
      c.roundRect(r.x + 8, r.y + 8, r.w - 16, r.h - 16, 24);
      c.clip();
      const n = Number(env.settings.smudges);
      // Fingerprints: clusters of small arcs.
      for (let i = 0; i < n; i++) {
        const fx = rand(r.x + 20, r.x + r.w - 20);
        const fy = rand(r.y + 20, r.y + r.h - 20);
        c.strokeStyle = `rgba(200,205,215,${rand(0.25, 0.45)})`;
        c.lineWidth = 1.3;
        for (let ring = 3; ring < 14; ring += 2) {
          c.beginPath();
          c.arc(fx, fy, ring, rand(TAU), rand(TAU) + rand(2, 5));
          c.stroke();
        }
      }
      // Greasy swipes
      for (let i = 0; i < n / 3; i++) {
        const sx = rand(r.x, r.x + r.w);
        const sy = rand(r.y, r.y + r.h);
        const g = c.createRadialGradient(sx, sy, 0, sx, sy, rand(30, 70));
        g.addColorStop(0, 'rgba(210,215,225,0.35)');
        g.addColorStop(1, 'rgba(210,215,225,0)');
        c.fillStyle = g;
        c.beginPath();
        c.ellipse(sx, sy, rand(40, 90), rand(20, 40), rand(TAU), 0, TAU);
        c.fill();
      }
      c.restore();
      smudge.snapshot();
      cleaned = 0;
      celebrated = false;
    };
    build();
    env.setCursor('pointer');

    return {
      update(dt) {
        checkT += dt;
        if (checkT > 0.5) {
          checkT = 0;
          cleaned = smudge.cleaned();
          if (cleaned > 0.97 && !celebrated) {
            celebrated = true;
            env.complete('Squeaky clean! 📱✨');
          }
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        ctx.fillStyle = dark ? '#26232c' : '#e8e2da';
        ctx.fillRect(0, 0, width, height);
        const r = phoneRect();

        // Phone body
        ctx.fillStyle = dark ? '#0e0e14' : '#1c1e26';
        ctx.beginPath();
        ctx.roundRect(r.x, r.y, r.w, r.h, 32);
        ctx.fill();
        // Screen wallpaper
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(r.x + 8, r.y + 8, r.w - 16, r.h - 16, 24);
        ctx.clip();
        const wp = String(env.settings.wallpaper);
        if (wp === 'gradient') {
          const g = ctx.createLinearGradient(r.x, r.y, r.x + r.w, r.y + r.h);
          g.addColorStop(0, '#7f6bd9');
          g.addColorStop(0.5, '#e070a8');
          g.addColorStop(1, '#f2b555');
          ctx.fillStyle = g;
          ctx.fillRect(r.x, r.y, r.w, r.h);
        } else if (wp === 'mountains') {
          ctx.fillStyle = '#2a3555';
          ctx.fillRect(r.x, r.y, r.w, r.h);
          ctx.fillStyle = '#e8ddc8';
          ctx.beginPath();
          ctx.arc(r.x + r.w * 0.7, r.y + r.h * 0.22, 26, 0, TAU);
          ctx.fill();
          for (let m = 0; m < 3; m++) {
            ctx.fillStyle = `hsl(255 30% ${28 + m * 12}%)`;
            ctx.beginPath();
            ctx.moveTo(r.x, r.y + r.h);
            for (let x = 0; x <= r.w; x += 12) {
              ctx.lineTo(r.x + x, r.y + r.h * (0.55 + m * 0.13) + Math.sin(x * 0.05 + m * 9) * 26);
            }
            ctx.lineTo(r.x + r.w, r.y + r.h);
            ctx.fill();
          }
        } else {
          ctx.fillStyle = '#154a52';
          ctx.fillRect(r.x, r.y, r.w, r.h);
          for (let i = 0; i < 16; i++) {
            ctx.fillStyle = `hsla(${170 + i * 8}, 60%, 60%, 0.5)`;
            ctx.beginPath();
            ctx.arc(r.x + ((i * 83) % r.w), r.y + ((i * 131) % r.h), 12 + (i % 4) * 10, 0, TAU);
            ctx.fill();
          }
        }
        // Clock
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        ctx.font = `800 ${r.w * 0.16}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('9:41', r.x + r.w / 2, r.y + r.h * 0.2);
        ctx.restore();

        // Smudges above wallpaper
        ctx.drawImage(smudge.canvas, 0, 0);

        // Cloth
        if (wiping) {
          const R = Number(env.settings.cloth);
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(0.2);
          ctx.fillStyle = 'rgba(120,180,220,0.9)';
          ctx.beginPath();
          ctx.roundRect(-R / 2, -R / 2, R, R, R * 0.3);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.5)';
          ctx.lineWidth = 2;
          for (let i = -1; i <= 1; i++) {
            ctx.beginPath();
            ctx.moveTo(-R / 2 + 6, i * R * 0.22);
            ctx.lineTo(R / 2 - 6, i * R * 0.22);
            ctx.stroke();
          }
          ctx.restore();
        }
      },

      pointerDown(p) {
        wiping = true;
        cx = p.x;
        cy = p.y;
      },
      pointerMove(p) {
        if (!p.down) return;
        const R = Number(env.settings.cloth);
        smudge.eraseStroke(cx, cy, p.x, p.y, R * 0.55, 0.7);
        cx = p.x;
        cy = p.y;
        const now = performance.now();
        if (now - soundAt > 300 && Math.hypot(p.dx, p.dy) > 5) {
          soundAt = now;
          env.sound.play('scrape', { volume: 0.2, pitch: 2.2 });
          env.caption('wiping glass');
        }
      },
      pointerUp() {
        wiping = false;
      },
      resize() { build(); },
      settingChanged(key) {
        if (key !== 'cloth') build();
      },
      reset() { build(); },
      randomize() {
        const w = ['gradient', 'mountains', 'bubbles'];
        env.settings.wallpaper = w[Math.floor(Math.random() * w.length)];
        env.settings.smudges = Math.round(rand(15, 60));
        build();
      },
    };
  },
};

export default toy;
