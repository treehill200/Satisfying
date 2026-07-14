import type { ToyModule } from '../../types';
import { rand, TAU } from '../../engines/utils';

/** Perfect Cake Slice — cut a round cake into equal pieces. */

const toy: ToyModule = {
  settings: [
    { key: 'slices', label: 'Target slices', type: 'range', min: 2, max: 12, default: 6 },
    { key: 'flavor', label: 'Cake', type: 'select', default: 'strawberry',
      options: [
        { value: 'strawberry', label: 'Strawberry' },
        { value: 'chocolate', label: 'Chocolate' },
        { value: 'matcha', label: 'Matcha' },
        { value: 'lemon', label: 'Lemon' },
      ] },
    { key: 'guides', label: 'Show guides', type: 'toggle', default: false },
  ],
  create(env) {
    let cuts: number[] = []; // angles
    let cutting: { angle: number; progress: number } | null = null;
    let scored = false;
    let score = 0;
    let separation = 0;

    const FLAVORS: Record<string, { top: string; side: string; accent: string }> = {
      strawberry: { top: '#f8c8d4', side: '#e8a0b4', accent: '#d94f6a' },
      chocolate: { top: '#8a5a38', side: '#6a4024', accent: '#4a2c16' },
      matcha: { top: '#b8d8a0', side: '#93b878', accent: '#5c8a48' },
      lemon: { top: '#f5e6a8', side: '#e8d070', accent: '#e8a838' },
    };

    const center = () => ({ cx: env.width / 2, cy: env.height / 2 + 8, r: Math.min(env.width, env.height) * 0.32 });

    const build = () => {
      cuts = [];
      cutting = null;
      scored = false;
      separation = 0;
    };
    build();
    env.setCursor('crosshair');

    const evaluate = () => {
      const target = Number(env.settings.slices);
      if (cuts.length < target) return;
      const sorted = [...cuts].sort((a, b) => a - b);
      const gaps: number[] = [];
      for (let i = 0; i < sorted.length; i++) {
        const next = sorted[(i + 1) % sorted.length];
        let gap = next - sorted[i];
        if (gap < 0) gap += TAU;
        if (i === sorted.length - 1) gap = TAU - (sorted[i] - sorted[0]);
        gaps.push(gap);
      }
      const ideal = TAU / gaps.length;
      const maxErr = Math.max(...gaps.map((g) => Math.abs(g - ideal)));
      score = Math.max(0, 1 - maxErr / ideal);
      scored = true;
      if (score > 0.85) {
        env.complete(`${Math.round(score * 100)}% even — pastry chef! 🍰`);
      } else {
        env.sound.play('ding', { volume: 0.5 });
      }
    };

    return {
      update(dt) {
        if (cutting) {
          cutting.progress = Math.min(1, cutting.progress + dt * 2.2);
          if (cutting.progress >= 1) {
            cuts.push(cutting.angle);
            cutting = null;
            env.sound.play('slice', { volume: 0.85 });
            env.caption('clean cut');
            env.vibrate(20);
            evaluate();
          }
        }
        if (scored) separation = Math.min(10, separation + dt * 14);
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        ctx.fillStyle = dark ? '#2b2530' : '#f4ece0';
        ctx.fillRect(0, 0, width, height);
        const { cx, cy, r } = center();
        const F = FLAVORS[String(env.settings.flavor)] ?? FLAVORS.strawberry;

        // Plate
        ctx.fillStyle = dark ? '#413a4a' : '#ffffff';
        ctx.beginPath();
        ctx.ellipse(cx, cy + 8, r * 1.35, r * 1.35 * 0.92, 0, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = dark ? '#59506a' : '#d8d2e0';
        ctx.lineWidth = 3;
        ctx.stroke();

        const sorted = [...cuts].sort((a, b) => a - b);
        const drawWedge = (a1: number, a2: number, offset: number) => {
          const mid = (a1 + a2) / 2;
          const ox = Math.cos(mid) * offset;
          const oy = Math.sin(mid) * offset;
          // Side (cake layer)
          ctx.fillStyle = F.side;
          ctx.beginPath();
          ctx.moveTo(cx + ox, cy + oy + 12);
          ctx.arc(cx + ox, cy + oy + 12, r, a1, a2);
          ctx.closePath();
          ctx.fill();
          // Top (frosting)
          ctx.fillStyle = F.top;
          ctx.beginPath();
          ctx.moveTo(cx + ox, cy + oy);
          ctx.arc(cx + ox, cy + oy, r, a1, a2);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = F.accent;
          ctx.lineWidth = 2;
          ctx.stroke();
          // Berry at the rim
          ctx.fillStyle = F.accent;
          ctx.beginPath();
          ctx.arc(cx + ox + Math.cos(mid) * r * 0.72, cy + oy + Math.sin(mid) * r * 0.72, 8, 0, TAU);
          ctx.fill();
        };

        if (sorted.length === 0) {
          drawWedge(0, TAU, 0);
        } else {
          for (let i = 0; i < sorted.length; i++) {
            const a1 = sorted[i];
            const a2 = i === sorted.length - 1 ? sorted[0] + TAU : sorted[i + 1];
            drawWedge(a1, a2, scored ? separation : 0);
          }
        }

        // Guides
        if (env.settings.guides && !scored) {
          const target = Number(env.settings.slices);
          ctx.strokeStyle = dark ? 'rgba(255,255,255,0.22)' : 'rgba(80,60,60,0.25)';
          ctx.setLineDash([5, 7]);
          ctx.lineWidth = 1.5;
          const start = sorted[0] ?? 0;
          for (let i = 0; i < target; i++) {
            const a = start + (i / target) * TAU;
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(cx + Math.cos(a) * r * 1.08, cy + Math.sin(a) * r * 1.08);
            ctx.stroke();
          }
          ctx.setLineDash([]);
        }

        // Cutting animation
        if (cutting) {
          const a = cutting.angle;
          const p = cutting.progress;
          ctx.strokeStyle = dark ? '#e8e4da' : '#5a5248';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + Math.cos(a) * r * p, cy + Math.sin(a) * r * p);
          ctx.stroke();
          // Knife
          const kx = cx + Math.cos(a) * r * p;
          const ky = cy + Math.sin(a) * r * p;
          ctx.save();
          ctx.translate(kx, ky);
          ctx.rotate(a + Math.PI / 2);
          ctx.fillStyle = '#c8ccd8';
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(10, -34);
          ctx.lineTo(-4, -34);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#6a5240';
          ctx.fillRect(-4, -52, 12, 18);
          ctx.restore();
        }

        // HUD
        ctx.fillStyle = dark ? '#d0cac2' : '#5c564e';
        ctx.font = '700 15px system-ui, sans-serif';
        ctx.textAlign = 'center';
        const target = Number(env.settings.slices);
        if (scored) {
          ctx.fillText(`evenness: ${Math.round(score * 100)}% ${score > 0.85 ? '🏆' : '— reset to try again'}`, width / 2, 32);
        } else {
          ctx.fillText(`cut ${cuts.length} / ${target} — drag from the center outward`, width / 2, 32);
        }
      },

      pointerDown(p) {
        if (scored || cutting) return;
        const { cx, cy, r } = center();
        const d = Math.hypot(p.x - cx, p.y - cy);
        if (d < r * 0.4) {
          cutting = { angle: 0, progress: 0.001 };
        }
      },
      pointerMove(p) {
        if (!cutting || !p.down) return;
        const { cx, cy } = center();
        cutting.angle = Math.atan2(p.y - cy, p.x - cx);
      },
      pointerUp() {
        if (cutting && cutting.progress < 0.5) cutting = null;
      },
      resize() { /* center recomputed per frame */ },
      settingChanged(key) {
        if (key === 'slices') build();
      },
      reset() { build(); },
      randomize() {
        const f = Object.keys(FLAVORS);
        env.settings.flavor = f[Math.floor(Math.random() * f.length)];
        env.settings.slices = Math.floor(rand(3, 10));
        build();
      },
    };
  },
};

export default toy;
