import type { ToyModule } from '../../types';
import { rand, TAU } from '../../engines/utils';

/** Hole Punch Patterns — punch crisp holes, watch the dots pile up. */

interface Hole {
  x: number;
  y: number;
}

interface Dot {
  x: number; y: number;
  vx: number; vy: number;
  rot: number; vrot: number;
  color: string;
  settled: boolean;
}

const toy: ToyModule = {
  settings: [
    { key: 'punchSize', label: 'Punch size', type: 'range', min: 8, max: 26, default: 14 },
    { key: 'paper', label: 'Paper color', type: 'select', default: 'white',
      options: [
        { value: 'white', label: 'White' },
        { value: 'pink', label: 'Pink' },
        { value: 'mint', label: 'Mint' },
        { value: 'sun', label: 'Sunshine' },
      ] },
    { key: 'guide', label: 'Heart guide', type: 'toggle', default: false },
  ],
  create(env) {
    let holes: Hole[] = [];
    let dots: Dot[] = [];
    let punchAnim = 0;
    let punchAt = { x: 0, y: 0 };

    const PAPERS: Record<string, string> = {
      white: '#fbf8f0',
      pink: '#f8d8e0',
      mint: '#d8f0e0',
      sun: '#f8ecc0',
    };

    const paperRect = () => {
      const w = Math.min(env.width * 0.7, 520);
      const h = Math.min(env.height * 0.62, 400);
      return { x: (env.width - w) / 2, y: 40, w, h };
    };

    const guidePoints = (): { x: number; y: number }[] => {
      const r = paperRect();
      const cx = r.x + r.w / 2;
      const cy = r.y + r.h / 2;
      const s = Math.min(r.w, r.h) * 0.028;
      const pts: { x: number; y: number }[] = [];
      for (let i = 0; i < 24; i++) {
        const t = (i / 24) * TAU;
        pts.push({
          x: cx + s * 16 * Math.sin(t) ** 3,
          y: cy - s * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)),
        });
      }
      return pts;
    };

    env.setCursor('pointer');

    return {
      update(dt) {
        punchAnim = Math.max(0, punchAnim - dt * 5);
        const floor = env.height - 16;
        for (const d of dots) {
          if (d.settled) continue;
          d.vy += 900 * dt;
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          d.rot += d.vrot * dt;
          const pile = dots.filter((o) => o.settled && Math.abs(o.x - d.x) < 14).length;
          if (d.y > floor - pile * 1.6) {
            d.y = floor - pile * 1.6;
            if (Math.abs(d.vy) > 60) {
              d.vy *= -0.3;
              d.vx *= 0.7;
            } else {
              d.settled = true;
            }
          }
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        ctx.fillStyle = dark ? '#26232c' : '#ddd6ca';
        ctx.fillRect(0, 0, width, height);
        const r = paperRect();
        const paperColor = PAPERS[String(env.settings.paper)] ?? PAPERS.white;

        // Paper with holes (destination-out via path punching is expensive; draw holes as bg-colored circles)
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.22)';
        ctx.shadowBlur = 14;
        ctx.fillStyle = paperColor;
        ctx.fillRect(r.x, r.y, r.w, r.h);
        ctx.restore();
        ctx.fillStyle = dark ? '#26232c' : '#ddd6ca';
        const R = Number(env.settings.punchSize);
        for (const h of holes) {
          ctx.beginPath();
          ctx.arc(h.x, h.y, R, 0, TAU);
          ctx.fill();
          ctx.strokeStyle = 'rgba(0,0,0,0.08)';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }

        // Guide
        if (env.settings.guide) {
          ctx.strokeStyle = 'rgba(220,90,110,0.4)';
          ctx.setLineDash([3, 5]);
          for (const g of guidePoints()) {
            const done = holes.some((h) => Math.hypot(h.x - g.x, h.y - g.y) < R);
            if (done) continue;
            ctx.beginPath();
            ctx.arc(g.x, g.y, R * 0.7, 0, TAU);
            ctx.stroke();
          }
          ctx.setLineDash([]);
        }

        // Punch head animation
        if (punchAnim > 0) {
          ctx.save();
          ctx.translate(punchAt.x, punchAt.y - 30 + punchAnim * -26);
          ctx.fillStyle = dark ? '#8d93a4' : '#5c6474';
          ctx.beginPath();
          ctx.roundRect(-16, -46, 32, 40, 8);
          ctx.fill();
          ctx.fillStyle = dark ? '#c8ccd8' : '#8d94a4';
          ctx.fillRect(-R * 0.8, -8, R * 1.6, 24);
          ctx.restore();
        }

        // Fallen dots
        for (const d of dots) {
          ctx.save();
          ctx.translate(d.x, d.y);
          ctx.rotate(d.rot);
          ctx.scale(1, 0.5 + Math.abs(Math.cos(d.rot)) * 0.5);
          ctx.fillStyle = d.color;
          ctx.beginPath();
          ctx.arc(0, 0, R * 0.85, 0, TAU);
          ctx.fill();
          ctx.restore();
        }

        ctx.fillStyle = dark ? '#b8b2aa' : '#6a645c';
        ctx.font = '700 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${holes.length} holes punched`, width / 2, 26);
      },

      pointerDown(p) {
        const r = paperRect();
        if (p.x < r.x || p.x > r.x + r.w || p.y < r.y || p.y > r.y + r.h) return;
        const R = Number(env.settings.punchSize);
        // Avoid overlapping an existing hole exactly
        if (holes.some((h) => Math.hypot(h.x - p.x, h.y - p.y) < R * 0.9)) return;
        holes.push({ x: p.x, y: p.y });
        if (holes.length > 200) holes.shift();
        punchAnim = 1;
        punchAt = { x: p.x, y: p.y };
        dots.push({
          x: p.x,
          y: p.y + 10,
          vx: rand(-40, 40),
          vy: rand(40, 120),
          rot: rand(TAU),
          vrot: rand(-6, 6),
          color: PAPERS[String(env.settings.paper)] ?? PAPERS.white,
          settled: false,
        });
        if (dots.length > 220) dots.shift();
        env.sound.play('snap', { volume: 0.7, pitch: 1.5 });
        env.caption('kachunk!');
        env.vibrate(16);
        // Heart guide complete?
        if (env.settings.guide) {
          const R2 = Number(env.settings.punchSize);
          const done = guidePoints().every((g) => holes.some((h) => Math.hypot(h.x - g.x, h.y - g.y) < R2));
          if (done) env.complete('A heart of holes! 💝');
        } else if (holes.length === 40) {
          env.complete('Punch perfection! 📎');
        }
      },

      resize() { /* rect responsive; holes stay */ },
      reset() {
        holes = [];
        dots = [];
      },
      randomize() {
        const keys = Object.keys(PAPERS);
        env.settings.paper = keys[Math.floor(Math.random() * keys.length)];
        env.settings.guide = Math.random() < 0.5;
        holes = [];
        dots = [];
      },
    };
  },
};

export default toy;
