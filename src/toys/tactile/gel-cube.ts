import type { ToyModule } from '../../types';
import { satisfySticks, verletStep, vpoint, vstick, type VPoint, type VStick } from '../../engines/physics';
import { rand, TAU } from '../../engines/utils';

/** Gel Cube — a translucent jelly cube that wobbles when poked. */

const toy: ToyModule = {
  settings: [
    { key: 'jiggle', label: 'Jiggliness', type: 'range', min: 10, max: 95, default: 65 },
    { key: 'size', label: 'Cube size', type: 'range', min: 90, max: 220, default: 160 },
    { key: 'tint', label: 'Gel tint', type: 'select', default: 'aqua',
      options: [
        { value: 'aqua', label: 'Aqua' },
        { value: 'peach', label: 'Peach' },
        { value: 'violet', label: 'Violet' },
        { value: 'lime', label: 'Lime' },
      ] },
  ],
  create(env) {
    const N = 5; // 5x5 verlet grid
    let pts: VPoint[] = [];
    let sticks: VStick[] = [];
    let grabbed: VPoint | null = null;
    let grabId = -1;
    let floaties: { u: number; v: number; r: number; hue: number }[] = [];

    const TINTS: Record<string, { fill: string; edge: string }> = {
      aqua: { fill: 'rgba(110,205,225,0.55)', edge: 'rgba(60,160,185,0.9)' },
      peach: { fill: 'rgba(250,170,130,0.55)', edge: 'rgba(220,120,80,0.9)' },
      violet: { fill: 'rgba(170,140,240,0.55)', edge: 'rgba(120,90,200,0.9)' },
      lime: { fill: 'rgba(160,220,110,0.55)', edge: 'rgba(110,180,60,0.9)' },
    };

    const idx = (i: number, j: number) => j * N + i;

    const build = () => {
      pts = [];
      sticks = [];
      const S = Number(env.settings.size);
      const cx = env.width / 2;
      const cy = env.height / 2 + 20;
      const step = S / (N - 1);
      for (let j = 0; j < N; j++)
        for (let i = 0; i < N; i++)
          pts.push(vpoint(cx - S / 2 + i * step, cy - S / 2 + j * step));
      const stiff = 0.3 + (1 - Number(env.settings.jiggle) / 100) * 0.55;
      for (let j = 0; j < N; j++) {
        for (let i = 0; i < N; i++) {
          if (i < N - 1) sticks.push(vstick(pts[idx(i, j)], pts[idx(i + 1, j)], stiff));
          if (j < N - 1) sticks.push(vstick(pts[idx(i, j)], pts[idx(i, j + 1)], stiff));
          if (i < N - 1 && j < N - 1) {
            sticks.push(vstick(pts[idx(i, j)], pts[idx(i + 1, j + 1)], stiff * 0.8));
            sticks.push(vstick(pts[idx(i + 1, j)], pts[idx(i, j + 1)], stiff * 0.8));
          }
        }
      }
      floaties = Array.from({ length: 10 }, () => ({
        u: rand(0.15, 0.85), v: rand(0.15, 0.85), r: rand(3, 8), hue: rand(0, 360),
      }));
    };
    build();
    env.setCursor('grab');

    return {
      update(dt) {
        verletStep(pts, dt, 700, 0.985);
        const floor = env.height - 40;
        for (const p of pts) {
          if (p.y > floor) {
            p.y = floor;
            p.px = p.x + (p.x - p.px) * 0.6; // ground friction
          }
          if (p.x < 20) p.x = 20;
          if (p.x > env.width - 20) p.x = env.width - 20;
        }
        satisfySticks(sticks, 5);
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        ctx.fillStyle = dark ? '#211f27' : '#f2ede6';
        ctx.fillRect(0, 0, width, height);
        // Table line
        ctx.fillStyle = dark ? '#2e2b35' : '#e0d8cc';
        ctx.fillRect(0, height - 40, width, 40);

        const tint = TINTS[String(env.settings.tint)] ?? TINTS.aqua;

        // Cube outline through edge points
        const edge: VPoint[] = [];
        for (let i = 0; i < N; i++) edge.push(pts[idx(i, 0)]);
        for (let j = 1; j < N; j++) edge.push(pts[idx(N - 1, j)]);
        for (let i = N - 2; i >= 0; i--) edge.push(pts[idx(i, N - 1)]);
        for (let j = N - 2; j >= 1; j--) edge.push(pts[idx(0, j)]);

        ctx.beginPath();
        for (let k = 0; k <= edge.length; k++) {
          const p0 = edge[k % edge.length];
          const p1 = edge[(k + 1) % edge.length];
          const mx = (p0.x + p1.x) / 2;
          const my = (p0.y + p1.y) / 2;
          if (k === 0) ctx.moveTo(mx, my);
          else ctx.quadraticCurveTo(p0.x, p0.y, mx, my);
        }
        ctx.closePath();
        ctx.fillStyle = tint.fill;
        ctx.fill();
        ctx.strokeStyle = tint.edge;
        ctx.lineWidth = 4;
        ctx.stroke();

        // Floating bits mapped into the deformed grid via bilinear interpolation.
        for (const f of floaties) {
          const gi = f.u * (N - 1);
          const gj = f.v * (N - 1);
          const i0 = Math.min(N - 2, Math.floor(gi));
          const j0 = Math.min(N - 2, Math.floor(gj));
          const fu = gi - i0;
          const fv = gj - j0;
          const p00 = pts[idx(i0, j0)];
          const p10 = pts[idx(i0 + 1, j0)];
          const p01 = pts[idx(i0, j0 + 1)];
          const p11 = pts[idx(i0 + 1, j0 + 1)];
          const x = (p00.x * (1 - fu) + p10.x * fu) * (1 - fv) + (p01.x * (1 - fu) + p11.x * fu) * fv;
          const y = (p00.y * (1 - fu) + p10.y * fu) * (1 - fv) + (p01.y * (1 - fu) + p11.y * fu) * fv;
          ctx.fillStyle = `hsla(${f.hue}, 70%, 70%, 0.8)`;
          ctx.beginPath();
          ctx.arc(x, y, f.r, 0, TAU);
          ctx.fill();
        }

        // Highlight
        const tl = pts[idx(1, 1)];
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.ellipse(tl.x, tl.y, 24, 12, -0.5, 0, TAU);
        ctx.fill();
      },

      pointerDown(p) {
        let best: VPoint | null = null;
        let bd = 90;
        for (const pt of pts) {
          const d = Math.hypot(pt.x - p.x, pt.y - p.y);
          if (d < bd) { bd = d; best = pt; }
        }
        if (best) {
          grabbed = best;
          grabId = p.id;
          best.pinned = true;
          env.sound.play('squish', { pitch: 1.3 });
          env.caption('wobble');
          env.vibrate(12);
          env.setCursor('grabbing');
        }
      },
      pointerMove(p) {
        if (grabbed && p.id === grabId && p.down) {
          grabbed.x = p.x;
          grabbed.y = p.y;
        }
      },
      pointerUp(p) {
        if (grabbed && p.id === grabId) {
          grabbed.pinned = false;
          grabbed = null;
          env.sound.play('boing', { volume: 0.6, pitch: 1.4 });
          env.setCursor('grab');
        }
      },
      settingChanged(key) {
        if (key !== 'tint') build();
      },
      resize() { build(); },
      reset() { build(); },
      randomize() {
        const tints = ['aqua', 'peach', 'violet', 'lime'];
        env.settings.tint = tints[Math.floor(Math.random() * tints.length)];
        env.settings.jiggle = Math.round(rand(40, 95));
        build();
      },
    };
  },
};

export default toy;
