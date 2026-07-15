import type { ToyModule } from '../../types';
import { randInt, TAU } from '../../engines/utils';

/** Combination Safe — feel for the clicks and crack the code. */

const toy: ToyModule = {
  settings: [
    { key: 'digits', label: 'Dial numbers', type: 'select', default: '40',
      options: [
        { value: '20', label: '0–19 (easier)' },
        { value: '40', label: '0–39 (classic)' },
        { value: '60', label: '0–59 (expert)' },
      ] },
    { key: 'hints', label: 'Feedback strength', type: 'range', min: 1, max: 10, default: 6 },
  ],
  create(env) {
    let N = 40;
    let combo: number[] = [];
    let stage = 0; // 0,1,2 then open
    let dialAngle = 0;
    let lastNumber = -1;
    let opened = false;
    let doorSwing = 0;
    let lastPointerAngle: number | null = null;
    let lastDir = 0;
    let dirChanges = 0;

    const newCombo = () => {
      N = Number(env.settings.digits);
      combo = [randInt(0, N - 1), randInt(0, N - 1), randInt(0, N - 1)];
      stage = 0;
      dialAngle = 0;
      opened = false;
      doorSwing = 0;
      lastNumber = -1;
      dirChanges = 0;
    };
    newCombo();
    env.setCursor('grab');

    const center = () => ({ cx: env.width / 2, cy: env.height / 2 + 10, r: Math.min(env.width, env.height) * 0.24 });

    const currentNumber = () => {
      const per = TAU / N;
      return ((Math.round(-dialAngle / per) % N) + N) % N;
    };

    return {
      update(dt) {
        if (opened) doorSwing = Math.min(1, doorSwing + dt * 1.4);
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        ctx.fillStyle = dark ? '#242028' : '#d8d2c6';
        ctx.fillRect(0, 0, width, height);
        const { cx, cy, r } = center();

        // Safe body
        ctx.fillStyle = dark ? '#3a3d48' : '#6a7280';
        ctx.beginPath();
        ctx.roundRect(cx - r * 1.8, cy - r * 1.7, r * 3.6, r * 3.4, 26);
        ctx.fill();
        // Door (swings open)
        ctx.save();
        ctx.translate(cx - r * 1.62, cy);
        ctx.scale(1 - doorSwing * 0.92, 1);
        ctx.translate(-(cx - r * 1.62), -cy);
        ctx.fillStyle = dark ? '#4a4e5c' : '#7d8694';
        ctx.beginPath();
        ctx.roundRect(cx - r * 1.62, cy - r * 1.52, r * 3.24, r * 3.04, 20);
        ctx.fill();

        if (!opened || doorSwing < 0.9) {
          // Dial
          ctx.save();
          ctx.translate(cx, cy);
          ctx.fillStyle = dark ? '#22242c' : '#3d434e';
          ctx.beginPath();
          ctx.arc(0, 0, r * 1.08, 0, TAU);
          ctx.fill();
          ctx.rotate(dialAngle);
          ctx.fillStyle = dark ? '#c8ccd8' : '#e6e8ee';
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, TAU);
          ctx.fill();
          // Numbers + ticks
          ctx.fillStyle = '#2b2e38';
          for (let i = 0; i < N; i++) {
            const a = (i / N) * TAU;
            ctx.save();
            ctx.rotate(a);
            const major = i % 5 === 0;
            ctx.fillRect(-1, -r, 2, major ? 14 : 8);
            if (major) {
              ctx.translate(0, -r + 26);
              ctx.rotate(-a - dialAngle);
              ctx.font = '700 12px system-ui, sans-serif';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(String(i), 0, 0);
            }
            ctx.restore();
          }
          // Knob
          ctx.fillStyle = dark ? '#5a5e6c' : '#9aa2b0';
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.34, 0, TAU);
          ctx.fill();
          ctx.fillStyle = 'rgba(0,0,0,0.25)';
          ctx.fillRect(-3, -r * 0.3, 6, r * 0.6);
          ctx.restore();
          // Pointer marker
          ctx.fillStyle = '#e05c5c';
          ctx.beginPath();
          ctx.moveTo(cx - 8, cy - r - 14);
          ctx.lineTo(cx + 8, cy - r - 14);
          ctx.lineTo(cx, cy - r + 2);
          ctx.closePath();
          ctx.fill();
          // Handle
          ctx.fillStyle = dark ? '#8d93a4' : '#aeb6c4';
          ctx.beginPath();
          ctx.roundRect(cx + r * 1.16, cy - 8, r * 0.44, 16, 8);
          ctx.fill();
        }
        ctx.restore();

        if (opened && doorSwing > 0.5) {
          // Treasure inside!
          ctx.font = `${r * 0.7}px system-ui`;
          ctx.textAlign = 'center';
          ctx.fillText('💎', cx, cy - r * 0.2);
          ctx.font = `${r * 0.4}px system-ui`;
          ctx.fillText('🪙 🪙 🪙', cx, cy + r * 0.5);
        }

        // Progress lights
        for (let i = 0; i < 3; i++) {
          ctx.fillStyle = i < stage ? '#5cb87a' : dark ? '#3d3a44' : '#a8a296';
          ctx.beginPath();
          ctx.arc(cx - 30 + i * 30, cy - r * 1.36, 8, 0, TAU);
          ctx.fill();
        }

        // Current number readout
        ctx.fillStyle = dark ? '#e8e4da' : '#3d434e';
        ctx.font = '800 26px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(String(currentNumber()).padStart(2, '0'), cx, cy + r * 1.45);
        ctx.font = '700 12px system-ui, sans-serif';
        ctx.fillStyle = dark ? '#8d8880' : '#6a7268';
        const dirs = ['turn RIGHT to the 1st number', 'now LEFT past zero to the 2nd', 'now RIGHT to the last number'];
        ctx.fillText(opened ? 'cracked! 🎉 reset for a new code' : dirs[stage], cx, cy + r * 1.45 + 22);
      },

      pointerDown(p) {
        const { cx, cy } = center();
        lastPointerAngle = Math.atan2(p.y - cy, p.x - cx);
        env.setCursor('grabbing');
      },
      pointerMove(p) {
        if (!p.down || lastPointerAngle === null || opened) return;
        const { cx, cy } = center();
        const a = Math.atan2(p.y - cy, p.x - cx);
        let da = a - lastPointerAngle;
        if (da > Math.PI) da -= TAU;
        if (da < -Math.PI) da += TAU;
        lastPointerAngle = a;
        dialAngle += da;
        const dir = Math.sign(da);
        if (dir !== 0 && dir !== lastDir) {
          lastDir = dir;
          dirChanges++;
        }
        const num = currentNumber();
        if (num !== lastNumber) {
          lastNumber = num;
          const target = combo[stage];
          const near = Math.min(Math.abs(num - target), N - Math.abs(num - target));
          const hint = Number(env.settings.hints) / 10;
          // Subtle feedback near the right number.
          if (near === 0) {
            env.sound.play('clack', { volume: 0.5 + hint * 0.3, pitch: 0.8 });
            env.caption('a heavier click…');
            env.vibrate(24);
            // Correct direction pattern: R, L, R  (dir: -1 is CCW=left)
            const wantDir = stage === 1 ? 1 : -1;
            if (dir === wantDir || dirChanges <= 1) {
              stage++;
              env.sound.play('snap', { volume: 0.6, pitch: 1.1 });
              if (stage >= 3) {
                opened = true;
                env.sound.play('success', { volume: 0.9 });
                env.caption('the safe swings open');
                env.complete('Safecracker! 🔓');
              }
            }
          } else if (near <= 2) {
            env.sound.play('click', { volume: 0.2 + hint * 0.25, pitch: 1.6 });
            env.vibrate(8);
          } else {
            env.sound.play('click', { volume: 0.12, pitch: 1.2 });
          }
        }
      },
      pointerUp() {
        lastPointerAngle = null;
        env.setCursor('grab');
      },
      settingChanged(key) {
        if (key === 'digits') newCombo();
      },
      reset() { newCombo(); },
      randomize() { newCombo(); },
    };
  },
};

export default toy;
