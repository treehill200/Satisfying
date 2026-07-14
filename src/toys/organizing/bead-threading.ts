import type { ToyModule } from '../../types';
import { rand, randInt, TAU } from '../../engines/utils';

/** Bead Threading — thread beads onto a string to match the pattern. */

const BEAD_COLORS = ['#e05c6a', '#f2b544', '#5cb87a', '#4a90d9', '#a678c9', '#f28ab5'];

interface Bead {
  colorIdx: number;
  x: number;
  y: number;
  onString: boolean;
  t: number; // position along string 0..1 (animated)
  targetT: number;
}

const toy: ToyModule = {
  settings: [
    { key: 'length', label: 'Pattern length', type: 'range', min: 4, max: 12, default: 7 },
    { key: 'freestyle', label: 'Freestyle mode', type: 'toggle', default: false },
    { key: 'beadSize', label: 'Bead size', type: 'range', min: 14, max: 26, default: 19 },
  ],
  create(env) {
    let pattern: number[] = [];
    let threaded: Bead[] = [];
    let tray: Bead[] = [];
    let grabbed: Bead | null = null;
    let grabId = -1;
    let celebrated = false;

    const stringPath = (t: number) => {
      // Gentle catenary across the middle.
      const x = env.width * (0.08 + t * 0.84);
      const y = env.height * 0.36 + Math.sin(t * Math.PI) * env.height * 0.1;
      return { x, y };
    };

    const build = () => {
      const len = Number(env.settings.length);
      pattern = Array.from({ length: len }, () => randInt(0, 3));
      threaded = [];
      tray = [];
      for (let c = 0; c < 4; c++) {
        for (let i = 0; i < Math.max(4, len); i++) {
          tray.push({
            colorIdx: c,
            x: env.width * ((c + 0.5) / 4) + rand(-30, 30),
            y: env.height * 0.82 + rand(-24, 24),
            onString: false,
            t: 0,
            targetT: 0,
          });
        }
      }
      celebrated = false;
    };
    build();
    env.setCursor('grab');

    return {
      update(dt) {
        for (const b of threaded) {
          b.t += (b.targetT - b.t) * Math.min(1, dt * 8);
          const p = stringPath(b.t);
          b.x = p.x;
          b.y = p.y;
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        const R = Number(env.settings.beadSize);
        const freestyle = Boolean(env.settings.freestyle);
        ctx.fillStyle = dark ? '#28242e' : '#f2ece2';
        ctx.fillRect(0, 0, width, height);

        // Pattern guide
        if (!freestyle) {
          ctx.font = '700 13px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = dark ? '#a8a29a' : '#8a8478';
          ctx.fillText('match this pattern:', width / 2, 26);
          const pw = pattern.length * (R * 1.4);
          pattern.forEach((c, i) => {
            const x = width / 2 - pw / 2 + i * R * 1.4 + R * 0.7;
            const done = i < threaded.length && threaded[i].colorIdx === c;
            ctx.globalAlpha = done ? 1 : 0.45;
            ctx.fillStyle = BEAD_COLORS[c];
            ctx.beginPath();
            ctx.arc(x, 48, R * 0.55, 0, TAU);
            ctx.fill();
            if (done) {
              ctx.strokeStyle = dark ? '#fff' : '#333';
              ctx.lineWidth = 2;
              ctx.stroke();
            }
          });
          ctx.globalAlpha = 1;
        }

        // String
        ctx.strokeStyle = dark ? '#b8ae9e' : '#8d8066';
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let t = 0; t <= 1.001; t += 0.02) {
          const p = stringPath(t);
          t === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();
        // String ends
        const end = stringPath(1);
        ctx.fillStyle = dark ? '#d8cfc0' : '#6a604c';
        ctx.beginPath();
        ctx.arc(stringPath(0).x, stringPath(0).y, 6, 0, TAU);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(end.x, end.y - 8);
        ctx.lineTo(end.x + 16, end.y);
        ctx.lineTo(end.x, end.y + 8);
        ctx.closePath();
        ctx.fill();

        const drawBead = (b: Bead) => {
          const g = ctx.createRadialGradient(b.x - R * 0.3, b.y - R * 0.3, 1, b.x, b.y, R);
          g.addColorStop(0, '#ffffff');
          g.addColorStop(0.3, BEAD_COLORS[b.colorIdx]);
          g.addColorStop(1, BEAD_COLORS[b.colorIdx]);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(b.x, b.y, R, 0, TAU);
          ctx.fill();
          ctx.fillStyle = 'rgba(0,0,0,0.25)';
          ctx.beginPath();
          ctx.arc(b.x, b.y, R * 0.22, 0, TAU);
          ctx.fill();
        };
        for (const b of threaded) drawBead(b);
        for (const b of tray) if (b !== grabbed) drawBead(b);
        if (grabbed) drawBead(grabbed);

        ctx.fillStyle = dark ? '#a8a29a' : '#8a8478';
        ctx.font = '700 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('drag beads onto the string ✨', width / 2, height - 14);
      },

      pointerDown(p) {
        const R = Number(env.settings.beadSize);
        for (let i = tray.length - 1; i >= 0; i--) {
          const b = tray[i];
          if (Math.hypot(b.x - p.x, b.y - p.y) < R + 10) {
            grabbed = b;
            grabId = p.id;
            env.sound.play('tap', { volume: 0.5, pitch: 1.4 });
            env.setCursor('grabbing');
            return;
          }
        }
      },
      pointerMove(p) {
        if (grabbed && p.id === grabId && p.down) {
          grabbed.x = p.x;
          grabbed.y = p.y;
        }
      },
      pointerUp(p) {
        if (!grabbed || p.id !== grabId) return;
        const b = grabbed;
        grabbed = null;
        env.setCursor('grab');
        // Near the string? Thread it at the next position.
        let nearString = false;
        for (let t = 0; t <= 1; t += 0.05) {
          const sp = stringPath(t);
          if (Math.hypot(sp.x - b.x, sp.y - b.y) < 46) { nearString = true; break; }
        }
        if (!nearString) return;
        const freestyle = Boolean(env.settings.freestyle);
        const nextIdx = threaded.length;
        if (!freestyle && nextIdx < pattern.length && pattern[nextIdx] !== b.colorIdx) {
          env.sound.play('thud', { volume: 0.35, pitch: 1.6 });
          env.caption('wrong color');
          return;
        }
        if (!freestyle && nextIdx >= pattern.length) return;
        tray.splice(tray.indexOf(b), 1);
        b.onString = true;
        b.t = 1;
        threaded.push(b);
        const maxOn = freestyle ? 18 : pattern.length;
        threaded.forEach((tb, i) => {
          tb.targetT = 0.06 + (i / Math.max(6, maxOn)) * 0.88;
        });
        env.sound.play('clack', { volume: 0.6, pitch: 1.2 + nextIdx * 0.05 });
        env.caption('bead slides on');
        env.vibrate(10);
        if (!freestyle && threaded.length === pattern.length && !celebrated) {
          celebrated = true;
          env.complete('Pattern complete! 📿');
        }
      },
      resize() { build(); },
      settingChanged(key) {
        if (key !== 'beadSize') build();
      },
      reset() { build(); },
      randomize() {
        env.settings.length = randInt(4, 12);
        build();
      },
    };
  },
};

export default toy;
