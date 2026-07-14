import type { ToyModule } from '../../types';
import { rand, TAU } from '../../engines/utils';

/** Paint Mixing Tray — add paint blobs and blend them with a palette knife. */

interface PaintDot {
  x: number; y: number;
  r: number;
  cr: number; cg: number; cb: number;
}

const SWATCHES = [
  [235, 70, 70], [245, 160, 50], [250, 220, 70], [90, 190, 100],
  [70, 140, 230], [150, 90, 220], [245, 245, 245], [45, 42, 48],
];

const toy: ToyModule = {
  settings: [
    { key: 'color', label: 'Paint color', type: 'select', default: '0',
      options: ['Red', 'Orange', 'Yellow', 'Green', 'Blue', 'Purple', 'White', 'Black']
        .map((l, i) => ({ value: String(i), label: l })) },
    { key: 'blob', label: 'Blob size', type: 'range', min: 20, max: 80, default: 45 },
    { key: 'knife', label: 'Knife width', type: 'range', min: 20, max: 90, default: 50 },
  ],
  create(env) {
    let dots: PaintDot[] = [];
    const maxDots = Math.floor(900 * env.quality);
    let mixSound = 0;

    env.setCursor('pointer');

    const addBlob = (x: number, y: number) => {
      const c = SWATCHES[Number(env.settings.color)] ?? SWATCHES[0];
      const R = Number(env.settings.blob);
      const n = Math.floor(R * 0.8);
      for (let i = 0; i < n; i++) {
        if (dots.length >= maxDots) dots.shift();
        const a = rand(TAU);
        const r = Math.sqrt(Math.random()) * R;
        dots.push({
          x: x + Math.cos(a) * r,
          y: y + Math.sin(a) * r,
          r: rand(6, 14),
          cr: c[0] + rand(-12, 12),
          cg: c[1] + rand(-12, 12),
          cb: c[2] + rand(-12, 12),
        });
      }
      env.sound.play('squish', { volume: 0.6, pitch: 1.1 });
      env.caption('paint blob');
    };

    return {
      update() { /* paint is static until stirred */ },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        // Tray
        ctx.fillStyle = dark ? '#2b2830' : '#efeae2';
        ctx.fillRect(0, 0, width, height);
        ctx.strokeStyle = dark ? '#3d3945' : '#d8d0c4';
        ctx.lineWidth = 12;
        ctx.strokeRect(6, 6, width - 12, height - 12);

        for (const d of dots) {
          ctx.fillStyle = `rgb(${d.cr | 0},${d.cg | 0},${d.cb | 0})`;
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r, 0, TAU);
          ctx.fill();
        }

        if (dots.length === 0) {
          ctx.fillStyle = dark ? '#8d8780' : '#9a938a';
          ctx.font = '700 16px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('Tap to add paint · drag to mix with the knife', width / 2, height / 2);
        }
      },

      pointerDown(p) {
        addBlob(p.x, p.y);
      },

      pointerMove(p) {
        if (!p.down) return;
        const R = Number(env.settings.knife);
        const speed = Math.hypot(p.dx, p.dy);
        if (speed < 1) return;
        // Knife drags nearby paint along and blends neighboring colors.
        let touched = 0;
        for (const d of dots) {
          const dx = d.x - p.x;
          const dy = d.y - p.y;
          const dist = Math.hypot(dx, dy);
          if (dist < R) {
            const f = 1 - dist / R;
            d.x += p.dx * f * 0.9;
            d.y += p.dy * f * 0.9;
            touched++;
          }
        }
        // Blend pairs of close dots (realistic-ish subtractive mixing).
        if (touched > 0) {
          for (let k = 0; k < Math.min(40, touched); k++) {
            const i = Math.floor(Math.random() * dots.length);
            const a = dots[i];
            if (!a || Math.hypot(a.x - p.x, a.y - p.y) > R) continue;
            for (let j = i + 1; j < Math.min(i + 8, dots.length); j++) {
              const b = dots[j];
              if (Math.hypot(a.x - b.x, a.y - b.y) < (a.r + b.r) * 0.7) {
                // Mix multiplicatively then brighten — approximates pigment mixing.
                const mr = Math.sqrt(((a.cr * a.cr + b.cr * b.cr) / 2) * 0.92);
                const mg = Math.sqrt(((a.cg * a.cg + b.cg * b.cg) / 2) * 0.92);
                const mb = Math.sqrt(((a.cb * a.cb + b.cb * b.cb) / 2) * 0.92);
                a.cr = a.cr * 0.8 + mr * 0.2;
                a.cg = a.cg * 0.8 + mg * 0.2;
                a.cb = a.cb * 0.8 + mb * 0.2;
                b.cr = b.cr * 0.8 + mr * 0.2;
                b.cg = b.cg * 0.8 + mg * 0.2;
                b.cb = b.cb * 0.8 + mb * 0.2;
              }
            }
          }
          const now = performance.now();
          if (now - mixSound > 300) {
            mixSound = now;
            env.sound.play('squish', { volume: 0.35, pitch: 0.8 });
            env.caption('mixing paint');
          }
        }
      },

      reset() { dots = []; },
      randomize() {
        dots = [];
        for (let i = 0; i < 4; i++) {
          env.settings.color = String(Math.floor(Math.random() * SWATCHES.length));
          addBlob(rand(env.width * 0.25, env.width * 0.75), rand(env.height * 0.25, env.height * 0.75));
        }
      },
    };
  },
};

export default toy;
