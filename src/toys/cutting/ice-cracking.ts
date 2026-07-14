import type { ToyModule } from '../../types';
import { rand, TAU } from '../../engines/utils';

/** Ice Cracking — tap frozen ice to spread cracks until it shatters. */

interface Crack {
  segs: { x1: number; y1: number; x2: number; y2: number }[];
  grow: number; // 0..1 animated growth
}

interface Shard {
  x: number; y: number;
  vx: number; vy: number;
  rot: number; vrot: number;
  pts: [number, number][];
}

const toy: ToyModule = {
  settings: [
    { key: 'strength', label: 'Ice strength', type: 'range', min: 3, max: 12, default: 6 },
    { key: 'slowmo', label: 'Slow motion shatter', type: 'toggle', default: false },
    { key: 'depth', label: 'Crack branching', type: 'range', min: 2, max: 6, default: 4 },
  ],
  create(env) {
    let cracks: Crack[] = [];
    let taps = 0;
    let shattered = false;
    let shards: Shard[] = [];
    let refreezeT = 0;

    const iceRect = () => {
      const w = Math.min(env.width * 0.78, 620);
      const h = Math.min(env.height * 0.6, 380);
      return { x: (env.width - w) / 2, y: (env.height - h) / 2, w, h };
    };

    const build = () => {
      cracks = [];
      taps = 0;
      shattered = false;
      shards = [];
      refreezeT = 0;
    };
    build();
    env.setCursor('pointer');

    const makeCrack = (x: number, y: number) => {
      const branches = Number(env.settings.depth) + Math.floor(rand(0, 3));
      const segs: Crack['segs'] = [];
      for (let b = 0; b < branches; b++) {
        let a = rand(TAU);
        let cx = x;
        let cy = y;
        const steps = 3 + Math.floor(rand(0, 4));
        for (let s = 0; s < steps; s++) {
          const len = rand(18, 55) * (1 - s * 0.15);
          const nx = cx + Math.cos(a) * len;
          const ny = cy + Math.sin(a) * len;
          segs.push({ x1: cx, y1: cy, x2: nx, y2: ny });
          cx = nx;
          cy = ny;
          a += rand(-0.7, 0.7);
        }
      }
      cracks.push({ segs, grow: 0 });
    };

    const shatter = () => {
      shattered = true;
      const r = iceRect();
      const cols = 5;
      const rows = 4;
      shards = [];
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const cx = r.x + (i + 0.5) * (r.w / cols);
          const cy = r.y + (j + 0.5) * (r.h / rows);
          const pts: [number, number][] = [];
          const n = 5 + Math.floor(rand(0, 3));
          for (let k = 0; k < n; k++) {
            const a = (k / n) * TAU;
            const rad = rand(0.6, 1.15) * Math.min(r.w / cols, r.h / rows) * 0.55;
            pts.push([Math.cos(a) * rad, Math.sin(a) * rad]);
          }
          shards.push({
            x: cx, y: cy,
            vx: (cx - (r.x + r.w / 2)) * rand(0.8, 1.6),
            vy: rand(-140, -20),
            rot: 0,
            vrot: rand(-4, 4),
            pts,
          });
        }
      }
      env.sound.play('crack', { volume: 1, pitch: 0.7 });
      env.sound.play('crumble', { volume: 0.8 });
      env.caption('CRASH — ice shatters');
      env.vibrate(60);
      env.complete('Shattered! ❄️');
      refreezeT = 3;
    };

    return {
      update(dt) {
        const slow = env.settings.slowmo ? 0.25 : 1;
        for (const c of cracks) c.grow = Math.min(1, c.grow + dt * 5);
        if (shattered) {
          for (const s of shards) {
            s.vy += 1300 * dt * slow;
            s.x += s.vx * dt * slow;
            s.y += s.vy * dt * slow;
            s.rot += s.vrot * dt * slow;
          }
          refreezeT -= dt;
          if (refreezeT <= 0) build();
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        ctx.fillStyle = dark ? '#1c2434' : '#dcebf2';
        ctx.fillRect(0, 0, width, height);
        const r = iceRect();

        if (!shattered) {
          // Ice block
          const g = ctx.createLinearGradient(r.x, r.y, r.x + r.w, r.y + r.h);
          g.addColorStop(0, dark ? 'rgba(150,200,235,0.35)' : 'rgba(200,235,250,0.9)');
          g.addColorStop(0.5, dark ? 'rgba(110,165,210,0.3)' : 'rgba(165,215,240,0.85)');
          g.addColorStop(1, dark ? 'rgba(140,190,230,0.35)' : 'rgba(190,230,248,0.9)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.roundRect(r.x, r.y, r.w, r.h, 22);
          ctx.fill();
          ctx.strokeStyle = dark ? 'rgba(200,230,255,0.5)' : 'rgba(120,175,210,0.8)';
          ctx.lineWidth = 5;
          ctx.stroke();
          // Inner frost
          ctx.fillStyle = 'rgba(255,255,255,0.22)';
          for (let i = 0; i < 8; i++) {
            ctx.beginPath();
            ctx.ellipse(
              r.x + ((i * 97) % r.w),
              r.y + ((i * 61) % r.h),
              rand(14, 20), rand(6, 12), i, 0, TAU
            );
            ctx.fill();
          }
          // Cracks
          ctx.strokeStyle = dark ? 'rgba(235,248,255,0.9)' : 'rgba(255,255,255,0.98)';
          ctx.lineCap = 'round';
          for (const c of cracks) {
            const upTo = Math.ceil(c.segs.length * c.grow);
            for (let i = 0; i < upTo; i++) {
              const s = c.segs[i];
              ctx.lineWidth = 2.5 * (1 - i / c.segs.length) + 0.5;
              ctx.beginPath();
              ctx.moveTo(s.x1, s.y1);
              ctx.lineTo(s.x2, s.y2);
              ctx.stroke();
              // faint blue shadow line
              ctx.strokeStyle = 'rgba(90,150,200,0.35)';
              ctx.beginPath();
              ctx.moveTo(s.x1 + 1.5, s.y1 + 1.5);
              ctx.lineTo(s.x2 + 1.5, s.y2 + 1.5);
              ctx.stroke();
              ctx.strokeStyle = dark ? 'rgba(235,248,255,0.9)' : 'rgba(255,255,255,0.98)';
            }
          }
          // Integrity meter
          const strength = Number(env.settings.strength);
          ctx.fillStyle = 'rgba(0,0,0,0.35)';
          ctx.beginPath();
          ctx.roundRect(width / 2 - 80, r.y - 26, 160, 12, 6);
          ctx.fill();
          ctx.fillStyle = '#9adcf0';
          ctx.beginPath();
          ctx.roundRect(width / 2 - 80, r.y - 26, 160 * Math.max(0, 1 - taps / strength), 12, 6);
          ctx.fill();
        } else {
          for (const s of shards) {
            ctx.save();
            ctx.translate(s.x, s.y);
            ctx.rotate(s.rot);
            ctx.beginPath();
            s.pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
            ctx.closePath();
            ctx.fillStyle = dark ? 'rgba(160,210,240,0.55)' : 'rgba(190,230,250,0.85)';
            ctx.fill();
            ctx.strokeStyle = 'rgba(255,255,255,0.8)';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.restore();
          }
        }
      },

      pointerDown(p) {
        if (shattered) return;
        const r = iceRect();
        if (p.x < r.x || p.x > r.x + r.w || p.y < r.y || p.y > r.y + r.h) return;
        taps++;
        makeCrack(p.x, p.y);
        env.sound.play('crack', { volume: 0.7, pitch: 1 + taps * 0.06 });
        env.caption('crack!');
        env.vibrate(20);
        if (taps >= Number(env.settings.strength)) shatter();
      },
      resize() { build(); },
      reset() { build(); },
      randomize() {
        env.settings.strength = Math.floor(rand(3, 13));
        env.settings.depth = Math.floor(rand(2, 7));
        build();
      },
    };
  },
};

export default toy;
