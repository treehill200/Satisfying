/** Pooled particle system shared by many toys. */

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  rot: number;
  vrot: number;
  data?: number;
  alive: boolean;
}

export class ParticlePool {
  pool: Particle[] = [];
  active: Particle[] = [];
  max: number;

  constructor(max = 2000) {
    this.max = max;
  }

  spawn(init: Partial<Particle>): Particle | null {
    if (this.active.length >= this.max) return null;
    const p = this.pool.pop() ?? {
      x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1,
      size: 3, color: '#fff', rot: 0, vrot: 0, alive: true,
    };
    p.x = init.x ?? 0;
    p.y = init.y ?? 0;
    p.vx = init.vx ?? 0;
    p.vy = init.vy ?? 0;
    p.maxLife = init.maxLife ?? 1;
    p.life = p.maxLife;
    p.size = init.size ?? 3;
    p.color = init.color ?? '#fff';
    p.rot = init.rot ?? 0;
    p.vrot = init.vrot ?? 0;
    p.data = init.data;
    p.alive = true;
    this.active.push(p);
    return p;
  }

  /** Update with gravity + drag; recycles dead particles. */
  update(dt: number, gravity = 0, drag = 0) {
    const arr = this.active;
    for (let i = arr.length - 1; i >= 0; i--) {
      const p = arr[i];
      p.life -= dt;
      if (p.life <= 0 || !p.alive) {
        p.alive = false;
        arr[i] = arr[arr.length - 1];
        arr.pop();
        this.pool.push(p);
        continue;
      }
      p.vy += gravity * dt;
      if (drag) {
        const f = Math.max(0, 1 - drag * dt);
        p.vx *= f;
        p.vy *= f;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;
    }
  }

  /** Simple circle rendering with life-based fade. */
  draw(ctx: CanvasRenderingContext2D, glow = false) {
    ctx.save();
    if (glow) ctx.globalCompositeOperation = 'lighter';
    for (const p of this.active) {
      const a = Math.min(1, p.life / (p.maxLife * 0.4));
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  clear() {
    for (const p of this.active) {
      p.alive = false;
      this.pool.push(p);
    }
    this.active.length = 0;
  }

  get count() {
    return this.active.length;
  }
}

/** Confetti-style burst helper. */
export function burst(
  pool: ParticlePool,
  x: number,
  y: number,
  colors: string[],
  count = 20,
  speed = 200,
  size = 4
) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = speed * (0.3 + Math.random() * 0.7);
    pool.spawn({
      x, y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      maxLife: 0.5 + Math.random() * 0.8,
      size: size * (0.5 + Math.random()),
      color: colors[Math.floor(Math.random() * colors.length)],
      vrot: (Math.random() - 0.5) * 10,
    });
  }
}
