import type { ToyModule } from '../../types';
import { rand, TAU } from '../../engines/utils';

/** Newton's Cradle — energy clicks through a row of steel balls. */

interface Ball {
  angle: number; // from vertical
  vel: number;
}

const toy: ToyModule = {
  settings: [
    { key: 'count', label: 'Ball count', type: 'range', min: 3, max: 9, default: 5 },
    { key: 'damping', label: 'Air resistance', type: 'range', min: 0, max: 30, default: 4 },
    { key: 'length', label: 'String length', type: 'range', min: 40, max: 100, default: 70 },
  ],
  create(env) {
    let balls: Ball[] = [];
    let grabbed = -1;
    let clickCooldown = 0;

    const geometry = () => {
      const n = Number(env.settings.count);
      const r = Math.min(26, (env.width * 0.7) / (n * 2.2));
      const L = (Number(env.settings.length) / 100) * Math.min(env.height * 0.6, 380);
      const topY = env.height * 0.14;
      const startX = env.width / 2 - ((n - 1) * r * 2.02) / 2;
      return { n, r, L, topY, startX };
    };

    const build = () => {
      const { n } = geometry();
      balls = Array.from({ length: n }, () => ({ angle: 0, vel: 0 }));
      grabbed = -1;
    };
    build();
    env.setCursor('grab');

    const ballPos = (i: number) => {
      const { r, L, topY, startX } = geometry();
      const anchorX = startX + i * r * 2.02;
      return {
        ax: anchorX,
        ay: topY,
        x: anchorX + Math.sin(balls[i].angle) * L,
        y: topY + Math.cos(balls[i].angle) * L,
        r,
      };
    };

    return {
      update(dt) {
        const { r, L } = geometry();
        const damp = 1 - Number(env.settings.damping) / 100 * dt * 4;
        clickCooldown -= dt;
        const g = 1600;
        for (let i = 0; i < balls.length; i++) {
          if (i === grabbed) continue;
          const b = balls[i];
          b.vel += (-g / L) * Math.sin(b.angle) * dt;
          b.vel *= damp;
          b.angle += b.vel * dt;
        }
        // Collisions between adjacent balls: equalize via impulse swap.
        for (let pass = 0; pass < 3; pass++) {
          for (let i = 0; i < balls.length - 1; i++) {
            const a = ballPos(i);
            const b = ballPos(i + 1);
            if (b.x - a.x < r * 2 - 0.5) {
              const va = balls[i].vel;
              const vb = balls[i + 1].vel;
              if (va > vb) {
                // Elastic swap (equal masses)
                balls[i].vel = vb;
                balls[i + 1].vel = va;
                // positional fix
                const overlap = (r * 2 - (b.x - a.x)) / (2 * L);
                if (grabbed !== i) balls[i].angle -= overlap;
                if (grabbed !== i + 1) balls[i + 1].angle += overlap;
                if (Math.abs(va - vb) > 0.6 && clickCooldown <= 0) {
                  clickCooldown = 0.08;
                  env.sound.play('clack', {
                    volume: Math.min(0.8, Math.abs(va - vb) * 0.25),
                    pitch: 1.5,
                  });
                  env.caption('click');
                }
              }
            }
          }
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        ctx.fillStyle = dark ? '#242230' : '#eeeae2';
        ctx.fillRect(0, 0, width, height);
        const { topY } = geometry();

        // Frame
        ctx.strokeStyle = dark ? '#6a6478' : '#8d8578';
        ctx.lineWidth = 8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(width * 0.12, topY);
        ctx.lineTo(width * 0.88, topY);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(width * 0.12, topY);
        ctx.lineTo(width * 0.12, height * 0.85);
        ctx.moveTo(width * 0.88, topY);
        ctx.lineTo(width * 0.88, height * 0.85);
        ctx.stroke();
        // Base
        ctx.fillStyle = dark ? '#3a3644' : '#c9c2b4';
        ctx.beginPath();
        ctx.roundRect(width * 0.08, height * 0.85, width * 0.84, 18, 9);
        ctx.fill();

        // Strings + balls
        for (let i = 0; i < balls.length; i++) {
          const p = ballPos(i);
          ctx.strokeStyle = dark ? 'rgba(255,255,255,0.35)' : 'rgba(60,55,50,0.5)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(p.ax, p.ay);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
          const g = ctx.createRadialGradient(p.x - p.r * 0.35, p.y - p.r * 0.35, 1, p.x, p.y, p.r);
          g.addColorStop(0, '#ffffff');
          g.addColorStop(0.35, dark ? '#b8c0d0' : '#c8d0dc');
          g.addColorStop(1, dark ? '#5a6272' : '#7a8494');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, TAU);
          ctx.fill();
        }
      },

      pointerDown(p) {
        for (let i = 0; i < balls.length; i++) {
          const bp = ballPos(i);
          if (Math.hypot(bp.x - p.x, bp.y - p.y) < bp.r + 12) {
            grabbed = i;
            balls[i].vel = 0;
            env.setCursor('grabbing');
            return;
          }
        }
      },
      pointerMove(p) {
        if (grabbed < 0 || !p.down) return;
        const { L, topY, startX, r } = geometry();
        const anchorX = startX + grabbed * r * 2.02;
        balls[grabbed].angle = Math.max(-1.2, Math.min(1.2, Math.atan2(p.x - anchorX, p.y - topY)));
        void L;
      },
      pointerUp() {
        if (grabbed >= 0) {
          grabbed = -1;
          env.setCursor('grab');
          env.sound.play('tap', { volume: 0.3 });
        }
      },
      settingChanged(key) {
        if (key === 'count') build();
      },
      resize() { /* geometry responsive */ },
      reset() { build(); },
      randomize() {
        build();
        const lift = Math.min(balls.length - 1, 1 + Math.floor(rand(0, 3)));
        for (let i = 0; i < lift; i++) balls[i].angle = -1;
      },
    };
  },
};

export default toy;
