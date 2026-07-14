import type { ToyModule } from '../../types';
import { ParticlePool } from '../../engines/particles';
import { rand, roundRect, TAU } from '../../engines/utils';

/** Soap Cutting — shave thin curling slices off a patterned soap bar. */

interface Slice {
  x: number; y: number; w: number; h: number;
  vx: number; vy: number; rot: number; vrot: number;
  curl: number;
  color: string;
}

const SOAPS: Record<string, { base: string; stripe: string }> = {
  rose: { base: '#f4a6bb', stripe: '#e87d9c' },
  lavender: { base: '#b9a6e8', stripe: '#9a7fd4' },
  honey: { base: '#f2c879', stripe: '#e0a84e' },
  mint: { base: '#9adcc0', stripe: '#6cc4a1' },
};

const toy: ToyModule = {
  settings: [
    { key: 'soap', label: 'Soap', type: 'select', default: 'rose',
      options: Object.keys(SOAPS).map((v) => ({ value: v, label: v[0].toUpperCase() + v.slice(1) })) },
    { key: 'thickness', label: 'Slice thickness', type: 'range', min: 8, max: 36, default: 16 },
    { key: 'pattern', label: 'Pattern', type: 'select', default: 'stripes',
      options: [
        { value: 'stripes', label: 'Stripes' },
        { value: 'dots', label: 'Dots' },
        { value: 'plain', label: 'Plain' },
      ] },
  ],
  create(env) {
    let barLeft = 0;
    let barRight = 0;
    let barTop = 0;
    let barBottom = 0;
    let slices: Slice[] = [];
    const crumbs = new ParticlePool(250);
    let cutting = false;
    let cutX = 0;
    let cutProgress = 0;

    const build = () => {
      const bw = Math.min(env.width * 0.66, 560);
      const bh = Math.min(env.height * 0.3, 170);
      barLeft = (env.width - bw) / 2;
      barRight = barLeft + bw;
      barTop = env.height * 0.42 - bh / 2;
      barBottom = barTop + bh;
      slices = [];
      crumbs.clear();
    };
    build();
    env.setCursor('crosshair');

    const finishCut = () => {
      const colors = SOAPS[String(env.settings.soap)] ?? SOAPS.rose;
      const th = Math.min(Number(env.settings.thickness), barRight - barLeft);
      const sw = Math.min(th, barRight - cutX);
      if (sw < 3) return;
      slices.push({
        x: barRight - sw / 2,
        y: (barTop + barBottom) / 2,
        w: sw,
        h: barBottom - barTop,
        vx: rand(30, 90),
        vy: rand(-60, -20),
        rot: 0,
        vrot: rand(1.5, 4),
        curl: rand(0.4, 1),
        color: colors.base,
      });
      barRight -= sw;
      env.sound.play('slice', { volume: 0.9 });
      env.caption('slice');
      env.vibrate(20);
      for (let i = 0; i < 10; i++) {
        crumbs.spawn({
          x: barRight + rand(-4, 6),
          y: rand(barTop, barBottom),
          vx: rand(-20, 60),
          vy: rand(-40, 10),
          maxLife: rand(1, 2.5),
          size: rand(1.5, 4),
          color: colors.stripe,
        });
      }
      if (barRight - barLeft < 10) {
        env.complete('Bar fully sliced! 🧼');
      }
    };

    return {
      update(dt) {
        crumbs.update(dt, 700, 0.6);
        for (const s of slices) {
          s.vy += 800 * dt;
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.rot += s.vrot * dt;
          if (s.y > env.height - 40 - s.h / 4) {
            s.y = env.height - 40 - s.h / 4;
            s.vy *= -0.25;
            s.vx *= 0.8;
            s.vrot *= 0.6;
          }
        }
        if (slices.length > 40) slices.splice(0, slices.length - 40);
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        ctx.fillStyle = dark ? '#2a2530' : '#f7efe8';
        ctx.fillRect(0, 0, width, height);
        // Cutting board
        ctx.fillStyle = dark ? '#3a3244' : '#e2cfb8';
        roundRect(ctx, width * 0.08, height - 44, width * 0.84, 26, 13);
        ctx.fill();

        const colors = SOAPS[String(env.settings.soap)] ?? SOAPS.rose;
        // Bar
        if (barRight - barLeft > 2) {
          ctx.save();
          roundRect(ctx, barLeft, barTop, barRight - barLeft, barBottom - barTop, 16);
          ctx.fillStyle = colors.base;
          ctx.fill();
          ctx.clip();
          const pattern = String(env.settings.pattern);
          ctx.fillStyle = colors.stripe;
          if (pattern === 'stripes') {
            for (let x = barLeft - 40; x < barRight; x += 34) {
              ctx.save();
              ctx.translate(x, barTop);
              ctx.rotate(0.4);
              ctx.fillRect(0, -40, 12, (barBottom - barTop) * 1.8);
              ctx.restore();
            }
          } else if (pattern === 'dots') {
            for (let x = barLeft + 16; x < barRight; x += 40)
              for (let y = barTop + 20; y < barBottom; y += 40) {
                ctx.beginPath();
                ctx.arc(x, y, 8, 0, TAU);
                ctx.fill();
              }
          }
          // Sheen
          const g = ctx.createLinearGradient(0, barTop, 0, barBottom);
          g.addColorStop(0, 'rgba(255,255,255,0.35)');
          g.addColorStop(0.4, 'rgba(255,255,255,0)');
          ctx.fillStyle = g;
          ctx.fillRect(barLeft, barTop, barRight - barLeft, barBottom - barTop);
          ctx.restore();
          // Cut guide while dragging
          if (cutting) {
            ctx.strokeStyle = dark ? 'rgba(255,255,255,0.6)' : 'rgba(60,40,50,0.5)';
            ctx.setLineDash([6, 6]);
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(cutX, barTop - 14);
            ctx.lineTo(cutX, barTop + (barBottom - barTop) * cutProgress);
            ctx.stroke();
            ctx.setLineDash([]);
          }
        }

        // Fallen slices with curl
        for (const s of slices) {
          ctx.save();
          ctx.translate(s.x, s.y);
          ctx.rotate(s.rot);
          ctx.fillStyle = s.color;
          ctx.beginPath();
          // Curled slice: draw as arc strip
          const curl = s.curl;
          ctx.ellipse(0, 0, s.w / 2 + s.h * 0.12, s.h / 2, curl * 0.5, 0, TAU);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.4)';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.restore();
        }
        crumbs.draw(ctx);

        if (barRight - barLeft <= 2 && slices.length > 0) {
          ctx.fillStyle = dark ? '#c7c2bb' : '#6a645c';
          ctx.font = '700 16px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('Press Reset for a fresh bar 🧼', width / 2, height * 0.3);
        }
      },

      pointerDown(p) {
        const th = Number(env.settings.thickness);
        if (p.x > barRight - th * 3 && p.x < barRight + 40 && p.y < (barTop + barBottom) / 2) {
          cutting = true;
          cutX = Math.max(barLeft + 2, barRight - th);
          cutProgress = 0;
        }
      },

      pointerMove(p) {
        if (!cutting || !p.down) return;
        cutProgress = Math.max(cutProgress, Math.min(1, (p.y - barTop) / (barBottom - barTop)));
        if (Math.random() < 0.2) env.sound.play('scrape', { volume: 0.25, pitch: 1.4 });
        if (cutProgress >= 0.98) {
          cutting = false;
          finishCut();
        }
      },

      pointerUp() {
        cutting = false;
        cutProgress = 0;
      },

      resize() { build(); },
      reset() { build(); },
      randomize() {
        const keys = Object.keys(SOAPS);
        env.settings.soap = keys[Math.floor(Math.random() * keys.length)];
        const pats = ['stripes', 'dots', 'plain'];
        env.settings.pattern = pats[Math.floor(Math.random() * pats.length)];
        build();
      },
    };
  },
};

export default toy;
