import type { ToyModule } from '../../types';
import { DirtLayer } from '../../engines/dirtLayer';
import { rand } from '../../engines/utils';

/** Window Squeegee — spray foam, then pull it off in clean straight strokes. */

const toy: ToyModule = {
  settings: [
    { key: 'blade', label: 'Blade width', type: 'range', min: 50, max: 160, default: 100 },
    { key: 'view', label: 'View outside', type: 'select', default: 'city',
      options: [
        { value: 'city', label: 'City skyline' },
        { value: 'hills', label: 'Green hills' },
        { value: 'sea', label: 'Seaside' },
      ] },
  ],
  create(env) {
    let foam!: DirtLayer;
    let haze!: DirtLayer;
    let dragging = false;
    let lx = 0;
    let ly = 0;
    let cleaned = 0;
    let checkT = 0;
    let celebrated = false;
    let squeakAt = 0;

    const build = () => {
      haze = new DirtLayer(env.width, env.height);
      haze.ctx.fillStyle = 'rgba(210,222,230,0.85)';
      haze.ctx.fillRect(0, 0, env.width, env.height);
      haze.snapshot();
      foam = new DirtLayer(env.width, env.height);
      celebrated = false;
      cleaned = 0;
    };
    build();
    env.setCursor('pointer');

    const sprayFoam = (x: number, y: number) => {
      const c = foam.ctx;
      for (let i = 0; i < 14; i++) {
        const a = rand(Math.PI * 2);
        const r = Math.sqrt(Math.random()) * 60;
        const fx = x + Math.cos(a) * r;
        const fy = y + Math.sin(a) * r;
        const g = c.createRadialGradient(fx, fy, 0, fx, fy, rand(10, 26));
        g.addColorStop(0, 'rgba(255,255,255,0.95)');
        g.addColorStop(1, 'rgba(240,248,255,0)');
        c.fillStyle = g;
        c.beginPath();
        c.arc(fx, fy, 26, 0, Math.PI * 2);
        c.fill();
      }
      env.sound.play('spray', { volume: 0.5, pitch: 1.2 });
      env.caption('spray');
    };

    const drawView = () => {
      const { ctx, width, height, theme } = env;
      const dark = theme === 'dark';
      const view = String(env.settings.view);
      const sky = ctx.createLinearGradient(0, 0, 0, height);
      if (view === 'city') {
        sky.addColorStop(0, dark ? '#2a2a4a' : '#a8d4f0');
        sky.addColorStop(1, dark ? '#4a3a5a' : '#f0d8b8');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, width, height);
        for (let i = 0; i < 14; i++) {
          const bw = 40 + ((i * 37) % 60);
          const bh = 80 + ((i * 91) % (height * 0.5));
          const x = (i / 14) * width;
          ctx.fillStyle = dark ? `rgba(20,20,40,0.9)` : `rgba(90,100,130,0.85)`;
          ctx.fillRect(x, height - bh, bw, bh);
          ctx.fillStyle = dark ? 'rgba(255,220,130,0.8)' : 'rgba(255,255,255,0.5)';
          for (let wy = height - bh + 10; wy < height - 14; wy += 22) {
            for (let wxx = x + 6; wxx < x + bw - 8; wxx += 16) {
              if ((wxx * wy) % 7 > 2) ctx.fillRect(wxx, wy, 7, 10);
            }
          }
        }
      } else if (view === 'hills') {
        sky.addColorStop(0, dark ? '#26304a' : '#bfe3f5');
        sky.addColorStop(1, dark ? '#38455c' : '#e8f5d8');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, width, height);
        for (let h = 0; h < 3; h++) {
          ctx.fillStyle = dark ? `rgba(${40 + h * 14},${70 + h * 18},${50 + h * 10},1)` : `rgba(${110 + h * 25},${170 + h * 20},${100 + h * 25},1)`;
          ctx.beginPath();
          ctx.moveTo(0, height);
          for (let x = 0; x <= width; x += 20) {
            ctx.lineTo(x, height * (0.55 + h * 0.12) + Math.sin(x * 0.008 + h * 3) * 40);
          }
          ctx.lineTo(width, height);
          ctx.fill();
        }
        ctx.fillStyle = dark ? '#e8e4c8' : '#fff8d8';
        ctx.beginPath();
        ctx.arc(width * 0.78, height * 0.2, 34, 0, Math.PI * 2);
        ctx.fill();
      } else {
        sky.addColorStop(0, dark ? '#1e2c48' : '#9cd3ee');
        sky.addColorStop(0.55, dark ? '#31445f' : '#cfeaf5');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, width, height);
        ctx.fillStyle = dark ? '#1d3a52' : '#3f92c4';
        ctx.fillRect(0, height * 0.55, width, height);
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        for (let i = 0; i < 8; i++) {
          ctx.fillRect(rand(0, width - 60), height * (0.58 + i * 0.05), rand(40, 120), 3);
        }
        ctx.fillStyle = dark ? '#c8b892' : '#f2e3bb';
        ctx.beginPath();
        ctx.moveTo(0, height);
        ctx.quadraticCurveTo(width * 0.3, height * 0.88, width, height * 0.96);
        ctx.lineTo(width, height);
        ctx.fill();
      }
    };

    return {
      update(dt) {
        checkT += dt;
        if (checkT > 0.5) {
          checkT = 0;
          cleaned = haze.cleaned();
          if (cleaned > 0.97 && !celebrated) {
            celebrated = true;
            env.complete('Streak-free shine! 🪟');
          }
        }
      },

      render() {
        const { ctx, width, height } = env;
        drawView();
        ctx.drawImage(haze.canvas, 0, 0);
        ctx.drawImage(foam.canvas, 0, 0);
        // Window frame
        ctx.strokeStyle = env.theme === 'dark' ? '#4d4438' : '#8a7355';
        ctx.lineWidth = 14;
        ctx.strokeRect(7, 7, width - 14, height - 14);
        // Squeegee visual while dragging
        if (dragging) {
          const w = Number(env.settings.blade);
          ctx.save();
          ctx.translate(lx, ly);
          ctx.fillStyle = '#2c2f38';
          ctx.fillRect(-w / 2, -8, w, 12);
          ctx.fillStyle = '#e8b04b';
          ctx.fillRect(-8, 4, 16, 46);
          ctx.restore();
        }
      },

      pointerDown(p) {
        // Quick tap = spray; press-and-drag = squeegee.
        dragging = true;
        lx = p.x;
        ly = p.y;
        sprayFoam(p.x, p.y);
      },

      pointerMove(p) {
        if (!dragging || !p.down) return;
        const w = Number(env.settings.blade);
        // Erase foam and haze in a stroke perpendicular strip.
        const steps = Math.max(1, Math.ceil(Math.hypot(p.x - lx, p.y - ly) / 8));
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const x = lx + (p.x - lx) * t;
          const y = ly + (p.y - ly) * t;
          for (let o = -w / 2; o <= w / 2; o += 12) {
            foam.erase(x + o, y, 14, 1);
            haze.erase(x + o, y, 14, 0.9);
          }
        }
        lx = p.x;
        ly = p.y;
        const now = performance.now();
        if (now - squeakAt > 300 && Math.hypot(p.dx, p.dy) > 4) {
          squeakAt = now;
          env.sound.play('scrape', { volume: 0.3, pitch: 1.8 });
          env.caption('squeak');
        }
      },

      pointerUp() {
        dragging = false;
      },
      resize() { build(); },
      settingChanged(key) {
        if (key === 'view') build();
      },
      reset() { build(); },
      randomize() {
        const v = ['city', 'hills', 'sea'];
        env.settings.view = v[Math.floor(Math.random() * v.length)];
        build();
      },
    };
  },
};

export default toy;
