/** Lightweight 2D physics helpers: circles + verlet soft bodies. */

export interface Body {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  mass: number;
  color: string;
  fixed?: boolean;
  data?: any;
}

export function makeBody(x: number, y: number, r: number, color = '#888'): Body {
  return { x, y, vx: 0, vy: 0, r, mass: r * r, color };
}

export function stepBodies(
  bodies: Body[],
  dt: number,
  opts: {
    gravity?: number;
    bounce?: number;
    friction?: number;
    w: number;
    h: number;
    floor?: boolean;
    walls?: boolean;
  }
) {
  const g = opts.gravity ?? 900;
  const bounce = opts.bounce ?? 0.5;
  const fr = opts.friction ?? 0.999;
  for (const b of bodies) {
    if (b.fixed) continue;
    b.vy += g * dt;
    b.vx *= fr;
    b.vy *= fr;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (opts.walls !== false) {
      if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx) * bounce; }
      if (b.x > opts.w - b.r) { b.x = opts.w - b.r; b.vx = -Math.abs(b.vx) * bounce; }
    }
    if (opts.floor !== false && b.y > opts.h - b.r) {
      b.y = opts.h - b.r;
      b.vy = -Math.abs(b.vy) * bounce;
      b.vx *= 0.96;
    }
    if (b.y < b.r && opts.walls !== false) {
      b.y = b.r;
      b.vy = Math.abs(b.vy) * bounce;
    }
  }
}

/** Pairwise circle collision resolution (positional + impulse). */
export function collideBodies(bodies: Body[], restitution = 0.6, iterations = 1) {
  for (let it = 0; it < iterations; it++) {
    for (let i = 0; i < bodies.length; i++) {
      const a = bodies[i];
      for (let j = i + 1; j < bodies.length; j++) {
        const b = bodies[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const rr = a.r + b.r;
        const d2 = dx * dx + dy * dy;
        if (d2 >= rr * rr || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const nx = dx / d;
        const ny = dy / d;
        const overlap = rr - d;
        const ma = a.fixed ? 0 : 1 / a.mass;
        const mb = b.fixed ? 0 : 1 / b.mass;
        const tm = ma + mb;
        if (tm === 0) continue;
        a.x -= nx * overlap * (ma / tm);
        a.y -= ny * overlap * (ma / tm);
        b.x += nx * overlap * (mb / tm);
        b.y += ny * overlap * (mb / tm);
        const rvx = b.vx - a.vx;
        const rvy = b.vy - a.vy;
        const vn = rvx * nx + rvy * ny;
        if (vn > 0) continue;
        const imp = (-(1 + restitution) * vn) / tm;
        a.vx -= imp * nx * ma;
        a.vy -= imp * ny * ma;
        b.vx += imp * nx * mb;
        b.vy += imp * ny * mb;
      }
    }
  }
}

/** Verlet point / stick soft-body helpers (slime, fabric, cables). */
export interface VPoint {
  x: number;
  y: number;
  px: number;
  py: number;
  pinned?: boolean;
}

export interface VStick {
  a: VPoint;
  b: VPoint;
  len: number;
  stiffness?: number;
}

export const vpoint = (x: number, y: number, pinned = false): VPoint => ({
  x, y, px: x, py: y, pinned,
});

export const vstick = (a: VPoint, b: VPoint, stiffness = 1): VStick => ({
  a, b, len: Math.hypot(b.x - a.x, b.y - a.y), stiffness,
});

export function verletStep(
  pts: VPoint[],
  dt: number,
  gravity = 600,
  damping = 0.985
) {
  const dt2 = dt * dt;
  for (const p of pts) {
    if (p.pinned) continue;
    const nx = p.x + (p.x - p.px) * damping;
    const ny = p.y + (p.y - p.py) * damping + gravity * dt2;
    p.px = p.x;
    p.py = p.y;
    p.x = nx;
    p.y = ny;
  }
}

export function satisfySticks(sticks: VStick[], iterations = 3) {
  for (let it = 0; it < iterations; it++) {
    for (const s of sticks) {
      const dx = s.b.x - s.a.x;
      const dy = s.b.y - s.a.y;
      const d = Math.hypot(dx, dy) || 0.0001;
      const diff = ((d - s.len) / d) * 0.5 * (s.stiffness ?? 1);
      const ox = dx * diff;
      const oy = dy * diff;
      if (!s.a.pinned) { s.a.x += ox; s.a.y += oy; }
      if (!s.b.pinned) { s.b.x -= ox; s.b.y -= oy; }
    }
  }
}
