import type { ToyModule } from '../../types';
import { ParticlePool } from '../../engines/particles';
import { clamp, rand, TAU } from '../../engines/utils';

/** Car Wash — foam, scrub, rinse and polish a car through four stages. */

type Stage = 'foam' | 'scrub' | 'rinse' | 'polish';
const STAGES: Stage[] = ['foam', 'scrub', 'rinse', 'polish'];
const STAGE_INFO: Record<Stage, { label: string; emoji: string }> = {
  foam: { label: 'Foam it up', emoji: '🫧' },
  scrub: { label: 'Scrub the dirt', emoji: '🧽' },
  rinse: { label: 'Rinse it off', emoji: '🚿' },
  polish: { label: 'Polish to a shine', emoji: '✨' },
};

const toy: ToyModule = {
  settings: [
    { key: 'color', label: 'Car color', type: 'select', default: 'coral',
      options: [
        { value: 'coral', label: 'Coral' },
        { value: 'teal', label: 'Teal' },
        { value: 'sunshine', label: 'Sunshine' },
        { value: 'plum', label: 'Plum' },
      ] },
    { key: 'brushSize', label: 'Tool size', type: 'range', min: 30, max: 80, default: 52 },
  ],
  create(env) {
    const GRID = 16;
    let cells: Float32Array; // per-stage progress for current stage 0..1
    let stageIdx = 0;
    let W = 0;
    let H = 0;
    const drops = new ParticlePool(200);
    let soundAt = 0;
    let sparkleT = 0;

    const CAR_COLORS: Record<string, { a: string; b: string }> = {
      coral: { a: '#ff8a70', b: '#d95a42' },
      teal: { a: '#54c2b4', b: '#2d8d82' },
      sunshine: { a: '#f7c948', b: '#d9a020' },
      plum: { a: '#a678c9', b: '#7a4f9e' },
    };

    const carBox = () => {
      const w = Math.min(env.width * 0.72, 560);
      const h = w * 0.42;
      return { x: (env.width - w) / 2, y: env.height * 0.56 - h / 2, w, h };
    };

    const inCar = (x: number, y: number) => {
      const c = carBox();
      // Rough hull test: body rect or cabin trapezoid.
      const inBody = x > c.x && x < c.x + c.w && y > c.y + c.h * 0.4 && y < c.y + c.h;
      const cabL = c.x + c.w * 0.22;
      const cabR = c.x + c.w * 0.72;
      const inCab = x > cabL && x < cabR && y > c.y && y < c.y + c.h * 0.45;
      return inBody || inCab;
    };

    const build = () => {
      W = Math.ceil(env.width / GRID);
      H = Math.ceil(env.height / GRID);
      cells = new Float32Array(W * H);
      stageIdx = 0;
      drops.clear();
    };
    build();
    env.setCursor('pointer');

    const stageProgress = () => {
      let sum = 0;
      let count = 0;
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          if (inCar(x * GRID + GRID / 2, y * GRID + GRID / 2)) {
            sum += cells[y * W + x];
            count++;
          }
        }
      }
      return count ? sum / count : 0;
    };

    return {
      update(dt, t) {
        drops.update(dt, 900, 0.5);
        sparkleT = t;
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        const stage = STAGES[stageIdx] ?? 'polish';
        ctx.fillStyle = dark ? '#232830' : '#dfe9ee';
        ctx.fillRect(0, 0, width, height);
        // Ground
        ctx.fillStyle = dark ? '#2c3038' : '#b8c2c8';
        ctx.fillRect(0, height * 0.78, width, height);

        const c = carBox();
        const col = CAR_COLORS[String(env.settings.color)] ?? CAR_COLORS.coral;
        // Car body
        ctx.fillStyle = col.b;
        ctx.beginPath();
        ctx.roundRect(c.x, c.y + c.h * 0.4, c.w, c.h * 0.5, 26);
        ctx.fill();
        // Cabin
        ctx.beginPath();
        ctx.moveTo(c.x + c.w * 0.22, c.y + c.h * 0.45);
        ctx.quadraticCurveTo(c.x + c.w * 0.3, c.y, c.x + c.w * 0.45, c.y);
        ctx.lineTo(c.x + c.w * 0.62, c.y);
        ctx.quadraticCurveTo(c.x + c.w * 0.74, c.y + c.h * 0.05, c.x + c.w * 0.76, c.y + c.h * 0.45);
        ctx.closePath();
        ctx.fillStyle = col.a;
        ctx.fill();
        // Window
        ctx.fillStyle = dark ? '#a8c8e0' : '#d8ecf8';
        ctx.beginPath();
        ctx.moveTo(c.x + c.w * 0.28, c.y + c.h * 0.42);
        ctx.quadraticCurveTo(c.x + c.w * 0.33, c.y + c.h * 0.08, c.x + c.w * 0.45, c.y + c.h * 0.08);
        ctx.lineTo(c.x + c.w * 0.58, c.y + c.h * 0.08);
        ctx.quadraticCurveTo(c.x + c.w * 0.68, c.y + c.h * 0.1, c.x + c.w * 0.7, c.y + c.h * 0.42);
        ctx.closePath();
        ctx.fill();
        // Wheels
        for (const wx of [c.x + c.w * 0.2, c.x + c.w * 0.8]) {
          ctx.fillStyle = '#2a2d33';
          ctx.beginPath();
          ctx.arc(wx, c.y + c.h * 0.92, c.h * 0.17, 0, TAU);
          ctx.fill();
          ctx.fillStyle = '#9aa2ad';
          ctx.beginPath();
          ctx.arc(wx, c.y + c.h * 0.92, c.h * 0.08, 0, TAU);
          ctx.fill();
        }

        // Stage overlays per cell
        for (let y = 0; y < H; y++) {
          for (let x = 0; x < W; x++) {
            const gx = x * GRID + GRID / 2;
            const gy = y * GRID + GRID / 2;
            if (!inCar(gx, gy)) continue;
            const v = cells[y * W + x];
            if (stage === 'foam' || stage === 'scrub') {
              // Dirt fades as scrub progresses; foam shows as white.
              if (stage === 'foam') {
                ctx.fillStyle = `rgba(90,70,50,${0.35})`;
                ctx.fillRect(gx - GRID / 2, gy - GRID / 2, GRID, GRID);
                if (v > 0.05) {
                  ctx.fillStyle = `rgba(255,255,255,${v * 0.9})`;
                  ctx.beginPath();
                  ctx.arc(gx, gy, GRID * 0.7 * v, 0, TAU);
                  ctx.fill();
                }
              } else {
                ctx.fillStyle = `rgba(90,70,50,${0.35 * (1 - v)})`;
                ctx.fillRect(gx - GRID / 2, gy - GRID / 2, GRID, GRID);
                ctx.fillStyle = `rgba(255,255,255,${(1 - v) * 0.75})`;
                ctx.beginPath();
                ctx.arc(gx, gy, GRID * 0.55, 0, TAU);
                ctx.fill();
              }
            } else if (stage === 'rinse') {
              ctx.fillStyle = `rgba(235,242,250,${(1 - v) * 0.55})`;
              ctx.beginPath();
              ctx.arc(gx, gy, GRID * 0.5, 0, TAU);
              ctx.fill();
            } else if (stage === 'polish' && v > 0.5) {
              const tw = Math.sin(sparkleT * 3 + x * 7 + y * 5);
              if (tw > 0.7) {
                ctx.fillStyle = `rgba(255,255,255,${(tw - 0.7) * 2.5})`;
                ctx.font = `${GRID}px system-ui`;
                ctx.fillText('✦', gx - GRID / 2, gy + GRID / 3);
              }
            }
          }
        }
        drops.draw(ctx);

        // Stage banner
        const info = STAGE_INFO[stage];
        const prog = stageProgress();
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.beginPath();
        ctx.roundRect(width / 2 - 130, 12, 260, 40, 20);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = '700 15px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${info.emoji} ${stageIdx + 1}/4 ${info.label} · ${Math.round(prog * 100)}%`, width / 2, 37);
      },

      pointerDown(p) {
        this.pointerMove!(p);
      },

      pointerMove(p) {
        if (!p.down || stageIdx >= STAGES.length) return;
        if (!inCar(p.x, p.y)) return;
        const R = Number(env.settings.brushSize) / GRID;
        const cx = p.x / GRID;
        const cy = p.y / GRID;
        for (let y = Math.max(0, Math.floor(cy - R)); y < Math.min(H, cy + R); y++) {
          for (let x = Math.max(0, Math.floor(cx - R)); x < Math.min(W, cx + R); x++) {
            if (Math.hypot(x - cx, y - cy) < R) {
              const i = y * W + x;
              cells[i] = clamp(cells[i] + 0.12, 0, 1);
            }
          }
        }
        const stage = STAGES[stageIdx];
        const now = performance.now();
        if (now - soundAt > 260) {
          soundAt = now;
          if (stage === 'foam') { env.sound.play('spray', { volume: 0.4, pitch: 1.1 }); env.caption('foam spray'); }
          if (stage === 'scrub') { env.sound.play('scrape', { volume: 0.35 }); env.caption('scrubbing'); }
          if (stage === 'rinse') { env.sound.play('splash', { volume: 0.4 }); env.caption('rinsing'); }
          if (stage === 'polish') { env.sound.play('chime', { volume: 0.25, pitch: 1.5 }); env.caption('polishing'); }
        }
        if (stage === 'rinse' && Math.random() < 0.4) {
          drops.spawn({
            x: p.x + rand(-20, 20), y: p.y,
            vx: rand(-30, 30), vy: rand(30, 100),
            maxLife: 0.8, size: rand(2, 4),
            color: 'rgba(150,200,240,0.9)',
          });
        }
        if (stageProgress() > 0.92) {
          stageIdx++;
          cells.fill(0);
          if (stageIdx >= STAGES.length) {
            env.complete('Showroom shine! 🚗✨');
            stageIdx = STAGES.length - 1;
            cells.fill(1);
          } else {
            env.sound.play('ding', { volume: 0.7 });
          }
        }
      },

      resize() { build(); },
      reset() { build(); },
      randomize() {
        const keys = ['coral', 'teal', 'sunshine', 'plum'];
        env.settings.color = keys[Math.floor(Math.random() * keys.length)];
        build();
      },
    };
  },
};

export default toy;
