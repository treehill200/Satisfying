import type { ToyModule } from '../../types';
import {
  drawMachine, makeMachine, PART_INFO, startMachine, stepMachine, stopMachine,
  type Part, type PartType,
} from './machine-core';

/** Ultimate Satisfaction Machine — every part, plus locally saved layouts. */

const ALL_PARTS: PartType[] = ['ball', 'ramp', 'domino', 'fan', 'bumper', 'bell', 'paint', 'gear'];
const SAVE_KEY = 'sl:machine-layouts';

const toy: ToyModule = {
  settings: [
    { key: 'gravity', label: 'Gravity', type: 'range', min: 40, max: 140, default: 90 },
    { key: 'bounce', label: 'Bounciness', type: 'range', min: 20, max: 85, default: 55 },
    { key: 'rampAngle', label: 'New ramp tilt', type: 'range', min: -45, max: 45, default: 15 },
    { key: 'slot', label: 'Save slot', type: 'select', default: '1',
      options: [1, 2, 3].map((n) => ({ value: String(n), label: `Slot ${n}` })) },
  ],
  create(env) {
    const m = makeMachine();
    let selected: PartType = 'ball';
    let dragPart: Part | null = null;
    let toast = '';
    let toastT = 0;

    env.setCursor('pointer');

    const ui = () => {
      const bw = Math.min(48, (env.width - 240) / ALL_PARTS.length);
      const total = ALL_PARTS.length * bw;
      const x0 = Math.max(8, (env.width - total - 210) / 2);
      return { x0, bw, y: env.height - 56, goX: x0 + total + 8, saveX: x0 + total + 76, loadX: x0 + total + 144 };
    };

    const showToast = (t: string) => {
      toast = t;
      toastT = 2;
    };

    const save = () => {
      try {
        const raw = localStorage.getItem(SAVE_KEY);
        const slots = raw ? JSON.parse(raw) : {};
        slots[String(env.settings.slot)] = m.parts;
        localStorage.setItem(SAVE_KEY, JSON.stringify(slots));
        showToast(`saved to slot ${env.settings.slot} ✓`);
        env.sound.play('success', { volume: 0.5 });
      } catch {
        showToast('could not save');
      }
    };

    const load = () => {
      try {
        const raw = localStorage.getItem(SAVE_KEY);
        const slots = raw ? JSON.parse(raw) : {};
        const parts = slots[String(env.settings.slot)];
        if (Array.isArray(parts) && parts.length) {
          stopMachine(m);
          m.parts = parts.map((p: Part) => ({ ...p, state: 0 }));
          showToast(`loaded slot ${env.settings.slot}`);
          env.sound.play('chime', { volume: 0.5 });
        } else {
          showToast('slot is empty');
        }
      } catch {
        showToast('could not load');
      }
    };

    return {
      update(dt) {
        toastT = Math.max(0, toastT - dt);
        stepMachine(m, env, dt, Number(env.settings.gravity) * 10, Number(env.settings.bounce) / 100);
        if (m.running && m.bellsRung >= 3) {
          env.complete('Symphony of dings! 🏗️✨');
          m.bellsRung = 0;
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        const bg = ctx.createLinearGradient(0, 0, 0, height);
        bg.addColorStop(0, dark ? '#232030' : '#eef0ec');
        bg.addColorStop(1, dark ? '#2a2438' : '#e4e8de');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, width, height);
        ctx.fillStyle = dark ? '#2e2c3c' : '#dcdfd2';
        ctx.fillRect(0, height - 12, width, 12);

        drawMachine(m, env);

        // UI bar
        const { x0, bw, y, goX, saveX, loadX } = ui();
        ALL_PARTS.forEach((pt, i) => {
          const active = pt === selected;
          ctx.fillStyle = active ? (dark ? '#4a4462' : '#dcd2ec') : (dark ? '#312e40' : '#f6f4ec');
          ctx.strokeStyle = active ? '#a678c9' : 'rgba(120,110,140,0.28)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(x0 + i * bw, y, bw - 5, 44, 11);
          ctx.fill();
          ctx.stroke();
          ctx.font = '18px system-ui';
          ctx.textAlign = 'center';
          ctx.fillText(PART_INFO[pt].icon, x0 + i * bw + (bw - 5) / 2, y + 28);
        });
        const button = (x: number, label: string, color: string) => {
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.roundRect(x, y, 62, 44, 12);
          ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.font = '800 13px system-ui, sans-serif';
          ctx.fillText(label, x + 31, y + 27);
        };
        button(goX, m.running ? 'STOP' : 'GO', m.running ? '#e05c5c' : '#5cb87a');
        button(saveX, 'SAVE', '#5a8ed0');
        button(loadX, 'LOAD', '#9a78c9');

        ctx.fillStyle = dark ? '#b8b2c2' : '#6a7268';
        ctx.font = '700 12.5px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(
          toastT > 0
            ? toast
            : `${m.parts.length} parts · ${PART_INFO[selected].label} selected · scroll or press R to rotate`,
          width / 2, 24
        );
      },

      pointerDown(p) {
        const { x0, bw, y, goX, saveX, loadX } = ui();
        if (p.y > y - 6) {
          if (p.x >= goX && p.x <= goX + 62) {
            if (m.running) stopMachine(m);
            else {
              startMachine(m);
              env.sound.play('success', { volume: 0.4 });
              env.caption('machine running!');
            }
            return;
          }
          if (p.x >= saveX && p.x <= saveX + 62) { save(); return; }
          if (p.x >= loadX && p.x <= loadX + 62) { load(); return; }
          const idx = Math.floor((p.x - x0) / bw);
          if (idx >= 0 && idx < ALL_PARTS.length) {
            selected = ALL_PARTS[idx];
            env.sound.play('click', { volume: 0.5 });
          }
          return;
        }
        for (let i = m.parts.length - 1; i >= 0; i--) {
          const part = m.parts[i];
          if (Math.hypot(part.x - p.x, part.y - p.y) < 30) {
            dragPart = part;
            env.sound.play('tap', { volume: 0.4 });
            return;
          }
        }
        if (m.parts.length < 60) {
          m.parts.push({
            type: selected,
            x: p.x,
            y: p.y,
            angle: selected === 'ramp' ? (Number(env.settings.rampAngle) / 180) * Math.PI : 0,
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
        for (const part of m.parts) {
          if ((part.type === 'ramp' || part.type === 'fan') && Math.hypot(part.x - x, part.y - y) < 60) {
            part.angle += dy > 0 ? 0.15 : -0.15;
            env.sound.play('ratchet', { volume: 0.3 });
          }
        }
      },
      keyDown(key) {
        if (key === 'r' || key === 'R') {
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
        const w = env.width;
        const h = env.height;
        // Grand starter machine.
        m.parts.push({ type: 'ball', x: w * 0.1, y: h * 0.08, angle: 0, state: 0, dir: 1 });
        m.parts.push({ type: 'ball', x: w * 0.9, y: h * 0.08, angle: 0, state: 0, dir: 1 });
        m.parts.push({ type: 'ramp', x: w * 0.18, y: h * 0.24, angle: 0.35, state: 0, dir: 1 });
        m.parts.push({ type: 'ramp', x: w * 0.82, y: h * 0.24, angle: -0.35, state: 0, dir: 1 });
        m.parts.push({ type: 'bumper', x: w * 0.5, y: h * 0.5, angle: 0, state: 0, dir: 1 });
        m.parts.push({ type: 'fan', x: w * 0.08, y: h * 0.62, angle: 0, state: 0, dir: 1 });
        for (let i = 0; i < 6; i++) {
          m.parts.push({ type: 'domino', x: w * (0.36 + i * 0.05), y: h - 12, angle: 0, state: 0, dir: 1 });
        }
        m.parts.push({ type: 'paint', x: w * 0.5, y: h * 0.78, angle: 0, state: 0, dir: 1 });
        m.parts.push({ type: 'bell', x: w * 0.72, y: h - 30, angle: 0, state: 0, dir: 1 });
        m.parts.push({ type: 'bell', x: w * 0.28, y: h - 30, angle: 0, state: 0, dir: 1 });
        m.parts.push({ type: 'gear', x: w * 0.5, y: h * 0.14, angle: 0, state: 0, dir: 1 });
      },
    };
  },
};

export default toy;
