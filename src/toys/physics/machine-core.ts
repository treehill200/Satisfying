import type { ToyEnv } from '../../types';
import { rand, TAU } from '../../engines/utils';

/**
 * Shared contraption engine used by Chain Reaction Machine and the
 * Ultimate Satisfaction Machine. Parts: ramps, dominoes, balls, fans,
 * bells, bumpers, portals and paint pads.
 */

export type PartType =
  | 'ramp' | 'domino' | 'ball' | 'fan' | 'bell' | 'bumper' | 'paint' | 'gear';

export interface Part {
  type: PartType;
  x: number;
  y: number;
  angle: number; // ramps/fans
  state: number; // domino fall 0..1, bell ring timer, paint splat
  dir: 1 | -1;
}

export interface SimBall {
  x: number; y: number;
  vx: number; vy: number;
  color: string;
}

export interface Machine {
  parts: Part[];
  balls: SimBall[];
  running: boolean;
  bellsRung: number;
  splats: { x: number; y: number; color: string; r: number }[];
}

export const PART_INFO: Record<PartType, { icon: string; label: string }> = {
  ramp: { icon: '📐', label: 'Ramp' },
  domino: { icon: '🁢', label: 'Domino' },
  ball: { icon: '⚪', label: 'Ball' },
  fan: { icon: '🌀', label: 'Fan' },
  bell: { icon: '🔔', label: 'Bell' },
  bumper: { icon: '🔴', label: 'Bumper' },
  paint: { icon: '🎨', label: 'Paint pad' },
  gear: { icon: '⚙️', label: 'Deco gear' },
};

const BALL_COLORS = ['#e05c6a', '#4a90d9', '#f2b544', '#5cb87a', '#a678c9'];

export function makeMachine(): Machine {
  return { parts: [], balls: [], running: false, bellsRung: 0, splats: [] };
}

export function startMachine(m: Machine) {
  m.running = true;
  m.bellsRung = 0;
  m.balls = [];
  m.splats = [];
  for (const p of m.parts) {
    p.state = 0;
    if (p.type === 'ball') {
      m.balls.push({
        x: p.x,
        y: p.y,
        vx: 0,
        vy: 0,
        color: BALL_COLORS[m.balls.length % BALL_COLORS.length],
      });
    }
  }
}

export function stopMachine(m: Machine) {
  m.running = false;
  m.balls = [];
  m.splats = [];
  for (const p of m.parts) p.state = 0;
}

const R = 9;

export function stepMachine(m: Machine, env: ToyEnv, dt: number, gravity = 900, bounce = 0.5) {
  if (!m.running) return;
  // Dominoes fall + propagate
  for (const p of m.parts) {
    if (p.type === 'domino' && p.state > 0 && p.state < 1) {
      p.state = Math.min(1, p.state + dt * 3);
      if (p.state > 0.5) {
        for (const o of m.parts) {
          if (o.type === 'domino' && o.state === 0) {
            const d = Math.hypot(o.x - p.x, o.y - p.y);
            if (d < 42 && Math.sign(o.x - p.x) === p.dir) {
              o.state = 0.01;
              o.dir = p.dir;
              env.sound.play('clack', { volume: 0.4, pan: (o.x / env.width - 0.5) * 1.4 });
            }
          }
        }
        // A fully falling domino can nudge nearby balls
        for (const b of m.balls) {
          if (Math.hypot(b.x - p.x, b.y - p.y) < 40 && Math.abs(b.vx) < 30) {
            b.vx += p.dir * 120;
            b.vy -= 40;
          }
        }
      }
    }
    if (p.type === 'bell' && p.state > 0) p.state = Math.max(0, p.state - dt * 2);
    if (p.type === 'bumper' && p.state > 0) p.state = Math.max(0, p.state - dt * 4);
    if (p.type === 'gear') p.state += dt;
  }

  for (const b of m.balls) {
    b.vy += gravity * dt;
    // Fans blow
    for (const p of m.parts) {
      if (p.type !== 'fan') continue;
      const dx = b.x - p.x;
      const dy = b.y - p.y;
      const d = Math.hypot(dx, dy);
      const dirX = Math.cos(p.angle);
      const dirY = Math.sin(p.angle);
      const along = dx * dirX + dy * dirY;
      const perp = Math.abs(-dx * dirY + dy * dirX);
      if (along > 0 && along < 220 && perp < 44) {
        b.vx += dirX * 560 * dt * (1 - along / 220);
        b.vy += dirY * 560 * dt * (1 - along / 220);
      }
      void d;
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    // Ramps
    for (const p of m.parts) {
      if (p.type !== 'ramp') continue;
      const half = 60;
      const x1 = p.x - Math.cos(p.angle) * half;
      const y1 = p.y - Math.sin(p.angle) * half;
      const x2 = p.x + Math.cos(p.angle) * half;
      const y2 = p.y + Math.sin(p.angle) * half;
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len2 = dx * dx + dy * dy;
      const t = Math.max(0, Math.min(1, ((b.x - x1) * dx + (b.y - y1) * dy) / len2));
      const cx = x1 + t * dx;
      const cy = y1 + t * dy;
      const ddx = b.x - cx;
      const ddy = b.y - cy;
      const d = Math.hypot(ddx, ddy);
      if (d < R + 4 && d > 0.001) {
        const nx = ddx / d;
        const ny = ddy / d;
        b.x = cx + nx * (R + 4);
        b.y = cy + ny * (R + 4);
        const dot = b.vx * nx + b.vy * ny;
        if (dot < 0) {
          b.vx -= (1 + bounce * 0.6) * dot * nx;
          b.vy -= (1 + bounce * 0.6) * dot * ny;
        }
      }
    }
    // Bumpers / bells / paint / dominoes interactions
    for (const p of m.parts) {
      const d = Math.hypot(b.x - p.x, b.y - p.y);
      if (p.type === 'bumper' && d < R + 16) {
        const nx = (b.x - p.x) / (d || 1);
        const ny = (b.y - p.y) / (d || 1);
        b.vx = nx * 420;
        b.vy = ny * 420;
        p.state = 1;
        env.sound.play('boing', { volume: 0.5, pitch: 1.4 });
      }
      if (p.type === 'bell' && d < R + 20 && p.state <= 0) {
        p.state = 1;
        m.bellsRung++;
        env.sound.play('ding', { volume: 0.8 });
        env.caption('ding!');
      }
      if (p.type === 'domino' && p.state === 0 && d < R + 20) {
        p.state = 0.01;
        p.dir = b.vx >= 0 ? 1 : -1;
        env.sound.play('clack', { volume: 0.5 });
      }
      if (p.type === 'paint' && d < R + 18) {
        if (m.splats.length < 60 && Math.random() < 0.3) {
          m.splats.push({ x: b.x, y: b.y, color: b.color, r: rand(8, 20) });
          env.sound.play('squish', { volume: 0.3, pitch: 1.5 });
        }
      }
    }
    // Walls & floor
    if (b.x < R) { b.x = R; b.vx = Math.abs(b.vx) * bounce; }
    if (b.x > env.width - R) { b.x = env.width - R; b.vx = -Math.abs(b.vx) * bounce; }
    if (b.y > env.height - R - 6) {
      b.y = env.height - R - 6;
      b.vy = -Math.abs(b.vy) * bounce;
      b.vx *= 0.98;
    }
  }
}

export function drawMachine(m: Machine, env: ToyEnv, selected?: PartType) {
  const { ctx, theme } = env;
  const dark = theme === 'dark';
  // Splats first
  for (const s of m.splats) {
    ctx.fillStyle = s.color;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  for (const p of m.parts) {
    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.type === 'ramp') {
      ctx.rotate(p.angle);
      ctx.fillStyle = dark ? '#8d84a8' : '#6a7a8c';
      ctx.beginPath();
      ctx.roundRect(-60, -5, 120, 10, 5);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      ctx.fillRect(-58, -5, 116, 3);
    } else if (p.type === 'domino') {
      const lean = p.state * p.dir;
      ctx.transform(1, 0, lean * 0.9, 1 - p.state * 0.6, lean * 20, 0);
      ctx.fillStyle = dark ? '#e0d8c8' : '#4d4458';
      ctx.beginPath();
      ctx.roundRect(-5, -30, 10, 34, 3);
      ctx.fill();
    } else if (p.type === 'ball' && !m.running) {
      ctx.fillStyle = 'rgba(150,150,160,0.5)';
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = dark ? '#aaa' : '#666';
      ctx.beginPath();
      ctx.arc(0, 0, R, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (p.type === 'fan') {
      ctx.rotate(p.angle);
      ctx.fillStyle = dark ? '#5f8ca8' : '#4a7a96';
      ctx.beginPath();
      ctx.roundRect(-16, -20, 24, 40, 8);
      ctx.fill();
      // Spinning blades
      const spin = performance.now() * (m.running ? 0.03 : 0.004);
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        const a = spin + (i / 3) * TAU;
        ctx.lineTo(Math.cos(a) * 13, Math.sin(a) * 13);
        ctx.stroke();
      }
      // Wind streaks
      if (m.running) {
        ctx.strokeStyle = 'rgba(180,220,240,0.35)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) {
          const off = ((performance.now() * 0.12 + i * 60) % 180) + 20;
          ctx.beginPath();
          ctx.moveTo(off, -14 + i * 14);
          ctx.lineTo(off + 26, -14 + i * 14);
          ctx.stroke();
        }
      }
    } else if (p.type === 'bell') {
      const ring = Math.sin(p.state * 20) * p.state * 0.3;
      ctx.rotate(ring);
      ctx.fillStyle = '#e8b13c';
      ctx.beginPath();
      ctx.arc(0, -4, 16, Math.PI, 0);
      ctx.lineTo(19, 8);
      ctx.lineTo(-19, 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#a8781c';
      ctx.beginPath();
      ctx.arc(0, 10, 4, 0, TAU);
      ctx.fill();
    } else if (p.type === 'bumper') {
      const s = 1 + p.state * 0.3;
      ctx.scale(s, s);
      ctx.fillStyle = '#e05c6a';
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, TAU);
      ctx.stroke();
    } else if (p.type === 'paint') {
      ctx.fillStyle = dark ? '#5a4a6a' : '#c9b8dc';
      ctx.beginPath();
      ctx.roundRect(-20, -8, 40, 16, 8);
      ctx.fill();
      ctx.fillStyle = '#a678c9';
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, TAU);
      ctx.fill();
    } else if (p.type === 'gear') {
      ctx.rotate(p.state * 1.4);
      ctx.fillStyle = dark ? '#7a7488' : '#8d8578';
      for (let i = 0; i < 8; i++) {
        ctx.save();
        ctx.rotate((i / 8) * TAU);
        ctx.fillRect(14, -3, 7, 6);
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, TAU);
      ctx.fill();
      ctx.fillStyle = dark ? '#2b2833' : '#f0ebe0';
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  // Live balls
  for (const b of m.balls) {
    const g = ctx.createRadialGradient(b.x - 3, b.y - 3, 1, b.x, b.y, R);
    g.addColorStop(0, '#fff');
    g.addColorStop(0.35, b.color);
    g.addColorStop(1, b.color);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(b.x, b.y, R, 0, TAU);
    ctx.fill();
  }
  void selected;
}
