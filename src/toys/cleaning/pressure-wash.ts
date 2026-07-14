import type { ToyModule } from '../../types';
import { DirtLayer } from '../../engines/dirtLayer';
import { ParticlePool } from '../../engines/particles';
import { makeNoise2D, rand } from '../../engines/utils';

/** Pressure Washing — blast grime off a wall with a satisfying jet. */

const toy: ToyModule = {
  settings: [
    { key: 'pressure', label: 'Pressure', type: 'range', min: 15, max: 60, default: 32 },
    { key: 'surface', label: 'Surface', type: 'select', default: 'brick',
      options: [
        { value: 'brick', label: 'Brick wall' },
        { value: 'pavement', label: 'Pavement' },
        { value: 'tiles', label: 'Tiles' },
      ] },
  ],
  create(env) {
    let dirt!: DirtLayer;
    const spray = new ParticlePool(240);
    let washing = false;
    let wx = 0;
    let wy = 0;
    let cleaned = 0;
    let checkTimer = 0;
    let celebrated = false;
    let soundAt = 0;
    const noise = makeNoise2D(7);

    const build = () => {
      dirt = new DirtLayer(env.width, env.height);
      const c = dirt.ctx;
      // Blotchy layered grime.
      for (let i = 0; i < 240; i++) {
        const x = rand(env.width);
        const y = rand(env.height);
        const r = rand(24, 90);
        const g = c.createRadialGradient(x, y, 0, x, y, r);
        const shade = rand(30, 65) | 0;
        g.addColorStop(0, `rgba(${shade + 20},${shade + 10},${shade},${rand(0.5, 0.9)})`);
        g.addColorStop(1, `rgba(${shade},${shade - 5},${shade - 10},0)`);
        c.fillStyle = g;
        c.beginPath();
        c.arc(x, y, r, 0, Math.PI * 2);
        c.fill();
      }
      dirt.snapshot();
      cleaned = 0;
      celebrated = false;
      spray.clear();
    };
    build();
    env.setCursor('crosshair');

    const drawSurface = () => {
      const { ctx, width, height, theme } = env;
      const dark = theme === 'dark';
      const surface = String(env.settings.surface);
      if (surface === 'brick') {
        ctx.fillStyle = dark ? '#7a4a3a' : '#b06a52';
        ctx.fillRect(0, 0, width, height);
        ctx.fillStyle = dark ? '#5c382c' : '#96543f';
        const bh = 34;
        const bw = 74;
        for (let row = 0; row * bh < height; row++) {
          for (let col = -1; col * bw < width + bw; col++) {
            const ox = row % 2 === 0 ? 0 : bw / 2;
            const x = col * bw + ox;
            const y = row * bh;
            const j = noise(col * 3.1, row * 2.7) * 12;
            ctx.fillStyle = `rgb(${(dark ? 120 : 165) + j},${(dark ? 75 : 100) + j},${(dark ? 58 : 78) + j})`;
            ctx.fillRect(x + 2, y + 2, bw - 4, bh - 4);
          }
        }
      } else if (surface === 'pavement') {
        ctx.fillStyle = dark ? '#5e6068' : '#9fa3ab';
        ctx.fillRect(0, 0, width, height);
        for (let i = 0; i < 60; i++) {
          const j = noise(i * 1.3, i * 0.7) * 10;
          ctx.fillStyle = `rgba(255,255,255,${0.04 + Math.abs(j) * 0.004})`;
          ctx.beginPath();
          ctx.arc((i * 173) % width, (i * 97) % height, 20 + (i % 30), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.strokeStyle = 'rgba(0,0,0,0.25)';
        ctx.lineWidth = 4;
        for (let x = 120; x < width; x += 160) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, height);
          ctx.stroke();
        }
      } else {
        const s = 64;
        for (let y = 0; y < height + s; y += s) {
          for (let x = 0; x < width + s; x += s) {
            const even = ((x / s) | 0) % 2 === ((y / s) | 0) % 2;
            ctx.fillStyle = even ? (dark ? '#3f6a75' : '#8fc6d0') : (dark ? '#345560' : '#7ab2be');
            ctx.fillRect(x, y, s - 3, s - 3);
          }
        }
      }
    };

    return {
      update(dt) {
        spray.update(dt, 800, 1.5);
        if (washing) {
          const R = Number(env.settings.pressure);
          dirt.erase(wx, wy, R, 0.55);
          dirt.erase(wx + rand(-6, 6), wy + rand(-6, 6), R * 0.6, 0.75);
          for (let i = 0; i < 6; i++) {
            spray.spawn({
              x: wx + rand(-R, R) * 0.5,
              y: wy + rand(-R, R) * 0.5,
              vx: rand(-140, 140),
              vy: rand(-180, -30),
              maxLife: rand(0.25, 0.6),
              size: rand(1.5, 4),
              color: 'rgba(200,230,255,0.85)',
            });
          }
          const now = performance.now();
          if (now - soundAt > 240) {
            soundAt = now;
            env.sound.play('spray', { volume: 0.5, pitch: 0.8 });
            env.caption('water spraying');
          }
        }
        checkTimer += dt;
        if (checkTimer > 0.5) {
          checkTimer = 0;
          cleaned = dirt.cleaned();
          if (cleaned > 0.985 && !celebrated) {
            celebrated = true;
            env.complete('Spotless! 🚿');
          }
        }
      },

      render() {
        const { ctx, width, height } = env;
        drawSurface();
        ctx.drawImage(dirt.canvas, 0, 0);
        spray.draw(ctx);
        // Nozzle + jet
        if (washing) {
          ctx.strokeStyle = 'rgba(190,225,255,0.9)';
          ctx.lineWidth = 5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(wx - 60, wy + 90);
          ctx.lineTo(wx, wy);
          ctx.stroke();
          ctx.fillStyle = '#4a4e58';
          ctx.save();
          ctx.translate(wx - 66, wy + 98);
          ctx.rotate(-0.95);
          ctx.fillRect(-8, -10, 46, 20);
          ctx.restore();
        }
        // Progress
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.beginPath();
        ctx.roundRect(14, 14, 150, 24, 12);
        ctx.fill();
        ctx.fillStyle = '#7ed9a1';
        ctx.beginPath();
        ctx.roundRect(17, 17, 144 * cleaned, 18, 9);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = '700 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${Math.round(cleaned * 100)}% clean`, 89, 30);
      },

      pointerDown(p) {
        washing = true;
        wx = p.x;
        wy = p.y;
      },
      pointerMove(p) {
        wx = p.x;
        wy = p.y;
      },
      pointerUp() {
        washing = false;
      },
      resize() { build(); },
      settingChanged(key) {
        if (key === 'surface') build();
      },
      reset() { build(); },
      randomize() {
        const s = ['brick', 'pavement', 'tiles'];
        env.settings.surface = s[Math.floor(Math.random() * s.length)];
        build();
      },
    };
  },
};

export default toy;
