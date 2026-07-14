import type { ToyModule } from '../../types';
import { DirtLayer } from '../../engines/dirtLayer';
import { ParticlePool } from '../../engines/particles';
import { pick, rand, TAU } from '../../engines/utils';

/** Chalkboard Eraser — wipe away chalk while the dust puffs and drifts. */

const DOODLES = ['2 + 2 = 4', 'E = mc²', 'hello!', 'π ≈ 3.14159', 'DON\'T FORGET', 'satisfy lab', 'a² + b² = c²', '☀ ☁ ☂'];

const toy: ToyModule = {
  settings: [
    { key: 'eraser', label: 'Eraser size', type: 'range', min: 26, max: 90, default: 55 },
    { key: 'tool', label: 'Tool', type: 'select', default: 'eraser',
      options: [
        { value: 'eraser', label: '🧽 Eraser' },
        { value: 'chalk', label: '🖍️ Chalk' },
      ] },
    { key: 'chalkColor', label: 'Chalk color', type: 'select', default: 'white',
      options: [
        { value: 'white', label: 'White' },
        { value: 'yellow', label: 'Yellow' },
        { value: 'pink', label: 'Pink' },
        { value: 'blue', label: 'Blue' },
      ] },
  ],
  create(env) {
    let chalk!: DirtLayer;
    const dust = new ParticlePool(300);
    let lx = 0;
    let ly = 0;
    let checkT = 0;
    let cleaned = 0;
    let celebrated = false;
    let soundAt = 0;

    const CHALKS: Record<string, string> = {
      white: 'rgba(240,240,235,0.9)',
      yellow: 'rgba(240,225,150,0.9)',
      pink: 'rgba(240,180,200,0.9)',
      blue: 'rgba(170,210,240,0.9)',
    };

    const scribble = () => {
      const c = chalk.ctx;
      c.strokeStyle = 'rgba(238,238,232,0.85)';
      c.lineCap = 'round';
      // Text doodles
      for (let i = 0; i < 4; i++) {
        c.font = `${rand(24, 44) | 0}px "Comic Sans MS", "Segoe Print", cursive`;
        c.fillStyle = pick(Object.values(CHALKS));
        c.save();
        c.translate(rand(40, env.width - 200), rand(60, env.height - 60));
        c.rotate(rand(-0.12, 0.12));
        c.fillText(pick(DOODLES), 0, 0);
        c.restore();
      }
      // Squiggles
      for (let i = 0; i < 5; i++) {
        c.strokeStyle = pick(Object.values(CHALKS));
        c.lineWidth = rand(2, 5);
        c.beginPath();
        let x = rand(env.width);
        let y = rand(env.height);
        c.moveTo(x, y);
        for (let s = 0; s < 8; s++) {
          x += rand(-90, 90);
          y += rand(-60, 60);
          c.quadraticCurveTo(x + rand(-40, 40), y + rand(-40, 40), x, y);
        }
        c.stroke();
      }
      // A little sun
      const sx = rand(60, env.width - 60);
      const sy = rand(50, 140);
      c.strokeStyle = CHALKS.yellow;
      c.lineWidth = 3;
      c.beginPath();
      c.arc(sx, sy, 22, 0, TAU);
      c.stroke();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        c.beginPath();
        c.moveTo(sx + Math.cos(a) * 28, sy + Math.sin(a) * 28);
        c.lineTo(sx + Math.cos(a) * 40, sy + Math.sin(a) * 40);
        c.stroke();
      }
    };

    const build = () => {
      chalk = new DirtLayer(env.width, env.height);
      scribble();
      chalk.snapshot();
      cleaned = 0;
      celebrated = false;
      dust.clear();
    };
    build();
    env.setCursor('pointer');

    return {
      update(dt) {
        dust.update(dt, 60, 1.2);
        checkT += dt;
        if (checkT > 0.6) {
          checkT = 0;
          cleaned = chalk.cleaned();
          if (cleaned > 0.98 && !celebrated) {
            celebrated = true;
            env.complete('Board spotless! 🖤');
          }
        }
      },

      render() {
        const { ctx, width, height } = env;
        // Board
        ctx.fillStyle = '#2e4038';
        ctx.fillRect(0, 0, width, height);
        ctx.fillStyle = 'rgba(255,255,255,0.025)';
        for (let i = 0; i < 40; i++) {
          ctx.fillRect((i * 137) % width, (i * 89) % height, 60, 2);
        }
        ctx.drawImage(chalk.canvas, 0, 0);
        dust.draw(ctx);
        // Tray
        ctx.fillStyle = '#8a6f4d';
        ctx.fillRect(0, height - 16, width, 16);
      },

      pointerDown(p) {
        lx = p.x;
        ly = p.y;
      },

      pointerMove(p) {
        if (!p.down) return;
        const tool = String(env.settings.tool);
        const speed = Math.hypot(p.dx, p.dy);
        if (tool === 'eraser') {
          const R = Number(env.settings.eraser);
          chalk.eraseStroke(lx, ly, p.x, p.y, R * 0.6, 0.85);
          const n = Math.min(6, 1 + speed * 0.2);
          for (let i = 0; i < n; i++) {
            dust.spawn({
              x: p.x + rand(-R / 2, R / 2),
              y: p.y + rand(-R / 2, R / 2),
              vx: p.dx * 6 + rand(-25, 25),
              vy: p.dy * 6 + rand(-15, 25),
              maxLife: rand(0.5, 1.4),
              size: rand(1.5, 4),
              color: 'rgba(235,235,228,0.5)',
            });
          }
          const now = performance.now();
          if (now - soundAt > 220 && speed > 3) {
            soundAt = now;
            env.sound.play('scrape', { volume: 0.28, pitch: 0.7 });
            env.caption('erasing chalk');
          }
        } else {
          const c = chalk.ctx;
          c.strokeStyle = CHALKS[String(env.settings.chalkColor)] ?? CHALKS.white;
          c.lineWidth = 4;
          c.lineCap = 'round';
          c.beginPath();
          c.moveTo(lx, ly);
          c.lineTo(p.x, p.y);
          c.stroke();
          const now = performance.now();
          if (now - soundAt > 200 && speed > 3) {
            soundAt = now;
            env.sound.play('scrape', { volume: 0.15, pitch: 2 });
            env.caption('chalk squeak');
          }
        }
        lx = p.x;
        ly = p.y;
      },

      resize() { build(); },
      reset() { build(); },
      randomize() { build(); },
    };
  },
};

export default toy;
