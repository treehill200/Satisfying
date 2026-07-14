import type { ToyModule } from '../../types';
import { satisfySticks, verletStep, vpoint, vstick, type VPoint, type VStick } from '../../engines/physics';
import { rand, TAU } from '../../engines/utils';

/** Stretchy Slime — a verlet soft-body blob you can grab, stretch and poke. */

const COLORS: Record<string, { base: string; hi: string }> = {
  lime: { base: '#8ee06e', hi: '#d7ffc4' },
  bubblegum: { base: '#ff8fb8', hi: '#ffd6e6' },
  ocean: { base: '#5fc8e8', hi: '#c9f2ff' },
  grape: { base: '#a98cf0', hi: '#e2d6ff' },
};

const toy: ToyModule = {
  settings: [
    { key: 'color', label: 'Slime flavor', type: 'select', default: 'lime',
      options: Object.keys(COLORS).map((v) => ({ value: v, label: v[0].toUpperCase() + v.slice(1) })) },
    { key: 'wobble', label: 'Wobbliness', type: 'range', min: 10, max: 95, default: 60 },
    { key: 'size', label: 'Slime size', type: 'range', min: 60, max: 160, default: 110 },
  ],
  create(env) {
    let pts: VPoint[] = [];
    let sticks: VStick[] = [];
    let center: VPoint;
    let grabbed: VPoint | null = null;
    let grabId = -1;
    const bubbles: { a: number; r: number; s: number }[] = [];
    const N = 22;

    const build = () => {
      pts = [];
      sticks = [];
      const cx = env.width / 2;
      const cy = env.height / 2;
      const R = Number(env.settings.size);
      center = vpoint(cx, cy);
      for (let i = 0; i < N; i++) {
        const a = (i / N) * TAU;
        pts.push(vpoint(cx + Math.cos(a) * R, cy + Math.sin(a) * R));
      }
      const stiff = () => 0.25 + (1 - Number(env.settings.wobble) / 100) * 0.6;
      for (let i = 0; i < N; i++) {
        sticks.push(vstick(pts[i], pts[(i + 1) % N], stiff()));
        sticks.push(vstick(pts[i], pts[(i + 2) % N], stiff() * 0.7));
        sticks.push(vstick(pts[i], center, stiff() * 0.5));
      }
      pts.push(center);
      bubbles.length = 0;
      for (let i = 0; i < 8; i++) bubbles.push({ a: rand(TAU), r: rand(0.2, 0.75), s: rand(3, 9) });
    };
    build();
    env.setCursor('grab');

    return {
      update(dt) {
        verletStep(pts, dt, 260, 0.975);
        // Keep inside the stage.
        for (const p of pts) {
          if (p.y > env.height - 20) p.y = env.height - 20;
          if (p.y < 20) p.y = 20;
          if (p.x < 20) p.x = 20;
          if (p.x > env.width - 20) p.x = env.width - 20;
        }
        // Gentle re-centering so the blob floats mid-stage.
        const cx = env.width / 2;
        const cy = env.height / 2;
        center.x += (cx - center.x) * dt * 0.9;
        center.y += (cy - center.y) * dt * 0.9;
        satisfySticks(sticks, 4);
        if (grabbed) {
          // grabbed point is pinned to pointer in pointerMove
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        ctx.fillStyle = dark ? '#242230' : '#f6f1ea';
        ctx.fillRect(0, 0, width, height);
        const col = COLORS[String(env.settings.color)] ?? COLORS.lime;

        // Soft shadow
        ctx.fillStyle = 'rgba(0,0,0,0.12)';
        ctx.beginPath();
        ctx.ellipse(center.x, height - 26, 90, 14, 0, 0, TAU);
        ctx.fill();

        // Blob body via smooth closed curve
        ctx.beginPath();
        const ring = pts.slice(0, N);
        for (let i = 0; i <= ring.length; i++) {
          const p0 = ring[i % N];
          const p1 = ring[(i + 1) % N];
          const mx = (p0.x + p1.x) / 2;
          const my = (p0.y + p1.y) / 2;
          if (i === 0) ctx.moveTo(mx, my);
          else ctx.quadraticCurveTo(p0.x, p0.y, mx, my);
        }
        ctx.closePath();
        const g = ctx.createRadialGradient(center.x - 30, center.y - 40, 10, center.x, center.y, Number(env.settings.size) * 1.5);
        g.addColorStop(0, col.hi);
        g.addColorStop(1, col.base);
        ctx.fillStyle = g;
        ctx.globalAlpha = 0.92;
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = col.base;
        ctx.lineWidth = 3;
        ctx.stroke();

        // Bubbles drift inside
        for (const b of bubbles) {
          const bx = center.x + Math.cos(b.a) * Number(env.settings.size) * b.r * 0.8;
          const by = center.y + Math.sin(b.a) * Number(env.settings.size) * b.r * 0.6;
          ctx.fillStyle = 'rgba(255,255,255,0.4)';
          ctx.beginPath();
          ctx.arc(bx, by, b.s, 0, TAU);
          ctx.fill();
        }
        // Glossy highlight
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.beginPath();
        ctx.ellipse(center.x - 35, center.y - 45, 26, 14, -0.5, 0, TAU);
        ctx.fill();
      },

      pointerDown(p) {
        let best: VPoint | null = null;
        let bd = 80;
        for (const pt of pts) {
          const d = Math.hypot(pt.x - p.x, pt.y - p.y);
          if (d < bd) { bd = d; best = pt; }
        }
        if (best) {
          grabbed = best;
          grabId = p.id;
          grabbed.pinned = true;
          env.sound.play('squish');
          env.caption('squish');
          env.vibrate(15);
          env.setCursor('grabbing');
        }
      },

      pointerMove(p) {
        if (grabbed && p.id === grabId) {
          grabbed.x = p.x;
          grabbed.y = p.y;
          grabbed.px = p.x - p.dx * 0.5;
          grabbed.py = p.y - p.dy * 0.5;
        }
      },

      pointerUp(p) {
        if (grabbed && p.id === grabId) {
          grabbed.pinned = false;
          grabbed = null;
          env.sound.play('boing', { volume: 0.7 });
          env.caption('sproing');
          env.setCursor('grab');
        }
      },

      settingChanged(key) {
        if (key === 'size' || key === 'wobble') build();
      },
      resize() { build(); },
      reset() { build(); },
      randomize() {
        const keys = Object.keys(COLORS);
        env.settings.color = keys[Math.floor(Math.random() * keys.length)];
        env.settings.wobble = Math.round(rand(30, 90));
        env.settings.size = Math.round(rand(80, 150));
        build();
      },
    };
  },
};

export default toy;
