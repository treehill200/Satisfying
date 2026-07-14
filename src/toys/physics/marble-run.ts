import type { ToyModule } from '../../types';
import { getPalette, rand, TAU } from '../../engines/utils';

/** Marble Run — draw ramps, then release a stream of marbles. */

interface Seg {
  x1: number; y1: number; x2: number; y2: number;
}

interface Marble {
  x: number; y: number;
  vx: number; vy: number;
  r: number;
  color: string;
}

const toy: ToyModule = {
  settings: [
    { key: 'marbles', label: 'Marble count', type: 'range', min: 3, max: 30, default: 12 },
    { key: 'bounce', label: 'Bounciness', type: 'range', min: 5, max: 80, default: 30 },
    { key: 'autoRelease', label: 'Auto release', type: 'toggle', default: true },
  ],
  create(env) {
    let segs: Seg[] = [];
    let marbles: Marble[] = [];
    let drawing: Seg | null = null;
    let releaseT = 0;
    let releasedCount = 0;
    let finished = 0;
    let rampCount = 0;

    const colors = getPalette('rainbow');

    const build = () => {
      segs = [];
      marbles = [];
      releasedCount = 0;
      finished = 0;
      rampCount = 0;
    };
    build();
    env.setCursor('crosshair');

    const release = () => {
      if (releasedCount >= Number(env.settings.marbles)) return;
      marbles.push({
        x: env.width * 0.5 + rand(-14, 14),
        y: 16,
        vx: rand(-14, 14),
        vy: 0,
        r: 9,
        color: colors[releasedCount % colors.length],
      });
      releasedCount++;
      env.sound.play('tap', { volume: 0.3, pitch: 1.6 });
    };

    const collideSeg = (m: Marble, s: Seg, bounce: number) => {
      const dx = s.x2 - s.x1;
      const dy = s.y2 - s.y1;
      const len2 = dx * dx + dy * dy || 0.001;
      const t = Math.max(0, Math.min(1, ((m.x - s.x1) * dx + (m.y - s.y1) * dy) / len2));
      const cx = s.x1 + t * dx;
      const cy = s.y1 + t * dy;
      const ddx = m.x - cx;
      const ddy = m.y - cy;
      const d = Math.hypot(ddx, ddy);
      if (d < m.r + 3 && d > 0.001) {
        const nx = ddx / d;
        const ny = ddy / d;
        m.x = cx + nx * (m.r + 3);
        m.y = cy + ny * (m.r + 3);
        const dot = m.vx * nx + m.vy * ny;
        if (dot < 0) {
          m.vx -= (1 + bounce) * dot * nx;
          m.vy -= (1 + bounce) * dot * ny;
          // rolling friction along the surface
          m.vx *= 0.995;
          m.vy *= 0.995;
          if (Math.abs(dot) > 90) {
            env.sound.play('clack', { volume: Math.min(0.5, Math.abs(dot) * 0.002), pitch: 1.3 });
          }
        }
      }
    };

    return {
      update(dt) {
        const bounce = Number(env.settings.bounce) / 100;
        if (env.settings.autoRelease && segs.length > 0) {
          releaseT -= dt;
          if (releaseT <= 0) {
            releaseT = 0.5;
            release();
          }
        }
        for (const m of [...marbles]) {
          m.vy += 900 * dt;
          m.x += m.vx * dt;
          m.y += m.vy * dt;
          for (const s of segs) collideSeg(m, s, bounce);
          if (drawing) collideSeg(m, drawing, bounce);
          if (m.x < m.r) { m.x = m.r; m.vx = Math.abs(m.vx) * bounce; }
          if (m.x > env.width - m.r) { m.x = env.width - m.r; m.vx = -Math.abs(m.vx) * bounce; }
          if (m.y > env.height + 30) {
            marbles.splice(marbles.indexOf(m), 1);
            finished++;
            env.sound.play('pop', { volume: 0.3, pitch: 0.8 });
            if (finished === Number(env.settings.marbles) && rampCount >= 5) {
              env.complete(`All marbles made it through ${rampCount} ramps! 🔮`);
            }
          }
        }
        // marble-marble collisions
        for (let i = 0; i < marbles.length; i++) {
          for (let j = i + 1; j < marbles.length; j++) {
            const a = marbles[i];
            const b = marbles[j];
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const d = Math.hypot(dx, dy);
            const min = a.r + b.r;
            if (d < min && d > 0.001) {
              const nx = dx / d;
              const ny = dy / d;
              const overlap = (min - d) / 2;
              a.x -= nx * overlap;
              a.y -= ny * overlap;
              b.x += nx * overlap;
              b.y += ny * overlap;
              const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
              if (rel < 0) {
                const imp = -rel * (0.5 + bounce * 0.5);
                a.vx -= imp * nx;
                a.vy -= imp * ny;
                b.vx += imp * nx;
                b.vy += imp * ny;
              }
            }
          }
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        ctx.fillStyle = dark ? '#232330' : '#eef0ea';
        ctx.fillRect(0, 0, width, height);
        // Release chute
        ctx.fillStyle = dark ? '#4a4658' : '#a8b0a0';
        ctx.beginPath();
        ctx.moveTo(width * 0.5 - 26, 0);
        ctx.lineTo(width * 0.5 - 12, 22);
        ctx.lineTo(width * 0.5 + 12, 22);
        ctx.lineTo(width * 0.5 + 26, 0);
        ctx.fill();

        // Ramps
        ctx.lineCap = 'round';
        for (const s of segs) {
          ctx.strokeStyle = dark ? '#8d84a8' : '#6a7a8c';
          ctx.lineWidth = 7;
          ctx.beginPath();
          ctx.moveTo(s.x1, s.y1);
          ctx.lineTo(s.x2, s.y2);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(255,255,255,0.35)';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(s.x1, s.y1 - 2);
          ctx.lineTo(s.x2, s.y2 - 2);
          ctx.stroke();
        }
        if (drawing) {
          ctx.strokeStyle = dark ? 'rgba(180,170,220,0.6)' : 'rgba(90,110,140,0.6)';
          ctx.setLineDash([6, 6]);
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(drawing.x1, drawing.y1);
          ctx.lineTo(drawing.x2, drawing.y2);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Marbles
        for (const m of marbles) {
          const g = ctx.createRadialGradient(m.x - 3, m.y - 3, 1, m.x, m.y, m.r);
          g.addColorStop(0, '#fff');
          g.addColorStop(0.3, m.color);
          g.addColorStop(1, m.color);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(m.x, m.y, m.r, 0, TAU);
          ctx.fill();
        }

        ctx.fillStyle = dark ? '#b8b2c2' : '#6a7268';
        ctx.font = '700 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(
          segs.length === 0 ? 'draw ramps below the chute, marbles drop automatically' : `${rampCount} ramps · ${finished} finished`,
          width / 2, height - 14
        );
      },

      pointerDown(p) {
        drawing = { x1: p.x, y1: p.y, x2: p.x, y2: p.y };
      },
      pointerMove(p) {
        if (drawing && p.down) {
          drawing.x2 = p.x;
          drawing.y2 = p.y;
        }
      },
      pointerUp() {
        if (drawing) {
          if (Math.hypot(drawing.x2 - drawing.x1, drawing.y2 - drawing.y1) > 24) {
            segs.push(drawing);
            rampCount++;
            if (segs.length > 24) segs.shift();
            env.sound.play('snap', { volume: 0.5, pitch: 0.9 });
            env.caption('ramp placed');
          }
          drawing = null;
        }
      },
      settingChanged(key) {
        if (key === 'marbles') {
          releasedCount = Math.min(releasedCount, Number(env.settings.marbles));
        }
      },
      reset() { build(); },
      randomize() {
        build();
        // A pleasing zigzag starter track
        const n = 4 + Math.floor(rand(0, 3));
        for (let i = 0; i < n; i++) {
          const y = 90 + (i * (env.height - 160)) / n;
          const left = i % 2 === 0;
          segs.push({
            x1: left ? env.width * 0.16 : env.width * 0.84,
            y1: y,
            x2: left ? env.width * 0.68 : env.width * 0.32,
            y2: y + 60,
          });
        }
        rampCount = n;
      },
    };
  },
};

export default toy;
