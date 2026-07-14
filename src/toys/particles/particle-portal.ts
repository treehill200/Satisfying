import type { ToyModule } from '../../types';
import { getPalette, paletteOptions, rand, TAU } from '../../engines/utils';

/** Particle Portal — drop portal pairs into a stream of falling particles. */

interface Portal {
  ax: number; ay: number; // entry
  bx: number; by: number; // exit
  hue: number;
  boost: number;
}

const toy: ToyModule = {
  settings: [
    { key: 'stream', label: 'Particle stream', type: 'range', min: 20, max: 100, default: 60 },
    { key: 'boost', label: 'Exit boost', type: 'range', min: 50, max: 250, default: 120 },
    { key: 'palette', label: 'Palette', type: 'select', default: 'ocean', options: paletteOptions },
  ],
  create(env) {
    const maxP = Math.floor(1600 * env.quality);
    let px = new Float32Array(maxP);
    let py = new Float32Array(maxP);
    let pvx = new Float32Array(maxP);
    let pvy = new Float32Array(maxP);
    let ci = new Uint8Array(maxP);
    let count = 0;
    let portals: Portal[] = [];
    let placing: Portal | null = null;
    let teleports = 0;

    const spawn = (x: number, y: number, vx0 = 0, vy0 = 0) => {
      const i = count % maxP;
      px[i] = x;
      py[i] = y;
      pvx[i] = vx0;
      pvy[i] = vy0;
      ci[i] = Math.floor(rand(5));
      count++;
    };

    env.setCursor('crosshair');

    return {
      update(dt) {
        // Emit from the top
        const rate = Number(env.settings.stream) * env.quality * 0.9;
        for (let k = 0; k < rate * dt * 60; k++) {
          if (Math.random() < 0.5) spawn(rand(env.width * 0.2, env.width * 0.8), -4, rand(-16, 16), rand(20, 60));
        }
        const boost = Number(env.settings.boost) / 100;
        const N = Math.min(count, maxP);
        for (let i = 0; i < N; i++) {
          pvy[i] += 320 * dt;
          pvx[i] *= 0.995;
          px[i] += pvx[i] * dt;
          py[i] += pvy[i] * dt;
          // Portal checks
          for (const pr of portals) {
            const dx = px[i] - pr.ax;
            const dy = py[i] - pr.ay;
            if (dx * dx + dy * dy < 26 * 26) {
              px[i] = pr.bx + rand(-4, 4);
              py[i] = pr.by + rand(-4, 4);
              const sp = Math.hypot(pvx[i], pvy[i]) * pr.boost * boost;
              // Exit direction: away from entry->exit axis
              const ex = pr.bx - pr.ax;
              const ey = pr.by - pr.ay;
              const el = Math.hypot(ex, ey) || 1;
              pvx[i] = (ex / el) * sp;
              pvy[i] = (ey / el) * sp;
              teleports++;
              if ((teleports & 15) === 0) env.sound.play('bubble', { volume: 0.2, pitch: 1.6 });
            }
          }
          // Recycle at the bottom
          if (py[i] > env.height + 10 || px[i] < -20 || px[i] > env.width + 20) {
            px[i] = rand(env.width * 0.2, env.width * 0.8);
            py[i] = -4;
            pvx[i] = rand(-16, 16);
            pvy[i] = rand(20, 60);
          }
        }
      },

      render() {
        const { ctx, width, height } = env;
        ctx.fillStyle = 'rgba(14,13,22,0.3)';
        ctx.fillRect(0, 0, width, height);
        const colors = getPalette(env.settings.palette);
        ctx.globalCompositeOperation = 'lighter';
        const N = Math.min(count, maxP);
        for (let i = 0; i < N; i++) {
          ctx.fillStyle = colors[ci[i] % colors.length];
          ctx.globalAlpha = 0.7;
          ctx.fillRect(px[i], py[i], 2.4, 2.4);
        }
        ctx.globalAlpha = 1;

        // Portals
        const t = performance.now() * 0.003;
        const drawRing = (x: number, y: number, hue: number, entry: boolean) => {
          for (let k = 0; k < 2; k++) {
            ctx.strokeStyle = `hsla(${hue + k * 30}, 85%, ${entry ? 65 : 75}%, ${0.8 - k * 0.3})`;
            ctx.lineWidth = 3 - k;
            ctx.beginPath();
            ctx.ellipse(x, y, 24 + k * 5 + Math.sin(t * 2 + k) * 2, 12 + k * 3, entry ? 0.3 : -0.3, 0, TAU);
            ctx.stroke();
          }
        };
        for (const pr of portals) {
          drawRing(pr.ax, pr.ay, pr.hue, true);
          drawRing(pr.bx, pr.by, pr.hue + 140, false);
          ctx.strokeStyle = `hsla(${pr.hue}, 60%, 60%, 0.12)`;
          ctx.setLineDash([3, 9]);
          ctx.beginPath();
          ctx.moveTo(pr.ax, pr.ay);
          ctx.lineTo(pr.bx, pr.by);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        if (placing) {
          drawRing(placing.ax, placing.ay, placing.hue, true);
          drawRing(placing.bx, placing.by, placing.hue + 140, false);
        }
        ctx.globalCompositeOperation = 'source-over';

        if (portals.length === 0 && !placing) {
          ctx.fillStyle = 'rgba(255,255,255,0.5)';
          ctx.font = '700 14px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('drag from where particles enter → to where they exit', width / 2, height / 2);
        }
      },

      pointerDown(p) {
        placing = {
          ax: p.x, ay: p.y,
          bx: p.x, by: p.y,
          hue: rand(0, 360),
          boost: rand(0.9, 1.3),
        };
        env.sound.play('bubble', { volume: 0.4, pitch: 0.8 });
        env.caption('portal opening…');
      },
      pointerMove(p) {
        if (placing && p.down) {
          placing.bx = p.x;
          placing.by = p.y;
        }
      },
      pointerUp() {
        if (placing) {
          if (Math.hypot(placing.bx - placing.ax, placing.by - placing.ay) > 40) {
            portals.push(placing);
            if (portals.length > 4) portals.shift();
            env.sound.play('chime', { volume: 0.5, pitch: 1.2 });
            env.caption('portal linked!');
            env.vibrate(15);
            if (portals.length === 3) env.complete('Portal network online! 🌀');
          }
          placing = null;
        }
      },
      settingChanged() { /* live */ },
      reset() {
        portals = [];
        count = 0;
        const { ctx, width, height } = env;
        ctx.fillStyle = '#0e0d16';
        ctx.fillRect(0, 0, width, height);
      },
      randomize() {
        portals = [];
        for (let i = 0; i < 2; i++) {
          portals.push({
            ax: rand(env.width * 0.2, env.width * 0.8),
            ay: rand(env.height * 0.3, env.height * 0.7),
            bx: rand(env.width * 0.2, env.width * 0.8),
            by: rand(env.height * 0.15, env.height * 0.6),
            hue: rand(0, 360),
            boost: rand(0.9, 1.4),
          });
        }
      },
    };
  },
};

export default toy;
