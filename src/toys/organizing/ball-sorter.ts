import type { ToyModule } from '../../types';
import { collideBodies, stepBodies, type Body } from '../../engines/physics';
import { rand, TAU } from '../../engines/utils';

/** Color Ball Sorter — drag rolling balls into their matching tubes. */

const BALL_COLORS = ['#e05c5c', '#4a90d9', '#f2b544', '#5cb85c'];

const toy: ToyModule = {
  settings: [
    { key: 'count', label: 'Balls per color', type: 'range', min: 2, max: 6, default: 3 },
    { key: 'colors', label: 'Colors', type: 'range', min: 2, max: 4, default: 3 },
    { key: 'bounce', label: 'Bounciness', type: 'range', min: 10, max: 90, default: 40 },
  ],
  create(env) {
    let balls: (Body & { colorIdx: number; sorted: boolean })[] = [];
    let grabbed: (typeof balls)[0] | null = null;
    let grabId = -1;
    let celebrated = false;

    const nColors = () => Number(env.settings.colors);

    const tubes = () => {
      const n = nColors();
      const tw = Math.min(90, (env.width - 40) / n - 16);
      const th = Math.min(env.height * 0.4, 240);
      return Array.from({ length: n }, (_, i) => ({
        x: env.width * ((i + 0.5) / n) - tw / 2,
        y: env.height - th - 10,
        w: tw,
        h: th,
        colorIdx: i,
      }));
    };

    const build = () => {
      balls = [];
      const per = Number(env.settings.count);
      for (let c = 0; c < nColors(); c++) {
        for (let i = 0; i < per; i++) {
          balls.push({
            x: rand(40, env.width - 40),
            y: rand(40, env.height * 0.35),
            vx: rand(-80, 80),
            vy: 0,
            r: 17,
            mass: 289,
            color: BALL_COLORS[c],
            colorIdx: c,
            sorted: false,
          });
        }
      }
      celebrated = false;
    };
    build();
    env.setCursor('grab');

    return {
      update(dt) {
        const bounce = Number(env.settings.bounce) / 100;
        const T = tubes();
        stepBodies(balls, dt, { gravity: 1100, bounce, w: env.width, h: env.height });
        // Tube walls
        for (const b of balls) {
          for (const t of T) {
            // Land inside tube?
            const inside = b.x > t.x + b.r * 0.5 && b.x < t.x + t.w - b.r * 0.5 && b.y > t.y;
            if (inside) continue;
            // Collide with tube side walls from outside.
            for (const wx of [t.x, t.x + t.w]) {
              if (Math.abs(b.x - wx) < b.r && b.y + b.r > t.y) {
                b.x = b.x < wx ? wx - b.r : wx + b.r;
                b.vx *= -bounce;
              }
            }
          }
        }
        collideBodies(balls as Body[], bounce);
        // Check sorting
        let allSorted = balls.length > 0;
        for (const b of balls) {
          b.sorted = false;
          for (const t of T) {
            if (b.x > t.x && b.x < t.x + t.w && b.y > t.y + 10) {
              b.sorted = t.colorIdx === b.colorIdx;
            }
          }
          if (!b.sorted) allSorted = false;
        }
        if (allSorted && !celebrated && !grabbed) {
          celebrated = true;
          env.complete('All sorted! 🎱');
        }
        if (!allSorted) celebrated = false;
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        ctx.fillStyle = dark ? '#242230' : '#f0ebe2';
        ctx.fillRect(0, 0, width, height);

        // Tubes
        for (const t of tubes()) {
          ctx.fillStyle = `${BALL_COLORS[t.colorIdx]}22`;
          ctx.beginPath();
          ctx.roundRect(t.x, t.y, t.w, t.h, [0, 0, 14, 14]);
          ctx.fill();
          ctx.strokeStyle = BALL_COLORS[t.colorIdx];
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(t.x, t.y);
          ctx.lineTo(t.x, t.y + t.h - 12);
          ctx.quadraticCurveTo(t.x, t.y + t.h, t.x + 12, t.y + t.h);
          ctx.lineTo(t.x + t.w - 12, t.y + t.h);
          ctx.quadraticCurveTo(t.x + t.w, t.y + t.h, t.x + t.w, t.y + t.h - 12);
          ctx.lineTo(t.x + t.w, t.y);
          ctx.stroke();
        }

        // Balls
        for (const b of balls) {
          const g = ctx.createRadialGradient(b.x - 5, b.y - 6, 2, b.x, b.y, b.r);
          g.addColorStop(0, '#ffffff');
          g.addColorStop(0.25, b.color);
          g.addColorStop(1, b.color);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.r, 0, TAU);
          ctx.fill();
          if (b.sorted) {
            ctx.strokeStyle = 'rgba(255,255,255,0.7)';
            ctx.lineWidth = 2;
            ctx.stroke();
          }
        }
      },

      pointerDown(p) {
        for (const b of balls) {
          if (Math.hypot(b.x - p.x, b.y - p.y) < b.r + 12) {
            grabbed = b;
            grabId = p.id;
            b.fixed = true;
            env.sound.play('tap', { volume: 0.5 });
            env.setCursor('grabbing');
            return;
          }
        }
      },
      pointerMove(p) {
        if (grabbed && p.id === grabId && p.down) {
          grabbed.x = p.x;
          grabbed.y = p.y;
          grabbed.vx = p.dx * 22;
          grabbed.vy = p.dy * 22;
        }
      },
      pointerUp(p) {
        if (grabbed && p.id === grabId) {
          grabbed.fixed = false;
          grabbed = null;
          env.sound.play('thud', { volume: 0.4, pitch: 1.5 });
          env.setCursor('grab');
        }
      },
      resize() { build(); },
      settingChanged(key) {
        if (key !== 'bounce') build();
      },
      reset() { build(); },
      randomize() {
        env.settings.colors = Math.floor(rand(2, 5));
        env.settings.count = Math.floor(rand(2, 7));
        build();
      },
    };
  },
};

export default toy;
