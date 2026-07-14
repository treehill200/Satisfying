import type { ToyModule } from '../../types';
import { ParticlePool } from '../../engines/particles';
import { rand } from '../../engines/utils';

/** Spark Trail — shed glowing sparks that bounce and fade. */

const toy: ToyModule = {
  settings: [
    { key: 'amount', label: 'Spark amount', type: 'range', min: 10, max: 100, default: 50 },
    { key: 'gravity', label: 'Gravity', type: 'range', min: 0, max: 100, default: 60 },
    { key: 'bounce', label: 'Bounciness', type: 'range', min: 10, max: 95, default: 60 },
    { key: 'tone', label: 'Spark tone', type: 'select', default: 'ember',
      options: [
        { value: 'ember', label: 'Ember orange' },
        { value: 'electric', label: 'Electric blue' },
        { value: 'emerald', label: 'Emerald' },
        { value: 'pink', label: 'Pink neon' },
      ] },
  ],
  create(env) {
    const pool = new ParticlePool(Math.floor(1400 * env.quality));
    let lastEmit = { x: -1, y: -1 };
    let emitting = false;
    let ex = 0;
    let ey = 0;
    let soundAt = 0;

    const TONES: Record<string, string[]> = {
      ember: ['#ffd9a0', '#ffab5c', '#ff7a3c', '#ffe8c8'],
      electric: ['#c8e8ff', '#7ac0ff', '#4a90f0', '#e8f4ff'],
      emerald: ['#c8ffe0', '#7ae8a8', '#3cc878', '#eafff2'],
      pink: ['#ffd0e8', '#ff8ac0', '#f05ca0', '#fff0f8'],
    };

    env.setCursor('crosshair');

    const emit = (x: number, y: number, vx0: number, vy0: number, count: number) => {
      const colors = TONES[String(env.settings.tone)] ?? TONES.ember;
      for (let i = 0; i < count; i++) {
        pool.spawn({
          x: x + rand(-3, 3),
          y: y + rand(-3, 3),
          vx: vx0 * rand(0.4, 1.4) + rand(-70, 70),
          vy: vy0 * rand(0.4, 1.4) + rand(-70, 40),
          maxLife: rand(0.5, 1.6),
          size: rand(1, 2.6),
          color: colors[Math.floor(rand(colors.length))],
        });
      }
    };

    return {
      update(dt) {
        const g = Number(env.settings.gravity) * 10;
        const bounce = Number(env.settings.bounce) / 100;
        // Manual update to add bouncing.
        const arr = pool.active;
        for (let i = arr.length - 1; i >= 0; i--) {
          const p = arr[i];
          p.life -= dt;
          if (p.life <= 0) {
            p.alive = false;
            arr[i] = arr[arr.length - 1];
            arr.pop();
            pool.pool.push(p);
            continue;
          }
          p.vy += g * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          if (p.y > env.height - 3) {
            p.y = env.height - 3;
            p.vy = -Math.abs(p.vy) * bounce;
            p.vx *= 0.9;
            if (Math.abs(p.vy) > 60 && Math.random() < 0.05) {
              env.sound.play('tap', { volume: 0.08, pitch: 2.4 });
            }
          }
          if (p.x < 3) { p.x = 3; p.vx = Math.abs(p.vx) * bounce; }
          if (p.x > env.width - 3) { p.x = env.width - 3; p.vx = -Math.abs(p.vx) * bounce; }
        }
        if (emitting) {
          emit(ex, ey, 0, -30, Math.round((Number(env.settings.amount) / 100) * 6 * env.quality) + 1);
        }
      },

      render() {
        const { ctx, width, height } = env;
        ctx.fillStyle = 'rgba(12,10,18,0.28)';
        ctx.fillRect(0, 0, width, height);
        pool.draw(ctx, true);
      },

      pointerDown(p) {
        emitting = true;
        ex = p.x;
        ey = p.y;
        emit(p.x, p.y, 0, -60, 20);
        env.sound.play('sparkle', { volume: 0.4 });
        env.caption('sparks!');
      },
      pointerMove(p) {
        ex = p.x;
        ey = p.y;
        const speed = Math.hypot(p.dx, p.dy);
        if (speed > 2) {
          emit(p.x, p.y, p.dx * 14, p.dy * 14, Math.round((Number(env.settings.amount) / 100) * Math.min(10, speed * 0.4) * env.quality) + 1);
          const now = performance.now();
          if (now - soundAt > 260 && speed > 12) {
            soundAt = now;
            env.sound.play('spray', { volume: 0.12, pitch: 2 });
            env.caption('spark shower');
          }
        }
        lastEmit = { x: p.x, y: p.y };
        void lastEmit;
      },
      pointerUp() {
        emitting = false;
      },
      reset() {
        pool.clear();
        const { ctx, width, height } = env;
        ctx.fillStyle = '#0c0a12';
        ctx.fillRect(0, 0, width, height);
      },
      randomize() {
        const keys = Object.keys(TONES);
        env.settings.tone = keys[Math.floor(Math.random() * keys.length)];
        env.settings.gravity = Math.round(rand(10, 95));
        env.settings.bounce = Math.round(rand(20, 92));
      },
    };
  },
};

export default toy;
