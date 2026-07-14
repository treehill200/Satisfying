import type { ToyModule } from '../../types';
import { rand, TAU } from '../../engines/utils';

/** Spring Compression — squash, stretch and release bouncy springs. */

interface Spring {
  x: number;
  restLen: number;
  len: number;
  vel: number;
  massR: number;
  hue: number;
  held: boolean;
}

const toy: ToyModule = {
  settings: [
    { key: 'count', label: 'Springs', type: 'range', min: 2, max: 7, default: 4 },
    { key: 'stiffness', label: 'Stiffness', type: 'range', min: 10, max: 100, default: 50 },
    { key: 'damping', label: 'Damping', type: 'range', min: 1, max: 40, default: 8 },
  ],
  create(env) {
    let springs: Spring[] = [];
    let grabbedIdx = -1;
    let boingAt = 0;

    const baseY = () => env.height - 50;

    const build = () => {
      const n = Number(env.settings.count);
      springs = Array.from({ length: n }, (_, i) => ({
        x: env.width * ((i + 0.5) / n),
        restLen: Math.min(env.height * 0.42, 240) * rand(0.8, 1.1),
        len: 0,
        vel: 0,
        massR: rand(18, 30),
        hue: (i / n) * 300,
        held: false,
      }));
      for (const s of springs) s.len = s.restLen;
      grabbedIdx = -1;
    };
    build();
    env.setCursor('grab');

    return {
      update(dt) {
        const k = Number(env.settings.stiffness) * 3.4;
        const damp = Number(env.settings.damping) * 0.32;
        for (const s of springs) {
          if (s.held) continue;
          const force = -k * (s.len - s.restLen) - damp * s.vel;
          s.vel += (force / (s.massR * 0.5)) * dt * 10;
          s.len += s.vel * dt;
          if (s.len < s.restLen * 0.14) {
            s.len = s.restLen * 0.14;
            s.vel = Math.abs(s.vel) * 0.6;
          }
          if (s.len > s.restLen * 2.1) {
            s.len = s.restLen * 2.1;
            s.vel = -Math.abs(s.vel) * 0.6;
          }
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        ctx.fillStyle = dark ? '#242230' : '#eef0e8';
        ctx.fillRect(0, 0, width, height);
        // Ground plate
        ctx.fillStyle = dark ? '#3a3644' : '#c9c8ba';
        ctx.beginPath();
        ctx.roundRect(width * 0.06, baseY(), width * 0.88, 22, 11);
        ctx.fill();

        for (const s of springs) {
          const topY = baseY() - s.len;
          const coils = 8;
          const coilW = s.massR * 0.9;
          // Spring coil
          ctx.strokeStyle = dark ? '#9aa0b4' : '#7a8296';
          ctx.lineWidth = 5;
          ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(s.x, baseY());
          for (let i = 0; i <= coils; i++) {
            const t = i / coils;
            const y = baseY() - t * s.len;
            const off = i === 0 || i === coils ? 0 : (i % 2 === 0 ? coilW : -coilW);
            ctx.lineTo(s.x + off, y);
          }
          ctx.stroke();
          // Mass on top
          const g = ctx.createRadialGradient(s.x - 6, topY - s.massR - 6, 2, s.x, topY - s.massR, s.massR * 1.4);
          g.addColorStop(0, `hsl(${s.hue} 70% 75%)`);
          g.addColorStop(1, `hsl(${s.hue} 60% 50%)`);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(s.x, topY - s.massR + 4, s.massR, 0, TAU);
          ctx.fill();
          // Squash indicator face
          const squash = (s.len / s.restLen - 1);
          ctx.fillStyle = 'rgba(0,0,0,0.5)';
          ctx.beginPath();
          ctx.arc(s.x - 7, topY - s.massR, 2.6, 0, TAU);
          ctx.arc(s.x + 7, topY - s.massR, 2.6, 0, TAU);
          ctx.fill();
          ctx.strokeStyle = 'rgba(0,0,0,0.5)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          if (squash < -0.3) {
            ctx.arc(s.x, topY - s.massR + 10, 5, Math.PI + 0.4, TAU - 0.4); // gritted
          } else if (Math.abs(s.vel) > 120) {
            ctx.arc(s.x, topY - s.massR + 8, 5, 0.3, Math.PI - 0.3); // wheee
          } else {
            ctx.moveTo(s.x - 4, topY - s.massR + 9);
            ctx.lineTo(s.x + 4, topY - s.massR + 9);
          }
          ctx.stroke();
        }

        ctx.fillStyle = dark ? '#b8b2c2' : '#6a7268';
        ctx.font = '700 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('drag a spring down, then let go', width / 2, 26);
      },

      pointerDown(p) {
        for (let i = 0; i < springs.length; i++) {
          const s = springs[i];
          const topY = baseY() - s.len;
          if (Math.abs(p.x - s.x) < s.massR + 16 && p.y < baseY() && p.y > topY - s.massR * 2 - 20) {
            grabbedIdx = i;
            s.held = true;
            env.sound.play('squish', { volume: 0.3, pitch: 1.5 });
            env.setCursor('grabbing');
            return;
          }
        }
      },
      pointerMove(p) {
        if (grabbedIdx < 0 || !p.down) return;
        const s = springs[grabbedIdx];
        const newLen = Math.max(s.restLen * 0.15, Math.min(s.restLen * 2, baseY() - p.y));
        s.vel = (newLen - s.len) / 0.016;
        s.len = newLen;
        const now = performance.now();
        if (now - boingAt > 200 && Math.abs(p.dy) > 4) {
          boingAt = now;
          env.sound.play('ratchet', { volume: 0.15, pitch: 0.7 + (1 - s.len / s.restLen) });
          env.caption('spring creaks');
        }
      },
      pointerUp() {
        if (grabbedIdx >= 0) {
          const s = springs[grabbedIdx];
          s.held = false;
          grabbedIdx = -1;
          env.sound.play('boing', { volume: 0.7, pitch: 0.8 + Math.abs(1 - s.len / s.restLen) });
          env.caption('BOING!');
          env.vibrate(20);
          env.setCursor('grab');
        }
      },
      settingChanged(key) {
        if (key === 'count') build();
      },
      resize() { build(); },
      reset() { build(); },
      randomize() {
        env.settings.count = Math.floor(rand(2, 8));
        env.settings.stiffness = Math.round(rand(20, 95));
        build();
        for (const s of springs) {
          s.len = s.restLen * rand(0.3, 1.7);
        }
      },
    };
  },
};

export default toy;
