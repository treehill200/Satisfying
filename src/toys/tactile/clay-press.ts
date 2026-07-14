import type { ToyModule } from '../../types';
import { TAU } from '../../engines/utils';

/** Clay Press — stamp shapes into soft clay, then roll it smooth again. */

interface Imprint {
  x: number; y: number;
  shape: string;
  size: number;
  depth: number; // fades toward 0 when rolled
  rot: number;
}

const SHAPES = ['star', 'heart', 'circle', 'flower', 'moon', 'letter'];

const toy: ToyModule = {
  settings: [
    { key: 'tool', label: 'Tool', type: 'select', default: 'stamp',
      options: [
        { value: 'stamp', label: '🔖 Stamp' },
        { value: 'roller', label: '🧻 Roller' },
      ] },
    { key: 'shape', label: 'Stamp shape', type: 'select', default: 'star',
      options: SHAPES.map((s) => ({ value: s, label: s[0].toUpperCase() + s.slice(1) })) },
    { key: 'size', label: 'Stamp size', type: 'range', min: 24, max: 90, default: 50 },
    { key: 'clay', label: 'Clay color', type: 'select', default: 'terracotta',
      options: [
        { value: 'terracotta', label: 'Terracotta' },
        { value: 'grey', label: 'Stone grey' },
        { value: 'blue', label: 'Porcelain blue' },
        { value: 'cream', label: 'Cream' },
      ] },
  ],
  create(env) {
    let imprints: Imprint[] = [];
    let letterIdx = 0;
    let rolling = false;
    let rollerY = 0;
    let rollerX = 0;

    const CLAYS: Record<string, { l: string; d: string }> = {
      terracotta: { l: '#cf8a63', d: '#9c5f40' },
      grey: { l: '#a8a49e', d: '#736f68' },
      blue: { l: '#8fb2c9', d: '#5d7f96' },
      cream: { l: '#e3d3b5', d: '#b09c78' },
    };

    env.setCursor('pointer');

    const drawShape = (ctx: CanvasRenderingContext2D, shape: string, s: number) => {
      ctx.beginPath();
      if (shape === 'star') {
        for (let i = 0; i < 10; i++) {
          const r = i % 2 === 0 ? s : s * 0.45;
          const a = (i / 10) * TAU - Math.PI / 2;
          const x = Math.cos(a) * r;
          const y = Math.sin(a) * r;
          i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.closePath();
      } else if (shape === 'heart') {
        ctx.moveTo(0, s * 0.35);
        ctx.bezierCurveTo(-s * 1.1, -s * 0.5, -s * 0.4, -s * 1.1, 0, -s * 0.35);
        ctx.bezierCurveTo(s * 0.4, -s * 1.1, s * 1.1, -s * 0.5, 0, s * 0.35);
        ctx.closePath();
      } else if (shape === 'circle') {
        ctx.arc(0, 0, s * 0.8, 0, TAU);
      } else if (shape === 'flower') {
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU;
          ctx.moveTo(0, 0);
          ctx.arc(Math.cos(a) * s * 0.5, Math.sin(a) * s * 0.5, s * 0.34, 0, TAU);
        }
      } else if (shape === 'moon') {
        ctx.arc(0, 0, s * 0.8, 0.6, TAU - 0.6);
        ctx.arc(s * 0.5, 0, s * 0.55, TAU - 0.9, 0.9, true);
        ctx.closePath();
      }
    };

    return {
      update(dt) {
        if (rolling) {
          // Roller smooths imprints beneath it.
          for (const im of imprints) {
            if (Math.abs(im.y - rollerY) < 60 && Math.abs(im.x - rollerX) < 130) {
              im.depth = Math.max(0, im.depth - dt * 2.4);
            }
          }
          imprints = imprints.filter((im) => im.depth > 0.02);
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        ctx.fillStyle = dark ? '#252129' : '#ece4d8';
        ctx.fillRect(0, 0, width, height);
        const clay = CLAYS[String(env.settings.clay)] ?? CLAYS.terracotta;

        // Clay slab
        const m = 30;
        const g = ctx.createLinearGradient(0, m, 0, height - m);
        g.addColorStop(0, clay.l);
        g.addColorStop(1, clay.d);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.roundRect(m, m, width - m * 2, height - m * 2, 26);
        ctx.fill();

        // Imprints: dark inset + light lower edge for depth.
        for (const im of imprints) {
          ctx.save();
          ctx.translate(im.x, im.y);
          ctx.rotate(im.rot);
          ctx.globalAlpha = im.depth;
          if (im.shape === 'letter') {
            ctx.font = `900 ${im.size * 1.6}px Georgia, serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            const ch = String.fromCharCode(65 + (Math.abs(Math.round(im.x + im.y)) % 26));
            ctx.fillStyle = 'rgba(255,255,255,0.28)';
            ctx.fillText(ch, 2, 3);
            ctx.fillStyle = 'rgba(40,20,10,0.5)';
            ctx.fillText(ch, 0, 0);
          } else {
            ctx.translate(2, 3);
            drawShape(ctx, im.shape, im.size);
            ctx.fillStyle = 'rgba(255,255,255,0.28)';
            ctx.fill();
            ctx.translate(-2, -3);
            drawShape(ctx, im.shape, im.size);
            ctx.fillStyle = 'rgba(40,20,10,0.48)';
            ctx.fill();
          }
          ctx.restore();
        }
        ctx.globalAlpha = 1;

        // Roller visual
        if (rolling) {
          ctx.fillStyle = dark ? '#c9c2b8' : '#8a7f70';
          ctx.beginPath();
          ctx.roundRect(rollerX - 120, rollerY - 22, 240, 44, 22);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.3)';
          ctx.fillRect(rollerX - 120, rollerY - 14, 240, 8);
        }
      },

      pointerDown(p) {
        if (String(env.settings.tool) === 'stamp') {
          const shape = String(env.settings.shape);
          imprints.push({
            x: p.x, y: p.y,
            shape,
            size: Number(env.settings.size),
            depth: 1,
            rot: (Math.random() - 0.5) * 0.3,
          });
          if (shape === 'letter') letterIdx++;
          if (imprints.length > 80) imprints.shift();
          env.sound.play('squish', { volume: 0.7, pitch: 1.2 });
          env.caption('stamp press');
          env.vibrate(15);
        } else {
          rolling = true;
          rollerX = p.x;
          rollerY = p.y;
          env.setCursor('grabbing');
        }
      },
      pointerMove(p) {
        if (rolling && p.down) {
          rollerX = p.x;
          rollerY = p.y;
          if (Math.random() < 0.12) env.sound.play('squish', { volume: 0.3, pitch: 0.7 });
        }
      },
      pointerUp() {
        rolling = false;
        env.setCursor('pointer');
      },
      reset() {
        imprints = [];
        letterIdx = 0;
      },
      randomize() {
        imprints = [];
        const shapes = SHAPES.filter((s) => s !== 'letter');
        for (let i = 0; i < 12; i++) {
          imprints.push({
            x: 60 + Math.random() * (env.width - 120),
            y: 60 + Math.random() * (env.height - 120),
            shape: shapes[Math.floor(Math.random() * shapes.length)],
            size: 30 + Math.random() * 40,
            depth: 0.5 + Math.random() * 0.5,
            rot: (Math.random() - 0.5) * 0.6,
          });
        }
      },
    };
  },
};

export default toy;
