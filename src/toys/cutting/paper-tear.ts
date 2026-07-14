import type { ToyModule } from '../../types';
import { rand } from '../../engines/utils';

/** Paper Tear — tear sheets along fuzzy organic edges. */

interface TornHalf {
  edge: { x: number; y: number }[]; // tear path in sheet coords
  side: 'left' | 'right' | 'top' | 'bottom';
  x: number; y: number; // drift offset
  vx: number; vy: number;
  rot: number; vrot: number;
}

const toy: ToyModule = {
  settings: [
    { key: 'paper', label: 'Paper', type: 'select', default: 'notebook',
      options: [
        { value: 'notebook', label: 'Notebook page' },
        { value: 'kraft', label: 'Kraft paper' },
        { value: 'newsprint', label: 'Newsprint' },
        { value: 'pastel', label: 'Pastel sheet' },
      ] },
    { key: 'guide', label: 'Show tear guide', type: 'toggle', default: true },
    { key: 'roughness', label: 'Edge roughness', type: 'range', min: 2, max: 14, default: 7 },
  ],
  create(env) {
    let tearPath: { x: number; y: number }[] = [];
    let tearing = false;
    let halves: TornHalf[] = [];
    let sheetsTorn = 0;
    let soundAt = 0;

    const sheetRect = () => {
      const w = Math.min(env.width * 0.62, 420);
      const h = Math.min(env.height * 0.72, 520);
      return { x: (env.width - w) / 2, y: (env.height - h) / 2, w, h };
    };

    const PAPERS: Record<string, { bg: string; line?: string }> = {
      notebook: { bg: '#fdfbf2', line: 'rgba(120,150,200,0.4)' },
      kraft: { bg: '#c9a878' },
      newsprint: { bg: '#e8e4d8', line: 'rgba(80,80,80,0.18)' },
      pastel: { bg: '#f5d8e0' },
    };

    const build = () => {
      tearPath = [];
      tearing = false;
      halves = [];
    };
    build();
    env.setCursor('crosshair');

    const finishTear = () => {
      if (tearPath.length < 5) {
        tearPath = [];
        return;
      }
      const r = sheetRect();
      // Determine if the tear spans left→right or top→bottom.
      const first = tearPath[0];
      const last = tearPath[tearPath.length - 1];
      const horizontal = Math.abs(last.x - first.x) > Math.abs(last.y - first.y);
      // Extend to the edges.
      const path = [
        horizontal ? { x: r.x - 4, y: first.y } : { x: first.x, y: r.y - 4 },
        ...tearPath,
        horizontal ? { x: r.x + r.w + 4, y: last.y } : { x: last.x, y: r.y + r.h + 4 },
      ];
      halves = [
        {
          edge: path, side: horizontal ? 'top' : 'left',
          x: 0, y: 0,
          vx: horizontal ? rand(-16, 16) : rand(-90, -40),
          vy: horizontal ? rand(-90, -40) : rand(-16, 16),
          rot: 0, vrot: rand(-0.4, -0.1),
        },
        {
          edge: path, side: horizontal ? 'bottom' : 'right',
          x: 0, y: 0,
          vx: horizontal ? rand(-16, 16) : rand(40, 90),
          vy: horizontal ? rand(40, 90) : rand(-16, 16),
          rot: 0, vrot: rand(0.1, 0.4),
        },
      ];
      sheetsTorn++;
      tearPath = [];
      env.sound.play('tear', { volume: 1 });
      env.caption('rrrrip!');
      env.vibrate(35);
      env.complete('Satisfying tear! 📄');
      setTimeout(() => build(), 1900);
    };

    const drawSheetBody = (ctx: CanvasRenderingContext2D, r: { x: number; y: number; w: number; h: number }) => {
      const paper = PAPERS[String(env.settings.paper)] ?? PAPERS.notebook;
      ctx.fillStyle = paper.bg;
      ctx.fill();
      if (paper.line) {
        ctx.save();
        ctx.clip();
        ctx.strokeStyle = paper.line;
        ctx.lineWidth = 1;
        for (let y = r.y + 34; y < r.y + r.h; y += 26) {
          ctx.beginPath();
          ctx.moveTo(r.x, y);
          ctx.lineTo(r.x + r.w, y);
          ctx.stroke();
        }
        if (String(env.settings.paper) === 'notebook') {
          ctx.strokeStyle = 'rgba(230,120,120,0.5)';
          ctx.beginPath();
          ctx.moveTo(r.x + 40, r.y);
          ctx.lineTo(r.x + 40, r.y + r.h);
          ctx.stroke();
        }
        ctx.restore();
      }
    };

    return {
      update(dt) {
        for (const h of halves) {
          h.x += h.vx * dt;
          h.y += h.vy * dt;
          h.rot += h.vrot * dt;
          h.vx *= 0.97;
          h.vy *= 0.97;
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        ctx.fillStyle = dark ? '#282430' : '#d8d2c6';
        ctx.fillRect(0, 0, width, height);
        const r = sheetRect();

        if (halves.length === 0) {
          // Whole sheet
          ctx.save();
          ctx.shadowColor = 'rgba(0,0,0,0.25)';
          ctx.shadowBlur = 18;
          ctx.beginPath();
          ctx.rect(r.x, r.y, r.w, r.h);
          drawSheetBody(ctx, r);
          ctx.restore();
          // Guide
          if (env.settings.guide && tearPath.length === 0) {
            ctx.strokeStyle = dark ? 'rgba(255,150,150,0.6)' : 'rgba(220,90,90,0.55)';
            ctx.setLineDash([8, 8]);
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(r.x, r.y + r.h * 0.4);
            ctx.quadraticCurveTo(r.x + r.w / 2, r.y + r.h * 0.34, r.x + r.w, r.y + r.h * 0.42);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.fillStyle = dark ? 'rgba(255,150,150,0.8)' : 'rgba(200,80,80,0.8)';
            ctx.font = '700 12px system-ui, sans-serif';
            ctx.textAlign = 'left';
            ctx.fillText('✂ tear here (or anywhere!)', r.x + 8, r.y + r.h * 0.4 - 10);
          }
          // In-progress tear line
          if (tearPath.length > 1) {
            ctx.strokeStyle = dark ? '#171520' : '#b8ae9c';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(tearPath[0].x, tearPath[0].y);
            for (const pt of tearPath) ctx.lineTo(pt.x, pt.y);
            ctx.stroke();
            // fuzz
            ctx.fillStyle = dark ? 'rgba(255,255,255,0.5)' : 'rgba(255,255,255,0.9)';
            for (let i = 0; i < tearPath.length; i += 2) {
              const pt = tearPath[i];
              ctx.fillRect(pt.x + rand(-3, 3), pt.y + rand(-3, 3), 2, 2);
            }
          }
        } else {
          // Two drifting halves
          for (const h of halves) {
            ctx.save();
            ctx.translate(width / 2 + h.x, height / 2 + h.y);
            ctx.rotate(h.rot);
            ctx.translate(-width / 2, -height / 2);
            ctx.beginPath();
            if (h.side === 'top' || h.side === 'left') {
              if (h.side === 'top') {
                ctx.moveTo(r.x, r.y);
                ctx.lineTo(r.x + r.w, r.y);
                for (let i = h.edge.length - 1; i >= 0; i--) ctx.lineTo(h.edge[i].x, h.edge[i].y);
              } else {
                ctx.moveTo(r.x, r.y);
                for (const pt of h.edge) ctx.lineTo(pt.x, pt.y);
                ctx.lineTo(r.x, r.y + r.h);
              }
            } else {
              if (h.side === 'bottom') {
                ctx.moveTo(r.x, r.y + r.h);
                for (const pt of h.edge) ctx.lineTo(pt.x, pt.y);
                ctx.lineTo(r.x + r.w, r.y + r.h);
              } else {
                ctx.moveTo(r.x + r.w, r.y);
                for (const pt of h.edge) ctx.lineTo(pt.x, pt.y);
                ctx.lineTo(r.x + r.w, r.y + r.h);
              }
            }
            ctx.closePath();
            drawSheetBody(ctx, r);
            ctx.strokeStyle = 'rgba(255,255,255,0.85)';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.restore();
          }
        }

        ctx.fillStyle = dark ? '#b8b2aa' : '#6a645c';
        ctx.font = '700 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${sheetsTorn} sheet${sheetsTorn === 1 ? '' : 's'} torn`, width / 2, height - 14);
      },

      pointerDown(p) {
        if (halves.length > 0) return;
        const r = sheetRect();
        // Start near the sheet edge.
        if (p.x > r.x - 30 && p.x < r.x + r.w + 30 && p.y > r.y - 30 && p.y < r.y + r.h + 30) {
          tearing = true;
          tearPath = [{ x: p.x, y: p.y }];
        }
      },
      pointerMove(p) {
        if (!tearing || !p.down) return;
        const rough = Number(env.settings.roughness);
        const last = tearPath[tearPath.length - 1];
        if (Math.hypot(p.x - last.x, p.y - last.y) > 9) {
          tearPath.push({ x: p.x + rand(-rough, rough), y: p.y + rand(-rough, rough) });
          const now = performance.now();
          if (now - soundAt > 140) {
            soundAt = now;
            env.sound.play('tear', { volume: 0.3, pitch: 1.3 });
            env.caption('tearing');
          }
          const r = sheetRect();
          const first = tearPath[0];
          const horizontal = Math.abs(p.x - first.x) > Math.abs(p.y - first.y);
          const spanned = horizontal
            ? Math.abs(p.x - first.x) > r.w * 0.85
            : Math.abs(p.y - first.y) > r.h * 0.85;
          if (spanned) {
            tearing = false;
            finishTear();
          }
        }
      },
      pointerUp() {
        if (tearing) {
          tearing = false;
          tearPath = [];
        }
      },
      reset() {
        build();
        sheetsTorn = 0;
      },
      randomize() {
        const keys = Object.keys(PAPERS);
        env.settings.paper = keys[Math.floor(Math.random() * keys.length)];
        build();
      },
    };
  },
};

export default toy;
