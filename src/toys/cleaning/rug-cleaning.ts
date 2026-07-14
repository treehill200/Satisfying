import type { ToyModule } from '../../types';
import { DirtLayer } from '../../engines/dirtLayer';
import { rand, TAU } from '../../engines/utils';

/** Dirty Rug Cleaning — soap, scrub and rinse to reveal the pattern. */

const toy: ToyModule = {
  settings: [
    { key: 'tool', label: 'Tool', type: 'select', default: 'soap',
      options: [
        { value: 'soap', label: '🧴 Soap' },
        { value: 'brush', label: '🧽 Scrub brush' },
        { value: 'rinse', label: '🚿 Rinse' },
      ] },
    { key: 'brushSize', label: 'Brush size', type: 'range', min: 20, max: 70, default: 40 },
    { key: 'rug', label: 'Rug pattern', type: 'select', default: 'persian',
      options: [
        { value: 'persian', label: 'Persian red' },
        { value: 'geometric', label: 'Geometric teal' },
        { value: 'sunburst', label: 'Sunburst' },
      ] },
  ],
  create(env) {
    let dirt!: DirtLayer;
    let soap!: DirtLayer; // foam painted where soaped (regular canvas usage)
    let rug!: HTMLCanvasElement;
    let cleaned = 0;
    let checkT = 0;
    let celebrated = false;
    let soundAt = 0;

    const rugRect = () => {
      const m = 40;
      return { x: m, y: m, w: env.width - m * 2, h: env.height - m * 2 };
    };

    const paintRug = () => {
      rug = document.createElement('canvas');
      rug.width = env.width;
      rug.height = env.height;
      const c = rug.getContext('2d')!;
      const r = rugRect();
      const style = String(env.settings.rug);
      if (style === 'persian') {
        c.fillStyle = '#a83232';
        c.fillRect(r.x, r.y, r.w, r.h);
        c.strokeStyle = '#e8c85a';
        c.lineWidth = 6;
        c.strokeRect(r.x + 14, r.y + 14, r.w - 28, r.h - 28);
        c.strokeRect(r.x + 30, r.y + 30, r.w - 60, r.h - 60);
        c.fillStyle = '#2c5c8a';
        c.beginPath();
        c.ellipse(r.x + r.w / 2, r.y + r.h / 2, r.w * 0.22, r.h * 0.28, 0, 0, TAU);
        c.fill();
        c.fillStyle = '#e8c85a';
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TAU;
          c.beginPath();
          c.arc(r.x + r.w / 2 + Math.cos(a) * r.w * 0.32, r.y + r.h / 2 + Math.sin(a) * r.h * 0.36, 12, 0, TAU);
          c.fill();
        }
      } else if (style === 'geometric') {
        c.fillStyle = '#2a7a78';
        c.fillRect(r.x, r.y, r.w, r.h);
        const s = 44;
        for (let y = r.y; y < r.y + r.h - s / 2; y += s) {
          for (let x = r.x; x < r.x + r.w - s / 2; x += s) {
            c.fillStyle = ((x + y) / s) % 2 ? '#e8dcc0' : '#e0784a';
            c.beginPath();
            c.moveTo(x + s / 2, y + 6);
            c.lineTo(x + s - 6, y + s / 2);
            c.lineTo(x + s / 2, y + s - 6);
            c.lineTo(x + 6, y + s / 2);
            c.closePath();
            c.fill();
          }
        }
      } else {
        c.fillStyle = '#3c3560';
        c.fillRect(r.x, r.y, r.w, r.h);
        const cx = r.x + r.w / 2;
        const cy = r.y + r.h / 2;
        for (let i = 0; i < 18; i++) {
          c.fillStyle = i % 2 ? '#f2a444' : '#e86a5c';
          c.beginPath();
          c.moveTo(cx, cy);
          c.arc(cx, cy, Math.max(r.w, r.h), (i / 18) * TAU, ((i + 0.5) / 18) * TAU);
          c.closePath();
          c.fill();
        }
        c.save();
        c.beginPath();
        c.rect(0, 0, env.width, env.height);
        c.rect(r.x, r.y, r.w, r.h);
        c.clip('evenodd');
        c.clearRect(0, 0, env.width, env.height);
        c.restore();
      }
    };

    const build = () => {
      paintRug();
      const r = rugRect();
      dirt = new DirtLayer(env.width, env.height);
      const c = dirt.ctx;
      c.save();
      c.beginPath();
      c.rect(r.x, r.y, r.w, r.h);
      c.clip();
      c.fillStyle = 'rgba(70,58,42,0.92)';
      c.fillRect(r.x, r.y, r.w, r.h);
      for (let i = 0; i < 130; i++) {
        c.fillStyle = `rgba(${40 + rand(30)},${35 + rand(25)},${25 + rand(20)},${rand(0.3, 0.7)})`;
        c.beginPath();
        c.arc(rand(r.x, r.x + r.w), rand(r.y, r.y + r.h), rand(15, 60), 0, TAU);
        c.fill();
      }
      c.restore();
      dirt.snapshot();
      soap = new DirtLayer(env.width, env.height);
      cleaned = 0;
      celebrated = false;
    };
    build();
    env.setCursor('pointer');

    const soapAlphaAt = (x: number, y: number): number => {
      try {
        return soap.ctx.getImageData(Math.max(0, x | 0), Math.max(0, y | 0), 1, 1).data[3] / 255;
      } catch {
        return 0;
      }
    };

    return {
      update(dt) {
        checkT += dt;
        if (checkT > 0.6) {
          checkT = 0;
          cleaned = dirt.cleaned();
          if (cleaned > 0.96 && !celebrated) {
            celebrated = true;
            env.complete('The rug is beautiful again! 🧼');
          }
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        ctx.fillStyle = theme === 'dark' ? '#242128' : '#e6dfd4';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(rug, 0, 0);
        ctx.drawImage(dirt.canvas, 0, 0);
        ctx.drawImage(soap.canvas, 0, 0);
        // Progress bar
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.beginPath();
        ctx.roundRect(14, 12, 150, 22, 11);
        ctx.fill();
        ctx.fillStyle = '#7ed9a1';
        ctx.beginPath();
        ctx.roundRect(17, 15, 144 * cleaned, 16, 8);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = '700 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${Math.round(cleaned * 100)}%`, 89, 27);
      },

      pointerDown(p) {
        this.pointerMove!(p);
      },

      pointerMove(p) {
        if (!p.down) return;
        const tool = String(env.settings.tool);
        const R = Number(env.settings.brushSize);
        const now = performance.now();
        if (tool === 'soap') {
          const c = soap.ctx;
          const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, R);
          g.addColorStop(0, 'rgba(255,255,255,0.85)');
          g.addColorStop(1, 'rgba(240,248,255,0)');
          c.fillStyle = g;
          c.beginPath();
          c.arc(p.x, p.y, R, 0, TAU);
          c.fill();
          if (now - soundAt > 250) {
            soundAt = now;
            env.sound.play('squish', { volume: 0.4, pitch: 1.3 });
            env.caption('soaping');
          }
        } else if (tool === 'brush') {
          // Scrubbing only lifts dirt where there is soap.
          const soapiness = soapAlphaAt(p.x, p.y);
          if (soapiness > 0.1) {
            dirt.erase(p.x, p.y, R * 0.9, 0.25 + soapiness * 0.5);
            if (now - soundAt > 200) {
              soundAt = now;
              env.sound.play('scrape', { volume: 0.4 });
              env.caption('scrub scrub');
            }
          }
        } else {
          // Rinse: clears foam, lifts a little dirt.
          soap.erase(p.x, p.y, R * 1.2, 0.8);
          dirt.erase(p.x, p.y, R * 0.8, 0.08);
          if (now - soundAt > 260) {
            soundAt = now;
            env.sound.play('splash', { volume: 0.35 });
            env.caption('rinsing');
          }
        }
      },

      resize() { build(); },
      settingChanged(key) {
        if (key === 'rug') build();
      },
      reset() { build(); },
      randomize() {
        const r = ['persian', 'geometric', 'sunburst'];
        env.settings.rug = r[Math.floor(Math.random() * r.length)];
        build();
      },
    };
  },
};

export default toy;
