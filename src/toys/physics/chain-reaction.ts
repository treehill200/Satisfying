import type { ToyModule } from '../../types';
import { rand } from '../../engines/utils';
import {
  drawMachine, makeMachine, PART_INFO, startMachine, stepMachine, stopMachine,
  type Part, type PartType,
} from './machine-core';

/** Chain Reaction Machine — arrange parts into one glorious Rube Goldberg run. */

const PALETTE_PARTS: PartType[] = ['ball', 'ramp', 'domino', 'fan', 'bumper', 'bell'];

const toy: ToyModule = {
  settings: [
    { key: 'gravity', label: 'Gravity', type: 'range', min: 40, max: 140, default: 90 },
    { key: 'bounce', label: 'Bounciness', type: 'range', min: 20, max: 80, default: 50 },
    { key: 'rampAngle', label: 'New ramp tilt', type: 'range', min: -45, max: 45, default: 15 },
  ],
  create(env) {
    const m = makeMachine();
    let selected: PartType = 'ball';
    let dragPart: Part | null = null;

    env.setCursor('pointer');

    const paletteRects = () => {
      const bw = 52;
      const total = PALETTE_PARTS.length * bw + 70;
      const x0 = (env.width - total) / 2;
      return {
        x0, bw,
        goX: x0 + PALETTE_PARTS.length * bw + 10,
        y: env.height - 58,
      };
    };

    return {
      update(dt) {
        stepMachine(m, env, dt, Number(env.settings.gravity) * 10, Number(env.settings.bounce) / 100);
        if (m.running && m.bellsRung > 0 && m.balls.every((b) => Math.abs(b.vx) + Math.abs(b.vy) < 12)) {
          // Reaction has settled with at least one bell rung.
          if (m.bellsRung >= 1) {
            env.complete(`Chain complete — ${m.bellsRung} bell${m.bellsRung > 1 ? 's' : ''} rung! 🎬`);
            m.running = false;
          }
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        ctx.fillStyle = dark ? '#232230' : '#eef0ea';
        ctx.fillRect(0, 0, width, height);
        ctx.fillStyle = dark ? '#2c2b3a' : '#e0e2d8';
        ctx.fillRect(0, height - 12, width, 12);

        drawMachine(m, env);

        // Part palette
        const { x0, bw, goX, y } = paletteRects();
        PALETTE_PARTS.forEach((pt, i) => {
          const active = pt === selected;
          ctx.fillStyle = active ? (dark ? '#4a4462' : '#dcd2ec') : (dark ? '#312e40' : '#f4f2ea');
          ctx.strokeStyle = active ? '#a678c9' : 'rgba(120,110,140,0.3)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(x0 + i * bw, y, bw - 6, 46, 12);
          ctx.fill();
          ctx.stroke();
          ctx.font = '20px system-ui';
          ctx.textAlign = 'center';
          ctx.fillText(PART_INFO[pt].icon, x0 + i * bw + (bw - 6) / 2, y + 30);
        });
        // GO button
        ctx.fillStyle = m.running ? '#e05c5c' : '#5cb87a';
        ctx.beginPath();
        ctx.roundRect(goX, y, 60, 46, 14);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = '800 15px system-ui, sans-serif';
        ctx.fillText(m.running ? 'STOP' : 'GO', goX + 30, y + 29);

        ctx.fillStyle = dark ? '#b8b2c2' : '#6a7268';
        ctx.font = '700 12.5px system-ui, sans-serif';
        ctx.fillText(
          m.parts.length === 0
            ? 'pick a part, tap to place it — build a chain that rings the bell'
            : `${m.parts.length} parts · ${PART_INFO[selected].label} selected`,
          width / 2, 24
        );
      },

      pointerDown(p) {
        const { x0, bw, goX, y } = paletteRects();
        if (p.y > y - 6) {
          // Palette or GO
          if (p.x >= goX && p.x <= goX + 60) {
            if (m.running) {
              stopMachine(m);
              env.sound.play('click', { volume: 0.5 });
            } else {
              startMachine(m);
              env.sound.play('success', { volume: 0.4 });
              env.caption('machine started!');
            }
            return;
          }
          const idx = Math.floor((p.x - x0) / bw);
          if (idx >= 0 && idx < PALETTE_PARTS.length) {
            selected = PALETTE_PARTS[idx];
            env.sound.play('click', { volume: 0.5 });
            return;
          }
          return;
        }
        // Grab existing part?
        for (let i = m.parts.length - 1; i >= 0; i--) {
          const part = m.parts[i];
          if (Math.hypot(part.x - p.x, part.y - p.y) < 30) {
            dragPart = part;
            env.sound.play('tap', { volume: 0.4 });
            return;
          }
        }
        // Place new
        if (m.parts.length < 40) {
          m.parts.push({
            type: selected,
            x: p.x,
            y: p.y,
            angle: selected === 'ramp'
              ? (Number(env.settings.rampAngle) / 180) * Math.PI
              : selected === 'fan' ? 0 : 0,
            state: 0,
            dir: 1,
          });
          env.sound.play('snap', { volume: 0.5, pitch: 1.2 });
          env.caption(`${PART_INFO[selected].label} placed`);
          env.vibrate(10);
        }
      },
      pointerMove(p) {
        if (dragPart && p.down) {
          dragPart.x = p.x;
          dragPart.y = p.y;
        }
      },
      pointerUp() {
        dragPart = null;
      },
      wheel(dy, x, y) {
        // Rotate ramps/fans under the cursor.
        for (const part of m.parts) {
          if ((part.type === 'ramp' || part.type === 'fan') && Math.hypot(part.x - x, part.y - y) < 60) {
            part.angle += dy > 0 ? 0.15 : -0.15;
            env.sound.play('ratchet', { volume: 0.3 });
          }
        }
      },
      keyDown(key) {
        if (key === 'r' || key === 'R') {
          // Rotate the most recent ramp/fan
          for (let i = m.parts.length - 1; i >= 0; i--) {
            const part = m.parts[i];
            if (part.type === 'ramp' || part.type === 'fan') {
              part.angle += 0.2;
              env.sound.play('ratchet', { volume: 0.3 });
              return true;
            }
          }
        }
      },
      reset() {
        stopMachine(m);
        m.parts = [];
      },
      randomize() {
        stopMachine(m);
        m.parts = [];
        // A working starter chain: ball → ramp → dominoes → bell.
        const w = env.width;
        const h = env.height;
        m.parts.push({ type: 'ball', x: w * 0.15, y: h * 0.12, angle: 0, state: 0, dir: 1 });
        m.parts.push({ type: 'ramp', x: w * 0.22, y: h * 0.3, angle: 0.35, state: 0, dir: 1 });
        m.parts.push({ type: 'ramp', x: w * 0.42, y: h * 0.48, angle: 0.3, state: 0, dir: 1 });
        for (let i = 0; i < 5; i++) {
          m.parts.push({ type: 'domino', x: w * (0.52 + i * 0.05), y: h - 12, angle: 0, state: 0, dir: 1 });
        }
        m.parts.push({ type: 'bumper', x: w * 0.34, y: h * 0.72, angle: 0, state: 0, dir: 1 });
        m.parts.push({ type: 'bell', x: w * 0.85, y: h - 30, angle: 0, state: 0, dir: 1 });
        void rand;
      },
    };
  },
};

export default toy;
