import type { ToyModule } from '../../types';
import { getPalette, rand, TAU } from '../../engines/utils';

/** Pachinko Board — rain balls through pins into glowing pockets. */

interface PBall {
  x: number; y: number;
  vx: number; vy: number;
  color: string;
}

const toy: ToyModule = {
  settings: [
    { key: 'gravity', label: 'Gravity', type: 'range', min: 30, max: 120, default: 70 },
    { key: 'bounce', label: 'Pin bounce', type: 'range', min: 20, max: 90, default: 55 },
    { key: 'rows', label: 'Pin rows', type: 'range', min: 5, max: 11, default: 8 },
    { key: 'autoDrop', label: 'Rain mode', type: 'toggle', default: false },
  ],
  create(env) {
    let balls: PBall[] = [];
    let pins: { x: number; y: number; glow: number }[] = [];
    let pockets: number[] = [];
    let dropX = 0.5;
    let holding = false;
    let dropT = 0;
    let total = 0;
    const R = 7;
    const PIN_R = 5;
    const colors = getPalette('candy');

    const buildPins = () => {
      pins = [];
      const rows = Number(env.settings.rows);
      const top = 70;
      const bottom = env.height - 110;
      for (let r = 0; r < rows; r++) {
        const y = top + ((bottom - top) * r) / (rows - 1);
        const count = 7 + (r % 2);
        for (let c = 0; c < count; c++) {
          const x = env.width * ((c + (r % 2 === 0 ? 0.5 : 1)) / (count + (r % 2 === 0 ? 0 : 1)));
          pins.push({ x, y, glow: 0 });
        }
      }
      pockets = new Array(7).fill(0);
    };

    const build = () => {
      balls = [];
      buildPins();
      total = 0;
    };
    build();
    env.setCursor('pointer');

    const drop = (x: number) => {
      if (balls.length > 80 * env.quality) return;
      balls.push({
        x: x + rand(-3, 3),
        y: 16,
        vx: rand(-8, 8),
        vy: 0,
        color: colors[total % colors.length],
      });
      total++;
      env.sound.play('tap', { volume: 0.25, pitch: 1.7 });
    };

    return {
      update(dt) {
        const g = Number(env.settings.gravity) * 12;
        const bounce = Number(env.settings.bounce) / 100;
        if ((holding || env.settings.autoDrop)) {
          dropT -= dt;
          if (dropT <= 0) {
            dropT = 0.12;
            drop(env.settings.autoDrop && !holding ? rand(env.width * 0.15, env.width * 0.85) : dropX * env.width);
          }
        }
        for (const pin of pins) pin.glow = Math.max(0, pin.glow - dt * 3);
        for (const b of [...balls]) {
          b.vy += g * dt;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          for (const pin of pins) {
            const dx = b.x - pin.x;
            const dy = b.y - pin.y;
            const d = Math.hypot(dx, dy);
            const min = R + PIN_R;
            if (d < min && d > 0.001) {
              const nx = dx / d;
              const ny = dy / d;
              b.x = pin.x + nx * min;
              b.y = pin.y + ny * min;
              const dot = b.vx * nx + b.vy * ny;
              if (dot < 0) {
                b.vx -= (1 + bounce) * dot * nx;
                b.vy -= (1 + bounce) * dot * ny;
                b.vx += rand(-14, 14);
                pin.glow = 1;
                if (Math.abs(dot) > 110 && Math.random() < 0.4) {
                  env.sound.play('tap', {
                    volume: Math.min(0.35, Math.abs(dot) * 0.0012),
                    pitch: 1.3 + rand(0, 0.6),
                    pan: (b.x / env.width - 0.5) * 1.6,
                  });
                }
              }
            }
          }
          if (b.x < R + 8) { b.x = R + 8; b.vx = Math.abs(b.vx) * bounce; }
          if (b.x > env.width - R - 8) { b.x = env.width - R - 8; b.vx = -Math.abs(b.vx) * bounce; }
          if (b.y > env.height - 70) {
            const slot = Math.min(6, Math.floor((b.x / env.width) * 7));
            pockets[slot]++;
            balls.splice(balls.indexOf(b), 1);
            env.sound.play('thud', { volume: 0.28, pitch: 1.4 + (slot === 3 ? 0.6 : 0) });
            if (slot === 3) {
              env.caption('center pocket!');
              if (pockets[3] === 10) env.complete('Ten jackpot balls! 🏮');
            }
          }
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        const bg = ctx.createLinearGradient(0, 0, 0, height);
        bg.addColorStop(0, dark ? '#2a1f30' : '#3a2745');
        bg.addColorStop(1, dark ? '#1c1524' : '#241a30');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, width, height);

        // Drop indicator
        ctx.fillStyle = '#f2c86a';
        ctx.beginPath();
        ctx.moveTo(dropX * width - 12, 4);
        ctx.lineTo(dropX * width + 12, 4);
        ctx.lineTo(dropX * width, 20);
        ctx.closePath();
        ctx.fill();

        // Pins
        for (const pin of pins) {
          ctx.fillStyle = pin.glow > 0
            ? `rgba(255,${200 + pin.glow * 55},${150 + pin.glow * 100},${0.7 + pin.glow * 0.3})`
            : 'rgba(220,200,235,0.75)';
          ctx.beginPath();
          ctx.arc(pin.x, pin.y, PIN_R + pin.glow * 2, 0, TAU);
          ctx.fill();
        }

        // Pockets
        const pw = width / 7;
        for (let i = 0; i < 7; i++) {
          const special = i === 3;
          ctx.fillStyle = special ? 'rgba(242,200,106,0.25)' : 'rgba(255,255,255,0.06)';
          ctx.beginPath();
          ctx.roundRect(i * pw + 4, height - 66, pw - 8, 58, [10, 10, 0, 0]);
          ctx.fill();
          ctx.strokeStyle = special ? '#f2c86a' : 'rgba(255,255,255,0.25)';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = special ? '#f2c86a' : 'rgba(255,255,255,0.7)';
          ctx.font = '800 15px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(String(pockets[i]), i * pw + pw / 2, height - 32);
        }

        // Balls
        for (const b of balls) {
          const g = ctx.createRadialGradient(b.x - 2, b.y - 2, 1, b.x, b.y, R);
          g.addColorStop(0, '#fff');
          g.addColorStop(0.4, b.color);
          g.addColorStop(1, b.color);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(b.x, b.y, R, 0, TAU);
          ctx.fill();
        }
      },

      pointerDown(p) {
        holding = true;
        dropX = Math.max(0.05, Math.min(0.95, p.x / env.width));
        drop(dropX * env.width);
      },
      pointerMove(p) {
        dropX = Math.max(0.05, Math.min(0.95, p.x / env.width));
      },
      pointerUp() {
        holding = false;
      },
      settingChanged(key) {
        if (key === 'rows') buildPins();
      },
      resize() { build(); },
      reset() { build(); },
      randomize() {
        env.settings.rows = Math.floor(rand(5, 12));
        env.settings.bounce = Math.round(rand(30, 85));
        build();
      },
    };
  },
};

export default toy;
