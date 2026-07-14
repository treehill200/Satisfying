import type { ToyModule } from '../../types';
import { getPalette, paletteOptions, randInt, TAU } from '../../engines/utils';

/** String Art — stretch string between pins into geometric weaves. */

interface Thread {
  a: number;
  b: number;
  color: string;
  t: number; // animation 0..1
}

const toy: ToyModule = {
  settings: [
    { key: 'pins', label: 'Pin count', type: 'range', min: 12, max: 48, default: 28 },
    { key: 'palette', label: 'Thread palette', type: 'select', default: 'sunset', options: paletteOptions },
    { key: 'autoStep', label: 'Auto pattern skip', type: 'range', min: 0, max: 21, default: 0 },
  ],
  create(env) {
    let threads: Thread[] = [];
    let activePin = -1;
    let colorIdx = 0;
    let autoT = 0;
    let autoPin = 0;

    const pinCount = () => Number(env.settings.pins);
    const pinPos = (i: number) => {
      const cx = env.width / 2;
      const cy = env.height / 2;
      const r = Math.min(env.width, env.height) * 0.4;
      const a = (i / pinCount()) * TAU - Math.PI / 2;
      return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r };
    };

    const build = () => {
      threads = [];
      activePin = -1;
      autoPin = 0;
    };
    build();
    env.setCursor('pointer');

    const addThread = (a: number, b: number) => {
      const colors = getPalette(env.settings.palette);
      threads.push({ a, b, color: colors[colorIdx++ % colors.length], t: 0 });
      if (threads.length > 400) threads.shift();
      env.sound.play('tap', { volume: 0.4, pitch: 1 + (b % 7) * 0.1 });
      env.caption('string stretched');
      if (threads.length === 60) env.complete('A woven masterpiece! 🧶');
    };

    return {
      update(dt) {
        for (const th of threads) th.t = Math.min(1, th.t + dt * 4);
        const step = Number(env.settings.autoStep);
        if (step > 0) {
          autoT += dt;
          if (autoT > 0.09) {
            autoT = 0;
            const next = (autoPin + step) % pinCount();
            addThread(autoPin, next);
            autoPin = next;
          }
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        // Wooden board
        ctx.fillStyle = dark ? '#2c2126' : '#e8d5b8';
        ctx.fillRect(0, 0, width, height);
        ctx.fillStyle = dark ? 'rgba(255,255,255,0.02)' : 'rgba(140,100,60,0.08)';
        for (let y = 0; y < height; y += 18) ctx.fillRect(0, y, width, 8);

        // Threads
        for (const th of threads) {
          const pa = pinPos(th.a);
          const pb = pinPos(th.b);
          const ex = pa.x + (pb.x - pa.x) * th.t;
          const ey = pa.y + (pb.y - pa.y) * th.t;
          ctx.strokeStyle = th.color;
          ctx.globalAlpha = 0.75;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(pa.x, pa.y);
          ctx.lineTo(ex, ey);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;

        // Pins
        for (let i = 0; i < pinCount(); i++) {
          const p = pinPos(i);
          const active = i === activePin;
          ctx.fillStyle = active ? '#f2b544' : dark ? '#c8ccd8' : '#8a8478';
          ctx.beginPath();
          ctx.arc(p.x, p.y, active ? 8 : 5, 0, TAU);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.6)';
          ctx.beginPath();
          ctx.arc(p.x - 1, p.y - 1, active ? 3 : 1.6, 0, TAU);
          ctx.fill();
        }

        ctx.fillStyle = dark ? '#c8bfae' : '#7a6a52';
        ctx.font = '700 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(
          activePin >= 0 ? 'tap the next pin to stretch the string' : 'tap a pin to start · or set “auto pattern skip”',
          width / 2, height - 14
        );
      },

      pointerDown(p) {
        for (let i = 0; i < pinCount(); i++) {
          const pin = pinPos(i);
          if (Math.hypot(pin.x - p.x, pin.y - p.y) < 22) {
            if (activePin < 0) {
              activePin = i;
              env.sound.play('click', { volume: 0.5 });
            } else if (activePin !== i) {
              addThread(activePin, i);
              activePin = i;
            }
            return;
          }
        }
      },
      settingChanged(key) {
        if (key === 'pins') build();
      },
      resize() { /* recomputed per frame */ },
      reset() { build(); },
      randomize() {
        build();
        env.settings.autoStep = randInt(5, 19);
        const keys = paletteOptions.map((o) => o.value);
        env.settings.palette = keys[Math.floor(Math.random() * keys.length)];
      },
    };
  },
};

export default toy;
