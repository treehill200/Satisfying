import type { ToyModule } from '../../types';
import { TAU } from '../../engines/utils';

/** Rotary Dial — spin a vintage phone dial and let it click back. */

const toy: ToyModule = {
  settings: [
    { key: 'returnSpeed', label: 'Spring speed', type: 'range', min: 30, max: 120, default: 70 },
    { key: 'phoneColor', label: 'Phone', type: 'select', default: 'cherry',
      options: [
        { value: 'cherry', label: 'Cherry red' },
        { value: 'cream', label: 'Vintage cream' },
        { value: 'forest', label: 'Forest green' },
        { value: 'noir', label: 'Noir black' },
      ] },
  ],
  create(env) {
    let dialAngle = 0; // current rotation of the dial plate
    let dragging = false;
    let dragDigit = -1;
    let returning = false;
    let dialed: string = '';
    let lastClickAngle = 0;
    let startPointerAngle = 0;
    let startDialAngle = 0;

    const COLORS: Record<string, { body: string; dial: string }> = {
      cherry: { body: '#b83a3a', dial: '#2b2626' },
      cream: { body: '#e8dcc0', dial: '#3d382e' },
      forest: { body: '#3d6a4a', dial: '#22301f' },
      noir: { body: '#2e2b30', dial: '#1a181c' },
    };

    const geo = () => {
      const r = Math.min(env.width, env.height) * 0.3;
      return { cx: env.width / 2, cy: env.height / 2 + 16, r };
    };

    // Digit i (1..9,0) sits at angle: standard rotary layout.
    const digitAngle = (i: number) => {
      // 1 at ~ -60° going counter-clockwise to 0 at ~ -300° (measuring clockwise positive down)
      const idx = i === 0 ? 9 : i - 1;
      return (-58 - idx * 26) * (Math.PI / 180);
    };
    const STOP_ANGLE = (-20 * Math.PI) / 180;

    env.setCursor('grab');

    return {
      update(dt) {
        if (returning) {
          const speed = Number(env.settings.returnSpeed) / 100;
          const prev = dialAngle;
          dialAngle = Math.max(0, dialAngle - dt * 7 * speed);
          // Clicks while returning
          if (Math.floor(prev / 0.16) !== Math.floor(dialAngle / 0.16)) {
            env.sound.play('ratchet', { volume: 0.35, pitch: 1.3 });
          }
          if (dialAngle === 0) {
            returning = false;
            env.sound.play('clack', { volume: 0.4, pitch: 0.9 });
          }
        }
        void lastClickAngle;
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        ctx.fillStyle = dark ? '#26232b' : '#e2dbcf';
        ctx.fillRect(0, 0, width, height);
        const { cx, cy, r } = geo();
        const col = COLORS[String(env.settings.phoneColor)] ?? COLORS.cherry;

        // Phone body
        ctx.fillStyle = col.body;
        ctx.beginPath();
        ctx.roundRect(cx - r * 1.5, cy - r * 1.42, r * 3, r * 2.7, 40);
        ctx.fill();
        // Handset resting on top
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.beginPath();
        ctx.roundRect(cx - r * 1.25, cy - r * 1.62, r * 2.5, r * 0.5, r * 0.25);
        ctx.fill();
        ctx.fillStyle = col.body;
        ctx.beginPath();
        ctx.arc(cx - r * 1.05, cy - r * 1.37, r * 0.34, 0, TAU);
        ctx.arc(cx + r * 1.05, cy - r * 1.37, r * 0.34, 0, TAU);
        ctx.fill();
        ctx.fillRect(cx - r * 1.05, cy - r * 1.56, r * 2.1, r * 0.24);

        // Dialed number display
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.roundRect(cx - r * 0.9, cy + r * 1.06, r * 1.8, 30, 8);
        ctx.fill();
        ctx.fillStyle = '#f2e8c8';
        ctx.font = '700 18px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(dialed.slice(-10) || '···', cx, cy + r * 1.06 + 21);

        // Dial base (numbers visible through holes)
        ctx.fillStyle = col.dial;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, TAU);
        ctx.fill();
        // Numbers ring (static, under the rotating plate)
        ctx.fillStyle = '#e8e2d0';
        ctx.font = `800 ${r * 0.17}px system-ui, sans-serif`;
        ctx.textBaseline = 'middle';
        for (let i = 1; i <= 10; i++) {
          const d = i % 10;
          const a = digitAngle(d);
          ctx.fillText(String(d), cx + Math.cos(a) * r * 0.72, cy + Math.sin(a) * r * 0.72);
        }
        // Rotating finger plate with holes
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(dialAngle);
        ctx.fillStyle = 'rgba(255,255,255,0.13)';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.92, 0, TAU);
        ctx.fill();
        for (let i = 1; i <= 10; i++) {
          const d = i % 10;
          const a = digitAngle(d);
          ctx.save();
          ctx.translate(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72);
          ctx.strokeStyle = 'rgba(240,235,220,0.85)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.13, 0, TAU);
          ctx.stroke();
          ctx.restore();
        }
        ctx.restore();
        // Center cap
        ctx.fillStyle = col.body;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.3, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.lineWidth = 2;
        ctx.stroke();
        // Finger stop
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(STOP_ANGLE);
        ctx.fillStyle = '#c8ccd8';
        ctx.beginPath();
        ctx.roundRect(r * 0.82, -7, r * 0.3, 14, 7);
        ctx.fill();
        ctx.restore();
      },

      pointerDown(p) {
        if (returning) return;
        const { cx, cy, r } = geo();
        const a = Math.atan2(p.y - cy, p.x - cx);
        const dist = Math.hypot(p.x - cx, p.y - cy);
        if (dist < r * 0.5 || dist > r * 1.05) return;
        // Which hole did we grab? (holes rotate with dialAngle)
        for (let i = 0; i <= 9; i++) {
          const ha = digitAngle(i) + dialAngle;
          let diff = a - ha;
          while (diff > Math.PI) diff -= TAU;
          while (diff < -Math.PI) diff += TAU;
          if (Math.abs(diff) < 0.16 && dist > r * 0.55 && dist < r * 0.9) {
            dragging = true;
            dragDigit = i;
            startPointerAngle = a;
            startDialAngle = dialAngle;
            env.sound.play('tap', { volume: 0.4, pitch: 1.2 });
            env.setCursor('grabbing');
            return;
          }
        }
      },
      pointerMove(p) {
        if (!dragging || !p.down) return;
        const { cx, cy } = geo();
        const a = Math.atan2(p.y - cy, p.x - cx);
        let da = a - startPointerAngle;
        while (da > Math.PI) da -= TAU;
        while (da < -Math.PI) da += TAU;
        const prev = dialAngle;
        dialAngle = Math.max(0, startDialAngle + da);
        // Stop at the finger stop.
        const holeA = digitAngle(dragDigit);
        const maxRot = STOP_ANGLE - holeA;
        if (dialAngle >= maxRot) {
          dialAngle = maxRot;
        }
        if (Math.floor(prev / 0.14) !== Math.floor(dialAngle / 0.14)) {
          env.sound.play('click', { volume: 0.25, pitch: 1.5 });
          env.vibrate(4);
        }
      },
      pointerUp() {
        if (!dragging) return;
        dragging = false;
        env.setCursor('grab');
        const holeA = digitAngle(dragDigit);
        const maxRot = STOP_ANGLE - holeA;
        // Reached the stop → digit dialed.
        if (dialAngle > maxRot - 0.12 && dialAngle > 0.3) {
          dialed += String(dragDigit);
          env.sound.play('ding', { volume: 0.3, pitch: 1.6 });
          env.caption(`dialed ${dragDigit}`);
          if (dialed.length === 7) env.complete('Number dialed! ☎️');
        }
        returning = dialAngle > 0;
        dragDigit = -1;
      },
      reset() {
        dialed = '';
        dialAngle = 0;
        returning = false;
      },
      randomize() {
        const keys = Object.keys(COLORS);
        env.settings.phoneColor = keys[Math.floor(Math.random() * keys.length)];
      },
    };
  },
};

export default toy;
